# Estado atual (arquivo curto, leia este primeiro)

[English](../current-state.md)

**Atualizado:** 2026-12-24 (release `v0.4.0-916b385-beta`). Este arquivo substitui "leia o topo de `docs/session-handoff.md`" como ponto de entrada ao retomar: `docs/pt-BR/session-handoff.md` é um registro histórico longo (cerca de 230 KB) e não deve ser lido inteiro. Mantenha este arquivo com cerca de 60 linhas no máximo e atualize-o a cada mudança de estado; o handoff de memória privada do orquestrador não é acessível aos demais agentes e não vale como regra.

## Onde está o trabalho

- Nunca publique a branch antiga `chore/emergency-snapshot-2026-11-12`: o histórico dela tem um commit WIP com arquivos de memória. O trabalho novo vai numa branch nova a partir da `main` (fluxo: `main` -> branch Conventional Commits -> PR -> `main`); commits, push e PR são do `@devops`; o CI do GitHub Actions valida o PR e o `@qa` revisa todo PR com código, testes ou workflows antes do merge, sem repetir o CI (proprietário, 2026-12-24).
- Confirme `pwd`, `git rev-parse --show-toplevel` e `git branch --show-current` antes de editar; não presuma nomes de branch de documentos antigos.
- A parada por cota de 2026-11-14 ([`resume-agents-2026-11-14.md`](handoffs/resume-agents-2026-11-14.md)) é histórica: seus pacotes entraram na `main` pelos PRs #122 e #123. Síntese da auditoria: [`audit-2026-11-13.md`](audits/audit-2026-11-13.md).

## Meta do beta

- O `v1.0.0-beta` exige pelo menos 26 de 32 funcionalidades planejadas testadas e funcionais. Ledger: [`open-acceptance-criteria-2026-11-10.md`](process/open-acceptance-criteria-2026-11-10.md).
- Contagem honesta (D-04): **20 firmes + 3 provisórias** (funcionalidades 14, 23 e 24; a 23 incluída pelo gate do `@qa` da OPS-19, PASS 9,3, 2026-11-14, pendente de observação Twitch ao vivo do fulfill), não 23. A trava do dinheiro segue aberta: as funcionalidades 7 e 9 são N. O Windows (28 a 30) depende da execução do dono.
- A `v0.4.0-916b385-beta` é a última pre-release publicada (2026-12-24; a primeira foi a `v0.3.0-0d0b595-beta`, 2026-11-06); detalhes no [changelog beta](CHANGELOG-beta.md). Próximo bump: rc/stable com OK do dono; bumps alpha/beta seguem o `AGENTS.md`. Mudanças posteriores a esta release esperam a próxima seção do changelog: [`pending-changelog-entries.md`](process/pending-changelog-entries.md).

## Regras que mudaram há pouco

- Issues e quadro passaram para o Linear (time `RAI`, 2026-12-23); o GitHub fica para código, PRs e CI: [`linear-tracking.md`](process/linear-tracking.md).
- Dentro do Orca: até 3 workers, uma worktree por card de código; fora dele, um agente de escrita por vez. O merge de PR de trabalho na `main` tem autorização permanente quando o CI está verde, o PR com código tem veredito do `@qa` diferente de `FAIL` com nota 8,0 ou mais e a mudança visível passou no teste visual: `AGENTS.md` §4.
- As regras foram reescritas de forma enxuta (2026-12-24): `AGENTS.md` mais `docs/process/`; registro no [`HD-04`](../decisoes_humanas/concluidas/HD-04-regras-do-projeto.md).
- A branch `legacy` não existe mais; o painel é o Next.js. Handoffs antigos foram arquivados: [`RUN-LOG.md`](handoffs/_archive/RUN-LOG.md).
- A HD-03 (aceite nativo OBS/CEF) está arquivada (D-14). O aceite no Windows e no macOS segue como item do dono.

## Itens do dono e bloqueios

- D-01: `docs/handoffs/claude-memory-snapshot/` fica onde está até o dono conferir o arquivo de confidencialidade de clientes; depois, um PR limpo de remoção (sem reescrever o histórico, salvo se a conferência mandar outra coisa).
- Execução do kit de validação no Windows (funcionalidades 28 a 30), macOS antes do `rc`, OK expresso para `rc` e `stable`, tag/release, merge de PRs de terceiros.
- Sub-issues do Linear das fatias planejadas são criadas quando cada story fica Ready (D-16, exceção registrada no `AGENTS.md`).

## Trabalho aberto

- O estado dos cards fica no Linear (time `RAI`): confira `orca linear` e `gh pr list` antes de presumir o que está aberto.
