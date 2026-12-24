# Ações no quadro do Linear (para o `@devops`)

[English](../../process/linear-board-actions.md)

**Data:** 2026-12-24. **Autoria:** `@sm`, sobre o [plano de entrega](delivery-plan.md) do `@architect`. **Base:** leitura dos 107 cards abertos do time `RAI` em 2026-12-24. Documento operacional.

## Regras de aplicação

1. Reler o card antes de escrever. Se o proprietário mudou estado, prioridade, pai, texto ou caixa depois desta leitura, **vale a mudança dele**: não sobrescrever, avisar.
2. Não marcar, desmarcar nem apagar caixas de `## Decisões do dono`. Ao fechar ou cancelar um card com ação sem marca, copiar a referência para o card que recebe o trabalho.
3. Cada fechamento leva a evidência na descrição (sem comentário). Se a evidência não conferir na `main`, não fechar.
4. Ordem: (a) mover as sobras; (b) mudar pais; (c) fechar, unir e cancelar; (d) fases RAI-6 e RAI-10; (e) prioridade, estado, linhas `**Bloqueado:**` e relações.
5. "Sem mudança" na coluna significa manter o valor atual.
6. RAI-161 já saiu dos abertos; nada a fazer.

## Fechar, unir e cancelar (27)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-1 | Get familiar with Linear | Todo → Canceled | sem | sem | **Cancelar:** card de apresentação do Linear, sem conteúdo do projeto. |
| RAI-6 | Fase: OPS-22 Recuperação financeira | In Progress → Done | sem | - | **Fechar por último**, depois de RAI-24, 31, 40, 81, 82 fechados e RAI-83, 84, 132 movidos para outra fase. |
| RAI-10 | Fase: OPS-20 Elegibilidade de devolução | Backlog → Canceled | sem | - | **Cancelar** depois de RAI-106 a 109: a fase fica sem trabalho. |
| RAI-22 | OPS-15/FT-21 — D-1: normalizar a confirmação de !<fila>… | In Review → Done | Alta | RAI-5 | **Fechar.** PR #101 (`214db00`), `parser.mjs:18`. A verificação ao vivo A-07 continua sem marca: citar na descrição da RAI-132 antes de fechar. |
| RAI-23 | OPS-15/FT-22 — D-2: posição da chamada ((posição ?)) via… | In Review → Done | Alta | RAI-5 | **Fechar.** PR #101 (`e01fce3`), `queue-routes.mjs:801`. |
| RAI-24 | OPS-22 — Recuperar o estado financeiro unknown e concluir… | In Progress → Done | Alta | RAI-6 | **Fechar.** Fatias no PR #101, gate 9,2; o proprietário permitiu Concluído sem teste ao vivo (`OPS-22/story.md:33`). O teste A-06 continua sem marca: citar na RAI-132 antes de fechar. |
| RAI-31 | OPS: Diagnosticar reconciliação e tornar operações Twitch… | Backlog → Done | Alta | RAI-6 | **Fechar.** Incorporado à OPS-22 por decisão do proprietário (está na descrição; `backlog-inventory.md:78`). |
| RAI-40 | OPS-22/FT-25 — Retry limitado (6), re-verificação só… | Backlog → Done | Alta | RAI-6 | **Fechar.** PR #101 (`81c6e36`), `financial-worker.mjs:40`. |
| RAI-41 | OPS-15/FT-23 — D-3/D-4: navegação e mensagens ao criar ou… | Backlog → Done | Alta | RAI-5 | **Fechar.** PR #101 (`a364357`). |
| RAI-48 | TS-17 — Job de CI que roda os 12 scripts *-browser-only… | Backlog → Duplicate | Média | RAI-13 | **Duplicado de RAI-49** (mesmo trabalho, `OPS-30/story.md:9`). |
| RAI-71 | FT-62 — Achado de UX N-2: acrescentar sombra de texto ou… | Backlog → Done | Média | RAI-3 | **Fechar.** `overlay.css:39-48`; contraste 7,11:1 a 21:1 no OBS nativo (gate G1, seção 2.1). |
| RAI-72 | FT-64 — Achado de UX N-4: verificar um build de produção… | Backlog → Done | Média | RAI-3 | **Fechar só após o `@po` confirmar.** Sem selo de desenvolvimento no OBS (gate G1, seção 2.2). O critério também pede AC-W-1..5: antes de fechar, passar para a RAI-125 o que não foi provado (inclui confiança TLS). |
| RAI-74 | TS-23 — Executar o AC-W-3 do runbook da OPS-25: reiniciar… | Backlog → Done | Média | RAI-3 | **Fechar.** Reinício da API no mesmo banco, widget recuperou (gate G1, seção 2.2). Passar para a RAI-125 o reinício pelo Compose visto do OBS. |
| RAI-78 | FT-71 — OPS-31 fatia a: avisos de chat (entrada, fim de… | Backlog → Done | Média | RAI-8 | **Fechar.** PR #135 (`b963034`). |
| RAI-79 | FT-72 — OPS-31 fatia b: não compareceu, pular e reordenar… | Backlog → Done | Média | RAI-8 | **Fechar.** PR #137, #156, #157. Passar para a RAI-83 a parte "perguntar ao streamer" do AC 20. |
| RAI-80 | FT-73 — OPS-31 fatia c: "próximo" no widget da conta do OBS | Backlog → Done | Média | RAI-8 | **Fechar.** PR #139 (`58e9b38`). Passar para a RAI-85 a prova no OBS nativo. |
| RAI-81 | FT-74 — OPS-31 fatia d: configuração settlement por fila… | Backlog → Done | Média | RAI-6 | **Fechar.** PR #140 e #141. |
| RAI-82 | FT-75 — OPS-31 fatia e: consulta de grupo, escopos… | Backlog → Done | Média | RAI-6 | **Fechar.** PR #142, `group-lookup.mjs:22`. Passar para a RAI-83 o AC 12. |
| RAI-106 | OPS-20 — Permitir que a pessoa streamer escolha quem tem… | Backlog → Canceled | Média | RAI-10 | **Cancelar.** OPS-20 substituída pela OPS-31 (decisão D-31-9, `OPS-31/architect-design.md:212-232`). Antes, passar para a RAI-85 os três testes ao vivo da ação A-04 (caixa preservada). Regra a manter no P7: com devolução desligada, remoção normal deixa o resgate pendente. |
| RAI-107 | FT-18 — OPS-20 fatia 1: migração, avaliador puro,… | Backlog → Canceled | Média | RAI-10 | **Cancelar.** OPS-20 substituída pela OPS-31 (decisão D-31-9, `OPS-31/architect-design.md:212-232`). |
| RAI-108 | FT-19 — OPS-20 fatia 2: porta de status de inscrito,… | Backlog → Canceled | Média | RAI-10 | **Cancelar.** OPS-20 substituída pela OPS-31 (decisão D-31-9, `OPS-31/architect-design.md:212-232`). |
| RAI-109 | FT-20 — OPS-20 fatia 3: override e "marcar como atendido"… | Backlog → Canceled | Média | RAI-10 | **Cancelar.** OPS-20 substituída pela OPS-31 (decisão D-31-9, `OPS-31/architect-design.md:212-232`). |
| RAI-127 | Decisões do dono (issue índice) | Todo → Done | Alta | RAI-7 | **Fechar.** Decisões registradas em `recorded-project-decisions.md:16-20` (D-15 resolvida sem ação). Não mexer nas caixas. |
| RAI-140 | Regressões: chamada de fila, overlay de conta e permissões | Backlog → Duplicate | sem | sem | **Duplicado de RAI-125** (`backlog-inventory.md:89`). Antes, copiar para a RAI-125 a reprodução da tela preta e citar a ação A-02 (caixa sem marca, preservada). |
| RAI-143 | OPS-15/FT-07 — Prova em runtime de catálogo de comunidade… | Backlog → Done | sem | sem → RAI-5 | **Fechar só após o `@po` confirmar.** `2f854c7` na `main`; `compose-runtime.test.js:520-603`; marcado em `OPS-15/story.md:184`. Gates do card ainda sem marca. |
| RAI-148 | OPS-31/FT-90 (P6b) — Sessão de live por EventSub,… | Backlog → Done | sem | sem → RAI-8 | **Fechar.** PR #158 (`87b10c7`). Passar para a RAI-85 a execução ao vivo C. |
| RAI-159 | Medir o contraste 4,5:1 da coluna destacada na página… | In Progress → In Review → Done | sem | sem → RAI-5 | **In Review agora** (PR #225 aberto, CI verde; contraste 15,28:1). **Done** só depois do merge. |

## Onda 1: terminar o que está aberto (6)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-42 | FT-44 — Timeout e AbortSignal nas requisições de LEITURA… | Backlog | Média | RAI-12 | **Não fechar.** Código em `main` (`71dc6ed`), mas a conferência do `@devops` de 2026-12-23 pede a nota do `@ux-design-expert` (≥ 9,0) para o texto novo. Próximo passo: essa revisão. |
| RAI-151 | GV — Regras de governança pendentes (GV-02, GV-03, GV-05,… | Todo | Média → Baixa | sem → RAI-7 | Juntar à reescrita de governança em curso. |
| RAI-152 | Chat (CH-5, CH-6): limite e aviso no reenvio da chamada… | Backlog → Todo | sem → Média | sem → RAI-8 | Todo: o limite de repetição já entrou (PR #222); falta mostrar a recusa no painel (plano de UX ≥ 9,0). |
| RAI-160 | Instalador sem opção Parar | Backlog → Todo | sem → Alta | sem → RAI-11 | Todo enquanto o plano de UX anda. |
| RAI-162 | Menu do painel sem conexão com a Twitch | Backlog → Todo | sem → Alta | sem → RAI-5 | Todo. Relação: `blocks` RAI-39 (mesma estrutura do painel). |
| RAI-163 | Catálogo da chamada: teste por comportamento e logger à… | Backlog → Todo | sem → Média | sem → RAI-8 | Pai e prioridade. |

## Onda 2: devolução de pontos (3)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-77 | OPS-31 — Fila natural e devolução de pontos do canal por… | Todo | Média → Urgente | RAI-8 | **Antes do P7:** `@po` e `@architect` incluem o requisito do proprietário de 2026-12-24 (devolução: não devolve / automática / **manual** por fila). Faltam também parecer do `@data-engineer` e a nota do plano de UX v2 marcados. Não tocar nas caixas. |
| RAI-83 | FT-76 — OPS-31 fatia f: devolução ao terminar o atendimento | Backlog | Média → Urgente | RAI-6 → RAI-8 | Mover para a fase de chat (OPS-31). Bloqueado: `**Bloqueado:** falta desenhar a devolução manual por fila; desbloqueia: @po e @architect; desde 2026-12-24`. |
| RAI-84 | FT-77 — OPS-31 fatia g: estado "verificar grupo" no painel | Backlog | Média → Urgente | RAI-6 → RAI-8 | Mover para a fase de chat. Mesmo pacote e mesmo bloqueio da RAI-83. |

## Onda 3: qualidade e segurança (em paralelo à onda 2) (12)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-37 | OPS-15/FT-06 — Rastreabilidade rota/ação no inventário de… | In Progress | Alta | RAI-5 | Completar as provas de navegador que faltam. |
| RAI-45 | OPS-27 — Guarda automática contra vazamento de dados… | Todo | Alta | RAI-13 | Story mãe; fecha com 46 e 47. |
| RAI-46 | FT-45 — OPS-27 fatia 1: núcleo da verificação (função… | In Progress | Alta | RAI-13 | Falta hook e ativação (núcleo no PR #195). |
| RAI-47 | FT-46 — OPS-27 fatia 2: job de CI em pull requests,… | Backlog | Alta | RAI-13 | Relação `blocked-by` RAI-46. |
| RAI-49 | OPS-30 — Job de CI para os scripts E2E de navegador | Backlog | Média | RAI-13 | Story mãe. |
| RAI-50 | FT-51 — OPS-30 fatia 1: job de CI para os scripts… | Backlog | Média | RAI-13 | Falha plantada e tempo registrado. |
| RAI-51 | FT-52 — OPS-30 fatia 2: prova de estabilidade e a… | In Progress | Média | RAI-13 | Falta artefato de falha; depende da RAI-50 (`blocked-by`). |
| RAI-53 | FT-49 — OPS-29 fatia 1: clone limpo e fluxo de primeiro… | Backlog | Média | RAI-13 | Começa depois da RAI-160 (`blocked-by`). |
| RAI-56 | FT-47 — OPS-28 fatia 1: regras de SQL cru, execução… | Backlog | Média | RAI-13 | Depois da RAI-46 (`blocked-by`). |
| RAI-69 | TS-21 — Definir queue: max nos workflows do GitHub e… | Backlog | Média → Baixa | RAI-13 | **Não fechar.** `queue: max` e `actionlint` estão na `main`, mas não há registro da chave errada plantada deixando o CI vermelho (critério). Fazer a prova e fechar. |
| RAI-73 | TS-22 — Estabilizar compose-runtime.test.js:1022 (M-2b):… | Backlog | Média → Baixa | RAI-13 | **Não fechar.** O critério pede 10 execuções isoladas e 3 `npm test` completos verdes; o gate G1 registrou só 2 completos e 1 direcionado. Fechar quando houver a evidência. |
| RAI-111 | DOC-3: Auditoria completa da consistência documental e… | In Progress | Alta → Média | RAI-4 | Auditoria parcial; segue. |

## Onda 4: sessões reais e beta (11)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-18 | OPS-19 — Confirmar recompensa Twitch ao iniciar atendimento | In Progress → Backlog | Alta | RAI-3 | `**Bloqueado:** ver a confirmação na Twitch real; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-19 | OW-03 — Browser Source nativa do OBS na máquina do… | Todo → Backlog | Alta | RAI-3 | `**Bloqueado:** sessão de OBS e Twitch depois do P7; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-35 | OPS-15: Refatorar o painel local e o overlay OBS para… | In Progress | Urgente | RAI-5 | Story mãe do painel. Fecha por último (depois de FT-01, FT-06 e sessões). |
| RAI-75 | TS-26 — Executar o AC-W-6 (cenas escura e clara,… | Backlog | Média → Baixa | RAI-3 | `**Bloqueado:** faltam os passos do checklist de celular e a sessão; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-76 | TS-27 — Testar a rejeição de um resgate pelo criador na… | Backlog | Média | RAI-3 | `**Bloqueado:** sessão Twitch depois do P7; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-85 | FT-78 — OPS-31 fatia h: testes em canal real (seis itens… | Backlog | Média → Alta | RAI-13 | Relação `blocked-by` RAI-83 e RAI-84. Recebe sobras de RAI-80, 106 e 148. |
| RAI-96 | FND-9: Modos de fila local e com Custom Reward conforme… | Backlog | Alta → Média | RAI-3 | Só falta o aceite (A-03, caixa preservada). `**Bloqueado:** aguarda sessões de Windows e Twitch; desbloqueia: proprietário; desde 2026-12-24`. Confirmar se o recorte pós OPS-24 ainda vale. |
| RAI-97 | OW-01 — Ciclo de vida do instalador no Windows com Docker… | Todo | Alta | RAI-5 | **Pode começar já** (kit em `OPS-15/windows-validation-kit.md`). Ação do proprietário. |
| RAI-125 | OPS-25 — Validar o widget da conta no overlay do painel Next | Backlog | Média | RAI-3 | Recebe as sobras de RAI-72, 74 e 140. `**Bloqueado:** confiança TLS no OBS e sessão real; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-131 | TS-24 — Sonda ao vivo do !fila ping: script que amostra o… | In Progress → Backlog | Baixa → Média | RAI-13 | `**Bloqueado:** sessão Twitch; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-132 | TS-25 — Checagem ao vivo do cancelamento bem-sucedido da… | Backlog | Baixa → Alta | RAI-6 → RAI-3 | Mover da fase OPS-22 (que será fechada) para Estabilização; receber A-06 e A-07. `**Bloqueado:** sessão Twitch; desbloqueia: proprietário; desde 2026-12-24`. |

## Onda 5: erros claros e instalação conferida (6)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-34 | FT-11 — OPS-21 fatia 1: Códigos de sessão e idempotência,… | Backlog | Alta | RAI-9 | Relação `blocked-by` RAI-83. |
| RAI-52 | OPS-29 — Instalação limpa no CI | Backlog | Média | RAI-13 | Story mãe. |
| RAI-54 | FT-50 — OPS-29 fatia 2: primeiro uso em diretório limpo… | Backlog | Média | RAI-13 | Depois da RAI-53. |
| RAI-55 | OPS-28 — Regras de varredura estática | Backlog | Média | RAI-13 | Story mãe. |
| RAI-57 | FT-48 — OPS-28 fatia 2: regras de segredos em código,… | Backlog | Média | RAI-13 | Depois da RAI-56. |
| RAI-126 | OPS-26 — Comandos de sistema do chat: ping com a latência… | Backlog | Média | RAI-8 | Cabe em vaga livre. |

## Onda 6: base de TypeScript (4)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-116 | OPS-24 — Converter o backend para TypeScript e migrar o… | Todo | Média | RAI-14 | Story mãe. |
| RAI-117 | FT-30 — Fatia TS-0 da OPS-24: ferramentas (flags e… | Backlog | Média | RAI-14 | Sozinha: nenhuma outra branch de código aberta. |
| RAI-118 | FT-31 — Fatia TS-1 da OPS-24: twitch/* (11 arquivos,… | Backlog | Média | RAI-14 | Depois da RAI-117 (`blocked-by`). |
| RAI-119 | FT-32 — Fatia TS-2 da OPS-24: outbox/* (5 workers) estrito | Backlog | Média | RAI-14 | Depois da RAI-117 (`blocked-by`). |

## Onda 7: tempo real e acabamento (4)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-32 | OPS-23 — Atualização em tempo real do painel (SSE) e… | Todo → Backlog | Alta → Média | RAI-12 | Story mãe; espera a base de TypeScript (OD-24-3). `**Bloqueado:** espera TS-0 e TS-2; desbloqueia: RAI-117 e RAI-119; desde 2026-12-24`. |
| RAI-36 | OPS-15/FT-01 — Polimento das páginas do painel Next rumo… | Todo → Backlog | Urgente → Média | RAI-5 | Navegação depois da RAI-39. D-08 já marcada (A); A-05 preservada. |
| RAI-38 | FT-27 — Fatia 1 da OPS-23: backend SSE (stream de eventos… | Backlog | Alta → Média | RAI-12 | Relação `blocked-by` RAI-117 e RAI-119. |
| RAI-39 | FT-28 — Fatia 2 da OPS-23: provider do painel… | Backlog | Alta → Média | RAI-12 | Relação `blocked-by` RAI-38 e RAI-162. |

## Onda 8: contrato, tipos e documentação (11)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-16 | OPS-21 — Endurecer o contrato da API do painel:… | Backlog | Alta → Média | RAI-9 | Story mãe. D-09, D-10 e D-11 sem marca: D-09 e D-11 perderam a premissa (painel antigo removido); o `@po` atualiza o texto, sem tocar nas caixas. |
| RAI-86 | FT-13 — OPS-21 fatia 3: Recuperação de sessão no cliente… | Backlog | Média | RAI-9 | Depois da RAI-34 e RAI-87. |
| RAI-87 | FT-14 — OPS-21 fatia 4: Máquina de estados de… | Backlog | Média | RAI-9 | Depois da RAI-34. |
| RAI-105 | FT-17 — OPS-21 fatia 7: Remover o campo legado error | Backlog | Baixa | RAI-9 | Último: depois de todos os códigos de erro. |
| RAI-114 | DOC-2: Capturas de tela bilíngues do produto | Backlog | Baixa | RAI-4 | Depois de RAI-39 e RAI-36. |
| RAI-120 | FT-33 — Fatia TS-3 da OPS-24: rotas de http/* estritas… | Backlog | Média | RAI-14 | Depois de RAI-34 e RAI-38. |
| RAI-121 | FT-34 — Fatia TS-4 da OPS-24: queue-repository (2.460… | Backlog | Média | RAI-14 | Depois de RAI-83 e RAI-87. |
| RAI-122 | FT-35 — Fatia TS-5 da OPS-24: domain/, commands/,… | Backlog | Média | RAI-14 | Depois de RAI-118 a 121. |
| RAI-123 | ROADMAP — Documentação e chat (DOC-2, DOC-3, OPS-14, OPS-17) | Backlog | Média → Baixa | RAI-4 | Story mãe; OPS-14 e OPS-17 concluídas. |
| RAI-124 | TS-16 — Tipar o JSX do painel Next e devolvê-lo ao… | Backlog | Média | RAI-14 | Depois de RAI-39 e RAI-117. |
| RAI-147 | OPS-34 — Checagem de tipos dos arquivos de teste (tests/)… | Backlog | sem → Baixa | sem → RAI-14 | Pai e prioridade. |

## Onda 9: calendário e mais jogos (9)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-88 | OPS-32 — Calendário de ciclos da fila: reinício… | Backlog | Média → Baixa | RAI-8 | Story mãe. OD-32-1 sem marca: a `0.4.0-beta` já saiu, então a pergunta venceu (ficou depois); `@po` anota, sem marcar. A-01 preservada. |
| RAI-89 | FT-79 — OPS-32 fatia a: catálogo versionado de jogos,… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-90 | FT-80 — OPS-32 fatia b: seleção de jogo e servidor e… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-91 | FT-81 — OPS-32 fatia c: reinício automático e o estado… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-92 | FT-82 — OPS-32 fatia d: guia "Filas antigas" e a retenção… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-93 | FT-83 — OPS-32 fatia e: política padrão nas Configurações… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-94 | FT-84 — OPS-32 fatia f: cancelamentos em lote no fim da… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-95 | FT-85 — OPS-32 fatia g: testes em canal real (quatro… | Backlog | Média → Baixa | RAI-8 | Depois do P7 e do plano de mais jogos; ordem 89, 90, 92, 91, 93, 94, 95. |
| RAI-139 | chore(product): broaden the queue bot beyond Genshin… | Backlog → Todo | Baixa | RAI-4 → RAI-8 | Confirmado pelo proprietário (OD-BROAD-1). OD-BROAD-2 e 3 abertas: `**Aguardando decisão:** OD-BROAD-2 (prioridade) e OD-BROAD-3 (nome)`. Mover para a fase de produto. |

## Onda 10: atualizações e versão candidata (4)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-98 | OW-07 — macOS segue não validado (MAC-01): aceitar… | Backlog | Baixa | RAI-5 | `**Bloqueado:** falta um computador Mac; necessário antes da rc; desbloqueia: proprietário; desde 2026-12-24`. |
| RAI-115 | OPS-12: Planejar UX do instalador para a fase RC | Backlog | Baixa | RAI-11 | Só quando a rc começar. |
| RAI-138 | chore(deps): plan Node 26, Prisma 7 and Dependabot upgrades | Backlog | Baixa | RAI-7 | Node aqui; Prisma passa para a RAI-149. PR #124 aberto. |
| RAI-149 | chore(deps): pesquisar e planejar o upgrade para o Prisma 8 | Backlog | Baixa | sem → RAI-7 | Depois da RAI-116. PR #127 e #128 esperam. |

## Agrupadores de fase (10)

| Card | Assunto | Estado | Prioridade | Pai | Ação |
|---|---|---|---|---|---|
| RAI-3 | Fase: Estabilização | In Progress | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-4 | Fase: Documentação | Backlog | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-5 | Fase: OPS-15 Migração Next | In Progress | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-7 | Fase: Governança | Todo | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-8 | Fase: Chat e mensagens | Todo | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-9 | Fase: OPS-21 Contrato da API | Backlog | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-11 | Fase: Instalador | Backlog | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-12 | Fase: OPS-23 Tempo real | Todo | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-13 | Fase: Qualidade e testes | In Progress | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
| RAI-14 | Fase: OPS-24 TypeScript e Biome | Todo | sem | - | Manter como agrupador de fase. Sem mudança; só fecha quando não houver filho aberto. |
