# OPS-14 — Mensagens localizadas de chamada da fila e anúncio de início do atendimento

[English](../../../stories/OPS-14/story.md)

**Status:** Done — mesclada na `main` em 2026-12-24 (PR #210); gate do `@qa` CONCERNS ([registro](../../../qa/gates/OPS-14-call-message-service-start.yml)); entrega real na Twitch não verificada. Antes: Ready (`@po`, `@architect`, plano de UX 9,3/10; o proprietário liberou o início sem o aceite OBS da OPS-13, O-1).

> **Conferido em 2026-12-24:** o card RAI-112 está em Done.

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

### Decisões do proprietário (decididas em 2026-12-24)

| # | Decisão | Escolha |
|---|---|---|
| O-1 | Aceite nativo OBS da OPS-13 | B: começar já, sem esperar por ele |
| O-2 | Filas existentes com exatamente `{user}, sua vez!` gravado | C: traduzir no envio, sem mexer no banco |
| O-3 | `atender` com a confirmação do resgate pendente | A: só o anúncio |
| O-4 | CH-5 e CH-6 | A: card separado (`@devops`, não criado por este registro) |

## Parecer de arquitetura e dados (`@architect`, 2026-12-24)

**Veredito: APROVADO com as condições abaixo.** Sem schema, migration, índice ou dependência nova (dados: a `outbox` e a operação `chat.notice` existentes bastam). Apenas leitura estática; nenhum teste executado.

### A-1. Mensagem padrão da chamada (AC 1, 2; O-2 C)

- Uma única função no servidor compõe o padrão pelo `product_locale` gravado, reutilizando `apps/shared/panel/queue-call-message.mjs` e as chaves do catálogo `panel` (`call_message_default`, `panel.command.syntax.queue_presente`); sem segunda cópia do texto.
- Criação pela API sem `callMessage`: gravar esse padrão com `queue.slug`. Se o catálogo ou o idioma não puderem ser lidos, gravar a constante antiga, que é traduzida no envio.
- Worker da chamada: mensagem vazia ou exatamente igual a `{user}, sua vez!` é substituída, antes da interpolação, pelo padrão no idioma **atual** com o slug da fila. Sem escrita no banco. O padrão do banco permanece.
- Injetar o leitor de catálogos nas rotas de fila e no worker da chamada (`server.mjs`, `runtime.mjs`).
- O cliente de nova fila deve deixar de enviar a frase antiga como fallback próprio (`queue-creation.mjs`).

### A-2. Anúncio de início do atendimento (AC 3, 4; O-3 A)

- Novo tipo `service_started` em `chat.notice` (prioridade 1, placeholders `user`, `queue`), enfileirado em `transitionEntry` quando `to === 'in_progress'`, na mesma transação e sob o lock da fila. É o ponto único para painel/API e chat.
- Chave `chat.notice:service_started:{entryId}:{entryVersion}`. `called:in_progress` é o único caminho de entrada, portanto falhas, no-ops e repetições não enfileiram nada.
- **Sem chave liga/desliga por fila** (`switch: null` no composer, no enqueue e no worker): o AC 3 exige o anúncio, e `notice_service` está desligado nas filas anteriores à OPS-31.
- Proteção contra anúncio velho: o payload leva `entryId`; no envio, se a entrada não está mais em `in_progress`, a linha fica `cancelled` (`notice_stale`). Cobre também os caminhos em lote (limpar, excluir).
- `atender` não envia resposta de sucesso (remover `chat.queue.service_started` e `service_started_pending` dos três catálogos e do mapa de fallback); respostas de erro permanecem. O resgate pendente continua visível no painel.
- A entrega é a do `chat.notice`: 3 tentativas, expira em 5 minutos, `sent !== true` nunca é confirmado.

### Limites aceitos

- "Exatamente um" significa uma linha na outbox. A entrega é pelo menos uma vez: queda ou resposta perdida depois de a Twitch aceitar a mensagem pode repeti-la.
- Após 3 tentativas ou 5 minutos o aviso expira, só com log: sem indicador no painel nem reenvio manual.
- O padrão gravado mantém o idioma da criação; após trocar o idioma, a palavra do comando pode não ser reconhecida. Só a frase antiga segue o idioma atual.
- Uma fila cujo texto customizado seja exatamente a frase antiga também é traduzida (aceito pela O-2 C).

### Para UX e `@dev`

- UX: texto do anúncio (en, es, pt-BR; `@usuário` e título da fila); filas existentes continuam mostrando `{user}, sua vez!` no formulário de configurações enquanto o chat recebe o padrão traduzido, decidir como explicar; fatos do AC 6: `{user}` é `@login`, `{position}` é a posição antes da chamada ou `?`, `{uid}` é ` · UID n` ou vazio, `{account}` é o rótulo da conta atual.
- `@dev`: testes primeiro para os dois modos de criação, o fallback da frase antiga nos três idiomas, a transição (painel e chat, repetição, falha), o cancelamento de anúncio velho e filas com avisos desligados; integração PostgreSQL para o enqueue transacional; confirmar que a imagem da API contém `apps/shared/panel`.

## Plano de UX (`@ux-design-expert`, 2026-12-24)

Escopo: texto do chat e orientação nos dois formulários de fila. Sem mudança de banco, tokens, validação, limite, payload ou overlay. Base em leitura estática; sem validação visual, em navegador ou com leitor de tela.

### U-1. Anúncio de início (AC 3)

Nova chave `chat.notice.service_started`, no mesmo formato de `chat.notice.service_ended`:

| Idioma | Texto | Exemplo |
|---|---|---|
| en | `@{user}, your service in {queue} has started.` | `@maria_tv, your service in Spiral Abyss has started.` |
| es | `@{user}, tu atención en la cola {queue} comenzó.` | `@maria_tv, tu atención en la cola Abismo comenzó.` |
| pt-BR | `@{user}, seu atendimento na fila {queue} começou.` | `@maria_tv, seu atendimento na fila Abismo começou.` |

- Uma frase, sem pedido de ação, sem emoji e sem marca de gênero. Não repete "sua vez", que é da chamada.
- `{user}` é o login (o `@` está no catálogo); `{queue}` é o título, que o composer já encurta quando necessário.
- Para quem opera: `atender` deixa de responder no sucesso (O-3 A); o anúncio é o retorno e pode levar alguns segundos. O painel não ganha aviso novo.
- A ajuda de "Avisos no chat" (`panel.notice_settings.service_help`) ganha uma frase, porque o anúncio não obedece essa chave (A-2):
  - en: `The service-start announcement is always sent. The message about the next person is coming soon.`
  - es: `El aviso de inicio de la atención siempre se envía. El aviso sobre el siguiente llegará pronto.`
  - pt-BR: `O aviso de início do atendimento é sempre enviado. O aviso sobre o próximo chega em breve.`

### U-2. Filas com a frase antiga (O-2 C)

O campo continua mostrando o que está gravado; o formulário não troca o valor, não marca "não salvo" e não grava nada sozinho. Quando o valor do campo for exatamente `{user}, sua vez!` ou vazio (mesma comparação do worker), aparece logo abaixo, nos dois formulários, uma nota com o que sai no chat. Ela some assim que o texto muda.

Chave `panel.queue_settings.call_message_legacy_note` (formulário de configurações):

- en: `This is the old default text (or the field is empty). With this value saved, chat receives the message below instead, in the current language, with the presence command. To send something else, edit the field and save.`
- es: `Este es el texto predeterminado anterior (o el campo está vacío). Con este valor guardado, en el chat sale el mensaje de abajo, en el idioma actual, con el comando de presencia. Para enviar otro texto, edita el campo y guarda.`
- pt-BR: `Este é o texto padrão antigo (ou o campo está vazio). Com este valor salvo, no chat sai a mensagem abaixo, no idioma atual, com o comando de presença. Para enviar outro texto, edite o campo e salve.`

No formulário de nova fila não há o que salvar antes de criar. Chave `panel.queue_settings.call_message_legacy_note_new`:

- en: `This is the old default text (or the field is empty). If you create the queue like this, chat receives the message below instead, in the current language, with the presence command. To send something else, edit the field.`
- es: `Este es el texto predeterminado anterior (o el campo está vacío). Si creas la cola así, en el chat sale el mensaje de abajo, en el idioma actual, con el comando de presencia. Para enviar otro texto, edita el campo.`
- pt-BR: `Este é o texto padrão antigo (ou o campo está vazio). Se criar a fila assim, no chat sai a mensagem abaixo, no idioma atual, com o comando de presença. Para enviar outro texto, edite o campo.`

Vazio ou frase antiga digitados na criação são gravados como digitados e traduzidos no envio.

Abaixo da nota, nos dois formulários e nos dois casos (vazio e frase antiga), a mensagem resultante: `getDefaultQueueCallMessage(t, slug)` com `{user}` trocado por `@` + `panel.form.call_preview_user`, sob rótulo próprio `panel.queue_settings.call_message_effective_label` (en `What chat receives`; es `Lo que sale en el chat`; pt-BR `O que sai no chat`). Exemplo: `@Alex, agora é sua vez! Use “!abismo presente” para confirmar sua presença.` A "Prévia (apenas exemplo)" do formulário de nova fila não muda (AC 6): ela mostra o texto do campo (ou o padrão, se vazio); quando houver nota, o bloco "O que sai no chat" é o que vale.

### U-3. Orientação dos placeholders (AC 6)

Sempre visível, abaixo do textarea na ordem definida em U-4, nos dois formulários (um único componente). Estrutura:

- a linha atual `panel.queue_settings.call_placeholders`;
- uma lista `<dl>`: o token em `<dt><code>`, a explicação em `<dd>`;
- uma linha com o comando de presença.

| Token | en | es | pt-BR |
|---|---|---|---|
| `{user}` | `@ plus the login of the person called.` | `@ y el usuario de la persona llamada.` | `@ e o login de quem foi chamado.` |
| `{queue}` | `The queue title.` | `El título de la cola.` | `O título da fila.` |
| `{position}` | `Place in the waiting line before the call (1 = first). Shows ? when unknown.` | `Lugar en la espera antes de la llamada (1 = primero). Sale ? si no se conoce.` | `Lugar na espera antes da chamada (1 = primeiro). Sai ? quando não é conhecido.` |
| `{uid}` | `Adds “ · UID 123456789” (write it with no space before). Blank if the queue does not request UID, “Show UID in call message” is off, or the person has none.` | `Agrega “ · UID 123456789” (escríbelo sin espacio antes). Vacío si la cola no solicita UID, si «Mostrar UID en la llamada» está desactivado o si la persona no tiene.` | `Acrescenta “ · UID 123456789” (escreva sem espaço antes). Vazio se a fila não solicita UID, se “Mostrar UID na chamada” está desligado ou se a pessoa não tem.` |
| `{account}` | `The current account label (not your Twitch account).` | `La etiqueta de la cuenta actual (no es la cuenta de Twitch).` | `O rótulo da conta atual (não é a conta da Twitch).` |

Comando (chave `panel.queue_settings.call_message_presence_command`; `{command}` é o comando com o slug; sem slug, fica `!<fila> presente`):

- en: `Presence command for this queue: {command}`
- es: `Comando de presencia de esta cola: {command}`
- pt-BR: `Comando de presença desta fila: {command}`

Chaves das explicações: `panel.queue_settings.call_token.{user|queue|position|uid|account}`. O nome do token no `<dt>` e o UID de exemplo são dados literais, não placeholders de catálogo.

### U-4. Acessibilidade e layout

- `<dl>`, nota e prévia ficam **fora** do `<label>` (usar `htmlFor`/`id`), para o nome acessível do campo ser só o rótulo. Hoje a dica está dentro do label.
- `aria-describedby` do textarea, nesta ordem: erro (se houver), nota e mensagem (se houver), lista, comando; no formulário de nova fila, depois a nota de UID existente. A linha "Campos aceitos" fica visível, mas fora da descrição, porque repetiria a lista.
- IDs únicos por fila no formulário de configurações (há um formulário por fila).
- A nota não usa `role="alert"` nem `aria-live`: é orientação, não erro, e não deve interromper a digitação.
- Sem HTML cru, sem tooltip, sem cor como único sinal; estilo `form-hint` existente; a lista quebra linha em 320 px e com zoom de 200%, sem rolagem horizontal.

Ordem no DOM, igual nos dois formulários: rótulo, textarea, nota e mensagem, "Campos aceitos", lista, comando e, só no de nova fila, erro, prévia e nota de UID (o erro diz "listados acima").

Implementação:

- A lista fica em `<div role="group" aria-labelledby="…">`, com o nome vindo da linha "Campos aceitos".
- Extrair em `queue-call-message.mjs` um helper `getQueuePresenceCommand(t, slug)`, usado também por `getDefaultQueueCallMessage`, sem duplicar a expressão.
- Registrar o placeholder `{command}` da nova chave em `apps/shared/panel/panel-catalog.mjs` e `apps/shared/localization/discover-catalog-module.mjs`.
- CSS de `dl`, `dt` e `dd` nos dois formulários: sem margem lateral no `dd`, `overflow-wrap: anywhere`.
- Corrigir em `panel/es.tsv` a nota `panel.form.call_preview_uid_note`: `«Mostrar UID al llamar»` passa a `«Mostrar UID en la llamada»`, o rótulo real (AC 5).

### U-5. Verificação (`@dev`)

Testes de componente nos dois formulários: cinco tokens, condição do UID, comando com e sem slug, associação por `aria-describedby`, nome acessível igual ao rótulo, nota presente para frase antiga e vazio e ausente para qualquer outro texto (inclusive com espaço extra), formulário sem alteração pendente ao abrir. Atualizar os catálogos en, es, pt-BR e os contratos de placeholders. No navegador: três idiomas, 320 px, teclado.

**Revisão:** subagente `aiox-ux` independente, 9,3/10 (mínimo 9,0), só do texto deste plano. Limite aceito: no formulário de nova fila com a frase antiga, a "Prévia" não muda (AC 6); conferir no teste visual.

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
- [x] Parecer do `@architect` / `@data-engineer`
- [x] Plano de UX
- [x] Padrão localizado em todos os caminhos de criação e no fallback (AC 1, 2)
- [x] Anúncio durável de início do atendimento, pelo painel/API e pelo chat (AC 3, 4)
- [x] Orientação dos placeholders nos dois formulários de fila (AC 6)
- [x] Testes, catálogos, validadores e documentação em en, es, pt-BR (AC 5)

## Lista de arquivos

- `docs/stories/OPS-14/story.md`
- `docs/pt-BR/stories/OPS-14/story.md`
- `apps/api/src/domain/default-call-message.mjs` (RAI-158)
- `tests/unit/rai158-call-message-catalog-wiring.test.js` (RAI-158)
- `tests/unit/rai163-server-catalog-wiring.test.js` (RAI-163)
- `apps/api/src/commands/chat-handler.mjs`
- `apps/api/src/domain/chat-notice-composer.mjs`
- `apps/api/src/domain/default-call-message.mjs`
- `apps/api/src/http/queue-routes.mjs`
- `apps/api/src/outbox/chat-notice-worker.mjs`
- `apps/api/src/outbox/chat-worker.mjs`
- `apps/api/src/persistence/chat-notice-outbox.mjs`
- `apps/api/src/persistence/queue-repository.mjs`
- `apps/api/src/runtime.mjs`
- `apps/api/src/server.mjs`
- `apps/frontend/features/queues/call-message-guidance.jsx`
- `apps/frontend/features/queues/new-queue-form.jsx`
- `apps/frontend/features/queues/queue-creation.mjs`
- `apps/frontend/features/queues/queue-settings-form.jsx`
- `apps/frontend/styles/panel.css`
- `apps/shared/localization/catalogs/{chat,panel}/{en,es,pt-BR}.tsv`
- `apps/shared/localization/discover-catalog-module.mjs`
- `apps/shared/panel/panel-catalog.mjs`
- `apps/shared/panel/queue-call-message.mjs`
- `tests/integration/localization-catalog-route.test.js`
- `tests/integration/ops31-p2-chat-notices-postgres.test.js`
- `tests/unit/chat-command-handler.test.js`
- `tests/unit/next-call-message-guidance.test.jsx`
- `tests/unit/next-queue-creation.test.js`
- `tests/unit/ops14-call-message-and-service-start.test.js`
- `tests/unit/queue-routes.test.js`
- `CHANGELOG_INTERNAL.md`, `docs/pt-BR/CHANGELOG_INTERNAL.md`
- `docs/process/pending-changelog-entries.md`, `docs/pt-BR/process/pending-changelog-entries.md`


## QA Results

**2026-12-24, Quinn (@qa): CONCERNS, RAI-158, 8,5/10.** Os dois critérios estão cobertos: propagação do catálogo/logger no runtime e códigos seguros de motivo do fallback. O teste de server.mjs verifica texto-fonte em vez de executar a ligação; um logEvent que lança erro pode interromper o fallback; e a File List omite queue-routes.mjs, chat-worker.mjs e runtime.mjs, que foram alterados. Essas lacunas permanecem para chegar a 10/10. O CI não foi repetido; consultar o resultado de CI no PR. [Gate](../../qa/gates/RAI-158-runtime-catalog-wiring.pt-BR.yml).

**2026-12-24, Quinn (@qa): PASS, RAI-163, 9,0/10.** Os dois critérios passam: o teste do servidor executa o módulo com bordas simuladas e exercita os callbacks de catálogo das rotas/runtime; um logger que lança erro não impede o fallback nos casos de falha cobertos. O CI não foi repetido; consultar o resultado de CI no PR. A ressalva baixa restante para 10/10 é que a ligação no servidor verifica se `logEvent` é uma função, sem afirmar que a própria instância do logger estruturado foi propagada. [Gate](../../qa/gates/RAI-163-catalog-wiring-and-logger-safety.pt-BR.yml).

**2026-12-24, Quinn (`@qa`): CONCERNS.** Revisada a worktree sem commit sobre `c1e30f2`. [Gate](../../qa/gates/OPS-14-call-message-service-start.yml). Vale somente com o CI verde.

- AC 1 a 4 e 6 atendidos; conforme o parecer do `@architect` e o plano de UX (leitura estática). AC 5 parcial.
- Anúncio duplicado ou perdido, idioma e frase antiga: nenhum defeito além dos limites aceitos.
- **Médio:** os dois guias de usuário ainda dizem que filas antigas mantêm todos os avisos desligados e não descrevem o anúncio, o `atender` sem resposta no sucesso nem a mensagem de chamada padrão. Corrigir neste PR.
- **Baixo:** status ainda `Ready`, sem o registro de `InProgress`/`InReview`; sem teste para a ligação de `getPanelCatalogs`; `catch` silencioso em `composeDefaultCallMessage`.
- Executado aqui: os dois arquivos de teste novos, 30 passaram. Não executado: suíte completa, PostgreSQL, navegador, Twitch real.

**Decisão do gate de QA (2026-12-24): CONCERNS confirmado** na worktree sem commit atual. Os guias de usuário em inglês e pt-BR ainda descrevem o comportamento antigo dos avisos; essa é uma lacuna documental média. A story continua `Ready`, então a transição canônica de ciclo de vida não pode ser aplicada até estar em `InReview`; o CI continua sendo condição para merge. A saudação de ativação não pôde ser gerada porque falta a dependência `execa` na worktree; isso não afetou a revisão estática.

## Histórico

| Data | Mudança | Autor |
|---|---|---|
| 2026-12-24 | Story recriada a partir do card RAI-112 e da issue #65 (D-02 A); estado atual da `main` registrado. Sem implementação. | `@sm` |
| 2026-12-24 | Validada GO (9/10); acrescentados AC 6 (da OPS-16), escopo, riscos e definição de pronto. Status: Draft → Ready. | `@po` |
| 2026-12-24 | Parecer de arquitetura e dados aprovado; registradas as decisões do proprietário O-1 B, O-2 C, O-3 A, O-4 A. Sem implementação. | `@architect` |
| 2026-12-24 | Plano de UX escrito; revisor independente `aiox-ux` deu 8,7 e, após correções, 9,3/10 (revisão estática do texto). Sem implementação. | `@ux-design-expert` |
| 2026-12-24 | Implementado test-first (AC 1 a 6), com integração em PostgreSQL descartável e verificação visual no navegador do Orca. Sem verificação real na Twitch. | `@dev` |
| 2026-12-24 | RAI-158: teste da ligação do catálogo no runtime e diagnóstico seguro do fallback (fecha os dois achados baixos do QA sobre ligação e `catch` silencioso). | `@dev` |
| 2026-12-24 | RAI-163: a ligação em `server.mjs` é testada pelo comportamento e uma falha do logger não impede mais a frase padrão. | `@dev` |
