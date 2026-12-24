# Roteiro do projeto — onde estamos e o que vem

[English](../project-completion-roadmap.md) · [Voltar ao README](../../README.pt-BR.md)

**Atualizado:** 2026-12-24, para a `0.4.0-beta` (`.release-stage` = `beta`). Esta é uma página de navegação: as stories e as issues continuam sendo a fonte dos critérios de aceite e do status, e esta página não fecha stories, não aprova gates nem autoriza release. A lista pública para quem usa o produto está no [roteiro do projeto](ROADMAP.md); o backlog completo está no [inventário do backlog](process/backlog-inventory.md); a versão anterior (densa) desta página está no [arquivo](archive/project-completion-roadmap-2026-10-21.md).

## 1. Onde estamos (v0.4.0-beta)

- **Painel Next.js e overlay do OBS.** O cutover da [OPS-15](stories/OPS-15/story.md) está mergeado na `main` (PR #101). O painel vanilla antigo foi removido; o painel é o `apps/frontend`. O `legacy` é só referência histórica, não é fallback: a recuperação é correção para frente ou reimplantar um digest de imagem anterior ([Versionamento](VERSIONING.md)).
- **Recuperação financeira.** [OPS-22](stories/OPS-22/story.md): o estado financeiro `unknown` pode ser resolvido e a exclusão de fila termina com segurança, com cancelamento verificado. Gate de QA independente de 2026-11-06: 9,2/10, CONCERNS aprovado ([gate](stories/OPS-15/qa-gate-2026-11-06.md)).
- **`ping` real.** O comando de chat `ping` informa a latência real da Twitch (primeira fatia da [OPS-26](stories/OPS-26/story.md)).
- **Teste ao vivo (gate de 2026-11-06):** OBS nativo, criação de fila e de resgate, resgate, atendimento, exclusão e parada, no canal de teste exclusivo do proprietário, sem falha.
- **Publicado na `v0.4.0-916b385-beta` (2026-12-24):** fatias da OPS-31 (correções de dinheiro, portão financeiro, avisos de chat, adiar/restaurar, grupo Ausentes, widget "próxima pessoa em espera", armazenamento do acerto e lista própria de devolução, consulta de grupo, acompanhamento da sessão de live), correções do seletor de idioma do painel e altura recomendada da fonte Navegador. A OPS-31 não está concluída. Lista completa no [changelog beta](CHANGELOG-beta.md).
- **Ainda sem prova:** execuções nativas no Windows e no macOS, e cancelamento financeiro ao vivo na Twitch em produção. O Linux (Ubuntu) é a única plataforma validada por uma pessoa.

## 2. O que falta para considerar a OPS-15 e as stories Prontas encerradas

| Item | Story | O que falta |
|---|---|---|
| Gates de fechamento do cutover Next | [OPS-15](stories/OPS-15/story.md) | Fechamento da story e do quadro após o merge; os acompanhamentos estão listados abaixo. |
| Aceitação do proprietário das filas locais | [FND-9](stories/FND-9/story.md) (#19) | O proprietário testa o Windows nativo e o ciclo ao vivo na Twitch explicitamente autorizado; registrar resultados sem inferir sucesso remoto a partir de mocks. |
| Widget de conta do OBS após recarregar | [OPS-13](stories/OPS-13/story.md) / [OPS-25](stories/OPS-25/story.md) | Evidência no OBS/CEF nativo com o overlay Next; execute o [roteiro de OBS nativo](stories/OPS-25/obs-native-runbook.md). Automação Chromium não substitui. |
| Instruções de chamada localizadas | OPS-14 (#65) | [Story](stories/OPS-14/story.md) Ready; a implementação segue o comportamento aceito do widget do OBS. Comportamento de chat separado. |
| Documentação | [DOC-2](stories/DOC-2/story.md), [DOC-3](stories/DOC-3/story.md) | Capturas e GIF com a UI estável; depois a auditoria completa da documentação. |
| UX do instalador | [OPS-12](stories/OPS-12/story.md) (#60) | Adiada até o `.release-stage` ser `rc`. |

## 3. A seguir: depois da 0.4.0-beta

O proprietário escolheu este escopo para a `0.4.0-beta` em 2026-11-05 (fonte: [inventário do backlog, seção 2.1](process/backlog-inventory.md); a [OPS-27](stories/OPS-27/story.md) está **fora**). A release publicada não anuncia esses itens; confira cada card no Linear antes de presumir que está aberto ou feito. Nada aqui autoriza um bump: vale a política de versão do `AGENTS.md`.

| Tema | Itens |
|---|---|
| Painel em tempo real (SSE) | [OPS-23](stories/OPS-23/story.md) (#81) |
| Backend em TypeScript, JSX do painel tipado, Biome | [OPS-24](stories/OPS-24/story.md) (#91), TS-16 |
| Comandos de sistema no chat | comando `status` ([OPS-26](stories/OPS-26/story.md), #108), TS-14 |
| Robustez | timeout de leitura nas requisições do painel (FT-44); `retryOutboxManually` para linhas legadas (FT-41-L1); acompanhamentos da OPS-22 TS-19, TS-20 |
| CI | os scripts `*-browser-only` já rodam no `browser-only.yml` não bloqueante ([OPS-30](stories/OPS-30/story.md)); instalação limpa ([OPS-29](stories/OPS-29/story.md)); regras de varredura estática ([OPS-28](stories/OPS-28/story.md)); `queue: max` nos workflows (TS-21) |
| Qualidade do gate de 2026-11-06 | TS-22 a TS-26, FT-64 |
| Achados de widget e painel (UX) | FT-61, FT-62 (OK do proprietário), FT-63, FT-67; notas de roteiro e de `dev:start` FT-65, FT-66 |

Ordem de dependência no escopo: primeiro as fatias iniciais da OPS-24, depois a OPS-23; o restante é independente e segue a ordem do quadro.

## 4. Pendências do proprietário

- **OW-18:** antes de transmitir com a cena de produção, trocar a fonte "Nome da fila" pelo novo link do widget (links nunca são escritos na documentação).
- **Tag e release:** a `v0.4.0-916b385-beta` foi publicada como pre-release em 2026-12-24; cada nova tag/release continua reservada ao proprietário.
- Sessões de aceitação nativa no Windows/macOS (o proprietário as fornecerá depois).
- Aceitação da FND-9 e decisões do proprietário sobre a OPS-14 (story Ready) (veja a seção 2).
- ~~Desativar o workflow do GitHub Project "Close issues when status changes".~~ Desnecessário desde 2026-12-23: o quadro é o Linear ([linear-tracking](process/linear-tracking.md)).

## 5. Riscos

- **Cota e faixas:** execução por faixas (até 3 de leitura e 1 de escrita; uma segunda faixa de escrita só com conjuntos disjuntos, nenhum arquivo quente e worktree própria se as duas mexem em código; recursos exclusivos um de cada vez; "multi-agents off" força a série). Um pull request por pacote, validado pelo CI. Planeje por pacote, não por fatia. (Substitui a regra anterior "um agente por vez", 2026-11-14.)
- **Plataformas sem prova:** Windows, macOS e cancelamento de produção na Twitch ainda não têm evidência; as afirmações ficam limitadas ao que rodou.
- **Histórico denso:** a evidência longa fica nas stories e no [arquivo](archive/stories-history.md); mantenha esta página e o [índice de stories](stories.md) curtos.
- **Estabilidade de testes:** casos instáveis do Chromium estão como itens TS (veja a seção 3).

## 6. Regras de proteção

- Sem merge de PR, tag, release, bump para rc/stable nem operação financeira ao vivo sem a autorização que as regras do repositório exigem.
- Mudanças voltadas à pessoa usuária passam pelo `@ux-design-expert` (mínimo 9,0/10); mudanças de banco pelo `@data-engineer`; o CI do GitHub Actions valida cada pull request e o `@qa` revisa os que têm código, testes ou workflows (proprietário, 2026-12-24).
- Registre o trabalho na story responsável nos dois idiomas.
