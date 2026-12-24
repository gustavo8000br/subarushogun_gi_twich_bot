# UX plan: panel language picker (RAI-64, RAI-65, RAI-66)

Date: 2026-12-23. Branch: `fix/rai-64-language-picker`. Status: plan approved for implementation, **score 9.3/10** (minimum 9.0).

The score covers only this scope and comes from a **static reading** of the code plus contrast arithmetic. No browser, visual or assistive-technology validation was run.

Scope: the language `select` and its notices in `apps/frontend/components/ui/language-picker.jsx` and `apps/frontend/styles/panel.css`. Nothing else.

## RAI-64: error color

`--danger` is used at `panel.css:111` and defined nowhere, so the error notice gets no error color.

- Add to `:root` in `panel.css`: `--danger: #ff9a9a;`
- `#ff9a9a` is already the panel's error text color (`.form-error`, `.queue-action-feedback.is-error`), so no new hue is introduced.
- Leave line 111 as is. Do not migrate other hard-coded error colors.

Contrast (WCAG 1.4.3, minimum 4.5:1). The topbar is `rgb(12 13 18 / 92%)` with blur, so the real background depends on what scrolls behind it.

| Content behind the topbar | Composited background | `#ff9a9a` |
|---|---|---|
| `--surface` #0c0d12 | rgb(12, 13, 18) | 9.56:1 |
| `--surface-raised` #12141b | about rgb(12.5, 13.6, 18.7) | 9.52:1 |
| pure white (worst case) | about rgb(31.4, 32.4, 37) | 7.97:1 |

Color is not the only signal: the message text states the failure and the node has `role="alert"`.

## RAI-65: text size

Static reading shows the 10 px at `panel.css:108-109` is already overridden by `panel.css:460-461` (same specificity, later in the file, outside any media query). The expected computed size of the label, `select` and notices is therefore **12 px**.

- Change `font-size: 10px` to `font-size: 12px` in the rules at lines 108 and 109.
- Remove `.language-picker` from the selector list at line 460 (keep `.breadcrumb, .local-indicator`) and delete line 461.
- 12 px is the most frequent small size in the panel (12 px: 40 declarations; 13 px: 46; 11 px: 11). Do not go below 12 px.
- Expected visual change: none. If a browser check shows 10 px today, the fix still yields 12 px.

`.local-indicator` also has a dead 10 px declaration; it is out of scope.

## RAI-66: keyboard focus during save

Today `disabled={... || saving}` disables the focused `select`, and the browser drops focus to `body`.

Behavior:

1. `disabled` stays only for `status !== 'ready' || locales.length === 0`.
2. While `saving`, the `select` gets `aria-disabled="true"` and stays focusable. When not saving, omit the attribute.
3. `onChange` returns early when `saving` is true, **before** `setChoice`, so the shown value does not change.
4. No `focus()` calls and no timers. Focus simply never moves.
5. `saving` is global (queue actions also set it); the same rule applies to them.
6. To keep the dimmed look of the current disabled state: `.language-picker select[aria-disabled="true"] { opacity: .7; cursor: default; }`. The value .7 mirrors the Chromium default for disabled selects (not verified in a browser here).

The focus ring stays on the `select` during the save if it was already showing. That is the intended result, not a new style.

Rejected: restoring focus after the save, because focus is still lost while saving and it may steal focus from where the user moved.

Limit: with `aria-disabled` the list can still be opened during a save; the choice is ignored. The "saving" status message explains the state.

## Acceptance criteria (testable)

- [x] AC1: `panel.css` `:root` declares `--danger: #ff9a9a`.
- [x] AC2: a test computes contrast of `--danger` against the topbar color composited over white and gets >= 4.5.
- [x] AC3: no `.language-picker` rule declares a font size below 12 px; `.language-picker` and its `select` resolve to 12 px.
- [x] AC4: with the `select` focused, after a change and while the PATCH is pending, `document.activeElement` is the `select`, `disabled` is false and `aria-disabled` is `"true"`.
- [x] AC5: a second change during the pending PATCH sends no new request and the value does not change.
- [x] AC6: after success and after failure, focus is still on the `select` and `aria-disabled` is absent.
- [x] AC7: with `status !== 'ready'` or no locales, the `select` is still `disabled`.
- [x] AC8 (browser, pending): Tab to the picker, pick a language with the keyboard, confirm focus stays; check error color and dimming.

Implementation (2026-12-23): AC1 to AC7 covered by unit tests. AC8 checked in headless Google Chrome with API fixtures (`next dev`, no database): 12px, focus and ring kept during and after the save (success and failure), one PATCH, opacity .7, error color rgb(255, 154, 154). Not checked: headed browser, mouse, visual review and assistive technology.

Note: `tests/unit/next-locale-picker.test.jsx` (around line 95) asserts `disabled === true` during saving and must be updated to AC4. jsdom does not drop focus exactly like browsers, so AC8 stays necessary.

## Follow-up after the visual check (2026-12-23)

- `select`: `max-width` goes from 140 px to **170 px**. "Português (Brasil)" at 12 px needs 151 px (measured); the rest is margin for other system fonts.
- Up to 620 px: `.language-picker .locale-notice { line-height: 1.1; }`. With the wider `select`, the longest notice takes 4 lines in English: 53 px inside the 54 px topbar.
- Checked in Orca's embedded browser (`next dev`, fake API), 1280x800 and 390x844, en, es and pt-BR, with the conflict notice: full language name, 12px, error color rgb(255, 154, 154), focus kept on the `select`. The visible focus ring was not checked there (`:focus-visible` did not match); no focus style changed.

## Out of scope

Label color `#9395a5` (6.5:1, passes), other 9 and 10 px texts, other error colors.
