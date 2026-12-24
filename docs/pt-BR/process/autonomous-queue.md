# Fila autônoma

[English](../../process/autonomous-queue.md)

**Data:** 2026-12-24. **Autoria:** `@architect`. **Base:** `main` em `87917f3` e o quadro do Linear do mesmo dia. **Complementa:** [plano de entregas](delivery-plan.md). **Decisões do proprietário:** [awaiting-human](awaiting-human.md).

## 1. Resumo

- Auditei os **74 cards** de Backlog e Todo contra o código. Nenhum card inteiro ficou obsoleto, mas **21 têm texto a corrigir**.
- **Há trabalho para três frentes sem o proprietário.** A maior entrega é a devolução de pontos ao terminar o atendimento (P7).
- **O P7 ainda não pode ser programado.** Falta desenhar o pedido de 2026-12-24: não devolver, automática ou manual, por fila. Os agentes podem fazer esse desenho.
- **Só cinco perguntas, em quatro cards, dependem do proprietário:** RAI-88, RAI-139, RAI-151 e RAI-165.
- **A RAI-160 deve continuar aberta.** Só o plano de UX foi entregue; o botão Parar não existe.
- **Primeiro passo:** terminar a PR #227 (regras do projeto). Na última conferência ela estava sem conflito e com o CI verde; falta o `@qa` confirmar a versão final e o merge.

| Situação | Cards | Significado |
|---|---|---|
| Pronto | 3 | Pode ir para implementação |
| Falta desenho | 12 | Agentes conseguem desenhar e depois implementar |
| Entregue, falta prova | 5 | O código está na `main`; falta evidência ou registro |
| Depois | 20 | Agentes conseguem fazer, mas espera outro card |
| Espera decisão | 10 | Precisa de uma resposta do proprietário |
| Ambiente real | 12 | Precisa de Twitch, OBS, Windows, Mac ou celular |
| Adiado por decisão | 3 | O proprietário já decidiu deixar para depois |
| Agrupador | 9 | Fase ou card pai, sem trabalho próprio |

## 2. A fila

Três frentes ao mesmo tempo, no máximo. Cada frente faz um item por vez. **Tamanho:** P até meio dia, M de 1 a 3 dias, G vários dias, na escala do inventário.

**Antes de tudo:** PR #227, com `@devops` e `@qa`. Enquanto ela estiver aberta, ninguém mais edita `AGENTS.md`, `CLAUDE.md`, `.claude/**` nem a lista de exceções do `leak-check`. A1, B1 e C1 podem começar em paralelo.

### Frente A: produto

| Ordem | Card | Entrega | Papéis, em ordem | Arquivos prováveis | Tam. | Risco | Espera |
|---|---|---|---|---|---|---|---|
| A1 | RAI-163 | Teste da chamada por comportamento e logger protegido | `@dev` → `@devops` → `@qa` | `server.mjs`, `domain/default-call-message.mjs`, `rai158-*.test.js` | P | Baixo | nada |
| A2 | RAI-152 | Mostrar no painel a chamada que falhou | `@ux` → `@dev` → `@devops` → `@qa` | `queue-repository.mjs`, `queue-routes.mjs`, `queue-list.jsx`, `catalogs/**` | M | Médio | A1, C1 |
| A3 | RAI-162 | Menu que só mostra o que funciona antes da conexão | `@ux` → `@dev` → `@devops` → `@qa` | `panel-shell.jsx`, `catalogs/**`, manual, `tests/e2e` | P | Baixo | A2, C1 |
| A4 | RAI-83 + RAI-84 | **P7:** devolução por fila e "verificar grupo" | `@dev` (complexo) → `@data-engineer` → `@devops` → `@qa` | `prisma/**`, `queue-repository.mjs`, `domain/settlement-*`, `outbox/**`, `queue-routes.mjs`, telas de fila, `catalogs/**` | G | **Alto** | A3, C2 |
| A5 | RAI-126 | `!fila status` | `@dev` → `@devops` → `@qa` | `commands/**`, `server.mjs`, `catalogs/**`, manual | M | Baixo | C3 |
| A6 | RAI-34 | Código estável em cada erro e endereço com `?` aceito | `@dev` → `@devops` → `@qa` | `local-session.mjs`, `http/**`, `server.mjs`, `lib/api/**`, `catalogs/**` | M | Médio | A4, A5, C3 |

Se o desenho do P7 (C2) demorar, a A5 passa na frente da A4. Se ficar pronto antes, o P7 tem prioridade.

### Frente B: instalador e CI

| Ordem | Card | Entrega | Papéis, em ordem | Arquivos prováveis | Tam. | Risco | Espera |
|---|---|---|---|---|---|---|---|
| B1 | RAI-160 | Botão Parar no instalador | `@sm` → `@po` → `@dev` → `@devops` → `@qa` | `installer.sh`, `installer.ps1`, `tests/platform/installer-native.mjs`, testes e guias do instalador | M | Médio | nada |
| B2 | RAI-164 | Barrar instalador mais antigo que a instalação | `@ux` (texto) → `@dev` → `@devops` → `@qa` | os mesmos da B1 | P | Médio | B1 |
| B3 | RAI-46 → RAI-47 | Guarda contra vazamento, local e no CI (fecha RAI-45) | `@qa` (plano) → `@dev` → `@devops` → `@qa` | `apps/infra/src/leak-check*`, `apps/infra/scripts/`, `quality-gates.yml`, `CONTRIBUTING` | M | Médio | PR #227 |
| B4 | RAI-50 + RAI-51 + RAI-69 | Provas que faltam no CI, em branch descartável (fecha RAI-49) | `@po` → `@dev` → `@devops` → `@qa` | nada fica na `main`; só o registro nas stories | P | Baixo | B3 |
| B5 | RAI-56 → RAI-57 | Mais regras do OpenGrep (fecha RAI-55) | `@po` → `@dev` → `@devops` → `@qa` | `.opengrep/**`, `tests/unit/opengrep-*`, documentação | M | Baixo | B4, C3 |
| B6 | RAI-53 → RAI-54 | Primeiro uso limpo no CI (fecha RAI-52) | `@po` → `@dev` → `@devops` → `@qa` | `.github/workflows/**`, `tests/platform/**` | M | Médio | B2, B5, C3 |

### Frente C: desenho, testes e documentos

| Ordem | Card | Entrega | Papéis, em ordem | Arquivos prováveis | Tam. | Risco | Espera |
|---|---|---|---|---|---|---|---|
| C1 | RAI-42, RAI-152, RAI-162 | Nota de UX da RAI-42 e planos das outras duas | `@ux` | `docs/stories/OPS-15/**` e par | P | Baixo | nada |
| C2 | RAI-77 | Desenho da devolução por fila | `@po` → `@architect` → `@data-engineer` → `@ux` → `@qa` (plano) | `docs/stories/OPS-31/**` e par | M | **Alto** | C1 |
| C3 | RAI-126, 34, 56, 57, 53, 54 | Gates que faltam: GO, parecer, texto e plano de teste | `@po`, `@architect`, `@ux`, `@qa` | stories OPS-21, 26, 28, 29 e pares | M | Baixo | C2 |
| C4 | RAI-73 | 10 execuções isoladas do teste instável | `@dev` → `@qa` | só evidência; corrige `compose-runtime.test.js` se falhar | P | Baixo | Docker livre |
| C5 | RAI-37 | Testes das ações do painel ainda sem cobertura | `@dev` → `@devops` → `@qa` | `tests/e2e/**`, `package.json` | M | Baixo | A4 |
| C6 | RAI-111 | Resto da revisão da documentação | `@dev` → `@devops` | `docs/**`, fora das stories em uso | M | Baixo | PR #227 |
| C7 | RAI-116, RAI-32 | Gates técnicos de TypeScript e tempo real | `@architect` → `@data-engineer` → `@ux` → `@qa` (plano) | `docs/stories/OPS-23/**`, `OPS-24/**` e pares | M | Baixo | C3 |
| C8 | RAI-114, 139, 149, 138 | Plano da Twitch falsa e pesquisas | `@analyst` → `@architect` | `docs/research/**` e par | M | Baixo | sobra de cota |

## 3. O que pode rodar junto

| Momento | Frente A | Frente B | Frente C |
|---|---|---|---|
| Agora | A1 | B1 | C1, depois C2 |
| Depois da PR #227 | A2, A3 | B2, B3 | C2, C3 |
| Com o desenho pronto | A4 (P7), sozinha nos arquivos de fila | B4, B5 | C4, C7 |
| Depois do P7 | A5, A6 | B6 | C5, C6, C8 |

Regras para não haver choque:

- **Um escritor por arquivo.** `catalogs/**`, `queue-repository.mjs`, `queue-routes.mjs`, `server.mjs` e `prisma/**` são só da frente A. `.github/**`, `.opengrep/**` e o instalador são só da B.
- **`package.json`, changelogs e a mesma story:** uma frente por vez; o coordenador anota quem está com o arquivo.
- **Uma por vez na máquina:** suíte completa, Docker e testes de navegador.
- **Mudança visível** (A2, A3, A4) pede plano de UX com nota mínima 9,0, teste visual em desktop e 390×844 e changelog público nos dois idiomas.

## 4. Segunda etapa

Começa quando A6 terminar. Continua sem depender do proprietário, mas é trabalho grande de base. O plano de entregas o deixa para depois da beta: **use esta etapa só se a beta estiver parada à espera das sessões reais.**

| Rodada | Cards | Condição |
|---|---|---|
| 1 | RAI-117 | Sozinha, sem nenhuma outra branch de código aberta |
| 2 | RAI-118, RAI-119 e RAI-87 | Em paralelo; pastas diferentes |
| 3 | RAI-38 e RAI-86 | RAI-38 no servidor, RAI-86 no painel |
| 4 | RAI-39 e RAI-105 | RAI-39 fecha a RAI-32 |
| 5 | RAI-120 e RAI-36 | RAI-36 com uma PR por página |
| 6 | RAI-121 e RAI-124 | Depois do P7 e das telas |
| 7 | RAI-122 | Fecha a RAI-116; depois, as capturas da RAI-114 |

## 5. Pareceres que já deixo dados

São decisões técnicas e reversíveis. Valem como parecer do `@architect`; o `@ux-design-expert` ainda define textos e telas.

- **RAI-162 (menu).** Usar o `setupState` que o painel já tem. Esconder itens só quando nunca houve conexão **e** não existe fila. Se a conexão cair depois, manter tudo, para não esconder a recuperação. Enquanto carrega, não esconder nada. O endereço direto continua abrindo, com um aviso.
- **RAI-152 (chamada que falhou).** Expor na entrada da fila um estado curto da entrega e um motivo de uma lista fechada, sem o texto da mensagem nem dados da pessoa. Reaproveitar o reenvio que já existe. A princípio não exige migração; o `@data-engineer` confirma o custo da consulta.
- **RAI-164 (instalador antigo).** Barrar por padrão, porque o banco já foi migrado e voltar pode quebrar os dados. Se a versão instalada não puder ser comparada, avisar em vez de barrar.
- **RAI-46 e RAI-47 (vazamento).** O hook local é opcional e ativado por um comando documentado. No CI, usar `pull_request` com permissão só de leitura. O corpo da PR é lido como dado, nunca colocado dentro de um comando. O relatório mostra arquivo e regra, nunca o valor achado.
- **RAI-83 e RAI-84 (P7).** Fila existente mantém o comportamento atual e fila nova começa sem devolução. Na dúvida, o resgate fica pendente: nada é devolvido nem confirmado sozinho.

## 6. Quando parar

Pare o item, registre o motivo no card e siga para o próximo da frente se:

- o CI falhar duas vezes pela mesma causa;
- a nota do `@qa` ficar abaixo de 8,0 depois de duas correções;
- a guarda contra vazamento achar uma credencial real: não publique o valor e avise o proprietário;
- a regra sobre pontos ficar ambígua: escolha a opção que não movimenta pontos;
- o item pedir tag, release, merge de PR de terceiros, mudança em `.claude/settings.json` ou remoção de dados.

O merge de PR de trabalho segue a regra atual: CI verde, nota do `@qa` de pelo menos 8,0 e teste visual quando a mudança aparece na tela.

## 7. Auditoria dos 74 cards

"Texto: corrigir" indica que a descrição do card está desatualizada; o achado diz o que mudar. RAI-37, RAI-46, RAI-51 e RAI-111 estão em andamento, fora desta contagem, mas aparecem na fila.

### Menu, chamada e pontos

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-162 | Falta desenho | ok | Menu antes de conectar. O menu mostra sempre os 8 itens (`panel-shell.jsx`, `NAVIGATION`); o painel já sabe se há conexão (`setupState`). Parecer na seção 5; falta o UX. |
| RAI-163 | Pronto | ok | Catálogo da chamada. `rai158-call-message-catalog-wiring.test.js` ainda lê o texto de `server.mjs`; `default-call-message.mjs` chama o logger sem proteção. |
| RAI-152 | Falta desenho | corrigir | Aviso de chamada recusada. O limite de 8 tentativas, a espera pedida pela Twitch e o texto localizado entraram na PR #222. Falta mostrar a falha no painel: `/api/state` não expõe esse estado. |
| RAI-42 | Entregue, falta prova | corrigir | Tempo limite de leitura. Código na `main` (`READ_TIMEOUT` de 10 s em `lib/api/client.mjs`). Falta só registrar a nota de UX. |
| RAI-77 | Falta desenho | ok | OPS-31. P0 a P6b entregues. Falta desenhar o pedido de 2026-12-24: não devolver, automática ou manual, por fila. |
| RAI-83 | Falta desenho | corrigir | Devolução ao terminar (P7). Não existe: `REFUND_ON_END_DELIVERED = false` em `settlement-setting.mjs`. O card não cita o pedido novo. |
| RAI-84 | Falta desenho | corrigir | "Verificar grupo" (P7). Estados e consulta existem; falta a tela de escolha. Vai junto com a RAI-83. |
| RAI-85 | Ambiente real | ok | Teste da OPS-31 em canal real, depois do P7. |
| RAI-126 | Falta desenho | corrigir | `!fila status`. O `ping` foi entregue; `status` não está em `commands/catalog.mjs`. O card ainda diz que espera um merge que já ocorreu. |

### Instalador

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-160 | Pronto | ok | Opção Parar. O plano de UX (9,1) entrou na PR #226, mas `installer.sh` e `installer.ps1` não têm Parar. **Manter aberto:** o merge do plano não entrega a função. |
| RAI-164 | Pronto | ok | Instalador antigo sobre versão nova. Os scripts gravam `IMAGE_TAG` sem comparar versões. Decisão técnica tomada na seção 5. |
| RAI-115 | Adiado por decisão | ok | UX do instalador para a fase RC. Já decidido: só quando o produto entrar em RC. |

### CI, segurança e testes

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-45 | Depois | ok | OPS-27, card pai. Fecha com a RAI-46 e a RAI-47. |
| RAI-47 | Depois | ok | Guarda contra vazamento no CI. Nenhum workflow a executa. Depende da RAI-46, que está em andamento e só tem o núcleo (`leak-check.mjs`). |
| RAI-49 | Entregue, falta prova | corrigir | OPS-30, card pai. A story ainda está em Draft, sem GO do `@po`, com o código na `main`. |
| RAI-50 | Entregue, falta prova | corrigir | Scripts de navegador no CI. `browser-only.yml` roda 26 scripts: 38 execuções verdes, 2 canceladas e nenhuma falha nas 40 conferidas. Falta uma falha plantada que mostre os artefatos. |
| RAI-55 | Falta desenho | ok | OPS-28, card pai. Story em Draft. |
| RAI-56 | Falta desenho | ok | Regras de SQL cru, código dinâmico e SSRF. `.opengrep/rules.yml` tem só 3 regras, nenhuma destas. |
| RAI-57 | Falta desenho | ok | Regras de JSX, cabeçalhos e cookies. `dangerouslySetInnerHTML` é uma busca de texto. A parte de segredos se sobrepõe à OPS-27. |
| RAI-52 | Falta desenho | ok | OPS-29, card pai. Story em Draft. |
| RAI-53 | Falta desenho | ok | Primeiro uso no Linux com Docker real. O teste atual do instalador usa Docker falso. |
| RAI-54 | Falta desenho | ok | Primeiro uso em macOS e Windows. Parte coberta com Docker falso nos três sistemas. Não substitui os computadores reais. |
| RAI-69 | Entregue, falta prova | corrigir | `queue: max`. Já está em `main-cd.yml` e `release.yml`, e o `actionlint` passa. Falta provar que uma chave errada ainda é pega. |
| RAI-73 | Entregue, falta prova | corrigir | Teste instável. A linha mudou para perto da 1103. Faltam 10 execuções isoladas. Em 2026-12-24 o mesmo arquivo falhou em outras linhas (`8849709`); a correção `8403c2d` veio depois. |
| RAI-147 | Adiado por decisão | ok | Tipos nos testes (OPS-34). Já decidido: depois da `v1.0.0-beta`. |

### Governança e dependências

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-151 | Espera decisão | corrigir | Regras pendentes. A PR #227 trata GV-02, GV-03 e GV-05. Depois dela, conferir GV-11. GV-06 mexe em permissões e espera o proprietário. |
| RAI-165 | Espera decisão | corrigir | Segredos lidos pelo terminal. `.claude/settings.json` só nega `Read(...)`. O card diz "nenhuma decisão pendente", mas a proteção muda permissões. |
| RAI-138 | Adiado por decisão | corrigir | Node 26 e Prisma 7. Já decidido: sem prioridade, testar de verdade. PRs #124, #127 e #128 falham no CI, sem adaptação do código. O card ainda cita Node 24.20.0; o atual é 24.24.0. |
| RAI-149 | Depois | ok | Prisma 8. Só pesquisa e plano; a troca espera o TypeScript estrito da OPS-24. |

### Contrato da API (OPS-21)

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-16 | Agrupador | corrigir | Card pai. D-09 e D-11 perderam o sentido: o painel antigo já saiu. D-10 vale pelo padrão recomendado (até 15 s). |
| RAI-34 | Depois | corrigir | Códigos de erro. Cerca de 97 das 136 respostas de erro não têm `code`; `local-session.mjs` compara o endereço inteiro e erra com `?x=1`. Falta plano do `@qa`. |
| RAI-87 | Depois | ok | Repetição segura no servidor. O desenho de dados está pronto (`OPS-21/data-model.md`); espera a RAI-34. |
| RAI-86 | Depois | ok | Recuperar a sessão no painel. Espera a RAI-34, a RAI-87 e o UX. |
| RAI-105 | Depois | corrigir | Remover o campo `error`. O painel antigo já saiu, então o "aceite do proprietário" do card venceu. Espera os códigos. |

### TypeScript (OPS-24)

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-116 | Depois | corrigir | Card pai. Não há arquivo `.ts` em `apps`. As três decisões já foram tomadas; faltam os gates técnicos. |
| RAI-117 | Depois | ok | Ferramentas e Biome. Reformata o projeto todo: só com nenhuma outra branch de código aberta. |
| RAI-118 | Depois | corrigir | `twitch/`. O card fala em 11 arquivos; hoje são 16 itens na pasta. |
| RAI-119 | Depois | ok | `outbox/`. Pode correr junto com a RAI-118. |
| RAI-120 | Depois | ok | `http/`. Depois da OPS-21, que mexe nas mesmas rotas. |
| RAI-121 | Depois | corrigir | `queue-repository`. O card fala em 2.460 linhas; são 3.108. Depois do P7. |
| RAI-122 | Depois | ok | Restante do servidor. Fecha a OPS-24. |
| RAI-124 | Depois | ok | Tipos no JSX do painel. Depois da RAI-39 e da RAI-36, que reescrevem as telas. |

### Tempo real e telas

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-32 | Depois | ok | OPS-23, card pai. Decisões tomadas; faltam desenho e UX. |
| RAI-38 | Depois | ok | Atualização ao vivo no servidor. Não há SSE no código. Espera RAI-117 e RAI-119. |
| RAI-39 | Depois | ok | Dados compartilhados entre páginas. Cada página cria o próprio provider. Espera RAI-38 e RAI-162. |
| RAI-36 | Depois | ok | Polimento das páginas. Depois da RAI-39, uma PR por página. |

### Produto novo

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-139 | Espera decisão | ok | Além do Genshin. Faltam prioridade e nome. A pesquisa pode andar. |
| RAI-88 | Espera decisão | corrigir | OPS-32, card pai. A pergunta aberta fala da `0.4.0-beta`, que já saiu; foi reescrita. |
| RAI-89 | Espera decisão | ok | Catálogo de jogos. Nada no código. Espera a RAI-88 e, depois, a conferência dos horários dentro do jogo. |
| RAI-90 | Espera decisão | ok | Escolha do jogo e sugestões. Espera a RAI-88. |
| RAI-91 | Espera decisão | ok | Reinício automático. Espera a RAI-88. |
| RAI-92 | Espera decisão | ok | "Filas antigas". Espera a RAI-88. |
| RAI-93 | Espera decisão | ok | Política padrão e aviso. Espera a RAI-88. |
| RAI-94 | Espera decisão | ok | Cancelamento em lote. Espera a RAI-88 e o P7. |
| RAI-95 | Ambiente real | ok | Teste da OPS-32 em canal real. |

### Documentação

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-114 | Depois | corrigir | Capturas de tela. O pedido atual é usar uma Twitch falsa, com dados fictícios. O plano pode andar; as capturas esperam as telas finais. |
| RAI-123 | Agrupador | corrigir | Card pai. OPS-14 e OPS-17 entregues; restam RAI-111 e RAI-114. |

### Sessões reais

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-97 | Ambiente real | ok | Instalador no Windows com Docker real. **Pode ser feito já.** |
| RAI-98 | Ambiente real | ok | macOS. Já decidido: validar num Mac antes da RC. Falta o computador. |
| RAI-96 | Ambiente real | ok | Modos de fila (FND-9) no Windows e na Twitch. O escopo será reavaliado depois da OPS-24. |
| RAI-19 | Ambiente real | ok | Fonte de navegador no OBS. |
| RAI-125 | Ambiente real | ok | Widget da conta no OBS. |
| RAI-75 | Ambiente real | ok | Cenas clara e escura e celular. Os passos do celular podem ser escritos antes. |
| RAI-18 | Ambiente real | ok | Confirmação do resgate ao iniciar (OPS-19). |
| RAI-76 | Ambiente real | ok | Rejeição e devolução na Twitch, depois do P7. |
| RAI-131 | Ambiente real | ok | Sonda do `ping`. Script pronto (PR #199); falta rodar ao vivo. |
| RAI-132 | Ambiente real | ok | Exclusão de fila com resgate pendente. |

### Fases do quadro

| Card | Situação | Texto | O que achei |
|---|---|---|---|
| RAI-4 | Agrupador | ok | Fase, não é trabalho. |
| RAI-7 | Agrupador | ok | Fase, não é trabalho. |
| RAI-8 | Agrupador | ok | Fase, não é trabalho. |
| RAI-9 | Agrupador | ok | Fase, não é trabalho. |
| RAI-11 | Agrupador | ok | Fase, não é trabalho. |
| RAI-12 | Agrupador | ok | Fase, não é trabalho. |
| RAI-14 | Agrupador | ok | Fase, não é trabalho. |

## 8. Limites desta auditoria

- Foi leitura de código, histórico, PRs e resultados do CI. Não rodei testes, instalador, Twitch nem OBS.
- Tamanho e risco são estimativas. Os arquivos são os prováveis; cada `@dev` confirma antes de editar.
- O job de Windows do CI fica fora do gate obrigatório de propósito (`ci-workflow-contract.test.js`). Em B1 e B2, o `@qa` precisa olhar esse resultado à parte.
- O CI usa Docker falso no teste do instalador. Verde ali não prova Windows nem macOS reais.
