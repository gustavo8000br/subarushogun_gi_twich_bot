# Plano de entrega

[English](../../process/delivery-plan.md)

**Data:** 24/12/2026. **Autoria:** `@architect`. **Base:** `main` em `7b0c9db`, mais o PR #224 (mesclado depois, no mesmo dia) e o PR #225 (aberto). **Próximo passo:** o `@sm` define prioridades e organiza o quadro; o `@devops` aplica no Linear.

## 1. Resumo

- Dos **107 cards abertos** (a RAI-161 foi fechada depois do primeiro rascunho), **27 podem sair do quadro**: 19 entregues (3 deles após uma confirmação ou merge), 2 duplicados, 5 superados e 1 obsoleto. Outros 10 são agrupadores de fase. Os **70** restantes são o trabalho real, 11 deles stories mãe.
- **A próxima entrega grande é o P7 da OPS-31**, a devolução de pontos ao terminar o atendimento. Ele bloqueia o teste em canal real, a beta e a OPS-32. **Ele ainda não pode começar:** em 24/12/2026 o proprietário pediu a devolução manual por fila (não devolve, automática ou manual), que o desenho atual não tem; o `@po` e o `@architect` precisam desenhar isso antes.
- **A beta depende de sessões reais.** A `v1.0.0-beta` precisa de 26 das 32 funcionalidades; a última contagem, de novembro e em parte desatualizada, tinha 20 confirmadas e 3 provisórias. As sessões de Windows, Twitch e OBS cobrem a maior parte do que falta.
- **A sessão de Windows pode começar já.** A de Twitch deve esperar o P7, para resolver tudo de uma vez.
- TypeScript, tempo real e o novo calendário de jogos ficam para depois da beta.

Como ler as tabelas:

- **Tamanho** (escala do inventário antigo; estimativa minha para o que falta): P até meio dia, M de 1 a 3 dias, G vários dias, GG muito grande, `-` card mãe.
- **Risco:** chance e custo de quebrar algo; pontos e dados pesam mais.
- **Etapa:** posição na ordem da seção 3.
- O número de cada card aberto aparece **uma única vez neste documento**, na seção 5 ou na 6. No resto do texto uso o código (FT-76, por exemplo).

## Ondas de entrega e tabela mestre

Acrescentado pelo `@sm`. As ondas substituem as etapas como ordem de entrega; a onda 3 corre ao lado da 2, e a sessão de Windows da onda 4 pode começar já. A prioridade é a proposta para o Linear. As ações card a card estão em [linear-board-actions](linear-board-actions.md).

| Ordem | Onda | O que entrega para quem usa | Prioridade | Espera | Precisa de você |
|---|---|---|---|---|---|
| 0 | Limpar o quadro | Uma lista que mostra só o que falta de verdade | Alta | Nada | Não |
| 1 | Terminar o que está aberto | Botão de parar no instalador | Alta | Revisão de UX | Não |
| 1 | Terminar o que está aberto | Menu que só mostra o que funciona antes de conectar a Twitch | Alta | Revisão de UX | Não |
| 1 | Terminar o que está aberto | A pessoa streamer vê por que a mensagem de chamada foi recusada | Média | Revisão de UX | Não |
| 1 | Terminar o que está aberto | O painel não fica carregando para sempre: revisão do novo texto de demora | Média | Revisão de UX | Não |
| 1 | Terminar o que está aberto | Arrumações internas da chamada e das regras da equipe | Média a baixa | Nada | Não |
| 2 | Devolução de pontos | Cada fila escolhe: não devolve (padrão), automática ou **manual** | Urgente | Novo desenho | Talvez, para aprovar o desenho |
| 2 | Devolução de pontos | Os pontos voltam ao terminar o atendimento, com o estado "verificar grupo" no painel | Urgente | A linha acima | Não |
| 3 | Qualidade e segurança | Proteção contra vazar segredos ou dados pessoais no repositório público | Alta | Nada | Não |
| 3 | Qualidade e segurança | Prova automática de que cada botão do painel funciona no navegador | Alta a média | Nada | Não |
| 3 | Qualidade e segurança | Instalação limpa conferida automaticamente; documentação revisada | Média | Botão de parar | Não |
| 4 | Sessões reais e beta | Instalador comprovado no Windows | Alta | Nada: pode começar já | Sim |
| 4 | Sessões reais e beta | Twitch e OBS comprovados de verdade: resgates, devolução, widget, recarga | Alta | Onda 2 | Sim, uma sessão, fora do computador de trabalho |
| 4 | Sessões reais e beta | **Beta `v1.0.0-beta` para o streamer amigo** (26 das 32 funcionalidades) | Alta | As duas linhas acima | Sim, autorizar o release |
| 5 | Erros claros | Mensagens de erro que dizem o que fazer; instalação conferida em macOS e Windows; comando `status` no chat | Alta a média | Onda 2 | Não |
| 6 | Base de TypeScript | Menos defeitos nas próximas mudanças (nada visível) | Média | Janela sem outra branch de código | Não |
| 7 | Tempo real e acabamento | O painel se atualiza sozinho e troca de página sem recarregar; páginas bem acabadas | Média | Onda 6 | Não |
| 8 | Contrato, tipos e documentação | Uma ação interrompida é retomada sem duplicar; capturas de tela bilíngues | Média a baixa | Ondas 5 a 7 | Não |
| 9 | Calendário e mais jogos | Filas que reiniciam a cada ciclo do jogo; uso além do Genshin Impact | Baixa | Beta, onda 2 | Sim: confirmar ciclos, prioridade e nome |
| 10 | Atualizações e versão candidata | Node e Prisma atualizados; instalador comprovado em Mac | Baixa | Beta estável | Sim: um Mac e o OK da rc |


## 2. Glossário

| Sigla | Significado |
|---|---|
| OPS | Stories de produto e operação (`docs/stories/OPS-*`). O repositório não registra a expansão literal |
| FND | Foundation, a base do produto (`docs/stories/FND-1/story.md:11`) |
| DOC | Stories de documentação |
| ST | História (story), como linha do inventário antigo. ST-24 é a OPS-31, por exemplo |
| FT | Fatia de uma story (`docs/process/kanban-board-design.md:183`) |
| TS | Item de teste (mesma fonte). **Atenção:** TS-0 a TS-5 são as fatias de TypeScript da OPS-24 |
| GV | Regra de governança (mesma fonte) |
| OW, OWN | OW: ação que só o proprietário pode fazer. OWN: item do checklist de validação do proprietário (`docs/stories/OPS-15/windows-validation-kit.md:42`) |
| AGT, MAC | AGT: item do checklist dos agentes. MAC-01: macOS não validado |
| D | Dois usos: decisão do proprietário (D-12; `docs/human_decisions/done/recorded-project-decisions.md`) e defeito do teste ao vivo (D-1 a D-8). D-31-N é decisão de desenho da OPS-31 |
| HD, DP, OD, O, A | HD: documento de decisão humana. DP: ponto de decisão da troca do painel. OD: decisão aberta em uma story. O: resposta do proprietário na OPS-31. A: ação do proprietário |
| LA, LB, LC | Classes de critérios abertos: possível aqui, bloqueado, não exigido na beta (`docs/process/open-acceptance-criteria-2026-11-10.md:85,121,136`). LB também é um caso da bateria ao vivo |
| P0 a P8 | Pacotes de trabalho da OPS-31 (`docs/stories/OPS-31/story.md:157`). No quadro antigo, P0 a P3 também eram prioridades |
| QRA, REC, SET, CMD, ACC, WID, INV | Linhas dos inventários de rota e ação: ações de fila, recuperação, configurações, comandos, conta, widgets, superfícies |
| CH, S, H, N | Achados: revisão do chat, revisão estrutural, reforço do backend, adendo de UX |
| G, G1, G2 | Gates de qualidade do `@qa`. No estudo de regras, G também é lacuna |
| AC | Critério de aceite |
| RAI | Time do Linear (Raijin Lab) e número do card |

## 3. Ordem técnica

| Etapa | Objetivo | Trabalho | Tamanho | Risco | Por que aqui |
|---|---|---|---|---|---|
| 0 | Limpar o quadro | Seção 5: fechar, unir e cancelar | P | Baixo | 27 cards saem do quadro sem custo de código e o resto fica legível |
| 1 | Terminar o que está aberto | Frente A | M | Baixo | Libera as worktrees e a estrutura do painel antes do trabalho maior |
| 2 | Devolução de pontos, com qualidade em paralelo | Desenho da devolução manual, depois P7 (FT-76 + FT-77) sozinho nos arquivos de fila. Em paralelo: FT-45 → FT-46, FT-51 → FT-52, FT-47, FT-49, FT-06, DOC-3 | G | Alto | O P7 é a última funcionalidade grande da OPS-31 e bloqueia o teste real, a beta e a OPS-32 |
| 3 | Sessões reais e beta | Windows, depois Twitch com OBS, depois gate G2 e `v1.0.0-beta` | M | Alto | Uma única sessão Twitch depois do P7 evita chamar o proprietário duas vezes. O Windows não espera o P7 |
| 4 | Códigos de erro | FT-11. Em vagas livres: FT-48, FT-50, comando `status` | M | Médio | As rotas ficam livres depois do P7 e precisam estar definidas antes de serem tipadas |
| 5 | Base do TypeScript | FT-30 sozinha, depois FT-31 e FT-32 | G | Alto | O commit de formatação conflita com qualquer branch aberta; precisa de uma janela vazia |
| 6 | Tempo real e polimento do painel | FT-27 → FT-28/29 → FT-01 | GG | Médio | Polir antes da estrutura compartilhada significaria refazer |
| 7 | Concluir contrato e tipos | FT-14/15 → FT-13/16 → FT-17; FT-33 → FT-34 → FT-35; TS-16; OPS-34; DOC-2 | GG | Alto | O repositório de filas só é tipado quando o comportamento parar de mudar |
| 8 | Ciclos e mais jogos | Plano de vários jogos → FT-79 → 80 → 82 → 81 → 83 → 84 → 85 | GG | Alto | Depende do motor de devolução e não faz parte da meta da beta |
| 9 | Node e Prisma | Dois pull requests separados | G | Alto | Nunca junto com o P7 ou com a formatação: uma falha teria dois suspeitos |
| 10 | Versão candidata | OW-07 e OPS-12 | M | Médio | Precisa de um Mac e do OK expresso do proprietário |

As etapas mostram a ordem técnica, não uma fila rígida: trabalho sem arquivo nem dependência em comum pode correr ao lado de outra etapa, com até três workers ao mesmo tempo.

## 4. Dependências que realmente bloqueiam

| Primeiro | Depois | Motivo |
|---|---|---|
| Desenho da devolução manual por fila (proprietário, 24/12/2026) | P7 | Resgate concluído não pode mais ser devolvido; o modo precisa existir antes do código que mexe nos pontos |
| P7 (FT-76 + FT-77) | FT-78, FT-84, FT-11, FT-34 | Motor de devolução para os dois primeiros; mesmas rotas e repositório para os outros |
| FT-11 | FT-14/15, FT-13/16, FT-33 | Os códigos de erro são a base do contrato |
| FT-14/15 | FT-16 | O painel só retoma uma operação que o servidor sabe retomar |
| Todos os códigos | FT-17 | O campo antigo só sai quando ninguém mais o lê |
| FT-30 e FT-32 | FT-27 | Decisão OD-24-3: o tempo real espera TS-0 e TS-2 |
| FT-27 | FT-28/29 | O estado compartilhado consome o fluxo de eventos |
| Correção do menu do painel | FT-28 | As duas mudam `panel-shell.jsx` |
| FT-28 | Parte de navegação da FT-01, TS-16, DOC-2 | Dependem da estrutura final |
| FT-45 | FT-46, FT-47 | Reaproveitam o núcleo e o desenho dela |
| OPS-24 | OPS-34, atualização do Prisma | Tipos estritos primeiro |
| Plano de vários jogos | FT-79 | Define quais jogos entram no catálogo |

**Arquivos com um só autor por vez:** `queue-repository.mjs`, `queue-routes.mjs`, `server.mjs`, `panel-shell.jsx`, `panel-provider.jsx`, catálogos de idioma, workflows e `.opengrep/rules.yml`. Os cards de CI da etapa 2 mexem todos em workflows, então correm um depois do outro.

**Já não bloqueia:** a FT-17 esperava a remoção do painel antigo e a OPS-24 esperava a OPS-22. As duas coisas já aconteceram.

## 5. Cards para fechar, unir, cancelar ou reagrupar

| Card | Código | Assunto | Proposta | Evidência |
|---|---|---|---|---|
| RAI-159 | OPS-17 | Contraste da coluna destacada em Comandos | Entregue no PR #225: fechar no merge | PR #225 aberto: medido 15,28:1, exigido 4,5:1 |
| RAI-22 | FT-21 | Normalizar a confirmação de limpar a fila | Entregue: fechar | PR #101 (`214db00`); `apps/api/src/commands/parser.mjs:18` |
| RAI-23 | FT-22 | Posição na mensagem de chamada | Entregue: fechar | PR #101 (`e01fce3`); `apps/api/src/http/queue-routes.mjs:801` |
| RAI-24 | OPS-22 | Recuperação financeira e exclusão segura de fila | Entregue: fechar | Todas as fatias no PR #101; gate 9,2. O proprietário permitiu Concluído sem a checagem ao vivo (`docs/pt-BR/stories/OPS-22/story.md`); ela fica em TS-25 e TS-27 |
| RAI-40 | FT-25 | Repetição limitada e resolução manual auditada | Entregue: fechar | PR #101 (`81c6e36`); `apps/api/src/outbox/financial-worker.mjs:40` |
| RAI-41 | FT-23 | Navegação e mensagens ao criar ou excluir fila | Entregue: fechar | PR #101 (`a364357`) |
| RAI-31 | OPS | Diagnosticar reconciliação, operações Twitch acionáveis | Entregue: fechar | Absorvido pela OPS-22 (`docs/stories/OPS-22/story.md:34`; `docs/process/backlog-inventory.md:78`) |
| RAI-71 | FT-62 | Linha de status do widget legível | Entregue: fechar | `apps/frontend/styles/overlay.css:39-48`; contraste aprovado no OBS nativo no gate G1 |
| RAI-72 | FT-64 | Build de produção no OBS nativo | Entregue: fechar após o `@po` confirmar | `docs/stories/OPS-15/qa-gate-g1-2026-11-13.md:63`: aprovado, sem selo de desenvolvimento. A confiança TLS não foi provada e fica na OPS-25 |
| RAI-74 | TS-23 | Widget sobrevive ao reinício da API | Entregue: fechar | `docs/stories/OPS-15/qa-gate-g1-2026-11-13.md`, seção 2.2: aprovado. O reinício pelo Compose visto do OBS não foi executado; mover para a OPS-25 |
| RAI-78 | FT-71 | Avisos de chat | Entregue: fechar | PR #135 (`b963034`) |
| RAI-79 | FT-72 | Não compareceu, pular e reordenar com mensagem | Entregue: fechar | PR #137, #156, #157. A parte "perguntar ao streamer" do AC 20 é do P7 |
| RAI-80 | FT-73 | "Próximo" no widget do OBS | Entregue: fechar | PR #139 (`58e9b38`). Falta a prova no OBS nativo; mover para FT-78 |
| RAI-81 | FT-74 | Configuração de devolução por fila | Entregue: fechar | PR #140, #141 |
| RAI-82 | FT-75 | Consulta de grupo e escopos opcionais | Entregue: fechar | PR #142; `apps/api/src/twitch/group-lookup.mjs:22`. O AC 12 (uso no momento financeiro) está no P7 |
| RAI-148 | FT-90 (P6b) | Sessão de live e janela de reentrada | Entregue: fechar | PR #158 (`87b10c7`). A execução ao vivo C fica em FT-78 |
| RAI-143 | FT-07 | Catálogo de comunidade instalado após o build | Entregue: fechar após o `@po` confirmar | `tests/integration/compose-runtime.test.js:520-603`; marcado em `docs/stories/OPS-15/story.md:184`; `2f854c7` |
| RAI-127 | D / A | Índice de decisões do proprietário | Entregue: fechar | Todas as decisões estão registradas: `docs/human_decisions/done/recorded-project-decisions.md:16-20` |
| RAI-48 | TS-17 | Job de CI para os scripts de navegador | Duplicado: unir | Mesmo trabalho da OPS-30 (`docs/stories/OPS-30/story.md:9`) |
| RAI-140 | ST | Regressões: chamada, overlay de conta, permissões | Duplicado: unir | Absorvido pela OPS-25 (`docs/process/backlog-inventory.md:89`) |
| RAI-106 | OPS-20 | Escolher quem pode receber os pontos de volta | Superado: cancelar | Substituída pela OPS-31, decisão D-31-9 (`docs/stories/OPS-31/architect-design.md:212-232`). O PR #225 atualiza a story |
| RAI-107 | FT-18 | OPS-20 fatia 1 | Superado: cancelar | Mesma evidência da OPS-20 |
| RAI-108 | FT-19 | OPS-20 fatia 2 | Superado: cancelar | Mesma evidência da OPS-20 |
| RAI-109 | FT-20 | OPS-20 fatia 3 | Superado: cancelar | Mesma evidência da OPS-20 |
| RAI-10 | - | Fase: OPS-20 | Superado: cancelar | Fica sem trabalho com o cancelamento da OPS-20 |
| RAI-6 | - | Fase: OPS-22 | Entregue: fechar | Fechar depois de fechar ou mover os cards dela (TS-25 e TS-27 vão para a sessão Twitch) |
| RAI-1 | - | Card de boas-vindas do Linear | Obsoleto: cancelar | Apresentação da ferramenta, sem conteúdo do projeto |
| RAI-3 | - | Fase: Estabilização | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: entregas pequenas |
| RAI-4 | - | Fase: Documentação | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: documentação |
| RAI-5 | - | Fase: OPS-15 Migração Next | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: painel e beta |
| RAI-7 | - | Fase: Governança | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: entregas pequenas |
| RAI-8 | - | Fase: Chat e mensagens | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: devolução e produto |
| RAI-9 | - | Fase: OPS-21 Contrato da API | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: contrato da API |
| RAI-11 | - | Fase: Instalador | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: entregas pequenas e sessões reais |
| RAI-12 | - | Fase: OPS-23 Tempo real | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: tempo real |
| RAI-13 | - | Fase: Qualidade e testes | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: qualidade e CI |
| RAI-14 | - | Fase: OPS-24 TypeScript e Biome | Agrupador de fase: não é trabalho | Manter ou reagrupar na frente: TypeScript |

O `@sm` conferiu os filhos no Linear em 24/12/2026. Os dez agrupadores de fase ficam. A RAI-6 fecha depois que FT-76, FT-77 e TS-25 forem para outras fases; os cards sem fase ganham uma (ver linear-board-actions).

## 6. Trabalho restante por frente

### A. Entregas pequenas em curso

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-163 | CH | Teste por comportamento do catálogo da chamada, logger que não derruba o fluxo | P | Baixo | Nada | 1 | A fazer |
| RAI-152 | CH-5, CH-6 | Mostrar no painel por que a mensagem de chamada foi recusada | M | Médio | Plano de UX ≥ 9,0 | 1 | Limite de repetição mesclado no PR #222; falta a parte do painel |
| RAI-160 | OPS | Opção Parar no instalador (Linux, macOS, Windows) | M | Médio | Plano de UX ≥ 9,0 | 1 | Plano de UX em andamento |
| RAI-162 | OPS | Menu do painel antes de conectar a Twitch | M | Médio | Plano de UX ≥ 9,0 | 1 | Precisa entrar antes da FT-28, que reescreve a mesma estrutura |
| RAI-151 | GV | Regras de governança pendentes (GV-02, 03, 05, 06, 11) | P | Baixo | Nada | 1 | Incluir na reescrita de governança já em andamento |

### B. Devolução de pontos do canal (OPS-31)

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-77 | OPS-31 | Story mãe | - | Alto | FT-76, 77, 78 | 3 | Fecha depois das execuções ao vivo |
| RAI-83 | FT-76 (P7) | Devolução ao terminar o atendimento | G | Alto | Desenho da devolução manual; P5 a P6b mesclados | 2 | Um só pacote com FT-77. Desligado hoje: `apps/api/src/domain/settlement-setting.mjs:17`, `settlement-policy.mjs:25` |
| RAI-84 | FT-77 (P7) | Estado "verificar grupo" no painel | M | Alto | Mesmo pacote da FT-76 | 2 | Precisa da nota do plano de UX v2 registrada |
| RAI-85 | FT-78 (P8) | Execuções A, B e C em canal real | M | Alto | FT-76, FT-77, proprietário | 3 | Sessão Twitch |

### C. Painel, Windows e Twitch real: o caminho para a beta

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-35 | OPS-15 | Story mãe do painel Next.js | - | Médio | FT-01, FT-06, sessões reais | 6 | Fecha por último nesta frente |
| RAI-37 | FT-06 | Provas de navegador que faltam por rota e ação | M | Baixo | Nada | 2 | Matrizes entregues no PR #201; lacunas REC-01, SET-01..04, CMD-02, ACC-01/02, WID-03/06 |
| RAI-42 | FT-44 | Revisão de UX do texto de tempo limite de leitura | P | Baixo | Plano de UX ≥ 9,0 | 1 | Código na `main` (`71dc6ed`); segue aberto por essa revisão |
| RAI-36 | FT-01 | Polimento das páginas | G | Médio | FT-28 para navegação; plano de UX | 6 | Um PR por página |
| RAI-97 | OW-01 (OWN-01..04) | Ciclo de vida do instalador no Windows | M | Alto | Proprietário, computador Windows | 3 | Pode começar já: `docs/stories/OPS-15/windows-validation-kit.md` |
| RAI-19 | OW-03 | Fonte de navegador do OBS em computador real | P | Médio | Proprietário | 3 | Sessão Twitch e OBS |
| RAI-18 | OPS-19 | Ver a Twitch confirmar a recompensa ao iniciar o atendimento | P | Médio | Proprietário, canal de teste | 3 | Código pronto, gate 9,3 (`docs/stories/OPS-19/story.md:5,51`) |
| RAI-76 | TS-27 | Criador rejeita um resgate na Twitch | P | Médio | Proprietário, canal de teste | 3 | Sessão Twitch |
| RAI-132 | TS-25 | Cancelamento bem-sucedido ao excluir a fila | P | Médio | Proprietário, canal de teste | 3 | Também completa a funcionalidade 9 da meta da beta |
| RAI-131 | TS-24 | Sonda ao vivo do comando ping | P | Baixo | Proprietário, canal de teste | 3 | Script mesclado (PR #199, #211) |
| RAI-125 | OPS-25 | Widget da conta: confiança TLS e reinício do Compose vistos do OBS | P | Médio | Proprietário na parte de TLS | 3 | Recebe as sobras de TS-23 e FT-64 |
| RAI-75 | TS-26 (DP-4) | Checklist de celular | P | Baixo | Escrever os passos; proprietário | 3 | Cenas e teclado aprovados no G1 |
| RAI-96 | FND-9 | Modos de fila local e com Custom Reward | P | Médio | Sessões Windows e Twitch | 3 | Código entregue; só falta o aceite. O proprietário havia pedido novo recorte após a OPS-24: o `@sm` confirma |

### D. Qualidade, CI e segurança

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-45 | OPS-27 | Mãe: guarda contra vazamento de dados sensíveis | - | Médio | FT-45, FT-46 | 2 | Fecha com as fatias |
| RAI-46 | FT-45 | Hook local e ativação | P | Médio | Nada | 2 | Núcleo mesclado no PR #195 |
| RAI-47 | FT-46 | A mesma verificação nos pull requests | M | Médio | FT-45 | 2 | O repositório é público, por isso vem primeiro na frente |
| RAI-49 | OPS-30 | Mãe: scripts de navegador no CI | - | Baixo | FT-51, FT-52 | 2 | Fecha com as fatias |
| RAI-50 | FT-51 | Job de navegador: falha plantada, tempo registrado | P | Baixo | Nada | 2 | O job já roda; decidir se vira verificação obrigatória |
| RAI-51 | FT-52 | Prova e política de estabilidade | P | Baixo | FT-51 | 2 | Política no PR #196. Falta só um artefato de falha real; a FT-51 o produz |
| RAI-52 | OPS-29 | Mãe: instalação limpa no CI | - | Médio | FT-49, FT-50 | 4 | Fecha com as fatias |
| RAI-53 | FT-49 | Instalação limpa no Linux | M | Médio | Opção Parar do instalador | 2 | Provado localmente no G1, não no CI |
| RAI-54 | FT-50 | Primeiro uso em runners macOS e Windows | M | Médio | FT-49 | 4 | Não substitui OW-01 nem OW-07 |
| RAI-55 | OPS-28 | Mãe: regras de varredura estática | - | Baixo | FT-47, FT-48 | 4 | Fecha com as fatias |
| RAI-56 | FT-47 | Regras de SQL cru, código dinâmico e SSRF | M | Baixo | FT-45 | 2 | Hoje há três regras em `.opengrep/rules.yml` |
| RAI-57 | FT-48 | Segredos, HTML inseguro, cabeçalhos e cookies | M | Baixo | FT-47 (mesmo arquivo) | 4 | A fazer |
| RAI-73 | TS-22 | Provar que o teste instável de visibilidade foi corrigido | P | Baixo | Nada | 2 | Exige 10 execuções isoladas e 3 completas verdes; o G1 tem 2 completas e 1 direcionada |
| RAI-69 | TS-21 | Chave errada plantada precisa reprovar o CI (configuração de fila) | P | Baixo | Nada | 2 | Configuração na `main`; a prova plantada não está registrada |

### E. Contrato da API (OPS-21)

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-16 | OPS-21 | Story mãe | - | Alto | FT-11 a FT-17 | 7 | Fecha com as fatias |
| RAI-34 | FT-11 (+12) | Códigos de erro de sessão e idempotência | M | Médio | P7 concluído (mesmo arquivo de rotas) | 4 | Antes das rotas tipadas, para tipar uma vez só |
| RAI-87 | FT-14 (+15) | Máquina de estados de idempotência no servidor | G | Alto | FT-11 | 7 | Migração e testes em PostgreSQL real |
| RAI-86 | FT-13 (+16) | Recuperação de sessão no painel | G | Médio | FT-11; a fatia 6 também precisa de FT-14/15; UX ≥ 9,0 | 7 | A fazer |
| RAI-105 | FT-17 | Remover o campo antigo `error` | P | Médio | Todos os códigos entregues | 7 | O painel antigo já saiu; só os códigos bloqueiam |

### F. TypeScript e Biome (OPS-24)

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-116 | OPS-24 | Story mãe | - | Médio | TS-0 a TS-5 | 7 | Fecha com as fatias |
| RAI-117 | FT-30 (TS-0) | Ferramentas e um único commit de formatação | M | Alto | Nenhuma outra branch de escrita aberta | 5 | Toca quase todos os arquivos |
| RAI-118 | FT-31 (TS-1) | Camada Twitch tipada | M | Médio | FT-30 | 5 | A fazer |
| RAI-119 | FT-32 (TS-2) | Workers de entrega tipados | M | Médio | FT-30 | 5 | Destrava a OPS-23 |
| RAI-120 | FT-33 (TS-3) | Rotas HTTP tipadas | G | Médio | FT-11, FT-27 | 7 | A fazer |
| RAI-121 | FT-34 (TS-4) | Repositório de filas tipado | G | Alto | P7, FT-14 | 7 | `queue-repository.mjs` tem 3.108 linhas |
| RAI-122 | FT-35 (TS-5) | Domínio, comandos e entrada | M | Médio | FT-31 a FT-34 | 7 | A fazer |
| RAI-124 | TS-16 | Componentes do painel tipados | M | Baixo | FT-28, FT-30 | 7 | Depois que a estrutura do painel parar de mudar |
| RAI-147 | OPS-34 | Checagem de tipos dos testes | M | Baixo | OPS-24 | 7 | Rascunho, depois da beta |

### G. Painel em tempo real (OPS-23)

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-32 | OPS-23 | Story mãe | - | Médio | FT-27, FT-28/29 | 6 | Espera só TS-0 e TS-2 (decisão OD-24-3) |
| RAI-38 | FT-27 | Fluxo de eventos no servidor | G | Médio | FT-30, FT-32 | 6 | Ainda não existe nada no código |
| RAI-39 | FT-28 (+29) | Estado compartilhado e navegação sem recarregar | G | Médio | FT-27, correção do menu, UX ≥ 9,0 | 6 | A fazer |

### H. Novidades de produto

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-126 | OPS-26 | Comando `status` no chat | M | Baixo | Nada | 4 | Ping entregue (`e4c8fef`); cabe em qualquer vaga livre |
| RAI-88 | OPS-32 | Mãe: calendário de ciclos por jogo | - | Médio | P7, validação do `@po` | 8 | Rascunho |
| RAI-139 | OPS | Planejar o bot além do Genshin Impact | M | Médio | Beta | 8 | Planejar primeiro: define o catálogo da FT-79 |
| RAI-89 | FT-79 | Catálogo de jogos e ciclos | M | Médio | Plano de vários jogos; proprietário confirma as linhas | 8 | A fazer |
| RAI-90 | FT-80 | Escolha de jogo e servidor, modelos prontos | M | Médio | FT-79 | 8 | A fazer |
| RAI-92 | FT-82 | Guia "Filas antigas" e retenção de 7 dias | M | Médio | FT-80 | 8 | Antes do reinício automático, que alimenta essa guia |
| RAI-91 | FT-81 | Reinício automático | G | Alto | FT-82 | 8 | A fazer |
| RAI-93 | FT-83 | Política padrão e aviso | M | Médio | FT-81 | 8 | A fazer |
| RAI-94 | FT-84 | Cancelamentos em lote no fim da retenção | G | Alto | P7, FT-83 | 8 | Movimenta pontos: mesmo cuidado do P7 |
| RAI-95 | FT-85 | Testes em canal real | P | Médio | FT-84, proprietário | 8 | Segunda sessão Twitch |

### I. Documentação

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-123 | ROADMAP | Mãe: documentação e chat | - | Baixo | DOC-2, DOC-3 | 7 | OPS-14 e OPS-17 concluídas |
| RAI-111 | DOC-3 | Terminar a auditoria da documentação | M | Baixo | Nada | 2 | Entregue em parte nos PR #193, #194, #200, #217 |
| RAI-114 | DOC-2 | Capturas de tela bilíngues | M | Baixo | FT-28, FT-01, dados fictícios da Twitch | 7 | Capturas antes disso teriam de ser refeitas |

### J. Dependências e versão candidata

| Card | Código | Entrega | Tamanho | Risco | Depende de | Etapa | Situação |
|---|---|---|---|---|---|---|---|
| RAI-138 | chore | Node 26 e atualizações do Dependabot | M | Médio | Pesquisa; aviso ao proprietário | 9 | Manter o Node aqui e passar o Prisma ao card do Prisma 8. PR #124 aberto |
| RAI-149 | chore | Atualização do Prisma: decidir 7 ou 8 uma vez | G | Alto | OPS-24, `@data-engineer` | 9 | PR #127 e #128 (Prisma 7) esperam essa decisão |
| RAI-98 | OW-07 (MAC-01) | Instalador em um Mac real | M | Médio | Um computador Mac | 10 | Bloqueado; necessário antes da rc |
| RAI-115 | OPS-12 | UX do instalador para a fase rc | M | Baixo | Beta estável, OK do proprietário | 10 | Só quando a rc começar |

## 7. O que só o proprietário ou um ambiente real destrava

| O que é preciso | O que destrava | Quando |
|---|---|---|
| Computador Windows com Docker | OW-01, parte da FND-9, funcionalidades 28 a 30 da beta | Já |
| Canal de teste na Twitch com uma segunda conta de espectador, e OBS | OPS-19, OW-03, TS-24, TS-25, TS-26, TS-27, OPS-25, FT-78, parte da FND-9 | Depois do P7, em uma sessão |
| Local para essa sessão | Tudo da linha acima: o computador de trabalho do proprietário não pode ser conectado a contas pessoais de Twitch ou OBS | Decidir antes do fim do P7 |
| Confirmação de cada jogo e ciclo | FT-79 | Etapa 8 |
| Computador Mac | OW-07 | Antes da rc |
| OK expresso para o release e para a rc | Tag `v1.0.0-beta`, OPS-12 | Etapas 3 e 10 |

O leitor de tela não foi testado; o proprietário aceitou esse risco.

## 8. Recados para o `@sm`

1. Antes de fechar um card entregue, mova a sobra citada na evidência para o card que a recebe.
2. Junte FT-76 e FT-77 em um só pacote. Antes de ficar Ready, o P7 precisa do desenho da devolução manual por fila (proprietário, 24/12/2026, na RAI-77), da migração do gatilho, da restrição `bad_request`, do parecer do `@data-engineer`, da nota do plano de UX v2 e dos casos de teste dos ACs 34 a 41.
3. A OPS-20 deixa uma regra a preservar: com a devolução desligada, uma remoção normal mantém o resgate pendente na Twitch. O P7 precisa cobrir isso.
4. Documentos desatualizados: `docs/ROADMAP.md:39` ainda mostra a OPS-20 como rascunho, e o PR #225 não mexe nele. O levantamento de novembro ainda diz que a funcionalidade 31 não foi construída, mas o código dela já está na `main`.
5. Não rodei testes ao vivo para este plano. "Entregue" significa código na `main` com a evidência citada, não uma validação nova.
