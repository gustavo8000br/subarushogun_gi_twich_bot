# Autonomous queue

[Português brasileiro](../pt-BR/process/autonomous-queue.md)

**Date:** 2026-12-24. **Author:** `@architect`. **Base:** `main` at `87917f3` and the Linear board of the same day. **Complements:** [delivery plan](delivery-plan.md). **Owner decisions:** [awaiting-human](awaiting-human.md).

## 1. Summary

- I audited the **74 cards** in Backlog and Todo against the code. No whole card is obsolete, but **21 have text to fix**.
- **There is work for three lanes without the owner.** The largest delivery is the refund of points when service ends (P7).
- **P7 cannot be coded yet.** The request of 2026-12-24 still needs design: no refund, automatic or manual, per queue. Agents can do that design.
- **Only five questions, in four cards, depend on the owner:** RAI-88, RAI-139, RAI-151 and RAI-165.
- **RAI-160 must stay open.** Only the UX plan was delivered; the Stop button does not exist.
- **First step:** finish PR #227 (project rules). At the last check it had no conflicts and CI was green; `@qa` confirmation of the final version and the merge are missing.

| Verdict | Cards | Meaning |
|---|---|---|
| Ready | 3 | Can go to implementation |
| Needs design | 12 | Agents can design it and then implement it |
| Delivered, needs proof | 5 | The code is in `main`; evidence or a record is missing |
| Later | 20 | Agents can do it, but it waits for another card |
| Awaiting decision | 10 | Needs an answer from the owner |
| Real environment | 12 | Needs Twitch, OBS, Windows, a Mac or a phone |
| Deferred by decision | 3 | The owner already decided to leave it for later |
| Container | 9 | Phase or parent card, with no work of its own |

## 2. The queue

At most three lanes at a time. Each lane does one item at a time. **Size:** P up to half a day, M 1 to 3 days, G several days, on the inventory scale.

**Before anything else:** PR #227, with `@devops` and `@qa`. While it is open, nobody else edits `AGENTS.md`, `CLAUDE.md`, `.claude/**` or the `leak-check` allowlist. A1, B1 and C1 can start in parallel.

### Lane A: product

| Order | Card | Delivers | Roles, in order | Likely files | Size | Risk | Waits for |
|---|---|---|---|---|---|---|---|
| A1 | RAI-163 | Call tested by behavior and guarded logger | `@dev` → `@devops` → `@qa` | `server.mjs`, `domain/default-call-message.mjs`, `rai158-*.test.js` | P | Low | nothing |
| A2 | RAI-152 | Show the failed call in the panel | `@ux` → `@dev` → `@devops` → `@qa` | `queue-repository.mjs`, `queue-routes.mjs`, `queue-list.jsx`, `catalogs/**` | M | Medium | A1, C1 |
| A3 | RAI-162 | Menu that only shows what works before connecting | `@ux` → `@dev` → `@devops` → `@qa` | `panel-shell.jsx`, `catalogs/**`, manual, `tests/e2e` | P | Low | A2, C1 |
| A4 | RAI-83 + RAI-84 | **P7:** per-queue refund and "check group" | `@dev` (complex) → `@data-engineer` → `@devops` → `@qa` | `prisma/**`, `queue-repository.mjs`, `domain/settlement-*`, `outbox/**`, `queue-routes.mjs`, queue screens, `catalogs/**` | G | **High** | A3, C2 |
| A5 | RAI-126 | `!fila status` | `@dev` → `@devops` → `@qa` | `commands/**`, `server.mjs`, `catalogs/**`, manual | M | Low | C3 |
| A6 | RAI-34 | Stable code on every error and addresses with `?` accepted | `@dev` → `@devops` → `@qa` | `local-session.mjs`, `http/**`, `server.mjs`, `lib/api/**`, `catalogs/**` | M | Medium | A4, A5, C3 |

If the P7 design (C2) takes long, A5 goes ahead of A4. If it is ready earlier, P7 has priority.

### Lane B: installer and CI

| Order | Card | Delivers | Roles, in order | Likely files | Size | Risk | Waits for |
|---|---|---|---|---|---|---|---|
| B1 | RAI-160 | Stop button in the installer | `@sm` → `@po` → `@dev` → `@devops` → `@qa` | `installer.sh`, `installer.ps1`, `tests/platform/installer-native.mjs`, installer tests and guides | M | Medium | nothing |
| B2 | RAI-164 | Block an installer older than the installation | `@ux` (wording) → `@dev` → `@devops` → `@qa` | same as B1 | P | Medium | B1 |
| B3 | RAI-46 → RAI-47 | Leak guard, local and in CI (closes RAI-45) | `@qa` (plan) → `@dev` → `@devops` → `@qa` | `apps/infra/src/leak-check*`, `apps/infra/scripts/`, `quality-gates.yml`, `CONTRIBUTING` | M | Medium | PR #227 |
| B4 | RAI-50 + RAI-51 + RAI-69 | Missing CI proofs, on a throwaway branch (closes RAI-49) | `@po` → `@dev` → `@devops` → `@qa` | nothing stays in `main`; only the record in the stories | P | Low | B3 |
| B5 | RAI-56 → RAI-57 | More OpenGrep rules (closes RAI-55) | `@po` → `@dev` → `@devops` → `@qa` | `.opengrep/**`, `tests/unit/opengrep-*`, documentation | M | Low | B4, C3 |
| B6 | RAI-53 → RAI-54 | Clean first use in CI (closes RAI-52) | `@po` → `@dev` → `@devops` → `@qa` | `.github/workflows/**`, `tests/platform/**` | M | Medium | B2, B5, C3 |

### Lane C: design, tests and documents

| Order | Card | Delivers | Roles, in order | Likely files | Size | Risk | Waits for |
|---|---|---|---|---|---|---|---|
| C1 | RAI-42, RAI-152, RAI-162 | UX score for RAI-42 and plans for the other two | `@ux` | `docs/stories/OPS-15/**` and pair | P | Low | nothing |
| C2 | RAI-77 | Per-queue refund design | `@po` → `@architect` → `@data-engineer` → `@ux` → `@qa` (plan) | `docs/stories/OPS-31/**` and pair | M | **High** | C1 |
| C3 | RAI-126, 34, 56, 57, 53, 54 | Missing gates: GO, opinion, wording and test plan | `@po`, `@architect`, `@ux`, `@qa` | stories OPS-21, 26, 28, 29 and pairs | M | Low | C2 |
| C4 | RAI-73 | 10 isolated runs of the flaky test | `@dev` → `@qa` | evidence only; fixes `compose-runtime.test.js` if it fails | P | Low | Docker free |
| C5 | RAI-37 | Tests for panel actions not covered yet | `@dev` → `@devops` → `@qa` | `tests/e2e/**`, `package.json` | M | Low | A4 |
| C6 | RAI-111 | Rest of the documentation review | `@dev` → `@devops` | `docs/**`, outside the stories in use | M | Low | PR #227 |
| C7 | RAI-116, RAI-32 | Technical gates for TypeScript and real time | `@architect` → `@data-engineer` → `@ux` → `@qa` (plan) | `docs/stories/OPS-23/**`, `OPS-24/**` and pairs | M | Low | C3 |
| C8 | RAI-114, 139, 149, 138 | Fake Twitch plan and research | `@analyst` → `@architect` | `docs/research/**` and pair | M | Low | spare quota |

## 3. What can run together

| Moment | Lane A | Lane B | Lane C |
|---|---|---|---|
| Now | A1 | B1 | C1, then C2 |
| After PR #227 | A2, A3 | B2, B3 | C2, C3 |
| With the design ready | A4 (P7), alone on the queue files | B4, B5 | C4, C7 |
| After P7 | A5, A6 | B6 | C5, C6, C8 |

Rules to avoid collisions:

- **One writer per file.** `catalogs/**`, `queue-repository.mjs`, `queue-routes.mjs`, `server.mjs` and `prisma/**` belong to lane A only. `.github/**`, `.opengrep/**` and the installer belong to lane B only.
- **`package.json`, changelogs and the same story:** one lane at a time; the coordinator records who holds the file.
- **One at a time on the machine:** full suite, Docker and browser tests.
- **Visible change** (A2, A3, A4) needs a UX plan scoring at least 9.0, a visual test on desktop and 390×844, and the public changelog in both languages.

## 4. Second stage

It starts when A6 is done. It still does not depend on the owner, but it is large groundwork. The delivery plan leaves it for after the beta: **use this stage only if the beta is stalled waiting for the real sessions.**

| Round | Cards | Condition |
|---|---|---|
| 1 | RAI-117 | Alone, with no other code branch open |
| 2 | RAI-118, RAI-119 and RAI-87 | In parallel; different folders |
| 3 | RAI-38 and RAI-86 | RAI-38 on the server, RAI-86 in the panel |
| 4 | RAI-39 and RAI-105 | RAI-39 closes RAI-32 |
| 5 | RAI-120 and RAI-36 | RAI-36 with one PR per page |
| 6 | RAI-121 and RAI-124 | After P7 and the screens |
| 7 | RAI-122 | Closes RAI-116; then the RAI-114 captures |

## 5. Opinions already given here

These are technical and reversible decisions. They count as the `@architect` opinion; `@ux-design-expert` still defines wording and screens.

- **RAI-162 (menu).** Use the `setupState` the panel already has. Hide items only when there was never a connection **and** no queue exists. If the connection drops later, keep everything, so recovery is not hidden. While loading, hide nothing. The direct address still opens, with a notice.
- **RAI-152 (failed call).** Expose on the queue entry a short delivery state and a reason from a closed list, without the message text or personal data. Reuse the existing resend. It should not need a migration; `@data-engineer` confirms the query cost.
- **RAI-164 (older installer).** Block by default, because the database is already migrated and going back may break the data. If the installed version cannot be compared, warn instead of blocking.
- **RAI-46 and RAI-47 (leaks).** The local hook is optional and enabled by a documented command. In CI, use `pull_request` with read-only permission. The PR body is read as data, never placed inside a command. The report shows file and rule, never the value found.
- **RAI-83 and RAI-84 (P7).** An existing queue keeps its current behavior and a new queue starts without refund. When in doubt, the redemption stays pending: nothing is refunded or confirmed on its own.

## 6. When to stop

Stop the item, record the reason on the card and move to the next one in the lane if:

- CI fails twice for the same cause;
- the `@qa` score stays below 8.0 after two corrections;
- the leak guard finds a real credential: do not publish the value and tell the owner;
- the rule about points is ambiguous: choose the option that does not move points;
- the item asks for a tag, a release, a third-party PR merge, a change to `.claude/settings.json` or data removal.

Merging a work PR follows the current rule: green CI, a `@qa` score of at least 8.0 and a visual test when the change shows on screen.

## 7. Audit of the 74 cards

"Text: fix" means the card description is out of date; the finding says what to change. RAI-37, RAI-46, RAI-51 and RAI-111 are in progress, outside this count, but appear in the queue.

### Menu, call and points

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-162 | Needs design | ok | Menu before connecting. The menu always shows its 8 items (`panel-shell.jsx`, `NAVIGATION`); the panel already knows whether there is a connection (`setupState`). Opinion in section 5; UX is missing. |
| RAI-163 | Ready | ok | Call catalog. `rai158-call-message-catalog-wiring.test.js` still reads the text of `server.mjs`; `default-call-message.mjs` calls the logger unguarded. |
| RAI-152 | Needs design | fix | Refused call notice. The 8-attempt limit, the wait Twitch asks for and the localized text landed in PR #222. Showing the failure in the panel is missing: `/api/state` does not expose that state. |
| RAI-42 | Delivered, needs proof | fix | Read timeout. Code is in `main` (10 s `READ_TIMEOUT` in `lib/api/client.mjs`). Only the UX score record is missing. |
| RAI-77 | Needs design | ok | OPS-31. P0 to P6b delivered. The request of 2026-12-24 still needs design: no refund, automatic or manual, per queue. |
| RAI-83 | Needs design | fix | Refund when service ends (P7). Not there: `REFUND_ON_END_DELIVERED = false` in `settlement-setting.mjs`. The card omits the new request. |
| RAI-84 | Needs design | fix | "Check group" (P7). States and lookup exist; the choice screen is missing. Ships with RAI-83. |
| RAI-85 | Real environment | ok | OPS-31 test on a real channel, after P7. |
| RAI-126 | Needs design | fix | `!fila status`. `ping` is delivered; `status` is not in `commands/catalog.mjs`. The card still waits for a merge that already happened. |

### Installer

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-160 | Ready | ok | Stop option. The UX plan (9.1) landed in PR #226, but `installer.sh` and `installer.ps1` have no Stop. **Keep open:** merging the plan does not deliver the feature. |
| RAI-164 | Ready | ok | Older installer over a newer version. The scripts write `IMAGE_TAG` without comparing versions. Technical decision taken in section 5. |
| RAI-115 | Deferred by decision | ok | Installer UX for the RC stage. Already decided: only when the product enters RC. |

### CI, security and tests

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-45 | Later | ok | OPS-27, parent. Closes with RAI-46 and RAI-47. |
| RAI-47 | Later | ok | Leak guard in CI. No workflow runs it. Depends on RAI-46, which is in progress and only has the core (`leak-check.mjs`). |
| RAI-49 | Delivered, needs proof | fix | OPS-30, parent. The story is still Draft, with no `@po` GO, while the code is in `main`. |
| RAI-50 | Delivered, needs proof | fix | Browser scripts in CI. `browser-only.yml` runs 26 scripts: 38 green runs, 2 cancelled and no failures in the 40 checked. A planted failure showing the artifacts is missing. |
| RAI-55 | Needs design | ok | OPS-28, parent. Draft story. |
| RAI-56 | Needs design | ok | Raw SQL, dynamic code and SSRF rules. `.opengrep/rules.yml` has only 3 rules, none of these. |
| RAI-57 | Needs design | ok | JSX, header and cookie rules. `dangerouslySetInnerHTML` is a text search. The secrets part overlaps OPS-27. |
| RAI-52 | Needs design | ok | OPS-29, parent. Draft story. |
| RAI-53 | Needs design | ok | First use on Linux with real Docker. The current installer smoke test uses fake Docker. |
| RAI-54 | Needs design | ok | First use on macOS and Windows. Partly covered with fake Docker on the three systems. It does not replace real machines. |
| RAI-69 | Delivered, needs proof | fix | `queue: max`. Already in `main-cd.yml` and `release.yml`, and `actionlint` passes. Proof that a wrong key is still caught is missing. |
| RAI-73 | Delivered, needs proof | fix | Flaky test. The line moved to around 1103. 10 isolated runs are missing. On 2026-12-24 the same file failed at other lines (`8849709`); fix `8403c2d` came later. |
| RAI-147 | Deferred by decision | ok | Types in tests (OPS-34). Already decided: after `v1.0.0-beta`. |

### Governance and dependencies

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-151 | Awaiting decision | fix | Pending rules. PR #227 covers GV-02, GV-03 and GV-05. Check GV-11 after it. GV-06 changes permissions and waits for the owner. |
| RAI-165 | Awaiting decision | fix | Secrets read from the shell. `.claude/settings.json` only denies `Read(...)`. The card says "no pending decision", but the protection changes permissions. |
| RAI-138 | Deferred by decision | fix | Node 26 and Prisma 7. Already decided: no priority, test for real. PRs #124, #127 and #128 fail in CI, with no code adaptation. The card still says Node 24.20.0; the current one is 24.24.0. |
| RAI-149 | Later | ok | Prisma 8. Research and plan only; the switch waits for strict TypeScript from OPS-24. |

### API contract (OPS-21)

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-16 | Container | fix | Parent. D-09 and D-11 no longer make sense: the old panel is gone. D-10 stands by its recommended default (up to 15 s). |
| RAI-34 | Later | fix | Error codes. About 97 of the 136 error replies have no `code`; `local-session.mjs` compares the whole address and fails with `?x=1`. The `@qa` plan is missing. |
| RAI-87 | Later | ok | Safe retry on the server. The data design is ready (`OPS-21/data-model.md`); waits for RAI-34. |
| RAI-86 | Later | ok | Session recovery in the panel. Waits for RAI-34, RAI-87 and UX. |
| RAI-105 | Later | fix | Remove the `error` field. The old panel is gone, so the card's "owner acceptance" has expired. Waits for the codes. |

### TypeScript (OPS-24)

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-116 | Later | fix | Parent. There is no `.ts` file in `apps`. The three decisions are made; the technical gates are missing. |
| RAI-117 | Later | ok | Tooling and Biome. Reformats the whole project: only with no other code branch open. |
| RAI-118 | Later | fix | `twitch/`. The card says 11 files; the folder has 16 entries today. |
| RAI-119 | Later | ok | `outbox/`. Can run beside RAI-118. |
| RAI-120 | Later | ok | `http/`. After OPS-21, which edits the same routes. |
| RAI-121 | Later | fix | `queue-repository`. The card says 2,460 lines; it has 3,108. After P7. |
| RAI-122 | Later | ok | Rest of the server. Closes OPS-24. |
| RAI-124 | Later | ok | Types in the panel JSX. After RAI-39 and RAI-36, which rewrite the screens. |

### Real time and screens

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-32 | Later | ok | OPS-23, parent. Decisions made; design and UX are missing. |
| RAI-38 | Later | ok | Live updates on the server. No SSE in the code. Waits for RAI-117 and RAI-119. |
| RAI-39 | Later | ok | Data shared across pages. Each page creates its own provider. Waits for RAI-38 and RAI-162. |
| RAI-36 | Later | ok | Page polish. After RAI-39, one PR per page. |

### New product work

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-139 | Awaiting decision | ok | Beyond Genshin. Priority and name are missing. The research can proceed. |
| RAI-88 | Awaiting decision | fix | OPS-32, parent. Its open question is about `0.4.0-beta`, which is already out; it was rewritten. |
| RAI-89 | Awaiting decision | ok | Game catalog. Nothing in the code. Waits for RAI-88 and then for the times to be checked inside the game. |
| RAI-90 | Awaiting decision | ok | Game choice and suggestions. Waits for RAI-88. |
| RAI-91 | Awaiting decision | ok | Automatic reset. Waits for RAI-88. |
| RAI-92 | Awaiting decision | ok | "Old queues". Waits for RAI-88. |
| RAI-93 | Awaiting decision | ok | Default policy and notice. Waits for RAI-88. |
| RAI-94 | Awaiting decision | ok | Batch cancellation. Waits for RAI-88 and P7. |
| RAI-95 | Real environment | ok | OPS-32 test on a real channel. |

### Documentation

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-114 | Later | fix | Screenshots. The current request is a fake Twitch with fictitious data. The plan can proceed; the captures wait for the final screens. |
| RAI-123 | Container | fix | Parent. OPS-14 and OPS-17 delivered; RAI-111 and RAI-114 remain. |

### Real sessions

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-97 | Real environment | ok | Installer on Windows with real Docker. **Can be done now.** |
| RAI-98 | Real environment | ok | macOS. Already decided: validate on a Mac before RC. The computer is missing. |
| RAI-96 | Real environment | ok | Queue modes (FND-9) on Windows and Twitch. Scope to be re-evaluated after OPS-24. |
| RAI-19 | Real environment | ok | Browser source in OBS. |
| RAI-125 | Real environment | ok | Account widget in OBS. |
| RAI-75 | Real environment | ok | Light and dark scenes and phone. The phone steps can be written beforehand. |
| RAI-18 | Real environment | ok | Redemption confirmation at service start (OPS-19). |
| RAI-76 | Real environment | ok | Rejection and refund on Twitch, after P7. |
| RAI-131 | Real environment | ok | `ping` probe. Script ready (PR #199); the live run is missing. |
| RAI-132 | Real environment | ok | Queue deletion with a pending redemption. |

### Board phases

| Card | Verdict | Text | What I found |
|---|---|---|---|
| RAI-4 | Container | ok | Phase, not work. |
| RAI-7 | Container | ok | Phase, not work. |
| RAI-8 | Container | ok | Phase, not work. |
| RAI-9 | Container | ok | Phase, not work. |
| RAI-11 | Container | ok | Phase, not work. |
| RAI-12 | Container | ok | Phase, not work. |
| RAI-14 | Container | ok | Phase, not work. |

## 8. Limits of this audit

- It was a reading of code, history, PRs and CI results. I did not run tests, the installer, Twitch or OBS.
- Size and risk are estimates. Files are the likely ones; each `@dev` confirms before editing.
- The Windows CI job is outside the required gate on purpose (`ci-workflow-contract.test.js`). In B1 and B2, `@qa` must look at that result separately.
- CI uses fake Docker in the installer test. Green there does not prove real Windows or macOS.
