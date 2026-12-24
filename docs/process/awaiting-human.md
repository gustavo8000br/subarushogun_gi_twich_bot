# Awaiting human

[Português brasileiro](../pt-BR/process/awaiting-human.md)

**Date:** 2026-12-24. **Author:** `@architect`. **Source:** board audit in [autonomous-queue](autonomous-queue.md).

## 1. Summary

- **Five questions, in four cards.** Option A is always the recommended one.
- **No answer blocks the agents' queue.** While there is no tick, nothing changes on these points.
- **Tick on the Linear card, not here.** `@devops` pastes the Portuguese block of each card (the one with checkboxes) and moves it to "Awaiting Human".
- What depends only on Twitch, OBS, Windows or a Mac is in section 3. There is nothing to decide there.

| Card | Question | Recommendation |
|---|---|---|
| RAI-165 | How do we stop an agent from reading secrets in the terminal? | Block the most common commands, with a test |
| RAI-151 | Do we turn the AIOX framework file protection back on (GV-06)? | Turn it on, with an exception for the files the project customizes |
| RAI-139 | When should the bot stop being only for Genshin? | After `v1.0.0-beta`, with the research now |
| RAI-139 | Does the product change its name when it serves other games? | Keep the name and change only the description |
| RAI-88 | When do we build the calendar that resets the queue with the game? | After `v1.0.0-beta` |

## 2. Decisions, ready to paste into the cards

### 2.1 RAI-165: secrets read from the terminal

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

### 2.2 RAI-151: governance rules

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

### 2.3 RAI-139: beyond Genshin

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

### 2.4 RAI-88: cycle calendar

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

Cards RAI-89 to RAI-94 wait for the RAI-88 answer. They need no question of their own. On RAI-165 and RAI-151, the block replaces the sentence "Nenhuma decisão pendente" (no pending decision); on RAI-88 and RAI-139, the new block is added and the old boxes stay as they are. Where to paste and which line goes on top: [queue actions](linear-queue-actions.md).

## 3. Not a decision: a real environment is missing

| Where | Cards | What is missing |
|---|---|---|
| Windows | RAI-97, RAI-96 (part) | Run the installer with real Docker. **Can be done now.** |
| Twitch | RAI-18, RAI-131, RAI-132, RAI-96 (part) | Test with a real channel and redemptions. Better joined with the row below, in one session. |
| Twitch, after P7 | RAI-76, RAI-85 | Test refunds and rejected redemptions. |
| OBS | RAI-19, RAI-125, RAI-75 | Check certificate, transparency, reload and colors; RAI-75 includes the phone. |
| Mac | RAI-98 | Validate before RC. Already decided on 2026-11-05; the computer is missing. |
| Inside the game | RAI-89 | Check the reset times on the in-game countdown, only if the calendar is approved. |
| Twitch, after the calendar | RAI-95 | Test the calendar on a real channel. |

## 4. What needs no new answer

- **RAI-138 (Node 26 and Prisma 7):** your decision of 2026-11-18 stands, with no priority and a real test before ignoring the versions.
- **RAI-147 (types in tests):** stays for after the beta, as you decided.
- **RAI-115 (RC installer):** waits for the RC stage.
- **RAI-16 (API contract):** two old questions lost their meaning when the old panel left; the third follows the recommended default.
- **RAI-164 (older installer) and RAI-162 (menu):** agents decide the details; the opinions are in the [autonomous queue](autonomous-queue.md).
- **RAI-83 and RAI-84 (per-queue refund):** you already said what you want; only the design is missing.
