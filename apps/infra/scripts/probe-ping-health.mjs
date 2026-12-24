/**
 * TS-24 (AC-D8-9): live probe for `!fila ping`. Read-only: it only GETs `/health` and
 * reads from stdin the number the bot replied. It never reads the chat.
 * Exit codes: 0 match, 1 mismatch, 2 inconclusive or usage error.
 */
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { parseReplyMs, runPingProbe } from '../src/ping-probe.mjs';

const USAGE = `Usage: node apps/infra/scripts/probe-ping-health.mjs [--url https://localhost:3000/health] [--interval-s 5] [--max-s 600]
  --interval-s 1 to 10; --max-s 1 to 3600 (time waiting for the reply number)
  For the local CA set NODE_EXTRA_CA_CERTS; TLS verification is never disabled.
`;

function readOptions() {
  try {
    const { values } = parseArgs({
      options: {
        url: { type: 'string', default: 'https://localhost:3000/health' },
        'interval-s': { type: 'string', default: '5' },
        'max-s': { type: 'string', default: '600' },
      },
    });
    const url = new URL(values.url);
    const interval = Number(values['interval-s']);
    const max = Number(values['max-s']);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search) return null;
    if (!(interval >= 1 && interval <= 10) || !(max >= 1 && max <= 3600)) return null;
    return { url, intervalMs: interval * 1000, maxDurationMs: max * 1000 };
  } catch {
    return null;
  }
}

const emit = (entry) => process.stdout.write(`${JSON.stringify(entry)}\n`);

async function main() {
  const options = readOptions();
  if (!options) {
    process.stderr.write(USAGE);
    process.exitCode = 2;
    return;
  }

  let reply = null;
  const abort = new AbortController();
  const lines = createInterface({ input: process.stdin });
  lines.on('line', (line) => {
    const ms = parseReplyMs(line);
    if (ms === null) process.stderr.write('Ignored: type only the number of the reply (for example 222).\n');
    else if (!reply) {
      reply = { at: new Date().toISOString(), ms };
      process.stderr.write(`Reply ${ms} ms recorded; sampling until the 30 s window is covered.\n`);
    }
  });
  // Ctrl+C still prints the result of what was sampled.
  const stop = () => abort.abort();
  lines.on('SIGINT', stop);
  process.once('SIGINT', stop);

  process.stderr.write('Wait 30 s, send `!fila ping` in the chat, then type the replied number and press Enter.\n');
  const result = await runPingProbe({
    fetchHealth: async () => {
      const response = await fetch(options.url, {
        redirect: 'error',
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10_000)]),
      });
      return { httpStatus: response.status, body: await response.json() };
    },
    now: Date.now,
    sleep: (ms) => delay(ms, undefined, { signal: abort.signal }).catch(() => {}),
    takeReply: () => reply,
    record: (sample) => emit({ type: 'sample', ...sample }),
    intervalMs: options.intervalMs,
    maxDurationMs: options.maxDurationMs,
    isAborted: () => abort.signal.aborted,
  });
  lines.close();
  emit({ type: 'result', ...result });
  process.exitCode = { match: 0, mismatch: 1 }[result.verdict] ?? 2;
}

await main();
