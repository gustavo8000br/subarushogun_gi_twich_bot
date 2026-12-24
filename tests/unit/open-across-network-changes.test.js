import { describe, expect, it } from 'vitest';
import { openAcrossNetworkChanges } from '../helpers/open-across-network-changes.mjs';

const CHANGED = 'net::ERR_NETWORK_CHANGED';
const URL_UNDER_TEST = 'https://127.0.0.1:1234/widgets/';
const READY = '/api/localization/catalogs';
const okResponse = { url: () => `https://127.0.0.1:1234${READY}`, ok: () => true };

// Fake Playwright page: each navigation consumes one scripted outcome.
function fakePage(script) {
  const listeners = new Set();
  const waiters = [];
  const page = {
    navigations: 0,
    on: (_event, listener) => listeners.add(listener),
    off: (_event, listener) => listeners.delete(listener),
    listenerCount: () => listeners.size,
    waitForResponse: (predicate) => new Promise((resolve, reject) => waiters.push({ predicate, resolve, reject })),
    async goto() {
      const step = script[page.navigations] ?? {};
      page.navigations += 1;
      if (step.gotoError) throw new Error(`page.goto: ${step.gotoError} at ${URL_UNDER_TEST}`);
      setTimeout(() => {
        if (step.requestError) for (const listener of [...listeners]) listener({ url: () => `https://127.0.0.1:1234${READY}`, failure: () => ({ errorText: step.requestError }) });
        else if (step.timeout) waiters.at(-1)?.reject(new Error('page.waitForResponse: Timeout 5ms exceeded'));
        else waiters.at(-1)?.resolve(okResponse);
      }, 0);
      return null;
    },
  };
  return page;
}

describe('openAcrossNetworkChanges (RAI-150)', () => {
  it('navigates again when Chromium aborts the navigation because the host network changed', async () => {
    const page = fakePage([{ gotoError: CHANGED }, {}]);
    await expect(openAcrossNetworkChanges(page, URL_UNDER_TEST, { readyPath: READY })).resolves.toBe(okResponse);
    expect(page.navigations).toBe(2);
    expect(page.listenerCount()).toBe(0);
  });

  it('navigates again when the awaited request is the one aborted, instead of waiting for a response that never comes', async () => {
    const page = fakePage([{ requestError: CHANGED }, {}]);
    await expect(openAcrossNetworkChanges(page, URL_UNDER_TEST, { readyPath: READY })).resolves.toBe(okResponse);
    expect(page.navigations).toBe(2);
  });

  it('does not repeat any other navigation or response failure, and names the failed requests', async () => {
    const refused = fakePage([{ gotoError: 'net::ERR_CONNECTION_REFUSED' }]);
    await expect(openAcrossNetworkChanges(refused, URL_UNDER_TEST, { readyPath: READY })).rejects.toThrow('ERR_CONNECTION_REFUSED');
    expect(refused.navigations).toBe(1);
    const silent = fakePage([{ timeout: true }]);
    await expect(openAcrossNetworkChanges(silent, URL_UNDER_TEST, { readyPath: READY })).rejects.toThrow(/failed requests: none.*Timeout/);
    expect(silent.navigations).toBe(1);
  });

  it('survives the page reloading itself after an aborted request, but only once a network change was seen', async () => {
    const interrupted = 'Navigation to "a" is interrupted by another navigation to "b"';
    const page = fakePage([{ requestError: CHANGED }, { gotoError: interrupted }, {}]);
    await expect(openAcrossNetworkChanges(page, URL_UNDER_TEST, { readyPath: READY })).resolves.toBe(okResponse);
    expect(page.navigations).toBe(3);
    const quiet = fakePage([{ gotoError: interrupted }]);
    await expect(openAcrossNetworkChanges(quiet, URL_UNDER_TEST)).rejects.toThrow(/attempt 1.*interrupted/);
    expect(quiet.navigations).toBe(1);
  });

  it('gives up after a bounded number of network changes', async () => {
    const page = fakePage(Array.from({ length: 10 }, () => ({ gotoError: CHANGED })));
    await expect(openAcrossNetworkChanges(page, URL_UNDER_TEST)).rejects.toThrow(CHANGED);
    expect(page.navigations).toBe(4);
  });

  it('without a ready path only opens the page', async () => {
    const page = fakePage([{}]);
    await openAcrossNetworkChanges(page, URL_UNDER_TEST);
    expect(page.navigations).toBe(1);
  });
});
