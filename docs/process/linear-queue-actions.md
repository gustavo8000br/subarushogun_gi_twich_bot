# Queue actions in Linear (for `@devops`)

[Português brasileiro](../pt-BR/process/linear-queue-actions.md)

**Date:** 2026-12-24. **Author:** `@sm`, over the `@architect`'s [autonomous queue](autonomous-queue.md) and [awaiting human](awaiting-human.md). **Source:** reading of the `RAI` team cards on 2026-12-24. Operational document. Paste the **Portuguese** texts from the pt-BR version into the cards; the English here is their translation.

## 1. SM review

The three-lane order stands. Where this document differs from the autonomous queue on order, size or gates, this one prevails.

| Point | Adjustment |
|---|---|
| Work in progress | RAI-46, RAI-51, RAI-37 and RAI-111 are already In Progress: each lane finishes its own before opening another on the same theme. B1 may start before B3 because B3 waits for PR #227. |
| PR #227 | Still open, no conflict. It is the first step. |
| A4 (P7), size L | Three PRs in series: (1) per-queue setting and migration, no behavior change; (2) refund on end; (3) "check group" and manual choice (RAI-84). `@architect` and `@data-engineer` confirm the cut in C2. |
| A6 (RAI-34) | Two PRs: address with `?` and session codes; then the other routes. |
| A2 (RAI-152) | Missing from the queue: Story Ready (`@po`), `@architect` and `@data-engineer` before `@dev` (they are the card's own gates). |
| A3 (RAI-162) and B2 (RAI-164) | `@po` still has to set the criteria as Ready. RAI-164 goes into the RAI-160 story (OPS-5), after B1. |
| C1 | Includes the RAI-164 wording and the Ready criteria for A2, A3 and B2 (documents only). |
| C3 | Does not technically depend on C2: if the P7 design stalls, C3 moves. |

## 2. Application rules

1. Reread the card before writing. An owner change after this reading prevails: do not overwrite, report it.
2. Do not tick, untick or delete boxes, and do not rewrite existing text. Corrections are **appended**.
3. Only these are replaced: the top line (`**Bloqueado:**` or `**Aguardando decisão:**`) and the sentence "Nenhuma decisão pendente" on RAI-151 and RAI-165.
4. Top line: right above the source link (or at the start of the description).
5. The "Awaiting Human" column does not exist yet. Until it does: state Todo and the `**Awaiting Human:**` line on top. Once it exists, move the four cards. `linear-tracking.md` (section 4) should record the change after PR #227.
6. Order of application: (a) section 5 (decisions); (b) section 4 (texts); (c) section 3 (state, priority and order).
7. No comments. Everything goes in the description.

## 3. State, priority and order of the autonomous queue

On each card of this table, add on top (below the blocked or decision line, if any): `**Fila autônoma:** <order>, desde 2026-12-24`. The parent does not change.

| Order | Card | State | Priority |
|---|---|---|---|
| A1 | RAI-163 | Todo | Medium |
| A2 | RAI-152 | Todo | Medium |
| A3 | RAI-162 | Todo | High |
| A4 | RAI-83 | Backlog (blocked) | Urgent |
| A4 | RAI-84 | Backlog (blocked) | Urgent |
| A5 | RAI-126 | Backlog until slice B GO | Medium |
| A6 | RAI-34 | Backlog (blocked: `@qa` plan) | High |
| B1 | RAI-160 | Todo | High |
| B2 | RAI-164 | Backlog → Todo | **none → High** |
| B3 | RAI-46 | In Progress | High |
| B3 | RAI-47 | Backlog (`blocked-by` RAI-46) | High |
| B4 | RAI-50 | Backlog | Medium |
| B4 | RAI-51 | In Progress | Medium |
| B4 | RAI-69 | Backlog | Low |
| B5 | RAI-56 | Backlog | Medium |
| B5 | RAI-57 | Backlog | Medium |
| B6 | RAI-53 | Backlog | Medium |
| B6 | RAI-54 | Backlog | Medium |
| C1 | RAI-42 | Backlog | Medium |
| C2 | RAI-77 | Todo | Urgent |
| C4 | RAI-73 | Backlog | Low |
| C5 | RAI-37 | In Progress | High |
| C6 | RAI-111 | In Progress | unchanged |
| C7 | RAI-116 | Todo | unchanged |
| C7 | RAI-32 | Backlog (blocked) | unchanged |
| C8 | RAI-114 | Backlog | unchanged |
| C8 | RAI-139 | Todo (Awaiting Human) | unchanged |
| C8 | RAI-149 | Backlog | unchanged |
| C8 | RAI-138 | Backlog | unchanged |

Other changes:

- **RAI-164:** state Todo once `@po` sets the criteria; until then, Backlog. Relation `blocked-by` RAI-160.
- **RAI-83 and RAI-84:** keep the `**Bloqueado:**` line; RAI-84 `blocked-by` RAI-83.
- **RAI-34, RAI-105, RAI-114, RAI-118 and RAI-121:** the table says blocked with no line. Add `**Bloqueado:** <reason>; desbloqueia: <who>; desde 2026-12-24` with, in order: test plan / `@qa`; error codes / RAI-34; final screens / RAI-39 and RAI-36; TS-0 / RAI-117; P7 and TS-0 / RAI-83 and RAI-117.
- **RAI-89 to RAI-94:** add `**Bloqueado:** espera a decisão AH-5; desbloqueia: RAI-88; desde 2026-12-24`. No decision block of their own.
- **RAI-88 and RAI-165:** move from Backlog to Todo (section 5). RAI-165 gets Medium priority.

## 4. The 21 texts to fix

For each card, add before `## Decisões do dono` (or at the end, if absent) the heading `## Correção (2026-12-24)` and the paragraph below it. If the card already has that section, do not duplicate it.

**RAI-16**

> D-09 and D-11 no longer apply: the old (vanilla) panel is gone, so slice 7 (RAI-105) no longer waits for it and there is no cutover pending. D-10 follows the recommended default (up to 15 s). The boxes below stay as history; there is nothing to tick.

**RAI-34**

> About 97 of the 136 error responses still have no `code`, and `local-session.mjs` compares the whole address and fails with `?x=1`. Next step: `@qa` test plan, then `@dev` in two PRs: (1) address with `?` and session codes; (2) codes for the other routes.

**RAI-42**

> The code is on `main`: reads with a 10 s `READ_TIMEOUT` in `lib/api/client.mjs`, localized message and tests. The text above about `fetch` without a timeout describes the old state. Only the `@ux-design-expert` score (9.0 or more) for the new text is missing.

**RAI-49**

> The code is already on `main` (`browser-only.yml`), but story OPS-30 is still Draft, with no `@po` GO. Next step: `@po` validates the story; then the RAI-50 and RAI-51 proofs.

**RAI-50**

> The job exists and runs 26 scripts: in the 40 runs checked, 38 green, 2 cancelled and no failure. Missing: a planted failure, on a throwaway branch, that turns the job red and shows artifacts without secrets, plus the record of run count and duration.

**RAI-69**

> `queue: max` is already in `main-cd.yml` and `release.yml`, and `actionlint` passes. Only missing: proof, on a throwaway branch, that a planted wrong key turns CI red.

**RAI-73**

> Line 1022 moved to around 1103 of `compose-runtime.test.js`. On 2026-12-24 the same file failed on other lines (`8849709`) and fix `8403c2d` came later. Missing: evidence of 10 isolated runs and 3 full green `npm test` runs.

**RAI-83**

> The owner request of 2026-12-24 is part of this design: the refund is configured per queue as **no refund**, **automatic** or **manual**. Refund on end does not exist yet (`REFUND_ON_END_DELIVERED = false` in `settlement-setting.mjs`). `@architect` opinion: existing queues keep the current behavior, new queues start without refund and, when in doubt, the redemption stays pending. Delivered in PRs: (1) per-queue setting and migration, no behavior change; (2) refund on end.

**RAI-84**

> The group states and lookup already exist; the choice screen is missing. It goes with RAI-83, as the third PR, including the manual per-queue refund choice.

**RAI-88**

> Question OD-32-1 below mentions `0.4.0-beta`, which is already out without this calendar. AH-5 replaces it; the old boxes stay as history.

**RAI-105**

> The old panel is gone, so the "owner acceptance" and the dependency on its removal have expired. The gate is now technical only: it waits for the error codes (RAI-34).

**RAI-114**

> The current request is to capture against a fake Twitch with fictitious data (see the owner requirement in this card). The plan for the fake Twitch can start now; the screenshots wait for the final screens, not for the old panel.

**RAI-116**

> OD-24-1, OD-24-2 and OD-24-3 were decided on 2026-10-27; no decision is pending. There is still no `.ts` file in `apps`; the `@architect` and `@data-engineer` opinions and the `@qa` test plan are missing. The pinned Node today is 24.24.0, not 24.20.0.

**RAI-118**

> Folder `apps/api/src/twitch` has 16 entries today, not 11. Measure strict errors on the current content before estimating.

**RAI-121**

> `queue-repository.mjs` has 3,108 lines today, not 2,460. Do it after P7, which edits the same file.

**RAI-123**

> OPS-14 and OPS-17 are delivered; only RAI-111 (DOC-3) and RAI-114 (DOC-2) remain. The order and branches cited above are history.

**RAI-126**

> Slice A (`ping`) is on `main` through PR #101; the wait for a merge is over. Missing: slice B, `!fila status`, not yet in `commands/catalog.mjs`. Before `@dev`: `@po` GO for slice B (the current GO covers only A), `@architect` opinion and `@ux-design-expert` wording.

**RAI-138**

> The pinned Node today is 24.24.0, not 24.20.0. Open PRs: #124 (Node 26), #127 and #128 (Prisma 7); they fail CI with no code adaptation yet, which is not the real test asked for on 2026-11-18. The decision still stands.

**RAI-151**

> PR #227 (project rules) covers GV-02, GV-03 and GV-05. After it merges, check GV-11. GV-06 changes permissions and waits for the owner (AH-2, below).

**RAI-152**

> Already delivered by PR #222: 8-attempt limit, 429 wait and localized suffix. Only missing: showing the failed call in the panel (`/api/state` does not expose that state). Gates before `@dev`: Story Ready (`@po`), `@architect` and `@data-engineer` opinion (query cost; in principle no migration) and UX plan (9.0 or more).

**RAI-165**

> `.claude/settings.json` only denies `Read(...)`; protecting the terminal changes agent permissions, so it waits for the owner (AH-1, below).

## 5. Owner decisions (cards waiting for the owner)

Four cards, five questions, four options each; option A is recommended. The checkboxes are in the pt-BR version only; below is the read-only English mirror.

### 5.1 RAI-165

State: Backlog → Todo. Priority: none → Medium. Top line (how to stop secrets being read from the terminal (AH-1)):

````markdown
**Awaiting Human:** como impedir a leitura de segredos pelo terminal (AH-1); desde 2026-12-24
````

Replace the sentence "Nenhuma decisão pendente." with this block (heading `## Decisões do dono` already exists; do not repeat it).

````markdown
## Owner decisions (read-only mirror, no checkboxes)

### AH-1 — How do we stop an agent from reading secrets in the terminal?

**Why it matters:** Today agents are forbidden to open `.env` with the reading tool, but nothing stops them in the terminal. Agents do not change these permissions without you.

**Example:** an agent investigates why the bot does not connect, runs `cat .env` and the Twitch key shows up in the conversation.

- **A — Block the most common commands, with a test (recommended)**: reason: it solves the typical accident with little change; consequence: a disguised command still gets through, and a legitimate one may be blocked. `.env.example` stays allowed.
- **B — Isolate the agents' terminal**: reason: it is the strongest protection, because the system denies the file to any command; consequence: it needs research and testing, and may get in the way of Docker and local tests.
- **C — Keep secrets outside the project folder**: reason: the file is no longer where agents work; consequence: it changes how the environment starts and the documentation; anyone who knows the new path can still read it.
- **D — Keep only the written rule**: reason: it costs nothing and the rule already exists; consequence: the risk stays the same and the card is closed as accepted.

Who acts next: `@dev` implements, `@qa` reviews.
````

### 5.2 RAI-151

State: Todo (unchanged). Priority: unchanged. Top line (turn the AIOX file protection back on, GV-06 (AH-2)):

````markdown
**Awaiting Human:** religar a proteção dos arquivos do AIOX, GV-06 (AH-2); desde 2026-12-24
````

Replace the sentence "Nenhuma decisão pendente." with this block (heading `## Decisões do dono` already exists; do not repeat it).

````markdown
## Owner decisions (read-only mirror, no checkboxes)

### AH-2 — Do we turn the AIOX framework file protection back on (GV-06)?

**Why it matters:** On 2026-10-22 you decided to turn it on, but that was never applied and it changes agent permissions. You have since simplified several guards, so it is worth confirming. The rest of the card proceeds without you.

**Example:** an agent tries to fix a bot error and changes an internal AIOX file by mistake. At the next framework update the change disappears or causes a conflict.

- **A — Turn it on, with an exception for the files the project customizes (recommended)**: reason: it is what you had already decided, and it avoids the most common mistake; consequence: updating the framework will need a temporary release. The lock covers the editing tools, not the terminal.
- **B — Leave it off and record that**: reason: it matches the recent simplification of the rules; consequence: GV-06 is closed, and only PR review catches a wrong change.
- **C — Warn in CI instead of blocking**: reason: it catches any change, including from the terminal, without blocking agents; consequence: a new test must be created, and the warning only shows up in the PR.
- **D — Decide at the next AIOX update**: reason: that is when the protection matters most; consequence: everything stays as is, and the card remains open just for this item.

Who acts next: `@devops` applies, `@qa` reviews.
````

### 5.3 RAI-139

State: Todo. Priority: unchanged. Top line (when to broaden beyond Genshin (AH-3) and the product name (AH-4)): The new line replaces the current `**Aguardando decisão:**` one.

````markdown
**Awaiting Human:** quando ampliar além do Genshin (AH-3) e o nome do produto (AH-4); desde 2026-12-24
````

Add this block inside `## Decisões do dono`, after the old boxes, without repeating the heading. Before it, write: "As caixas antigas acima ficam como histórico. Marque nas novas."

````markdown
## Owner decisions (read-only mirror, no checkboxes)

### AH-3 (replaces OD-BROAD-2) — When should the bot stop being only for Genshin?

**Why it matters:** You already confirmed you want to broaden it. What is missing is when it goes ahead of other things.

**Example:** someone runs a code review stream and wants a queue. Today the panel offers "Request UID", which makes no sense there.

- **A — After `v1.0.0-beta`, with the research now (recommended)**: reason: the beta is not delayed, and the plan is ready when the time comes; consequence: until then the panel keeps its Genshin words.
- **B — Change only the texts before the beta**: reason: the product already looks more general, without touching the data; consequence: it requires reviewing texts and manual in three languages, and part may change again later.
- **C — Do everything right after the points refund (P7)**: reason: the beta already ships for any kind of stream; consequence: the beta is delayed, because it changes screens, commands and data.
- **D — Leave it without a date**: reason: it keeps full focus on Genshin; consequence: not even the research is done, and the card stays in the Backlog.

Who acts next: `@analyst` researches and `@po` orders.

### AH-4 (replaces OD-BROAD-3) — Does the product change its name when it serves other games?

**Why it matters:** Changing the name affects the repository, images, installer and documentation. It is cheaper before many people use it.

**Example:** a person who plays Wuthering Waves finds the bot, sees a name tied to Genshin and thinks it is not for them.

- **A — Keep the name and change only the description (recommended)**: reason: it clears up the doubt for newcomers without breaking anything; consequence: the name still recalls Genshin.
- **B — Choose a new name before the first RC**: reason: it is the last moment when the change is still cheap; consequence: you choose the name, and agents plan the change carefully so nobody who installed it loses data.
- **C — Change the name now**: reason: it avoids producing a manual and images with the old name; consequence: it stops the other deliveries for a while and needs a name already chosen.
- **D — Decide after the research**: reason: you choose after seeing how similar bots present themselves; consequence: the question comes back with suggestions; nothing changes until then.

Who acts next: `@pm` and `@ux-design-expert` prepare the texts.
````

### 5.4 RAI-88

State: Backlog → Todo. Priority: unchanged. Top line (when to build the cycle calendar (AH-5)):

````markdown
**Awaiting Human:** quando fazer o calendário de ciclos (AH-5); desde 2026-12-24
````

Add this block inside `## Decisões do dono`, after the old boxes, without repeating the heading. Before it, write: "As caixas antigas acima ficam como histórico. Marque nas novas."

````markdown
## Owner decisions (read-only mirror, no checkboxes)

### AH-5 (replaces OD-32-1) — When do we build the calendar that resets the queue with the game?

**Why it matters:** The old question was whether this would be in `0.4.0-beta`, which is already out without it. The answer releases or holds cards RAI-89 to RAI-94.

**Example:** the Spiral Abyss resets on the 16th. The old queue would move to "Old queues" on its own and a new one would start empty, even with you offline.

- **A — After `v1.0.0-beta` (recommended)**: reason: the beta needs the real sessions and the points refund more than a new feature; consequence: until then, switching queues stays manual.
- **B — Right after the points refund (P7), before the beta**: reason: agents can get ahead while the real sessions do not happen; consequence: the beta grows and gains more real-channel tests. You still check the times inside the game.
- **C — Build a smaller version first, without automatic reset**: reason: it delivers per-game queue suggestions without depending on times; consequence: you still reset the queue by hand; the automatic part comes later.
- **D — Leave it without a date**: reason: it frees the whole team for what already exists; consequence: the seven OPS-32 cards under the parent stay parked in the Backlog.

Who acts next: `@po` validates the story and `@devops` adjusts the board.
````

## 6. Limits

- Nothing was written to Linear. Code and CI figures come from the `@architect` audit; I checked only part of them (the `twitch/` folder, `queue-repository.mjs`, `queue: max`, OD-24, the OPS-30 status and the open PRs).
- The CLI may not allow manual ordering or creating the "Awaiting Human" column: the order lives in the top line and the column is created by the owner.
