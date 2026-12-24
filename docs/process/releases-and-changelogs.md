# Releases and changelogs

[Português brasileiro](../pt-BR/process/releases-and-changelogs.md)

Detail of [`AGENTS.md`](../../AGENTS.md). Read it before editing a changelog or bumping a version.

## 1. Version format and authority

- `vMAJOR.MINOR.PATCH-<stage>` (`alpha`, `beta`, `rc`, `stable`). The base comes from `package.json` and `.release-stage`; the runtime identity adds the commit (`vX.Y.Z-HHHHHHH-<stage>`).
- In `alpha` and `beta`, `@aiox-master` (Orion) decides the bump, tells `@devops` to run it and informs the owner; no OK per bump. From `rc` on, every bump needs the owner's express OK. Tag and release need a separate OK at any stage.
- Bumps are dense: never per wave, per isolated story, for documentation only or for internal refactoring. MINOR = a dense, coherent milestone, with green CI and en+pt-BR changelogs; PATCH = only fixes of what was released; MAJOR = incompatible public contract change, allowed already in beta.
- The version resets at a stage change. `v1.0.0-rc` and `v1.0.0-stable` follow the beta (the `-stable` suffix is kept). `validate:version`, `materialize:version` and `create-release-notes.mjs` accept returning to `v1.0.0` at a stage change.
- Before a bump: green `validate:version`; `CHANGELOG-<stage>.md` and `docs/pt-BR/CHANGELOG-<stage>.md` updated together; PR with green CI on `main`.
- Where `docs/VERSIONING.md` diverges from this policy (for example PATCH for documentation only), this document prevails until it is aligned.

## 2. Beta goal

`v1.0.0-beta` ships with **at least 80% of the planned features tested and working** (formula, list and ledger in [`open-acceptance-criteria-2026-11-10.md`](open-acceptance-criteria-2026-11-10.md)). Until then, `0.N.0-beta` (a plan, not a commitment). `rc` and `stable` need the owner's express OK at each bump.

## 3. Order and timing

- In each stage changelog the latest version comes first, right after the title and the explanation or links line; older versions follow in descending order.
- Every PR with a change visible to the user updates the public stage changelog, en and pt-BR, in the same PR.
- Before any commit, update the affected stage changelogs in both languages and check parity and order.

## 4. Public changelog format

Base: Keep a Changelog 1.1.0 and the note [`changelog-color-research.md`](../research/changelog-color-research.md). It applies to `CHANGELOG-<stage>.md` and `docs/pt-BR/CHANGELOG-<stage>.md`, not to `CHANGELOG_INTERNAL.md`.

- The version title is exactly `## vMAJOR.MINOR.PATCH-<stage>`; no date, emoji, badge or link on that line, and never `## ` inside a version (`apps/infra/scripts/create-release-notes.mjs` depends on it). A plain line `Released: YYYY-MM-DD` (en) / `Lançado em: AAAA-MM-DD` (pt-BR) may follow.
- Public changelogs do not cite issues (GitHub or Linear) or PRs, by link or identifier (`#N`, `RAI-N`, defect IDs such as `D-N`). That link lives in cards, stories and `CHANGELOG_INTERNAL.md`.
- With incompatible changes (something stops working or needs action after updating), start the version with a single `> [!WARNING]` block titled **Incompatible changes** / **Mudanças incompatíveis**, one item per change with the needed action; `> [!CAUTION]` only for data-loss or security risk. Do not repeat those items below. No other alert.
- Then the categories in this order, omitting empty ones, with the Unicode colour square: `### 🟧 Security` / `### 🟧 Segurança`, `### 🟩 Added` / `### 🟩 Adicionado`, `### 🟦 Changed` / `### 🟦 Alterado`, `### 🟨 Deprecated` / `### 🟨 Obsoleto`, `### 🟥 Removed` / `### 🟥 Removido`, `### 🟪 Fixed` / `### 🟪 Corrigido`. Each item appears once; removals go under Removed, not Fixed.
- Colour is never the only signal: keep the category text and the legend line below the file title. No `diff` blocks, `$\color{}$` math, badges, `:shortcodes:` or inline HTML style.
- Links in version bodies are absolute (the body is pasted into the GitHub Release).
- English and pt-BR stay mirrored: same versions, blocks, categories, emoji and item order.
