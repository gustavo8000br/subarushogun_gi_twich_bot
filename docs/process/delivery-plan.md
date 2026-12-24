# Delivery plan

[Português brasileiro](../pt-BR/process/delivery-plan.md)

**Date:** 2026-12-24. **Author:** `@architect`. **Base:** `main` at `7b0c9db`, plus PR #224 (merged later that day) and PR #225 (open). **Next:** `@sm` sets priorities and organizes the board; `@devops` applies it in Linear.

## 1. Summary

- Of the **107 open cards** (RAI-161 closed after the first draft), **27 can leave the board**: 19 delivered (3 of them after a confirmation or merge), 2 duplicated, 5 superseded and 1 obsolete. Another 10 are phase containers. The remaining **70** are the real work, 11 of them parent stories.
- **The next large delivery is P7 of OPS-31**, the refund when service ends. It blocks the real channel test, the beta and OPS-32. **It cannot start yet:** on 2026-12-24 the owner asked for a per-queue manual refund option (no refund, automatic or manual) that the current design does not have; `@po` and `@architect` must design it first.
- **The beta depends on real sessions.** `v1.0.0-beta` needs 26 of 32 features; the last count, from November and partly outdated, had 20 confirmed and 3 provisional. Windows, Twitch and OBS sessions cover most of the gap.
- **The Windows session can start now.** The Twitch session should wait for P7, so that one sitting covers everything.
- TypeScript, real time and the new game calendar come after the beta.

How to read the tables:

- **Size** (scale of the old inventory; my estimate for what remains): P up to half a day, M 1 to 3 days, G several days, GG very large, `-` parent card.
- **Risk:** chance and cost of breaking something, with points and data weighing most.
- **Step:** position in the order of section 3.
- Each open card number appears **once in this document**, in section 5 or 6. Everywhere else the text uses the code (FT-76, for example).

## Delivery waves and master table

Added by `@sm`. Waves replace the step numbers as the delivery order; wave 3 runs beside wave 2, and the Windows session of wave 4 can start now. Priority is the one proposed for Linear. Card-by-card actions are in [linear-board-actions](linear-board-actions.md).

| Order | Wave | What it delivers to whoever uses the product | Priority | Waits for | Needs you |
|---|---|---|---|---|---|
| 0 | Clean the board | A list that shows only what is really left | High | Nothing | No |
| 1 | Finish what is open | A Stop button in the installer | High | UX review | No |
| 1 | Finish what is open | A menu that only shows what works before Twitch is connected | High | UX review | No |
| 1 | Finish what is open | The streamer sees why a call message was refused | Medium | UX review | No |
| 1 | Finish what is open | The panel never loads forever: review of the new "took too long" text | Medium | UX review | No |
| 1 | Finish what is open | Internal tidying of the call message and of the team rules | Medium to low | Nothing | No |
| 2 | Points refund | Each queue chooses: no refund (default), automatic or **manual** | Urgent | New design | Maybe, to approve the design |
| 2 | Points refund | Points go back when the service ends, with a "check group" state in the panel | Urgent | The line above | No |
| 3 | Quality and security | A guard against leaking secrets or personal data in the public repository | High | Nothing | No |
| 3 | Quality and security | Proof that each panel button works in a real browser, automatically | High to medium | Nothing | No |
| 3 | Quality and security | A clean installation checked automatically; documentation reviewed | Medium | Installer Stop button | No |
| 4 | Real sessions and beta | Installer proven on Windows | High | Nothing: can start now | Yes |
| 4 | Real sessions and beta | Twitch and OBS proven for real: redemptions, refunds, widget, reload | High | Wave 2 | Yes, one session, not on the work computer |
| 4 | Real sessions and beta | **Beta `v1.0.0-beta` for the streamer friend** (26 of 32 features) | High | The two lines above | Yes, release approval |
| 5 | Clear errors | Error messages that say what to do; installation checked on macOS and Windows; `status` chat command | High to medium | Wave 2 | No |
| 6 | TypeScript base | Fewer defects in future changes (nothing visible) | Medium | A window with no other code branch | No |
| 7 | Real time and polish | The panel updates by itself and changes pages without reloading; finished pages | Medium | Wave 6 | No |
| 8 | Contract, types and documentation | An interrupted action resumes without duplicating; bilingual screenshots | Medium to low | Waves 5 to 7 | No |
| 9 | Game calendar and more games | Queues that restart with each game cycle; use beyond Genshin Impact | Low | Beta, wave 2 | Yes: confirm cycles, priority and name |
| 10 | Updates and release candidate | Updated Node and Prisma; installer proven on a Mac | Low | Stable beta | Yes: a Mac and the rc approval |


## 2. Glossary

| Code | Meaning |
|---|---|
| OPS | Product and operation stories (`docs/stories/OPS-*`). The repository never spells it out |
| FND | Foundation: base of the product (`docs/stories/FND-1/story.md:11`) |
| DOC | Documentation stories |
| ST | Story, as a row of the old inventory. ST-24 is OPS-31, for example |
| FT | Slice of a story (`docs/process/kanban-board-design.md:183`) |
| TS | Test item (same source). **Careful:** TS-0 to TS-5 are the TypeScript slices of OPS-24 |
| GV | Governance rule (same source) |
| OW, OWN | OW: action only the owner can take. OWN: item of the owner's validation checklist (`docs/stories/OPS-15/windows-validation-kit.md:42`) |
| AGT, MAC | AGT: item of the agents' checklist. MAC-01: macOS not validated |
| D | Two uses: owner decision (D-12; `docs/human_decisions/done/recorded-project-decisions.md`) and defect of the live test (D-1 to D-8). D-31-N is a design decision of OPS-31 |
| HD, DP, OD, O, A | HD: human decision document. DP: decision point of the panel cutover. OD: decision open in a story. O: owner answer in OPS-31. A: owner action |
| LA, LB, LC | Classes of open criteria: possible here, blocked, not required for beta (`docs/process/open-acceptance-criteria-2026-11-10.md:85,121,136`). LB is also a case of the live battery |
| P0 to P8 | Work packages of OPS-31 (`docs/stories/OPS-31/story.md:157`). On the board, P0 to P3 were also priorities |
| QRA, REC, SET, CMD, ACC, WID, INV | Rows of the route and action inventories: queue actions, recovery, settings, commands, account, widgets, surfaces |
| CH, S, H, N | Findings: chat review, structural review, backend hardening, UX addendum |
| G, G1, G2 | Quality gates by `@qa`. In the rules study, G is also a gap |
| AC | Acceptance criterion |
| RAI | Linear team (Raijin Lab) and card number |

## 3. Technical order

| Step | Goal | Work | Size | Risk | Why here |
|---|---|---|---|---|---|
| 0 | Clean the board | Section 5: close, merge and cancel | P | Low | 27 cards leave the board at no code cost, and the rest becomes readable |
| 1 | Finish what is open | Front A | M | Low | Frees the worktrees and the panel shell before larger work |
| 2 | Refunds, with quality in parallel | Design of the manual refund option, then P7 (FT-76 + FT-77) alone on the queue files. In parallel: FT-45 → FT-46, FT-51 → FT-52, FT-47, FT-49, FT-06, DOC-3 | G | High | P7 is the last large missing feature of OPS-31 and blocks the real test, the beta and OPS-32 |
| 3 | Real sessions and beta | Windows, then Twitch with OBS, then gate G2 and `v1.0.0-beta` | M | High | One Twitch session after P7 avoids calling the owner twice. Windows does not wait for P7 |
| 4 | Error codes | FT-11. In free slots: FT-48, FT-50, `status` command | M | Medium | The routes are free after P7 and must be settled before being typed |
| 5 | TypeScript base | FT-30 alone, then FT-31 and FT-32 | G | High | The formatting commit conflicts with any open branch, so it needs an empty window |
| 6 | Real time and panel polish | FT-27 → FT-28/29 → FT-01 | GG | Medium | Polishing before the shared shell would mean redoing it |
| 7 | Finish contract and types | FT-14/15 → FT-13/16 → FT-17; FT-33 → FT-34 → FT-35; TS-16; OPS-34; DOC-2 | GG | High | The queue repository is typed only after its behaviour stops changing |
| 8 | Cycles and more games | Multi-game plan → FT-79 → 80 → 82 → 81 → 83 → 84 → 85 | GG | High | Depends on the refund engine and is not part of the beta target |
| 9 | Node and Prisma | Two separate pull requests | G | High | Never together with P7 or the formatting commit: a failure would have two suspects |
| 10 | Release candidate | OW-07 and OPS-12 | M | Medium | Needs a Mac and the owner's express approval |

Steps show technical order, not a strict queue: work without a shared file or dependency can run beside another step, up to three workers at a time.

## 4. Dependencies that really block

| First | Then | Reason |
|---|---|---|
| Design of the per-queue manual refund (owner, 2026-12-24) | P7 | A fulfilled redemption can no longer be refunded, so the mode must exist before the money code |
| P7 (FT-76 + FT-77) | FT-78, FT-84, FT-11, FT-34 | Refund engine for the first two; same routes and repository for the others |
| FT-11 | FT-14/15, FT-13/16, FT-33 | The error codes are the base of the contract |
| FT-14/15 | FT-16 | The panel can only resume an operation the server knows how to resume |
| All codes | FT-17 | The old field leaves only when nothing reads it |
| FT-30 and FT-32 | FT-27 | Decision OD-24-3: real time waits for TS-0 and TS-2 |
| FT-27 | FT-28/29 | The shared state consumes the event stream |
| Panel menu fix | FT-28 | Both change `panel-shell.jsx` |
| FT-28 | Navigation part of FT-01, TS-16, DOC-2 | They depend on the final shell |
| FT-45 | FT-46, FT-47 | They reuse its core and design |
| OPS-24 | OPS-34, Prisma upgrade | Strict types first |
| Multi-game plan | FT-79 | Defines which games enter the catalog |

**Files with a single writer at a time:** `queue-repository.mjs`, `queue-routes.mjs`, `server.mjs`, `panel-shell.jsx`, `panel-provider.jsx`, language catalogs, workflows and `.opengrep/rules.yml`. The CI cards of step 2 all touch workflows, so they run one after the other.

**No longer a blocker:** FT-17 waited for the old panel to be removed, and OPS-24 waited for OPS-22. Both have happened.

## 5. Cards to close, merge, cancel or regroup

| Card | Code | Subject | Proposal | Evidence |
|---|---|---|---|---|
| RAI-159 | OPS-17 | Contrast of the highlighted column on Commands | Delivered in PR #225: close on merge | PR #225 open: measured 15.28:1, required 4.5:1 |
| RAI-22 | FT-21 | Normalize the queue clear confirmation | Delivered: close | PR #101 (`214db00`); `apps/api/src/commands/parser.mjs:18` |
| RAI-23 | FT-22 | Position in the call message | Delivered: close | PR #101 (`e01fce3`); `apps/api/src/http/queue-routes.mjs:801` |
| RAI-24 | OPS-22 | Financial recovery and safe queue deletion | Delivered: close | All slices in PR #101; gate 9.2. The owner allowed Done without the live check (`docs/stories/OPS-22/story.md:33,194,206`); that check stays in TS-25 and TS-27 |
| RAI-40 | FT-25 | Limited retry and audited manual resolution | Delivered: close | PR #101 (`81c6e36`); `apps/api/src/outbox/financial-worker.mjs:40` |
| RAI-41 | FT-23 | Navigation and messages when creating or deleting a queue | Delivered: close | PR #101 (`a364357`) |
| RAI-31 | OPS | Diagnose reconciliation, actionable Twitch operations | Delivered: close | Absorbed by OPS-22 (`docs/stories/OPS-22/story.md:34`; `docs/process/backlog-inventory.md:78`) |
| RAI-71 | FT-62 | Readable widget status line | Delivered: close | `apps/frontend/styles/overlay.css:39-48`; contrast passed in native OBS in gate G1 |
| RAI-72 | FT-64 | Production build in native OBS | Delivered: close after `@po` confirms | `docs/stories/OPS-15/qa-gate-g1-2026-11-13.md:63`: passed, no development badge. TLS trust was not proven and stays in OPS-25 |
| RAI-74 | TS-23 | Widget survives an API restart | Delivered: close | `docs/stories/OPS-15/qa-gate-g1-2026-11-13.md` section 2.2: passed. The Compose restart seen from OBS was not run; move it to OPS-25 |
| RAI-78 | FT-71 | Chat notices | Delivered: close | PR #135 (`b963034`) |
| RAI-79 | FT-72 | No-show, skip and reorder with a chat message | Delivered: close | PR #137, #156, #157. The "ask the streamer" part of AC 20 belongs to P7 |
| RAI-80 | FT-73 | "Next" in the OBS widget | Delivered: close | PR #139 (`58e9b38`). Native OBS proof is missing; move it to FT-78 |
| RAI-81 | FT-74 | Refund settings per queue | Delivered: close | PR #140, #141 |
| RAI-82 | FT-75 | Viewer group lookup and optional scopes | Delivered: close | PR #142; `apps/api/src/twitch/group-lookup.mjs:22`. AC 12 (use at the financial moment) is in P7 |
| RAI-148 | FT-90 (P6b) | Live session and re-entry window | Delivered: close | PR #158 (`87b10c7`). Live run C stays in FT-78 |
| RAI-143 | FT-07 | Community catalog installed after the build | Delivered: close after `@po` confirms | `tests/integration/compose-runtime.test.js:520-603`; ticked at `docs/stories/OPS-15/story.md:184`; `2f854c7` |
| RAI-127 | D / A | Index of owner decisions | Delivered: close | All its decisions are recorded: `docs/human_decisions/done/recorded-project-decisions.md:16-20` |
| RAI-48 | TS-17 | CI job for the browser scripts | Duplicate: merge | Same work as OPS-30 (`docs/stories/OPS-30/story.md:9`) |
| RAI-140 | ST | Regressions: call, account overlay, permissions | Duplicate: merge | Absorbed by OPS-25 (`docs/process/backlog-inventory.md:89`) |
| RAI-106 | OPS-20 | Choose who may get points back | Superseded: cancel | Replaced by OPS-31, decision D-31-9 (`docs/stories/OPS-31/architect-design.md:212-232`). PR #225 updates the story |
| RAI-107 | FT-18 | OPS-20 slice 1 | Superseded: cancel | Same evidence as OPS-20 |
| RAI-108 | FT-19 | OPS-20 slice 2 | Superseded: cancel | Same evidence as OPS-20 |
| RAI-109 | FT-20 | OPS-20 slice 3 | Superseded: cancel | Same evidence as OPS-20 |
| RAI-10 | - | Phase: OPS-20 | Superseded: cancel | Has no work left once OPS-20 is cancelled |
| RAI-6 | - | Phase: OPS-22 | Delivered: close | Close after its cards are closed or moved (TS-25 and TS-27 go to the Twitch session) |
| RAI-1 | - | Linear welcome card | Obsolete: cancel | Tool onboarding, no project content |
| RAI-3 | - | Phase: Stabilization | Phase container: not work | Keep or regroup under the front: small deliveries |
| RAI-4 | - | Phase: Documentation | Phase container: not work | Keep or regroup under the front: documentation |
| RAI-5 | - | Phase: OPS-15 Next migration | Phase container: not work | Keep or regroup under the front: panel and beta |
| RAI-7 | - | Phase: Governance | Phase container: not work | Keep or regroup under the front: small deliveries |
| RAI-8 | - | Phase: Chat and messages | Phase container: not work | Keep or regroup under the front: refunds and product |
| RAI-9 | - | Phase: OPS-21 API contract | Phase container: not work | Keep or regroup under the front: API contract |
| RAI-11 | - | Phase: Installer | Phase container: not work | Keep or regroup under the front: small deliveries and real sessions |
| RAI-12 | - | Phase: OPS-23 Real time | Phase container: not work | Keep or regroup under the front: real time |
| RAI-13 | - | Phase: Quality and tests | Phase container: not work | Keep or regroup under the front: quality and CI |
| RAI-14 | - | Phase: OPS-24 TypeScript and Biome | Phase container: not work | Keep or regroup under the front: TypeScript |

`@sm` checked the children in Linear on 2026-12-24. The ten phase containers stay. RAI-6 closes after FT-76, FT-77 and TS-25 move to other phases; cards without a phase receive one (see linear-board-actions).

## 6. Remaining work by front

### A. Small deliveries under way

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-163 | CH | Behaviour test for the call catalog, logger that cannot fail the flow | P | Low | Nothing | 1 | Todo |
| RAI-152 | CH-5, CH-6 | Show in the panel why a call message was refused | M | Medium | UX plan ≥ 9.0 | 1 | Retry limit merged in PR #222; the panel part remains |
| RAI-160 | OPS | Stop option in the installer (Linux, macOS, Windows) | M | Medium | UX plan ≥ 9.0 | 1 | UX plan in progress |
| RAI-162 | OPS | Panel menu before Twitch is connected | M | Medium | UX plan ≥ 9.0 | 1 | Must land before FT-28, which rewrites the same shell |
| RAI-151 | GV | Pending governance rules (GV-02, 03, 05, 06, 11) | P | Low | Nothing | 1 | Fold into the governance rewrite already in progress |

### B. Channel point refunds (OPS-31)

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-77 | OPS-31 | Parent story | - | High | FT-76, 77, 78 | 3 | Closes after the live runs |
| RAI-83 | FT-76 (P7) | Refund when the service ends | G | High | Manual refund design; P5 to P6b merged | 2 | One package with FT-77. Off today: `apps/api/src/domain/settlement-setting.mjs:17`, `settlement-policy.mjs:25` |
| RAI-84 | FT-77 (P7) | "Check group" state in the panel | M | High | Same package as FT-76 | 2 | Needs the UX plan v2 score recorded |
| RAI-85 | FT-78 (P8) | Real channel runs A, B and C | M | High | FT-76, FT-77, owner | 3 | Twitch session |

### C. Panel, Windows and real Twitch: the road to beta

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-35 | OPS-15 | Parent story of the Next.js panel | - | Medium | FT-01, FT-06, real sessions | 6 | Closes last in this front |
| RAI-37 | FT-06 | Missing browser proof per route and action | M | Low | Nothing | 2 | Matrices delivered in PR #201; gaps REC-01, SET-01..04, CMD-02, ACC-01/02, WID-03/06 |
| RAI-42 | FT-44 | UX review of the read timeout text | P | Low | UX plan ≥ 9.0 | 1 | Code in `main` (`71dc6ed`); kept open for that review |
| RAI-36 | FT-01 | Page polish | G | Medium | FT-28 for navigation; UX plan | 6 | One PR per page |
| RAI-97 | OW-01 (OWN-01..04) | Installer life cycle on Windows | M | High | Owner, Windows computer | 3 | Can start now: `docs/stories/OPS-15/windows-validation-kit.md` |
| RAI-19 | OW-03 | OBS browser source on a real computer | P | Medium | Owner | 3 | Twitch and OBS session |
| RAI-18 | OPS-19 | See Twitch confirm a reward when service starts | P | Medium | Owner, test channel | 3 | Code ready, gate 9.3 (`docs/stories/OPS-19/story.md:5,51`) |
| RAI-76 | TS-27 | Creator rejects a redemption on Twitch | P | Medium | Owner, test channel | 3 | Twitch session |
| RAI-132 | TS-25 | Successful cancellation when deleting a queue | P | Medium | Owner, test channel | 3 | Also completes feature 9 of the beta target |
| RAI-131 | TS-24 | Live probe of the ping command | P | Low | Owner, test channel | 3 | Script merged (PR #199, #211) |
| RAI-125 | OPS-25 | Account widget: TLS trust and Compose restart seen from OBS | P | Medium | Owner for the TLS part | 3 | Receives the leftovers of TS-23 and FT-64 |
| RAI-75 | TS-26 (DP-4) | Mobile checklist | P | Low | Steps to be written; owner | 3 | Scenes and keyboard passed in G1 |
| RAI-96 | FND-9 | Local and Custom Reward queue modes | P | Medium | Windows and Twitch sessions | 3 | Code delivered; only acceptance is left. The owner had asked to re-scope it after OPS-24: `@sm` confirms |

### D. Quality, CI and security

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-45 | OPS-27 | Parent: guard against sensitive data leaks | - | Medium | FT-45, FT-46 | 2 | Closes with its slices |
| RAI-46 | FT-45 | Local hook and activation | P | Medium | Nothing | 2 | Core merged in PR #195 |
| RAI-47 | FT-46 | The same check on pull requests | M | Medium | FT-45 | 2 | The repository is public, so this comes first in the front |
| RAI-49 | OPS-30 | Parent: browser scripts in CI | - | Low | FT-51, FT-52 | 2 | Closes with its slices |
| RAI-50 | FT-51 | Browser job: planted failure, recorded time | P | Low | Nothing | 2 | Job runs already; decide if it becomes a required check |
| RAI-51 | FT-52 | Stability proof and policy | P | Low | FT-51 | 2 | Policy in PR #196. Only a real failure artifact is missing; FT-51 produces it |
| RAI-52 | OPS-29 | Parent: clean install in CI | - | Medium | FT-49, FT-50 | 4 | Closes with its slices |
| RAI-53 | FT-49 | Clean install on Linux | M | Medium | Installer Stop option | 2 | Proven locally in G1, not in CI |
| RAI-54 | FT-50 | First use on macOS and Windows runners | M | Medium | FT-49 | 4 | Does not replace OW-01 or OW-07 |
| RAI-55 | OPS-28 | Parent: static scan rules | - | Low | FT-47, FT-48 | 4 | Closes with its slices |
| RAI-56 | FT-47 | Raw SQL, dynamic code and SSRF rules | M | Low | FT-45 | 2 | Three rules exist today in `.opengrep/rules.yml` |
| RAI-57 | FT-48 | Secrets, unsafe HTML, headers and cookies | M | Low | FT-47 (same file) | 4 | Todo |
| RAI-73 | TS-22 | Prove the unstable queue visibility test is fixed | P | Low | Nothing | 2 | Needs 10 isolated runs and 3 green full runs; G1 has 2 full and 1 targeted |
| RAI-69 | TS-21 | Planted wrong key must fail CI (queue setting) | P | Low | Nothing | 2 | Setting in `main`; the planted proof is not recorded |

### E. API contract (OPS-21)

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-16 | OPS-21 | Parent story | - | High | FT-11 to FT-17 | 7 | Closes with its slices |
| RAI-34 | FT-11 (+12) | Session and idempotency error codes | M | Medium | P7 finished (same route file) | 4 | Before the typed routes, so they are typed once |
| RAI-87 | FT-14 (+15) | Idempotency state machine on the server | G | High | FT-11 | 7 | Migration and real PostgreSQL tests |
| RAI-86 | FT-13 (+16) | Session recovery in the panel | G | Medium | FT-11; slice 6 also needs FT-14/15; UX ≥ 9.0 | 7 | Todo |
| RAI-105 | FT-17 | Remove the old `error` field | P | Medium | All codes delivered | 7 | The old panel is already gone, so only the codes block it |

### F. TypeScript and Biome (OPS-24)

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-116 | OPS-24 | Parent story | - | Medium | TS-0 to TS-5 | 7 | Closes with its slices |
| RAI-117 | FT-30 (TS-0) | Tools and one formatting commit | M | High | No other write branch open | 5 | Touches almost every file |
| RAI-118 | FT-31 (TS-1) | Typed Twitch layer | M | Medium | FT-30 | 5 | Todo |
| RAI-119 | FT-32 (TS-2) | Typed delivery workers | M | Medium | FT-30 | 5 | Unblocks OPS-23 |
| RAI-120 | FT-33 (TS-3) | Typed HTTP routes | G | Medium | FT-11, FT-27 | 7 | Todo |
| RAI-121 | FT-34 (TS-4) | Typed queue repository | G | High | P7, FT-14 | 7 | `queue-repository.mjs` has 3,108 lines |
| RAI-122 | FT-35 (TS-5) | Domain, commands and entry point | M | Medium | FT-31 to FT-34 | 7 | Todo |
| RAI-124 | TS-16 | Typed panel components | M | Low | FT-28, FT-30 | 7 | After the shell stops moving |
| RAI-147 | OPS-34 | Type checking of the tests | M | Low | OPS-24 | 7 | Draft, after beta |

### G. Real time panel (OPS-23)

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-32 | OPS-23 | Parent story | - | Medium | FT-27, FT-28/29 | 6 | Waits only for TS-0 and TS-2 (decision OD-24-3) |
| RAI-38 | FT-27 | Event stream on the server | G | Medium | FT-30, FT-32 | 6 | Nothing exists in the code yet |
| RAI-39 | FT-28 (+29) | Shared panel state and navigation without reload | G | Medium | FT-27, panel menu fix, UX ≥ 9.0 | 6 | Todo |

### H. New product features

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-126 | OPS-26 | Chat `status` command | M | Low | Nothing | 4 | Ping delivered (`e4c8fef`); fits any free slot |
| RAI-88 | OPS-32 | Parent: game cycle calendar | - | Medium | P7, `@po` validation | 8 | Draft |
| RAI-139 | OPS | Plan the bot beyond Genshin Impact | M | Medium | Beta | 8 | Plan first: it shapes the FT-79 catalog |
| RAI-89 | FT-79 | Game and cycle catalog | M | Medium | Multi-game plan; owner confirms rows | 8 | Todo |
| RAI-90 | FT-80 | Game and server choice, presets | M | Medium | FT-79 | 8 | Todo |
| RAI-92 | FT-82 | "Old queues" tab and 7-day retention | M | Medium | FT-80 | 8 | Before the automatic reset, which fills this tab |
| RAI-91 | FT-81 | Automatic reset | G | High | FT-82 | 8 | Todo |
| RAI-93 | FT-83 | Default policy and notice | M | Medium | FT-81 | 8 | Todo |
| RAI-94 | FT-84 | Batch cancellations at the end of retention | G | High | P7, FT-83 | 8 | Moves points: same care as P7 |
| RAI-95 | FT-85 | Real channel tests | P | Medium | FT-84, owner | 8 | Second Twitch session |

### I. Documentation

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-123 | ROADMAP | Parent: documentation and chat | - | Low | DOC-2, DOC-3 | 7 | OPS-14 and OPS-17 are done |
| RAI-111 | DOC-3 | Finish the documentation audit | M | Low | Nothing | 2 | Partly delivered in PR #193, #194, #200, #217 |
| RAI-114 | DOC-2 | Bilingual screenshots | M | Low | FT-28, FT-01, fake Twitch data | 7 | Earlier captures would have to be redone |

### J. Dependencies and release candidate

| Card | Code | Delivery | Size | Risk | Depends on | Step | Situation |
|---|---|---|---|---|---|---|---|
| RAI-138 | chore | Node 26 and Dependabot updates | M | Medium | Research; owner notice | 9 | Keep Node here and move Prisma to the Prisma 8 card. PR #124 is open |
| RAI-149 | chore | Prisma upgrade: decide 7 or 8 once | G | High | OPS-24, `@data-engineer` | 9 | PR #127 and #128 (Prisma 7) wait for this decision |
| RAI-98 | OW-07 (MAC-01) | Installer on a real Mac | M | Medium | A Mac computer | 10 | Blocked; needed before rc |
| RAI-115 | OPS-12 | Installer UX for the rc stage | M | Low | Stable beta, owner approval | 10 | Only when rc starts |

## 7. What only the owner or a real environment unlocks

| What is needed | Unlocks | When |
|---|---|---|
| Windows computer with Docker | OW-01, part of FND-9, beta features 28 to 30 | Now |
| Twitch test channel with a second viewer account, and OBS | OPS-19, OW-03, TS-24, TS-25, TS-26, TS-27, OPS-25, FT-78, part of FND-9 | After P7, in one session |
| Place for that session | Everything above: the owner's work computer must not be connected to personal Twitch or OBS accounts | Decide before P7 ends |
| Confirmation of each game and cycle | FT-79 | Step 8 |
| Mac computer | OW-07 | Before rc |
| Express approval of the release and of rc | `v1.0.0-beta` tag, OPS-12 | Steps 3 and 10 |

The screen reader was not tested; the owner accepted that risk.

## 8. Notes for `@sm`

1. Before closing a delivered card, move the leftover named in its evidence to the card that receives it.
2. Join FT-76 and FT-77 in one package. Before Ready, P7 needs the design of the per-queue manual refund (owner, 2026-12-24, in RAI-77), the trigger migration, the `bad_request` constraint, the `@data-engineer` opinion, the score of the UX plan v2 and the test cases for ACs 34 to 41.
3. OPS-20 leaves one rule to preserve: with the refund switch off, a normal removal keeps the redemption pending on Twitch. P7 must cover it.
4. Outdated documents: `docs/ROADMAP.md:39` still shows OPS-20 as Draft, and PR #225 does not touch it. The November ledger still says feature 31 is not built, but its code is merged.
5. Live tests were not run for this plan. "Delivered" means code in `main` with the evidence cited, not a new validation.
