# Rules rewrite plan (2026-12-24)

[Português brasileiro](../pt-BR/process/rules-rewrite-plan.md)

**Author:** `@architect` (Aria). **State:** executed on 2026-12-24. The owner's answers to section 10 are in [`HD-04`](../human_decisions/done/HD-04-project-rules.md); where they differ (score minimum 8.0), they prevail. **Base:** `origin/main` at `ecb82e0`.

## 1. Owner decisions (2026-12-24)

1. Rewrite lean: a short `AGENTS.md`; `CLAUDE.md` imports `@AGENTS.md` and holds only what is Claude-specific; details in `docs/process`.
2. Remove what Orca replaced: lanes, advisor, three read agents, 11-item report. Private memory and a simple quota rule stay.
3. Dates and owner quotes move to `docs/human_decisions`.
4. Do it now.

## 2. Diagnosis

| Measure | Today | Target |
|---|---|---|
| `AGENTS.md` | 294 lines, 59 KB | up to 130 lines, up to 12 KB |
| `CLAUDE.md` | 71 lines, 14 KB, repeats `AGENTS.md` | up to 20 lines |
| `.claude/CLAUDE.md` | 370 lines, 15 KB, generic text | up to 15 lines |
| `.claude/rules/` | 11 files, 41 KB | 7 short files, loaded by path |

Codex documents a default limit of 32 KiB for `AGENTS.md` (`project_doc_max_bytes`). If the default applies here (not checked), `@qa` currently reads little more than half of the rules.

## 3. New structure

```text
AGENTS.md                      single source (Codex and Claude)
  0 Before you start           current-state, cwd/branch, dependencies, Node
  1 Roles                      table; each agent in its own; Codex is @qa
  2 Flow                       research → plan (UX) → @dev → @devops/PR → CI + @qa → merge → Linear
  3 What counts as done        CI, verdict and score, visual test, documentation (table), changelog, en+pt-BR
  4 Merge and authorizations
  5 Prohibitions
  6 Orca, quota and memory
  7 Where the detail lives     links
  AIOX-MANAGED blocks          unchanged
CLAUDE.md                      @AGENTS.md + pop-up (AskUserQuestion), --model, Co-Authored-By
.claude/CLAUDE.md              pointer to AGENTS.md and the frameworkProtection note
docs/process/ (en and pt-BR)
  review-and-merge.md          @qa, gates, merge, PR body
  releases-and-changelogs.md   bumps, format, beta goal
  agent-operations.md          Orca, quota, memory, Docker, hot files, hooks, AIOX updates
  engineering.md               research, UX, database, errors and logs, stack, measure before optimizing
  linear-tracking.md           exists; receives cards, checklist and owner checkboxes
  research-learning-flow.md    exists; unchanged
docs/human_decisions/done/HD-04-project-rules.md
docs/decisoes_humanas/concluidas/HD-04-regras-do-projeto.md
```

Writing rule: one rule, one place; no date or quote in normative text (`HD-04` keeps id, date, sentence and where the rule went).

## 4. Where each rule goes

| Current rule | Destination |
|---|---|
| Constitution, CLI First, stories, no invention | `AGENTS.md` (managed blocks) |
| Worktree, branch, dependencies, Node | `AGENTS.md` §0; Node upgrades in `engineering` |
| Each agent in its role; only `@devops` does Git and writes Linear; `@data-engineer` owns database | `AGENTS.md` §1 |
| Codex is `@qa`; always a 0–10 score (**new in the repository**) | `AGENTS.md` §1 and §3; detail in `review-and-merge` |
| CI validation and `@qa` review; `FAIL` blocks; `CONCERNS` becomes a card | `AGENTS.md` §3; detail in `review-and-merge` |
| Merge: green CI, verdict, visual test; standing authorization and the one relayed to `@devops` | `AGENTS.md` §4 |
| Owner OK only: third-party PRs, tag, release, bumps from `rc`, deleting data/branches/volumes, credentials, writes outside the project | `AGENTS.md` §4 |
| Documentation checked in every PR and the "What counts as documentation" table | `AGENTS.md` §3 |
| Public changelog in the same PR | `AGENTS.md` §3 |
| Changelog format and order; bump policy | `releases-and-changelogs` |
| en and pt-BR; UX score >= 9.0 | `AGENTS.md` §2 and §3; detail in `engineering` |
| Never a session URL; check command | `AGENTS.md` §5 |
| Destructive commands (`push --force`, `reset --hard`, `clean -f`, `--no-verify`), secrets, live volumes and data | `AGENTS.md` §5 |
| No personal accounts or live streams on this machine; fictitious data (**new in the repository**) | `AGENTS.md` §5 |
| OpenGrep is the only static review; no `legacy` | `AGENTS.md` §5 (one line each) |
| Worktree per card, up to 3 workers, one writer per file, one exclusive resource at a time | `AGENTS.md` §6; hot file list in `agent-operations` |
| Quota (**new, simple rule**) | `AGENTS.md` §6: "Low quota: open no new work; commit, open the PR and write the stopping point in the handoff" |
| Private memory and handoff; versioned agent memory | `AGENTS.md` §6 |
| Models | `AGENTS.md` §6 (three lines) |
| Orca browser, delegation, other models, no orphan shells, Docker | `agent-operations` |
| Questions as pop-ups | `AGENTS.md` §6 |
| Research and learning flow | `engineering`, with link; keep `research:stale` and `Revisar depois de` in `AGENTS.md` |
| Errors and diagnostics, isolated PostgreSQL | `engineering` (one line in §5) |
| Cards, roadmap, sub-issues, checklist, owner checkboxes | `linear-tracking` |
| Readable prompts, 8-section PR body | `agent-operations`, `review-and-merge` |
| Orchestrator autonomy | one line in §1 |
| **Removed:** L/W/X lanes, open-lanes table, advisor, `aiox-search`/`grep`/`audit`, `V-ADV`, 11-item report, model/advisor column in every reply, gate queue, long interruption protocol, 60/80 % thresholds | `HD-04` records the removal |

The model column and the next-agents list in every reply go away as a consequence of decision 2; if the owner wants them, one line returns to §6.

## 5. Contradictions and resolution

| # | Contradiction | Resolution |
|---|---|---|
| C1 | Bumps: "push and PR need OK" vs "push and PR delegated" | Delegation holds |
| C2 | `@dev` "full gates" and the `quality` block ("run `npm test`") vs `@dev` tests the area and CI runs all | `@dev` tests what was touched; CI decides. The managed block stays; project text prevails |
| C3 | `story-lifecycle`: `PASS` leads to push; in practice the PR comes before `@qa` | Rewrite the table |
| C4 | Who sets `Done`: `@po` (lifecycle) vs `@qa` (`workflow-execution`) | `@po` |
| C5 | Global file: "do not use `@qa`" vs project: `@qa` reviews every PR | Project holds; owner fixes the global file (question 2) |
| C6 | Global: Codex "once per PR, relevant changes only" vs re-review after any change past the verdict | Question 2 |
| C7 | "No minimum score" vs "Codex always scores" | Always score 0-10; merge needs 8.0 or more and a verdict other than `FAIL` (HD-04.5) |
| C8 | Live OBS test channel authorized vs "never connect Twitch/OBS here" | The newer one holds on this machine (question 4) |
| C9 | Three state records: `current-state`, `session-handoff`, private handoff; `CLAUDE.md` points to an old handoff | `current-state` (project) and private handoff (orchestrator); the rest is history |
| C10 | `.claude/CLAUDE.md`: "never `grep` in bash", `localhost`, Supabase, `aiox.config.js`, Docker MCP | Removed |
| C11 | `AGENTS.md` presents itself as Codex-only but is the source for all | New header |
| C12 | `agent-memory-imports` uses `.aiox-core/.../MEMORY.md`; memory in use is `.claude/agent-memory/` | Point to the latter |
| C13 | The read-only guard exists only for the three removed agents | Remove it too (question 6) |
| C14 | "Outside Orca, use lanes" without lanes | "Outside Orca: one writing agent at a time" |

## 6. Affected files

| File | Action |
|---|---|
| `AGENTS.md`, `CLAUDE.md`, `.claude/CLAUDE.md` | Rewrite |
| `.claude/rules/agent-handoff.md`, `tool-examples.md`, `tool-response-filtering.md`, `handoff-consolidation.md` | Delete (`doctor` does not require them) |
| `.claude/rules/agent-authority.md`, `workflow-execution.md`, `mcp-usage.md`, `story-lifecycle.md`, `ids-principles.md`, `opengrep-static-analysis.md`, `agent-memory-imports.md` | Keep the name (required by `aiox doctor`), shorten, narrow `paths:` (`mcp-usage` is `**/*` today) |
| `.claude/agents/aiox-search.md`, `aiox-grep.md`, `aiox-audit.md` | Delete |
| `.claude/agents/aiox-qa.md` | Add the 0–10 score |
| Other `.claude/agents/*` and `.claude/skills/*` with overrides | Check cited headings; keep "Git e commits", "Validação pelo CI e revisão do `@qa`", "Documentação conferida em todo PR" |
| `.claude/hooks/read-only-bash-guard.cjs` and `README.md` | Remove the guard; update the README. `lib/shell-words.cjs` stays |
| `.aiox-core/core-config.yaml` | Only if question 1 removes Haiku |
| `docs/process/*`, index `README.md`, `current-state`, `DEVELOPMENT`/`DESENVOLVIMENTO`, `.github/copilot-instructions.md` (cites the old section) | Create or update, en and pt-BR |
| `.codex/`, `.github/agents/` | No change; run `npm run sync:ide:check` |
| `quota:*` scripts and `claude-quota-automation.md` | Stay as an optional tool; leave the rules |
| Orchestrator private memory | Update stale notes (lanes, advisor, multi-agents, model column) |

`AIOX-MANAGED` blocks (`core`, `quality`, `codebase`, `commands`, `shortcuts`): same markers and content, at the end of the file.

## 7. Contract tests

| Test | Change |
|---|---|
| `claude-governance-contract`: 13-agent list, Haiku, read agents, audit format, fingerprint | 10 agents; remove the read-agent cases and Git verb parity (F14) |
| Same: phrases "Execução por faixas", "Arquivos quentes", "Agentes de leitura", "Haiku 5.5", "Sem fila de gates" | Replace with the new rules |
| Same: `CLAUDE.md` advisor section | Require `@AGENTS.md` and a maximum size |
| Same: "casos raros", "repositório privado de memória" and `@qa` phrases in `CLAUDE.md`/`AGENTS.md` | Require only in `AGENTS.md` |
| Same: `.claude/CLAUDE.md` contains "Synkra AIOX is a meta-framework" and `frameworkProtection` | Adjust (question 5) |
| `documentation-contract` | Linear, changelog, documentation: read the new destination; phrase without the date |
| `research-index-contract` | No change (both expressions stay) |
| `git-authority-guard` | Remove the `read-only-bash-guard` blocks |
| **New** | `AGENTS.md` <= 12 KB; `docs/process` links exist in en and pt-BR; "0-10 score", the 8.0 merge minimum, "session URL", "no live streams" present; no advisor, lane or removed-agent mention in active rules |

## 8. Execution order

1. `HD-04` and the four `docs/process` documents (en and pt-BR), moving text before cutting.
2. `AGENTS.md`, `CLAUDE.md`, `.claude/`.
3. Tests (red, then green), `lint`, `aiox doctor`, `sync:ide:check`.
4. A single PR, reviewed by `@qa` comparing the section 4 table with the diff.

A single writer (`@dev`): every file is hot. This decision authorizes touching `.claude/agents/`, `.claude/hooks/` and tests; nothing in `permissions.deny`.

## 9. Risks

| Risk | Mitigation |
|---|---|
| A rule is lost in the cut | The section 4 table is the review checklist; move before cutting |
| A moved rule is no longer read | The essentials stay in `AGENTS.md`; the rest has a trigger ("before opening a PR, read...") |
| AIOX sync recreates files and generic text | Reapply list in `agent-operations`; contract tests |
| `aiox doctor --fix` restores old rules | Keep the 7 names |
| A test is loosened to pass | Each removed assertion is justified by an `HD-04` line |
| Running workers hold old rules | Merge with no open lanes |

## 10. Questions only the owner decides

1. **Models:** without the read agents, does Haiku leave the policy? Recommended: yes; Sonnet default, Opus for very complex work, Fable prohibited.
2. **Codex:** review every PR with code, including re-review after fixes (recommended), or only relevant ones? Without quota, does a fresh Claude worker count as `@qa`, stating it was not Codex (recommended)? The global file still says "do not use `@qa`".
3. **0–10 score:** informative only (recommended) or a merge minimum?
4. **OBS test channel:** does the old authorization hold on another machine, or is it revoked (recommended: revoked here; elsewhere ask again)?
5. **`.claude/CLAUDE.md`:** reduce to a pointer (recommended) or keep the framework text?
6. **Read-only guard:** delete with the three agents (recommended)? The Git guard, already off, stays as is.
