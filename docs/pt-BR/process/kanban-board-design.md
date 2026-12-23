# Desenho do quadro Kanban (GitHub Project #5)

[English](../../process/kanban-board-design.md)

> **Substituído em 2026-12-23 (decisão do proprietário):** o Linear substitui o GitHub Project #5 e as GitHub Issues. Este documento é histórico; não o aplique no GitHub. Regras atuais: [linear-tracking](linear-tracking.md).

**Data:** 2026-10-24. **Autor:** `@sm` (River). **Branch:** `feat/ops-15-next-panel`. **Escopo:** desenho apenas. Nada foi criado nem editado no GitHub; nenhuma story, issue ou o inventário foi alterado. O `@devops` aplica o desenho no GitHub; o `@sm` organiza; o `@devops` mantém atualizado.

**Atualização 2026-10-27 (`@sm`):** o desenho agora reflete os 12 itens acrescentados ao [inventário](backlog-inventory.md) (ST-15, ST-16, FT-21..FT-29, OW-16): novas opções de Fase OPS-22 e OPS-23, 12 issues novas a criar agora, 33 vínculos nativos quando tudo existir, 87 cards. Nada foi criado nem editado no GitHub.

**Atualização 2026-10-27, segunda (`@sm`):** mais 7 itens do [inventário](backlog-inventory.md) (ST-17 = OPS-24 e suas fatias FT-30..FT-35: backend para TypeScript e ESLint para Biome): nova opção de Fase "OPS-24 TypeScript e Biome", mais 1 issue a criar agora (13 no total), mais 6 vínculos nativos (39 quando tudo existir), Ordem estendida até o passo 16, 94 cards. Nada foi criado nem editado no GitHub.

**Atualização 2026-10-27, terceira (`@sm`):** após o GO do `@po` na OPS-22/23/24 e as issues criadas pelo `@devops`: os cards ST-15, ST-16, ST-17 passam a mostrar #80, #81, #91 e Situação Pronto; a FT-24 mostra #82 e Pronto; FT-21 e FT-22 mostram #89 e #90 (as issues existem; o rótulo "issue nova (agora)" não vale mais). Contagem de cards: 95 (um rascunho acrescentado depois, FT-36 "cancelar exclusão pendente", decisão do proprietário 2026-10-27; 26 issues + 67 rascunhos + 2 legados); fora isso mudaram apenas Situação, Etapa e o texto do próximo passo. FT-21 e FT-22 rodam em sequência após a FT-24. O `@devops` sincroniza os campos do Project a partir destas linhas. Nada foi criado nem editado no GitHub por esta mudança.

**Atualização 2026-10-27, quarta (`@sm`):** 7 cards rascunho acrescentados para as ondas do cutover incremental da OPS-15 (FT-37..FT-43; plano em [cutover-plan](../stories/OPS-15/cutover-plan.md)), todos na Fase "OPS-15 Migração Next": FT-37 (onda 0) Em revisão, FT-38 (onda 1) Pronto, FT-39..FT-43 Bloqueado. A Ordem usa subpassos decimais para que a sequência 0, 1, 3, 2, 5, ports da TS-10, 4, 6 fique exata (FT-37 = 4.1, FT-38 = 4.2, FT-39 = 4.3, FT-40 = 5, FT-41 = 5.1, FT-42 = 8.1, FT-43 = 8.2). Cards existentes são ligados, não duplicados (FT-05 e TS-04 rodam na FT-40; TS-01 e o script da FT-04 na FT-37; os aliases da FT-04 na FT-39; TS-12 na FT-42; a TS-10 bloqueia a FT-42). A OW-09 virou Concluído (decidida em 2026-10-27). Cards: 102 (26 issues + 74 rascunhos + 2 legados). Nada foi criado nem editado no GitHub por esta mudança.

**Entradas:** [inventário](backlog-inventory.md) (IDs ST/FT/GV/TS/OW), [pesquisa do @analyst](kanban-research.md), `.claude/rules/story-lifecycle.md`, e `gh issue list` somente leitura em 2026-10-24.

**Decisões do proprietário (2026-10-24):** o quadro é o Project **#5** "SubaruShogun GI Twitch Bot — Planejamento" (owner `gustavo8000br`), reaproveitado e já vinculado ao repositório. Hoje tem só o campo `Status` padrão (Todo/In Progress/Done) e 4 itens (#17 Done, #18 Done, #19 In Progress, #48 Todo). O modelo de campos segue a estrutura indicada pelo proprietário: seleção única **Situação**, **Área**, **Fase**, **Responsável** e **Prioridade**; as opções de Área, Fase e Responsável abaixo foram definidas para este projeto. O repositório é a fonte da verdade; o quadro é um espelho.

Os valores do quadro ficam em português do Brasil porque o quadro é do proprietário.

## 1. Campos do Project #5

### 1.1 Status padrão × Situação (recomendação)

**Usar um único campo de situação:** renomear o campo padrão `Status` para **Situação** e trocar suas opções pelas do ciclo AIOX. Motivo: os workflows nativos (definir ao adicionar, item fechado, PR integrada) operam sobre o campo `Status` padrão; um segundo campo "Situação" deixaria o quadro e os workflows em campos diferentes e geraria duas verdades. Renomear e editar opções é feito uma vez na interface web (a pesquisa não confirmou isso pela CLI antiga; o `gh` atual é 2.103.2, mas a edição de opções pela CLI continua não verificada). Depois de renomear, o `@devops` confere que os workflows nativos continuam apontando para o campo.

| Opção de Situação | Status da story (`story-lifecycle.md`) | Quando usar |
|---|---|---|
| Backlog | Backlog / Planned / sem story | Sem story ou story ainda não em Draft |
| Rascunho | Draft | Story em rascunho ou refinamento, antes da validação do `@po` |
| Aguardando decisão | (qualquer) | O próximo passo é uma decisão do proprietário |
| Pronto | Ready | `@po` GO, issue existente e gates de planejamento concluídos; no caso de fatias e ações, pode começar agora |
| Em andamento | InProgress | Implementação ou gate em curso |
| Em revisão | InReview | Pronta para gate `@qa` ou aceite do proprietário |
| Bloqueado | (qualquer) | O próximo passo é impossível agora por dependência; "Depende de" diz qual |
| Concluído | Done | Depois de PR integrada, com veredito `@qa` registrado (regra GV-04) |

Regras: `Aguardando decisão` e `Bloqueado` sobrepõem o status da story, que continua no próprio arquivo da story. Item cujo próximo passo ainda é executável (ex.: planejar enquanto uma dependência não terminou) fica no status da story, não em `Bloqueado`.

Workflows nativos: ligar "Item adicionado → Situação = Backlog", "Item fechado → Concluído" e "PR integrada → Concluído"; **desligar "Close issues on status change"** (só o `@devops` fecha issues, de forma deliberada); manter auto-add apenas com filtro `is:issue is:open` do repositório (PR não vira card; aparece como PR vinculada). Issue fechada como "não planejada" deve ser movida à mão.

### 1.2 Campos e opções

Teto do GitHub: 50 campos. Este desenho usa 15 personalizados.

| # | Campo | Tipo | Opções / formato | Quem escreve | Justificativa (1 linha) |
|---|---|---|---|---|---|
| 1 | **Situação** (o `Status` renomeado) | Seleção única | Backlog; Rascunho; Aguardando decisão; Pronto; Em andamento; Em revisão; Bloqueado; Concluído | `@devops` | Coluna do quadro e ponte com o ciclo da story |
| 2 | **Fase** | Seleção única | OPS-15 Migração Next; Estabilização; OPS-21 Contrato da API; OPS-22 Recuperação financeira; OPS-23 Tempo real; OPS-24 TypeScript e Biome; OPS-20 Elegibilidade de devolução; Chat e mensagens; Documentação; Instalador; Governança; Qualidade e testes | `@sm` | Agrupa por linha de entrega (derivada do inventário e da ordem do roadmap) |
| 3 | **Prioridade** | Seleção única | P0 (caminho crítico agora); P1 (antes do corte); P2 (acompanhamento aprovado); P3 (condicionado/baixo valor) | `@sm` | Critérios do inventário; pedido do proprietário |
| 4 | **Dificuldade** | Seleção única | P (até meio dia); M (1-3 dias); G (várias fatias/gates); GG (COMPLEXA, score >= 16) | `@sm` | Esforço restante; nome pedido pelo proprietário (equivale ao "Tamanho" da pesquisa) |
| 5 | **Responsável** | Seleção única | @sm; @po; @dev; @qa; @devops; @architect; @data-engineer; @ux-design-expert; @analyst; Proprietário | `@devops` (a partir da story/handoff) | Quem faz o PRÓXIMO passo; o campo nativo Assignees é de pessoa e não serve para agentes |
| 6 | **Área** | Seleção única | Painel Next; API; Banco de dados; Overlay/OBS; Twitch/worker; Infra/CI; Docs/processo | `@sm` | Onde o trabalho acontece no produto; filtra por especialista |
| 7 | **Tipo** | Seleção única | História; Fatia; Governança; Teste; Ação do proprietário | `@sm` | Rascunhos não têm labels; distingue o que é story do que é tarefa |
| 8 | **Gate atual** | Seleção única | Nenhum; Planejamento @po; Planejamento @ux; Planejamento @architect; Planejamento @data-engineer; Plano de testes @qa; Implementação @dev; Gate @qa; Aceite do proprietário; Commit/PR @devops | `@devops` | Responde "em que portão está" sem abrir a story |
| 9 | **Próximo passo** | Texto | Uma frase, imperativa | `@devops` | A linha de raciocínio que o proprietário perde; vem do handoff/story |
| 10 | **Por quê / decisão** | Texto | Uma frase + link para a decisão (story, auditoria, handoff) | `@sm` escreve, `@devops` publica | Guarda o motivo e a decisão sem repetir a story |
| 11 | **Evidência** | Texto | Links para o último veredito `@qa`, nota de pesquisa e PR | `@devops` | Prova do estado atual; separa evidência de afirmação |
| 12 | **Story** | Texto | Caminho `docs/stories/<ID>/story.md` (ou "sem story") | `@sm` | Aponta para a fonte da verdade em vez de copiá-la |
| 13 | **Depende de** | Texto | IDs do inventário e #issues, separados por vírgula | `@sm` | Dependências de rascunhos e itens sem issue; para issues, usar também o vínculo nativo "bloqueada por" |
| 14 | **Ordem** | Número | Passo da ordem recomendada (1-16 mais subpassos decimais 4.1 a 8.2 para as ondas do cutover, inventário seção 2); desempate por Prioridade e ID | `@sm` | Ordena a execução dentro da prioridade |
| 15 | **Atualizado em** | Data | AAAA-MM-DD da última sincronização | `@devops` | Mostra quão velho é o espelho |

**Cortados por redundância com campos nativos:** Parent issue e Sub-issues progress (hierarquia, seção 3), Linked pull requests (automático), Labels (`bug`/`enhancement`/`documentation`/`accessibility` já existem na issue), Milestone (não usado no repositório), Assignees e Repository (nativos), campo "Tamanho" (é a Dificuldade), campo "Iteração" (não há sprints) e um campo próprio de bloqueio (vira a opção Bloqueado + "Depende de").

Para campos de texto: uma linha mais links (limite de tamanho do campo não verificado).

**Atualização 2026-10-27, quinta (`@sm`):** 6 cards acrescentados (ST-18, ST-19, GV-13 = issue #94, TS-13, TS-14, OW-17), ST-04 passou para Rascunho (P2) e a ST-07 (#74) passou para baixo da OPS-22; as decisões resolvidas estão na seção 7.1. Cards: 108 (27 issues + 79 rascunhos + 2 legados). Nada foi criado nem editado no GitHub por esta mudança.

**Atualização 2026-10-28 (`@sm`):** 1 card acrescentado, **TS-15** (teste instável de exclusão de fila no Chromium, achado M-1; Situação Backlog, P2, Ordem 11, Fase Qualidade e testes). Cards: 109 (27 issues + 80 rascunhos + 2 legados); 107 IDs do inventário. Texto da ST-04 alinhado à story OPS-13 (ela continua "Pronta para revisão"; o card está em Rascunho apenas porque a validação está pendente); a ST-06 (#65) registra a decisão pendente do proprietário sobre a story OPS-14 ausente. Nada foi criado nem editado no GitHub por esta mudança.

**Atualização 2026-10-30 (`@sm`):** fusões aprovadas pelo proprietário e três itens novos. **Lote A:** OPS-22 em um único ciclo (a FT-25 #98 absorve a FT-26 #99 e a FT-36 #100; a FT-23 viaja no mesmo ciclo e divide um plano de UX com a FT-36); FT-05 (#85) e FT-07 (#87) dobradas na FT-40 (#96), a FT-07 sujeita à confirmação do `@po`; FT-08 na FT-02 (#84, #88); FT-03 na FT-06 (um ciclo de testes); OPS-21 em 3 ciclos após o `@architect` (FT-12 na FT-11, FT-16 na FT-13, FT-15 na FT-14; FT-17 à parte); FT-29 na FT-28; ST-08 (OPS-16, #72) na ST-06 (OPS-14, #65); ST-04 na ST-18 (a #57 vira acompanhamento da OPS-25). **Lote B:** TS-03, TS-05, TS-06, TS-09 e GV-09 na TS-02; TS-08 e TS-11 na TS-07; TS-10 e TS-12 viajam com a FT-42; TS-13 e TS-14 na ST-19 (OPS-26); GV-02..GV-08 e GV-10..GV-12 na GV-01 (uma passada de regras); ações do proprietário em 4 listas (Windows OW-01; OBS e Twitch reais OW-03; macOS OW-07; decisões OW-10) e OW-08 e OW-09 arquivadas. Não fundidas: FT-30..FT-35 e as ondas 5, 4 e 6 do cutover. **Cards novos:** TS-16 (JSX do painel Next de volta ao `typecheck:web`, dentro da OPS-24), FT-44 (timeout e `AbortSignal` nas leituras do painel, escopo candidato da OPS-23) e TS-17 (job de CI para os 12 scripts `*-browser-only`, história própria). **Concluídas:** TS-15 (correção `0644cec`, PR #101) e TS-01 (executada na onda 0). Números de issue agora preenchidos na coluna de card: #79, #83, #84, #86, #87, #88, #92, #93, #95, #98, #99, #100 (o rótulo "issue nova" deixou de existir). Itens do inventário: 110. Cards: 112 no total = 66 ativos (28 issues + 36 rascunhos + 2 legados) + 46 arquivados (seção 5.1). Nada foi criado nem editado no GitHub por esta mudança.

**Atualização 2026-11-04 (`@sm`):** marcações do proprietário de 2026-10-30 e correções pendentes (nada foi criado nem editado no GitHub por esta mudança). **D-01 = B:** a ST-11 (#73) sai de "Aguardando decisão" e vai a Rascunho (palavras fixas por idioma suportado, lista fechada mantida pelo projeto, sem configuração da pessoa streamer). **D-12 = A:** a TS-02 vai a Pronto (o `@dev` remove os 3 testes de status histórico, o `@qa` confirma que nenhuma regra atual perdeu cobertura). **D-13 = A:** a TS-07 vai a Pronto com a ordem: a TS-11 mede primeiro e a TS-07 implementa se o ganho se confirmar (o card arquivado da TS-11 não é recriado). **D-14 = A:** os cards legados #17 e #18 são arquivados (nunca apagados; as issues ficam como estão). **Correções:** a FT-38 (#93, commit `384a7e7`, `@qa` CONCERNS 9,0) e a FT-39 (#95, commit `906fd5c`, `@qa` CONCERNS 9,0) passam a Em revisão, como a FT-37 (#92, `08e84cb`, 9,2) e a FT-40 (#96); as quatro têm o gate "Aceite do proprietário" (merge) no lugar do antigo "Gate @qa" ou "Implementação @dev"; a ST-06 (#65) aponta para a issue pela D-02 (padrão A); a FT-23 ganha o card da issue #103 (story redigida). **Contagens:** 110 itens do inventário; **64 cards ativos** (29 issues + 35 rascunhos) e **48 arquivados** (46 por fusão + os 2 cards legados), 112 no total.

**Atualização 2026-11-04, segunda (`@sm`):** o levantamento de melhorias ([improvement-ideas](improvement-ideas-2026-11-04.md), [ações](improvement-actions-2026-11-04.md), [corpos de issue](improvement-issue-bodies-2026-11-04.md)) entra no quadro; nada foi criado nem editado no GitHub por esta mudança. **Cards novos:** ST-20..ST-23 (stories OPS-27..OPS-30, Situação Rascunho) e FT-45..FT-52 (fatias, Situação Backlog), todos na Fase "Qualidade e testes". **Ordem:** os subpassos decimais seguem a ordem recomendada do levantamento: ST-20, FT-45 e FT-46 = 8.3 (ideia nº 5, a primeira, logo depois do pacote da OPS-22); ST-23, FT-51, FT-52 e TS-17 = 8.4 (ideia nº 1); ST-22, FT-49 e FT-50 = 8.5 (ideia nº 10); ST-21, FT-47 e FT-48 = 8.6 (ideia nº 4); a FT-44 (ideia nº 2) mantém a ordem 8 que já tinha. **Card alterado:** a TS-17 ganha Ordem 8.4 e Depende de ST-23 (a story que a entrega). **Mapeamento:** ideia nº 1 TS-17/ST-23; nº 2 FT-44; nº 3 TS-16 e ST-17; nº 6 ST-09; nº 7 ST-16; nº 8 os cards do proprietário OW-03 (A-02), OW-07 (D-05), OW-16, OW-01; nº 9 OW-06 (A-05). **Contagens:** 122 itens do inventário; **76 cards ativos** (29 cards de issue + 47 rascunhos) e **48 arquivados**, 124 no total. As quatro issues-mãe novas serão criadas pelo `@devops` (17 a criar agora); os números da primeira atualização de 2026-11-04 (64 ativos, 112 cards) ficam superados.

**Atualização 2026-11-05 (`@sm`):** os achados do [gate de QA 2026-11-05](../stories/OPS-15/qa-gate-2026-11-05.md) (PASS 9,1) entram no quadro e o quadro real é reconciliado com este desenho; nada foi criado nem editado no GitHub por esta mudança. **Cards novos (5, Situação Backlog, Ordem 8.7):** FT-53 (L-2), FT-54 (L-3), TS-18 (L-1), TS-19 (M-2), TS-20 (ordem de locks); o `@devops` os carrega como rascunhos. **Cards alterados:** a OW-07 sai de Aguardando decisão para **Bloqueado** (marcação do dono D-05 = B, registrada em 2026-11-05: arranjar um Mac e validar antes do `rc`; "Depende de" = acesso a um Mac); ST-20..ST-23 passam a apontar para as issues #104, #107, #106 e #105; a ST-18 é rascunho (não existe card da #57 no quadro real); a issue índice #102 ganha uma linha (`IDX-102`, não é item do inventário). A ordem da TS-11 (arquivada, fundida na TS-07) e a nota da ST-06 / D-02 (tipo Padrão, vale a opção A sem marca) não mudam: o gate não pede nenhuma das duas. **Contagens:** 127 itens do inventário; **82 cards ativos** (33 issues + 49 rascunhos) e **48 arquivados**, 130 no total; o quadro real tem 77 hoje (seção 5.3). Os números da segunda atualização de 2026-11-04 (76 ativos, 124 cards) ficam superados.

**Atualização 2026-11-05, segunda (`@sm`):** 7 cards acrescentados a partir das decisões do proprietário de 2026-11-05 (nada foi criado nem editado no GitHub): FT-55 (Pronto, ordem 8.8; mãe OPS-22 / #80), TS-21 e FT-56..FT-60 (Backlog, ordem 8.8; FT-56 e FT-57 esperam o OK do proprietário); notas na ST-18 (subconjunto do widget no OBS local antes do bump) e na ST-19 (fatia A agora, `status` na 0.4.0-beta); o escopo planejado da 0.4.0-beta está na seção 5.4. O `@devops` carrega os 7 rascunhos. Contagens: 134 itens, 89 ativos (33 cards de issue + 56 rascunhos), 48 arquivados, 137 cards.

**Atualização 2026-11-06 (`@sm`):** 13 cards acrescentados a partir das sobras do [gate de QA 2026-11-06](../stories/OPS-15/qa-gate-2026-11-06.md) e do adendo de UX (nada foi criado nem editado no GitHub): TS-22..TS-26 e FT-61..FT-67 (todos Backlog, ordem 8.8 ou 17; a FT-62 aguarda o OK do proprietário) e OW-18 (Pronto, ordem 3, P1 antes de transmitir com a cena antiga); detalhes no [inventário](backlog-inventory.md). Cards: 150 (33 issues + 69 rascunhos + 48 arquivados).

**Atualização 2026-11-06, terceira (`@sm`):** reconciliação da OPS-15 com a evidência (nada foi criado nem editado no GitHub). **Cards alterados:** a FT-10 passa de Bloqueado para **Concluído** (cumprida pelas ondas 4 a 6 do cutover, PR #101, merge `4488443`); a FT-09 passa de Bloqueado para **Pronto** (pendente: revisões finais de `@qa` e `@architect`, repetição da auditoria de testes legados, checagens OWN-16 a OWN-18 por agentes no navegador); a FT-01 segue em Pronto e ganha o vínculo com a D-08 = A (posição do seletor de idioma delegada ao plano de UX dela); a OW-06 não muda. **Cards novos (4, rascunhos em Backlog):** FT-68, FT-69, FT-70 (P3, ordem 17) e TS-27 (P2, ordem 8.8), do relatório do teste ao vivo g1106d; o `@devops` os carrega. As caixas da #69 estão classificadas em [issue-body-changes-2026-11-06](issue-body-changes-2026-11-06.md). Cards: 154 (33 issues + 72 rascunhos + 49 arquivados).

**Atualização 2026-11-06, quarta (`@sm`, proposta do proprietário):** 9 cards acrescentados (nada foi criado nem editado no GitHub): ST-24 (OPS-31, Rascunho, ordem 8.9) e FT-71..FT-78 (Backlog, ordem 8.9); o `@devops` os carrega. O momento da devolução está decidido (só ao terminar o atendimento). Cards: 163 (33 issues + 81 rascunhos + 49 arquivados).

**Atualização 2026-11-06, quinta (`@sm`, decisões do dono):** 8 cards acrescentados e 1 corrigido (nada foi criado nem editado no GitHub): ST-25 (OPS-32, calendário de ciclos da fila com presets e guia "Filas antigas", Rascunho, ordem 9.0) e FT-79..FT-85 (Backlog, ordem 9.0); a OPS-32 é **candidata** à 0.4.0-beta (decisão do dono pendente). **ST-24 (OPS-31) corrigida:** está **Pronta**, issue #115, GO do `@po` 8,7/10 (ainda aparecia como Rascunho com "Story em Draft"). Cards: 171 (36 issues + 86 rascunhos + 49 arquivados; a contagem de linhas substitui a divisão anterior 33 + 81, total sem mudança).

## 2. O que vira card

**Recomendação: card = issue real sempre que o item for uma story, a issue-mãe de um roadmap ou uma fatia prestes a ser implementada; rascunho (draft item) do Project para todo o resto, até virar issue.**

- **Issues (33 cards ativos, atualização 2026-11-05; #94, #103, a issue índice #102 e as quatro issues de story #104 a #107 incluídas; a #57 não tem card):** toda issue que existe hoje tem card, exceto as issues dobradas em outro card em 2026-10-30 (#72, #85, #87, #88, #99, #100: os cards delas são arquivados, as issues seguem abertas até o proprietário decidir). A regra continua: a issue existe antes da implementação.
- **Rascunhos (56 cards ativos, atualização 2026-11-05, segunda):** 2 ST, 38 FT, 1 GV, 11 TS, 4 OW. Nenhum deles é story nova, salvo os marcados como Draft no próprio arquivo; governança é remediação de auditoria, testes aguardam as decisões do proprietário e as listas OW são ações da pessoa. O rascunho carrega título, corpo com links e os campos; o `@devops` o converte em issue quando a fatia sai de `Bloqueado`/entra em `Pronto`, ou quando um item GV/TS ganha story.
- **Legado (2 cards, arquivados pela D-14 em 2026-10-30):** #17 e #18, já `Done`. O proprietário escolheu a opção A, então o `@devops` os arquiva: arquivados, nunca apagados, e as issues não são fechadas.
- **Total:** 163 cards no plano do quadro = 114 ativos (33 issues + 81 rascunhos; inclui os 9 cards da quarta atualização de 2026-11-06) + 49 arquivados (OW-18 arquivada em 2026-11-05, dispensada pelo proprietário) (46 por fusão, seção 5.1, e os 2 cards legados #17 e #18 pela D-14). O quadro real tem 82 ativos depois da carga de 2026-11-05; a diferença são os 20 rascunhos da segunda atualização de 2026-11-05 (FT-55..FT-60, TS-21) e da atualização de 2026-11-06 (TS-22..TS-26, FT-61..FT-67, OW-18) e os 4 rascunhos da terceira atualização de 2026-11-06 (FT-68..FT-70, TS-27).
- Rascunhos não aceitam comentários de issue e não violam a regra de "nunca comentar em issues"; o corpo do rascunho é editado pelo `@devops`. Pull requests não são cards.
- Item de inventário sem issue e sem rascunho: nenhum. Os 127 IDs do inventário apontam para um card; um ID fundido aponta para o card arquivado dele, que remete ao card sobrevivente. O único card ativo sem ID de inventário é a issue índice #102 (`IDX-102`).

## 3. Hierarquia de sub-issues

Criar com `gh issue edit <filha> --parent <mãe>` (ou `--add-sub-issue`), `gh` 2.103.2. Hoje nenhuma issue tem pai (verificado pela pesquisa: 0 sub-issues em #69, #76, #19, #57).

```text
#69 OPS-15 Migração do painel/overlay para Next.js        (issue-mãe do roadmap)
 ├── #72 OPS-16 Explicar variáveis da mensagem de chamada
 ├── #77 OPS-18 Conta atual como overlay de identidade
 ├── #78 OPS-19 Confirmar recompensa ao iniciar atendimento
 ├── FT-01 Polimento das páginas        (issue nova agora)
 ├── FT-21 D-1 confirmação, FT-22 D-2 posição (issues novas agora)
 ├── FT-23 D-3/D-4 navegação/mensagens  (issue quando sair de Bloqueado)
 ├── FT-02 CH-2 validar placeholders    (issue nova agora)
 ├── FT-05 Catálogos em local neutro    (issue nova agora)
 ├── FT-06 Rastreabilidade de endpoints (issue nova agora)
 ├── FT-07 Prova de catálogo de comunidade (issue nova agora)
 ├── FT-08 QRA-13 e QRA-02              (issue nova agora)
 ├── FT-37..FT-43 Ondas do cutover 0, 1, 3, 2, 5, 4, 6 (rascunhos; FT-37 e FT-38 primeiro)
 └── FT-03, FT-04, FT-09, FT-10         (issues quando saírem de Bloqueado)

OPS-21 Contrato da API (issue nova agora)               (issue-mãe da story)
 └── FT-11 .. FT-17  fatias 1 a 7       (issue quando a fatia ficar pronta)

OPS-22 Recuperação financeira e exclusão de fila       (issue-mãe da story, nova agora; "bloqueia" nativamente o corte da #69)
 ├── #74 Diagnosticar reconciliação (sub-issue da #80 desde 2026-10-27; saiu da #69)
 └── FT-24 (issue agora), FT-25, FT-26, FT-36  fatias 1 a 4 (issue quando a fatia ficar pronta)

OPS-23 Painel em tempo real (SSE) e estado compartilhado     (issue-mãe da story, nova agora; "bloqueia" nativamente o corte da #69)
 └── FT-27, FT-28, FT-29  fatias 1 a 3 (issue quando a fatia ficar pronta)

OPS-24 Backend para TypeScript e Biome                       (issue-mãe da story, nova agora; não bloqueia o corte)
 └── FT-30 .. FT-35  fatias TS-0 a TS-5 (issue quando a fatia ficar pronta)

OPS-27 Guarda contra vazamento                              (issue-mãe da story, nova agora; Draft; não bloqueia o cutover)
 └── FT-45, FT-46  fatias 1 e 2 (issue quando a fatia ficar pronta)

OPS-30 Job E2E de navegador (entrega a TS-17)                (issue-mãe da story, nova agora)
 └── FT-51, FT-52  fatias 1 e 2

OPS-29 Instalação limpa no CI                                (issue-mãe da story, nova agora)
 └── FT-49, FT-50  fatias 1 e 2

OPS-28 Regras de varredura estática                          (issue-mãe da story, nova agora)
 └── FT-47, FT-48  fatias 1 e 2

#94 ROADMAP Documentação e chat (DOC-2, DOC-3, OPS-14, OPS-17)   (issue-mãe do roadmap, criada em 2026-10-27)
 ├── #40 DOC-2, #73 OPS-17, #65 OPS-14, #48 DOC-3

#76 OPS-20 Elegibilidade de devolução                    (issue-mãe da story)
 └── FT-18, FT-19, FT-20  fatias 1 a 3  (issue quando a fatia ficar pronta)
```

Total de vínculos nativos quando tudo existir: 47 (4 existentes sob #69, 20 fatias de OPS-15 (as 13 anteriores mais as 7 ondas do cutover), 7 de OPS-21, 3 de OPS-20, 4 de OPS-22, 3 de OPS-23 e 6 de OPS-24; atualizado em 2026-10-27; quinta atualização: a #74 passa da #69 para a #80 e a #94 acrescenta 4 vínculos, portanto 51). **Criar agora: 13** (#72, #74, #77, #78 e as 6 fatias novas mais FT-21 e FT-22 sob #69, e FT-24 sob a issue da OPS-22; a issue de OPS-21 nasce sem pai, como issue-mãe da story). As demais entram just-in-time.

Sem pai (independentes, ligadas por dependência nativa "bloqueada por" e pelo campo Depende de): #57 (OPS-13), #19 (FND-9), #60 (OPS-12); #65, #73, #40 e #48 têm a issue-mãe #94 desde 2026-10-27, e a #57 continua aberta (a ST-04 aguarda a ST-18). Dependências nativas sugeridas: #65 bloqueada por #57; #73 por #65; #40 por #19; #48 por #40.

Atualização 2026-11-04 (segunda): as quatro stories OPS-27..OPS-30 acrescentam quatro issues-mãe a criar agora (17 no total) e oito fatias como sub-issues na hora certa (FT-45..FT-52), então 59 vínculos nativos quando tudo existir. Não têm issue-mãe de roadmap e não bloqueiam nada do cutover.

Observação: a relação #69 → #72/#77/#78 hoje é só textual no corpo das issues ([inventário](backlog-inventory.md), seção 3); o vínculo nativo é o que a lei do roadmap exige.

## 4. Views

A view padrão "View 1" é renomeada para a primeira da lista. Os filtros usam a sintaxe de filtros de Projects; conferir na interface por causa dos acentos.

| # | Nome | Layout | Filtro | Agrupamento | Ordenação | Campos visíveis |
|---|---|---|---|---|---|---|
| 1 | Quadro por Situação | Quadro | `-situação:Concluído` (Concluído numa coluna com limite visual ou arquivado após 14 dias) | Colunas = Situação | Ordem ↑ | Prioridade, Responsável, Gate atual, Dificuldade |
| 2 | Plano (prioridade e ordem) | Tabela | `-situação:Concluído` | Prioridade | Ordem ↑, ID | Todos os campos |
| 3 | Hierarquia (issue-mãe) | Tabela | `-tipo:"Ação do proprietário"` | Parent issue | Ordem ↑ | Sub-issues progress, Situação, Gate atual |
| 4 | Proprietário (decisões e ações) | Tabela | `responsável:Proprietário -situação:Concluído` | Situação | Ordem ↑ | Próximo passo, Depende de, Por quê / decisão |
| 5 | Bloqueados | Tabela | `situação:Bloqueado` | Responsável | Ordem ↑ | Depende de, Próximo passo |
| 6 | Por fase | Tabela | `-situação:Concluído` | Fase | Prioridade ↑, Ordem ↑ | Situação, Responsável, Gate atual |
| 7 | Em curso por agente | Quadro | `situação:Pronto,"Em andamento","Em revisão"` | Colunas = Responsável | Prioridade ↑ | Situação, Gate atual, Próximo passo |

O layout **Roadmap** (linha do tempo) não é usado: exige campos de data ou iteração de planejamento e este desenho não inventa datas (ver decisão D6). A view 3 cumpre o papel de "roadmap por issue-mãe".

## 5. Carga inicial

Regras de preenchimento (@devops carrega; nenhum valor é inventado):

- **Tipo:** pelo prefixo do ID: ST = História; FT = Fatia; GV = Governança; TS = Teste; OW = Ação do proprietário.
- **Story**, **Por quê / decisão** e **Evidência:** copiados da linha do mesmo ID no [inventário](backlog-inventory.md) (colunas "Story / issue" e "Line of thought"; evidência = links dos vereditos `@qa` citados na linha), condensados em uma linha com link. Onde não há evidência registrada, deixar vazio.
- **Atualizado em:** 2026-10-24 em todos (2026-10-27 para FT-37..FT-43 e OW-09; 2026-10-30 para as linhas tocadas pelas fusões e os cards novos).
- **Card:** `#N` = issue existente; "issue nova (agora)" = criar antes da carga; "rascunho" = draft item.
- **Prioridade, Dificuldade, Depende de:** do inventário. **Ordem:** passo da ordem recomendada (seção 2 do inventário); itens fora dos passos listados receberam o passo mais próximo por dependência; as ondas do cutover receberam subpassos decimais (FT-37 = 4.1, FT-38 = 4.2, FT-39 = 4.3, FT-40 = 5, FT-41 = 5.1, FT-42 = 8.1, FT-43 = 8.2), então valores iguais e empates se resolvem na ordem de execução pelo ID (OW-03 = 3 por fechar o ST-04; TS-01 a TS-03 = 11; TS-06/08/09 = 14; GV-09, GV-11 = 11; OW-07 = 10; OW-08 a OW-10 = 6; OW-14 = 15; OW-05 e ST-10 = 14).
- **Situação:** pelo mapeamento da seção 1.1. ST-02 e ST-03 ficam `Em andamento` porque as stories estão `InProgress` (código implementado, falta o gate `@qa`).

| ID | Card | Situação | Fase | Prio | Dif | Responsável | Área | Gate atual | Ordem | Depende de | Próximo passo |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ST-01 | #69 | Em andamento | OPS-15 Migração Next | P0 | GG | @dev | Painel Next | Implementação @dev | 8 | FT-01..FT-10, FT-21..FT-23, FT-37..FT-43, ST-15, ST-16, OW-01..OW-11 | Conduzir as fatias; revisões finais @qa/@architect (FT-09) |
| ST-02 | #77 | Em andamento | Estabilização | P1 | P | @qa | Overlay/OBS | Gate @qa | 3 | — | @qa mapeia AC a evidências e emite veredito |
| ST-03 | #78 | Em andamento | Estabilização | P1 | P | @qa | Twitch/worker | Gate @qa | 3 | — | @qa reexecuta a suíte completa e emite veredito |
| ST-05 | #19 | Backlog | Estabilização | P1 | P | Proprietário | Twitch/worker | Aceite do proprietário | 10 | OW-01, OW-04 | @po/@qa reconciliam checkboxes dos AC; proprietário agenda aceite |
| ST-06 | #65 | Backlog | Chat e mensagens | P2 | G | @sm | Twitch/worker | Planejamento @po | 15 | ST-04, ST-01 | D-02 (tipo Padrão; sem marca vale a opção A): o `@sm` recria a story bilíngue só a partir do corpo da issue #65 (nada é inventado) e o `@po` valida; se o proprietário devolver o arquivo original, vale a opção B. Absorve a OPS-16 (ST-08, #72): a #72 segue aberta até o OK do dono; o corpo da #65 deve citar a junção. |
| ST-07 | #74 | Backlog | OPS-22 Recuperação financeira | P1 | M | @devops | Twitch/worker | Nenhum | 6 | ST-15 | Incorporada à OPS-22 (#80), sem story própria; acompanhar pela ST-15 e manter a sub-issue sob a #80 |
| ST-09 | #79 | Rascunho | OPS-21 Contrato da API | P1 | GG | @devops | API | Planejamento @ux | 2 | GV-03 | @devops cria a issue-mãe; @ux e @qa concluem seus gates |
| ST-10 | #76 | Rascunho | OPS-20 Elegibilidade de devolução | P2 | GG | @po | Banco de dados | Planejamento @po | 14 | ST-01, ST-09, GV-03, OW-05 | Resolver CONCERNS do plano @qa; relabel via GV-03 |
| ST-11 | #73 | Rascunho | Chat e mensagens | P3 | G | @sm | Twitch/worker | Planejamento @po | 15 | ST-06, ST-01 | Política B decidida (D-01, 2026-10-30): palavras fixas por idioma suportado, lista fechada do projeto, sem configuração da pessoa streamer; o `@sm`/`@po` refinam a lista fechada, as colisões e a compatibilidade, depois o `@po` valida |
| ST-12 | #40 | Bloqueado | Documentação | P3 | M | @dev | Docs/processo | Nenhum | 15 | ST-05, FT-10 | Sem ação até a UI ser aceita |
| ST-13 | #48 | Bloqueado | Documentação | P3 | G | @po | Docs/processo | Nenhum | 15 | ST-05, ST-12 | Sem ação ainda |
| ST-14 | #60 | Bloqueado | Instalador | P3 | G | @ux-design-expert | Infra/CI | Nenhum | 15 | `.release-stage` = rc (proprietário) | Nenhuma até a promoção para rc |
| ST-15 | #80 | Em andamento | OPS-22 Recuperação financeira | P1 | GG | @dev | Twitch/worker | Implementação @dev | 4 | ST-01 (dependência do corte) | GO do @po 9,5; @architect e @data-engineer concluídos (ciclo de 6 tentativas 1/4/16/60/60 min, sem migration, 4 defeitos de código a absorver, deps `@twurple/common`/`@twurple/api-call` 8.2.0); falta o plano de testes do @qa; começar pela FT-24 |
| ST-16 | #81 | Pronto | OPS-23 Tempo real | P1 | GG | @architect | Painel Next | Planejamento @architect | 6 | ST-01, FT-01 | GO do @po 9,0; desenho do @architect e plano @ux >= 9,0; proprietário decide OD-23-1 (texto da OPS-15) e OD-23-2 (metas: caminho ao vivo 2 s p95, janela de 60 s) |
| ST-17 | #91 | Pronto | OPS-24 TypeScript e Biome | P2 | GG | @architect | API | Planejamento @architect | 16 | ST-15 (OPS-22 primeiro) | GO do @po 9,0; @architect, @data-engineer e @qa concluem seus gates; proprietário decide OD-24-1..3 (a OPS-23 espera só a TS-0 e a TS-2) |
| ST-18 | #109 | Bloqueado | Estabilização | P2 | M | @po | Overlay/OBS | Planejamento @po | 16 | ST-01, redução das tarefas do quadro, OW-03 | Story OPS-25 em Draft: validar o widget da conta no overlay Next (OBS nativo; @qa executa, @ux-design-expert ≥ 9,0); issue pelo @devops quando pronta. Absorve a ST-04 (OPS-13): a #57 segue aberta e vira acompanhamento da OPS-25 até existir a issue própria. Em 2026-11-05 o quadro real não tem card da #57 (a ST-18 é rascunho); o `@devops` só vincula a #57 quando existir a issue da OPS-25. **Decisão do proprietário 2026-11-05:** antes do bump só o subconjunto do widget (AC-W-1..7) é conferido, no OBS local desta máquina; a validação completa fica para depois da migração. |
| ST-19 | #108 | Bloqueado | Chat e mensagens | P2 | M | @po | Twitch/worker | Planejamento @po | 16 | ST-01 (#69 integrada no main), ST-15 | Story OPS-26 em Draft: `ping` com latência real (D-8) e `status` do streamer; só depois do merge da branch no main; issue pelo @devops quando pronta. Inclui a TS-13 (teste obrigatório do D-8) e a TS-14 (testes do `status`) como parte da story OPS-26. **Decisão do proprietário 2026-11-05:** a fatia A (`ping`, D-8) vai agora; o `status` fica para a 0.4.0-beta. |
| ST-20 | #104 | Rascunho | Qualidade e testes | P1 | M | @po | Infra/CI | Planejamento @po | 8.3 | Pacote da OPS-22 comitado | Story OPS-27 em Draft (ideia nº 5, a primeira da ordem): hook local e job de CI que reprovam o host de sessão, o trailer de sessão e formatos de credencial em commits, arquivos e corpos de PR e de issue; o `@po` valida; issue #117 criada-mãe a partir de `improvement-issue-bodies-2026-11-04`; régua de 9,5 em `improvement-actions-2026-11-04` Issue #104 criada pelo `@devops` (verificada no quadro real em 2026-11-05). |
| ST-21 | #107 | Rascunho | Qualidade e testes | P2 | M | @po | Infra/CI | Planejamento @po | 8.6 | ST-20 (desenho da FT-45), FT-30 (ordem em `rules.yml`, branda) | Story OPS-28 em Draft (ideia nº 4): regras do OpenGrep para SQL cru, `eval`/`Function`, SSRF, segredo em código, `dangerouslySetInnerHTML` e cabeçalhos e cookies, cada uma com teste positivo e negativo; o OpenGrep segue como único revisor; o `@po` valida; o `@devops` cria a issue Issue #107 criada pelo `@devops` (verificada no quadro real em 2026-11-05). |
| ST-22 | #106 | Rascunho | Qualidade e testes | P2 | M | @po | Infra/CI | Planejamento @po | 8.5 | ST-20 e ST-23 (workflows em série), verificação da capacidade do runner | Story OPS-29 em Draft (ideia nº 10): clone limpo e primeiro uso (instalar, iniciar, abrir, atualizar) em Linux, macOS e Windows sem pasta preexistente; cada passo rotulado Docker real ou falso isolado; Windows e macOS reais seguem com o proprietário (OW-01, D-05); o `@po` valida; o `@devops` cria a issue Issue #106 criada pelo `@devops` (verificada no quadro real em 2026-11-05). |
| ST-23 | #105 | Rascunho | Qualidade e testes | P2 | M | @po | Infra/CI | Planejamento @po | 8.4 | ST-20 (workflows em série), TS-15 (concluída) | Story OPS-30 em Draft (ideia nº 1, entrega a TS-17): job de CI com os scripts `*-browser-only`; script instável é investigado e nunca repetido até passar; nenhuma mudança de workflow sem `@architect` e `@devops`; o `@po` valida; o `@devops` cria a issue Issue #105 criada pelo `@devops` (verificada no quadro real em 2026-11-05). |
| ST-24 | #115 | Pronto | Chat e mensagens | P2 | GG | @architect | Twitch/worker | Planejamento @architect | 8.9 | OPS-20 (união decidida pelo @architect) | GO do @po 8,7/10 e issue #115 (Story Pronta); `@architect`, `@data-engineer` e `@ux-design-expert` (≥ 9,0) planejam antes do `@dev`; plano de testes do `@qa` |
| ST-25 | rascunho | Rascunho | Chat e mensagens | P2 | GG | @po | Painel Next | Planejamento @po | 9.0 | ST-24 (avisos e devolução da OPS-31) | Story OPS-32 em Draft (decisões do dono, 2026-11-06): calendário de ciclos com reinício automático por jogo, presets de filas e recompensas e guia "Filas antigas" de 7 dias; candidata à 0.4.0-beta (decisão do dono pendente); o `@po` valida; o `@devops` cria a issue |
| ST-26 | #121 | Rascunho | OPS-24 TypeScript e Biome | P3 | G | @po | API | Planejamento @po | 20 | ST-17 (fatia TS-0 da OPS-24); beta lançado | Story OPS-34 em Draft (decisão do dono, 2026-11-13): P-03, checagem de tipos de `tests/` (411 erros a remedir), pós-beta junto da migração para TypeScript; nada antes do beta; issue #121 criada pelo `@devops` em 2026-11-13; o `@po` valida depois |
| FT-01 | #83 | Pronto | OPS-15 Migração Next | P0 | G | @ux-design-expert | Painel Next | Planejamento @ux | 8 | FT-02, FT-05 | Planos @ux por página (>= 9,0); depois @dev test-first. D-08 = A (2026-11-05): a posição do seletor de idioma fica neste plano |
| FT-02 | #84 | Pronto | OPS-15 Migração Next | P1 | P | @dev | API | Implementação @dev | 4 | — | Red em token desconhecido na criação de fila; depois @qa. Ciclo único com a FT-08 (#88): QRA-13 e QRA-02 conferidos no mesmo ciclo; #88 segue aberta. |
| FT-04 | rascunho | Pronto | OPS-15 Migração Next | P2 | P | @architect | Painel Next | Planejamento @architect | 11 | OW-09 (resolvida), FT-37, FT-39 | Coberta pelas ondas FT-37 (script) e FT-39 (aliases); fechar quando ambas passarem no @qa |
| FT-06 | #86 | Em andamento | OPS-15 Migração Next | P1 | G | @qa | API | Gate @qa | 8 | FT-01 (só E2E da FT-03) | Atualizar inventário de endpoints conforme as fatias entram. Ciclo de testes único com a FT-03 (E1-E8, depois da UI estabilizar); #86 cobre os dois. |
| FT-09 | rascunho | Pronto | OPS-15 Migração Next | P1 | M | @qa | Painel Next | Gate @qa | 12 | FT-06 (rastreabilidade; ver po-validation-ft-09) | Pendente (reconciliada em 2026-11-06): revisões independentes @qa e @architect da migração completa, repetição da auditoria de testes legados, checagens OWN-16..18 por agentes no navegador |
| FT-10 | rascunho | Concluído | OPS-15 Migração Next | P1 | G | @dev | Painel Next | Aceite do proprietário | 13 | FT-09, ST-15, ST-16, FT-21..FT-23, OW-01..OW-11, TS-10, TS-12 | Remoção decomposta nas ondas FT-37..FT-43 (2026-10-27); fica como proposta de fechamento e aceite; executar com autorização explícita. Cumprida em 2026-11-06 pelas ondas 4 a 6 (FT-42, FT-41, FT-43; PR #101, merge 4488443) |
| FT-11 | rascunho | Bloqueado | OPS-21 Contrato da API | P1 | M | @devops | API | Plano de testes @qa | 7 | FT-02, ST-09 | Criar sub-issue; @qa plano; depois @dev Red-first. Ciclo único com a FT-12 (fatias 1+2) após o @architect. |
| FT-13 | rascunho | Bloqueado | OPS-21 Contrato da API | P2 | G | @dev | Painel Next | Planejamento @ux | 9 | FT-12, OW-15 | @ux >= 9,0 e decisão 4 do proprietário. Ciclo único com a FT-16 (fatias 3+6) após o @architect; a fatia 6 depende das fatias 3-5, então o @architect fixa a ordem em relação ao ciclo da FT-14. |
| FT-14 | rascunho | Bloqueado | OPS-21 Contrato da API | P2 | G | @dev | Banco de dados | Planejamento @data-engineer | 9 | FT-12, OW-15 | @data-engineer coordena; nunca junto de trabalho de UI. Ciclo único com a FT-15 (fatias 4+5) após o @architect. FT-17 (fatia 7) segue à parte. |
| FT-17 | rascunho | Bloqueado | OPS-21 Contrato da API | P3 | P | @dev | API | Aceite do proprietário | 13 | FT-10, OW-15 | Junto da remoção do painel vanilla |
| FT-18 | rascunho | Bloqueado | OPS-20 Elegibilidade de devolução | P2 | G | @dev | Banco de dados | Planejamento @data-engineer | 14 | ST-01, FT-11, GV-03 | Só após a migração OPS-15 |
| FT-19 | rascunho | Bloqueado | OPS-20 Elegibilidade de devolução | P2 | G | @dev | Twitch/worker | Planejamento @data-engineer | 14 | FT-18, OW-05 | Só após FT-18 |
| FT-20 | rascunho | Bloqueado | OPS-20 Elegibilidade de devolução | P2 | G | @dev | Painel Next | Planejamento @ux | 14 | FT-19 | @ux >= 9,0; textos do painel só quando a fatia sair |
| FT-21 | #89 | Em revisão | OPS-15 Migração Next | P1 | P | @dev | Twitch/worker | Implementação @dev | 4 | FT-24 (sequência) | Red em parser+handler para `CONFIRMAR`/`Confirmar`/rótulo `en`; depois @qa |
| FT-22 | #90 | Em revisão | OPS-15 Migração Next | P1 | P | @data-engineer | Banco de dados | Planejamento @data-engineer | 4 | FT-21 (sequência, mesmo arquivo) | Confirmar `outbox.payload` sem DDL; depois @dev Red-first e @qa em PostgreSQL |
| FT-23 | #103 | Bloqueado | OPS-15 Migração Next | P1 | M | @ux-design-expert | Painel Next | Planejamento @ux | 8 | FT-25, FT-36 (ciclo da OPS-22; FT-26 absorvida); FT-28 é dependência branda (D-23-1) | Plano @ux >= 9,0 (textos, região viva, foco); depois @dev Red-first. Viaja no ciclo único da OPS-22 (FT-25) e divide com a FT-36 o plano de UX compartilhado (>= 9,0); mantém o card próprio (Fase OPS-15). Story da fatia redigida em 2026-11-04 (Rascunho) e issue #103; desacoplada da FT-28 (D-23-1). |
| FT-24 | #82 | Em revisão | OPS-22 Recuperação financeira | P0 | P | @dev | Twitch/worker | Implementação @dev | 4 | ST-15 | Red de contrato com instâncias reais do Twurple; depois @dev e @qa; acrescenta `@twurple/common` e `@twurple/api-call` 8.2.0 |
| FT-25 | #98 | Bloqueado | OPS-22 Recuperação financeira | P1 | G | @ux-design-expert | Banco de dados | Planejamento @ux | 8 | FT-24, ST-15, contrato OPS-21, plano de UX compartilhado (FT-23 + FT-36) | Planejamento fechado: ciclo de 6 tentativas (1/4/16/60/60 min), sem migration; absorver `markRedemptionUnknown` e a retentativa manual; Red em PostgreSQL após a FT-24. CICLO ÚNICO DA OPS-22 (dono, 2026-10-30): absorve FT-26 (#99) e FT-36 (#100); a FT-23 viaja no mesmo ciclo; UM plano de UX compartilhado (FT-23 + FT-36, @ux >= 9,0) antes do @dev; as issues #99 e #100 seguem abertas (nenhuma fecha sem OK do dono). |
| FT-27 | rascunho | Bloqueado | OPS-23 Tempo real | P1 | G | @analyst | API | Planejamento @architect | 8 | ST-16, `sse-research.md` | Ler a nota de SSE; @architect fixa modelo de eventos, fronteira de processo e proxy |
| FT-28 | rascunho | Bloqueado | OPS-23 Tempo real | P1 | M | @architect | Painel Next | Planejamento @architect | 8 | ST-16, ordem em relação à FT-01 | Definir a ordem com a FT-01 (mesmo conjunto de escrita); plano @ux >= 9,0. Ciclo único com a FT-29 (fatias 2+3 da OPS-23). |
| FT-30 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | G | @architect | Infra/CI | Planejamento @architect | 16 | ST-17, OW-13 (evidência de CI) | @architect fixa a configuração e o texto do `AGENTS.md`; prova Red por gate; canário `credential-fingerprint.mjs` |
| FT-31 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | G | @architect | Twitch/worker | Planejamento @architect | 16 | FT-30, FT-24 | Após a FT-24: medir erros do strict na pasta; depois Red com instâncias reais do Twurple |
| FT-32 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | M | @architect | Twitch/worker | Planejamento @architect | 16 | FT-30, FT-25, FT-26 | Após FT-25 e FT-26; testes de outbox em PostgreSQL sem alteração |
| FT-33 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | G | @architect | API | Planejamento @architect | 16 | FT-30, FT-27, FT-11, FT-12 | @architect escolhe as 5 rotas com schema e a ordem em relação à FT-27 |
| FT-34 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | G | @data-engineer | Banco de dados | Planejamento @data-engineer | 16 | FT-30, FT-26, FT-14 | Contagem de erros do strict pelo @qa; decidir a divisão do repositório com @data-engineer |
| FT-35 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | M | @architect | API | Planejamento @architect | 16 | FT-31..FT-34 | Após as fatias de pasta: `strict: true` global e troca da entrada |
| FT-37 | #92 | Em revisão | OPS-15 Migração Next | P0 | P | @dev | Painel Next | Aceite do proprietário | 4.1 | — (FT-23, ST-15, ST-16 bloqueiam a conclusão da OPS-15, não a onda) | Onda 0 comitada (08e84cb), @qa CONCERNS 9,2, em revisão até o merge. Absorve TS-01 e o script da FT-04 |
| FT-38 | #93 | Em revisão | OPS-15 Migração Next | P0 | M | @dev | Painel Next | Aceite do proprietário | 4.2 | FT-37 (comitada) | Onda 1 comitada (384a7e7), @qa CONCERNS 9,0, em revisão até o merge: `/` servida pelo Next, 3 rewrites e `registerWebRoutes` removidos; @qa com classe C (Compose) obrigatória |
| FT-39 | #95 | Em revisão | OPS-15 Migração Next | P1 | P | @dev | Overlay/OBS | Aceite do proprietário | 4.3 | FT-38 | Onda 3 comitada (906fd5c), @qa CONCERNS 9,0, em revisão até o merge: overlay vanilla e aliases de `/overlay.html` removidos (URL do OBS na rota do Next). Absorve os aliases da FT-04 |
| FT-40 | #96 | Em revisão | OPS-15 Migração Next | P1 | M | @dev | Painel Next | Aceite do proprietário | 5 | FT-39 (mesmo `server.mjs` da onda 1), FT-05, TS-04 | Onda 2 comitada (ec12ae0), @qa CONCERNS 9,3, em revisão; executa FT-05 e TS-04; `git mv` dos catálogos para `apps/shared/localization/catalogs/` (DP-3 do proprietário); `build:frontend` isolado e imagem; 3-5 h @dev, 1,5-2,5 h @qa. Absorve FT-05 (#85) e FT-07 (#87) (junção aprovada 2026-10-30; FT-07 sujeita à confirmação do @po: o caso de catálogo de comunidade instalado depois do build passou no compose-runtime); #85 e #87 seguem abertas até o OK do dono. |
| FT-41 | rascunho | Bloqueado | OPS-15 Migração Next | P1 | M | @data-engineer | API | Planejamento @data-engineer | 5.1 | FT-40 | Onda 5: @data-engineer confirma linhas vivas `archiveAfterConfirm`; @po aceita a FR-10; depois @dev Red do 404 JSON e remove a rota e `archiveQueue`; 2-4 h @dev, 1,5-2 h @qa |
| FT-42 | rascunho | Bloqueado | OPS-15 Migração Next | P1 | M | @dev | Painel Next | Implementação @dev | 8.1 | FT-41, TS-10 (6 ports provados não vazios) | Onda 4: remover painel vanilla e `apps/web`, reapontar o job `web`; antes do commit do Biome (FT-30); absorve TS-12; 3-5 h @dev, 3-4 h @qa. Inclui a TS-10 (ports classe B) e a TS-12 (testes classe C) como parte da onda 4 (viajam com ela); a TS-10 segue como pré-requisito da remoção. |
| FT-43 | rascunho | Bloqueado | OPS-15 Migração Next | P2 | P | @dev | Infra/CI | Implementação @dev | 8.2 | FT-38, FT-42 | Onda 6: remover `API_ONLY` e `@fastify/static`; @po fecha CA 9/15; 1-2 h @dev, 1 h @qa |
| FT-44 | rascunho | Backlog | OPS-23 Tempo real | P2 | M | @architect | Painel Next | Planejamento @architect | 8 | ST-16, FT-13 | Timeout/AbortSignal nas LEITURAS do painel (`lib/api/client.mjs:27` sem timeout; `loadPanelSnapshot` espera 5 requisições em `Promise.all`): API que aceita a conexão e não responde prende o painel em "Carregando idiomas…"; mutações mantêm o caminho de resultado incerto; severidade baixa-média; escopo candidato da OPS-23, liga à OPS-21; @ux-design-expert (>= 9,0) se mudar texto visível |
| FT-45 | rascunho | Backlog | Qualidade e testes | P1 | P | @architect | Infra/CI | Planejamento @architect | 8.3 | ST-20 | OPS-27 fatia 1: núcleo da verificação (função pura), hook local e ativação documentada; o `@architect` fixa padrões com fontes, hook e lista de exceções; depois `@dev` test-first e `@qa` com Git real |
| FT-46 | rascunho | Backlog | Qualidade e testes | P1 | M | @architect | Infra/CI | Planejamento @architect | 8.3 | FT-45; workflow em série com FT-49 e FT-51 | OPS-27 fatia 2: job de CI em pull requests e verificação dos corpos de PR e de issue (corpo como dado, nunca comentários); depois do desenho do `@architect` e da revisão do workflow pelo `@devops` |
| FT-47 | rascunho | Backlog | Qualidade e testes | P2 | M | @architect | Infra/CI | Planejamento @architect | 8.6 | ST-21 | OPS-28 fatia 1: regras de SQL cru, execução dinâmica de código e SSRF mais o mecanismo de teste das regras; cada regra com fixture positiva, negativa e de evasão |
| FT-48 | rascunho | Backlog | Qualidade e testes | P2 | M | @architect | Infra/CI | Planejamento @architect | 8.6 | FT-47, ST-20 (desenho) | OPS-28 fatia 2: regras de segredo em código, `dangerouslySetInnerHTML` (JSX) e cabeçalhos e cookies; sem lista de padrões duplicada com a OPS-27 |
| FT-49 | rascunho | Backlog | Qualidade e testes | P2 | M | @architect | Infra/CI | Planejamento @architect | 8.5 | ST-22; workflow em série com FT-46 e FT-51 | OPS-29 fatia 1: clone limpo e fluxo de primeiro uso no Linux com Docker real; asserção de estado limpo; regressão plantada deixa o job vermelho |
| FT-50 | rascunho | Backlog | Qualidade e testes | P2 | M | @architect | Infra/CI | Planejamento @architect | 8.5 | FT-49 | OPS-29 fatia 2: primeiro uso em diretório limpo no macOS e no Windows, cada passo rotulado; antes, verificar a capacidade do runner (índice de pesquisas primeiro) |
| FT-51 | rascunho | Backlog | Qualidade e testes | P2 | M | @architect | Infra/CI | Planejamento @architect | 8.4 | ST-23; workflow em série com FT-46 e FT-49 | OPS-30 fatia 1: job de CI dos scripts `*-browser-only` e o teste de contrato do workflow (lista vinda da pasta, sem repetição); nome distinto do job `web` que a onda 4 reaponta |
| FT-52 | rascunho | Backlog | Qualidade e testes | P2 | P | @architect | Infra/CI | Planejamento @architect | 8.4 | FT-51 | OPS-30 fatia 2: prova de estabilidade e política de instabilidade (investigar, nunca repetir até ficar verde); números 10 e 5 são propostas do `@architect` |
| FT-53 | rascunho | Backlog | OPS-22 Recuperação financeira | P3 | P | @architect | API | Planejamento @architect | 8.7 | Pacote da OPS-22 comitado | Gate de 2026-11-05, L-2: manter ou melhorar o 409 `QUEUE_DELETION_REMOTE_DELETE_ATTEMPTED` depois de uma leitura 401 (hoje o painel diz "pode ter chegado à Twitch", não "reautorize") e o `@po` escreve o limite da pausa restaurada na story da OPS-22; se mudar texto visível, plano `@ux-design-expert` >= 9,0; sub-issue da #80 só na hora |
| FT-54 | rascunho | Backlog | OPS-22 Recuperação financeira | P2 | P | @ux-design-expert | Painel Next | Planejamento @ux | 8.7 | Pacote da OPS-22 comitado | Gate de 2026-11-05, L-3: registrar o reconhecimento de UX dos textos no singular `confirm.delete_local.one` e `confirm.delete_converted.one` (en/es/pt-BR) e trocar o "reward" herdado do pt-BR por "recompensa"; depois `@dev` test-first (paridade de localização); sub-issue da #80 só na hora |
| FT-55 | rascunho | Pronto | OPS-22 Recuperação financeira | P2 | P | @dev | API | Implementação @dev | 8.8 | — | Defeito D-6, só diagnóstico: logs estruturados `twitch_integration_degraded` em toda transição para `degraded` (nota do `@architect`, D-A3); causa raiz só com a stream ao vivo (proprietário); mãe OPS-22 (#80), sub-issue só na hora |
| FT-56 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 8.8 | OK do proprietário | Achado de UX: `--danger` indefinido no CSS (aviso de erro do seletor de idioma herda a cor); depende do OK do proprietário; pode dividir ciclo com a FT-57 |
| FT-57 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 8.8 | OK do proprietário | Achado de UX: select de idioma e aviso com texto de 10 px (mínimo 12 px); depende do OK do proprietário |
| FT-58 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 8.8 | — | Achado de UX: foco perdido ao desabilitar o select de idioma durante o salvamento; correção de acessibilidade, sem OK do proprietário |
| FT-59 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 8.8 | FT-54 | Achado de UX: 12 chaves do painel pt-BR ainda com "reward" fora da família da OPS-22 (regra: "recompensa"); sem OK do proprietário |
| FT-60 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 8.8 | FT-54 | Achado de UX: redação es de `confirm.delete_converted.*` ("la comunicación con Twitch" contra "solicitações de sincronização"); correção de paridade, sem OK do proprietário |
| FT-61 | rascunho | Backlog | Estabilização | P2 | P | @ux-design-expert | Overlay/OBS | Planejamento @ux | 8.8 | ST-18 | Achado de UX N-1: informar a altura mínima da Browser Source no formulário do widget e no runbook e colocar a linha de status dentro da caixa do widget; `@ux-design-expert` planeja, `@dev` aplica |
| FT-62 | rascunho | Backlog | Estabilização | P2 | P | @ux-design-expert | Overlay/OBS | Planejamento @ux | 8.8 | FT-61 | Achado de UX N-2: acrescentar sombra de texto ou fundo à linha de status do widget para que fique legível em cenas claras; OK do proprietário, depois `@ux-design-expert` planeja |
| FT-63 | rascunho | Backlog | Estabilização | P1 | P | @dev | Overlay/OBS | Implementação @dev | 3 | OW-18 | Achado de UX N-3: listar a URL legada `/overlay.html` no runbook da OPS-25 e verificar se existe um tipo de widget de nome da fila (se não, propor uma story); `@dev` edita o runbook; `@po` decide a story |
| FT-64 | rascunho | Backlog | Estabilização | P2 | P | @qa | Overlay/OBS | Gate @qa | 8.8 | ST-18 | Achado de UX N-4: verificar um build de produção (`next build`) no OBS nativo, incluindo a ausência do selo de desenvolvimento do Next; `@qa` executa |
| FT-65 | rascunho | Backlog | Estabilização | P3 | P | @dev | Overlay/OBS | Implementação @dev | 17 | — | Achado de UX N-5: nota no runbook: nunca transmitir com `dev:start` (selo de desenvolvimento do Next e comportamento só de desenvolvimento na Browser Source); `@dev` edita o runbook |
| FT-66 | rascunho | Backlog | Estabilização | P3 | P | @dev | Infra/CI | Implementação @dev | 17 | — | O banner do `dev:start` deve mostrar `https://localhost:3000` (o endereço em que a sessão vale), e não `127.0.0.1`; `@dev` corrige |
| FT-67 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 17 | — | O painel deve dizer que a sessão não vale em `127.0.0.1` em vez do texto genérico `panel.error.generic`; `@ux-design-expert` define o texto, `@dev` aplica |
| FT-68 | rascunho | Backlog | Estabilização | P3 | P | @dev | Infra/CI | Implementação @dev | 17 | — | O desligamento gracioso da API sob `node --watch` trava depois de trocar arquivos e a API não volta (só dev); `@architect` ou `@dev` confirma a causa, depois `@dev` test-first |
| FT-69 | rascunho | Backlog | OPS-22 Recuperação financeira | P3 | P | @dev | API | Implementação @dev | 17 | ST-15 | A reconciliação não deve sinalizar `partial`/`reward_verification_failed` para uma recompensa que o próprio produto excluiu (404 esperado); `@architect` decide, `@dev` aplica |
| FT-70 | rascunho | Backlog | Estabilização | P3 | P | @ux-design-expert | Painel Next | Planejamento @ux | 17 | — | Documentar que o segundo resgate de quem já tem entrada ativa é reembolsado automaticamente (`duplicate_active_entry`); `@ux-design-expert` define onde, depois docs en e pt-BR |
| FT-71 | rascunho | Backlog | Chat e mensagens | P2 | M | @ux-design-expert | Twitch/worker | Planejamento @ux | 8.9 | ST-24 | OPS-31 fatia a: avisos de chat (entrada, fim de atendimento, pausa/fechamento) e textos nos 3 idiomas; primeiro da ordem |
| FT-72 | rascunho | Backlog | Chat e mensagens | P2 | M | @ux-design-expert | Twitch/worker | Planejamento @ux | 8.9 | ST-24, FT-71 | OPS-31 fatia b: não compareceu, pular e reordenar com mensagem no chat; em entrada de grupo especial o painel pergunta ao streamer na hora se devolve (sem devolução automática) |
| FT-73 | rascunho | Backlog | Chat e mensagens | P2 | P | @ux-design-expert | Overlay/OBS | Planejamento @ux | 8.9 | ST-24; ST-16 | OPS-31 fatia c: "próximo" no widget da conta |
| FT-74 | rascunho | Backlog | OPS-22 Recuperação financeira | P2 | G | @architect | API | Planejamento @architect | 8.9 | ST-24 | OPS-31 fatia d: `settlement` por fila, grupos de devolução e lista própria (modelo de dados, painel); `@architect` e `@data-engineer` em um desenho só com a OPS-20 |
| FT-75 | rascunho | Backlog | OPS-22 Recuperação financeira | P2 | G | @architect | Twitch/worker | Planejamento @architect | 8.9 | FT-74 | OPS-31 fatia e: consulta de grupo, escopos opcionais (um por grupo ativado) e reautorização |
| FT-76 | rascunho | Backlog | OPS-22 Recuperação financeira | P2 | G | @dev | API | Implementação @dev | 8.9 | FT-74, FT-75 | OPS-31 fatia f: devolução ao terminar o atendimento (uma intenção terminal por resgate); cancelar/pular/não compareceu: o streamer decide na hora |
| FT-77 | rascunho | Backlog | OPS-22 Recuperação financeira | P2 | M | @ux-design-expert | Painel Next | Planejamento @ux | 8.9 | FT-75, FT-76 | OPS-31 fatia g: estado "verificar grupo" no painel (nunca devolver nem cumprir sozinho) |
| FT-78 | rascunho | Backlog | Qualidade e testes | P2 | M | @qa | Twitch/worker | Gate @qa | 8.9 | FT-71..FT-77 (por grupo); OW-03 | OPS-31 fatia h: testes no canal de testes SubaruShogun (seis itens que só um teste real fecha); `@qa` executa com veredito |
| FT-79 | rascunho | Backlog | Chat e mensagens | P2 | M | @analyst | Docs/processo | Planejamento @po | 9.0 | ST-24 | OPS-32 fatia a: catálogo versionado de jogos, modos e ciclos (esquema, fuso fixo, alarme de CI) e confirmação do dono por linha na contagem regressiva do jogo; primeiro da ordem |
| FT-80 | rascunho | Backlog | Chat e mensagens | P2 | M | @ux-design-expert | Painel Next | Planejamento @ux | 9.0 | FT-79 | OPS-32 fatia b: escolha do jogo e do servidor e sugestão de filas e recompensas (presets editáveis; só cria depois da confirmação) |
| FT-81 | rascunho | Backlog | Chat e mensagens | P2 | G | @architect | Twitch/worker | Planejamento @architect | 9.0 | FT-79, FT-82, FT-76 | OPS-32 fatia c: reinício automático idempotente por (fila, ciclo) e estado "calendário vencido" (recusa reiniciar sem linha futura confirmada) |
| FT-82 | rascunho | Backlog | Chat e mensagens | P2 | G | @architect | Banco de dados | Planejamento @architect | 9.0 | FT-74, FT-76 | OPS-32 fatia d: guia "Filas antigas" e retenção de 7 dias (arquivo atômico, devolução por pessoa ou em lote, expurgo de ids); `@data-engineer` no esquema |
| FT-83 | rascunho | Backlog | Chat e mensagens | P2 | M | @ux-design-expert | Painel Next | Planejamento @ux | 9.0 | FT-82 | OPS-32 fatia e: política padrão nas Configurações (devolver, manter, cumprir; valores finais do `@po`/`@architect`) e aviso nos dias 5 a 6 e 24 h antes do fim |
| FT-84 | rascunho | Backlog | Chat e mensagens | P2 | G | @dev | Twitch/worker | Implementação @dev | 9.0 | FT-82, FT-83 | OPS-32 fatia f: cancelamentos em lote no fim da retenção (50 ids por chamada, espera em 429, 404 como feito, retomada após parada) |
| FT-85 | rascunho | Backlog | Chat e mensagens | P2 | M | @qa | Twitch/worker | Gate @qa | 9.0 | FT-79..FT-84 (por grupo); OW-03 | OPS-32 fatia g: testes no canal de testes SubaruShogun (quatro itens que só um teste real fecha: T1 a T4); `@qa` executa com veredito |
| FT-86 | rascunho | Backlog | OPS-24 TypeScript e Biome | P3 | M | @architect | API | Planejamento @architect | 20 | ST-26; ST-17 (TS-0) | OPS-34 fatia a: linha de base de erros, `tsconfig.tests.json` sem regra relaxada e catraca; pós-beta |
| FT-87 | rascunho | Backlog | OPS-24 TypeScript e Biome | P3 | M | @dev | API | Implementação @dev | 20 | FT-86 | OPS-34 fatia b: `tests/helpers`, `tests/platform` e fakes tipados a partir dos tipos reais; pós-beta |
| FT-88 | rascunho | Backlog | OPS-24 TypeScript e Biome | P3 | G | @dev | API | Implementação @dev | 20 | FT-87 | OPS-34 fatia c: `tests/unit` em lotes (172 arquivos) até 0 erros, sem `@ts-ignore` injustificado; pós-beta |
| FT-89 | rascunho | Backlog | OPS-24 TypeScript e Biome | P3 | M | @qa | API | Gate @qa | 20 | FT-88 | OPS-34 fatia d: `tests/integration` e `tests/e2e`, dobrar em `npm run typecheck`, remover catraca, job de CI e prova por mutação; veredito do `@qa`; pós-beta |
| GV-01 | rascunho | Pronto | Governança | P0 | P | @architect | Docs/processo | Planejamento @architect | 1 | — | Reescrever "nunca comentar"; @dev atualiza o teste; @qa valida. PASSADA ÚNICA DE REGRAS (dono, 2026-10-30): GV-01..GV-08 e GV-10..GV-12; @architect aplica, @qa faz uma revisão de conteúdo (GV-10), @devops comita; GV-09 (CI) viaja com a TS-06 no ciclo da TS-02. |
| GV-13 | #94 | Backlog | Documentação | P2 | P | @sm | Docs/processo | Nenhum | 16 | — | Issue-mãe do roadmap Documentação e chat; @devops vincula as sub-issues #40, #73, #65, #48 (ST-12, ST-11, ST-06/OPS-14, ST-13/DOC-3); OPS-14 sem arquivo de story: lacuna de rastreabilidade |
| TS-01 | rascunho | Em revisão | Qualidade e testes | P2 | P | Proprietário | Painel Next | Nenhum | 11 | — | Executada na onda 0 (FT-37, 08e84cb) sob a autorização do cutover incremental. |
| TS-02 | rascunho | Pronto | Qualidade e testes | P2 | P | @dev | Docs/processo | Implementação @dev | 11 | — | D-12 = A (dono, 2026-10-30): o `@dev` remove os 3 testes de status histórico e o `@qa` confirma que nenhuma regra atual perdeu cobertura; o `@devops` abre a issue. CICLO ÚNICO DE TESTES (dono, 2026-10-30): TS-02, TS-03, TS-05, TS-06, TS-09 e a GV-09 (CI, junto da TS-06); a TS-01 já foi feita na onda 0. A TS-05 usa as medições do ciclo da TS-07 (TS-11). |
| TS-04 | rascunho | Bloqueado | Qualidade e testes | P1 | P | @dev | Painel Next | Implementação @dev | 5 | FT-05 | Parcial: checagem de caminho em string entregue na onda 2 (FT-40); fusão do teste de fronteira duplicado fica para a onda 4 (FT-42); segue Bloqueado |
| TS-07 | rascunho | Pronto | Qualidade e testes | P2 | G | @dev | Infra/CI | Implementação @dev | 14 | TS-11 (medições primeiro) | D-13 = A (dono, 2026-10-30). ORDEM: a TS-11 mede primeiro (tempos unitários isolados, contagem de integração, primeiro CI da branch) e só depois a TS-07 implementa, se o ganho se confirmar; o card arquivado da TS-11 não é recriado. CICLO ÚNICO (dono, 2026-10-30): TS-07, TS-08 e TS-11 (medições primeiro). |
| TS-15 | rascunho | Concluído | Qualidade e testes | P2 | P | @dev | Infra/CI | Nenhum | 11 | — | Concluída: correção 0644cec (PR #101); gate @qa de 2026-10-30; o defeito do harness M-2 foi resolvido em 8bb05d8. |
| TS-16 | rascunho | Bloqueado | OPS-24 TypeScript e Biome | P2 | M | @architect | Painel Next | Planejamento @architect | 16 | FT-30, FT-42 | Tipar o JSX do painel Next e devolvê-lo ao `typecheck:web` (59 erros em 14 arquivos, `frontend-jsx-typecheck-backlog.md`); dentro da OPS-24; sem cast nem ignore; a contagem não pode crescer |
| TS-17 | rascunho | Backlog | Qualidade e testes | P2 | M | @po | Infra/CI | Planejamento @po | 8.4 | ST-23 | Entregue pela ST-23 (OPS-30), story em Draft desde 2026-11-04 (ideia nº 1): job de CI com os scripts `*-browser-only` (12 no levantamento, 13 arquivos em 2026-11-04; Next dev em HTTPS + Chrome, ~10 s cada); hoje nenhum workflow os roda e o queue-lifecycle ficou quebrado 4/4 sem alerta; o `@po` valida; o `@devops` cria a issue na hora |
| TS-18 | rascunho | Backlog | Qualidade e testes | P2 | P | @dev | Banco de dados | Implementação @dev | 8.7 | Pacote da OPS-22 comitado | Gate de 2026-11-05, L-1: o PG36-16 afirma o `isOpen` local depois de um DELETE tardio (`open_unknown`) ou o `@data-engineer` documenta a semântica do flag; ciclo possível com TS-19 e TS-20 |
| TS-19 | rascunho | Backlog | Qualidade e testes | P2 | M | @qa | Infra/CI | Gate @qa | 8.7 | Pacote da OPS-22 comitado | Gate de 2026-11-05, M-2: o `@qa` reproduz as mutações M2, M3, M5, M7, M8, M11, M15, M16 e M19 do plano da OPS-22 em cópia isolada e restaura byte a byte; o `@dev` só entra se alguma sobreviver |
| TS-20 | rascunho | Backlog | Qualidade e testes | P3 | P | @data-engineer | Banco de dados | Planejamento @data-engineer | 8.7 | Pacote da OPS-22 comitado | Gate de 2026-11-05, item (g): sonda de deadlock para a ordem de locks `retryOutboxManually` x `requestQueueDeletion` em PostgreSQL isolado (um lado aborta com 40P01 e vira 5xx genérico, nunca trava); inversão aceita, não bloqueante |
| TS-21 | rascunho | Backlog | Qualidade e testes | P2 | P | @dev | Infra/CI | Implementação @dev | 8.8 | Workflows em série com FT-46, FT-49 e FT-51 | `queue: max` nos workflows do GitHub e `actionlint` verde; escopo da 0.4.0-beta (decisão do proprietário, 2026-11-05) |
| TS-22 | rascunho | Backlog | Qualidade e testes | P2 | P | @dev | Infra/CI | Pesquisa @analyst | 8.8 | TS-15 | Estabilizar `compose-runtime.test.js:1022` (M-2b): depois de `page.reload` o botão "Mostrar esta fila para viewers" do card da fila não ficou visível em 30 s (1 de 3 execuções completas); Nota de pesquisa do `@analyst`, depois correção do `@dev` |
| TS-23 | rascunho | Backlog | Estabilização | P2 | P | @qa | Overlay/OBS | Gate @qa | 8.8 | ST-18, produto Compose | Executar o AC-W-3 do runbook da OPS-25: reiniciar a API no mesmo banco e conferir que o widget se recupera; `@qa` executa em um produto Compose |
| TS-24 | rascunho | Backlog | Qualidade e testes | P3 | P | @dev | Twitch/worker | Implementação @dev | 17 | OW-03 | Sonda ao vivo do `!fila ping`: script que amostra o `/health` (`twitch_api_ping_ms`) em torno da resposta do chat para provar a igualdade dentro da janela de 30 s (AC-D8-9); `@dev` escreve a sonda, depois execução ao vivo com o proprietário |
| TS-25 | rascunho | Backlog | OPS-22 Recuperação financeira | P3 | P | @qa | API | Gate @qa | 17 | OW-03, ST-15 | Checagem ao vivo do cancelamento bem-sucedido da exclusão de uma fila (OPS-22), com um resgate ainda aguardando o reembolso; `@qa` agenda com o proprietário |
| TS-26 | rascunho | Backlog | Estabilização | P2 | M | @ux-design-expert | Painel Next | Planejamento @ux | 8.8 | ST-18, OW-03 | Executar o AC-W-6 (cenas escura e clara, legibilidade da linha de status em pixels) e o checklist mobile DP-4, com leitor de tela e teclado; `@ux-design-expert` e `@qa` executam |
| TS-27 | rascunho | Backlog | Estabilização | P2 | M | @qa | Twitch/worker | Gate @qa | 8.8 | ST-15, OW-03 | Testar a rejeição do resgate pelo criador na fila da Twitch (OWN-13 parcial) e o reembolso ao remover uma entrada chamada, no canal de testes exclusivo; `@qa` executa com veredito |
| OW-01 | rascunho | Pronto | OPS-15 Migração Next | P1 | M | Proprietário | Infra/CI | Aceite do proprietário | 10 | — | Agendar ciclo do instalador Windows em Docker real. LISTA WINDOWS (OW-01, OW-02): uma sessão do proprietário. |
| OW-03 | rascunho | Pronto | Estabilização | P1 | P | Proprietário | Overlay/OBS | Aceite do proprietário | 3 | — | Retestar o OBS nativo (certificado, transparência, recarga) LISTA OBS E TWITCH REAIS (OW-03, OW-04, OW-05, OW-06, OW-16, OW-17): uma sessão do proprietário; OW-06 depende da FT-01 e OW-17 da ST-19, então itens bloqueados esperam dentro da lista. |
| OW-07 | rascunho | Bloqueado | OPS-15 Migração Next | P3 | P | Proprietário | Infra/CI | Aceite do proprietário | 10 | acesso a um Mac (proprietário) | D-05 = B (dono, marcada na issue #69 e registrada em 2026-11-05): arranjar um Mac e validar antes do `rc`; sem acesso a um Mac o card fica Bloqueado e nenhum resultado de macOS é afirmado. LISTA macOS (OW-07). |
| OW-10 | rascunho | Concluído | OPS-15 Migração Next | P2 | P | Proprietário | Painel Next | Aceite do proprietário | 6 | — | Concluída em 2026-11-05: D-08 = A na issue #83 (seletor de idioma delegado ao plano de UX da FT-01). LISTA DE DECISÕES (OW-10..OW-15): OW-11 só depois da FT-09; a OW-13 (push) já foi feita, PR ou dispatch é decisão à parte. |
| IDX-102 | #102 | Aguardando decisão | Governança | P1 | P | Proprietário | Docs/processo | Nenhum | 17 | — | Issue índice "Decisões do dono" (ações A-01..A-08 e decisões sem issue de origem); NÃO é item do inventário (por isso não tem ID de inventário); o `@devops` a mantém e lê as marcações a cada sincronização |

**Contagem (atualizada em 2026-11-06, quinta):** 168 itens do inventário (25 ST, 85 FT, 13 GV, 27 TS, 18 OW). Cards ativos: **122** = 36 cards de issue (com a índice #102) + 86 rascunhos (1 ST, 63 FT, 1 GV, 17 TS, 4 OW; contados por linhas, no lugar da divisão anterior 33 + 81); as 122 linhas são os 121 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **49** (sem mudança); 171 cards no total. Por Situação, os 122 cards ativos: Backlog 56, Rascunho 8, Aguardando decisão 1, Pronto 13, Em andamento 5, Em revisão 8, Bloqueado 28, Concluído 3. Mudanças desta atualização: ST-24 de Rascunho para Pronto (issue #115, correção); 8 cards acrescentados (ST-25 como Rascunho; FT-79..FT-85 como Backlog). Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1; a soma por Situação deve igualar o total de ativos.

**Contagem (atualizada em 2026-11-06, quarta; substituída acima):** 160 itens do inventário (24 ST, 78 FT, 13 GV, 27 TS, 18 OW). Cards ativos: **114** = 33 cards de issue + 81 rascunhos (3 ST, 56 FT, 1 GV, 17 TS, 4 OW); as 114 linhas são os 113 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **49** (sem mudança); 163 cards no total. Por Situação, os 114 cards ativos: Backlog 49, Rascunho 8, Aguardando decisão 1, Pronto 12, Em andamento 5, Em revisão 8, Bloqueado 28, Concluído 3. Mudanças desta atualização: 9 cards acrescentados (ST-24 como Rascunho; FT-71..FT-78 como Backlog). Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1; a soma por Situação deve igualar o total de ativos.

**Contagem (atualizada em 2026-11-06, terceira; substituída acima):** 151 itens do inventário (23 ST, 70 FT, 13 GV, 27 TS, 18 OW). Cards ativos: **105** = 33 cards de issue + 72 rascunhos (2 ST, 48 FT, 1 GV, 17 TS, 4 OW); as 105 linhas são os 104 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **49** = 46 por fusão (seção 5.1) + 2 legados (#17, #18, D-14) + OW-18 (dispensada pelo proprietário em 2026-11-05, arquivada, nunca apagada); 154 cards no total. Por Situação, os 105 cards ativos: Backlog 41, Rascunho 7, Aguardando decisão 1, Pronto 12, Em andamento 5, Em revisão 8, Bloqueado 28, Concluído 3. Mudanças desta atualização: FT-10 de Bloqueado para Concluído; FT-09 de Bloqueado para Pronto; 4 cards acrescentados em Backlog (FT-68, FT-69, FT-70, TS-27). Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1 (46 linhas fundidas, os 2 cards legados e a OW-18); a soma por Situação deve fechar o total de ativos.

**Contagem (atualizada em 2026-11-06, após a release v0.3.0-beta; superada acima):** 147 itens do inventário (23 ST, 67 FT, 13 GV, 26 TS, 18 OW). Cards ativos: **101** = 33 cards de issue + 68 rascunhos (2 ST, 45 FT, 1 GV, 16 TS, 4 OW); as 101 linhas são os 100 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **49** = 46 por fusão (seção 5.1) + 2 legados (#17, #18, D-14) + OW-18 (dispensada pelo proprietário em 2026-11-05, arquivada, nunca apagada); 150 cards no total. Por Situação, os 101 cards ativos: Backlog 37, Rascunho 7, Aguardando decisão 1, Pronto 11, Em andamento 5, Em revisão 8, Bloqueado 30, Concluído 2. Mudanças desta atualização: OW-18 (estava Pronto) dispensada pelo proprietário e arquivada; OW-10 (estava Aguardando decisão) concluída pela D-08 = A. Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1 (46 linhas fundidas, os 2 cards legados e a OW-18); a soma por Situação deve fechar o total ativo.

**Contagem (atualizada em 2026-11-06):** 147 itens do inventário (23 ST, 67 FT, 13 GV, 26 TS, 18 OW). Cards ativos: **102** = 33 cards de issue + 69 rascunhos (2 ST, 45 FT, 1 GV, 16 TS, 5 OW); as 102 linhas são os 101 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **48** = 46 por fusão (seção 5.1) + 2 legados (#17, #18, D-14); 150 cards no total. Por Situação, os 102 cards ativos: Backlog 37, Rascunho 7, Aguardando decisão 2, Pronto 12, Em andamento 5, Em revisão 8, Bloqueado 30, Concluído 1. Mudanças nesta atualização: 13 cards acrescentados (12 em Backlog, OW-18 em Pronto). Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1 (46 linhas fundidas mais os 2 cards legados); a soma por Situação deve igualar o total de ativos. As contagens da segunda atualização de 2026-11-05 (134 itens, 89 ativos, 137 cards) ficam superadas.

**Contagem (atualizada em 2026-11-05, segunda; superada acima):** 134 itens do inventário (23 ST, 60 FT, 13 GV, 21 TS, 17 OW). Cards ativos: **89** = 33 cards de issue + 56 rascunhos (2 ST, 38 FT, 1 GV, 11 TS, 4 OW); as 89 linhas são os 88 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **48** = 46 por fusão (seção 5.1) + 2 legados (#17, #18, D-14); 137 cards no total. Por Situação, os 89 cards ativos: Backlog 25, Rascunho 7, Aguardando decisão 2, Pronto 11, Em andamento 5, Em revisão 8, Bloqueado 30, Concluído 1. Mudanças desta atualização: 7 cards acrescentados (FT-55 como Pronto; FT-56..FT-60 e TS-21 como Backlog). Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1 (46 linhas de fusão mais os 2 cards legados); a soma por Situação deve fechar com o total ativo. As contagens da primeira atualização de 2026-11-05 (127 itens, 82 ativos, 130 cards) ficam superadas.

**Contagem (atualizada em 2026-11-05, primeira; superada acima):** 127 itens do inventário (23 ST, 54 FT, 13 GV, 20 TS, 17 OW). Cards ativos: **82** = 33 cards de issue + 49 rascunhos (2 ST, 32 FT, 1 GV, 10 TS, 4 OW); as 82 linhas são os 81 IDs ativos do inventário mais a issue índice #102 (`IDX-102`); arquivados: **48** = 46 por fusão (seção 5.1) + 2 legados (#17, #18, D-14); 130 cards no total. Por Situação, os 82 cards ativos: Backlog 19, Rascunho 7, Aguardando decisão 2, Pronto 10, Em andamento 5, Em revisão 8, Bloqueado 30, Concluído 1. Mudanças desta atualização: 5 cards acrescentados como Backlog (FT-53, FT-54, TS-18, TS-19, TS-20), a linha `IDX-102` acrescentada, a OW-07 de Aguardando decisão para Bloqueado (D-05 = B), ST-20..ST-23 de rascunho para cards de issue (#104, #107, #106, #105), o card da ST-18 de #57 para rascunho. Método (como o `@qa` confere): contar as linhas da tabela de cards acima (uma por card ativo) e somar a tabela de arquivados da seção 5.1 (46 linhas de fusão mais os 2 cards legados); a soma por Situação deve fechar com o total ativo. O quadro real de 2026-11-05 é explicado contra estas contagens na seção 5.3. As contagens anteriores (122 itens, 76 ativos e 124 cards na segunda atualização de 2026-11-04; 110 itens, 64 ativos e 112 cards na primeira; 66 ativos e 46 arquivados em 2026-10-30; 107 itens e 109 cards em 2026-10-28) ficam superadas; o histórico das atualizações antigas permanece acima.

**Histórico (2026-10-28):** 107 itens do inventário (19 ST, 43 FT, 13 GV, 15 TS, 17 OW) = 28 issues + 79 rascunhos (109 cards com os 2 legados). Por Situação: Backlog 5 (TS-15 acrescentado), Rascunho 3, Aguardando decisão 18, Pronto 24, Em andamento 5, Em revisão 4, Bloqueado 47, Concluído 1 (OW-09). Quinta atualização: ST-18, ST-19, TS-13, TS-14 e OW-17 acrescentados como Bloqueado, GV-13 (#94) acrescentada como Backlog, ST-04 passou de Em revisão para Rascunho (validação pendente, P2), ST-07 (#74) incorporada à OPS-22 (Fase OPS-22, sem story própria). Mudanças desta atualização: FT-37..FT-43 acrescentadas (Em revisão 1, Pronto 1, Bloqueado 5) e OW-09 passou de Aguardando decisão para Concluído. Antes: ST-15, ST-16, ST-17 e FT-24 passaram a Pronto após o GO do @po (terceira atualização). Dependências nativas a acrescentar: as issues da OPS-22 e da OPS-23 bloqueiam o item de corte (FT-10); a FT-23 é bloqueada pela FT-28 e pela FT-26. Sexta atualização (2026-10-28): FT-40 (#96, onda 2 comitada em ec12ae0, QA CONCERNS 9,3) e FT-05 (#85) passaram para Em revisão; a TS-04 segue Bloqueado (parcial).

### 5.1 Cards arquivados (fundidos em 2026-10-30)

Fusões aprovadas pelo proprietário (dois lotes, registradas no [inventário](backlog-inventory.md)). Um ID fundido continua no inventário por rastreabilidade e o card dele é **arquivado, não apagado**; o card sobrevivente carrega o trabalho. Na tabela de cards acima, leia a dependência de um ID fundido como dependência do card sobrevivente. Nenhuma issue é fechada por uma fusão: o `@devops` apenas edita o corpo principal das issues envolvidas para citar a fusão, e fechar exige o OK do proprietário. Cards arquivados: **46** por fusão (a tabela abaixo), mais os 2 cards legados #17 e #18 arquivados pela D-14 (2026-10-30, opção A, que não são IDs do inventário) = **48**.

| ID | Card na fusão | Situação na fusão | Fundido em | Lote | Nota |
|---|---|---|---|---|---|
| ST-04 | #57 | Rascunho | ST-18 | A | A #57 segue aberta e vira acompanhamento da OPS-25. |
| ST-08 | #72 | Backlog | ST-06 | A | A OPS-16 (#72) é dobrada na OPS-14 (#65). |
| FT-03 | rascunho | Bloqueado | FT-06 | A |  |
| FT-05 | #85 | Em revisão | FT-40 | A |  |
| FT-07 | #87 | Em andamento | FT-40 | A | Sujeita à confirmação do `@po` para a FT-07 (o caso de catálogo de comunidade instalado depois do build passou no compose-runtime). |
| FT-08 | #88 | Pronto | FT-02 | A |  |
| FT-12 | rascunho | Bloqueado | FT-11 | A |  |
| FT-15 | rascunho | Bloqueado | FT-14 | A |  |
| FT-16 | rascunho | Bloqueado | FT-13 | A |  |
| FT-26 | #99 | Bloqueado | FT-25 | A |  |
| FT-29 | rascunho | Bloqueado | FT-28 | A |  |
| FT-36 | #100 | Bloqueado | FT-25 | A |  |
| GV-02 | rascunho | Pronto | GV-01 | B |  |
| GV-03 | rascunho | Pronto | GV-01 | B |  |
| GV-04 | rascunho | Pronto | GV-01 | B |  |
| GV-05 | rascunho | Pronto | GV-01 | B |  |
| GV-06 | rascunho | Pronto | GV-01 | B |  |
| GV-07 | rascunho | Pronto | GV-01 | B |  |
| GV-08 | rascunho | Pronto | GV-01 | B |  |
| GV-09 | rascunho | Pronto | TS-02 | B |  |
| GV-10 | rascunho | Bloqueado | GV-01 | B |  |
| GV-11 | rascunho | Pronto | GV-01 | B |  |
| GV-12 | rascunho | Pronto | GV-01 | B |  |
| TS-03 | rascunho | Aguardando decisão | TS-02 | B |  |
| TS-05 | rascunho | Aguardando decisão | TS-02 | B |  |
| TS-06 | rascunho | Aguardando decisão | TS-02 | B |  |
| TS-08 | rascunho | Bloqueado | TS-07 | B |  |
| TS-09 | rascunho | Aguardando decisão | TS-02 | B |  |
| TS-10 | rascunho | Bloqueado | FT-42 | B | Viaja com a onda 4; a TS-10 continua sendo pré-requisito da remoção. |
| TS-11 | rascunho | Bloqueado | TS-07 | B |  |
| TS-12 | rascunho | Bloqueado | FT-42 | B | Viaja com a onda 4; a TS-10 continua sendo pré-requisito da remoção. |
| TS-13 | rascunho | Bloqueado | ST-19 | B | Parte da story OPS-26. |
| TS-14 | rascunho | Bloqueado | ST-19 | B | Parte da story OPS-26. |
| OW-02 | rascunho | Pronto | OW-01 | B |  |
| OW-04 | rascunho | Aguardando decisão | OW-03 | B |  |
| OW-05 | rascunho | Aguardando decisão | OW-03 | B |  |
| OW-06 | rascunho | Bloqueado | OW-03 | B |  |
| OW-08 | rascunho | Aguardando decisão | — (arquivada) | B | Já decididas; arquivadas. |
| OW-09 | rascunho | Concluído | — (arquivada) | B | Já decididas; arquivadas. |
| OW-11 | rascunho | Bloqueado | OW-10 | B |  |
| OW-12 | rascunho | Aguardando decisão | OW-10 | B |  |
| OW-13 | rascunho | Aguardando decisão | OW-10 | B |  |
| OW-14 | rascunho | Aguardando decisão | OW-10 | B |  |
| OW-15 | rascunho | Aguardando decisão | OW-10 | B |  |
| OW-16 | rascunho | Aguardando decisão | OW-03 | B |  |
| OW-17 | rascunho | Bloqueado | OW-03 | B |  |
| OW-18 | rascunho | Pronto | — | — | Dispensada pelo proprietário em 2026-11-05 (não é fusão); arquivada, não apagada. |

### 5.2 Como decidir pelo quadro

O proprietário decide no **corpo da issue**, não no quadro. Cada issue aberta tem a seção `## Decisões do dono` com caixas (um bloco por decisão, opção recomendada primeiro, campo "Observação" opcional) e a seção `## Gates`, que só o `@devops` marca. Decisões sem issue de origem ficam na issue índice "Decisões do dono". Os blocos prontos e o mapa D-NN para issue estão no [painel de decisões do proprietário](owner-decisions-panel.md); o formato do corpo está no [modelo de corpo de issue](issue-body-template.md).

- **Cards "Aguardando decisão":** o "Próximo passo" diz onde decidir: "Decidir D-NN na issue #N" (ou "na issue Decisões do dono" para itens sem issue de origem). Hoje (depois das marcações de 2026-10-30 e 2026-11-05): OW-10 (D-08, #83) e a issue índice #102 (`IDX-102`); a OW-07 saiu da coluna em 2026-11-05 (D-05 = B, agora Bloqueado). A ST-11 (D-01), a TS-02 (D-12) e a TS-07 (D-13) saíram da coluna; as demais decisões (D-02..D-04, D-06, D-07, D-09..D-11) não têm card nessa coluna e aparecem só no corpo da issue.
- **Depois que o proprietário marca uma opção:** na próxima sincronização o `@devops` registra a decisão (seção 6 do painel), move o card de Aguardando decisão para a Situação indicada em "Efeito no quadro" e avisa o orquestrador. Zero ou duas marcas, ou texto livre, voltam ao orquestrador.
- **As contagens não mudam** por esta seção: 82 cards ativos, 48 arquivados (46 por fusão + os 2 cards legados arquivados pela D-14), 127 itens do inventário.

### 5.3 Reconciliação do quadro real (2026-11-05)

`gh project item-list 5` somente leitura em 2026-11-05: **77 itens ativos = 33 issues + 44 rascunhos** (o gate de QA, L-5, informou 77 contra os 76 do desenho). Os 77 e os 76 diferem por exatamente um card, e os cinco itens desta atualização ainda não foram carregados:

| Passo | Issues | Rascunhos | Total | Explicação |
|---|---|---|---|---|
| Desenho antes desta atualização (2026-11-04, segunda) | 29 | 47 | 76 | 29 cards de issue (com a #57 como card da ST-18) + 47 rascunhos (com ST-20..ST-23) |
| ST-20..ST-23 viraram as issues #104, #107, #106, #105 | +4 | -4 | 0 | o `@devops` criou as quatro issues de story; os cards delas são cards de issue agora |
| ST-18: o card #57 nunca existiu no quadro real | -1 | +1 | 0 | a ST-18 é rascunho; a #57 segue aberta sem card até existir a issue da OPS-25 |
| Issue índice #102 "Decisões do dono" | +1 | 0 | +1 | ela tem card (Aguardando decisão, Ordem 17) mas não é item do inventário; o desenho não a contava |
| **Quadro real 2026-11-05** | **33** | **44** | **77** | confere com a lista de itens lida |
| Os 5 itens novos desta atualização (FT-53, FT-54, TS-18, TS-19, TS-20), rascunhos a carregar pelo `@devops` | 0 | +5 | +5 | |
| **Plano depois desta atualização** | **33** | **49** | **82** | a contagem da tabela da seção 5 |

Por Situação, o quadro real (Backlog 14, Bloqueado 29, Em andamento 5, Pronto 10, Em revisão 8, Rascunho 7, Aguardando decisão 3, Concluído 1) contra o plano desta atualização sem os 5 cards novos (Backlog 13, Bloqueado 31, Em andamento 4, Pronto 13, Em revisão 5, Rascunho 7, Aguardando decisão 2, Concluído 2 = 77):

- OW-07: o quadro ainda diz Aguardando decisão; o plano diz Bloqueado (D-05 = B). O `@devops` a move na próxima sincronização (Aguardando decisão 3 para 2, Bloqueado 29 para 30).
- Seis cards estão à frente da tabela ou diferentes dela, porque o proprietário e o `@devops` os moveram no quadro; a tabela mantém o valor planejado até o `@devops` confirmar o motivo na próxima sincronização (esta atualização não o adivinha): ST-05 (#19) tabela Em revisão, quadro Backlog; FT-21 (#89), FT-22 (#90) e FT-24 (#82) tabela Pronto, quadro Em revisão; ST-15 (#80) tabela Pronto, quadro Em andamento; FT-04 tabela Bloqueado, quadro Pronto; TS-01 tabela Concluído, quadro Em revisão. Depois que a OW-07 se mover, esses seis explicam todas as outras diferenças (Backlog +1, Em revisão +3, Pronto -3, Em andamento +1, Bloqueado -1, Concluído -1).
- **Confirmado em 2026-11-05 pelo `@devops`:** nos sete cards (ST-05, FT-21, FT-22, FT-24, ST-15, FT-04, TS-01) o quadro real estava certo (movimentos do dono ou de gates liberados) e a tabela foi corrigida para o valor do quadro; Situação, Prioridade e Ordem do dono foram preservadas. A OW-07 foi movida para Bloqueado e os cinco rascunhos (FT-53, FT-54, TS-18, TS-19, TS-20) foram carregados: o quadro tem 82 cards ativos.
- Os cards arquivados por fusão e os legados (48) não aparecem na lista de itens e não foram relidos; o total de arquivados vem da seção 5.1.

### 5.4 Escopo planejado da 0.4.0-beta (decisão do proprietário, 2026-11-05)

O proprietário decidiu que o próximo bump (0.4.0-beta) leva os itens abaixo. Nada aqui autoriza um bump: a política de versão do `AGENTS.md` continua valendo (o Orion decide e o `@devops` executa em alpha/beta, avisando o proprietário).

| Item | IDs |
|---|---|
| D-7 atualizações do painel em tempo real (SSE) | ST-16 / OPS-23 (FT-27..FT-29) |
| Timeout de leitura nas requisições do painel | FT-44 |
| FT-41 linha L1: corrigir `retryOutboxManually` para linhas legadas | FT-41-L1 |
| Comando `status` (fatia B da OPS-26; a fatia A, `ping`, vai antes do bump) | ST-19 / OPS-26, TS-14 |
| Acompanhamentos do gate do pacote da OPS-22 | TS-19, TS-20 |
| Tipar o JSX do painel Next | TS-16 (OPS-24) |
| Job de CI dos scripts `*-browser-only` | TS-17 / ST-23 / OPS-30 (FT-51, FT-52) |
| `queue: max` nos workflows (`actionlint`) | TS-21 (novo) |
| Estabilidade de testes e checagens do gate de 2026-11-06 (qualidade) | TS-22 (M-2b), TS-23, TS-24, TS-25, TS-26, FT-64, FT-69 e TS-27 (proposta de 2026-11-06) |
| Achados do widget e do painel do adendo de UX (produto) | FT-61, FT-62 (OK do proprietário), FT-63, FT-67, FT-70 (proposta de 2026-11-06) |
| Notas de runbook e do `dev:start` (infra) | FT-65, FT-66, FT-68 (proposta de 2026-11-06) |
| Recomendações de cota R10 a R15 (R10 em patch; R11 a R15 pendentes) | [pesquisa](../research/2026-11-05-claude-code-quota-saving/README.md) |
| Instalação limpa no CI; regras de varredura estática | ST-22 / OPS-29 (FT-49, FT-50); ST-21 / OPS-28 (FT-47, FT-48) |
| Fila natural e devolução de pontos por grupo (proposta do proprietário em 2026-11-06; a OPS-27 continua fora) | ST-24 / OPS-31 (FT-71..FT-78) |
| Calendário de ciclos da fila, presets e guia "Filas antigas" (**candidata**; o dono ainda não decidiu se entra na 0.4.0-beta ou depois; depende da OPS-31) | ST-25 / OPS-32 (FT-79..FT-85) |
| Checagem de tipos de `tests/` (P-03; **pós-beta**, com a migração para TypeScript) | ST-26 / OPS-34 (FT-86..FT-89) |
| Para fechar a OPS-15 (não é item do bump; reconciliado em 2026-11-06) | FT-09 (revisões finais de `@qa` e `@architect`, repetição da auditoria de testes legados, checagens OWN-16 a OWN-18 por agentes no navegador); a FT-10 já está feita |

Os itens marcados "proposta" foram acrescentados pelo `@sm` em 2026-11-06 para o proprietário confirmar. **Fora do escopo:** OPS-27 / ST-20 (FT-45, FT-46); o proprietário não a marcou. A validação do widget da OPS-25 (ST-18) roda no OBS local desta máquina (subconjunto AC-W-1..7) e não é item do bump. A FT-55 (logs do D-6) e as FT-56..FT-60 (achados de UX) também ficam fora da lista.

## 6. Regras de manutenção

**Princípio:** o repositório manda; o quadro espelha. Em divergência, vale a story/gate no repositório e o `@devops` corrige o quadro. O quadro nunca é fonte de status. Nada é escrito como comentário de issue; o `@devops` edita sempre o corpo principal da issue (ou do rascunho) e os campos do Project.

### 6.1 `@devops` atualiza (eventos)

| Evento | O que o `@devops` atualiza |
|---|---|
| Story muda de status (`@po` Ready, `@dev` InProgress/InReview) | Situação, Gate atual, Responsável, Próximo passo, Atualizado em |
| Veredito `@qa` (PASS/CONCERNS/FAIL/WAIVED) | Evidência (link do gate), Gate atual, Situação, Próximo passo |
| Issue criada | Adicionar ao Project (auto-add), definir Situação inicial, vínculo de pai/sub-issue e "bloqueada por"; preencher os campos do `@sm` a partir do desenho |
| Rascunho converte em issue | Converter pela interface, vincular ao pai, manter os campos |
| PR aberta / integrada | Evidência (link); ao integrar: Situação = Concluído (só após veredito `@qa`) |
| Decisão do proprietário | Mover Situação (de Aguardando decisão para Pronto/Bloqueado/Concluído), registrar a decisão em Por quê / decisão |
| Fim de sessão | Rodar a verificação (`gh project item-list -L 200 --format json`), corrigir desvios, atualizar Atualizado em; publicar o resumo do handoff como status update do Project (não é comentário de issue; ver D7) |

**Nota de rotina (2026-11-05):** `LEG-17` e `LEG-18` (os dois cards legados, issues #17 e #18) foram arquivados pela D-14 em 2026-10-30. **Não** os recarregue quando o quadro for recarregado ou reconciliado; são só histórico e continuam arquivados (nunca excluídos, issues não fechadas).

### 6.2 `@sm` reorganiza (eventos)

- Nova story ou issue: definir Fase, Área, Tipo, Prioridade, Dificuldade, Depende de, Ordem e Story.
- Após decisão do proprietário que altere dependências ou prioridades (ex.: OW-09, OW-12, OW-15, OW-11).
- Após veredito `@qa` CONCERNS/FAIL que crie trabalho novo ou mude bloqueios.
- Quando uma dependência fecha: reavaliar `Bloqueado` e a Ordem; entregar ao `@devops` a lista de mudanças.
- No início de cada sessão e a cada 5 itens concluídos: reconciliar o inventário (`docs/process/backlog-inventory.md`, novo snapshot datado) com o quadro. O inventário continua sendo a lista independente de ferramenta.
- Mudança dos critérios de Prioridade/Dificuldade é decisão do `@sm` com `@po` e é registrada no inventário primeiro.

### 6.3 Separação de campos

`@sm`: Fase, Prioridade, Dificuldade, Área, Tipo, Story, Por quê / decisão (texto), Depende de, Ordem. `@devops`: Situação, Responsável, Gate atual, Próximo passo, Evidência, Atualizado em, e toda a hierarquia no GitHub. Ninguém além do `@devops` escreve no GitHub.

### 6.4 Limites

- O `@devops` precisa do escopo `project` no `gh` (hoje a pesquisa registrou que faltava `project`/`read:project`); a autorização é do proprietário, via `gh auth refresh -s project`, e dá escrita em todos os Projects da conta.
- Atualizar um card inteiro exige várias chamadas `gh project item-edit` (uma por campo); o `@devops` deve guardar os IDs de `field-list --format json`. Um script `board:sync` seria código do repositório e exigiria story própria (fora deste desenho).
- Evidências de outras máquinas ou do navegador/OBS real não podem ser inferidas pelo quadro; o campo Evidência só recebe o que existe no repositório.

## 7. Decisões que precisam do proprietário

| # | Decisão | Recomendação do `@sm` |
|---|---|---|
| D1 | Renomear o `Status` padrão para **Situação** com as 8 opções da seção 1.1 (em vez de criar um segundo campo)? | Sim: um só campo, workflows nativos continuam funcionando |
| D2 | Governança, testes e ações do proprietário (40 itens) ficam como **rascunhos** até virarem issue? | Sim: não são stories novas; viram issue só quando ganharem story ou trabalho de código |
| D3 | Criar já **13 issues novas** (OPS-21 + 6 fatias de OPS-15 em curso + OPS-22, OPS-23, OPS-24, FT-21, FT-22, FT-24; atualizado em 2026-10-27) e as demais fatias just-in-time? | Sim: cumpre "issue antes da implementação" sem poluir o repositório com 14 issues paradas |
| D4 | #77 (OPS-18) e #78 (OPS-19) como sub-issues de #69, ou independentes? | Sub-issues de #69: o corpo delas já as trata como parte da migração; #57 fica independente |
| D5 | Autorizar o escopo `project` no `gh` para o `@devops` (`gh auth refresh -s project`) | Sim, é o pré-requisito de qualquer escrita no quadro; ciente de que vale para todos os Projects da conta |
| D6 | Usar datas/iteração e o layout Roadmap? | Não agora: sem datas planejadas, a view 3 por issue-mãe basta; reavaliar se você quiser prazos |
| D7 | Publicar o resumo do handoff como **status update do Project** (não comentário de issue) a cada fim de sessão? | Sim, mas só se você entender que isso não conta como comentar em issue; caso contrário, o resumo fica só em `docs/session-handoff.md` |
| D8 | Concluído após **PR integrada** (GV-04): o workflow "PR integrada → Concluído" fica ligado? | Sim, consistente com GV-04; fatias sem PR própria o `@devops` move à mão |
| D9 | Manter #17 e #18 (legado, Done) no quadro? | Sim, só como histórico; arquivar quando o quadro passar de 100 cards. **RESOLVIDA em 2026-10-30 (D-14, opção A): arquivados** |
| D10 | Aceitar o mapeamento "Bloqueado/Aguardando decisão sobrepõem o status da story"? | Sim; o status oficial continua na story |

### 7.1 Resolvidas pelo proprietário em 2026-10-27 (plano de cutover)

Registradas na seção 5 do [plano de cutover](../stories/OPS-15/cutover-plan.md). Estas não aguardam mais resposta.

| ID | Decisão | Resolução |
|---|---|---|
| DP-0 | OPS-22, OPS-23 e FT-23 bloqueiam a **remoção** do vanilla ou só a **conclusão** da OPS-15? | **RESOLVIDA:** só a conclusão da OPS-15 (registrada no CA 15). O quadro as mostra em `Depende de` da ST-01 e da FT-10, não das ondas do cutover |
| DP-1 | Aceitar a Visão geral atual do Next como página inicial de produção antes do polimento da FT-01 | **RESOLVIDA: aceita.** A diferença do primeiro uso vai no changelog beta (DP-7) |
| DP-2 | Onda 1: apagar `registerWebRoutes` (A) ou `API_ONLY=true` no Compose (B) | **RESOLVIDA: opção A** (FT-38) |
| DP-6 | Apagar `repository.archiveQueue` junto com a rota | **RESOLVIDA: sim** (FT-41); `@data-engineer` e `@po` ainda confirmam antes da onda |
| OW-09 | Manter os aliases de `/overlay.html` | **RESOLVIDA: não é necessário** (sem usuários ativos, sem shims de compatibilidade até `rc`/`stable`); o card está Concluído e os aliases saem na FT-39 depois que o `@po` reescrever o CA 3/CA 8 |

| DP-3 | Caminho dos catálogos | **RESOLVIDA (2026-10-27):** `apps/shared/localization/catalogs/` (onda 2, FT-40) |
| DP-4 | Quem valida foco/layout no celular | **RESOLVIDA:** `@ux-design-expert` + `@qa` (onda 4, FT-42) |
| DP-5 | Job de CI `web` | **RESOLVIDA:** renomeado para `frontend` (onda 4) |
| DP-7 | Frase do changelog beta sobre a diferença de primeiro uso | **RESOLVIDA:** já aplicada |
| OD-23-2 | Metas do SSE | **RESOLVIDA:** p95 <= 2 s ao vivo; polling de reserva 2 s por 60 s; keep-alive 15 s; agregação 100-250 ms (a story OPS-23 é do `@po`) |
| OD-24-1 / OD-24-2 | Biome nos gates / formatação | **RESOLVIDAS:** Biome pelo `lint` (`biome check`); commit de formatação depois da onda 4 |
| OD-22-3 | A OPS-22 pode chegar a Done sem a checagem ao vivo | **RESOLVIDA: sim** (aceite à parte; OW-16 autorizada, execução ao vivo automatizada depois da FT-25/FT-26) |
| OW-13 | Push da branch | **RESOLVIDA:** feito; a CI não roda em push de branch, então PR ou dispatch é decisão à parte |
| Issues de onda | FT-39..FT-43 | **RESOLVIDA:** issue só quando cada onda ficar pronta; a onda 3 (FT-39) está pronta para o `@dev` e validada manualmente pelo proprietário; a onda 1 (FT-38) está em `384a7e7`; a onda 0 em `08e84cb` |
| #74 / #57 | Issue #74 e issue #57 | **RESOLVIDA:** #74 incorporada à OPS-22 (sub-issue da #80); #57 continua aberta, ST-04 aguarda a ST-18 (OPS-25) |
