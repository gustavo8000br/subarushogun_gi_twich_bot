import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const appOrigin = process.env.APP_ORIGIN ?? 'https://localhost:3000';
const parsedOrigin = new URL(appOrigin);
assert.equal(parsedOrigin.protocol, 'https:', 'browser-only overlay test requires HTTPS');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(parsedOrigin.hostname), 'APP_ORIGIN must be loopback');

const refs = Array.from({ length: 8 }, (_, index) => `REF${String(index).padStart(19, '0')}`);
const tokens = Array.from({ length: 8 }, (_, index) => `${String(index + 1).repeat(43)}`);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? 'chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const contexts = [];

function widgetPayload(value, extraStyle = {}) {
  return {
    sourceType: 'account_label', value, fallbackText: 'No value', productLocale: 'en',
    messages: { 'overlay.status.unavailable': 'Source unavailable' },
    style: { fontSize: 32, textColor: '#FFFFFF', backgroundColor: '#000000', backgroundOpacity: 0, ...extraStyle },
  };
}

try {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  contexts.push(context);
  const page = await context.newPage();
  const calls = [];
  let mode = 'ok';
  let activeValue = 'Account 1';
  let extraStyle = {};
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === parsedOrigin.origin && url.pathname === '/overlay/api/widget') {
      calls.push({ method: request.method(), headers: request.headers() });
      if (mode === 'unauthorized') return route.fulfill({ status: 401, body: '{}' });
      if (mode === 'revoked') return route.fulfill({ status: 403, body: '{}' });
      if (mode === 'missing') return route.fulfill({ status: 404, body: '{}' });
      if (mode === 'stale') return route.fulfill({ status: 503, body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(widgetPayload(activeValue, extraStyle)) });
    }
    return route.continue();
  });

  await page.goto(`${appOrigin}/overlay?ref=${refs[0]}#${tokens[0]}`);
  await page.getByText('Account 1').waitFor();
  assert.equal(new URL(page.url()).pathname, '/overlay', 'the widget link opens the Next overlay route without a redirect');
  assert.equal(new URL(page.url()).hash, '', 'capability fragment is removed from the visible URL');
  const retiredAlias = await context.request.get(`${appOrigin}/overlay.html?ref=${refs[0]}`, { maxRedirects: 0 });
  assert.equal(retiredAlias.status(), 404, 'the retired /overlay.html alias is not served or redirected (OPS-15 cutover wave 3)');
  assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), `overlay-capability:${refs[0]}`), tokens[0]);
  const initialCall = calls.find((call) => call.headers.authorization === `Bearer ${tokens[0]}`);
  assert.ok(initialCall, 'widget read carries the fragment capability as a bearer token');
  assert.equal(initialCall.method, 'GET');
  assert.equal(initialCall.headers.cookie, undefined, 'overlay read does not send panel cookies');

  activeValue = 'Account 2';
  await page.getByText('Account 2').waitFor({ timeout: 2500 });
  mode = 'stale';
  await page.waitForFunction(() => document.querySelector('#overlay-widget')?.classList.contains('is-stale'));
  assert.equal(await page.locator('#overlay-value').textContent(), 'Account 2', 'temporary API failure retains last good value');
  mode = 'ok';
  activeValue = 'Account refreshed';
  await page.getByText('Account refreshed').waitFor({ timeout: 2500 });
  await page.waitForFunction(() => !document.querySelector('#overlay-widget')?.classList.contains('is-stale'));

  activeValue = '';
  await page.waitForFunction(() => document.querySelector('#overlay-value')?.textContent === 'No value', null, { timeout: 2500 });
  activeValue = 'Account refreshed';
  await page.getByText('Account refreshed').waitFor({ timeout: 2500 });

  await page.reload();
  await page.getByText('Account refreshed').waitFor();
  assert.equal(new URL(page.url()).hash, '', 'reload recovers capability from per-reference session storage');
  mode = 'revoked';
  await page.waitForFunction(() => document.querySelector('#overlay-status')?.textContent === 'Source unavailable');
  await page.waitForFunction((key) => sessionStorage.getItem(key) === null, `overlay-capability:${refs[0]}`);
  assert.equal(await page.locator('#overlay-value').textContent(), '', 'revocation clears the rendered value');

  for (const [modeName, statusCode] of [['unauthorized', 401], ['missing', 404]]) {
    mode = modeName;
    await page.goto(`${appOrigin}/overlay?ref=${refs[0]}#${tokens[0]}`);
    await page.waitForFunction(() => document.querySelector('#overlay-status')?.textContent === 'Source unavailable');
    await page.waitForFunction((key) => sessionStorage.getItem(key) === null, `overlay-capability:${refs[0]}`);
    assert.equal(await page.locator('#overlay-value').textContent(), '', `HTTP ${statusCode} clears overlay content`);
  }

  // RAI-70 / FT-61: in a 320x60 source the unauthorized line stays visible, both on a fresh load and after a widget
  // with the new-widget default box (640x100, 8 px margins) has rendered and is then revoked.
  extraStyle = { width: 640, height: 100, marginTop: 8, marginRight: 8, marginBottom: 8, marginLeft: 8 };
  await page.setViewportSize({ width: 320, height: 60 });
  for (const renderFirst of [false, true]) {
    mode = renderFirst ? 'ok' : 'unauthorized';
    await page.goto('about:blank');
    await page.goto(`${appOrigin}/overlay?ref=${refs[0]}#${tokens[0]}`);
    if (renderFirst) {
      await page.getByText('Account refreshed').waitFor();
      mode = 'unauthorized';
    }
    await page.waitForFunction(() => ['Source unavailable', 'Fonte indisponível'].includes(document.querySelector('#overlay-status')?.textContent));
    const status = page.locator('#overlay-status');
    assert.ok(await status.isVisible(), 'the unauthorized status is rendered in a 320x60 source');
    const box = await status.boundingBox();
    assert.ok(box.width > 0 && box.height > 0 && box.x >= 0 && box.y >= 0 && box.x + box.width <= 320 && box.y + box.height <= 60,
      `the whole unauthorized status fits inside 320x60: ${JSON.stringify(box)}`);
  }

  const isolatedPages = [];
  for (let index = 1; index < refs.length; index += 1) {
    const isolatedContext = await browser.newContext({ ignoreHTTPSErrors: true });
    contexts.push(isolatedContext);
    const isolatedPage = await isolatedContext.newPage();
    await isolatedPage.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === parsedOrigin.origin && url.pathname === '/overlay/api/widget') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(widgetPayload(`Account ${index + 1}`)) });
      }
      return route.continue();
    });
    await isolatedPage.goto(`${appOrigin}/overlay?ref=${refs[index]}#${tokens[index]}`);
    await isolatedPage.getByText(`Account ${index + 1}`).waitFor();
    isolatedPages.push(isolatedPage);
  }
  for (let index = 1; index < refs.length; index += 1) {
    const storage = await isolatedPages[index - 1].evaluate(() => Object.keys(sessionStorage));
    assert.deepEqual(storage, [`overlay-capability:${refs[index]}`], `source ${index + 1} stores only its own reference capability`);
  }

  console.log(`PASS overlay browser-only: Next /overlay route without redirect, retired /overlay.html alias, fragment cleanup, bearer without cookies, current account refresh, empty-value fallback, stale recovery, reload, 401/403/404 clearing, unauthorized status inside a 320x60 source, and ${refs.length} isolated sources.`);
  console.log('Boundary: API responses are intercepted fixtures; no database, Twitch, Docker, OBS, or CEF interaction was performed.');
}
finally {
  await Promise.all(contexts.map((context) => context.close()));
  await browser.close();
}
