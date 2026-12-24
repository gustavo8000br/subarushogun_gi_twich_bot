# Aguardando você

[English](../../process/awaiting-human.md)

**Data:** 2026-12-24. **Autoria:** `@architect`. **Origem:** auditoria do quadro em [autonomous-queue](autonomous-queue.md).

## 1. Resumo

- **Cinco perguntas, em quatro cards.** A opção A é sempre a recomendada.
- **Nenhuma resposta trava a fila dos agentes.** Enquanto não houver marca, nada muda nesses pontos.
- **Marque no card do Linear, não aqui.** O `@devops` cola cada bloco da seção 2 no card e o move para "Awaiting Human".
- O que só depende de Twitch, OBS, Windows ou Mac está na seção 3. Ali não há nada a decidir.

| Card | Pergunta | Recomendação |
|---|---|---|
| RAI-165 | Como impedir que um agente leia segredos pelo terminal? | Bloquear os comandos mais comuns, com teste |
| RAI-151 | Religamos a proteção dos arquivos do framework AIOX (GV-06)? | Religar, com exceção para os arquivos que o projeto personaliza |
| RAI-139 | Quando o bot deve deixar de ser só para Genshin? | Depois da `v1.0.0-beta`, com a pesquisa agora |
| RAI-139 | O produto muda de nome ao servir para outros jogos? | Manter o nome e mudar só a descrição |
| RAI-88 | Quando fazer o calendário que reinicia a fila com o jogo? | Depois da `v1.0.0-beta` |

## 2. Decisões, prontas para colar nos cards

### 2.1 RAI-165: segredos lidos pelo terminal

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

### 2.2 RAI-151: regras de governança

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

### 2.3 RAI-139: além do Genshin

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

### 2.4 RAI-88: calendário de ciclos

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

Os cards RAI-89 a RAI-94 esperam a resposta da RAI-88. Não precisam de pergunta própria. Na RAI-165 e na RAI-151, o bloco substitui a frase "Nenhuma decisão pendente"; na RAI-88 e na RAI-139, o bloco novo é acrescentado e as caixas antigas ficam como estão. Onde colar e que linha pôr no topo: [ações da fila](linear-queue-actions.md).

## 3. Não é decisão: falta ambiente real

| Onde | Cards | O que falta |
|---|---|---|
| Windows | RAI-97, RAI-96 (parte) | Rodar o instalador com Docker real. **Pode ser feito já.** |
| Twitch | RAI-18, RAI-131, RAI-132, RAI-96 (parte) | Testar com um canal e resgates reais. Melhor juntar com a linha de baixo, numa sessão só. |
| Twitch, depois do P7 | RAI-76, RAI-85 | Testar devolução e rejeição de resgates. |
| OBS | RAI-19, RAI-125, RAI-75 | Conferir certificado, transparência, recarga e cores; a RAI-75 inclui o celular. |
| Mac | RAI-98 | Validar antes da RC. Já decidido em 2026-11-05; falta o computador. |
| Dentro do jogo | RAI-89 | Conferir os horários de reinício na contagem do jogo, só se o calendário for aprovado. |
| Twitch, depois do calendário | RAI-95 | Testar o calendário em canal real. |

## 4. O que não precisa de nova resposta

- **RAI-138 (Node 26 e Prisma 7):** vale a sua decisão de 2026-11-18, sem prioridade e com teste de verdade antes de ignorar as versões.
- **RAI-147 (tipos nos testes):** fica para depois da beta, como você decidiu.
- **RAI-115 (instalador da RC):** espera a fase RC.
- **RAI-16 (contrato da API):** duas perguntas antigas perderam o sentido com a saída do painel antigo; a terceira segue o padrão recomendado.
- **RAI-164 (instalador antigo) e RAI-162 (menu):** os agentes decidem os detalhes; os pareceres estão na [fila autônoma](autonomous-queue.md).
- **RAI-83 e RAI-84 (devolução por fila):** você já disse o que quer; falta só o desenho.
