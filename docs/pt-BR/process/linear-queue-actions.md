# Ações da fila no Linear (para o `@devops`)

[English](../../process/linear-queue-actions.md)

**Data:** 2026-12-24. **Autoria:** `@sm`, sobre a [fila autônoma](autonomous-queue.md) e o [aguardando você](awaiting-human.md) do `@architect`. **Base:** leitura dos cards do time `RAI` em 2026-12-24. Documento operacional.

## 1. Revisão de SM

A ordem das três frentes fica. Onde este documento divergir da fila autônoma sobre ordem, tamanho ou gates, vale este.

| Ponto | Ajuste |
|---|---|
| Trabalho em andamento | RAI-46, RAI-51, RAI-37 e RAI-111 já estão em In Progress: cada frente termina o seu antes de abrir outro do mesmo tema. A B1 pode começar antes da B3 porque a B3 espera a PR #227. |
| PR #227 | Continua aberta e sem conflito. É o primeiro passo. |
| A4 (P7), tamanho G | Três PRs em série: (1) configuração por fila e migração, sem mudar comportamento; (2) devolução ao terminar; (3) "verificar grupo" e escolha manual (RAI-84). O `@architect` e o `@data-engineer` confirmam o corte na C2. |
| A6 (RAI-34) | Duas PRs: endereço com `?` e códigos de sessão; depois as demais rotas. |
| A2 (RAI-152) | Falta na fila: Story Ready (`@po`), `@architect` e `@data-engineer` antes do `@dev` (são gates do próprio card). |
| A3 (RAI-162) e B2 (RAI-164) | Falta o `@po` fixar os critérios como Ready. A RAI-164 vai na mesma story da RAI-160 (OPS-5), depois da B1. |
| C1 | Inclui o texto da RAI-164 e os critérios de Ready de A2, A3 e B2 (documentos apenas). |
| C3 | Não depende tecnicamente da C2: se o desenho do P7 travar, a C3 anda. |

## 2. Regras de aplicação

1. Reler o card antes de escrever. Mudança do proprietário depois desta leitura prevalece: não sobrescrever, avisar.
2. Não marcar, desmarcar nem apagar caixa, e não reescrever texto existente. As correções são **acrescentadas**.
3. Só se trocam: a linha do topo (`**Bloqueado:**` ou `**Aguardando decisão:**`) e a frase "Nenhuma decisão pendente" na RAI-151 e na RAI-165.
4. Linha do topo: logo acima do link de origem (ou no início da descrição).
5. A coluna "Awaiting Human" ainda não existe. Até existir: estado Todo e a linha `**Awaiting Human:**` no topo. Quando existir, mover os quatro cards. O `linear-tracking.md` (seção 4) deve registrar a troca depois da PR #227.
6. Ordem de aplicação: (a) seção 5 (decisões); (b) seção 4 (textos); (c) seção 3 (estado, prioridade e ordem).
7. Comentários, não. Tudo na descrição.

## 3. Estado, prioridade e ordem da fila autônoma

Em cada card desta tabela, acrescentar no topo (abaixo da linha de bloqueio ou de decisão, se houver): `**Fila autônoma:** <ordem>, desde 2026-12-24`. O pai não muda.

| Ordem | Card | Estado | Prioridade |
|---|---|---|---|
| A1 | RAI-163 | Todo | Média |
| A2 | RAI-152 | Todo | Média |
| A3 | RAI-162 | Todo | Alta |
| A4 | RAI-83 | Backlog (bloqueado) | Urgente |
| A4 | RAI-84 | Backlog (bloqueado) | Urgente |
| A5 | RAI-126 | Backlog até o GO da fatia B | Média |
| A6 | RAI-34 | Backlog (bloqueado: plano do `@qa`) | Alta |
| B1 | RAI-160 | Todo | Alta |
| B2 | RAI-164 | Backlog → Todo | **sem → Alta** |
| B3 | RAI-46 | In Progress | Alta |
| B3 | RAI-47 | Backlog (`blocked-by` RAI-46) | Alta |
| B4 | RAI-50 | Backlog | Média |
| B4 | RAI-51 | In Progress | Média |
| B4 | RAI-69 | Backlog | Baixa |
| B5 | RAI-56 | Backlog | Média |
| B5 | RAI-57 | Backlog | Média |
| B6 | RAI-53 | Backlog | Média |
| B6 | RAI-54 | Backlog | Média |
| C1 | RAI-42 | Backlog | Média |
| C2 | RAI-77 | Todo | Urgente |
| C4 | RAI-73 | Backlog | Baixa |
| C5 | RAI-37 | In Progress | Alta |
| C6 | RAI-111 | In Progress | sem mudança |
| C7 | RAI-116 | Todo | sem mudança |
| C7 | RAI-32 | Backlog (bloqueado) | sem mudança |
| C8 | RAI-114 | Backlog | sem mudança |
| C8 | RAI-139 | Todo (Awaiting Human) | sem mudança |
| C8 | RAI-149 | Backlog | sem mudança |
| C8 | RAI-138 | Backlog | sem mudança |

Outras mudanças:

- **RAI-164:** estado Todo quando o `@po` fixar os critérios; até lá, Backlog. Relação `blocked-by` RAI-160.
- **RAI-83 e RAI-84:** manter a linha `**Bloqueado:**`; RAI-84 `blocked-by` RAI-83.
- **RAI-34, RAI-105, RAI-114, RAI-118 e RAI-121:** a tabela diz "Bloqueado" sem a linha. Acrescentar `**Bloqueado:** <motivo>; desbloqueia: <quem>; desde 2026-12-24` com, na ordem: plano de testes / `@qa`; códigos de erro / RAI-34; telas finais / RAI-39 e RAI-36; TS-0 / RAI-117; P7 e TS-0 / RAI-83 e RAI-117.
- **RAI-89 a RAI-94:** acrescentar `**Bloqueado:** espera a decisão AH-5; desbloqueia: RAI-88; desde 2026-12-24`. Sem bloco de decisão próprio.
- **RAI-88 e RAI-165:** passam de Backlog para Todo (seção 5). RAI-165 recebe prioridade Média.

## 4. Os 21 textos a corrigir

Para cada card, acrescentar antes de `## Decisões do dono` (ou no fim, se não houver) o título `## Correção (2026-12-24)` e, abaixo dele, o parágrafo. Se o card já tiver essa seção, não duplicar.

**RAI-16**

````markdown
## Correção (2026-12-24)

D-09 e D-11 perderam o sentido: o painel antigo (vanilla) já foi removido, então a fatia 7 (RAI-105) não espera mais por ele e não há corte pendente. D-10 vale pelo padrão recomendado (até 15 s). As caixas abaixo ficam como histórico; não há nada a marcar.
````

**RAI-34**

````markdown
## Correção (2026-12-24)

Cerca de 97 das 136 respostas de erro ainda não têm `code`, e `local-session.mjs` compara o endereço inteiro e erra com `?x=1`. Próximo passo: plano de testes do `@qa`, depois `@dev` em duas PRs: (1) endereço com `?` e códigos de sessão; (2) códigos das demais rotas.
````

**RAI-42**

````markdown
## Correção (2026-12-24)

O código está na `main`: leituras com `READ_TIMEOUT` de 10 s em `lib/api/client.mjs`, mensagem localizada e testes. O texto acima sobre `fetch` sem timeout descreve o estado antigo. Falta só a nota do `@ux-design-expert` (9,0 ou mais) para o texto novo.
````

**RAI-49**

````markdown
## Correção (2026-12-24)

O código já está na `main` (`browser-only.yml`), mas a story OPS-30 segue em Draft, sem GO do `@po`. Próximo passo: `@po` valida a story; depois as provas da RAI-50 e da RAI-51.
````

**RAI-50**

````markdown
## Correção (2026-12-24)

O job existe e roda 26 scripts: nas 40 execuções conferidas, 38 verdes, 2 canceladas e nenhuma falha. Falta a falha plantada, em branch descartável, que deixe o job vermelho e mostre os artefatos sem segredos, e o registro do número de execuções e do tempo.
````

**RAI-69**

````markdown
## Correção (2026-12-24)

`queue: max` já está em `main-cd.yml` e `release.yml`, e o `actionlint` passa. Falta só provar, em branch descartável, que uma chave errada plantada deixa o CI vermelho.
````

**RAI-73**

````markdown
## Correção (2026-12-24)

A linha 1022 citada mudou para perto da 1103 de `compose-runtime.test.js`. Em 2026-12-24 o mesmo arquivo falhou em outras linhas (`8849709`) e a correção `8403c2d` veio depois. Falta a evidência de 10 execuções isoladas e 3 `npm test` completos verdes.
````

**RAI-83**

````markdown
## Correção (2026-12-24)

O pedido do proprietário de 2026-12-24 entra neste desenho: a devolução é configurada por fila como **não devolve**, **automática** ou **manual**. Ainda não existe devolução ao terminar (`REFUND_ON_END_DELIVERED = false` em `settlement-setting.mjs`). Parecer do `@architect`: fila existente mantém o comportamento atual, fila nova começa sem devolução e, na dúvida, o resgate fica pendente. Entrega em PRs: (1) configuração por fila e migração, sem mudar comportamento; (2) devolução ao terminar.
````

**RAI-84**

````markdown
## Correção (2026-12-24)

Os estados e a consulta do grupo já existem; falta a tela de escolha. Vai junto com a RAI-83, como terceira PR, incluindo a escolha manual de devolução por fila.
````

**RAI-88**

````markdown
## Correção (2026-12-24)

A pergunta OD-32-1 abaixo cita a `0.4.0-beta`, que já saiu sem este calendário. Ela é substituída pela AH-5; as caixas antigas ficam como histórico.
````

**RAI-105**

````markdown
## Correção (2026-12-24)

O painel antigo já foi removido, então o "aceite do proprietário" e a dependência da remoção venceram. O gate passa a ser só técnico: espera os códigos de erro (RAI-34).
````

**RAI-114**

````markdown
## Correção (2026-12-24)

O pedido atual é capturar contra uma Twitch falsa, com dados fictícios (ver "Requisito do proprietário" neste card). O plano dessa Twitch falsa pode andar já; as capturas esperam as telas finais, não o painel antigo.
````

**RAI-116**

````markdown
## Correção (2026-12-24)

OD-24-1, OD-24-2 e OD-24-3 já foram decididas em 2026-10-27; não há decisão pendente. Ainda não há arquivo `.ts` em `apps`; faltam os pareceres do `@architect` e do `@data-engineer` e o plano de testes do `@qa`. O Node fixado hoje é 24.24.0, não 24.20.0.
````

**RAI-118**

````markdown
## Correção (2026-12-24)

A pasta `apps/api/src/twitch` tem hoje 16 itens, não 11. Medir os erros do strict sobre o conteúdo atual antes de estimar.
````

**RAI-121**

````markdown
## Correção (2026-12-24)

`queue-repository.mjs` tem hoje 3.108 linhas, não 2.460. Fazer depois do P7, que mexe no mesmo arquivo.
````

**RAI-123**

````markdown
## Correção (2026-12-24)

OPS-14 e OPS-17 já foram entregues; restam só a RAI-111 (DOC-3) e a RAI-114 (DOC-2). A ordem e as branches citadas acima são históricas.
````

**RAI-126**

````markdown
## Correção (2026-12-24)

A fatia A (`ping`) já está na `main` pelo PR #101; a espera por merge venceu. Falta a fatia B, `!fila status`, que ainda não está em `commands/catalog.mjs`. Antes do `@dev`: GO do `@po` para a fatia B (o GO atual cobre só a A), parecer do `@architect` e texto do `@ux-design-expert`.
````

**RAI-138**

````markdown
## Correção (2026-12-24)

O Node fixado hoje é 24.24.0, não 24.20.0. PRs abertas: #124 (Node 26), #127 e #128 (Prisma 7); elas falham no CI, ainda sem adaptação do código, o que não é o teste de verdade pedido em 2026-11-18. A decisão continua valendo.
````

**RAI-151**

````markdown
## Correção (2026-12-24)

A PR #227 (regras do projeto) trata GV-02, GV-03 e GV-05. Depois do merge dela, conferir a GV-11. A GV-06 mexe em permissões e espera o proprietário (AH-2, abaixo).
````

**RAI-152**

````markdown
## Correção (2026-12-24)

Já entregue pela PR #222: limite de 8 tentativas, espera do 429 e sufixo localizado. Falta só mostrar no painel a chamada que falhou (`/api/state` não expõe esse estado). Gates antes do `@dev`: Story Ready (`@po`), parecer do `@architect` e do `@data-engineer` (custo da consulta; a princípio sem migração) e plano de UX (9,0 ou mais).
````

**RAI-165**

````markdown
## Correção (2026-12-24)

`.claude/settings.json` só nega `Read(...)`; a proteção pelo terminal muda permissões dos agentes e por isso espera o proprietário (AH-1, abaixo).
````

## 5. Decisões do proprietário (cards que esperam o dono)

Quatro cards, cinco perguntas, quatro opções cada; a opção A é a recomendada.

### 5.1 RAI-165

Estado: Backlog → Todo. Prioridade: sem → Média. Linha do topo:

````markdown
**Awaiting Human:** como impedir a leitura de segredos pelo terminal (AH-1); desde 2026-12-24
````

Trocar a frase "Nenhuma decisão pendente." por este bloco (o título `## Decisões do dono` já existe; não repetir).

````markdown
## Decisões do dono

### AH-1 — Como impedir que um agente leia segredos pelo terminal?

**Por que importa:** Hoje os agentes são proibidos de abrir o `.env` pela ferramenta de leitura, mas nada os impede pelo terminal. Os agentes não mudam essas permissões sem você.

**Exemplo:** um agente investiga por que o bot não conecta, roda `cat .env` e a chave da Twitch aparece na conversa.

- [ ] **A — Bloquear os comandos mais comuns, com teste (recomendado)**: motivo: resolve o acidente típico com pouca mudança; consequência: um comando disfarçado ainda passa, e um comando legítimo pode ser barrado. `.env.example` continua liberado.
- [ ] **B — Isolar o terminal dos agentes**: motivo: é a proteção mais forte, porque o sistema nega o arquivo a qualquer comando; consequência: exige pesquisa e teste, e pode atrapalhar Docker e testes locais.
- [ ] **C — Guardar os segredos fora da pasta do projeto**: motivo: o arquivo deixa de estar onde os agentes trabalham; consequência: muda a forma de iniciar o ambiente e a documentação; quem souber o novo caminho ainda consegue ler.
- [ ] **D — Ficar só com a regra escrita**: motivo: não custa nada e a regra já existe; consequência: o risco continua igual e o card é fechado como aceito.
  Observação (opcional):

Quem executa depois: `@dev` implementa, `@qa` revisa.
````

### 5.2 RAI-151

Estado: Todo (sem mudança). Prioridade: sem mudança. Linha do topo:

````markdown
**Awaiting Human:** religar a proteção dos arquivos do AIOX, GV-06 (AH-2); desde 2026-12-24
````

Trocar a frase "Nenhuma decisão pendente." por este bloco (o título `## Decisões do dono` já existe; não repetir).

````markdown
## Decisões do dono

### AH-2 — Religamos a proteção dos arquivos do framework AIOX (GV-06)?

**Por que importa:** Em 2026-10-22 você decidiu religar, mas isso nunca foi aplicado e mexe nas permissões dos agentes. Depois disso você simplificou várias travas, então vale confirmar. O resto do card segue sem você.

**Exemplo:** um agente tenta corrigir um erro do bot e altera, por engano, um arquivo interno do AIOX. Na próxima atualização do framework, a mudança some ou causa conflito.

- [ ] **A — Religar, com exceção para os arquivos que o projeto personaliza (recomendado)**: motivo: é o que você já tinha decidido, e evita o engano mais comum; consequência: para atualizar o framework será preciso liberar por um momento. A trava vale para as ferramentas de edição, não para o terminal.
- [ ] **B — Deixar desligada e registrar isso**: motivo: combina com a simplificação recente das regras; consequência: a GV-06 é encerrada, e só a revisão da PR pega uma mudança indevida.
- [ ] **C — Avisar no CI em vez de bloquear**: motivo: pega qualquer mudança, inclusive pelo terminal, sem travar os agentes; consequência: é preciso criar um teste novo, e o aviso só aparece na PR.
- [ ] **D — Decidir na próxima atualização do AIOX**: motivo: é quando a proteção mais importa; consequência: tudo fica como está, e o card continua aberto só por esse item.
  Observação (opcional):

Quem executa depois: `@devops` aplica, `@qa` revisa.
````

### 5.3 RAI-139

Estado: Todo. Prioridade: sem mudança. Linha do topo: A linha nova substitui a atual `**Aguardando decisão:**`.

````markdown
**Awaiting Human:** quando ampliar além do Genshin (AH-3) e o nome do produto (AH-4); desde 2026-12-24
````

Acrescentar este bloco dentro de `## Decisões do dono`, depois das caixas antigas, sem repetir o título. Antes dele, escrever: "As caixas antigas acima ficam como histórico. Marque nas novas."

````markdown
## Decisões do dono

### AH-3 (substitui OD-BROAD-2) — Quando o bot deve deixar de ser só para Genshin?

**Por que importa:** Você já confirmou que quer ampliar. Falta dizer em que momento isso entra na frente de outras coisas.

**Exemplo:** alguém faz uma live de revisão de código e quer uma fila. Hoje o painel oferece "Solicitar UID", que não faz sentido nesse caso.

- [ ] **A — Depois da `v1.0.0-beta`, com a pesquisa agora (recomendado)**: motivo: a beta não atrasa, e o plano fica pronto para quando chegar a hora; consequência: até lá, o painel continua com palavras de Genshin.
- [ ] **B — Trocar só os textos antes da beta**: motivo: o produto já parece mais geral, sem mexer nos dados; consequência: exige rever textos e manual em três idiomas, e parte pode mudar de novo depois.
- [ ] **C — Fazer tudo logo depois da devolução de pontos (P7)**: motivo: a beta já sai para qualquer tipo de live; consequência: a beta atrasa, porque muda telas, comandos e dados.
- [ ] **D — Deixar sem data**: motivo: mantém o foco total no Genshin; consequência: nem a pesquisa é feita, e o card fica no Backlog.
  Observação (opcional):

Quem executa depois: `@analyst` pesquisa e `@po` ordena.

### AH-4 (substitui OD-BROAD-3) — O produto muda de nome ao servir para outros jogos?

**Por que importa:** Trocar o nome afeta repositório, imagens, instalador e documentação. É mais barato antes de haver muitas pessoas usando.

**Exemplo:** uma pessoa que joga Wuthering Waves encontra o bot, vê um nome ligado ao Genshin e acha que não serve para ela.

- [ ] **A — Manter o nome e mudar só a descrição (recomendado)**: motivo: resolve a dúvida de quem chega, sem quebrar nada; consequência: o nome continua lembrando Genshin.
- [ ] **B — Escolher um nome novo antes da primeira RC**: motivo: é o último momento em que a troca ainda é barata; consequência: você escolhe o nome, e os agentes planejam a troca com cuidado para não perder dados de quem já instalou.
- [ ] **C — Trocar o nome agora**: motivo: evita produzir manual e imagens com o nome antigo; consequência: para as outras entregas por um tempo e exige um nome já decidido.
- [ ] **D — Decidir depois da pesquisa**: motivo: você escolhe vendo como bots parecidos se apresentam; consequência: a pergunta volta com sugestões; nada muda até lá.
  Observação (opcional):

Quem executa depois: `@pm` e `@ux-design-expert` preparam os textos.
````

### 5.4 RAI-88

Estado: Backlog → Todo. Prioridade: sem mudança. Linha do topo:

````markdown
**Awaiting Human:** quando fazer o calendário de ciclos (AH-5); desde 2026-12-24
````

Acrescentar este bloco dentro de `## Decisões do dono`, depois das caixas antigas, sem repetir o título. Antes dele, escrever: "As caixas antigas acima ficam como histórico. Marque nas novas."

````markdown
## Decisões do dono

### AH-5 (substitui OD-32-1) — Quando fazer o calendário que reinicia a fila com o jogo?

**Por que importa:** A pergunta antiga era se isso entraria na `0.4.0-beta`, que já saiu sem ele. A resposta libera ou segura os cards RAI-89 a RAI-94.

**Exemplo:** o Abismo Espiral reinicia no dia 16. A fila antiga iria sozinha para "Filas antigas" e uma nova começaria vazia, mesmo com você offline.

- [ ] **A — Depois da `v1.0.0-beta` (recomendado)**: motivo: a beta precisa mais das sessões reais e da devolução de pontos do que de uma função nova; consequência: até lá, a troca de fila continua manual.
- [ ] **B — Logo depois da devolução de pontos (P7), antes da beta**: motivo: os agentes podem adiantar enquanto as sessões reais não acontecem; consequência: a beta fica maior e ganha mais testes em canal real. Você ainda confere os horários dentro do jogo.
- [ ] **C — Fazer primeiro uma versão menor, sem reinício automático**: motivo: entrega as sugestões de filas por jogo sem depender de horários; consequência: você ainda reinicia a fila à mão; o automático vem depois.
- [ ] **D — Deixar sem data**: motivo: libera toda a equipe para o que já existe; consequência: os sete cards da OPS-32 abaixo do pai ficam parados no Backlog.
  Observação (opcional):

Quem executa depois: `@po` valida a story e `@devops` ajusta o quadro.
````

## 6. Limites

- Nada foi escrito no Linear. Os números de código e de CI vêm da auditoria do `@architect`; conferi só parte deles (pasta `twitch/`, `queue-repository.mjs`, `queue: max`, OD-24, status da OPS-30 e PRs abertas).
- A CLI pode não permitir ordem manual nem criar a coluna "Awaiting Human": a ordem fica na linha do topo e a coluna é criada pelo proprietário.
