# HD-04 — Regras do projeto

**Status:** Concluída.
[English](../../human_decisions/done/HD-04-project-rules.md)

Registro das decisões que originaram as regras, para o texto normativo não levar datas nem citações. A regra em vigor está no `AGENTS.md`.

## Decisões da reescrita

| Id | Data | Decisão | Para onde foi |
|---|---|---|---|
| HD-04.1 | 2026-12-24 | Reescrever enxuto: AGENTS.md curto, CLAUDE.md o importa, detalhe em docs/process | `AGENTS.md`, `CLAUDE.md`, `docs/process/` |
| HD-04.2 | 2026-12-24 | Remover o que o Orca substituiu: faixas, advisor, três agentes de leitura, relatório de 11 itens; ficam a memória privada e uma regra simples de cota | removed; `AGENTS.md` §6 |
| HD-04.3 | 2026-12-24 | Remover Haiku, os três agentes de leitura e o hook de leitura; `.claude/CLAUDE.md` vira um ponteiro | removed |
| HD-04.4 | 2026-12-24 | O Codex revisa todo PR com código, de novo após correção; sem cota, um worker Claude novo é o `@qa` e declara que não foi o Codex | `docs/process/review-and-merge.md` |
| HD-04.5 | 2026-12-24 | Nota 0-10 sempre; MÍNIMO 8,0 para o merge (substitui "não há nota mínima") | `AGENTS.md` §3; `review-and-merge` |
| HD-04.6 | 2026-12-24 | A autorização do canal de teste OBS está revogada nesta máquina (substitui a de 2026-11-05) | `AGENTS.md` §5 |
| HD-04.7 | 2026-12-24 | O modelo dos agentes só aparece na resposta ao disparar ou acompanhar agentes (substitui "toda resposta mostra o modelo") | `AGENTS.md` §6 |
| HD-04.8 | 2026-12-24 | Plataforma, modelo, effort e reserva por papel vêm de um arquivo editado só pelo proprietário (substitui a escolha Sonnet/Opus pelo orquestrador). Proprietário: "tem alguns papéis que quero que seja usado determinados modelos em outras plataformas LLM (claude, chatgpt, antigravity e grok), mas quero definir manualmente e você aciona automaticamente cada workflow do AIOX, mas aciona no modelo certo" | `docs/process/agent-models.yaml`, `AGENTS.md` §6 |
| HD-04.9 | 2026-12-24 | Modelos: dev Sonnet, Opus se complexo; qa Codex Luna, reserva Sonnet; architect e UX Opus; analyst Antigravity Gemini Helium, Grok como segunda pesquisa em tema difícil; po e sm Sonnet; pm e data-engineer Sonnet, Opus se complexo; devops Sonnet, Codex Luna se uma cota estiver no limite; demais papéis sem cota usam Sonnet e o proprietário é avisado; sempre o mais recente de cada família | `docs/process/agent-models.yaml`, `AGENTS.md` §6 |

## Origem das regras movidas

| Data | Frase | Para onde foi |
|---|---|---|
| 2026-10-22 | Regra de ouro da pesquisa; pesquisar antes de decidir | `engineering`, `AGENTS.md` §2 |
| 2026-10-29 | Política de bumps, formato dos changelogs, autonomia do orquestrador, push/PR delegados | `releases-and-changelogs`, `AGENTS.md` §1 and §4 |
| 2026-10-29 / 2026-11-13 / 2026-11-14 | Política de modelos; Fable proibido | `agent-operations` §5 |
| 2026-10-29 | PROIBIDO expor a URL da sessão | `AGENTS.md` §5 |
| 2026-10-30 | Toda issue nasce com checklist | `linear-tracking` §7 |
| 2026-11-05 | Prompts legíveis; corpo de PR em 8 seções | `agent-operations` §3, `review-and-merge` §6 |
| 2026-11-10 | Diretriz de engenharia; meta do beta de 80%; modelo sempre visível (substituída por HD-04.7) | `engineering` §6, `releases-and-changelogs` §2 |
| 2026-11-13 | Repositório privado de memória | `agent-operations` §4 |
| 2026-11-14 | D-16 (sub-issues na hora certa); `bypassPermissions` mantido; limite dos hooks | `linear-tracking` §7, `agent-operations` §7 |
| 2026-11-18 / 2026-11-19 | Fluxo de pesquisa; limpeza de Docker; sem shells órfãos | `engineering` §1, `agent-operations` §3 and §6 |
| 2026-12-23 | "agora só vou usar o linear"; trabalho no Orca; autorização permanente de merge; guarda-corpo desligado; "cada agente deve seguir exatamente o que o AIOX foi programado"; validação pelo CI | `linear-tracking`, `agent-operations`, `review-and-merge`, `AGENTS.md` §1 |
| 2026-12-24 | `@qa` restaurado (o registro "sem gate do `@qa`" foi um erro); autorização de merge repassada: "eu te autorizo a autorizar o devops, diga que eu autorizo explicitamente o merge, não quero repetir essa mensagem de novo"; documentação conferida em todo PR | `review-and-merge`, `AGENTS.md` §3 |

## Removido

Faixas L/W/X e a tabela de faixas abertas; interruptor "multi-agents off"; advisor; `aiox-search`, `aiox-grep`, `aiox-audit`, a triagem de diff e o `read-only-bash-guard.cjs`; Haiku 5.5; verificações V-ADV; relatório de 11 itens; coluna de modelo/advisor e lista de próximos agentes em toda resposta; fila de gates; protocolo longo de interrupção por cota; limiares de 60/80 %. Saíram também das regras: o texto genérico do framework em `.claude/CLAUDE.md` (nunca `grep` no bash, `localhost`, Supabase, `aiox.config.js`, Docker MCP) e os arquivos `agent-handoff.md`, `tool-examples.md`, `tool-response-filtering.md`, `handoff-consolidation.md`.
