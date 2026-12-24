# OPS-14 — Localized queue-call messages and service-start announcement

[Português brasileiro](../../pt-BR/stories/OPS-14/story.md)

**Status:** Done — merged into `main` on 2026-12-24 (PR #210); `@qa` gate CONCERNS ([record](../../qa/gates/OPS-14-call-message-service-start.yml)); live Twitch delivery not verified. Before that: Ready (`@po`, `@architect`, UX plan 9.3/10; the owner released the start without the OPS-13 OBS acceptance, O-1).

> **Checked on 2026-12-24:** card RAI-112 is Done.

**Card:** RAI-112 (migrated from [GitHub issue #65](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/issues/65)). Priority medium; difficulty G.
**Parent:** #94 (ROADMAP — Documentation and chat).
**Depends on:** ST-04 (OPS-13) and ST-01 (OPS-15). Planned after the OPS-13 native OBS defect is fixed and accepted by the owner.
**Origin:** recreated on 2026-12-24 from the card and the issue body only (decision D-02, default option A). No original story file was found in `main` or in the Git history.

## Story

As a streamer running a queue,
I want the call message to tell the viewer the command to run, and the chat to be told when a service starts,
so that viewers can confirm their presence and follow the queue in their own language.

(The user-story wording is a restatement of the issue summary; it adds no requirement.)

## Summary (from the issue)

Implement localized call messages and a public announcement at service start. The default call message must state the executable queue command: `!<slug> presente` in pt-BR/es and `!<slug> present` in en. The queue slug is not the display title. Existing custom messages keep prevailing. When a valid streamer transition starts a service, public chat must receive exactly one localized announcement, with durable and recoverable delivery.

## Acceptance criteria

1. Manual and channel-points queues created without a custom message receive the default in the configured language, interpolating `queue.slug` and the correct subcommand.
2. The call renders the viewer login and the executable slug in all three languages; custom texts remain compatible.
3. Starting a service from the panel/API and from the authorized chat command produces a single localized announcement; failures, no-ops and repetitions produce none.
4. The announcement uses the existing durable chat flow; a Twitch failure stays recoverable and is not presented as confirmed delivery.
5. Regression tests, catalogs, validators and documentation stay equivalent in English, Spanish and pt-BR.
6. (From OPS-16) The call-message field of the new-queue and queue-settings forms has a localized, accessible explanation, associated with the textarea and without raw HTML, of `{user}`, `{queue}`, `{position}`, `{uid}` and `{account}`, describing the value the formatter actually produces (`{uid}` is blank unless the queue's visibility settings allow it) and the existing presence command; preview, validation, accepted tokens, limit and payload do not change. Component tests cover both forms, the five tokens, the UID condition and the association.

## Relationship to OPS-15 (#69)

OPS-15 migrates the panel and overlay presentation to Next.js; it does not replace these chat behaviors. Localized messages, the service-start transition, durable delivery and the regression criteria belong to this story. Do not duplicate or drop them.

## Absorbed: OPS-16 (#72)

The card records that OPS-14 absorbs OPS-16 (owner decision, lot A, 2026-10-30). Its acceptance criteria are not in the #65 body, so they are not copied here; they are in [the OPS-16 story](../OPS-16/story.md). Its criteria 1 to 6 are consolidated here as AC 6 (criterion 7, a `@qa` gate, no longer applies).

## What already exists in `main` (static reading at `55177cb`; no tests run)

| Item | State |
|---|---|
| Localized default with `{command}` in en, es, pt-BR | Exists in the panel catalogs (`panel.queue_settings.call_message_default`) and `apps/shared/panel/queue-call-message.mjs`; the new-queue form pre-fills it with the slug. |
| Default when the API receives no message, the database default and the worker fallback | Still the pt-BR `{user}, sua vez!`, with no command (`queue-routes.mjs`, `schema.prisma`, `chat-worker.mjs`). AC 1 and 2 are not met on these paths. |
| Unknown placeholders and over-long messages on API create | Rejected with 400. |
| Durable call notification | Exists (`chat-worker.mjs`); chat `proximo` only enqueues it. |
| Service start from the panel/API | Transitions the entry; no chat message. |
| Service start from chat (`atender`) | Generic direct reply `chat.queue.service_started[_pending]`: no viewer or queue, not durable. |
| Service-start announcement | Does not exist: no such notice kind. The durable `chat.notice` outbox (from OPS-31) has `service_ended`, `no_show` and others. |
| Placeholder guidance (OPS-16) | Both forms only list the five tokens (`panel.queue_settings.call_placeholders`), without explaining them. |

## `@po` validation (2026-12-24)

**Verdict: GO — 9/10** (7/10 as received; scope, risks and definition of done were added). Static reading only; no tests run. Ready does not release implementation: the OPS-13 dependency (O-1), the `@architect` / `@data-engineer` assessment and the UX plan (minimum 9.0) come first.

Executor: `@dev`. Quality gate: `@architect` (design) and GitHub Actions CI; no `@qa` gate. Gate tools: CI and `npm run review:static` (findings block and are fixed test-first).

### Resolution of P-1 to P-5

- **P-1:** joined, as the owner already decided (lot A, 2026-10-30): AC 6. Issue #72 / RAI-141 stays open until this story is delivered (recommended default of D-03).
- **P-2:** AC 1 covers queues being created, as written. Stored messages of existing queues are not changed unless the owner chooses otherwise (O-2).
- **P-3:** AC 3 requires a single announcement, so it replaces the generic `atender` success reply. Error replies stay. The pending-redemption warning is O-3.
- **P-4:** CH-1 is AC 1 and 2; CH-7 is AC 3 and 4 (other command replies do not change); CH-3 is described by AC 6, with no formatter change. CH-2 and CH-4 are resolved in `main` (create validates placeholders; `proximo` only enqueues). CH-5 and CH-6 are out of scope (O-4).
- **P-5:** the OPS-15 cutover is merged (PR #101); only its closing gates remain, which do not block this story. The OPS-13 native OBS acceptance is still pending (O-1).

### Owner decisions (decided on 2026-12-24)

| # | Decision | Chosen |
|---|---|---|
| O-1 | OPS-13 native OBS acceptance | B: start now, without waiting for it |
| O-2 | Existing queues storing exactly `{user}, sua vez!` | C: translate at send time; no database change |
| O-3 | `atender` with the redemption confirmation pending | A: the announcement only |
| O-4 | CH-5 and CH-6 | A: separate card (`@devops`, not created by this entry) |

## Architecture and data assessment (`@architect`, 2026-12-24)

**Verdict: APPROVED with the conditions below.** No schema, migration, index or new dependency (data: the existing `outbox` and `chat.notice` operation are enough). Static reading only; no tests run.

### A-1. Default call message (AC 1, 2; O-2 C)

- One server-side function composes the default from the stored `product_locale`, reusing `apps/shared/panel/queue-call-message.mjs` and the `panel` catalog keys (`call_message_default`, `panel.command.syntax.queue_presente`); no second copy of the text.
- API create without `callMessage`: store that default with `queue.slug`. If the catalog or locale cannot be read, store the legacy constant, which is translated at send time.
- Call worker: an empty message or one exactly equal to `{user}, sua vez!` is replaced, before interpolation, by the default in the **current** locale with the queue slug. No database write. The database default stays.
- Inject the catalog reader into the queue routes and the call worker (`server.mjs`, `runtime.mjs`).
- The new-queue client must stop sending the legacy phrase as its own fallback (`queue-creation.mjs`).

### A-2. Service-start announcement (AC 3, 4; O-3 A)

- New `chat.notice` kind `service_started` (priority 1, placeholders `user`, `queue`), enqueued in `transitionEntry` when `to === 'in_progress'`, in the same transaction and under the queue lock. It is the single point for panel/API and chat.
- Key `chat.notice:service_started:{entryId}:{entryVersion}`. `called:in_progress` is the only way in, so failures, no-ops and repetitions enqueue nothing.
- **No per-queue switch** (`switch: null` in the composer, the enqueue and the worker): AC 3 requires the announcement, and `notice_service` is off on queues that existed before OPS-31.
- Stale guard: the payload carries `entryId`; at send time, if the entry is no longer `in_progress`, the row is `cancelled` (`notice_stale`). This also covers bulk paths (clear, delete).
- `atender` sends no success reply (remove `chat.queue.service_started` and `service_started_pending` from the three catalogs and the fallback map); error replies stay. The pending redemption stays visible in the panel.
- Delivery is the `chat.notice` one: 3 attempts, 5-minute expiry, `sent !== true` is never confirmed.

### Accepted limits

- "Exactly one" means one outbox row. Delivery is at-least-once: a crash or a lost answer after Twitch accepted the message can repeat it.
- After 3 attempts or 5 minutes the notice expires, with a log only: no panel indicator or manual resend.
- A stored default keeps the language of creation; after a language change its command word may not be recognized. Only the legacy phrase follows the current language.
- A queue whose custom text is exactly the legacy phrase is also translated (accepted by O-2 C).

### For UX and `@dev`

- UX: text of the announcement (en, es, pt-BR; `@user` and queue title); existing queues still show `{user}, sua vez!` in the settings form while chat receives the translated default, so decide how to explain it; AC 6 facts: `{user}` is `@login`, `{position}` is the position before the call or `?`, `{uid}` is ` · UID n` or blank, `{account}` is the current account label.
- `@dev`: tests first for both creation modes, the legacy-phrase fallback in three locales, the transition (panel and chat, repetition, failure), stale cancellation and switch-off queues; PostgreSQL integration for the transactional enqueue; confirm that the API image contains `apps/shared/panel`.

## UX plan (`@ux-design-expert`, 2026-12-24)

Scope: chat text and guidance in the two queue forms. No change to database, tokens, validation, limit, payload or overlay. Based on static reading; no visual, browser or screen-reader validation.

### U-1. Start announcement (AC 3)

New key `chat.notice.service_started`, mirroring `chat.notice.service_ended`:

| Locale | Text | Example |
|---|---|---|
| en | `@{user}, your service in {queue} has started.` | `@maria_tv, your service in Spiral Abyss has started.` |
| es | `@{user}, tu atención en la cola {queue} comenzó.` | `@maria_tv, tu atención en la cola Abismo comenzó.` |
| pt-BR | `@{user}, seu atendimento na fila {queue} começou.` | `@maria_tv, seu atendimento na fila Abismo começou.` |

- One sentence, no call to action, no emoji, no gendered wording. It does not repeat "your turn", which belongs to the call.
- `{user}` is the login (the `@` is in the catalog); `{queue}` is the title, which the composer already shortens when needed.
- For the operator: `atender` no longer replies on success (O-3 A); the announcement is the feedback and may take a few seconds. The panel gets no new notice.
- The "Chat notices" help (`panel.notice_settings.service_help`) gains one sentence, because the announcement ignores that switch (A-2):
  - en: `The service-start announcement is always sent. The message about the next person is coming soon.`
  - es: `El aviso de inicio de la atención siempre se envía. El aviso sobre el siguiente llegará pronto.`
  - pt-BR: `O aviso de início do atendimento é sempre enviado. O aviso sobre o próximo chega em breve.`

### U-2. Queues with the legacy phrase (O-2 C)

The field keeps showing what is stored; the form does not swap the value, does not mark it unsaved and writes nothing by itself. When the field value is exactly `{user}, sua vez!` or empty (the same comparison as the worker), a note with what chat receives appears right below, in both forms. It disappears as soon as the text changes.

Key `panel.queue_settings.call_message_legacy_note` (settings form):

- en: `This is the old default text (or the field is empty). With this value saved, chat receives the message below instead, in the current language, with the presence command. To send something else, edit the field and save.`
- es: `Este es el texto predeterminado anterior (o el campo está vacío). Con este valor guardado, en el chat sale el mensaje de abajo, en el idioma actual, con el comando de presencia. Para enviar otro texto, edita el campo y guarda.`
- pt-BR: `Este é o texto padrão antigo (ou o campo está vazio). Com este valor salvo, no chat sai a mensagem abaixo, no idioma atual, com o comando de presença. Para enviar outro texto, edite o campo e salve.`

In the new-queue form there is nothing to save before creating. Key `panel.queue_settings.call_message_legacy_note_new`:

- en: `This is the old default text (or the field is empty). If you create the queue like this, chat receives the message below instead, in the current language, with the presence command. To send something else, edit the field.`
- es: `Este es el texto predeterminado anterior (o el campo está vacío). Si creas la cola así, en el chat sale el mensaje de abajo, en el idioma actual, con el comando de presencia. Para enviar otro texto, edita el campo.`
- pt-BR: `Este é o texto padrão antigo (ou o campo está vazio). Se criar a fila assim, no chat sai a mensagem abaixo, no idioma atual, com o comando de presença. Para enviar outro texto, edite o campo.`

An empty value or the legacy phrase typed at creation is stored as typed and translated at send time.

Below the note, in both forms and both cases (empty and legacy phrase), the resulting message: `getDefaultQueueCallMessage(t, slug)` with `{user}` replaced by `@` + `panel.form.call_preview_user`, under its own label `panel.queue_settings.call_message_effective_label` (en `What chat receives`; es `Lo que sale en el chat`; pt-BR `O que sai no chat`). Example: `@Alex, agora é sua vez! Use “!abismo presente” para confirmar sua presença.` The "Preview (example only)" of the new-queue form does not change (AC 6): it shows the field text (or the default when empty); when the note is present, the "What chat receives" block is the one that counts.

### U-3. Placeholder guidance (AC 6)

Always visible, below the textarea in the order set in U-4, in both forms (one component). Structure:

- the current `panel.queue_settings.call_placeholders` line;
- a `<dl>`: the token in `<dt><code>`, the explanation in `<dd>`;
- one line with the presence command.

| Token | en | es | pt-BR |
|---|---|---|---|
| `{user}` | `@ plus the login of the person called.` | `@ y el usuario de la persona llamada.` | `@ e o login de quem foi chamado.` |
| `{queue}` | `The queue title.` | `El título de la cola.` | `O título da fila.` |
| `{position}` | `Place in the waiting line before the call (1 = first). Shows ? when unknown.` | `Lugar en la espera antes de la llamada (1 = primero). Sale ? si no se conoce.` | `Lugar na espera antes da chamada (1 = primeiro). Sai ? quando não é conhecido.` |
| `{uid}` | `Adds “ · UID 123456789” (write it with no space before). Blank if the queue does not request UID, “Show UID in call message” is off, or the person has none.` | `Agrega “ · UID 123456789” (escríbelo sin espacio antes). Vacío si la cola no solicita UID, si «Mostrar UID en la llamada» está desactivado o si la persona no tiene.` | `Acrescenta “ · UID 123456789” (escreva sem espaço antes). Vazio se a fila não solicita UID, se “Mostrar UID na chamada” está desligado ou se a pessoa não tem.` |
| `{account}` | `The current account label (not your Twitch account).` | `La etiqueta de la cuenta actual (no es la cuenta de Twitch).` | `O rótulo da conta atual (não é a conta da Twitch).` |

Command (key `panel.queue_settings.call_message_presence_command`; `{command}` is the command with the slug; without a slug it stays `!<queue> present`):

- en: `Presence command for this queue: {command}`
- es: `Comando de presencia de esta cola: {command}`
- pt-BR: `Comando de presença desta fila: {command}`

Explanation keys: `panel.queue_settings.call_token.{user|queue|position|uid|account}`. The token name in `<dt>` and the sample UID are literal data, not catalog placeholders.

### U-4. Accessibility and layout

- `<dl>`, note and preview sit **outside** the `<label>` (use `htmlFor`/`id`), so the field's accessible name is only its label. Today the hint is inside the label.
- Textarea `aria-describedby`, in this order: error (if any), note and message (if any), list, command; in the new-queue form, then the existing UID note. The "Accepted fields" line stays visible but outside the description, since it would repeat the list.
- IDs unique per queue in the settings form (there is one form per queue).
- The note uses neither `role="alert"` nor `aria-live`: it is guidance, not an error, and must not interrupt typing.
- No raw HTML, no tooltip, no color as the only signal; existing `form-hint` style; the list wraps at 320 px and at 200% zoom, with no horizontal scrolling.

DOM order, the same in both forms: label, textarea, note and message, "Accepted fields", list, command and, in the new-queue form only, error, preview and UID note (the error says "listed above").

Implementation:

- The list sits in `<div role="group" aria-labelledby="…">`, named by the "Accepted fields" line.
- Extract a `getQueuePresenceCommand(t, slug)` helper in `queue-call-message.mjs`, also used by `getDefaultQueueCallMessage`, without duplicating the expression.
- Register the `{command}` placeholder of the new key in `apps/shared/panel/panel-catalog.mjs` and `apps/shared/localization/discover-catalog-module.mjs`.
- CSS for `dl`, `dt` and `dd` in both forms: no side margin on `dd`, `overflow-wrap: anywhere`.
- Fix the `panel.form.call_preview_uid_note` text in `panel/es.tsv`: `«Mostrar UID al llamar»` becomes `«Mostrar UID en la llamada»`, the real label (AC 5).

### U-5. Verification (`@dev`)

Component tests on both forms: five tokens, UID condition, command with and without slug, `aria-describedby` association, accessible name equal to the label, note present for the legacy phrase and empty and absent for any other text (including an extra space), no pending change on open. Update the en, es, pt-BR catalogs and the placeholder contracts. In the browser: three languages, 320 px, keyboard.

**Review:** independent `aiox-ux` subagent, 9.3/10 (minimum 9.0), of this plan text only. Accepted limit: in the new-queue form with the legacy phrase, the "Preview" does not change (AC 6); check in the visual test.

## Scope

**In:** AC 1 to 6: default call message on every creation path and on the fallback, call rendering, durable service-start announcement (panel/API and chat), and placeholder guidance in both queue forms.

**Out:** new or renamed placeholders, formatter changes to `{uid}`, delivery of other command replies, CH-5, CH-6, overlay/OBS changes, rewriting stored messages (unless O-2 B).

## Risks

- A duplicate or missing announcement if it is not tied atomically to the transition.
- A stale announcement delivered after the service ended, if retries have no expiry.
- The default is stored in the language of creation; a later language change does not rewrite it.
- A longer default must still fit the 350-character template limit.

## Definition of done

AC 1 to 6 covered by tests; `lint`, `typecheck`, `test`, localization, version and port-denylist validators and `review:static` passing; CI green on the PR; documentation in en and pt-BR; File List updated. No live Twitch claim without live evidence.

## Points for `@architect` / `@data-engineer` / UX

- AC 4: reuse the call-notification flow (retries) or `chat.notice` (limited attempts, then `expired`, and per-queue switches).
- Whether a schema or migration change is needed (stored default, notice switch).
- AC 1: confirm that the server default follows the stored product locale (`product_locale`).
- UX plan (minimum 9.0) before implementing anything user-facing.

## Version

The issue planned `0.2.0-beta`, which is outdated (`package.json` is `0.3.0`). Follow `docs/VERSIONING.md`; no bump or changelog entry for planning.

## Tasks

- [x] `@po` validation and resolution of P-1 to P-5
- [x] `@architect` / `@data-engineer` assessment
- [x] UX plan
- [x] Localized default on every creation path and on the fallback (AC 1, 2)
- [x] Durable service-start announcement, panel/API and chat (AC 3, 4)
- [x] Placeholder guidance in both queue forms (AC 6)
- [x] Tests, catalogs, validators and documentation in en, es, pt-BR (AC 5)

## File List

- `docs/stories/OPS-14/story.md`
- `docs/pt-BR/stories/OPS-14/story.md`
- `apps/api/src/domain/default-call-message.mjs` (RAI-158)
- `tests/unit/rai158-call-message-catalog-wiring.test.js` (RAI-158)
- `tests/unit/rai163-server-catalog-wiring.test.js` (RAI-163)
- `apps/api/src/commands/chat-handler.mjs`
- `apps/api/src/domain/chat-notice-composer.mjs`
- `apps/api/src/domain/default-call-message.mjs`
- `apps/api/src/http/queue-routes.mjs`
- `apps/api/src/outbox/chat-notice-worker.mjs`
- `apps/api/src/outbox/chat-worker.mjs`
- `apps/api/src/persistence/chat-notice-outbox.mjs`
- `apps/api/src/persistence/queue-repository.mjs`
- `apps/api/src/runtime.mjs`
- `apps/api/src/server.mjs`
- `apps/frontend/features/queues/call-message-guidance.jsx`
- `apps/frontend/features/queues/new-queue-form.jsx`
- `apps/frontend/features/queues/queue-creation.mjs`
- `apps/frontend/features/queues/queue-settings-form.jsx`
- `apps/frontend/styles/panel.css`
- `apps/shared/localization/catalogs/{chat,panel}/{en,es,pt-BR}.tsv`
- `apps/shared/localization/discover-catalog-module.mjs`
- `apps/shared/panel/panel-catalog.mjs`
- `apps/shared/panel/queue-call-message.mjs`
- `tests/integration/localization-catalog-route.test.js`
- `tests/integration/ops31-p2-chat-notices-postgres.test.js`
- `tests/unit/chat-command-handler.test.js`
- `tests/unit/next-call-message-guidance.test.jsx`
- `tests/unit/next-queue-creation.test.js`
- `tests/unit/ops14-call-message-and-service-start.test.js`
- `tests/unit/queue-routes.test.js`
- `CHANGELOG_INTERNAL.md`, `docs/pt-BR/CHANGELOG_INTERNAL.md`
- `docs/process/pending-changelog-entries.md`, `docs/pt-BR/process/pending-changelog-entries.md`


## QA Results

**2026-12-24, Quinn (@qa): CONCERNS, RAI-158, 8.5/10.** Both criteria are covered: runtime catalog/logger propagation and safe fallback reason codes. The server.mjs test checks source text rather than executing the wiring; a throwing logEvent can interrupt the fallback; and the File List omits changed queue-routes.mjs, chat-worker.mjs, and runtime.mjs. These gaps remain for a 10/10 score. CI was not repeated; use the PR CI result. [Gate](../../qa/gates/RAI-158-runtime-catalog-wiring.yml).

**2026-12-24, Quinn (@qa): PASS, RAI-163, 9.0/10.** Both criteria pass: the server test executes the module with stubbed edges and exercises the route/runtime catalog callbacks, and a throwing logger does not block the fallback across the covered failure cases. CI was not repeated; use the PR CI result. The remaining low issue for 10/10 is that server wiring checks `logEvent` is a function rather than asserting the structured logger instance itself. [Gate](../../qa/gates/RAI-163-catalog-wiring-and-logger-safety.yml).

**2026-12-24, Quinn (`@qa`): CONCERNS.** Reviewed the uncommitted worktree on `c1e30f2`. [Gate](../../qa/gates/OPS-14-call-message-service-start.yml). Valid only with green CI.

- AC 1 to 4 and 6 met; matches the `@architect` assessment and the UX plan (static reading). AC 5 partial.
- Duplicate and lost announcement, language and legacy phrase: no defect beyond the accepted limits.
- **Medium:** both user guides still say older queues keep every notice off, and do not describe the announcement, the silent `atender` success or the default call message. Fix in this PR.
- **Low:** status still `Ready`, without the `InProgress`/`InReview` log; no test for the `getPanelCatalogs` wiring; silent catch in `composeDefaultCallMessage`.
- Run here: the two new test files, 30 passed. Not run: full suite, PostgreSQL, browser, live Twitch.

**QA gate disposition (2026-12-24): CONCERNS confirmed** on the current uncommitted worktree. The English and pt-BR user guides still describe the old notice behavior; this is a medium documentation gap. The story remains `Ready`, so the canonical lifecycle transition cannot be applied until it is `InReview`; CI remains a merge condition. Activation greeting generation could not run because the worktree lacks the `execa` dependency; this did not affect the static review.

## Change log

| Date | Change | Author |
|---|---|---|
| 2026-12-24 | Story recreated from card RAI-112 and issue #65 (D-02 A); current state of `main` recorded. No implementation. | `@sm` |
| 2026-12-24 | Validated GO (9/10); AC 6 (from OPS-16), scope, risks and definition of done added. Status: Draft → Ready. | `@po` |
| 2026-12-24 | Architecture and data assessment approved; owner decisions O-1 B, O-2 C, O-3 A, O-4 A recorded. No implementation. | `@architect` |
| 2026-12-24 | UX plan written; independent `aiox-ux` reviewer scored 8.7 and, after fixes, 9.3/10 (static review of the text). No implementation. | `@ux-design-expert` |
| 2026-12-24 | Implemented test-first (AC 1 to 6), with disposable PostgreSQL integration and a visual check in the Orca browser. No live Twitch verification. | `@dev` |
| 2026-12-24 | RAI-158: runtime catalog wiring test and safe fallback diagnostic (closes the two low QA findings on wiring and silent catch). | `@dev` |
| 2026-12-24 | RAI-163: the `server.mjs` wiring is tested by behaviour and a throwing logger no longer blocks the default sentence. | `@dev` |
