# Current state (short file, read this first)

[Português brasileiro](pt-BR/current-state.md)

**Updated:** 2026-12-24 (release `v0.4.0-916b385-beta`). This file replaces "read the top of `docs/session-handoff.md`" as the entry point on resume: `docs/session-handoff.md` is a long historical log (about 230 KB) and must not be read whole. Keep this file under about 60 lines and update it whenever the state changes; the orchestrator's private memory handoff is not available to the other agents and is not a rule source.

## Where the work is

- Never publish the old branch `chore/emergency-snapshot-2026-11-12`: its history has a WIP commit with memory files. New work goes on a new branch from `main` (flow: `main` -> Conventional Commits branch -> PR -> `main`); commits, push and PR belong to `@devops`; GitHub Actions CI validates the PR and `@qa` reviews every PR with code, tests or workflows before merge, without rerunning CI (owner, 2026-12-24).
- Confirm `pwd`, `git rev-parse --show-toplevel` and `git branch --show-current` before editing; do not presume branch names from old documents.
- The 2026-11-14 quota stop ([`resume-agents-2026-11-14.md`](handoffs/resume-agents-2026-11-14.md)) is historical: its packages went to `main` through PRs #122 and #123. Audit synthesis: [`docs/audits/audit-2026-11-13.md`](audits/audit-2026-11-13.md).

## Beta target

- `v1.0.0-beta` needs at least 26 of 32 planned features tested and functional. Ledger: [`docs/process/open-acceptance-criteria-2026-11-10.md`](process/open-acceptance-criteria-2026-11-10.md).
- Honest count (D-04): **20 firm + 3 provisional** (features 14, 23 and 24; 23 added by the `@qa` gate of OPS-19, PASS 9.3, 2026-11-14, pending a live Twitch observation of the fulfill), not 23. Money guard still open: features 7 and 9 are N. Windows (28 to 30) needs the owner's run.
- `v0.4.0-916b385-beta` is the latest published pre-release (2026-12-24; the first was `v0.3.0-0d0b595-beta`, 2026-11-06); details in the [beta changelog](../CHANGELOG-beta.md). Next bump: the owner decides rc/stable; alpha/beta bumps follow `AGENTS.md`. Changes after this release wait for the next changelog section: [`docs/process/pending-changelog-entries.md`](process/pending-changelog-entries.md).

## Rules that changed recently

- Issues and the board moved to Linear (team `RAI`, 2026-12-23); GitHub stays for code, PRs and CI: [`linear-tracking.md`](process/linear-tracking.md).
- Inside Orca: up to 3 workers, one worktree per code card; outside it, one writing agent at a time. Merge of a work PR to `main` is permanently authorized when CI is green, a code PR has a `@qa` verdict other than FAIL with a score of 8.0 or more and any visible change passed a visual check: `AGENTS.md` §4.
- The rules were rewritten lean (2026-12-24): `AGENTS.md` plus `docs/process/`; record in [`HD-04`](human_decisions/done/HD-04-project-rules.md).
- The `legacy` branch no longer exists; the panel is the Next.js one. Old handoffs were archived: [`docs/handoffs/_archive/RUN-LOG.md`](handoffs/_archive/RUN-LOG.md).
- HD-03 (native OBS/CEF acceptance) is archived (D-14). Windows and macOS acceptance stay owner items.

## Owner items and blockers

- D-01: `docs/handoffs/claude-memory-snapshot/` stays in place until the owner checks its client-confidentiality file; then a clean removal PR (no history rewrite unless that check says otherwise).
- Windows run of the validation kit (features 28 to 30), macOS before `rc`, express OK for `rc` and `stable`, tag/release, merge of third-party PRs.
- Linear sub-issues for planned slices are created when each story becomes Ready (D-16, exception recorded in `AGENTS.md`).

## Open work

- Card state lives in Linear (team `RAI`): check `orca linear` and `gh pr list` before assuming what is open.
