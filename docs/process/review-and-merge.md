# Review and merge

[Português brasileiro](../pt-BR/process/review-and-merge.md)

Detail of [`AGENTS.md`](../../AGENTS.md), sections 3 and 4. Read it before opening, reviewing or merging a pull request.

## 1. Order

1. `@dev` tests what was touched while implementing (red, green, mutations of the slice; the full suite once when it makes sense) and declares the package ready, with the documentation declaration.
2. `@devops` commits by explicit pathspec, pushes and opens the PR. There is no gate queue or gate fingerprint.
3. GitHub Actions CI validates lint, typecheck and the suite. A red check goes back to `@dev` (test first); it is never bypassed, skipped or loosened.
4. `@qa` reviews every PR with code, tests or workflows before merge. A documentation-only PR needs green CI only.

## 2. Who is `@qa`

- Codex, dispatched through Orca, with the `aiox-qa` skill, without editing code. It reviews again after any fix (any change to code, tests or workflows past the verdict).
- Without Codex quota, or if Codex cannot be started, a fresh Claude worker is `@qa` and states in the verdict that it was not Codex.
- `@qa` does not rerun lint, typecheck or the suite (it reads the CI result). It judges acceptance criteria, behaviour, edge cases, test quality and risk, and checks the documentation declaration against the diff.

## 3. Verdict and score

- Verdict: `PASS`, `CONCERNS`, `FAIL` or `WAIVED` (only with the owner's express decision), with the reviewed commit.
- Every review also gives a score from 0 to 10. **Merge needs a score of 8.0 or more.** Below that, it goes back to `@dev` even with a verdict other than `FAIL`.
- Record it in `docs/qa/gates/` and in the story QA Results (en and pt-BR); without a story, `@devops` quotes it in the PR body.
- `FAIL` blocks the merge and returns to `@dev`. A non-blocking concern (`CONCERNS`) becomes a Linear card, created by `@devops`.
- Past gates and verdicts stay as they are.

## 4. Merge to `main`

`@devops` may merge a work PR when all of these hold:

- CI fully green;
- for code, tests or workflows: `@qa` verdict other than `FAIL` and score of 8.0 or more on the current code;
- for a visible change: the visual test in the Orca embedded browser passed (desktop and 390×844, with captures). An item not checked does not count as approved.

The authorization is standing. A merge authorization relayed by the orchestrator to `@devops`, citing this rule, counts as the owner's authorization, including for a PR that only tightens permissions. It does not cover loosening permissions, deleting data or branches, or bumps from `rc`.

## 5. What still needs the owner's OK

Third-party PRs (for example Dependabot), tag, release, version bumps from `rc`, deleting data, branches or volumes that are not provably disposable, credentials and secrets, and any write outside the project directory.

## 6. PR body

Eight sections, in pt-BR and English: Summary, Changes, Root cause, Evidence, Risks and limits, How to verify, Links, Checklist. The Checklist has the mandatory item "Documentation checked: <documents> / updated: <documents>", or "nothing to update" with the reason; `@devops` does not open the PR without it. No session URL, tokens, or other projects or repositories of the account; only the allowed attribution line.

## 7. Evidence limits

What CI does not cover (native OBS/CEF, live Twitch, Windows and macOS hosts) has no declared result until there is real evidence. The Orca browser is a real browser and does not stand for any of those.
