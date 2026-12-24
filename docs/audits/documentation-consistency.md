# Documentation consistency audit (DOC-3, RAI-111)

[Português brasileiro](../pt-BR/audits/documentation-consistency.md)

**Status:** partial. Three rounds; base of the third: `main` at `55177cb` (2026-12-24).

## Covered

- Rounds 1 and 2 (PRs #193 and #194): README, guides, architecture, `process/`, `audits/`, story verification notes, `.env.example`, `AGENTS.md`/`CLAUDE.md`.
- Round 3: story checkboxes with evidence, internal links and anchors of the tracked Markdown (archives and generated agent folders excluded), external links, stale statuses, OPS-20/21/27, Git guard wording.

## Round 3 findings

- **Checkboxes:** reconciled where evidence exists (FND-7, FND-9, OPS-5, OPS-8, OPS-10, OPS-15); each ticked line or a note beside it names the evidence.
- **Statuses:** OPS-15, OPS-18 and DOC-3 corrected.
- **OPS-21:** not delivered. **OPS-27:** only the FT-45 pure core. **OPS-20:** its single rule does not exist; OPS-31 has refund groups.
- **Internal links:** broken ones fixed in `docs/`. Three remain in generated `.kimi/skills/` files (framework content, out of scope).
- **External links:** 250 checked; this repository's issue and PR links were skipped. 5 answered 403 to the automated client (not proven dead); 2 expired CI artifacts in the session handoff and 3 references in research notes did not open and stay as historical records; 1 failed request (`gnu.org`, in `docs/integrations.md`) was not confirmed as dead.
- **Git guard and agent roles:** the maintained rule documents already say the guard is off and roles remain written rules; no change needed.

## Deferred

- Open boxes that need the owner, live Twitch, native OBS, Windows/macOS hosts or a screen reader.
- `@qa` boxes: the gate no longer applies (2026-12-23); they stay unchecked as records.
- Package checklists of OPS-31 and most OPS-15 migration tasks: not verified one by one.
- OPS-23 to OPS-32 planning boxes: no evidence found or searched that would close them.
- Whether OPS-31 replaces OPS-20, and whether the OPS-15 legacy-test audit is waived: owner or `@po` decision.
- DOC-3 acceptance items not done: full path-by-path inventory (AC 1) and the UX review (AC 4); AC 8 (`@qa`) does not apply since 2026-12-23.
- Screenshots and images: the repository has no product screenshots (DOC-2).

## Validation

Results are recorded in the pull request; CI is the validation.
