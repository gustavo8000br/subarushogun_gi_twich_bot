# Linear board actions (for `@devops`)

[Português brasileiro](../pt-BR/process/linear-board-actions.md)

**Date:** 2026-12-24. **Author:** `@sm`, on the [delivery plan](delivery-plan.md) by `@architect`. **Basis:** reading of the 107 open cards of the `RAI` team on 2026-12-24. Operational document. Card subjects are translated; quoted `**Bloqueado:**` and `**Aguardando decisão:**` lines are literal card text and stay in Portuguese.

## Application rules

1. Reread the card before writing. If the owner changed state, priority, parent, text or checkbox after this reading, **the owner's change wins**: do not overwrite, report it.
2. Do not tick, untick or delete `## Decisões do dono` checkboxes. When closing or cancelling a card with an unticked action, copy the reference to the card that receives the work.
3. Every closing carries its evidence in the description (no comment). If the evidence does not check out on `main`, do not close.
4. Order: (a) move the leftovers; (b) change parents; (c) close, merge and cancel; (d) phases RAI-6 and RAI-10; (e) priority, state, `**Bloqueado:**` lines and relations.
5. "No change" in a column means keep the current value.
6. RAI-161 has already left the open cards; nothing to do.

## Close, merge and cancel (27)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-1 | Get familiar with Linear | Todo → Canceled | none | none | **Cancel:** Linear onboarding card, no project content. |
| RAI-6 | Phase: OPS-22 financial recovery | In Progress → Done | none | - | **Close last**, after RAI-24, 31, 40, 81, 82 are closed and RAI-83, 84, 132 are moved to another phase. |
| RAI-10 | Phase: OPS-20 refund eligibility | Backlog → Canceled | none | - | **Cancel** after RAI-106 to 109: the phase is left with no work. |
| RAI-22 | OPS-15/FT-21 — D-1: normalize the confirmation of !<queue>… | In Review → Done | High | RAI-5 | **Close.** PR #101 (`214db00`), `parser.mjs:18`. Live check A-07 is still unticked: quote it in the RAI-132 description before closing. |
| RAI-23 | OPS-15/FT-22 — D-2: call position ((position ?)) via… | In Review → Done | High | RAI-5 | **Close.** PR #101 (`e01fce3`), `queue-routes.mjs:801`. |
| RAI-24 | OPS-22 — Recover the unknown financial state and complete… | In Progress → Done | High | RAI-6 | **Close.** Slices in PR #101, gate 9.2; the owner allowed Done without a live test (`OPS-22/story.md:33`). Test A-06 is still unticked: quote it in RAI-132 before closing. |
| RAI-31 | OPS: Diagnose reconciliation and make Twitch operations… | Backlog → Done | High | RAI-6 | **Close.** Folded into OPS-22 by owner decision (in the description; `backlog-inventory.md:78`). |
| RAI-40 | OPS-22/FT-25 — Limited retry (6), re-check only… | Backlog → Done | High | RAI-6 | **Close.** PR #101 (`81c6e36`), `financial-worker.mjs:40`. |
| RAI-41 | OPS-15/FT-23 — D-3/D-4: navigation and messages when creating or… | Backlog → Done | High | RAI-5 | **Close.** PR #101 (`a364357`). |
| RAI-48 | TS-17 — CI job that runs the 12 *-browser-only scripts… | Backlog → Duplicate | Medium | RAI-13 | **Duplicate of RAI-49** (same work, `OPS-30/story.md:9`). |
| RAI-71 | FT-62 — UX finding N-2: add a text shadow or… | Backlog → Done | Medium | RAI-3 | **Close.** `overlay.css:39-48`; contrast 7.11:1 to 21:1 in native OBS (gate G1, section 2.1). |
| RAI-72 | FT-64 — UX finding N-4: check a production build… | Backlog → Done | Medium | RAI-3 | **Close only after `@po` confirms.** No development badge in OBS (gate G1, section 2.2). The criterion also asks for AC-W-1..5: before closing, move to RAI-125 whatever was not proven (includes TLS trust). |
| RAI-74 | TS-23 — Run AC-W-3 of the OPS-25 runbook: restart… | Backlog → Done | Medium | RAI-3 | **Close.** API restart on the same database, widget recovered (gate G1, section 2.2). Move to RAI-125 the Compose restart as seen from OBS. |
| RAI-78 | FT-71 — OPS-31 slice a: chat notices (join, end of… | Backlog → Done | Medium | RAI-8 | **Close.** PR #135 (`b963034`). |
| RAI-79 | FT-72 — OPS-31 slice b: no-show, skip and reorder… | Backlog → Done | Medium | RAI-8 | **Close.** PR #137, #156, #157. Move the "ask the streamer" part of AC 20 to RAI-83. |
| RAI-80 | FT-73 — OPS-31 slice c: "next" in the OBS account widget | Backlog → Done | Medium | RAI-8 | **Close.** PR #139 (`58e9b38`). Move the native OBS proof to RAI-85. |
| RAI-81 | FT-74 — OPS-31 slice d: per-queue settlement settings… | Backlog → Done | Medium | RAI-6 | **Close.** PR #140 and #141. |
| RAI-82 | FT-75 — OPS-31 slice e: group lookup, scopes… | Backlog → Done | Medium | RAI-6 | **Close.** PR #142, `group-lookup.mjs:22`. Move AC 12 to RAI-83. |
| RAI-106 | OPS-20 — Let the streamer choose who is… | Backlog → Canceled | Medium | RAI-10 | **Cancel.** OPS-20 superseded by OPS-31 (decision D-31-9, `OPS-31/architect-design.md:212-232`). First move to RAI-85 the three live tests of action A-04 (checkbox preserved). Rule to keep in P7: with refunds off, a normal removal leaves the redemption pending. |
| RAI-107 | FT-18 — OPS-20 slice 1: migration, pure evaluator,… | Backlog → Canceled | Medium | RAI-10 | **Cancel.** OPS-20 superseded by OPS-31 (decision D-31-9, `OPS-31/architect-design.md:212-232`). |
| RAI-108 | FT-19 — OPS-20 slice 2: subscriber status port,… | Backlog → Canceled | Medium | RAI-10 | **Cancel.** OPS-20 superseded by OPS-31 (decision D-31-9, `OPS-31/architect-design.md:212-232`). |
| RAI-109 | FT-20 — OPS-20 slice 3: override and "mark as served"… | Backlog → Canceled | Medium | RAI-10 | **Cancel.** OPS-20 superseded by OPS-31 (decision D-31-9, `OPS-31/architect-design.md:212-232`). |
| RAI-127 | Owner decisions (index issue) | Todo → Done | High | RAI-7 | **Close.** Decisions recorded in `recorded-project-decisions.md:16-20` (D-15 resolved with no action). Do not touch the checkboxes. |
| RAI-140 | Regressions: queue call, account overlay and permissions | Backlog → Duplicate | none | none | **Duplicate of RAI-125** (`backlog-inventory.md:89`). First copy the black screen reproduction to RAI-125 and quote action A-02 (unticked checkbox, preserved). |
| RAI-143 | OPS-15/FT-07 — Runtime proof of the community catalog… | Backlog → Done | none | none → RAI-5 | **Close only after `@po` confirms.** `2f854c7` on `main`; `compose-runtime.test.js:520-603`; ticked in `OPS-15/story.md:184`. Card gates still unticked. |
| RAI-148 | OPS-31/FT-90 (P6b) — Stream session via EventSub,… | Backlog → Done | none | none → RAI-8 | **Close.** PR #158 (`87b10c7`). Move live run C to RAI-85. |
| RAI-159 | Measure the 4.5:1 contrast of the highlighted column on the page… | In Progress → In Review → Done | none | none → RAI-5 | **In Review now** (PR #225 open, CI green; contrast 15.28:1). **Done** only after the merge. |

## Wave 1: finish what is open (6)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-42 | FT-44 — Timeout and AbortSignal on READ requests… | Backlog | Medium | RAI-12 | **Do not close.** Code is on `main` (`71dc6ed`), but the `@devops` check of 2026-12-23 asks for the `@ux-design-expert` score (≥ 9.0) for the new text. Next step: that review. |
| RAI-151 | GV — Pending governance rules (GV-02, GV-03, GV-05,… | Todo | Medium → Low | none → RAI-7 | Fold into the governance rewrite in progress. |
| RAI-152 | Chat (CH-5, CH-6): limit and notice on call resend… | Backlog → Todo | none → Medium | none → RAI-8 | Todo: the retry limit is in (PR #222); showing the refusal in the panel is missing (UX plan ≥ 9.0). |
| RAI-160 | Installer has no Stop option | Backlog → Todo | none → High | none → RAI-11 | Todo while the UX plan is under way. |
| RAI-162 | Panel menu without a Twitch connection | Backlog → Todo | none → High | none → RAI-5 | Todo. Relation: `blocks` RAI-39 (same panel structure). |
| RAI-163 | Call catalog: behaviour test and logger to… | Backlog → Todo | none → Medium | none → RAI-8 | Parent and priority. |

## Wave 2: point refunds (3)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-77 | OPS-31 — Natural queue and channel point refunds by… | Todo | Medium → Urgent | RAI-8 | **Before P7:** `@po` and `@architect` add the owner's requirement of 2026-12-24 (refund: none / automatic / **manual** per queue). The `@data-engineer` opinion and the v2 UX plan score are also unticked. Do not touch the checkboxes. |
| RAI-83 | FT-76 — OPS-31 slice f: refund when service ends | Backlog | Medium → Urgent | RAI-6 → RAI-8 | Move to the chat phase (OPS-31). Blocked: `**Bloqueado:** falta desenhar a devolução manual por fila; desbloqueia: @po e @architect; desde 2026-12-24`. |
| RAI-84 | FT-77 — OPS-31 slice g: "check group" state in the panel | Backlog | Medium → Urgent | RAI-6 → RAI-8 | Move to the chat phase. Same package and same blocker as RAI-83. |

## Wave 3: quality and security (alongside wave 2) (12)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-37 | OPS-15/FT-06 — Route/action traceability in the inventory of… | In Progress | High | RAI-5 | Complete the missing browser proofs. |
| RAI-45 | OPS-27 — Automatic guard against data leaks… | Todo | High | RAI-13 | Parent story; closes with 46 and 47. |
| RAI-46 | FT-45 — OPS-27 slice 1: check core (function… | In Progress | High | RAI-13 | Hook and activation missing (core in PR #195). |
| RAI-47 | FT-46 — OPS-27 slice 2: CI job on pull requests,… | Backlog | High | RAI-13 | Relation `blocked-by` RAI-46. |
| RAI-49 | OPS-30 — CI job for the browser E2E scripts | Backlog | Medium | RAI-13 | Parent story. |
| RAI-50 | FT-51 — OPS-30 slice 1: CI job for the scripts… | Backlog | Medium | RAI-13 | Planted failure and recorded time. |
| RAI-51 | FT-52 — OPS-30 slice 2: stability proof and the… | In Progress | Medium | RAI-13 | Failure artifact missing; depends on RAI-50 (`blocked-by`). |
| RAI-53 | FT-49 — OPS-29 slice 1: clean clone and first-run flow… | Backlog | Medium | RAI-13 | Starts after RAI-160 (`blocked-by`). |
| RAI-56 | FT-47 — OPS-28 slice 1: raw SQL, execution… rules | Backlog | Medium | RAI-13 | After RAI-46 (`blocked-by`). |
| RAI-69 | TS-21 — Define queue: max in the GitHub workflows and… | Backlog | Medium → Low | RAI-13 | **Do not close.** `queue: max` and `actionlint` are on `main`, but there is no record of the planted wrong key turning CI red (criterion). Do the proof and close. |
| RAI-73 | TS-22 — Stabilize compose-runtime.test.js:1022 (M-2b):… | Backlog | Medium → Low | RAI-13 | **Do not close.** The criterion asks for 10 isolated runs and 3 full green `npm test` runs; gate G1 recorded only 2 full and 1 targeted. Close once the evidence exists. |
| RAI-111 | DOC-3: Full audit of documentation consistency and… | In Progress | High → Medium | RAI-4 | Partial audit; continues. |

## Wave 4: real sessions and beta (11)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-18 | OPS-19 — Confirm the Twitch reward when service starts | In Progress → Backlog | High | RAI-3 | `**Bloqueado:** ver a confirmação na Twitch real; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-19 | OW-03 — Native OBS Browser Source on the owner's machine | Todo → Backlog | High | RAI-3 | `**Bloqueado:** sessão de OBS e Twitch depois do P7; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-35 | OPS-15: Refactor the local panel and the OBS overlay to… | In Progress | Urgent | RAI-5 | Parent panel story. Closes last (after FT-01, FT-06 and the sessions). |
| RAI-75 | TS-26 — Run AC-W-6 (dark and light scenes,… | Backlog | Medium → Low | RAI-3 | `**Bloqueado:** faltam os passos do checklist de celular e a sessão; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-76 | TS-27 — Test the rejection of a redemption by the creator on… | Backlog | Medium | RAI-3 | `**Bloqueado:** sessão Twitch depois do P7; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-85 | FT-78 — OPS-31 slice h: real channel tests (six items… | Backlog | Medium → High | RAI-13 | Relation `blocked-by` RAI-83 and RAI-84. Receives leftovers from RAI-80, 106 and 148. |
| RAI-96 | FND-9: Local queue modes and modes with a Custom Reward as… | Backlog | High → Medium | RAI-3 | Only acceptance is missing (A-03, checkbox preserved). `**Bloqueado:** aguarda sessões de Windows e Twitch; desbloqueia: proprietário; desde 2026-12-24`. Confirm the post-OPS-24 scope still holds. |
| RAI-97 | OW-01 — Installer lifecycle on Windows with Docker… | Todo | High | RAI-5 | **Can start now** (kit in `OPS-15/windows-validation-kit.md`). Owner action. |
| RAI-125 | OPS-25 — Validate the account widget in the Next panel overlay | Backlog | Medium | RAI-3 | Receives the leftovers of RAI-72, 74 and 140. `**Bloqueado:** confiança TLS no OBS e sessão real; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-131 | TS-24 — Live probe of !fila ping: script that samples the… | In Progress → Backlog | Low → Medium | RAI-13 | `**Bloqueado:** sessão Twitch; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-132 | TS-25 — Live check of the successful cancellation of… | Backlog | Low → High | RAI-6 → RAI-3 | Move from the OPS-22 phase (to be closed) to Stabilization; receives A-06 and A-07. `**Bloqueado:** sessão Twitch; desbloqueia: proprietário; desde 2026-12-24`. |

## Wave 5: clear errors and checked install (6)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-34 | FT-11 — OPS-21 slice 1: session codes and idempotency,… | Backlog | High | RAI-9 | Relation `blocked-by` RAI-83. |
| RAI-52 | OPS-29 — Clean install in CI | Backlog | Medium | RAI-13 | Parent story. |
| RAI-54 | FT-50 — OPS-29 slice 2: first use in a clean directory… | Backlog | Medium | RAI-13 | After RAI-53. |
| RAI-55 | OPS-28 — Static scan rules | Backlog | Medium | RAI-13 | Parent story. |
| RAI-57 | FT-48 — OPS-28 slice 2: rules for secrets in code,… | Backlog | Medium | RAI-13 | After RAI-56. |
| RAI-126 | OPS-26 — Chat system commands: ping with the latency… | Backlog | Medium | RAI-8 | Fits in a free slot. |

## Wave 6: TypeScript base (4)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-116 | OPS-24 — Convert the backend to TypeScript and migrate the… | Todo | Medium | RAI-14 | Parent story. |
| RAI-117 | FT-30 — OPS-24 slice TS-0: tooling (flags and… | Backlog | Medium | RAI-14 | Alone: no other code branch open. |
| RAI-118 | FT-31 — OPS-24 slice TS-1: twitch/* (11 files,… | Backlog | Medium | RAI-14 | After RAI-117 (`blocked-by`). |
| RAI-119 | FT-32 — OPS-24 slice TS-2: strict outbox/* (5 workers) | Backlog | Medium | RAI-14 | After RAI-117 (`blocked-by`). |

## Wave 7: real time and finishing (4)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-32 | OPS-23 — Real-time panel updates (SSE) and… | Todo → Backlog | High → Medium | RAI-12 | Parent story; waits for the TypeScript base (OD-24-3). `**Bloqueado:** espera TS-0 e TS-2; desbloqueia: RAI-117 e RAI-119; desde 2026-12-24`. |
| RAI-36 | OPS-15/FT-01 — Polish the Next panel pages towards… | Todo → Backlog | Urgent → Medium | RAI-5 | Navigation after RAI-39. D-08 already ticked (A); A-05 preserved. |
| RAI-38 | FT-27 — OPS-23 slice 1: SSE backend (event stream… | Backlog | High → Medium | RAI-12 | Relation `blocked-by` RAI-117 and RAI-119. |
| RAI-39 | FT-28 — OPS-23 slice 2: panel provider… | Backlog | High → Medium | RAI-12 | Relation `blocked-by` RAI-38 and RAI-162. |

## Wave 8: contract, types and documentation (11)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-16 | OPS-21 — Harden the panel API contract:… | Backlog | High → Medium | RAI-9 | Parent story. D-09, D-10 and D-11 unticked: D-09 and D-11 lost their premise (old panel removed); `@po` updates the text without touching the checkboxes. |
| RAI-86 | FT-13 — OPS-21 slice 3: session recovery in the client… | Backlog | Medium | RAI-9 | After RAI-34 and RAI-87. |
| RAI-87 | FT-14 — OPS-21 slice 4: state machine of… | Backlog | Medium | RAI-9 | After RAI-34. |
| RAI-105 | FT-17 — OPS-21 slice 7: remove the legacy error field | Backlog | Low | RAI-9 | Last: after all error codes. |
| RAI-114 | DOC-2: Bilingual product screenshots | Backlog | Low | RAI-4 | After RAI-39 and RAI-36. |
| RAI-120 | FT-33 — OPS-24 slice TS-3: strict http/* routes… | Backlog | Medium | RAI-14 | After RAI-34 and RAI-38. |
| RAI-121 | FT-34 — OPS-24 slice TS-4: queue-repository (2,460… | Backlog | Medium | RAI-14 | After RAI-83 and RAI-87. |
| RAI-122 | FT-35 — OPS-24 slice TS-5: domain/, commands/,… | Backlog | Medium | RAI-14 | After RAI-118 to 121. |
| RAI-123 | ROADMAP — Documentation and chat (DOC-2, DOC-3, OPS-14, OPS-17) | Backlog | Medium → Low | RAI-4 | Parent story; OPS-14 and OPS-17 done. |
| RAI-124 | TS-16 — Type the Next panel JSX and give it back to… | Backlog | Medium | RAI-14 | After RAI-39 and RAI-117. |
| RAI-147 | OPS-34 — Type check of the test files (tests/)… | Backlog | none → Low | none → RAI-14 | Parent and priority. |

## Wave 9: calendar and more games (9)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-88 | OPS-32 — Queue cycle calendar: reset… | Backlog | Medium → Low | RAI-8 | Parent story. OD-32-1 unticked: `0.4.0-beta` is already out, so the question expired (it came later); `@po` notes it without ticking. A-01 preserved. |
| RAI-89 | FT-79 — OPS-32 slice a: versioned catalog of games,… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-90 | FT-80 — OPS-32 slice b: game and server selection and… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-91 | FT-81 — OPS-32 slice c: automatic reset and the state… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-92 | FT-82 — OPS-32 slice d: "Old queues" tab and retention… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-93 | FT-83 — OPS-32 slice e: default policy in Settings… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-94 | FT-84 — OPS-32 slice f: batch cancellations at the end of… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-95 | FT-85 — OPS-32 slice g: real channel tests (four… | Backlog | Medium → Low | RAI-8 | After P7 and the more-games plan; order 89, 90, 92, 91, 93, 94, 95. |
| RAI-139 | chore(product): broaden the queue bot beyond Genshin… | Backlog → Todo | Low | RAI-4 → RAI-8 | Confirmed by the owner (OD-BROAD-1). OD-BROAD-2 and 3 open: `**Aguardando decisão:** OD-BROAD-2 (prioridade) e OD-BROAD-3 (nome)`. Move to the product phase. |

## Wave 10: updates and release candidate (4)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-98 | OW-07 — macOS still not validated (MAC-01): accept… | Backlog | Low | RAI-5 | `**Bloqueado:** falta um computador Mac; necessário antes da rc; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-115 | OPS-12: Plan the installer UX for the RC phase | Backlog | Low | RAI-11 | Only when rc starts. |
| RAI-138 | chore(deps): plan Node 26, Prisma 7 and Dependabot upgrades | Backlog | Low | RAI-7 | Node here; Prisma moves to RAI-149. PR #124 open. |
| RAI-149 | chore(deps): research and plan the upgrade to Prisma 8 | Backlog | Low | none → RAI-7 | After RAI-116. PR #127 and #128 wait. |

## Phase containers (10)

| Card | Subject | State | Priority | Parent | Action |
|---|---|---|---|---|---|
| RAI-3 | Phase: Stabilization | In Progress | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-4 | Phase: Documentation | Backlog | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-5 | Phase: OPS-15 Next migration | In Progress | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-7 | Phase: Governance | Todo | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-8 | Phase: Chat and messages | Todo | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-9 | Phase: OPS-21 API contract | Backlog | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-11 | Phase: Installer | Backlog | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-12 | Phase: OPS-23 Real time | Todo | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-13 | Phase: Quality and tests | In Progress | none | - | Keep as phase container. No change; closes only when no child is open. |
| RAI-14 | Phase: OPS-24 TypeScript and Biome | Todo | none | - | Keep as phase container. No change; closes only when no child is open. |
