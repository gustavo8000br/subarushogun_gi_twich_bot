import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const agentFiles = readdirSync(new URL('.claude/agents/', root)).filter((name) => name.endsWith('.md'));
const frontmatter = (text) => text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
const field = (block, key) => block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
const listField = (block, key) => {
  const match = block.match(new RegExp(`^${key}:\\n((?:[ ]+- .+\\n?)+)`, 'm'));
  return match ? match[1].split('\n').map((line) => line.replace(/^\s*-\s*/, '').trim()).filter(Boolean) : [];
};
const READ_AGENTS = { 'aiox-search.md': 'search', 'aiox-grep.md': 'grep', 'aiox-audit.md': 'audit' };

describe('.claude agents contract', () => {
  it('has the ten AIOX agents plus the three read agents', () => {
    expect(agentFiles.sort()).toEqual([
      'aiox-analyst.md', 'aiox-architect.md', 'aiox-audit.md', 'aiox-data-engineer.md', 'aiox-dev.md',
      'aiox-devops.md', 'aiox-grep.md', 'aiox-pm.md', 'aiox-po.md', 'aiox-qa.md', 'aiox-search.md',
      'aiox-sm.md', 'aiox-ux.md',
    ]);
  });

  it('pins every agent to sonnet, and haiku only for the three read agents', () => {
    for (const name of agentFiles) {
      const model = field(frontmatter(read(`.claude/agents/${name}`)), 'model');
      expect(model, name).toBe(name in READ_AGENTS ? 'haiku' : 'sonnet');
    }
  });

  it('never declares fable or opus in an agent frontmatter', () => {
    for (const name of agentFiles) {
      expect(frontmatter(read(`.claude/agents/${name}`)), name).not.toMatch(/\b(fable|opus)\b/i);
    }
  });

  it('keeps the read agents without write tools, memory or internet, behind the read-only guard', () => {
    for (const [name, role] of Object.entries(READ_AGENTS)) {
      const block = frontmatter(read(`.claude/agents/${name}`));
      const allowed = listField(block, 'tools');
      const blocked = listField(block, 'disallowedTools');
      for (const tool of ['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'WebSearch', 'WebFetch', 'Agent', 'Task']) {
        expect(blocked, `${name} disallows ${tool}`).toContain(tool);
        expect(allowed, `${name} does not allow ${tool}`).not.toContain(tool);
      }
      expect(block, name).not.toMatch(/^memory:/m);
      expect(block, name).toContain(`read-only-bash-guard.cjs" --role=${role}`);
      expect(block, name).not.toContain('git-authority-guard');
      expect(field(block, 'maxTurns'), name).toMatch(/^\d+$/);
    }
  });

  it('gives the read agents a fixed output format and a no-verdict statement', () => {
    expect(read('.claude/agents/aiox-search.md')).toContain('## Map');
    expect(read('.claude/agents/aiox-grep.md')).toContain('## Impact points');
    const audit = read('.claude/agents/aiox-audit.md');
    expect(audit).toContain('## Fingerprint');
    expect(audit).toContain('Triage only. Validation: GitHub Actions CI.');
    expect(audit).toContain('STALE');
  });

  it('wires no agent to the Git guard (off, owner 2026-12-23) nor to the framework copy', () => {
    for (const name of agentFiles) {
      const text = read(`.claude/agents/${name}`);
      expect(text, name).not.toContain('git-authority-guard');
      expect(text, name).not.toContain('enforce-git-push-authority');
      expect(text, name).not.toContain('the lead handles git');
    }
  });

  it('keeps foreign Git rules out of the devops agent', () => {
    const devops = read('.claude/agents/aiox-devops.md');
    expect(devops).not.toMatch(/Alan|Vercel|push -f\b|branches other than main|NEVER pull before push/);
    expect(devops).toContain('git commit -- <paths>');
    expect(devops).toContain('NEVER force push to any branch');
  });

  it('tells every non-devops AIOX agent not to run Git writes', () => {
    for (const name of agentFiles.filter((file) => !(file in READ_AGENTS) && file !== 'aiox-devops.md')) {
      expect(read(`.claude/agents/${name}`), name).toContain('exclusive to `@devops` (AGENTS.md');
    }
  });
});

describe('.claude settings and hooks contract', () => {
  const settings = JSON.parse(read('.claude/settings.json'));

  it('keeps the Git guard off in the project settings, with the script kept (owner, 2026-12-23)', () => {
    expect(settings.hooks).toBeUndefined();
    expect(JSON.stringify(settings)).not.toContain('git-authority-guard');
    expect(existsSync(new URL('../../.claude/hooks/git-authority-guard.cjs', import.meta.url))).toBe(true);
    expect(read('AGENTS.md')).toContain('Guarda-corpo versionado: desligado');
    expect(read('AGENTS.md')).toContain('Cada agente no seu papel');
  });

  it('denies destructive Git commands and secret reads for everyone', () => {
    for (const rule of ['Bash(git push --force:*)', 'Bash(git push -f:*)', 'Bash(git reset --hard:*)', 'Bash(gh repo delete:*)', 'Read(./.env)', 'Read(./runtime-secrets/**)']) {
      expect(settings.permissions.deny).toContain(rule);
    }
    expect(settings.permissions.allow).toBeUndefined();
  });

  it('keeps the local settings file and worktrees out of version control', () => {
    const ignore = read('.gitignore');
    for (const entry of ['.claude/settings.local.json', '.claude/worktrees/', '.aiox/active-agent']) {
      expect(ignore).toContain(entry);
    }
  });

  it('keeps governance files free of session URLs and personal paths', () => {
    const files = [
      '.claude/settings.json',
      '.claude/hooks/git-authority-guard.cjs',
      '.claude/hooks/read-only-bash-guard.cjs',
      '.claude/hooks/lib/shell-words.cjs',
      '.claude/hooks/README.md',
      ...agentFiles.map((name) => `.claude/agents/${name}`),
      '.claude/skills/develop-story/SKILL.md',
      '.claude/skills/aiox-commit/SKILL.md',
    ];
    for (const file of files) {
      expect(read(file), file).not.toMatch(/claude\.ai\/(code|chat|share)|session_[0-9A-Za-z]{6,}|\/home\/|\/Users\/|C:\\Users|Alan\b/);
    }
  });
});

// Deny rule matching as documented in https://code.claude.com/docs/en/permissions:
// `*` matches any text (spaces included) anywhere, `:*` is a trailing ` *`, and a
// trailing ` *` that is the only wildcard also matches the bare command.
const denyMatcher = (rule) => {
  let pattern = rule.slice('Bash('.length, -1).replace(/:\*$/, ' *');
  const optionalTail = pattern.endsWith(' *') && pattern.indexOf('*') === pattern.length - 1;
  if (optionalTail) pattern = pattern.slice(0, -2);
  const body = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\S]*');
  return new RegExp(`^${body}${optionalTail ? '(?: [\\s\\S]*)?' : ''}$`);
};

describe('.claude destructive Git deny rules', () => {
  const { deny } = JSON.parse(read('.claude/settings.json')).permissions;
  const matchers = deny.filter((rule) => rule.startsWith('Bash(')).map(denyMatcher);
  const denied = (command) => matchers.some((matcher) => matcher.test(command));

  it.each([
    'git push --force', 'git push --force origin x', 'git push origin x --force', 'git push origin --force x',
    'git push -f', 'git push origin x -f', 'git push -f origin x', 'git push -fu origin x', 'git push -uf origin x',
    'git push origin x -uf', 'git push --force-with-lease', 'git push --force-with-lease=x:abc origin x',
    'git push origin x --force-with-lease', 'git push origin x --force-with-lease=x:abc', 'git push origin x --force-if-includes',
    'git push --mirror', 'git push backup --mirror', 'git push origin +main', 'git push origin x --no-verify',
    'git push --no-verify origin x', 'git reset --hard', 'git reset --hard HEAD~1', 'git reset -q --hard',
    'git reset HEAD~1 --hard', 'git clean -f', 'git clean -fd', 'git clean -ffdx', 'git clean -df', 'git clean -xdf',
    'git clean -dXf', 'git clean -d -f', 'git clean -x --force', 'git clean --force', 'git commit --no-verify -m x',
    'git commit -m x --no-verify', 'git commit -n -m x', 'git commit -nm x', 'git merge --no-verify main',
    'git merge main --no-verify', 'git rebase main --no-verify', 'git am --no-verify x.patch',
  ])('denies %s', (command) => {
    expect(denied(command)).toBe(true);
  });

  it.each([
    'git push', 'git push origin x', 'git push -u origin my-feature', 'git push origin fix-f', 'git push --follow-tags',
    'git push -n origin x', 'git reset HEAD file', 'git reset --soft HEAD~1',
    'git clean -n', 'git clean -nd docs/-reference', 'git commit -m "fix: x"', 'git commit --amend --no-edit',
    'git merge -n main', 'git fetch --force', 'git checkout -f main', 'gh pr checks 12 --watch', 'gh run watch 1',
    'rm -f x.txt', 'docker rm -f x', 'tail -f x.log', 'npm ci --force',
  ])('allows %s', (command) => {
    expect(denied(command)).toBe(false);
  });
});

describe('.claude secret-reading deny rules', () => {
  const { deny } = JSON.parse(read('.claude/settings.json')).permissions;
  const matchers = deny.filter((rule) => rule.startsWith('Bash(')).map(denyMatcher);
  const denied = (command) => matchers.some((matcher) => matcher.test(command));

  // Only the command text is matched here: no file is opened.
  it.each([
    'cat .env', 'cat ./.env', 'cat apps/api/.env', 'cat .env.local', 'cat .env.product.local', 'cat .env .env.example',
    'less .env', 'more .env', 'head -n 5 .env', 'tail -f .env.local', 'xxd certs/a.pem', 'strings x.key', 'base64 .env',
    'cat runtime-secrets/db', 'cat ./runtime-secrets/db', 'cat certs/server.pem', 'cat a.key b',
    'grep TOKEN .env', 'grep -n X apps/.env.local', 'rg X .env.product.local', 'grep -r x runtime-secrets',
    'grep x ./runtime-secrets/db', 'grep BEGIN certs/server.pem', 'sed -n 1p .env', 'awk 1 .env', 'awk 1 ./x.key',
    'cp .env backup.txt', 'cp -n .env.local x', 'cp apps/.env x', 'cp server.pem x', 'cp -r runtime-secrets/ x',
    'git show HEAD:.env', 'git show HEAD:apps/.env.local', 'git show main -- .env', 'git diff --no-index /dev/null .env',
  ])('denies %s', (command) => {
    expect(denied(command)).toBe(true);
  });

  it.each([
    'cat .env.example', 'cat .env.product.example', 'head -n 3 ./.env.example', 'grep TOKEN .env.example',
    'grep -rn process.env apps', 'grep -n x .gitignore .env.example', 'grep item.key apps/a.js', 'rg process.env.PORT',
    'sed -n 1p apps/infra/src/bootstrap-secret.mjs', 'awk 1 .env.product.example', 'cp .env.example .env',
    'cp -n .env.product.example .env.product.local', 'git show HEAD:.env.example', 'git diff main -- .env.example',
    'cat tests/unit/bootstrap-secret.test.js', 'cat docs/keys.md',
  ])('allows %s', (command) => {
    expect(denied(command)).toBe(false);
  });
});

describe('project rules contract (multi-model operation)', () => {
  it('states lanes, read agents, the single model rule and the guard in AGENTS.md', () => {
    const agents = read('AGENTS.md');
    for (const phrase of ['Execução por faixas', 'Arquivos quentes', 'Validação pelo CI', 'Sem fila de gates', 'Agentes de leitura', 'Haiku 5.5', 'git-authority-guard.cjs', 'Fable está proibido', 'claude-sonnet-5-6', 'claude-opus-5-6', 'próxima verificação']) {
      expect(agents).toContain(phrase);
    }
    expect(agents).not.toMatch(/\bum agente por vez\b/i);
    expect(agents).not.toMatch(/\*\*Execução em série\b/i);
  });

  it('aligns the issue comment rule across AGENTS.md and CLAUDE.md', () => {
    const agents = read('AGENTS.md');
    const claude = read('CLAUDE.md');
    expect(agents).toContain('comentários só são publicados se forem necessários');
    expect(agents).toContain('casos raros');
    expect(claude).toContain('casos raros');
    expect(claude).not.toContain('nunca comente em issues');
  });

  it('keeps agent memory versioned and only the orchestrator memory private', () => {
    const agents = read('AGENTS.md');
    expect(agents).toContain('Memória e handoff do orquestrador');
    expect(agents).not.toMatch(/reposit[óo]rio do projeto é público e não recebe a mem[óo]ria/i);
  });

  it('gives Claude Code the read-agent rules and the per-session advisor rule', () => {
    const claude = read('CLAUDE.md');
    expect(claude).toContain('## Agentes de leitura, faixas e advisor');
    for (const phrase of ['Sonnet 5.6', 'Opus 5.6', 'Fable está proibido']) {
      expect(claude).toContain(phrase);
    }
    expect(claude).not.toMatch(/(Sonnet|Opus) 5\.5/);
    expect(claude).toContain('claude --model sonnet --advisor opus');
    expect(claude).not.toContain('feat/ops-15-next-panel');
    expect(claude).not.toMatch(/\bum agente por vez\b/i);
    expect(claude).not.toMatch(/\bJEV\b/);
  });

  it('keeps the commit override in the generated skills', () => {
    expect(read('.claude/skills/develop-story/SKILL.md')).not.toContain('Local commits only');
    expect(read('.claude/skills/aiox-commit/SKILL.md')).toContain('only `@devops`');
  });

  it('keeps the framework config aligned with the model policy and manual worktrees', () => {
    const config = read('.aiox-core/core-config.yaml');
    expect(config).toContain('active: claude-sonnet-5-6');
    for (const model of ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5']) {
      expect(config).toMatch(new RegExp(`${model}:\\s+contextWindow: 1000000\\b`));
    }
    expect(config).toContain('autoCreate: manual');
    expect(config).not.toMatch(/claude-(sonnet|opus|haiku)-4/);
    expect(config).not.toMatch(/fable/i);
  });
});

describe('@qa review contract (owner, 2026-12-24)', () => {
  it('requires the @qa verdict for code PRs in the active rules, without rerunning CI', () => {
    const agents = read('AGENTS.md');
    for (const phrase of ['revisa todo PR com código, testes ou workflows antes do merge', 'PR só de documentação entra com CI verde', 'não roda de novo', '`FAIL` bloqueia o merge e volta ao `@dev`', 'vira card', 'veredito que não seja `FAIL`']) {
      expect(agents).toContain(phrase);
    }
    expect(read('.claude/agents/aiox-qa.md')).toContain('Do not rerun lint, typecheck or the test suite');
    expect(read('.claude/agents/aiox-devops.md')).toContain('a `@qa` verdict other than FAIL');
  });

  it('leaves no active rule saying there is no @qa gate', () => {
    const files = [
      'AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md',
      ...agentFiles.map((name) => `.claude/agents/${name}`),
      ...['story-lifecycle', 'workflow-execution', 'ids-principles'].map((name) => `.claude/rules/${name}.md`),
      ...['aiox-commit', 'review-story', 'close-story', 'full-sdc', 'apply-qa-fixes'].map((name) => `.claude/skills/${name}/SKILL.md`),
      'docs/DEVELOPMENT.md', 'docs/pt-BR/DESENVOLVIMENTO.md', 'docs/current-state.md', 'docs/pt-BR/current-state.md',
      ...['', 'pt-BR/'].flatMap((lang) => [
        'project-completion-roadmap', 'audits/documentation-consistency',
        ...['10', '18', '19', '21'].map((id) => `stories/OPS-${id}/story`),
      ].map((name) => `docs/${lang}${name}.md`)),
    ];
    for (const file of files) {
      // Dated changelog rows are history, not active rules.
      const text = read(file).replace(/^\| 20\d\d-.*$/gm, '').replace(/a regra "sem gate do `@qa`" foi um erro de registro/g, '');
      expect(text, file).not.toMatch(/sem gate do `@qa`|não há gate do `@qa`|no `@qa` (gate|verdict)|there is no `@qa`|DOES NOT APPLY|`@qa` não valida|`@qa`( planning)? gate no longer applies|gate do `@qa` não se aplica|gate de planejamento do `@qa` não se aplica|CI (replaces the|substitui o gate do) `@qa`|`@qa`\)? (does not apply|não se aplica)|gate (no longer applies|não se aplica mais) \(2026/i);
    }
  });
});

describe('governance hardening contract (audit F7-F15)', () => {
  const READ_FIVE = ['aiox-search.md', 'aiox-grep.md', 'aiox-audit.md'];
  const WRITE_AGENTS = agentFiles.filter((name) => !READ_FIVE.includes(name));

  it('keeps the owner handle, the private memory repository name and personal paths out of the rules files', () => {
    for (const file of ['AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md', '.claude/hooks/README.md']) {
      expect(read(file), file).not.toMatch(/gustavo8000br|(?<![./\w-])agent-memory(?![\w/*-])|\/home\/|\/Users\/|C:\\Users/);
    }
    const docsDir = new URL('docs/', root);
    const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
      return entry.isDirectory() ? walk(child) : [child];
    });
    for (const file of walk(docsDir).filter((url) => /\.(md|json|ya?ml)$/.test(url.pathname))) {
      expect(readFileSync(file, 'utf8'), file.pathname).not.toMatch(/gustavo8000br\/agent-memory/);
    }
    expect(read('AGENTS.md')).toContain('repositório privado de memória');
    expect(read('CLAUDE.md')).toContain('repositório privado de memória');
  });

  it('fixes the fingerprint with the untracked-content hash in the audit', () => {
    const text = read('.claude/agents/aiox-audit.md');
    expect(text).toContain('git ls-files --others --exclude-standard');
    expect(text).toMatch(/sha256sum <[^>]+> \| sha256sum/);
  });

  it('keeps bypassPermissions on the ten write agents with a written justification and the pending V-HOOK', () => {
    for (const name of agentFiles) {
      const mode = field(frontmatter(read(`.claude/agents/${name}`)), 'permissionMode');
      expect(mode, name).toBe(READ_FIVE.includes(name) ? 'plan' : 'bypassPermissions');
    }
    expect(WRITE_AGENTS).toHaveLength(10);
    const agents = read('AGENTS.md');
    expect(agents).toMatch(/permissionMode: bypassPermissions/);
    expect(agents).toMatch(/V-HOOK/);
    for (const file of ['docs/research/2026-11-14-multimodel-governance/README.md', 'docs/pt-BR/research/2026-11-14-multimodel-governance/README.md']) {
      const note = read(file);
      expect(note, file).toContain('bypassPermissions');
      // A list item ties the pending V-HOOK-1 check to bypassPermissions (wording-independent).
      const pending = note.split('\n').filter((line) => /^- /.test(line) && line.includes('V-HOOK-1') && line.includes('bypassPermissions'));
      expect(pending.length, file).toBeGreaterThan(0);
    }
  });

  it('describes the real hook state in the hooks README', () => {
    const readme = read('.claude/hooks/README.md');
    for (const token of ['git-authority-guard.cjs', 'read-only-bash-guard.cjs', 'settings.local.json', 'enforce-git-push-authority.cjs', 'V-HOOK', 'frameworkProtection', 'AIOX_ACTIVE_AGENT=devops']) {
      expect(readme, token).toContain(token);
    }
    expect(readme).not.toMatch(/read-protection\.py|sql-governance\.py|mind-clone-governance\.py/);
    const settings = JSON.parse(read('.claude/settings.json'));
    expect(settings.hooks).toBeUndefined();
    // The old owner hook is documented but must not be wired in the project settings.
    expect(JSON.stringify(settings)).not.toContain('enforce-git-push-authority');
    expect(readme).toContain('Guarda-corpo desligado');
  });

  it('records the precedence of AGENTS.md and the frameworkProtection divergence in .claude/CLAUDE.md', () => {
    const text = read('.claude/CLAUDE.md');
    expect(text).toContain('`AGENTS.md`');
    expect(text).toMatch(/@devops/);
    expect(text).toContain('CI do GitHub Actions');
    expect(text).toContain('Synkra AIOX is a meta-framework');
    expect(read('.aiox-core/core-config.yaml')).toMatch(/frameworkProtection:\s*false/);
    expect(text).toMatch(/frameworkProtection.{0,40}false/s);
    // Framework text that contradicts the project rules was rewritten (audit F11, F13).
    expect(text).not.toMatch(/Use for PR creation: `gh pr create`/);
    expect(text).not.toMatch(/^- Run all tests before marking tasks complete/m);
    expect(text).not.toMatch(/default:\s*true/);
  });

  describe('Git read verbs have parity with the guards (audit F14)', () => {
    const require = createRequire(import.meta.url);
    const authority = require('../../.claude/hooks/git-authority-guard.cjs');
    const readOnly = require('../../.claude/hooks/read-only-bash-guard.cjs');
    const root = fileURLToPath(new URL('../../', import.meta.url));
    // Verbs that are reads only in a listed form; the other verbs run as typed.
    const FORMS = { branch: 'git branch --show-current', worktree: 'git worktree list', stash: 'git stash list', remote: 'git remote -v', config: 'git config --get user.name' };
    const WRITES = ['push', 'commit', 'add', 'merge', 'rebase', 'reset', 'fetch', 'pull', 'rm', 'mv', 'cherry-pick', 'revert'];
    const commandFor = (verb) => FORMS[verb] ?? `git ${verb}`;
    const verbsListed = (text) => {
      const list = text.match(/`git ((?:[a-z-]+\|)+[a-z-]+)`/)?.[1];
      return list ? list.split('|') : [];
    };
    const readOnlyAllows = (command) => readOnly.checkCommand(command, 'audit', { root, cwd: root }).ok;
    // The authority guard must not classify the same read for a non-devops caller.
    const authorityAllows = (command) => authority.evaluate({ tool_name: 'Bash', tool_input: { command }, cwd: root, agent_type: 'aiox-search' }, {}) === null;

    it.each(Object.keys(READ_AGENTS))('%s lists only verbs both guards accept, with their listed forms', (name) => {
      const text = read(`.claude/agents/${name}`);
      const verbs = verbsListed(text);
      expect(verbs.length, name).toBeGreaterThan(5);
      for (const verb of verbs) {
        expect(readOnlyAllows(commandFor(verb)), `${name}: read-only ${verb}`).toBe(true);
        expect(authorityAllows(commandFor(verb)), `${name}: authority ${verb}`).toBe(true);
      }
      for (const form of Object.values(FORMS)) {
        expect(readOnlyAllows(form), form).toBe(true);
        expect(authorityAllows(form), form).toBe(true);
      }
    });

    it('audit lists every plain verb the read-only guard accepts, and no write verb is accepted', () => {
      const listed = verbsListed(read('.claude/agents/aiox-audit.md'));
      const probe = ['status', 'log', 'show', 'diff', 'grep', 'ls-files', 'ls-tree', 'rev-parse', 'blame', 'cat-file', 'merge-base', 'describe', 'shortlog', 'rev-list', 'name-rev', 'ls-remote', 'show-ref'];
      for (const verb of probe) {
        if (readOnlyAllows(`git ${verb}`)) expect(listed, verb).toContain(verb);
      }
      for (const verb of WRITES) {
        expect(readOnlyAllows(`git ${verb}`), `read-only ${verb}`).toBe(false);
        expect(authorityAllows(`git ${verb}`), `authority ${verb}`).toBe(false);
      }
    });
  });

  it('keeps the English and Portuguese research notes structurally equal', () => {
    const en = read('docs/research/2026-11-14-multimodel-governance/README.md');
    const pt = read('docs/pt-BR/research/2026-11-14-multimodel-governance/README.md');
    const lines = (text, test) => text.split('\n').filter(test);
    expect(lines(pt, (l) => l.startsWith('|')).length).toBe(lines(en, (l) => l.startsWith('|')).length);
    expect(lines(pt, (l) => /^#{1,6} /.test(l)).length).toBe(lines(en, (l) => /^#{1,6} /.test(l)).length);
    expect(lines(pt, (l) => /^- /.test(l)).length).toBe(lines(en, (l) => /^- /.test(l)).length);
    const firstColumn = (text) => lines(text, (l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|')[1].trim());
    expect(firstColumn(pt)).toEqual(firstColumn(en));
    const classColumn = (text) => lines(text, (l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|').slice(-2)[0].trim());
    expect(classColumn(pt)).toEqual(classColumn(en));
    const ids = (text) => [...new Set(text.match(/V-[A-Z]+(-\d+)?/g) ?? [])].sort();
    expect(ids(pt)).toEqual(ids(en));
    expect(en).toContain('(../../pt-BR/research/2026-11-14-multimodel-governance/README.md)');
    expect(pt).toContain('(../../../research/2026-11-14-multimodel-governance/README.md)');
  });
});
