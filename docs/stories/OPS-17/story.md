# OPS-17 — Multilingual viewer chat commands

[Português brasileiro](../../pt-BR/stories/OPS-17/story.md)

**Status:** Ready — validated by `@po` on 2026-12-24; implementation waits for the items in "`@po` validation".

> **Checked on 2026-12-23:** card RAI-113 is in Backlog.

**Type:** Twitch chat command behavior; persistence/schema changes require `$aiox-data-engineer` coordination.
**Related:** [GitHub issue #73](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/issues/73).

## Story

As a streamer whose panel language differs from my viewers' languages,
I want viewers to be able to understand and use queue commands in their language,
so that the panel locale does not prevent participation in Twitch chat.

## Context

The panel currently localizes the suggested presence command using the streamer's selected product locale (for example, `!<queue> presente`). Twitch viewers may use another language. The current queue key/alias system and chat handler are authoritative; this story does not assume automatic language detection or an implementation strategy.

## Decided policy (owner, 2026-10-30, D-01, option B)

Command words per supported language are **fixed words, a closed list kept by the project, with no streamer configuration**. The language of a viewer is never inferred automatically. How a command word is matched across supported languages (for example any supported language versus the language of the panel) is NOT part of the owner decision and is left to the story planning. Source: [recorded project decisions](../../human_decisions/done/recorded-project-decisions.md) (issue #73). Effect: the card ST-11 moves from "Aguardando decisão" to "Rascunho".

This fixes only the policy. It does **not** approve any specific word, alias, schema, API contract or migration: the closed list itself, its collision rules and the backward-compatibility policy are still refinement items below, to be written by `@sm`/`@po` with `@architect` and `@ux-design-expert` and validated before implementation. Because there is no streamer configuration, criterion 7 (persistence) is expected not to be needed for the words; `@data-engineer` confirms it.

## Current behaviour (checked in the code on 2026-12-24, `origin/main` `dac846a`)

- Only the words of the panel language are accepted; another language's root (`!queue` with a pt-BR panel) is invalid syntax and the bot does not answer (`apps/api/src/commands/parser.mjs`, `chat-handler.mjs`).
- Matching is case-insensitive; actions and subcommands also ignore accents (`posição` = `posicao`). `!<queue>` with no subcommand means list.
- Standalone `!filas` and `!conta` are already rejected and stay so.
- The words live in two places: constants in `parser.mjs` and the `chat.command.*` keys of the `apps/shared/localization/catalogs/chat/` catalogs.
- **Defect (`es`):** the panel shows `!cola cuenta reiniciar` (`panel.command.syntax.global_conta_reset`), but the parser only resets with `restablecer`; `reiniciar` saves "reiniciar" as the account name.
- **Defect (community catalog):** an extra language in `.local/community-catalogs/` replaces the root and global actions but not the queue subcommands: the handler passes `labels['lista']` and the parser reads `labels['queue.lista']`, so the pt-BR ones apply while help shows the translated ones. No visible effect in the three project languages.

## Closed list (approved by `@po`, 2026-12-24)

It holds **only words that already exist today**; no new synonym.

| Action | pt-BR | en | es |
| --- | --- | --- | --- |
| root | `fila` | `queue` | `cola` |
| global: commands | `comandos` | `commands` | `comandos` |
| global: ping | `ping` | `ping` | `ping` |
| global: queues | `filas` | `queues` | `colas` |
| global: account | `conta` | `account` | `cuenta` |
| global: account reset | `reset` | `reset` | `restablecer` |
| queue: list | `lista` | `list` | `lista` |
| queue: commands | `comandos` | `commands` | `comandos` |
| queue: position | `posicao` | `position` | `posicion` |
| queue: leave | `sair` | `leave` | `salir` |
| queue: presence | `presente` | `present` | `presente` |
| queue: add | `add` | `add` | `agregar` |
| queue: remove | `remover` | `remove` | `quitar` |
| queue: call next | `proximo` | `next` | `siguiente` |
| queue: serve | `atender` | `serve` | `atender` |
| queue: complete | `concluir` | `complete` | `completar` |
| queue: move | `mover` | `move` | `mover` |
| queue: open | `abrir` | `open` | `abrir` |
| queue: close | `fechar` | `close` | `cerrar` |
| queue: clear | `limpar` | `clear` | `limpiar` |
| clear confirmation | `confirmar` | `confirm` | `confirmar` |

Matching rule (approved by `@po`; follows from the card objective and criterion 4; D-01 left it to planning): any word in the table works under any panel language, resolved by position (root, action, confirmation), mixed languages included (`!queue filas`, `!<queue> leave`).

### Collisions

- **Across languages:** no word in the table leads to two different actions at the same level (checked against the catalogs).
- **With queue keys:** the key is the first term, so only roots can collide; `fila`, `queue` and `cola` are already reserved (`apps/api/src/domain/queue-keys.mjs`, error `RESERVED_QUEUE_KEY`). Subcommands are the second term and do not collide with keys; no extra reserved key or change to existing queues is proposed.
- **With the account name:** with the union, `!<root> <account> reset` and `... restablecer` reset under any language; the other word can no longer be saved as an account name (today it can).

### Compatibility

Every command accepted today keeps the same effect, except the account name above. The change is additive: input ignored today starts to run, under the same permissions and cooldown. Queue keys and aliases do not change.

## Refinement and acceptance criteria

1. ~~Decide explicitly how command language variants are configured and resolved~~ **Decided (2026-10-30, policy B):** fixed words per supported language in a closed list kept by the project, no streamer configuration, no automatic inference of the viewer's language. Proposed list in "Closed list"; where it lives (catalog or code) stays with `@architect`.
2. Preserve existing queue command syntax and aliases through a documented backward-compatibility policy.
3. Detect and reject/report collisions among queue keys, aliases, and localized command variants without ambiguous command execution.
4. Keep panel locale independent from accepted chat command variants.
5. Call messages, help, acknowledgements, errors and examples sent to chat keep using the words of the panel language (the moderator help already takes 417 of 500 characters, so the variants do not fit). The full table of accepted words is shown on the panel "Commands" page and in the public docs, in English, Spanish and pt-BR.
6. Add named tests for normalization, locale-independent command resolution, authorization, collisions, feedback, and backward compatibility.
7. If persistence/schema changes are required, obtain a data design and disposable-PostgreSQL migration/rollback plan from `$aiox-data-engineer` before implementation. Unit tests or mocks are not database evidence.
8. `$aiox-architect` and `$aiox-ux-design-expert` review the refined scope and acceptance evidence before completion; their results remain separate. No `@qa` gate: CI is the validation (owner, 2026-12-23).

## Scope

- **In:** accept the closed list in the three languages; community subcommand labels; variant table on the Commands page; matching texts, docs and tests.
- **Out:** new synonyms, streamer configuration, language detection, schema/API, the `es` `reiniciar` defect (own card).

## Dependencies, size, value and risks

- **Dependencies (card):** ST-06 (OPS-14, Ready on `origin/docs/ops-14-story-ready`, not in this checkout) and ST-01 (OPS-15, panel cutover merged). ST-06 still blocks the start of implementation (same catalogs and chat handler), not this validation.
- **Executor:** `@dev`. **Quality gate:** `@architect` (design) and GitHub Actions CI; `npm run review:static`.
- **Size:** G (card). **Value:** viewers use commands in their own language without the streamer switching the panel.
- **Risks:** messages ignored before start to run; more `!<key> <word>` messages meant for other bots can get a "queue not found" reply (a bare `!<word>` already does today); help is cut at 500 characters (`help.mjs`), handled by criterion 5.

## `@po` validation (2026-12-24)

**Verdict: GO — 9/10** (8/10 as received: criterion 5 had no testable rule and one risk was missing). Static reading plus a local render of the help texts; no tests run.

- **Closed list and matching:** approved; only existing words, any language, by position.
- **Account name:** accepted. Example: with a pt-BR panel, `!fila conta restablecer` saves "restablecer" today and will reset the account.
- **500-character help:** criterion 5 rewritten.
- **Defects:** `es` `reiniciar` goes to its own card (`@devops` creates it; small, live today, independent of the dependencies). The community subcommand defect stays here (same label resolution code).

**Before implementation:** (a) OPS-14 merged; ~~(b) owner answers below~~ (answered on 2026-12-24); (c) `@architect` on where the list lives, `@data-engineer` confirms no persistence; (d) UX plan for the Commands page, minimum 9.0.

**Owner decisions (2026-12-24, pop-up):** recorded in the [project decisions](../../human_decisions/done/recorded-project-decisions.md).

1. **D1 — reply language:** the bot replies in the panel language, whatever language the command was typed in. Example: panel in pt-BR, `!<key> position` is answered "@ana, você está na posição 3.".
2. **D2 — community catalog words:** a word from a community catalog works only when that catalog is the panel language; the project words keep working too. Example: `!<key> liste` works only with that catalog as the panel language.

**Done when:** criteria 2 to 6 met with named tests and green CI.

## Scope boundaries

- No automatic language detection is implied.
- No new command word, alias, schema, API contract, or migration is approved by this backlog story.
- Do not change the panel's language selection behavior.

## File list

- `docs/stories/OPS-17/story.md`, `docs/pt-BR/stories/OPS-17/story.md` (refinement).
- Implementation: to be populated.

## Change log

| Date | Change | Author |
| --- | --- | --- |
| 2026-10-19 | Created a separate refinement story for language-independent Twitch chat command variants; no implementation or persistence decision is included. | `$aiox-master` |
| 2026-11-04 | Recorded the owner decision D-01 = B (2026-10-30): fixed words per supported language, closed list kept by the project, no streamer configuration. Status Backlog -> Draft. Acceptance criterion 1 marked decided; no word, alias, schema or API is approved. | `@sm` |
| 2026-12-24 | Validation: GO 9/10, Draft -> Ready; criterion 5 rewritten; `es` defect moved to its own card. | `@po` |
| 2026-12-24 | Refinement: current behaviour checked in the code, proposed closed list, collisions, compatibility, scope and open items. Still Draft. | `@sm` |
| 2026-12-24 | Owner decisions D1 (replies in the panel language) and D2 (community catalog words only when it is the panel language) recorded; status stays Ready. | `@po` |
