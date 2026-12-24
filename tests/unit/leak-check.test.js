import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { LeakCheckError, MAX_INPUT_BYTES, scanText, validateAllowlist } from '../../apps/infra/src/leak-check.mjs';

// Every forbidden shape is assembled at run time, so the check never flags this file.
const join = (...parts) => parts.join('');
const rep = (char, size) => char.repeat(size);
const HOST = join('claude', '.', 'ai');
const TRAILER = join('Claude', '-', 'Session');
const BODY = join('Ab1', rep('x', 40));
const pem = (label) => join('-----', 'BEGIN ', label, '-----');
const conn = (scheme, password, host) => join(scheme, '://', 'app', ':', password, '@', host, '/db');
const assign = (name, value) => join(name, ' = ', '"', value, '"');

const file = { kind: 'file', name: 'docs/example.md' };
const scan = (text, location = file, allowlist) => scanText({ text, location, allowlist });
const rulesOf = (text, location, allowlist) => scan(text, location, allowlist).findings.map((f) => f.ruleId);

const positives = {
  'session-url': [
    join('https://', HOST, '/code/session_01', BODY),
    join('http://', HOST.toUpperCase(), '/chat/', BODY),
    join('https:\\/\\/', HOST, '\\/share\\/', BODY),
    join('https%3A%2F%2F', HOST, '%2Fcode%2F', BODY),
    join('www.', HOST, ':443%252Fcode%252F', BODY),
  ],
  'session-host': [
    join('see ', HOST, '/'),
    join('https://api.', HOST.toUpperCase(), '/x'),
    join('claude', '%2E', 'ai', '%2F'),
    join(HOST, '\\/'),
    join('https%3A%2F%2F', HOST, '%2F'),
    join('https%253A%252F%252F', HOST, '%252F'),
  ],
  'session-trailer': [
    join(TRAILER, ': value'),
    join(TRAILER.toUpperCase(), ' :value'),
    join(TRAILER.toLowerCase(), '%3A'),
  ],
  'private-key': [pem('PRIVATE KEY'), pem('RSA PRIVATE KEY'), pem('OPENSSH PRIVATE KEY'), pem('PGP PRIVATE KEY BLOCK')],
  'github-token': [
    join('gh', 'p_', rep('a', 36)),
    join('gh', 's_', rep('a', 20), '.', rep('b', 20)),
    join('github', '_pat_', rep('a', 22)),
  ],
  'anthropic-key': [join('sk-', 'ant-', 'api03-', rep('a', 24)), join('sk-', 'ant-', 'admin01-', rep('a', 24))],
  'openai-key': [join('sk-', 'proj-', rep('a', 24)), join('sk-', 'svcacct-', rep('a', 24))],
  'linear-key': [join('lin', '_api_', rep('a', 40)), join('lin', '_oauth_', rep('a', 40))],
  'aws-access-key-id': [join('AK', 'IA', rep('Q', 16)), join('AS', 'IA', rep('7', 16))],
  'slack-token': [join('xo', 'xb-', '123456789012-', rep('a', 24)), join('xa', 'pp-', '1-', rep('b', 30))],
  'npm-token': [join('np', 'm_', rep('a', 36))],
  'connection-string': [
    conn('postgresql', 's3cretValue', 'db.internal'),
    conn('https', 'hunter2hunter2', 'example.org'),
    conn('mongodb+srv', 'Zk9pQ', 'cluster.example.net'),
    conn('redis', 'abc123', 'localhost.evil.example'),
  ],
  'assigned-secret': [
    assign('client_secret', join('a1b2c3d4', 'e5f6g7h8')),
    assign('ACCESS-TOKEN', join('zz99zz99', 'zz99zz99')),
    join('refresh_token', ': ', 'q1w2e3r4', 't5y6u7i8'),
    join('"apiKey"', ': ', '"', 'q1w2e3r4t5y6u7i8', '"'),
  ],
};

const negatives = {
  'session-url': [join(HOST, '/code'), join(HOST, '/code/abcdefghijklmnopqrstuvwxyz'), join('not', HOST, '/code/', BODY)],
  'session-host': [HOST, join('the ', HOST, ' product'), join('not', HOST, '/'), join('claude', '\\.', 'ai', '/')],
  'session-trailer': [TRAILER, join(TRAILER, ' trailer'), join(TRAILER, '[ \\t]*')],
  'private-key': [pem('PUBLIC KEY'), pem('CERTIFICATE'), 'BEGIN PRIVATE KEY'],
  'github-token': [join('gh', 'p_', rep('a', 35)), join('x', 'gh', 'p_', rep('a', 36)), join('github', '_pat_', 'short')],
  'anthropic-key': [join('sk-', 'ant-', 'api03-', 'short'), join('sk-', 'ant-', '...')],
  'openai-key': [join('sk-', 'proj-', 'short'), join('task-', 'proj-', rep('a', 24))],
  'linear-key': [join('lin', '_api_', 'short'), join('lin', '_apx_', rep('a', 40))],
  'aws-access-key-id': [join('AK', 'IA', 'IOSFODNN7', 'EXAMPLE'), join('AK', 'IA', rep('Q', 17)), join('AK', 'IA', rep('q', 16))],
  'slack-token': [join('xo', 'xb-', 'your-token-goes-here-please'), join('xo', 'xz-', '123456789012345678901234')],
  'npm-token': [join('np', 'm_', 'config_registry'), join('np', 'm_', rep('a', 37))],
  'connection-string': [
    conn('postgresql', '${DB_PASSWORD}', 'db.internal'),
    conn('postgresql', '$DB_PASSWORD', 'db.internal'),
    conn('postgresql', '<password>', 'db.internal').replace('<password>', '[password]'),
    conn('postgresql', '****', 'db.internal'),
    conn('postgresql', 'password', 'db.internal'),
    conn('postgresql', 's3cretValue', 'localhost:5432'),
    conn('postgresql', 's3cretValue', '127.0.0.1'),
    conn('redis', 's3cretValue', '[::1]'),
    join('https://', 'app', '@example.org/'),
  ],
  'assigned-secret': [
    assign('client_secret', '${CLIENT_SECRET}'),
    assign('client_secret', 'replace-with-your-secret'),
    join('access_token', ' = ', 'response.body.access_token1234'),
    join('api_key', ' = ', 'readConfigurationValue2(env)'),
    join('access_token', ' = ', 'short1'),
    join('client_secret', ' is documented here'),
  ],
};

describe('leak check rules', () => {
  for (const [ruleId, samples] of Object.entries(positives)) {
    it.each(samples.map((sample, index) => [index, sample]))(`${ruleId} finds positive %i`, (_index, sample) => {
      expect(rulesOf(sample)).toContain(ruleId);
    });
  }

  for (const [ruleId, samples] of Object.entries(negatives)) {
    it.each(samples.map((sample, index) => [index, sample]))(`${ruleId} ignores look-alike %i`, (_index, sample) => {
      expect(rulesOf(sample)).not.toContain(ruleId);
    });
  }

  it('keeps looking after a placeholder on the same line', () => {
    const line = join(conn('postgresql', '${P}', 'a.example'), ' ', conn('postgresql', 'r3alValue', 'b.example'));
    expect(rulesOf(line)).toEqual(['connection-string']);
  });
});

describe('leak check findings', () => {
  it('reports rule, location and 1-based line, once per rule and line, without the value', () => {
    const secret = join('np', 'm_', rep('k', 36));
    const result = scan(`clean\r\n${secret} ${secret}\nclean`, { kind: 'commit-message', name: 'abc1234' });

    expect(result).toEqual({
      findings: [{ ruleId: 'npm-token', location: { kind: 'commit-message', name: 'abc1234' }, line: 2 }],
      accepted: [],
    });
    expect(JSON.stringify(result)).not.toContain(rep('k', 8));
  });

  it('returns nothing for clean text', () => {
    expect(scan('just a normal message\n')).toEqual({ findings: [], accepted: [] });
  });
});

describe('leak check allowlist', () => {
  const entry = { paths: ['docs/example.md'], rules: ['session-host'], reason: 'quotes the rule' };
  const allowlist = validateAllowlist({ version: 1, entries: [entry] });
  const hostLine = join('see ', HOST, '/');

  it('moves an allowlisted file finding to accepted, with the reason', () => {
    expect(scan(hostLine, file, allowlist)).toEqual({
      findings: [],
      accepted: [{ ruleId: 'session-host', location: file, line: 1, reason: 'quotes the rule' }],
    });
  });

  it('is scoped by path, rule and location kind', () => {
    expect(rulesOf(hostLine, { kind: 'file', name: 'docs/other.md' }, allowlist)).toEqual(['session-host']);
    expect(rulesOf(join(TRAILER, ':'), file, allowlist)).toEqual(['session-trailer']);
    for (const kind of ['commit-message', 'pr-body', 'issue-body']) {
      expect(rulesOf(hostLine, { kind, name: 'docs/example.md' }, allowlist)).toEqual(['session-host']);
    }
  });

  it('never accepts a real session link', () => {
    expect(rulesOf(join('https://', HOST, '/code/', BODY), file, allowlist)).toEqual(['session-url']);
  });

  it.each([
    ['missing reason', { ...entry, reason: undefined }],
    ['blank reason', { ...entry, reason: '   ' }],
    ['session-url', { ...entry, rules: ['session-url'] }],
    ['unknown rule', { ...entry, rules: ['nope'] }],
    ['empty rules', { ...entry, rules: [] }],
    ['empty paths', { ...entry, paths: [] }],
    ['glob', { ...entry, paths: ['docs/*.md'] }],
    ['absolute', { ...entry, paths: ['/etc/x'] }],
    ['parent', { ...entry, paths: ['docs/../x'] }],
  ])('rejects an entry with %s', (_label, bad) => {
    for (const call of [() => validateAllowlist({ version: 1, entries: [bad] }), () => scan('x', file, [bad])]) {
      expect(call).toThrowError(expect.objectContaining({ name: 'LeakCheckError', code: 'INVALID_ALLOWLIST' }));
    }
  });

  it.each([[null], [{ version: 2, entries: [] }], [{ version: 1 }]])('rejects the document %j', (document) => {
    expect(() => validateAllowlist(document)).toThrow(LeakCheckError);
  });

  it('ships a valid seed list whose files exist', () => {
    const root = new URL('../../', import.meta.url);
    const seed = validateAllowlist(
      JSON.parse(readFileSync(new URL('apps/infra/src/leak-check-allowlist.json', root), 'utf8')),
    );
    expect(seed.length).toBeGreaterThan(0);
    for (const path of seed.flatMap((item) => item.paths)) {
      expect(() => readFileSync(new URL(path, root)), path).not.toThrow();
    }
  });
});

describe('leak check fail-closed input', () => {
  it.each([
    ['text is not a string', { text: 42, location: file }],
    ['location is missing', { text: 'x' }],
    ['kind is unknown', { text: 'x', location: { kind: 'other', name: 'a' } }],
    ['name is empty', { text: 'x', location: { kind: 'file', name: '' } }],
  ])('fails when %s', (_label, input) => {
    expect(() => scanText(input)).toThrowError(expect.objectContaining({ code: 'INVALID_INPUT' }));
  });

  it('fails above the byte limit and scans at the limit', () => {
    expect(scan(rep('a', MAX_INPUT_BYTES)).findings).toEqual([]);
    expect(() => scan(rep('é', MAX_INPUT_BYTES / 2 + 1))).toThrowError(
      expect.objectContaining({ code: 'INPUT_TOO_LARGE' }),
    );
  });

  it('stays fast on a hostile long line', () => {
    const hostile = [
      rep('a', 500_000),
      rep('-----BEGIN A ', 20_000),
      rep('api_key="', 20_000),
      rep('https://a:', 20_000),
      rep(join('claude', '-', 'session '), 20_000),
    ].join('\n');
    const started = performance.now();
    scan(hostile);
    expect(performance.now() - started).toBeLessThan(5_000);
  });
});
