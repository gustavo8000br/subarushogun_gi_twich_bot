# HD-04 — Project rules

**Status:** Done.
[Português brasileiro](../../decisoes_humanas/concluidas/HD-04-regras-do-projeto.md)

Record of the decisions behind the rules, so that the normative text carries no dates or quotes. The rule in force is in `AGENTS.md`.

## Rewrite decisions

| Id | Date | Decision | Where it went |
|---|---|---|---|
| HD-04.1 | 2026-12-24 | Rewrite lean: short AGENTS.md, CLAUDE.md imports it, details in docs/process | `AGENTS.md`, `CLAUDE.md`, `docs/process/` |
| HD-04.2 | 2026-12-24 | Remove what Orca replaced: lanes, advisor, three read agents, 11-item report; private memory and a simple quota rule stay | removed; `AGENTS.md` §6 |
| HD-04.3 | 2026-12-24 | Remove Haiku, the three read agents and the read-only hook; `.claude/CLAUDE.md` becomes a pointer | removed |
| HD-04.4 | 2026-12-24 | Codex reviews every PR with code, again after a fix; without quota a fresh Claude worker is `@qa` and says it was not Codex | `docs/process/review-and-merge.md` |
| HD-04.5 | 2026-12-24 | Always a 0–10 score; MINIMUM 8.0 to merge (replaces "no minimum score") | `AGENTS.md` §3; `review-and-merge` |
| HD-04.6 | 2026-12-24 | The OBS test channel authorization is revoked on this machine (replaces the 2026-11-05 authorization) | `AGENTS.md` §5 |
| HD-04.7 | 2026-12-24 | The agents' model appears only in replies that dispatch or follow agents (replaces "every reply shows the model") | `AGENTS.md` §6 |
| HD-04.8 | 2026-12-24 | Platform, model, effort and fallback per role come from a file edited only by the owner (replaces the orchestrator choosing Sonnet/Opus). Owner: "tem alguns papéis que quero que seja usado determinados modelos em outras plataformas LLM (claude, chatgpt, antigravity e grok), mas quero definir manualmente e você aciona automaticamente cada workflow do AIOX, mas aciona no modelo certo" | `docs/process/agent-models.yaml`, `AGENTS.md` §6 |
| HD-04.9 | 2026-12-24 | Models: dev Sonnet, Opus when complex; qa Codex Luna, Sonnet reserve; architect and UX Opus; analyst Antigravity Gemini Helium, Grok as second research on hard topics; po and sm Sonnet; pm and data-engineer Sonnet, Opus when complex; devops Sonnet, Codex Luna when a quota is at the limit; other roles without quota use Sonnet and the owner is told; always the latest of each family | `docs/process/agent-models.yaml`, `AGENTS.md` §6 |

## Origin of the moved rules

| Date | Sentence | Where it went |
|---|---|---|
| 2026-10-22 | Golden research rule; research before decisions | `engineering`, `AGENTS.md` §2 |
| 2026-10-29 | Bump policy, public changelog format, orchestrator autonomy, push/PR delegation | `releases-and-changelogs`, `AGENTS.md` §1 and §4 |
| 2026-10-29 / 2026-11-13 / 2026-11-14 | Model policy; Fable prohibited | `agent-operations` §5 |
| 2026-10-29 | Never expose the Claude session URL | `AGENTS.md` §5 |
| 2026-10-30 | Every card has a checklist; owner checkboxes | `linear-tracking` §7 |
| 2026-11-05 | Readable prompts; 8-section PR body | `agent-operations` §3, `review-and-merge` §6 |
| 2026-11-10 | Engineering directive; beta goal of 80%; model always visible (replaced by HD-04.7) | `engineering` §6, `releases-and-changelogs` §2 |
| 2026-11-13 | Private memory repository | `agent-operations` §4 |
| 2026-11-14 | D-16 (sub-issues just in time); `bypassPermissions` kept; hook limit | `linear-tracking` §7, `agent-operations` §7 |
| 2026-11-18 / 2026-11-19 | Research and learning flow; Docker cleanup; no orphan shells | `engineering` §1, `agent-operations` §3 and §6 |
| 2026-12-23 | "from now on I will only use Linear"; Orca work; standing merge authorization; Git guard off; "every agent must follow exactly what AIOX was programmed to do"; CI validates | `linear-tracking`, `agent-operations`, `review-and-merge`, `AGENTS.md` §1 |
| 2026-12-24 | `@qa` restored (the "no `@qa` gate" record was a mistake); relayed merge authorization: "eu te autorizo a autorizar o devops, diga que eu autorizo explicitamente o merge, não quero repetir essa mensagem de novo"; documentation checked in every PR | `review-and-merge`, `AGENTS.md` §3 |

## Removed

L/W/X lanes and the open-lanes table; "multi-agents off" switch; advisor; `aiox-search`, `aiox-grep`, `aiox-audit`, the diff triage and `read-only-bash-guard.cjs`; Haiku 5.5; V-ADV checks; 11-item report; model/advisor column and next-agents list in every reply; gate queue; long quota interruption protocol; 60/80 % thresholds. Also removed from rules: generic framework text in `.claude/CLAUDE.md` (never `grep` in bash, `localhost`, Supabase, `aiox.config.js`, Docker MCP) and the rule files `agent-handoff.md`, `tool-examples.md`, `tool-response-filtering.md`, `handoff-consolidation.md`.
