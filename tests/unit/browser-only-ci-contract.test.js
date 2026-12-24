import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import { createLineSanitizer, redact, sanitizeLog } from '../e2e/browser-failure-artifacts.mjs';
import { parseRunnerArgs, runRounds, summarizeRuns } from '../e2e/browser-run-policy.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
const packageJson = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'));
const manifest = JSON.parse(readFileSync(`${root}/tests/e2e/browser-only-manifest.json`, 'utf8'));
const workflowText = readFileSync(`${root}/.github/workflows/browser-only.yml`, 'utf8');
const workflow = yaml.load(workflowText);
const onDisk = readdirSync(`${root}/tests/e2e`).filter((name) => name.endsWith('-browser-only.mjs')).sort();
const covered = manifest.covered.map((entry) => entry.file);
const excluded = manifest.excluded.map((entry) => entry.file);

describe('browser-only scripts run in CI (D-13)', () => {
  it('lists every *-browser-only script in the covered or the excluded list, and nothing else', () => {
    expect([...covered, ...excluded].sort()).toEqual(onDisk);
    expect(new Set([...covered, ...excluded]).size).toBe(covered.length + excluded.length);
  });

  it('maps each covered script to the npm script that runs that exact file', () => {
    for (const { file, npm } of manifest.covered) {
      expect(packageJson.scripts[npm], npm).toBe(`node tests/e2e/${file}`);
    }
  });

  it('requires a written reason for each exclusion', () => {
    for (const entry of manifest.excluded) expect(entry.reason?.trim().length, entry.file).toBeGreaterThan(20);
  });

  it('runs the manifest on pull requests and manual dispatch with read-only permissions and pinned actions', () => {
    expect(Object.keys(workflow.on)).toEqual(['pull_request', 'workflow_dispatch']);
    expect(workflow.permissions).toEqual({ contents: 'read' });
    const steps = workflow.jobs['browser-only'].steps;
    for (const step of steps.filter((candidate) => candidate.uses)) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
    expect(workflowText).toContain('playwright-core install --with-deps chrome');
    expect(workflowText).toContain('npm run test:e2e:browser-only:ci');
    expect(workflowText).not.toContain('secrets.');
    expect(workflowText).not.toContain('docker');
    expect(packageJson.scripts['test:e2e:browser-only:ci']).toBe('node tests/e2e/run-browser-scripts.mjs');
    expect(existsSync(`${root}/tests/e2e/run-browser-scripts.mjs`)).toBe(true);
  });
});

// FT-52 (OPS-30 slice 2): investigate, never rerun until green.
describe('browser-only stability policy', () => {
  it('runs each script once by default and accepts --only and --repeat', () => {
    expect(parseRunnerArgs([])).toEqual({ only: undefined, repeat: 1 });
    expect(parseRunnerArgs(['--only', 'overlay', '--repeat', '10'])).toEqual({ only: 'overlay', repeat: 10 });
  });

  it('rejects unknown options (no retry switch) and repeat counts that are not positive integers', () => {
    for (const argv of [['--retry', '2'], ['--retries=2'], ['--repeat'], ['--repeat', '0'], ['--repeat', '1.5'], ['--repeat', 'x'], ['--only']]) {
      expect(() => parseRunnerArgs(argv), argv.join(' ')).toThrow();
    }
  });

  it('runs every round even after a failure and records every run', async () => {
    const codes = [0, 1, 0];
    const run = vi.fn(async () => codes.shift());
    const results = await runRounds([{ file: 'a.mjs' }], 3, run);
    expect(run).toHaveBeenCalledTimes(3);
    expect(results).toEqual([
      { file: 'a.mjs', round: 1, code: 0 }, { file: 'a.mjs', round: 2, code: 1 }, { file: 'a.mjs', round: 3, code: 0 },
    ]);
  });

  it('fails a script when any run failed, naming the failed rounds, even if a later run passed', () => {
    const summary = summarizeRuns(['a.mjs', 'b.mjs'], 2, [
      { file: 'a.mjs', round: 1, code: 1 }, { file: 'b.mjs', round: 1, code: 0 },
      { file: 'a.mjs', round: 2, code: 0 }, { file: 'b.mjs', round: 2, code: 0 },
    ]);
    expect(summary.ok).toBe(false);
    expect(summary.lines).toEqual(['FAIL  a.mjs  1/2 (failed runs: 1)', 'PASS  b.mjs  2/2']);
  });

  it('fails when runs are missing', () => {
    expect(summarizeRuns(['a.mjs'], 2, [{ file: 'a.mjs', round: 1, code: 0 }]).ok).toBe(false);
    expect(summarizeRuns(['a.mjs'], 1, [{ file: 'a.mjs', round: 1, code: 0 }]).ok).toBe(true);
  });

  it('tolerates no failure and has no automatic rerun in the workflow or the npm script', () => {
    for (const job of Object.values(workflow.jobs)) {
      expect(job['continue-on-error']).toBeUndefined();
      expect(job.strategy).toBeUndefined();
      for (const step of job.steps) {
        expect(step['continue-on-error']).toBeUndefined();
        // Only the failure upload is conditional; no step that runs scripts may be.
        if (!step.uses?.startsWith('actions/upload-artifact@')) expect(step.if).toBeUndefined();
        expect(step.uses ?? '').not.toMatch(/retry|rerun/i);
        expect(step.run ?? '').not.toMatch(/\|\||\bretry\b|\brerun\b|--repeat|\bfor\b|\buntil\b|\bwhile\b/);
      }
    }
    const runner = readFileSync(`${root}/tests/e2e/run-browser-scripts.mjs`, 'utf8');
    expect(runner).toContain('runRounds(');
    expect(runner).toContain('summarizeRuns(');
    expect(runner).toContain('GITHUB_RUN_ATTEMPT');
  });

  it('publishes the policy and its numbers in both languages', () => {
    for (const path of ['docs/CI-CD.md', 'docs/pt-BR/CI-CD.md']) {
      const doc = readFileSync(`${root}/${path}`, 'utf8');
      expect(doc, path).toContain('--repeat 10');
      expect(doc, path).toMatch(/\b5\b.*commits/);
    }
  });
});

// OPS-30 AC 4: failures publish logs and screenshots without secrets or capability links.
describe('browser-only failure artifacts', () => {
  const steps = workflow.jobs['browser-only'].steps;
  const upload = steps.find((step) => step.uses?.startsWith('actions/upload-artifact@'));

  it('uploads only the sanitized failure directory, only on failure, pinned, with short retention', () => {
    expect(upload.uses).toBe('actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9');
    expect(upload.if).toBe('failure()');
    expect(upload.with).toEqual({
      name: 'browser-only-failures-${{ github.run_attempt }}',
      path: '.local/browser-only-ci/failures/',
      'include-hidden-files': true,
      'if-no-files-found': 'warn',
      'retention-days': 3,
    });
    expect(steps.indexOf(upload)).toBe(steps.length - 1);
    expect(Object.values(workflow.jobs).every((job) => job.permissions === undefined)).toBe(true);
  });

  it('removes capability links, headers and token-shaped values and keeps the diagnostic text', () => {
    // Built at run time so this file holds no token-shaped literal.
    const token = ['gh', 'p_', 'a1'.repeat(20)].join('');
    const opaque = 'Zx9'.repeat(14);
    const cases = [
      ['copied https://localhost:3000/overlay?ref=a#e2e-secret-0001 now', 'e2e-secret'],
      ['goto /overlay#abc123def failed', 'abc123def'],
      ['Authorization: Bearer shortvalue1', 'shortvalue1'],
      ['{"x-csrf-token":"csrf-value-1"}', 'csrf-value-1'],
      ['cookie=session=abc', 'abc'],
      ['callback ?code=leak-code-123&state=s9', 'leak-code-123'],
      [`value ${opaque}`, opaque],
      [`key ${token}`, token],
    ];
    for (const [line, secret] of cases) expect(redact(line), line).not.toContain(secret);
    const plain = '=== queue-manual-entry-outcomes-browser-only.mjs (run 1/1) === expected https://localhost:3000/queues/';
    expect(redact(plain)).toBe(plain);
    expect(sanitizeLog(`ok\n\u001b[31mclaude-session: x\u001b[0m\nend`)).toBe('ok\n[line removed by leak check]\nend');
  });

  // The job log is as public as the artifact: nothing raw may be streamed, even when a chunk ends mid-secret.
  it('never streams a secret or link that was split between two chunks, and keeps the failure text', () => {
    const line = 'Error: goto https://localhost:3000/overlay?ref=a#e2e-secret-0001 Authorization: Bearer shortvalue1';
    const input = `ok\n${line}\nat run (script.mjs:3)`;
    for (let cut = 0; cut <= input.length; cut += 1) {
      let written = '';
      const stream = createLineSanitizer((text) => { written += text; });
      stream.write(input.slice(0, cut));
      stream.write(input.slice(cut));
      stream.end();
      expect(written, `cut at ${cut}`).toBe(sanitizeLog(input));
    }
    expect(sanitizeLog(input)).toContain('Error: goto https://localhost:3000/overlay[redacted]');
    expect(sanitizeLog(input)).toContain('at run (script.mjs:3)');
  });

  it('holds an unfinished line and replaces an oversized one instead of emitting a piece of it', () => {
    let written = '';
    const stream = createLineSanitizer((text) => { written += text; }, 16);
    stream.write('?token=abc');
    expect(written).toBe('');
    stream.write('x'.repeat(20));
    stream.write('tail-of-secret\nnext\n');
    stream.write('y'.repeat(20));
    stream.end();
    expect(written).toBe('[line removed: too long]\nnext\n[line removed: too long]\n');
  });

  it('wires the runner to sanitize logs and to capture screenshots through the preload', () => {
    const runner = readFileSync(`${root}/tests/e2e/run-browser-scripts.mjs`, 'utf8');
    expect(runner).toContain('createLineSanitizer(');
    expect(runner).not.toContain('target.write(chunk)');
    expect(runner).toContain('browser-failure-capture.mjs');
    expect(runner).toContain('.local/browser-only-ci/failures');
    expect(runner).not.toContain("stdio: 'inherit'");
  });
});
