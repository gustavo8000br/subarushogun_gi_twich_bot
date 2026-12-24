import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ensureLocalTlsCertificate } from '../../apps/infra/src/bootstrap-secret.mjs';
import { createLineSanitizer } from './browser-failure-artifacts.mjs';
import { killAfter, parseRunnerArgs, runRounds, summarizeRuns } from './browser-run-policy.mjs';

// Runs every script listed in browser-only-manifest.json against a disposable Next dev server (HTTPS, loopback only).
// The scripts intercept every API response with fixtures: no PostgreSQL, Docker, Twitch, OBS or secrets are involved.
// Usage: node tests/e2e/run-browser-scripts.mjs [--only <substring>] [--repeat <n>]
// Failures leave sanitized logs and screenshots under .local/browser-only-ci/failures/ (uploaded by the workflow).
// There is no retry: --repeat proves stability and any failed run fails the whole execution (browser-run-policy.mjs).
// Optional BROWSER_ONLY_NEXT_ARGS (space-separated) is appended to `next dev`, e.g. `--webpack` in a worktree whose node_modules is a symlink.
const root = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const manifest = JSON.parse(readFileSync(resolve(root, 'tests/e2e/browser-only-manifest.json'), 'utf8'));
const { only, repeat } = parseRunnerArgs(process.argv.slice(2));
const scripts = manifest.covered.filter((entry) => !only || entry.file.includes(only));
if (scripts.length === 0) throw new Error('No browser-only script selected.');

const port = process.env.NEXT_DEV_PORT ?? '3000';
const origin = `https://localhost:${port}`;
const tlsDirectory = resolve(root, '.local/browser-only-ci/tls');
await ensureLocalTlsCertificate({ directory: tlsDirectory, exportDirectory: tlsDirectory });

const failures = resolve(root, '.local/browser-only-ci/failures');
rmSync(failures, { recursive: true, force: true });
const capture = pathToFileURL(resolve(root, 'tests/e2e/browser-failure-capture.mjs')).href;

// Streams the sanitized child output to this process (the public job log) and keeps a tail of it for a possible
// failure artifact. Nothing raw is written or kept.
function tee(child) {
  const output = { text: '' };
  for (const [source, target] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    const sanitizer = createLineSanitizer((text) => {
      target.write(text);
      output.text = `${output.text}${text}`.slice(-1_000_000);
    });
    source.setEncoding('utf8');
    source.on('data', (chunk) => sanitizer.write(chunk));
    source.on('end', () => sanitizer.end());
  }
  return output;
}

const server = spawn(process.execPath, [
  resolve(root, 'node_modules/next/dist/bin/next'), 'dev', 'apps/frontend', '--hostname', '127.0.0.1', '--port', port,
  '--experimental-https', '--experimental-https-key', resolve(tlsDirectory, 'localhost.key'),
  '--experimental-https-cert', resolve(tlsDirectory, 'localhost.crt'), '--experimental-https-ca', resolve(tlsDirectory, 'localhost-ca.crt'),
  ...(process.env.BROWSER_ONLY_NEXT_ARGS ? process.env.BROWSER_ONLY_NEXT_ARGS.split(' ').filter(Boolean) : []),
], {
  cwd: root,
  env: { ...process.env, NODE_ENV: 'development', NEXT_DEV_PORT: port, FASTIFY_DEV_ORIGIN: 'https://localhost:3109', NEXT_TELEMETRY_DISABLED: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const serverOutput = tee(server);
const serverClosed = new Promise((done) => server.once('close', done));
let serverExited = false;
server.on('exit', () => { serverExited = true; });

const SCRIPT_TIMEOUT_MS = 5 * 60_000;

function probe() {
  return new Promise((done) => {
    const req = request(`${origin}/`, { rejectUnauthorized: false, timeout: 5000 }, (res) => { res.resume(); done(true); });
    req.on('error', () => done(false));
    req.on('timeout', () => { req.destroy(); done(false); });
    req.end();
  });
}

function runScript(file, round) {
  const directory = resolve(failures, `${file.replace(/\.mjs$/, '')}-run${round}`);
  mkdirSync(directory, { recursive: true });
  return new Promise((done) => {
    const child = spawn(process.execPath, ['--import', capture, resolve(root, 'tests/e2e', file)], {
      cwd: root, env: { ...process.env, APP_ORIGIN: origin, BROWSER_ONLY_SHOTS: directory }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const output = tee(child);
    killAfter(child, SCRIPT_TIMEOUT_MS, () => process.stdout.write(`${file} exceeded the time limit and was killed.\n`));
    const finish = (code) => {
      if (code === 0) rmSync(directory, { recursive: true, force: true });
      else writeFileSync(resolve(directory, 'script.log'), output.text);
      done(code);
    };
    child.on('close', (code) => finish(code ?? 1));
    child.on('error', () => finish(1));
  });
}

let results;
try {
  const deadline = Date.now() + 180_000;
  while (!(await probe())) {
    if (serverExited || Date.now() > deadline) throw new Error('The Next dev server did not become ready.');
    await new Promise((wait) => setTimeout(wait, 1000));
  }
  results = await runRounds(scripts, repeat, (file, round) => {
    process.stdout.write(`\n=== ${file} (run ${round}/${repeat}) ===\n`);
    return runScript(file, round);
  });
} finally {
  if (!serverExited) server.kill('SIGTERM');
  // Lets the last server lines reach the tail; bounded in case a grandchild keeps the pipes open.
  await Promise.race([serverClosed, new Promise((wait) => setTimeout(wait, 5000).unref())]);
  if (!results || results.some(({ code }) => code !== 0)) {
    mkdirSync(failures, { recursive: true });
    writeFileSync(resolve(failures, 'next-dev.log'), serverOutput.text);
  }
}

const summary = summarizeRuns(scripts.map(({ file }) => file), repeat, results);
process.stdout.write('\nBrowser-only summary\n');
for (const line of summary.lines) process.stdout.write(`${line}\n`);
if (Number(process.env.GITHUB_RUN_ATTEMPT) > 1) {
  process.stdout.write(`CI run attempt ${process.env.GITHUB_RUN_ATTEMPT}: a rerun is not stability evidence; record the root cause of the earlier failure.\n`);
}
process.exitCode = summary.ok ? 0 : 1;
