// Preloaded by run-browser-scripts.mjs (node --import) into each browser-only script: screenshots every open page
// before it is closed, or when the script crashes, into BROWSER_ONLY_SHOTS. The runner deletes them if the script
// passes. Nothing is redacted in the page: a page whose rendered content is not provably clean is not captured
// (RAI-154). The check reads the CDP layout snapshot, so it sees shadow DOM, field values and generated content.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { SCAN_LIMIT, sanitizeLog } from './browser-failure-artifacts.mjs';

const directory = process.env.BROWSER_ONLY_SHOTS;
const CAPTURE_TIMEOUT_MS = 10_000;
// Their pixels cannot be checked as text.
const OPAQUE_NODES = new Set(['CANVAS', 'VIDEO', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED']);
// Painted on screen but absent from the layout text.
const VISIBLE_ATTRIBUTES = new Set(['alt', 'label', 'placeholder', 'value']);
const browsers = new Set();
const captured = new WeakSet();
let count = 0;

// Rendered text as read on screen: pieces of the same inline flow, or boxes that touch on a line, are joined so a
// secret split between nodes is seen whole; other boxes go on separate lines.
function isClean({ documents, strings }) {
  return documents.every(({ nodes, layout }) => {
    if (nodes.nodeName.some((name) => OPAQUE_NODES.has(strings[name]?.toUpperCase()))) return false;
    let text = '';
    let previous;
    let boundary = false;
    layout.nodeIndex.forEach((_, index) => {
      if (layout.text[index] < 0) {
        const display = strings[layout.styles[index][0]];
        boundary ||= Boolean(display) && display !== 'inline' && display !== 'contents';
        return;
      }
      const [x, y, width, height] = layout.bounds[index];
      const touching = previous && Math.abs(x - previous.right) <= 1 && y < previous.bottom && y + height > previous.top;
      if (boundary && !touching) text += '\n';
      text += strings[layout.text[index]];
      previous = { right: x + width, top: y, bottom: y + height };
      boundary = false;
    });
    const values = [...nodes.inputValue.value, ...nodes.textValue.value].map((value) => strings[value]);
    nodes.nodeName.forEach((_, index) => {
      const attributes = nodes.attributes[index] ?? [];
      for (let at = 0; at < attributes.length; at += 2) {
        if (VISIBLE_ATTRIBUTES.has(strings[attributes[at]])) values.push(strings[attributes[at + 1]]);
      }
      if (strings[nodes.nodeName[nodes.parentIndex[index]]] === 'OPTION') values.push(strings[nodes.nodeValue[index]]);
    });
    const all = [text, ...values].join('\n').replace(/\r\n?/g, '\n');
    // Fails closed: text too large to be checked in full is not published.
    return all.length <= SCAN_LIMIT && sanitizeLog(all) === all;
  });
}

// True only when the screenshot was written. Bounded: a hung renderer must not keep the script alive.
export async function capturePage(page, path, { timeout = CAPTURE_TIMEOUT_MS } = {}) {
  const end = Date.now() + timeout;
  let expired = false;
  let session;
  let timer;
  // Detaching also rejects the CDP calls still in flight.
  const detach = () => {
    session?.detach().catch(() => {});
    session = undefined;
  };
  const attempt = async () => {
    if (page.frames().length > 1) return false;
    session = await page.context().newCDPSession(page);
    const check = async () => isClean(await session.send('DOMSnapshot.captureSnapshot', { computedStyles: ['display'] }));
    try {
      // Expiry is checked before each step: nothing new starts after the deadline.
      if (expired || !(await check()) || expired) return false;
      // Playwright cannot abort a screenshot, so it only gets the time left (0 would mean no limit).
      const image = await page.screenshot({ timeout: Math.max(1, end - Date.now()) });
      // Checked again: the page may have changed while the image was taken.
      if (expired || !(await check()) || expired) return false;
      writeFileSync(path, image);
      return true;
    } finally {
      detach();
    }
  };
  const deadline = new Promise((done) => {
    timer = setTimeout(() => {
      expired = true;
      detach();
      done(false);
    }, timeout);
  });
  try {
    return await Promise.race([attempt(), deadline]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function capture(contexts) {
  for (const page of contexts.flatMap((context) => context.pages())) {
    if (captured.has(page)) continue;
    captured.add(page);
    count += 1;
    if (!(await capturePage(page, join(directory, `page-${count}.png`)))) {
      process.stderr.write('A failure screenshot was not taken.\n');
    }
  }
}

function captureBeforeClose(target, contexts) {
  const close = target.close.bind(target);
  target.close = async (...args) => {
    await capture(contexts());
    return close(...args);
  };
}

if (directory) {
  const launch = chromium.launch.bind(chromium);
  chromium.launch = async (...args) => {
    const browser = await launch(...args);
    browsers.add(browser);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (...options) => {
      const context = await newContext(...options);
      captureBeforeClose(context, () => [context]);
      return context;
    };
    captureBeforeClose(browser, () => browser.contexts());
    return browser;
  };
  process.once('uncaughtException', (error) => {
    // The job log is public: the error goes out through the same sanitizer as the rest.
    process.stderr.write(`${sanitizeLog(String(error?.stack ?? error))}\n`);
    capture([...browsers].flatMap((browser) => browser.contexts())).finally(() => process.exit(1));
  });
}
