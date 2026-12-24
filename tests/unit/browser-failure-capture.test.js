import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { capturePage } from '../e2e/browser-failure-capture.mjs';
import { killAfter } from '../e2e/browser-run-policy.mjs';

// Inside the project: nothing is written to the system temporary directory.
const base = fileURLToPath(new URL('../../.local/', import.meta.url));
mkdirSync(base, { recursive: true });
const directory = mkdtempSync(join(base, 'capture-test-'));
afterAll(() => rmSync(directory, { recursive: true, force: true }));

// Minimal DOMSnapshot.captureSnapshot result. Each entry is [nodeName, text or null, display, x].
function snapshot(entries, { inputValue, attributes = [] } = {}) {
  const strings = [];
  const id = (value) => (value === null ? -1 : strings.push(value) - 1);
  const nodeName = entries.map(([name]) => id(name));
  const layout = {
    nodeIndex: entries.map((_, index) => index),
    text: entries.map(([, text]) => id(text)),
    styles: entries.map(([, , display = 'inline']) => [id(display)]),
    bounds: entries.map(([, , , x], index) => [x ?? index * 500, 0, 10, 10]),
  };
  const values = inputValue ? { index: [0], value: [id(inputValue)] } : { index: [], value: [] };
  const nodes = {
    nodeName,
    nodeValue: entries.map(([, text]) => id(text)),
    parentIndex: entries.map((_, index) => index - 1),
    attributes: [attributes.map(id)],
    inputValue: values,
    textValue: { index: [], value: [] },
  };
  return { strings, documents: [{ nodes, layout }] };
}

const clean = snapshot([['DIV', null, 'block'], ['#text', 'Queue paused']]);

function fakePage(snapshots, { frames = 1, send } = {}) {
  const results = [snapshots].flat();
  const session = {
    send: send ?? vi.fn(async () => (results.length > 1 ? results.shift() : results[0])),
    detach: vi.fn(async () => {}),
  };
  return {
    frames: () => Array.from({ length: frames }),
    context: () => ({ newCDPSession: async () => session }),
    screenshot: vi.fn(async () => Buffer.from('png')),
  };
}

let count = 0;
async function run(page, options) {
  count += 1;
  const path = join(directory, `${count}.png`);
  const taken = await capturePage(page, path, options);
  expect(existsSync(path)).toBe(taken);
  return taken;
}

describe('browser-only failure capture (RAI-154)', () => {
  it('writes the screenshot of a page whose rendered text is clean', async () => {
    const page = fakePage(clean);
    expect(await run(page)).toBe(true);
    expect(readFileSync(join(directory, `${count}.png`), 'utf8')).toBe('png');
  });

  it.each([
    ['a link split across inline nodes', snapshot([['#text', 'https://localhost:3000/overlay?re'], ['SPAN', null], ['#text', 'f=a#e2e-secret-0001']])],
    ['a header split across touching blocks', snapshot([['#text', 'Bear', 'block', 0], ['DIV', null, 'block'], ['#text', 'er shortvalue1', 'block', 10]])],
    ['an input value', snapshot([['INPUT', null]], { inputValue: 'https://localhost:3000/overlay#abc123def' })],
    ['a placeholder', snapshot([['INPUT', null]], { attributes: ['placeholder', 'token=abc123'] })],
    ['the text of an option', snapshot([['OPTION', null], ['#text', 'token=abc123', 'inline', 0]])],
    ['a canvas that cannot be read', snapshot([['CANVAS', null, 'block']])],
    ['an embedded frame', snapshot([['IFRAME', null, 'block']])],
  ])('does not capture %s', async (_, document) => {
    const page = fakePage(document);
    expect(await run(page)).toBe(false);
    expect(page.screenshot).not.toHaveBeenCalled();
  });

  it('keeps unrelated blocks apart so ordinary pages are still captured', async () => {
    const page = fakePage(snapshot([['#text', 'Queuenumberoneofthelist'], ['DIV', null, 'block'], ['#text', 'Position2waitingforturn']]));
    expect(await run(page)).toBe(true);
  });

  it('does not capture a page with child frames', async () => {
    expect(await run(fakePage(clean, { frames: 2 }))).toBe(false);
  });

  it('discards the screenshot when the text changed while it was taken', async () => {
    const page = fakePage([clean, snapshot([['#text', 'token=abc123']])]);
    expect(await run(page)).toBe(false);
    expect(page.screenshot).toHaveBeenCalled();
  });

  it('does not capture when the check fails', async () => {
    expect(await run(fakePage(clean, { send: async () => { throw new Error('closed'); } }))).toBe(false);
  });

  it('gives up on a hung renderer and writes nothing, even if it answers later', async () => {
    let answer;
    const page = fakePage(clean, { send: () => new Promise((done) => { answer = done; }) });
    expect(await run(page, { timeout: 20 })).toBe(false);
    answer(clean);
    await new Promise((done) => setTimeout(done, 20));
    expect(existsSync(join(directory, `${count}.png`))).toBe(false);
  });

  it.each([
    ['a secret before the part the sanitizer would keep', `token=abc123\n${'ok '.repeat(200_000)}`],
    ['text too large to be checked in full', 'ok '.repeat(200_000)],
  ])('does not capture %s', async (_, text) => {
    const page = fakePage(snapshot([['#text', text]]));
    expect(await run(page)).toBe(false);
    expect(page.screenshot).not.toHaveBeenCalled();
  });

  it('detaches on expiry and takes no screenshot when the first check answers late', async () => {
    let answer;
    const send = vi.fn(() => new Promise((done) => { answer = done; }));
    const detach = vi.fn(async () => {});
    const page = fakePage(clean);
    page.context = () => ({ newCDPSession: async () => ({ send, detach }) });
    expect(await run(page, { timeout: 20 })).toBe(false);
    expect(detach).toHaveBeenCalled();
    answer(clean);
    await new Promise((done) => setTimeout(done, 20));
    expect(page.screenshot).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('checks nothing when the CDP session opens after the deadline', async () => {
    let open;
    const session = { send: vi.fn(), detach: vi.fn(async () => {}) };
    const page = fakePage(clean);
    page.context = () => ({ newCDPSession: () => new Promise((done) => { open = done; }) });
    expect(await run(page, { timeout: 20 })).toBe(false);
    open(session);
    await new Promise((done) => setTimeout(done, 20));
    expect(session.send).not.toHaveBeenCalled();
    expect(session.detach).toHaveBeenCalled();
    expect(page.screenshot).not.toHaveBeenCalled();
  });

  it('gives the screenshot only the time left', async () => {
    const send = async () => new Promise((done) => setTimeout(() => done(clean), 30));
    const page = fakePage(clean, { send });
    expect(await run(page, { timeout: 1000 })).toBe(true);
    expect(page.screenshot.mock.calls[0][0].timeout).toBeLessThan(1000);
  });

  it('kills a script that does not finish, and leaves a finished one alone', async () => {
    const hung = spawn(process.execPath, ['-e', 'for (;;) {}']);
    const expired = vi.fn();
    killAfter(hung, 100, expired);
    const signal = await new Promise((done) => hung.once('exit', (_, reason) => done(reason)));
    expect(signal).toBe('SIGKILL');
    expect(expired).toHaveBeenCalledTimes(1);

    const quick = spawn(process.execPath, ['-e', '']);
    const unused = vi.fn();
    killAfter(quick, 5000, unused);
    await new Promise((done) => quick.once('exit', done));
    expect(unused).not.toHaveBeenCalled();
  });
});
