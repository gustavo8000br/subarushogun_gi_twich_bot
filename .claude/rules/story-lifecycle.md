---
paths:
  - "docs/stories/**"
  - "docs/pt-BR/stories/**"
  - "docs/framework/epics/**"
  - ".aiox-core/development/**"
---

# Story Lifecycle — Detailed Rules

## Status Progression

```
Draft → Ready → InProgress → InReview → Done
```

| Status | Trigger | Agent | Action |
|--------|---------|-------|--------|
| Draft | @sm creates story | @sm | Story file created |
| Ready | @po validates (GO) | @po | **MUST update status field in story file from Draft → Ready** |
| InProgress | @dev starts implementation; red CI or `@qa` FAIL returns story | @dev | **MUST update status field: Ready → InProgress on dev start, or InReview → InProgress on red CI or `@qa` FAIL** |
| InReview | @dev completes implementation | @dev | **MUST update status field from InProgress → InReview before @devops opens the PR** |
| Done | All CI checks green on the PR and, for code, tests or workflows, `@qa` verdict other than FAIL | @po | **MUST update status field from InReview → Done in the same PR, before merge** |

**CRITICAL:** The `Draft → Ready` transition is the responsibility of @po during `*validate-story-draft`. When verdict is GO (including conditional GO after fixes are applied), @po MUST update the story's Status field to `Ready` and log the transition in the Change Log. A story left in `Draft` after a GO verdict is a process violation.

**CRITICAL:** The `Ready → InProgress` and `InProgress → InReview` transitions are the responsibility of @dev during `*dev-develop-story`. @dev MUST log both transitions in the Change Log using the mandatory status-transition block in `dev-develop-story.md`.

**CRITICAL (owner, 2026-12-24):** GitHub Actions CI validates and `@qa` reviews every PR with code, tests or workflows (documentation-only PRs need CI only). Green CI plus a `@qa` verdict other than FAIL lets @po move the story `InReview → Done`; a red check or a FAIL returns it to `InProgress` (@dev). See AGENTS.md "Validação pelo CI e revisão do `@qa`".

**CRITICAL:** @devops does not change story status. @devops opens the PR with the story in `InReview`; merge follows the standing authorization in AGENTS.md (green CI, `@qa` verdict on a code PR, visual test on a visible change).

## Phase 1: Create (@sm)

**Task:** `create-next-story.md`
**Inputs:** PRD sharded, epic context
**Output:** `{epicNum}.{storyNum}.story.md` (this project: `docs/stories/<ID>/story.md` + `docs/pt-BR/stories/<ID>/story.md`)

## Phase 2: Validate (@po)

**Task:** `validate-next-story.md`

### 10-Point Validation Checklist

1. Clear and objective title
2. Complete description (problem/need explained)
3. Testable acceptance criteria (Given/When/Then preferred)
4. Well-defined scope (IN and OUT clearly listed)
5. Dependencies mapped (prerequisite stories/resources)
6. Complexity estimate (points or T-shirt sizing)
7. Business value (benefit to user/business clear)
8. Risks documented (potential problems identified)
9. Criteria of Done (clear definition of complete)
10. Alignment with PRD/Epic (consistency with source docs)

**Decision:** GO (≥7/10) or NO-GO (<7/10 with required fixes)

## Phase 3: Implement (@dev)

**Task:** `dev-develop-story.md`

### Execution Modes

**YOLO (autonomous):**
- 0-1 prompts
- Decisions logged in `decision-log-{story-id}.md`
- Best for: simple, deterministic tasks

**Interactive (default):**
- 5-10 prompts with educational checkpoints
- Confirmations at key decision points
- Best for: learning, complex decisions

**Pre-Flight (plan-first):**
- All questions upfront (10-15 prompts)
- Generates execution plan
- Then zero-ambiguity execution
- Best for: ambiguous requirements, critical work

### Local Static Analysis in Dev Phase

Run the configured local static-analysis command from the project root. A zero exit
status passes this gate; a non-zero status blocks completion until findings are
reviewed and addressed with the normal test-first development cycle. The scanner
only reports findings and never edits project files. Record the command, result,
and any remaining accepted findings in the story evidence. Human QA review remains
a separate gate.

## Phase 4: QA Gate (@qa)

> **Project override (owner, 2026-12-24):** this phase and the QA Loop apply to every PR with code, tests or workflows. `@qa` does not rerun lint, typecheck or the suite (check 2 and 4 are read from GitHub Actions CI); it judges acceptance criteria, behaviour, edge cases, test quality and risk. FAIL blocks; a non-blocking concern becomes a Linear card; WAIVED needs the owner's explicit decision. Documentation-only PRs skip this phase.

**Task:** `qa-gate.md`

### 7 Quality Checks

1. **Code review** — patterns, readability, maintainability
2. **Unit tests** — adequate coverage, all passing
3. **Acceptance criteria** — all met per story AC
4. **No regressions** — existing functionality preserved
5. **Performance** — within acceptable limits
6. **Security** — OWASP basics verified
7. **Documentation** — updated if necessary

### Gate Decisions

| Decision | Score | Action |
|----------|-------|--------|
| PASS | All checks OK | Approve, proceed to @devops push |
| CONCERNS | Minor issues | Approve with observations documented |
| FAIL | HIGH/CRITICAL issues | Return to @dev with feedback |
| WAIVED | Issues accepted | Approve with waiver documented (rare) |

### Gate File Structure

```yaml
storyId: STORY-42
verdict: PASS | CONCERNS | FAIL | WAIVED
reviewer: Quinn (@qa)
reviewed_revision: commit:abc1234
issues:
  - severity: low | medium | high
    category: code | tests | requirements | performance | security | docs
    description: "..."
    recommendation: "..."
```

## QA Loop (Iterative Review-Fix)

```
@qa review → verdict → @dev fixes → re-review (max 5 iterations; same limit as workflow-execution.md)
```

**Commands:**
- `*qa-loop {storyId}` — Start full loop
- `*stop-qa-loop` — Pause and save state
- `*resume-qa-loop` — Resume from saved state
- `*escalate-qa-loop` — Force manual escalation

**Escalation triggers:**
- max_iterations_reached (default: 5)
- verdict_blocked
- fix_failure (after retries)
- manual_escalate (user command)

**Status:** Tracked in `qa/loop-status.json`

## Story File Update Rules

| Section | Who Can Edit |
|---------|-------------|
| Title, Description, AC, Scope | @po only |
| File List, Dev Notes, checkboxes | @dev |
| QA Results | @qa only |
| Change Log | Any agent (append only) |
