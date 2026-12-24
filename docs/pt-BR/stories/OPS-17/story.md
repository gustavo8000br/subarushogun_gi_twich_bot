# OPS-17 — Comandos de chat multilíngues para viewers

[English](../../../stories/OPS-17/story.md)

**Status:** Done — mesclada na `main` em 2026-12-24 (PR #214); gate do `@qa` CONCERNS ([registro](../../../qa/gates/OPS-17-multilingual-viewer-chat-commands.yml)); Twitch real não verificada.

> **Conferido em 2026-12-24:** o card RAI-113 está em Done.

**Tipo:** Comportamento de comandos no chat da Twitch; mudanças de persistência/schema exigem coordenação com `$aiox-data-engineer`.
**Relacionado:** [Issue #73 no GitHub](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/issues/73).

## História

Como streamer cujo idioma do painel difere dos idiomas dos viewers,
quero que os viewers possam entender e usar comandos de fila no idioma deles,
para que o idioma do painel não impeça a participação no chat da Twitch.

## Contexto

O painel atualmente localiza a sugestão de comando de presença pelo idioma selecionado pelo streamer (por exemplo, `!<fila> presente`). Os viewers da Twitch podem usar outro idioma. O sistema atual de chaves/apelidos de fila e o handler de chat são as autoridades; esta story não presume detecção automática de idioma nem uma estratégia de implementação.

## Política decidida (proprietário, 2026-10-30, D-01, opção B)

As palavras de comando por idioma suportado são **palavras fixas, uma lista fechada mantida pelo projeto, sem configuração da pessoa streamer**. O idioma do viewer nunca é inferido automaticamente. Como uma palavra de comando é casada entre idiomas suportados (por exemplo qualquer idioma suportado versus o idioma do painel) NÃO faz parte da decisão do dono e fica para o planejamento da story. Fonte: [decisões de projeto registradas](../../../decisoes_humanas/concluidas/decisoes-de-projeto-registradas.md) (issue #73). Efeito: o card ST-11 sai de "Aguardando decisão" e vai a "Rascunho".

Isto fixa só a política. **Não** aprova palavra, apelido, schema, contrato de API nem migration específicos: a lista fechada em si, as regras de colisão e a política de compatibilidade retroativa continuam sendo itens de refinamento abaixo, a escrever por `@sm`/`@po` com `@architect` e `@ux-design-expert` e validar antes da implementação. Como não há configuração da pessoa streamer, espera-se que o critério 7 (persistência) não seja necessário para as palavras; o `@data-engineer` confirma.

## Comportamento atual (conferido no código em 2026-12-24, `origin/main` `dac846a`)

- Só as palavras do idioma do painel são aceitas; a raiz de outro idioma (`!queue` com painel em pt-BR) é sintaxe inválida e o bot não responde (`apps/api/src/commands/parser.mjs`, `chat-handler.mjs`).
- Comparação sem diferenciar maiúsculas; ações e subcomandos também ignoram acentos (`posição` = `posicao`). `!<fila>` sem subcomando equivale a listar.
- `!filas` e `!conta` avulsos já são rejeitados e continuam assim.
- As palavras existem em dois lugares: constantes em `parser.mjs` e chaves `chat.command.*` dos catálogos `apps/shared/localization/catalogs/chat/`.
- **Defeito (`es`):** o painel mostra `!cola cuenta reiniciar` (`panel.command.syntax.global_conta_reset`), mas o parser só restaura com `restablecer`; `reiniciar` grava a conta com o nome "reiniciar".
- **Defeito (catálogo da comunidade):** um idioma extra em `.local/community-catalogs/` troca a raiz e as ações globais, mas não os subcomandos de fila: o handler entrega `labels['lista']` e o parser lê `labels['queue.lista']`, então valem os de pt-BR enquanto a ajuda mostra os traduzidos. Nos três idiomas do projeto não há efeito visível.

## Lista fechada (aprovada pelo `@po`, 2026-12-24)

Contém **apenas palavras que já existem hoje**; nenhum sinônimo novo.

| Ação | pt-BR | en | es |
| --- | --- | --- | --- |
| raiz | `fila` | `queue` | `cola` |
| global: comandos | `comandos` | `commands` | `comandos` |
| global: ping | `ping` | `ping` | `ping` |
| global: filas | `filas` | `queues` | `colas` |
| global: conta | `conta` | `account` | `cuenta` |
| global: restaurar conta | `reset` | `reset` | `restablecer` |
| fila: listar | `lista` | `list` | `lista` |
| fila: comandos | `comandos` | `commands` | `comandos` |
| fila: posição | `posicao` | `position` | `posicion` |
| fila: sair | `sair` | `leave` | `salir` |
| fila: presença | `presente` | `present` | `presente` |
| fila: adicionar | `add` | `add` | `agregar` |
| fila: remover | `remover` | `remove` | `quitar` |
| fila: chamar próximos | `proximo` | `next` | `siguiente` |
| fila: atender | `atender` | `serve` | `atender` |
| fila: concluir | `concluir` | `complete` | `completar` |
| fila: mover | `mover` | `move` | `mover` |
| fila: abrir | `abrir` | `open` | `abrir` |
| fila: fechar | `fechar` | `close` | `cerrar` |
| fila: limpar | `limpar` | `clear` | `limpiar` |
| confirmação da limpeza | `confirmar` | `confirm` | `confirmar` |

Regra de casamento (aprovada pelo `@po`; decorre do objetivo do card e do critério 4; a D-01 a deixou para o planejamento): qualquer palavra da tabela vale em qualquer idioma do painel, resolvida por posição (raiz, ação, confirmação), inclusive misturando idiomas (`!queue filas`, `!<fila> leave`).

### Colisões

- **Entre idiomas:** nenhuma palavra da tabela leva a duas ações diferentes no mesmo nível (conferido nos catálogos).
- **Com chaves de fila:** a chave é o primeiro termo, então só as raízes podem colidir; `fila`, `queue` e `cola` já são reservadas (`apps/api/src/domain/queue-keys.mjs`, erro `RESERVED_QUEUE_KEY`). Subcomandos vêm no segundo termo e não colidem com chaves; não se propõe reservar mais chaves nem mudar filas existentes.
- **Com nome de conta:** com a união, `!<raiz> <conta> reset` e `... restablecer` restauram em qualquer idioma; deixa de ser possível gravar a outra palavra como nome de conta (hoje é possível).

### Compatibilidade

Todo comando aceito hoje continua com o mesmo efeito, salvo o nome de conta acima. A mudança é aditiva: entradas hoje ignoradas passam a executar, sujeitas às mesmas permissões e cooldown. Chaves e apelidos de fila não mudam.

## Refinamento e critérios de aceite

1. ~~Decidir explicitamente como variantes de idioma dos comandos serão configuradas e resolvidas~~ **Decidido (2026-10-30, política B):** palavras fixas por idioma suportado em uma lista fechada mantida pelo projeto, sem configuração da pessoa streamer e sem inferência automática do idioma do viewer. Lista proposta em "Lista fechada"; onde ela vive (catálogo ou código) fica com o `@architect`.
2. Preservar a sintaxe e os apelidos atuais de comandos de fila por meio de uma política de compatibilidade documentada.
3. Detectar e rejeitar/relatar colisões entre chaves de filas, apelidos e variantes localizadas, sem execução ambígua.
4. Manter o idioma do painel independente das variantes aceitas no chat.
5. Mensagens de chamada, ajuda, confirmações, erros e exemplos enviados ao chat continuam com as palavras do idioma do painel (a ajuda de moderador já ocupa 417 dos 500 caracteres, então as variantes não cabem). A tabela completa de palavras aceitas aparece na página "Comandos" do painel e na documentação pública, em inglês, espanhol e pt-BR.
6. Adicionar testes nomeados para normalização, resolução de comandos independente do idioma, autorização, colisões, feedback e compatibilidade retroativa.
7. Se forem necessárias mudanças de persistência/schema, obter de `$aiox-data-engineer` o desenho de dados e plano de migration/rollback com PostgreSQL descartável antes da implementação. Testes unitários ou mocks não comprovam comportamento do banco.
8. `$aiox-architect` e `$aiox-ux-design-expert` revisam o escopo refinado e as evidências de aceite antes da conclusão; os resultados permanecem separados. Sem gate do `@qa`: a validação é o CI (proprietário, 2026-12-23).

## Escopo

- **Dentro:** aceitar a lista fechada nos três idiomas; subcomandos do catálogo da comunidade; tabela de variantes na página Comandos; textos, docs e testes correspondentes.
- **Fora:** sinônimos novos, configuração pela pessoa streamer, detecção de idioma, schema/API. O texto `reiniciar` em `es` (RAI-153) entra (ver o parecer do `@architect`).

## Dependências, tamanho, valor e riscos

- **Dependências (card):** ST-06 (OPS-14, Ready em `origin/docs/ops-14-story-ready`, fora deste checkout) e ST-01 (OPS-15, cutover do painel já mesclado). A ST-06 ainda bloqueia o início da implementação (mesmos catálogos e handler de chat), não esta validação.
- **Executor:** `@dev`. **Quality gate:** `@architect` (desenho) e CI do GitHub Actions; `npm run review:static`.
- **Tamanho:** G (card). **Valor:** viewers usam comandos no próprio idioma sem a pessoa streamer trocar o painel.
- **Riscos:** mensagens antes ignoradas passam a executar; mais mensagens `!<chave> <palavra>` destinadas a outros bots podem receber "fila não encontrada" (um `!<palavra>` sozinho já recebe hoje); a ajuda é cortada em 500 caracteres (`help.mjs`), tratado no critério 5.

## Validação do `@po` (2026-12-24)

**Veredito: GO — 9/10** (8/10 como recebida: o critério 5 não tinha regra testável e faltava um risco). Leitura estática mais renderização local dos textos de ajuda; nenhum teste rodado.

- **Lista fechada e casamento:** aprovados; só palavras existentes, qualquer idioma, por posição.
- **Nome de conta:** aceito. Exemplo: com painel em pt-BR, `!fila conta restablecer` hoje grava "restablecer" e passará a restaurar a conta.
- **Ajuda de 500 caracteres:** critério 5 reescrito.
- **Defeitos:** o `reiniciar` em `es` vai em card próprio (o `@devops` cria; pequeno, ativo hoje, independe das dependências). O dos subcomandos da comunidade fica aqui (mesmo código de resolução de palavras).

**Antes de implementar:** (a) OPS-14 mesclada; ~~(b) respostas do proprietário abaixo~~ (respondidas em 2026-12-24); (c) `@architect` decide onde a lista vive, `@data-engineer` confirma que não há persistência; (d) plano de UX da página Comandos, mínimo 9,0.

**Decisões do proprietário (2026-12-24, pop-up):** registradas nas [decisões de projeto](../../../decisoes_humanas/concluidas/decisoes-de-projeto-registradas.md).

1. **D1 — idioma da resposta:** o bot responde no idioma do painel, qualquer que seja o idioma em que o comando foi digitado. Exemplo: painel em pt-BR, `!<fila> position` recebe "@ana, você está na posição 3.".
2. **D2 — palavras de catálogo da comunidade:** a palavra de um catálogo da comunidade vale só quando esse catálogo for o idioma do painel; as palavras do projeto também continuam valendo. Exemplo: `!<fila> liste` vale só com esse catálogo como idioma do painel.

**Pronto quando:** critérios 2 a 6 atendidos com testes nomeados e CI verde.

## Parecer do `@architect`: arquitetura e dados (2026-12-24)

**Veredito: aprovado.** Leitura estática da `origin/main` `0e27e32` e da worktree da OPS-14 (alterações sem commit, só leitura); nenhum teste rodado.

**Dados:** sem schema, migration, contrato de API nem valor novo persistido. O critério 7 não se aplica e o `@data-engineer` não precisa ser chamado. As políticas de comando são indexadas pela definição do comando, e a deduplicação e o cooldown não dependem da palavra digitada. Nome de conta já gravado não é reescrito.

**Onde a lista vive:** um módulo puro, `apps/shared/panel/chat-command-words.mjs` (palavras por idioma e por nível: raiz, ação global, restaurar conta, ação de fila, confirmação). `parser.mjs`, `help.mjs` e a página Comandos leem dele; as constantes duplicadas em `parser.mjs` e `help.mjs` saem. É código, não catálogo: o casamento não precisa de I/O, continua funcionando se o catálogo não puder ser lido e não pode ser alterado por catálogo da comunidade. As chaves `chat.command.*` continuam sendo as palavras exibidas por idioma; um teste de contrato exige que sejam iguais à tabela em `pt-BR`, `en` e `es`.

**Resolução:**
1. A união do projeto vale em qualquer idioma do painel, por posição. Nenhum idioma é detectado, e as respostas continuam no idioma do painel (D1).
2. Palavras da comunidade entram só quando o idioma do painel não é um dos três do projeto (D2). Palavra do projeto sempre vence. Palavra da comunidade já usada no mesmo nível por outra ação é ignorada; uma função pura devolve as ignoradas e o handler as reporta uma vez por processo, por código de diagnóstico, sem texto do chat.
3. A raiz da comunidade mantém a precedência que tem hoje sobre uma chave de fila com o mesmo texto.
4. A confirmação da limpeza aceita qualquer palavra de confirmação da união (checagem de aridade no `parser.mjs`).
5. Defeito dos subcomandos da comunidade: o handler passa as chaves como o parser as lê (`queue.<ação>`), com teste.

**Chaves de fila:** `fila`, `queue` e `cola` já são reservadas; subcomandos são o segundo termo. `queue-keys.mjs` não muda.

**OPS-14 (implementar sobre ela, depois do merge):**
- `chat-handler.mjs`: `atender` não envia mais resposta direta (quem avisa é o aviso durável `service_started`); o teste multilíngue de `serve`/`atender` confere a transição e a ausência de resposta direta.
- A mensagem de chamada padrão mostra `!<fila> presente` ou `present` no idioma gravado; com a união ela continua válida se o idioma do painel mudar.
- Os catálogos do painel também mudam, então os números de linha se deslocam. `parser.mjs`, `help.mjs` e `catalog.mjs` não são tocados por ela.

**RAI-153 (`es` `reiniciar`): incluído, substitui a nota de "card próprio" da validação do `@po`.** Corrige-se só o texto exibido: `panel.command.syntax.global_conta_reset` em `es.tsv` passa a `!cola cuenta restablecer`, coberto pelo teste de contrato. `reiniciar` não é aceito como apelido (seria sinônimo novo). O `@devops` fecha o card com o PR da OPS-17.

**Testes nomeados:** tabela igual aos catálogos e à sintaxe do painel; cada palavra em cada idioma do painel; idiomas misturados; `reset`/`restablecer`; palavras da comunidade (ativa, inativa, colisão); permissões e cooldown iguais para palavra de outro idioma; resposta no idioma do painel.

**Ainda falta antes de implementar:** OPS-14 mesclada e o plano de UX da página Comandos (mínimo 9,0).

## Limites de escopo

- Detecção automática de idioma não está implícita.
- Esta story de backlog não aprova palavra nova de comando, apelido, schema, contrato de API ou migration.
- Não alterar o comportamento de seleção do idioma do painel.

## Lista de arquivos

- `docs/stories/OPS-17/ux-plan.md`, `docs/pt-BR/stories/OPS-17/ux-plan.md` (plano de UX).
- `docs/stories/OPS-17/story.md`, `docs/pt-BR/stories/OPS-17/story.md` (refinamento).
- Implementação:
  - `apps/shared/panel/chat-command-words.mjs`
  - `apps/api/src/commands/parser.mjs`
  - `apps/api/src/commands/help.mjs`
  - `apps/api/src/commands/chat-handler.mjs`
  - `apps/frontend/features/commands/command-permissions-page-content.jsx`
  - `apps/frontend/styles/panel.css`
  - `apps/shared/localization/catalogs/panel/{en,es,pt-BR}.tsv`
  - `apps/shared/localization/discover-catalog-module.mjs`
  - `apps/shared/panel/panel-catalog.mjs`
  - `tests/unit/ops17-multilingual-commands.test.js`
  - `tests/unit/next-command-words-section.test.jsx`
  - `tests/unit/command-parser.test.js`
  - `tests/unit/chat-command-handler.test.js`
  - `docs/USER_GUIDE-en_US.md`
  - `docs/MANUAL_DE_USUARIO-pt_BR.md`
  - `CHANGELOG_INTERNAL.md`
  - `docs/pt-BR/CHANGELOG_INTERNAL.md`

## Evidência da implementação (`@dev`, 2026-12-24)

- Critérios 2 a 6 cobertos por testes nomeados (`ops17-multilingual-commands`, `next-command-words-section`); corrigidos o RAI-153 (`es`) e a sintaxe `en` `attend` → `serve`.
- `tests/unit` (3225 aprovados, 12 pulados), os cinco arquivos de integração de localização (29 aprovados), lint, typecheck, `validate:localization`, `validate:port-denylist`, `review:static` (0 achados).
- Teste visual no navegador interno do Orca, Next em modo dev com API falsa e dados fictícios: desktop 1280x900, 390x844 e 320x844 em pt-BR, es e en, mais um idioma da comunidade em 390x844: PASSOU.
- Não validado: Twitch real, API/PostgreSQL reais, OBS/CEF, tecnologia assistiva, contraste medido por ferramenta, os scripts Playwright browser-only (CI).
- Testes do contrato antigo foram atualizados: a raiz global de outro idioma e `!<fila> clear confirmar` agora são aceitos.

## Contraste da coluna destacada (RAI-159, `@dev`, 2026-12-24)

- **15,28:1, atende 4,5:1.** Cabeçalho da coluna, texto "(idioma do painel)", as 21 células e seus `<code>`: `#f2f1f8` sobre `#191b25`, 13px. Mesmo resultado em 1280x900 e 390x844.
- Método: razão calculada (WCAG 2.x) a partir das cores computadas no navegador interno do Orca; Next dev com API falsa e dados fictícios. O painel tem um único tema (`color-scheme: dark`).
- Medido com o painel em pt-BR; as colunas `es` e `en` usam a mesma regra CSS e não foram medidas à parte. Não validado: tecnologia assistiva, OBS/CEF.
- Sem mudança de código ou teste. Documentação conferida: esta story e o plano de UX (en, pt-BR) atualizados; README, guia, manual e changelogs sem nada a atualizar (nada visível mudou).

## Histórico de alterações

| Data | Alteração | Autor |
| --- | --- | --- |
| 2026-10-19 | Criada story separada para variantes de comandos de chat da Twitch independentes do idioma; não inclui implementação nem decisão de persistência. | `$aiox-master` |
| 2026-11-04 | Registrada a decisão D-01 = B do proprietário (2026-10-30): palavras fixas por idioma suportado, lista fechada mantida pelo projeto, sem configuração da pessoa streamer. Status Backlog -> Rascunho. Critério de aceite 1 marcado como decidido; nenhuma palavra, apelido, schema nem API é aprovado. | `@sm` |
| 2026-12-24 | Validação: GO 9/10, Rascunho -> Ready; critério 5 reescrito; defeito de `es` movido para card próprio. | `@po` |
| 2026-12-24 | Refinamento: comportamento atual conferido no código, lista fechada proposta, colisões, compatibilidade, escopo e pendências. Segue Rascunho. | `@sm` |
| 2026-12-24 | Registradas as decisões do proprietário D1 (respostas no idioma do painel) e D2 (palavra de catálogo da comunidade só quando for o idioma do painel); o status segue Ready. | `@po` |
| 2026-12-24 | Parecer de arquitetura e dados: aprovado; lista de palavras em módulo compartilhado; sem schema; OPS-14 considerada; RAI-153 incluído. | `@architect` |
| 2026-12-24 | Plano de UX da página Comandos ([ux-plan.md](ux-plan.md)): revisão independente 9,2/10 (só estática). | `@ux-design-expert` |
| 2026-12-24 | Implementação iniciada (Ready -> InProgress) e concluída (InProgress -> InReview). | `@dev` |

## Resultados de QA

### Data da revisão: 2026-12-24

### Revisado por: Quinn (Arquiteto de Testes)

- **Veredito: CONCERNS.** A implementação sem commit revisada corresponde à lista fechada aprovada e ao desenho de módulo compartilhado do arquiteto. Testes nomeados cobrem paridade com catálogos, variantes nos idiomas do projeto, palavras misturadas, ativação/colisões de catálogo comunitário, paridade da definição de permissões, respostas no idioma do painel, tamanho da ajuda e renderização da tabela. Os testes existentes foram atualizados para a ampliação intencional do parser (`!queue` nos outros idiomas do painel e confirmação de limpeza entre idiomas); isso segue a política aprovada.
- O tratamento de colisões preserva a ação do projeto, as raízes de fila continuam reservadas e as palavras aceitas para restaurar a conta têm o impacto documentado sobre nomes de conta. A evidência da implementação informa que não houve mudança de schema/API/persistência; permissões e cooldown continuam vinculados à política do comando.
- O plano de UX registra revisão estática 9,2/10 e verificações em viewports no navegador, mas a meta de contraste 4,5:1 não foi medida. Registrar esta lacuna de verificação de baixa severidade; nenhum CI foi executado novamente nesta revisão.

### Status do gate

Gate: CONCERNS → docs/qa/gates/OPS-17-multilingual-viewer-chat-commands.yml
