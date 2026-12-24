# OPS-14 — Localized queue-call messages and service-start announcement

[Português brasileiro](../../pt-BR/stories/OPS-14/story.md)

**Status:** Ready — validated by `@po` on 2026-12-24; implementation waits for the items in the validation section.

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

### Owner decisions (not decided)

| # | Decision | Options | `@po` recommendation |
|---|---|---|---|
| O-1 | Start before the OPS-13 native OBS acceptance? | A: keep waiting; B: start now | B: this story changes chat and panel guidance, not the overlay |
| O-2 | Existing queues storing exactly `{user}, sua vez!` | A: keep as is; B: rewrite them by migration; C: at send time, treat the exact string as "no custom message" | C: no data rewrite and the viewer gets the command; a deliberately typed identical text would also be replaced |
| O-3 | `atender` with the Twitch redemption confirmation pending | A: announcement only, pending state visible in the panel; B: also keep the direct pending warning | A: one message, as AC 3 asks |
| O-4 | CH-5 (retry without cap, rate-limit data lost) and CH-6 (help suffix in pt-BR) | A: a separate card (`@devops`); B: include in this story | A: keeps the scope; CH-6 was not rechecked |

Until the owner chooses, the text of AC 1 and AC 3 applies (O-2 A, O-3 A) and the current dependency stays (O-1 A).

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
- [ ] `@architect` / `@data-engineer` assessment
- [ ] UX plan
- [ ] Localized default on every creation path and on the fallback (AC 1, 2)
- [ ] Durable service-start announcement, panel/API and chat (AC 3, 4)
- [ ] Placeholder guidance in both queue forms (AC 6)
- [ ] Tests, catalogs, validators and documentation in en, es, pt-BR (AC 5)

## File List

- `docs/stories/OPS-14/story.md`
- `docs/pt-BR/stories/OPS-14/story.md`

## Change log

| Date | Change | Author |
|---|---|---|
| 2026-12-24 | Story recreated from card RAI-112 and issue #65 (D-02 A); current state of `main` recorded. No implementation. | `@sm` |
| 2026-12-24 | Validated GO (9/10); AC 6 (from OPS-16), scope, risks and definition of done added. Status: Draft → Ready. | `@po` |
