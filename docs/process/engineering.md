# Engineering

[Português brasileiro](../pt-BR/process/engineering.md)

Detail of [`AGENTS.md`](../../AGENTS.md). Read it before researching, designing UX, touching the database or handling errors.

## 1. Research

- Before implementing, diagnosing, choosing a solution, filling a gap or answering a technical question, search the internet; model memory is not enough when a current source exists.
- Official documentation, specifications and release notes first; GitHub, forums, Reddit and DevDocs as complementary evidence. State divergences, inferences and what stays uncertain. Cite direct links and record conclusions and limits; check versions and dates. Research does not replace a test in this project.
- Golden rule: do not research again what `@analyst` already judged enough. Read `docs/research-index.md` first and research only a GAP or a fired trigger. Agents without internet read the existing notes.
- Dates, renewal, depth, incremental saving, agent memory and `npm run research:stale` (column `Revisar depois de`): [`research-learning-flow.md`](research-learning-flow.md).
- `@analyst` (or `@architect`) researches as an explicit step of research → planning → development and hands the note to agents without internet.

## 2. UX

- Before any change that affects the user experience (panel, overlay, accessibility, flow, content or messages to streamers and viewers), plan and review it with the `aiox-ux-design-expert` skill.
- Record in the story the problem and user needs, proposed flow and content, accessibility and states, and the UX score (0 to 10) with its scope.
- A minimum of **9.0/10** is required before implementing; below it, iterate. The score covers only what was reviewed; a static review is not a visual, browser, assistive-technology or user-research validation.

## 3. Database

- `@data-engineer` coordinates all database work: modelling, Prisma schema, SQL migrations, constraints, indexes, persistence, transactions, concurrency, recovery, database tests, operations and documentation. `@dev` implements under the approved data plan; `@architect` may review.
- PostgreSQL guarantees need integration on an isolated PostgreSQL with real migrations; never SQLite or Prisma mocks.
- Before a schema change on a persistent database, verify the target and define a compatible snapshot and rollback. Tests use disposable instances and data, without touching the product's active volumes.

## 4. Errors and diagnostics

- Unexpected API failures return a localized generic text and a `referenceId`; never exception messages, stacks or internal data.
- Log JSON events with `referenceId`, UTC time, origin, exception type and sanitized code. No raw message or stack, chat or redemption body, UID, token, header, secret, password or connection string.
- Each worker and route has a stable origin identifier; the panel shows the reference, to correlate with `docker compose logs bot`.
- Twitch operation errors stay in the outbox with a safe state and code and proper recovery; a missing response never becomes confirmation.

## 5. Stack and dependencies

- Node version is the pin in `package.json` (a project default, not immutable). Node or dependency updates follow: `@analyst` research → `@architect` plan (`@data-engineer` if database or Prisma) → `@dev` on its own branch → `@devops` PR → green CI; keep the pin consistent in `package.json`, Dockerfiles, CI and docs, and tell the owner about Node or major bumps.
- JavaScript ESM with JSDoc, PostgreSQL with Prisma; stories in `docs/stories/<ID>/story.md` and `docs/pt-BR/stories/<ID>/story.md`. Generic framework examples (Node 18+, Supabase, `{epic}.{story}.story.md`) do not apply.

## 6. Method

- Follow each technology's conventions and **measure before optimizing**; no speculative optimization.
- Diagnose, research, plan, implement with TDD, validate in CI, then `@devops` operations.
- Do not rewrite or switch technology, change public contracts, remove tests, restart running services or touch active volumes without a decision.
- Report separately what is proven, what is an opportunity, what was implemented and what was measured.
