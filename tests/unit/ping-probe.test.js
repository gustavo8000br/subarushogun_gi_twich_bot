import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  evaluatePingProbe,
  parseReplyMs,
  projectHealthSample,
  runPingProbe,
} from '../../apps/infra/src/ping-probe.mjs';

const script = fileURLToPath(new URL('../../apps/infra/scripts/probe-ping-health.mjs', import.meta.url));
const at = (seconds) => new Date(seconds * 1000).toISOString();
const sample = (seconds, pingMs) => ({ at: at(seconds), httpStatus: 200, twitchApi: 'connected', pingMs });
const reply = (seconds, ms) => ({ at: at(seconds), ms });

describe('TS-24 ping probe: reply input', () => {
  it('accepts only the number, with or without the ms suffix', () => {
    expect(parseReplyMs('222')).toBe(222);
    expect(parseReplyMs(' 222ms ')).toBe(222);
    expect(parseReplyMs('Pong 🏓 - v0.3.0-beta - 222ms.')).toBeNull();
    expect(parseReplyMs('-1')).toBeNull();
    expect(parseReplyMs('')).toBeNull();
  });
});

describe('TS-24 ping probe: recorded sample', () => {
  it('keeps only time, HTTP status, API state and ping', () => {
    const body = {
      status: 'ok', product_version: 'v0', secret: 'x',
      dependencies: { twitch_api: 'connected', twitch_api_ping_ms: 219, uid: '1' },
    };
    expect(projectHealthSample(0, 200, body)).toEqual(sample(0, 219));
  });

  it('drops unexpected values instead of copying them', () => {
    const body = { dependencies: { twitch_api: 'Bearer abc.def', twitch_api_ping_ms: '219' } };
    expect(projectHealthSample(0, 503, body)).toEqual({ at: at(0), httpStatus: 503, twitchApi: null, pingMs: null });
    expect(projectHealthSample(0, 200, null)).toEqual({ at: at(0), httpStatus: 200, twitchApi: null, pingMs: null });
  });
});

describe('TS-24 ping probe: verdict (AC-D8-9)', () => {
  it('matches when a sample inside the 30 s window has the replied number', () => {
    const result = evaluatePingProbe({ samples: [sample(110, 215), sample(120, 222)], reply: reply(140, 222) });
    expect(result).toMatchObject({ verdict: 'match', replyMs: 222, replyAt: at(140), matchedAt: at(120), deltaSeconds: -20, observedMs: [215, 222] });
  });

  it('ignores an equal number outside the window', () => {
    const samples = [sample(69, 222), sample(70, 215), sample(100, 215), sample(131, 215)];
    expect(evaluatePingProbe({ samples, reply: reply(100, 222) })).toMatchObject({ verdict: 'mismatch', observedMs: [215] });
  });

  it('is inconclusive, not a mismatch, when the window is not covered on both sides', () => {
    for (const samples of [[sample(90, 215), sample(131, 215)], [sample(70, 215), sample(110, 215)]]) {
      expect(evaluatePingProbe({ samples, reply: reply(100, 222) })).toMatchObject({ verdict: 'inconclusive', reason: 'window_not_covered' });
    }
  });

  it('does not let failed samples cover the window (RAI-156)', () => {
    for (const samples of [
      [sample(70, null), sample(100, 215), sample(130, 215)],
      [sample(70, 215), sample(100, 215), sample(130, null)],
      [sample(70, null), sample(100, 215), sample(130, null)],
    ]) {
      expect(evaluatePingProbe({ samples, reply: reply(100, 222) })).toMatchObject({ verdict: 'inconclusive', reason: 'window_not_covered' });
    }
  });

  it('is inconclusive without a reply or without a measured sample in the window', () => {
    expect(evaluatePingProbe({ samples: [sample(0, 215)], reply: null })).toMatchObject({ verdict: 'inconclusive', reason: 'no_reply' });
    expect(evaluatePingProbe({ samples: [sample(100, null)], reply: reply(100, 222) })).toMatchObject({ verdict: 'inconclusive', reason: 'no_sample' });
  });
});

function fakeRun({ pings, replyAtSeconds, replyMs = 222, maxSeconds = 600, fail = false }) {
  let clockMs = 0;
  const records = [];
  return {
    records,
    result: runPingProbe({
      fetchHealth: async () => {
        if (fail) throw new Error('connect ECONNREFUSED secret');
        return { httpStatus: 200, body: { dependencies: { twitch_api: 'connected', twitch_api_ping_ms: pings(clockMs / 1000) } } };
      },
      now: () => clockMs,
      sleep: async (ms) => { clockMs += ms; },
      takeReply: () => (replyAtSeconds !== undefined && clockMs >= replyAtSeconds * 1000 ? reply(replyAtSeconds, replyMs) : null),
      record: (entry) => records.push(entry),
      intervalMs: 5000,
      maxDurationMs: maxSeconds * 1000,
    }),
  };
}

describe('TS-24 ping probe: sampling loop', () => {
  it('stops as soon as the match is proven', async () => {
    const run = fakeRun({ pings: () => 222, replyAtSeconds: 40 });
    expect((await run.result).verdict).toBe('match');
    expect(run.records.at(-1).at).toBe(at(40));
  });

  it('keeps sampling until the window after the reply is covered before reporting a mismatch', async () => {
    const run = fakeRun({ pings: () => 215, replyAtSeconds: 40 });
    expect((await run.result).verdict).toBe('mismatch');
    expect(run.records.at(-1).at).toBe(at(70));
  });

  it('gives up after the maximum duration without a reply', async () => {
    const run = fakeRun({ pings: () => 215, maxSeconds: 60 });
    expect(await run.result).toMatchObject({ verdict: 'inconclusive', reason: 'no_reply' });
    expect(run.records.at(-1).at).toBe(at(60));
  });

  it('records a failed request without the error text', async () => {
    const run = fakeRun({ pings: () => 215, maxSeconds: 5, fail: true });
    await run.result;
    expect(run.records[0]).toEqual({ at: at(0), httpStatus: null, twitchApi: null, pingMs: null, error: 'request_failed' });
    expect(JSON.stringify(run.records)).not.toContain('secret');
  });
});

function runCli(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args]);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(input);
  });
}

describe('TS-24 ping probe: command line', () => {
  it('samples /health, reads the number from stdin and exits 0 on a match', async () => {
    const server = createServer((_request, response) => {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ dependencies: { twitch_api: 'connected', twitch_api_ping_ms: 222 } }));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const url = `http://127.0.0.1:${server.address().port}/health`;
      const run = await runCli(['--url', url, '--interval-s', '1', '--max-s', '10'], 'chat text\n222ms\n');
      const lines = run.stdout.trim().split('\n').map((line) => JSON.parse(line));
      expect(run.code).toBe(0);
      expect(lines.at(-1)).toMatchObject({ type: 'result', verdict: 'match', replyMs: 222 });
      expect(run.stdout + run.stderr).not.toContain('chat text');
    } finally {
      server.close();
    }
  }, 20000);

  it('exits 2 on invalid options without echoing the URL', async () => {
    for (const args of [['--url', 'https://user:pass@localhost/health'], ['--interval-s', '30'], ['--nope']]) {
      const run = await runCli(args, '');
      expect(run.code).toBe(2);
      expect(run.stderr).toContain('Usage');
      expect(run.stderr).not.toContain('pass@');
    }
  });
});
