# OPS-14 — Mensagens localizadas de chamada da fila e anúncio de início do atendimento

[English](../../../stories/OPS-14/story.md)

**Status:** Ready — validada pelo `@po` em 2026-12-24; a implementação aguarda os itens da seção de validação.

**Card:** RAI-112 (migrado da [issue #65 do GitHub](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/issues/65)). Prioridade média; dificuldade G.
**Pai:** #94 (ROADMAP — Documentação e chat).
**Depende de:** ST-04 (OPS-13) e ST-01 (OPS-15). Planejada para depois da correção e do aceite, pelo proprietário, do defeito nativo OBS da OPS-13.
**Origem:** recriada em 2026-12-24 somente a partir do card e do corpo da issue (decisão D-02, opção padrão A). Nenhum arquivo original de story foi encontrado na `main` nem no histórico do Git.

## Story

Como streamer que conduz uma fila,
quero que a mensagem de chamada informe ao viewer o comando a executar e que o chat seja avisado quando um atendimento começa,
para que as pessoas confirmem presença e acompanhem a fila no próprio idioma.

(A frase de story reescreve o resumo da issue; não acrescenta requisito.)

## Resumo (da issue)

Implementar mensagens de chamada localizadas e anúncio público no início do atendimento. A mensagem padrão da chamada precisa informar o comando executável da fila: `!<slug> presente` em pt-BR/es e `!<slug> present` em en. O slug da fila é diferente do título de exibição. Mensagens customizadas existentes continuam prevalecendo. Quando uma transição válida do streamer inicia o atendimento, o chat público deve receber exatamente um anúncio localizado, com entrega durável e recuperável.

## Critérios de aceite

1. Filas manuais e de pontos do canal criadas sem mensagem customizada recebem o padrão no idioma configurado, interpolando `queue.slug` e o subcomando correto.
2. A chamada renderiza login do viewer e slug executável nos três idiomas; textos customizados permanecem compatíveis.
3. Início do atendimento pelo painel/API e pelo comando autorizado do chat gera um único anúncio localizado; falhas, no-ops e repetições não geram anúncio.
4. O anúncio usa o fluxo durável de chat existente; falha da Twitch permanece recuperável e não é apresentada como entrega confirmada.
5. Testes de regressão, catálogos, validadores e documentação permanecem equivalentes em inglês, espanhol e pt-BR.
6. (Da OPS-16) O campo de mensagem de chamada dos formulários de nova fila e de configurações da fila tem uma explicação localizada e acessível, associada ao textarea e sem HTML cru, de `{user}`, `{queue}`, `{position}`, `{uid}` e `{account}`, descrevendo o valor que o formatador realmente produz (`{uid}` fica vazio se as configurações de visibilidade da fila não permitirem) e o comando de presença existente; prévia, validação, tokens aceitos, limite e payload não mudam. Testes de componente cobrem os dois formulários, os cinco tokens, a condição do UID e a associação.

## Relação com a OPS-15 (#69)

A OPS-15 migra a apresentação do painel e do overlay para Next.js, mas não substitui esses comportamentos de chat. Mensagens localizadas, transição de atendimento, entrega durável e critérios de regressão pertencem a esta story. Não duplicar nem descartar.

## Absorvida: OPS-16 (#72)

O card registra que a OPS-14 absorve a OPS-16 (decisão do proprietário, lote A, 2026-10-30). Os critérios dela não estão no corpo da #65, por isso não foram copiados; estão na [story da OPS-16](../OPS-16/story.md). Os critérios 1 a 6 dela estão consolidados aqui como AC 6 (o critério 7, um gate do `@qa`, não se aplica mais).

## O que já existe na `main` (leitura estática em `55177cb`; nenhum teste executado)

| Item | Estado |
|---|---|
| Padrão localizado com `{command}` em en, es, pt-BR | Existe nos catálogos do painel (`panel.queue_settings.call_message_default`) e em `apps/shared/panel/queue-call-message.mjs`; o formulário de nova fila já o preenche com o slug. |
| Padrão quando a API não recebe mensagem, padrão do banco e fallback do worker | Continuam `{user}, sua vez!` em pt-BR, sem comando (`queue-routes.mjs`, `schema.prisma`, `chat-worker.mjs`). Os ACs 1 e 2 não são atendidos nesses caminhos. |
| Placeholders desconhecidos e mensagem longa demais na criação pela API | Recusados com 400. |
| Notificação durável da chamada | Existe (`chat-worker.mjs`); o `proximo` do chat só a enfileira. |
| Início do atendimento pelo painel/API | Faz a transição da entrada; nenhuma mensagem no chat. |
| Início do atendimento pelo chat (`atender`) | Resposta direta genérica `chat.queue.service_started[_pending]`: sem viewer nem fila, não durável. |
| Anúncio de início do atendimento | Não existe: não há esse tipo de aviso. A outbox durável `chat.notice` (da OPS-31) tem `service_ended`, `no_show` e outros. |
| Orientação dos placeholders (OPS-16) | Os dois formulários só listam os cinco tokens (`panel.queue_settings.call_placeholders`), sem explicá-los. |

## Validação do `@po` (2026-12-24)

**Veredito: GO — 9/10** (7/10 como recebida; foram acrescentados escopo, riscos e definição de pronto). Apenas leitura estática; nenhum teste executado. Ready não libera a implementação: antes vêm a dependência da OPS-13 (O-1), o parecer do `@architect` / `@data-engineer` e o plano de UX (mínimo 9,0).

Executor: `@dev`. Quality gate: `@architect` (design) e CI do GitHub Actions; sem gate do `@qa`. Ferramentas do gate: CI e `npm run review:static` (achados bloqueiam e são corrigidos com teste primeiro).

### Resolução de P-1 a P-5

- **P-1:** juntadas, como o proprietário já decidiu (lote A, 2026-10-30): AC 6. A issue #72 / RAI-141 segue aberta até a entrega desta story (padrão recomendado da D-03).
- **P-2:** o AC 1 cobre filas sendo criadas, como está escrito. Mensagens gravadas em filas existentes não mudam, salvo escolha diferente do proprietário (O-2).
- **P-3:** o AC 3 exige um único anúncio, portanto ele substitui a resposta genérica de sucesso do `atender`. Respostas de erro permanecem. O aviso de resgate pendente é a O-3.
- **P-4:** CH-1 é o AC 1 e 2; CH-7 é o AC 3 e 4 (as demais respostas de comando não mudam); CH-3 é descrito pelo AC 6, sem mudar o formatador. CH-2 e CH-4 estão resolvidos na `main` (a criação valida placeholders; o `proximo` só enfileira). CH-5 e CH-6 ficam fora do escopo (O-4).
- **P-5:** o cutover da OPS-15 está mesclado (PR #101); restam só os gates de encerramento, que não bloqueiam esta story. O aceite nativo OBS da OPS-13 segue pendente (O-1).

### Decisões do proprietário (não decididas)

| # | Decisão | Opções | Recomendação do `@po` |
|---|---|---|---|
| O-1 | Começar antes do aceite nativo OBS da OPS-13? | A: continuar esperando; B: começar agora | B: esta story muda chat e orientação no painel, não o overlay |
| O-2 | Filas existentes com exatamente `{user}, sua vez!` gravado | A: manter; B: reescrever por migration; C: no envio, tratar o texto exato como "sem mensagem customizada" | C: não reescreve dados e o viewer recebe o comando; um texto idêntico digitado de propósito também seria substituído |
| O-3 | `atender` com a confirmação do resgate na Twitch pendente | A: só o anúncio, com a pendência visível no painel; B: manter também o aviso direto de pendência | A: uma mensagem, como pede o AC 3 |
| O-4 | CH-5 (retentativa sem limite, dado de rate limit perdido) e CH-6 (sufixo da ajuda em pt-BR) | A: card separado (`@devops`); B: incluir nesta story | A: preserva o escopo; o CH-6 não foi reconferido |

Até o proprietário escolher, vale o texto do AC 1 e do AC 3 (O-2 A, O-3 A) e a dependência atual permanece (O-1 A).

## Escopo

**Dentro:** AC 1 a 6: mensagem padrão da chamada em todos os caminhos de criação e no fallback, renderização da chamada, anúncio durável de início do atendimento (painel/API e chat) e orientação dos placeholders nos dois formulários de fila.

**Fora:** placeholders novos ou renomeados, mudança no formato do `{uid}`, entrega das demais respostas de comando, CH-5, CH-6, mudanças no overlay/OBS, reescrita de mensagens gravadas (salvo O-2 B).

## Riscos

- Anúncio duplicado ou perdido se não for atrelado atomicamente à transição.
- Anúncio velho entregue depois do fim do atendimento, se as retentativas não expirarem.
- O padrão é gravado no idioma da criação; trocar o idioma depois não o reescreve.
- Um padrão mais longo ainda precisa caber no limite de 350 caracteres do modelo.

## Definição de pronto

AC 1 a 6 cobertos por testes; `lint`, `typecheck`, `test`, validadores de localização, versão e port-denylist e `review:static` passando; CI verde no PR; documentação em en e pt-BR; lista de arquivos atualizada. Nada sobre Twitch real sem evidência real.

## Pontos para `@architect` / `@data-engineer` / UX

- AC 4: reutilizar o fluxo da notificação de chamada (com retentativas) ou o `chat.notice` (tentativas limitadas, depois `expired`, e chaves por fila).
- Se é preciso mudar schema ou migration (padrão gravado, chave do aviso).
- AC 1: confirmar que o padrão do servidor segue o idioma gravado do produto (`product_locale`).
- Plano de UX (nota mínima 9,0) antes de implementar qualquer parte visível a pessoas usuárias.

## Versão

A issue previa `0.2.0-beta`, o que está desatualizado (o `package.json` está em `0.3.0`). Seguir `docs/VERSIONING.md`; sem bump nem changelog por planejamento.

## Tarefas

- [x] Validação do `@po` e resolução de P-1 a P-5
- [ ] Parecer do `@architect` / `@data-engineer`
- [ ] Plano de UX
- [ ] Padrão localizado em todos os caminhos de criação e no fallback (AC 1, 2)
- [ ] Anúncio durável de início do atendimento, pelo painel/API e pelo chat (AC 3, 4)
- [ ] Orientação dos placeholders nos dois formulários de fila (AC 6)
- [ ] Testes, catálogos, validadores e documentação em en, es, pt-BR (AC 5)

## Lista de arquivos

- `docs/stories/OPS-14/story.md`
- `docs/pt-BR/stories/OPS-14/story.md`

## Histórico

| Data | Mudança | Autor |
|---|---|---|
| 2026-12-24 | Story recriada a partir do card RAI-112 e da issue #65 (D-02 A); estado atual da `main` registrado. Sem implementação. | `@sm` |
| 2026-12-24 | Validada GO (9/10); acrescentados AC 6 (da OPS-16), escopo, riscos e definição de pronto. Status: Draft → Ready. | `@po` |
