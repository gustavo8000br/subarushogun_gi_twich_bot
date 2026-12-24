---
paths:
  - "docs/stories/**"
  - "docs/pt-BR/stories/**"
  - ".aiox-core/development/workflows/**"
---

# Workflows

Tasks in `.aiox-core/development/tasks/` define inputs, outputs and order; `AGENTS.md` prevails.

| Workflow | Use | Path |
|---|---|---|
| Story Development Cycle | all development | `@sm` draft → `@po` validate → `@dev` → `@devops` PR → CI + `@qa` → `@po` Done → merge |
| QA Loop | review findings | `@qa` review → `@dev` fix → re-review (max 5) |
| Spec Pipeline | complex feature | gather → assess → research → spec → critique → plan; no invented features |
| Brownfield Discovery | unfamiliar code base | architecture, data and UX assessment before stories |
