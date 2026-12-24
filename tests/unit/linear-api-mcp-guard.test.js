import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const guard = require('../../.claude/hooks/git-authority-guard.cjs');
const root = fileURLToPath(new URL('../../', import.meta.url));
const scratch = mkdtempSync(join(root, 'tests', '.linear-guard-'));
writeFileSync(join(scratch, 'read.json'), '{"query":"query { viewer { id } }"}');
writeFileSync(join(scratch, 'write.json'), '{"query":"mutation { issueUpdate(id: 1) { success } }"}');
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const cls = (command) => guard.classifyCommand(command, { cwd: scratch })?.cls ?? null;
const run = (tool, toolInput, agentType, env = {}) =>
  guard.evaluate({ tool_name: tool, tool_input: toolInput, cwd: scratch, ...(agentType ? { agent_type: agentType } : {}) }, env);

const URL_ = 'https://api.linear.app/graphql';
const mutation = (name) => `-d '{"query":"mutation { ${name}(input: {}) { success } }"}'`;

function expectAuthorship(tool, input) {
  expect(run(tool, input, 'aiox-devops')).toBeNull();
  expect(run(tool, input, '', { AIOX_ACTIVE_AGENT: 'devops' })).toBeNull();
  expect(run(tool, input, '')?.decision).toBeUndefined();
  expect(run(tool, input, 'aiox-dev')?.decision).toBe('deny');
}

function expectOwnerReserved(tool, input) {
  expect(run(tool, input, 'aiox-devops')?.decision).toBeUndefined();
  expect(run(tool, input, '')?.decision).toBeUndefined();
  expect(run(tool, input, 'aiox-po')?.decision).toBe('deny');
}

describe('git-authority-guard: Linear HTTP API', () => {
  it.each([
    `curl -X POST ${URL_} -H "Authorization: $LINEAR_API_KEY" ${mutation('issueCreate')}`,
    `curl -sd'{"query":"mutation { issueUpdate { success } }"}' ${URL_}`,
    `curl --data-binary @write.json ${URL_}`,
    `curl --json @write.json ${URL_}`,
    `curl -d @- ${URL_}`,
    `curl -d @missing.json ${URL_}`,
    `curl -d "$BODY" ${URL_}`,
    `curl -K secret.cfg ${URL_}`,
    `curl -X DELETE ${URL_}`,
    'curl -T shot.png https://uploads.linear.app/x',
    'curl -d \'{"method":"tools/call"}\' https://mcp.linear.app/mcp',
    `wget --post-file=write.json ${URL_}`,
    `http POST ${URL_} query='mutation { issueUpdate { success } }'`,
    `xh ${URL_} query=@missing.graphql`,
    `bash -c 'curl ${URL_} -d @write.json'`,
  ])('treats %s as a write', (command) => {
    expect(cls(command)).toBe('A');
    expectAuthorship('Bash', { command });
  });

  it.each(['commentCreate', 'commentUpdate', 'commentDelete', 'issueDelete', 'issueArchive'])('reserves %s to the owner', (name) => {
    const command = `curl ${URL_} ${mutation(name)}`;
    expect(cls(command)).toBe('C');
    expectOwnerReserved('Bash', { command });
  });

  it.each([
    `curl ${URL_} -H "Authorization: $LINEAR_API_KEY" -d '{"query":"query { viewer { id } }"}'`,
    `curl ${URL_} -d @read.json`,
    `curl -G ${URL_} --data-urlencode 'query={ viewer { id } }'`,
    `http POST ${URL_} query='{ viewer { id } }'`,
    'curl -s https://api.linear.app/',
    `grep -rn "mutation" docs # ${URL_}`,
  ])('lets anyone run %s', (command) => {
    expect(cls(command)).toBeNull();
  });

  it('keeps inline code that names the API away from other subagents', () => {
    const command = `node -e "fetch('${URL_}')"`;
    expect(cls(command)).toBe('U');
    expect(run('Bash', { command }, 'aiox-dev')?.decision).toBe('deny');
    expect(run('Bash', { command }, 'aiox-dev')?.reason).toContain('Linear');
  });
});

describe('git-authority-guard: Linear MCP tools', () => {
  it.each([
    'mcp__linear__save_issue',
    'mcp__claude_ai_Linear__create_issue_label',
    'mcp__linear-server__updateIssue',
    'mcp__gateway__linear_create_issue',
  ])('treats %s as a write', (tool) => {
    expectAuthorship(tool, {});
  });

  it.each(['mcp__linear__save_comment', 'mcp__linear__delete_attachment', 'mcp__Linear__archiveIssue', 'mcp__claude_ai_Linear__authenticate'])(
    'reserves %s to the owner',
    (tool) => expectOwnerReserved(tool, {}),
  );

  it.each([
    'mcp__linear__get_issue',
    'mcp__linear__list_comments',
    'mcp__linear-server__searchDocumentation',
    'mcp__gateway__linear_getIssue',
    'mcp__claude_ai_Notion__notion-update-page',
  ])('lets anyone call %s', (tool) => {
    expect(run(tool, { command: 'git push' }, 'aiox-dev')).toBeNull();
  });

  it('is wired in the project settings for Linear MCP tool names', () => {
    const settings = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
    const entry = settings.hooks.PreToolUse.find((item) => item.matcher.startsWith('mcp__'));
    const matcher = new RegExp(entry.matcher);
    for (const tool of ['mcp__linear__save_issue', 'mcp__claude_ai_Linear__save_comment', 'mcp__gateway__linear_create_issue']) {
      expect(tool).toMatch(matcher);
    }
    expect(entry.hooks[0].command).toContain('git-authority-guard.cjs');
  });

  it('denies a subagent through the real hook process', () => {
    const input = JSON.stringify({ tool_name: 'mcp__linear__save_issue', tool_input: {}, agent_type: 'aiox-dev' });
    const done = spawnSync(process.execPath, [join(root, '.claude/hooks/git-authority-guard.cjs')], { input, encoding: 'utf8' });
    expect(done.status).toBe(2);
    expect(done.stderr).toContain('writes to Linear');
  });
});
