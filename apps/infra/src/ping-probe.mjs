/**
 * TS-24 (AC-D8-9): pure core of the live `!fila ping` probe. It compares the number the
 * bot replied in chat with `/health` `twitch_api_ping_ms` sampled inside the 30 s window.
 * Samples carry no token, UID or chat text.
 */

/** Lifetime of the shared measurement read by both `/health` and `ping`. */
export const WINDOW_MS = 30_000;

/** @typedef {{ at: string, httpStatus: number | null, twitchApi: string | null, pingMs: number | null, error?: string }} Sample */
/** @typedef {{ at: string, ms: number }} Reply */

/**
 * Only the number is accepted, so a pasted chat line is never kept.
 * @param {string} line
 */
export function parseReplyMs(line) {
  const match = /^\s*(\d{1,6})\s*(?:ms)?\s*$/i.exec(line);
  return match ? Number(match[1]) : null;
}

/**
 * Allowlisted projection of a `/health` response.
 * @param {number} atMs
 * @param {number} httpStatus
 * @param {any} body
 * @returns {Sample}
 */
export function projectHealthSample(atMs, httpStatus, body) {
  const api = body?.dependencies?.twitch_api;
  const ping = body?.dependencies?.twitch_api_ping_ms;
  return {
    at: new Date(atMs).toISOString(),
    httpStatus,
    twitchApi: typeof api === 'string' && /^[a-z_]{1,32}$/.test(api) ? api : null,
    pingMs: Number.isInteger(ping) && ping >= 0 ? ping : null,
  };
}

/**
 * `mismatch` is only reported when measured samples cover the window on both sides of the reply.
 * @param {{ samples: Sample[], reply: Reply | null, windowMs?: number }} input
 */
export function evaluatePingProbe({ samples, reply, windowMs = WINDOW_MS }) {
  if (!reply) return { verdict: 'inconclusive', reason: 'no_reply', sampleCount: samples.length };
  const replyMs = Date.parse(reply.at);
  const offset = (entry) => Date.parse(entry.at) - replyMs;
  const measured = samples.filter((entry) => entry.pingMs !== null && Math.abs(offset(entry)) <= windowMs);
  const base = {
    replyMs: reply.ms,
    replyAt: reply.at,
    sampleCount: samples.length,
    observedMs: [...new Set(measured.map((entry) => entry.pingMs))],
  };
  const [closest] = measured
    .filter((entry) => entry.pingMs === reply.ms)
    .sort((a, b) => Math.abs(offset(a)) - Math.abs(offset(b)));
  if (closest) return { verdict: 'match', ...base, matchedAt: closest.at, deltaSeconds: Math.round(offset(closest) / 1000) };
  if (measured.length === 0) return { verdict: 'inconclusive', reason: 'no_sample', ...base };
  const covered = samples.some((entry) => entry.pingMs !== null && offset(entry) <= -windowMs)
    && samples.some((entry) => entry.pingMs !== null && offset(entry) >= windowMs);
  return covered ? { verdict: 'mismatch', ...base } : { verdict: 'inconclusive', reason: 'window_not_covered', ...base };
}

/**
 * Samples until a match is proven, the window after the reply has passed, or (without
 * a reply) the maximum duration ends.
 * @param {{
 *   fetchHealth: () => Promise<{ httpStatus: number, body: any }>,
 *   now: () => number,
 *   sleep: (ms: number) => Promise<unknown>,
 *   takeReply: () => Reply | null,
 *   record: (sample: Sample) => void,
 *   intervalMs: number,
 *   maxDurationMs: number,
 *   isAborted?: () => boolean,
 * }} dependencies
 */
export async function runPingProbe({ fetchHealth, now, sleep, takeReply, record, intervalMs, maxDurationMs, isAborted = () => false }) {
  const startedAt = now();
  /** @type {Sample[]} */
  const samples = [];
  let reply = null;
  for (;;) {
    let entry;
    try {
      const { httpStatus, body } = await fetchHealth();
      entry = projectHealthSample(now(), httpStatus, body);
    } catch {
      entry = { at: new Date(now()).toISOString(), httpStatus: null, twitchApi: null, pingMs: null, error: 'request_failed' };
    }
    samples.push(entry);
    record(entry);
    reply ??= takeReply();
    const result = evaluatePingProbe({ samples, reply });
    const finished = reply
      ? result.verdict === 'match' || now() >= Date.parse(reply.at) + WINDOW_MS
      : now() - startedAt >= maxDurationMs;
    if (finished || isAborted()) return result;
    await sleep(intervalMs);
  }
}
