# FT-59 — pt-BR panel: "reward" becomes "recompensa" outside the OPS-22 deletion family (RAI-67)

[Português (pt-BR)](../../pt-BR/stories/FT-59/story.md)

**Status:** Done — merged into `main` (PR #192). **Card:** RAI-67 (Linear). **Source:** [UX review before bump](../OPS-15/ux-review-pre-bump.md), section 2.3; same term rule as FT-54.

> **Checked on 2026-12-24:** card RAI-67 is Done.

## Acceptance criteria

1. No value in any pt-BR catalog contains the English word "reward"/"rewards" (keys are not translated text).
2. The term is "recompensa", with Portuguese gender and article; "redemption" stays "resgate".
3. Placeholders and key sets stay unchanged; parity and plural tests stay green.
4. en and es catalogs are unchanged (out of scope).

## UX plan

The card counts 12 keys; 8 still contain "reward" on `main` (4 were already fixed by FT-54). Only the values below change, in `apps/shared/localization/catalogs/panel/pt-BR.tsv`. No layout, component or behavior change.

| Key | Surface | New pt-BR value |
|---|---|---|
| `panel.queue.action_blocked.queue_mode_transition_pending` | queue card, blocked notice | As chamadas e os controles da fila ficam pausados até a Twitch confirmar que a recompensa está pausada. A inclusão manual continua disponível enquanto a alteração não é resolvida. |
| `panel.reward_settings.eyebrow` | edit reward dialog, eyebrow | RECOMPENSA PERSONALIZADA DA FILA |
| `panel.queue.confirm.manual_mode_retry` | confirmation | Repetir a solicitação segura para pausar esta recompensa da Twitch? A fila continua vinculada à recompensa até a Twitch confirmar a pausa; os registros de resgate e os pedidos de devolução de pontos existentes serão preservados. |
| `panel.queue.mode_transition.failed` | not rendered today | A Twitch não confirmou a pausa. Revise a conexão e tente novamente; a fila continua vinculada à recompensa até a confirmação. |
| `panel.queue.mode.converted` | not rendered today | Convertida de uma recompensa da Twitch · a recompensa histórica continua pausada |
| `panel.form.section_reward` | new queue form, legend | Recompensa de Pontos do Canal |
| `panel.form.mode_channel_points_hint` | new queue form, hint | O público resgata uma recompensa da Twitch para entrar. O bot cria e gerencia essa recompensa. |
| `panel.form.twitch_setup_required` | new queue form, note | A Twitch não está conectada. A fila manual funciona localmente; conecte a Twitch para criar uma recompensa de Pontos do Canal. |

**Risk:** the texts grow by a few characters. Visual check at 1280x800 and 390x844: the edit dialog eyebrow, the new queue form legend, hint and note, the blocked notice on the card and the pause retry confirmation wrap without clipping or horizontal scroll. `mode.converted` and `mode_transition.failed` are not rendered today; they change because of criterion 1.

**Verification:** a unit test scans every pt-BR catalog and pins the eight values; visual check on Next dev with a fake API.

**Independent UX review:** GO, 9.3 (`aiox-ux`, 2026-12-23), static review; the first round scored 8.8 (NO-GO) because of how the surfaces were described.

## Evidence (2026-12-23)

- Red then green on `tests/unit/ft59-recompensa-term.test.js`; touched-area tests: 66 files, 719 tests. `validate:localization`, lint, typecheck and `review:static` clean.
- Visual PASSED: Next dev with a fake API in the Orca built-in browser, 1280x800 and 390x844, no horizontal scroll; screenshots in `.local/visual/` (not versioned). The eyebrow wraps to two lines at 390 px without clipping.
- Not checked: screen reader, real API, Twitch, OBS. `mode.converted` and `mode_transition.failed` are not rendered today.
- Seen out of scope: `apps/api/src/http/queue-routes.mjs` still returns the hardcoded pt-BR text "operação da reward".

## Tasks

- [x] Independent UX review (score >= 9.0)
- [x] Red test, catalog change, green test
- [x] Visual evidence (1280x800 and 390x844)
- [x] Quality gates

## File List

- `apps/shared/localization/catalogs/panel/pt-BR.tsv`
- `tests/unit/ft59-recompensa-term.test.js` (new)
- `tests/unit/next-queue-list.test.js`
- `docs/stories/FT-59/story.md`, `docs/pt-BR/stories/FT-59/story.md`
