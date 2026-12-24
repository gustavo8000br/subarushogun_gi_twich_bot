// Pure core of the leak check (OPS-27, FT-45): text in, findings out. No imports, file system or Git,
// so it runs without node_modules. A finding never carries the matched value, its length or context.
// Sources per rule family: docs/stories/OPS-27/story.md, "Architect opinion - FT-45".

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;

const LOCATION_KINDS = new Set(['file', 'commit-message', 'pr-body', 'issue-body']);

// Matched line by line. A named group `v` or `u` holds the secret part, tested against PLACEHOLDER.
/** @type {[string, RegExp][]} */
const RULES = [
  ['session-url', /(?:(?<![a-z0-9-])|(?<=%(?:25)?2f))claude\.ai(?::\d{1,5})?(?:\\?\/|%(?:25)?2f)(?:code|chat|share)(?:\\?\/|%(?:25)?2f)(?=[a-z0-9_-]{0,80}\d)[a-z0-9_-]{16,}/gi],
  ['session-host', /(?:(?<![a-z0-9-])|(?<=%(?:25)?2f))claude(?:\.|%(?:25)?2e)ai(?::\d{1,5})?(?:\\?\/|%(?:25)?2f)/gi],
  ['session-trailer', /claude-session[ \t]*(?::|%(?:25)?3a)/gi],
  ['private-key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/g],
  ['github-token', /(?<![A-Za-z0-9_])(?:gh[pour]_[A-Za-z0-9]{36,}|ghs_[A-Za-z0-9._-]{36,}|github_pat_[A-Za-z0-9_]{22,})/g],
  ['anthropic-key', /(?<![A-Za-z0-9_-])sk-ant-[a-z]{2,10}\d{2}-[A-Za-z0-9_-]{20,}/g],
  ['openai-key', /(?<![A-Za-z0-9_-])sk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,}/g],
  ['linear-key', /(?<![A-Za-z0-9_])lin_(?:api|oauth)_[A-Za-z0-9]{20,}/g],
  ['aws-access-key-id', /(?<![A-Za-z0-9])(?:AKIA|ASIA)(?![A-Z0-9]{9}EXAMPLE)[A-Z0-9]{16}(?![A-Za-z0-9])/g],
  ['slack-token', /(?<![A-Za-z0-9])(?:xox[bp]|xoxe\.xapp|xapp|xwfp)-(?=[A-Za-z0-9-]{0,40}\d)[A-Za-z0-9-]{20,}/g],
  ['npm-token', /(?<![A-Za-z0-9_])npm_[A-Za-z0-9]{36}(?![A-Za-z0-9])/g],
  ['connection-string', /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|https?|wss?):\/\/[^\s/?#:@"'`<>]{0,256}:(?<v>[^\s/?#@"'`<>]{1,512})@(?!(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?![A-Za-z0-9.-]))/gi],
  ['assigned-secret', /(?:client[_-]?secret|access[_-]?token|refresh[_-]?token|api[_-]?key|secret[_-]?key)["']?[ \t]{0,8}[:=][ \t]{0,8}(?:(["'`])(?<v>(?=[^"'`\s]{0,200}\d)(?=[^"'`\s]{0,200}[A-Za-z])[A-Za-z0-9_~+/.=-]{16,512})\1|(?<u>(?=[A-Za-z0-9_~+/=-]{0,200}\d)(?=[A-Za-z0-9_~+/=-]{0,200}[A-Za-z])[A-Za-z0-9_~+/=-]{16,512})(?![A-Za-z0-9_~+/=.([-]))/gi],
];

const PLACEHOLDER = /^(?:\$.*|\{.*\}|\[.*\]|%[A-Za-z_]+%|\*+|x+|\.{3,}|password|pass|postgres|secret|changeme|example|test|senha|token)$/i;

// A real session link is never accepted, not even inside an allowlisted document.
const NEVER_ALLOWED = 'session-url';
const ALLOWABLE = new Set(RULES.map(([ruleId]) => ruleId).filter((ruleId) => ruleId !== NEVER_ALLOWED));

export class LeakCheckError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'LeakCheckError';
    this.code = code;
  }
}

const isExactPath = (path) =>
  typeof path === 'string' && path !== '' && !/[*?\\]|^\/|^[A-Za-z]:|(?:^|\/)\.{1,2}(?:\/|$)/.test(path);
const isNonEmptyList = (list, test) => Array.isArray(list) && list.length > 0 && list.every(test);

function checkEntries(entries) {
  const valid =
    Array.isArray(entries) &&
    entries.every(
      (entry) =>
        isNonEmptyList(entry?.paths, isExactPath) &&
        isNonEmptyList(entry.rules, (ruleId) => ALLOWABLE.has(ruleId)) &&
        typeof entry.reason === 'string' &&
        entry.reason.trim() !== '',
    );
  if (!valid) {
    throw new LeakCheckError(
      'INVALID_ALLOWLIST',
      'Every allowlist entry needs exact repository-relative paths, known rules (never session-url) and a reason.',
    );
  }
  return entries;
}

export function validateAllowlist(json) {
  if (json?.version !== 1) {
    throw new LeakCheckError('INVALID_ALLOWLIST', 'The allowlist must be a version 1 document.');
  }
  return checkEntries(json.entries);
}

function checkInput(text, location) {
  if (typeof text !== 'string' || !LOCATION_KINDS.has(location?.kind) || typeof location.name !== 'string' || !location.name) {
    throw new LeakCheckError('INVALID_INPUT', 'Expected a text string and a location with a known kind and a name.');
  }
  // The length test comes first so a huge string is refused without being encoded.
  if (text.length > MAX_INPUT_BYTES || new globalThis.TextEncoder().encode(text).length > MAX_INPUT_BYTES) {
    throw new LeakCheckError('INPUT_TOO_LARGE', `The input is above the limit of ${MAX_INPUT_BYTES} bytes.`);
  }
}

function lineHasLeak(line, pattern) {
  for (const match of line.matchAll(pattern)) {
    const secret = match.groups?.v ?? match.groups?.u;
    if (secret === undefined || !PLACEHOLDER.test(secret)) return true;
  }
  return false;
}

/**
 * @param {{ text?: any, location?: { kind: string, name: string },
 *   allowlist?: { paths: string[], rules: string[], reason: string }[] }} [input]
 */
export function scanText(input = {}) {
  const { text, location, allowlist = [] } = input;
  checkInput(text, location);
  checkEntries(allowlist);
  const { kind, name } = location;
  // Only files can be allowlisted: messages and bodies never are.
  const entries = kind === 'file' ? allowlist.filter((entry) => entry.paths.includes(name)) : [];
  const findings = [];
  const accepted = [];
  text.split(/\r\n|\r|\n/).forEach((line, index) => {
    for (const [ruleId, pattern] of RULES) {
      if (!lineHasLeak(line, pattern)) continue;
      const result = { ruleId, location: { kind, name }, line: index + 1 };
      const entry = entries.find((candidate) => candidate.rules.includes(ruleId));
      if (entry) accepted.push({ ...result, reason: entry.reason });
      else findings.push(result);
    }
  });
  return { findings, accepted };
}
