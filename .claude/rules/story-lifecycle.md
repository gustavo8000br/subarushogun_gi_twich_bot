---
paths:
  - "docs/stories/**"
  - "docs/pt-BR/stories/**"
  - "docs/framework/epics/**"
  - ".aiox-core/development/**"
---

# Story lifecycle

Stories: `docs/stories/<ID>/story.md` and `docs/pt-BR/stories/<ID>/story.md`. Each transition updates the Status field and the Change Log.

| Status | Set by | When |
|---|---|---|
| Draft | `@sm` | story created |
| Ready | `@po` | GO (7/10 or more); mandatory, never leave Draft after GO |
| InProgress | `@dev` | implementation starts; or red CI, `@qa` FAIL or score below 8.0 |
| InReview | `@dev` | package ready, before `@devops` opens the PR |
| Done | `@po` | same PR, before merge: green CI and, for code, tests or workflows, `@qa` verdict other than FAIL and score 8.0 or more |

`@devops` does not change story status.

**`@po` checklist:** title, description, testable criteria, scope in/out, dependencies, complexity, business value, risks, definition of done, alignment with PRD/epic.

**`@qa` review** (PR with code, tests or workflows; documentation-only PRs skip it): code, test quality, acceptance criteria, regressions, performance, security, documentation. It does not rerun lint, typecheck or the suite (GitHub Actions CI). Verdict PASS/CONCERNS/FAIL/WAIVED (owner only), score 0-10, reviewed commit; `docs/qa/gates/`. Detail: `docs/process/review-and-merge.md`.

| Story section | Who edits |
|---|---|
| Title, description, AC, scope | `@po` |
| File List, Dev Notes, checkboxes | `@dev` |
| QA Results | `@qa` |
| Change Log | any agent, append only |
