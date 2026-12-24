# Pending changelog entries (not yet released)

[Português brasileiro](../pt-BR/process/pending-changelog-entries.md)

`docs/VERSIONING.md` forbids an `Unreleased` section in the public changelogs, and the published `v0.3.0-beta` section must stay as released (2026-11-06). Entries for the next version wait here and move into the new `## vX.Y.Z-beta` section (both languages, with the colored category squares) when `@devops` cuts the next bump (D-12, 2026-11-14).

## 🟩 Added

- Public chat announcement when a service starts, and an explanation of each call-message placeholder in the queue forms.
- Chat notices for what happens in a queue, with per-queue switches.
- **Postpone** a called person and **restore** someone from the new **Absent** group.
- OBS widget source with the next person waiting.
- **Own refund list** in Settings (stored only; no queue uses it yet).
- The widget form shows the recommended OBS Browser Source height.

## 🟦 Changed

- The default call message is localized and states the presence command; `atender` no longer replies on success, the announcement replaces it.
- The `db` and `bot` containers now use `restart: unless-stopped`. Existing installations only receive it after `docker compose up -d`, which recreates `db` and `bot`.

## 🟪 Fixed

- The panel language picker keeps keyboard focus while saving and shows its error in the error color.
- Removing someone from the own refund list moves the focus to the next row.
- A revoked widget with a fixed height keeps its status visible.
- Creating a queue now validates the call message and call timeout.

Portuguese text for the same entry: `docs/pt-BR/process/pending-changelog-entries.md`.

Note: this entry had been added by mistake to the already published `v0.3.0-beta` section in the working tree of the old branch; that edit must not be carried to the new branch.
