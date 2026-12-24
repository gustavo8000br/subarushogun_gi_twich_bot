# QA Gate — Documentation declaration rule (2026-12-24)

**Verdict:** CONCERNS
**Scope:** Uncommitted documentation policy, its bilingual guidance, and release references reviewed statically. CI was not rerun.

## Findings

- The release is published as `v0.4.0-916b385-beta`, marked as a prerelease, with Windows/macOS/Linux installers. GitHub reports the Windows BAT digest as `sha256:61bf0cd076cb8f153a5bcd29f6dd3fe4390878e8441cfbf46cfb92caa087b062`; the macOS `.command` and Linux `.sh` share `sha256:58731b65e7cd8f8d142f82d220265980defa22866bfd462e172b05b121aa767b`. Release body states the unvalidated areas and incompatible account-name words.
- The README, installation/versioning guidance and Windows kit point to the published release; current English/pt-BR pairs are aligned in the inspected changes. The new documentation inventory covers user, development, planning, agent and state materials, and agent instructions reflect the declaration workflow.
- Historical references to `v0.3.0-0d0b595-beta` remain in dated decision, backlog and acceptance records and are accurate historical context. `docs/integrations.md` still describes the 2026-12-23 GHCR check against `main` and v0.3; that is dated evidence, not a claim about v0.4.
- The release page asset digests are verified, but this review did not independently download/hash installer payloads or inspect their embedded image tags. The task’s requested proof of digest/tag/command agreement is therefore partial.
- This worktree does not include a PR body, so the required document-check declaration cannot yet be checked against its final wording.

## Evidence limits

Static diff and GitHub release metadata only. CI was not repeated; no runtime, installer, Windows, Twitch, or visual validation was performed.
