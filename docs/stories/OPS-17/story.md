# OPS-17 — Multilingual viewer chat commands

[Português brasileiro](../../pt-BR/stories/OPS-17/story.md)

**Status:** Done — merged into `main` on 2026-12-24 (PR #214); `@qa` gate CONCERNS ([record](../../qa/gates/OPS-17-multilingual-viewer-chat-commands.yml)); live Twitch not verified.

> **Checked on 2026-12-24:** card RAI-113 is Done.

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
- **Out:** new synonyms, streamer configuration, language detection, schema/API. The `es` `reiniciar` text (RAI-153) is in (see the `@architect` opinion).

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

## `@architect` opinion: architecture and data (2026-12-24)

**Verdict: approved.** Static reading of `origin/main` `0e27e32` and of the OPS-14 worktree (uncommitted changes, read only); no tests run.

**Data:** no schema, migration, API contract or new persisted value. Criterion 7 does not apply and `@data-engineer` does not need to be called. Command policies are keyed by command definition, and deduplication and cooldown do not depend on the word typed. A stored account label is not rewritten.

**Where the list lives:** one pure module, `apps/shared/panel/chat-command-words.mjs` (words by locale and by level: root, global action, account reset, queue action, confirmation). `parser.mjs`, `help.mjs` and the Commands page read it; the duplicated constants in `parser.mjs` and `help.mjs` go away. It is code, not catalog, so matching needs no I/O, still works when the catalog cannot be read and cannot be changed by a community catalog. The `chat.command.*` keys remain the words shown per language; a contract test requires them to equal the table in `pt-BR`, `en` and `es`.

**Resolution:**
1. The project union applies under any panel language, by position. No language is detected, and replies keep using the panel language (D1).
2. Community words are added only when the panel language is not one of the three project languages (D2). A project word always wins. A community word already used at the same level by another action is ignored; a pure function returns the ignored words and the handler reports them once per process, by diagnostic code, without chat text.
3. The community root keeps the precedence it has today over a queue key with the same text.
4. The clear confirmation accepts any confirmation word of the union (arity check in `parser.mjs`).
5. Community subcommand defect: the handler passes the keys as the parser reads them (`queue.<action>`), covered by a test.

**Queue keys:** `fila`, `queue` and `cola` are already reserved; subcommands are the second term. No change to `queue-keys.mjs`.

**OPS-14 (implement on top of it, after the merge):**
- `chat-handler.mjs`: `atender` no longer sends a direct reply (the durable `service_started` notice does); the multilingual `serve`/`atender` test asserts the transition and no direct reply.
- The default call message shows `!<queue> presente` or `present` in the stored locale; with the union it stays valid after the panel language changes.
- The panel catalogs change too, so line numbers move. `parser.mjs`, `help.mjs` and `catalog.mjs` are not touched by it.

**RAI-153 (`es` `reiniciar`): included, replaces the "own card" note of the `@po` validation.** Fix only the displayed text: `panel.command.syntax.global_conta_reset` in `es.tsv` becomes `!cola cuenta restablecer`, covered by the contract test. `reiniciar` is not accepted as an alias (it would be a new synonym). `@devops` closes the card with the OPS-17 PR.

**Named tests:** table equals catalogs and panel syntax; every word under each panel language; mixed languages; `reset`/`restablecer`; community words (active, inactive, collision); permissions and cooldown unchanged for another language's word; reply in the panel language.

**Still pending before implementation:** OPS-14 merged and the UX plan for the Commands page (minimum 9.0).

## Scope boundaries

- No automatic language detection is implied.
- No new command word, alias, schema, API contract, or migration is approved by this backlog story.
- Do not change the panel's language selection behavior.

## File list

- `docs/stories/OPS-17/ux-plan.md`, `docs/pt-BR/stories/OPS-17/ux-plan.md` (UX plan).
- `docs/stories/OPS-17/story.md`, `docs/pt-BR/stories/OPS-17/story.md` (refinement).
- Implementation:
  - `apps/shared/panel/chat-command-words.mjs`
  - `apps/api/src/commands/parser.mjs`
  - `apps/api/src/commands/help.mjs`
  - `apps/api/src/commands/chat-handler.mjs`
  - `apps/frontend/features/commands/command-permissions-page-content.jsx`
  - `apps/frontend/styles/panel.css`
  - `apps/shared/localization/catalogs/panel/{en,es,pt-BR}.tsv`
  - `apps/shared/localization/discover-catalog-module.mjs`
  - `apps/shared/panel/panel-catalog.mjs`
  - `tests/unit/ops17-multilingual-commands.test.js`
  - `tests/unit/next-command-words-section.test.jsx`
  - `tests/unit/command-parser.test.js`
  - `tests/unit/chat-command-handler.test.js`
  - `docs/USER_GUIDE-en_US.md`
  - `docs/MANUAL_DE_USUARIO-pt_BR.md`
  - `CHANGELOG_INTERNAL.md`
  - `docs/pt-BR/CHANGELOG_INTERNAL.md`

## Implementation evidence (`@dev`, 2026-12-24)

- Criteria 2 to 6 are covered by named tests (`ops17-multilingual-commands`, `next-command-words-section`); RAI-153 (`es`) and the `en` `attend` → `serve` syntax are fixed.
- `tests/unit` (3225 passed, 12 skipped), the five localization integration files (29 passed), lint, typecheck, `validate:localization`, `validate:port-denylist`, `review:static` (0 findings).
- Visual check in the Orca embedded browser, Next dev with a fake API and fictitious data: desktop 1280x900, 390x844 and 320x844 in pt-BR, es and en, plus a community locale at 390x844: PASS.
- Not validated: live Twitch, real API/PostgreSQL, OBS/CEF, assistive technology, contrast measured by a tool, the Playwright browser-only scripts (CI).
- Tests of the old contract were updated: another language's global root and `!<queue> clear confirmar` are now accepted.

## Contrast of the highlighted column (RAI-159, `@dev`, 2026-12-24)

- **15.28:1, passes 4.5:1.** Column header, "(panel language)" text, the 21 cells and their `<code>`: `#f2f1f8` on `#191b25`, 13px. Same result at 1280x900 and 390x844.
- Method: ratio calculated (WCAG 2.x) from the computed colours in the Orca embedded browser; Next dev with a fake API and fictitious data. The panel has a single theme (`color-scheme: dark`).
- Measured with the panel in pt-BR; `es` and `en` columns use the same CSS rule and were not measured separately. Not validated: assistive technology, OBS/CEF.
- No code or test change. Documentation checked: this story and the UX plan (en, pt-BR) updated; README, user guide, manual and changelogs need no update (nothing user-visible changed).

## Change log

| Date | Change | Author |
| --- | --- | --- |
| 2026-10-19 | Created a separate refinement story for language-independent Twitch chat command variants; no implementation or persistence decision is included. | `$aiox-master` |
| 2026-11-04 | Recorded the owner decision D-01 = B (2026-10-30): fixed words per supported language, closed list kept by the project, no streamer configuration. Status Backlog -> Draft. Acceptance criterion 1 marked decided; no word, alias, schema or API is approved. | `@sm` |
| 2026-12-24 | Validation: GO 9/10, Draft -> Ready; criterion 5 rewritten; `es` defect moved to its own card. | `@po` |
| 2026-12-24 | Refinement: current behaviour checked in the code, proposed closed list, collisions, compatibility, scope and open items. Still Draft. | `@sm` |
| 2026-12-24 | Owner decisions D1 (replies in the panel language) and D2 (community catalog words only when it is the panel language) recorded; status stays Ready. | `@po` |
| 2026-12-24 | Architecture and data opinion: approved; word list in a shared module; no schema; OPS-14 considered; RAI-153 included. | `@architect` |
| 2026-12-24 | Commands page UX plan ([ux-plan.md](ux-plan.md)): independent review 9.2/10 (static only). | `@ux-design-expert` |
| 2026-12-24 | Implementation started (Ready -> InProgress) and finished (InProgress -> InReview). | `@dev` |

## QA Results

### Review Date: 2026-12-24

### Reviewed By: Quinn (Test Architect)

- **Verdict: CONCERNS.** The reviewed uncommitted implementation matches the approved closed list and the architect's shared-module design. Named tests cover catalog parity, project-language variants, mixed words, community-catalog activation/collisions, permission definition parity, panel-language replies, help length, and UI table rendering. Existing tests were updated for intentionally broadened parsing (`!queue` under other panel languages and cross-language clear confirmation); this is consistent with the approved policy.
- Collision handling preserves the project action, queue roots remain reserved, and the accepted account-reset words have the documented account-name compatibility impact. The implementation evidence reports no schema/API/persistence change; permissions and cooldown remain command-policy based.
- The UX plan reports a 9.2/10 static review and browser viewport checks, but its 4.5:1 contrast target is explicitly unmeasured. Track this low-severity verification gap; no CI was rerun for this review.

### Gate Status

Gate: CONCERNS → docs/qa/gates/OPS-17-multilingual-viewer-chat-commands.yml
