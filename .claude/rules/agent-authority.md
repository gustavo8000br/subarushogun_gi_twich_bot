---
paths:
  - ".claude/agents/**"
  - "docs/stories/**"
  - "docs/pt-BR/stories/**"
---

# Agent authority

`AGENTS.md` §1 prevails.

| Operation | Only |
|---|---|
| `git add`, `commit`, `merge`, `push`; PR create/merge; tag, release, CI/CD; Linear writes; MCP add/remove | `@devops` |
| Story creation | `@sm` |
| Story validation, backlog, `Done` | `@po` |
| Epics, PRD, spec | `@pm` |
| Database schema, migrations, persistence | `@data-engineer` |
| Architecture decisions | `@architect` |
| Implementation | `@dev` |
| Research | `@analyst` |

Boundary conflict or blocked agent: escalate to `@aiox-master`.
