// What may leave the runner in a failure artifact (OPS-30 AC 4). The repository is public, so artifacts are too:
// capability links, credentials, headers and token-shaped values are removed, then the leak check core
// (apps/infra/src/leak-check.mjs) drops any line it still flags.
import { MAX_INPUT_BYTES, scanText } from '../../apps/infra/src/leak-check.mjs';

// [source, flags, replacement]: plain data so the same rules also run inside the page before a screenshot.
export const REDACTIONS = [
  // Query and fragment carry the overlay capability and the OAuth values.
  ['(\\bhttps?://[^\\s"\'<>?#]*)[?#][^\\s"\'<>]*', 'gi', '$1[redacted]'],
  ['(/overlay(?:\\.html)?/?)[?#][^\\s"\'<>]*', 'gi', '$1[redacted]'],
  ['\\b(authorization|set-cookie|cookie|x-csrf-token)\\b(["\']?\\s*[:=]).*', 'gi', '$1$2 [redacted]'],
  ['\\bbearer\\s+[^\\s"\']+', 'gi', 'Bearer [redacted]'],
  ['\\b(access_token|refresh_token|client_secret|token|secret|code|state)=[^\\s&"\'<>]+', 'gi', '$1=[redacted]'],
  // Opaque values: 32+ characters with a digit (script names and prose have none).
  ['(?<![A-Za-z0-9_-])(?=[A-Za-z_-]*[0-9])[A-Za-z0-9_-]{32,}', 'g', '[redacted]'],
];

export function redact(text) {
  return REDACTIONS.reduce((result, [source, flags, replacement]) => result.replace(new RegExp(source, flags), replacement), text);
}

export function sanitizeLog(text) {
  // Keep the end, where the failure is, well below the leak check input limit.
  // eslint-disable-next-line no-control-regex
  const plain = text.slice(-MAX_INPUT_BYTES / 4).replace(/\u001b\[[0-9;]*m/g, '');
  const clean = redact(plain);
  const flagged = new Set(scanText({ text: clean, location: { kind: 'file', name: 'artifact.log' } }).findings.map(({ line }) => line));
  return clean.split(/\r\n|\r|\n/).map((line, index) => (flagged.has(index + 1) ? '[line removed by leak check]' : line)).join('\n');
}
