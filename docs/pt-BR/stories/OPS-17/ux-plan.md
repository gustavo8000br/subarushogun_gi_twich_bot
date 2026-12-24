# OPS-17 — Plano de UX: palavras de comando na página Comandos e ajuda no chat

[English](../../../stories/OPS-17/ux-plan.md) · [Story](story.md)

**Autoria:** `@ux-design-expert` (Uma) — **Data:** 2026-12-24. **Classe de evidência:** revisão estática de código e catálogos. Nenhum navegador, captura de tela, teste ou tecnologia assistiva foi usado.

**Revisão independente** (subagente `aiox-ux`, estática): 7,8 e depois **9,2/10** com as correções; os quatro últimos achados baixos foram aplicados em seguida.

## 1. Objetivo

A pessoa streamer encontra, num só lugar, quais palavras o viewer pode digitar em cada idioma e consegue repassá-las. Nada é configurável e nenhum idioma é detectado.

## 2. Página Comandos

### 2.1 Posição

`<section aria-labelledby>` nova entre "Como as permissões funcionam" e o formulário de permissões, com um `h2` visível e, abaixo, um `<details>` nativo **fechado por padrão**, para o formulário quase não se deslocar. Lê o módulo compartilhado de palavras (sem chamada à API), então aparece também com o catálogo de comandos carregando ou indisponível.

- `h2` (fora do `<summary>`, para continuar na navegação por cabeçalhos): "Palavras dos comandos por idioma". `<summary>`: "Mostrar a tabela de palavras".
- Dentro do `<details>`, nesta ordem: introdução, dois exemplos, nota sobre maiúsculas e acentos, nota sobre respostas, nota sobre quem pode usar cada comando, nota da comunidade (só quando se aplica), tabela.

### 2.2 Tabela

Uma `<table>` com `<caption>` (pode ficar visualmente oculta), colunas **Ação · Português (Brasil) · English · Español**, sempre nesta ordem (a mesma da documentação).

- Quatro grupos `<tbody>`, cada um aberto por um `<th scope="rowgroup" colspan="4">`: "Primeira palavra", "Depois de !fila / !queue / !cola", "Depois do nome da fila", "Para confirmar a limpeza". O título do grupo cita as três raízes literalmente.
- As linhas seguem a ordem da lista fechada da story (21 linhas). O rótulo da ação é `<th scope="row">`.
- Cada palavra fica em `<code>`; cabeçalhos de idioma e células de palavra levam `lang="pt-BR"`, `en` ou `es`.
- A coluna do idioma do painel tem o texto visível "(idioma do painel)" no cabeçalho e um fundo destacado (`--surface-hover`). Nunca só cor.
- As palavras exibidas são as do módulo compartilhado, sem acentos. Os cartões de comando mantêm a sintaxe acentuada atual.

### 2.3 Telas estreitas e acessibilidade

- A tabela mantém a semântica de tabela. O contêiner é `role="region"`, `aria-labelledby` para o `<caption>`, `tabindex="0"`, `overflow-x:auto`; a tabela tem `min-width: 34rem`, para a região de fato rolar em telas estreitas. Usa o contorno `:focus-visible` existente. A página nunca rola para o lado (conferir em 320, 620 e 850 px).
- `<summary>` com pelo menos 44 px de altura; teclado nativo; sem estado de abertura por script, sem região viva, sem animação.
- O contraste usa os tokens existentes (`--text`, `--muted`, `--surface`); o texto sobre o destaque precisa manter 4,5:1. **Medido em 2026-12-24 (RAI-159): 15,28:1** (`#f2f1f8` sobre `#191b25`), aprovado.
- O `<caption>` é ocultado com um utilitário de texto visualmente oculto, com as mesmas declarações de `.widget-link-visually-hidden`.
- Trocar o idioma do painel atualiza rótulos e coluna marcada sem recarregar.

### 2.4 Catálogo da comunidade como idioma do painel (D2)

A view passa a receber o idioma do painel numa prop `locale` (hoje recebe só `t` e `request`). Com idioma da comunidade, o marcador de fila é `<fila>`. Sem API nova: a página não lista as palavras da comunidade nem marca coluna. Mostra: "O idioma do painel vem de um catálogo da comunidade. As palavras dele também valem enquanto ele for o idioma do painel; a ajuda no chat mostra a cada pessoa as que o cargo permite. Uma palavra que colide com outro comando é ignorada."

## 3. Ajuda no chat

- **Nenhum texto novo e nenhuma palavra a mais no chat.** `!<fila> comandos` e `!fila comandos` (ou qualquer variante aceita) respondem no idioma do **painel**, em até 500 caracteres, como hoje: viewer e moderação recebem só os comandos que o cargo permite; a pessoa streamer recebe apenas a indicação da página Comandos, sem palavras. Não se acrescenta link nem sufixo apontando para a tabela.
- **Palavras da comunidade:** quando uma palavra da comunidade é ignorada por colisão, a ajuda mostra a palavra que funciona (a do projeto em pt-BR), nunca a ignorada. `help.mjs` e `parser.mjs` usam a mesma resolução.

Exemplos (painel em pt-BR; as respostas são os textos de hoje):

| Viewer digita | Resultado |
| --- | --- |
| `!raid position` | "@ana, você está na posição 3." |
| `!queue queues` | a lista de filas, em pt-BR |
| `!raid commands` | "Comandos de raid: !raid lista, …", palavras em pt-BR, só o que @ana pode usar |
| `!raid commands` digitado pela pessoa streamer | a indicação atual da página Comandos, sem lista de palavras |

`raid` é o nome de uma fila. Cargos e cooldown são os mesmos, seja qual for o idioma da palavra.

## 4. Textos

Chaves novas nos três catálogos do painel, prefixo `panel.commands.words.`:

| Chave | pt-BR | en | es |
| --- | --- | --- | --- |
| `title` | Palavras dos comandos por idioma | Command words by language | Palabras de los comandos por idioma |
| `intro` | O chat aceita as palavras dos três idiomas, inclusive misturadas, seja qual for o idioma do painel. O nome da fila não muda. | Chat accepts the words of all three languages, even mixed, whatever the panel language is. Queue names do not change. | El chat acepta las palabras de los tres idiomas, incluso mezcladas, sea cual sea el idioma del panel. El nombre de la cola no cambia. |
| `examples` | Exemplos: {mixed} e {queue}. | Examples: {mixed} and {queue}. | Ejemplos: {mixed} y {queue}. |
| `spelling` | Maiúsculas não fazem diferença. Depois da primeira palavra, acentos também não. | Capitals do not matter. After the first word, accents do not either. | Las mayúsculas no importan. Después de la primera palabra, los acentos tampoco. |
| `replies` | O bot sempre responde no idioma do painel, e a ajuda no chat mostra só as palavras desse idioma. | The bot always replies in the panel language, and chat help shows only that language’s words. | El bot siempre responde en el idioma del panel, y la ayuda del chat muestra solo las palabras de ese idioma. |
| `community` | O idioma do painel vem de um catálogo da comunidade. As palavras dele também valem enquanto ele for o idioma do painel; a ajuda no chat mostra a cada pessoa as que o cargo permite. Uma palavra que colide com outro comando é ignorada. | Your panel language comes from a community catalog. Its words also work while it is the panel language; chat help shows each person the ones their role allows. A word that collides with another command is ignored. | El idioma del panel viene de un catálogo de la comunidad. Sus palabras también valen mientras sea el idioma del panel; la ayuda del chat muestra a cada persona las que su cargo permite. Una palabra que choca con otro comando se ignora. |
| `toggle` | Mostrar a tabela de palavras | Show the word table | Mostrar la tabla de palabras |
| `access_note` | A tabela inclui comandos restritos a moderadores e streamer; os cartões de comando desta página, quando carregados, mostram quem pode usar cada um. | The table includes commands limited to moderators and the streamer; the command cards on this page, once loaded, show who can use each one. | La tabla incluye comandos limitados a moderadores y al streamer; las tarjetas de comandos de esta página, cuando se cargan, muestran quién puede usar cada uno. |
| `column_action` | Ação | Action | Acción |
| `panel_language` | (idioma do painel) | (panel language) | (idioma del panel) |
| `group_root` | Primeira palavra | First word | Primera palabra |
| `group_global` | Depois de !fila / !queue / !cola | After !fila / !queue / !cola | Después de !fila / !queue / !cola |
| `group_queue` | Depois do nome da fila | After the queue name | Después del nombre de la cola |
| `group_confirm` | Para confirmar a limpeza | To confirm clearing | Para confirmar la limpieza |

Os nomes de idioma nos cabeçalhos ficam no próprio idioma e não são traduzidos. `{mixed}` = `!queue filas`; `{queue}` = `!<fila> leave`, com o marcador de fila do idioma do painel (`<fila>`, `<queue>`, `<cola>`).

Rótulos das linhas, `panel.commands.words.action.<id>`:

| id | pt-BR | en | es |
| --- | --- | --- | --- |
| `root` | Comando geral | General command | Comando general |
| `global_commands` | Ver comandos | See commands | Ver comandos |
| `global_ping` | Testar o bot | Check the bot | Probar el bot |
| `global_queues` | Ver filas | See queues | Ver colas |
| `global_account` | Conta atual | Current account | Cuenta actual |
| `global_account_reset` | Restaurar a conta padrão | Restore default account | Restaurar la cuenta predeterminada |
| `queue_list` | Ver a fila | See the queue | Ver la cola |
| `queue_commands` | Ver comandos da fila | See queue commands | Ver comandos de la cola |
| `queue_position` | Ver minha posição | See my position | Ver mi posición |
| `queue_leave` | Sair | Leave | Salir |
| `queue_present` | Confirmar presença | Confirm presence | Confirmar presencia |
| `queue_add` | Adicionar pessoa | Add a person | Añadir persona |
| `queue_remove` | Remover pessoa | Remove a person | Quitar persona |
| `queue_next` | Chamar próximos | Call next | Llamar siguientes |
| `queue_serve` | Atender | Start service | Atender |
| `queue_complete` | Concluir | Complete | Completar |
| `queue_move` | Mover | Move | Mover |
| `queue_open` | Abrir | Open | Abrir |
| `queue_close` | Fechar | Close | Cerrar |
| `queue_clear` | Limpar | Clear | Limpiar |
| `queue_confirm` | Confirmar | Confirm | Confirmar |

## 5. Palavras erradas exibidas hoje (corrigir nesta story)

| Chave do catálogo | Mostra | Deve mostrar |
| --- | --- | --- |
| `panel.command.syntax.global_conta_reset` (`es`) | `!cola cuenta reiniciar` | `!cola cuenta restablecer` (RAI-153) |
| `panel.command.syntax.queue_atender` (`en`) | `!<queue> attend [user]` | `!<queue> serve [user]` |

O parser não aceita `attend` hoje: quem modera e copia o texto fica sem resposta. Mesmo tratamento do RAI-153: corrigir o texto exibido, sem criar apelido.

## 6. Documentação pública

`docs/USER_GUIDE-en_US.md` e `docs/MANUAL_DE_USUARIO-pt_BR.md` recebem a mesma tabela de três colunas. Também remover a frase de que o texto dos comandos é hoje em português e trocar todas as formas avulsas que o parser rejeita: `!filas`, `!conta`, `!conta <nome>` e `!conta reset` viram `!fila filas`, `!fila conta`, `!fila conta <nome>` e `!fila conta reset` (manual en: `!queue queues`, `!queue account`, `!queue account <name>`, `!queue account reset`).

`[AUTO-DECISION]` O projeto não tem manual em espanhol; nenhum manual novo é criado. O critério 5 é atendido pela coluna em espanhol nos dois manuais e pelo painel em espanhol. O `@po` confirma.

## 7. Verificações de aceite para o `@dev`

1. A tabela é igual ao módulo compartilhado (todas as linhas, três idiomas); em cada cartão e idioma do projeto, a sintaxe exibida, com os marcadores preenchidos, resolve para o comando e o `rootAction` daquele cartão (`global_conta_reset` -> `account_reset`, `queue_atender` -> `atender`). Não dar erro não basta: `!cola cuenta reiniciar` passa como `account_set`.
2. A seção aparece com a API do catálogo falhando; fechada por padrão; abre pelo teclado.
3. A coluna marcada segue o idioma do painel; idioma da comunidade não marca nenhuma e mostra a nota.
4. Sem rolagem lateral da página em 320 px; a região da tabela recebe foco e rola.
5. A ajuda no chat segue com até 500 caracteres e inalterada nos três idiomas do projeto; palavra da comunidade ignorada nunca aparece nela.
6. Teste visual no navegador antes do merge (regra vigente para mudança visível).

## 8. Decisões do proprietário

Nenhuma nova. D1 e D2 da story cobrem o idioma da resposta e as palavras da comunidade.
