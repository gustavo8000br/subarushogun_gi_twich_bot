// RAI-150: on Linux, Chromium aborts in-flight connections (loopback included) with net::ERR_NETWORK_CHANGED when the host's
// interfaces change. The CI runner changes them all the time: other test files create and remove Docker networks in parallel.
// Only that abort is answered by navigating again, a bounded number of times; every other failure is thrown as it is.
const NETWORK_CHANGED = 'net::ERR_NETWORK_CHANGED';
// After an abort, a retry can collide with a navigation the aborted page started itself (its error page, or a reload after a
// script failed to load). Tolerated only once a network change was actually seen.
const AFTERMATH = ['chrome-error://chromewebdata', 'is interrupted by another navigation'];

/**
 * Opens `url` and, with `readyPath`, waits for the response of that path (the one the page needs before it renders).
 * @returns {Promise<any>} the ready response, or undefined without `readyPath`
 */
export async function openAcrossNetworkChanges(page, url, { readyPath, timeout = 90_000, attempts = 4 } = {}) {
  let networkChanged = false;
  for (let attempt = 1; ; attempt += 1) {
    const failed = [];
    let abortedByNetworkChange;
    const changed = new Promise((resolve) => { abortedByNetworkChange = resolve; });
    const onRequestFailed = (request) => {
      const errorText = request.failure()?.errorText ?? '';
      failed.push(`${new URL(request.url()).pathname} ${errorText}`);
      if (errorText !== NETWORK_CHANGED) return;
      networkChanged = true;
      abortedByNetworkChange(null);
    };
    page.on('requestfailed', onRequestFailed);
    try {
      const ready = readyPath
        ? page.waitForResponse((response) => new URL(response.url()).pathname === readyPath, { timeout })
        : undefined;
      ready?.catch(() => {}); // an abandoned attempt leaves its wait behind
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
      if (!ready) return undefined;
      const response = await Promise.race([ready, changed]);
      if (response) return response;
      if (attempt >= attempts) throw new Error(`${NETWORK_CHANGED} on every one of ${attempts} attempts to open ${url}`);
    } catch (error) {
      networkChanged ||= error.message.includes(NETWORK_CHANGED);
      const retry = error.message.includes(NETWORK_CHANGED) || (networkChanged && AFTERMATH.some((text) => error.message.includes(text)));
      if (attempt < attempts && retry) continue;
      throw new Error(`Could not open ${url} on attempt ${attempt} (failed requests: ${failed.join('; ') || 'none'}): ${error.message}`, { cause: error });
    } finally {
      page.off('requestfailed', onRequestFailed);
    }
  }
}
