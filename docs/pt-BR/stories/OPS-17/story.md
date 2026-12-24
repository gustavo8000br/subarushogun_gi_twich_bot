# OPS-17 — Comandos de chat multilíngues para viewers

[English](../../../stories/OPS-17/story.md)

**Status:** Ready — validada pelo `@po` em 2026-12-24; a implementação espera os itens de "Validação do `@po`".

> **Conferido em 2026-12-23:** o card RAI-113 está em Backlog.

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
- **Fora:** sinônimos novos, configuração pela pessoa streamer, detecção de idioma, schema/API, o defeito `reiniciar` em `es` (card próprio).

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

## Limites de escopo

- Detecção automática de idioma não está implícita.
- Esta story de backlog não aprova palavra nova de comando, apelido, schema, contrato de API ou migration.
- Não alterar o comportamento de seleção do idioma do painel.

## Lista de arquivos

- `docs/stories/OPS-17/story.md`, `docs/pt-BR/stories/OPS-17/story.md` (refinamento).
- Implementação: a preencher.

## Histórico de alterações

| Data | Alteração | Autor |
| --- | --- | --- |
| 2026-10-19 | Criada story separada para variantes de comandos de chat da Twitch independentes do idioma; não inclui implementação nem decisão de persistência. | `$aiox-master` |
| 2026-11-04 | Registrada a decisão D-01 = B do proprietário (2026-10-30): palavras fixas por idioma suportado, lista fechada mantida pelo projeto, sem configuração da pessoa streamer. Status Backlog -> Rascunho. Critério de aceite 1 marcado como decidido; nenhuma palavra, apelido, schema nem API é aprovado. | `@sm` |
| 2026-12-24 | Validação: GO 9/10, Rascunho -> Ready; critério 5 reescrito; defeito de `es` movido para card próprio. | `@po` |
| 2026-12-24 | Refinamento: comportamento atual conferido no código, lista fechada proposta, colisões, compatibilidade, escopo e pendências. Segue Rascunho. | `@sm` |
| 2026-12-24 | Registradas as decisões do proprietário D1 (respostas no idioma do painel) e D2 (palavra de catálogo da comunidade só quando for o idioma do painel); o status segue Ready. | `@po` |
