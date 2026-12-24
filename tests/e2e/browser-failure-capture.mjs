// Preloaded by run-browser-scripts.mjs (node --import) into each browser-only script: screenshots every open page
// before it is closed, or when the script crashes, into BROWSER_ONLY_SHOTS. The runner deletes them if the script
// passes. Visible text and field values are redacted first; a page that cannot be redacted is not captured.
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { REDACTIONS } from './browser-failure-artifacts.mjs';

const directory = process.env.BROWSER_ONLY_SHOTS;
const browsers = new Set();
const captured = new WeakSet();
let count = 0;

/* global NodeFilter */
function redactDocument(rules) {
  const clean = (value) => rules.reduce((result, [source, flags, replacement]) => result.replace(new RegExp(source, flags), replacement), value);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) node.nodeValue = clean(node.nodeValue);
  for (const field of document.querySelectorAll('input, textarea')) if (field.type !== 'file') field.value = clean(field.value);
}

async function capture(contexts) {
  for (const page of contexts.flatMap((context) => context.pages())) {
    if (captured.has(page)) continue;
    captured.add(page);
    try {
      for (const frame of page.frames()) await frame.evaluate(redactDocument, REDACTIONS);
      count += 1;
      await page.screenshot({ path: join(directory, `page-${count}.png`), timeout: 5000 });
    } catch {
      process.stderr.write('A failure screenshot could not be taken.\n');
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
    console.error(error);
    capture([...browsers].flatMap((browser) => browser.contexts())).finally(() => process.exit(1));
  });
}
