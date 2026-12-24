# OPS-17 — UX plan: command words on the Commands page and chat help

[Português (pt-BR)](../../pt-BR/stories/OPS-17/ux-plan.md) · [Story](story.md)

**Author:** `@ux-design-expert` (Uma) — **Date:** 2026-12-24. **Evidence class:** static review of code and catalogs. No browser, screenshot, test or assistive technology was run.

**Independent review** (`aiox-ux` subagent, static): 7.8, then **9.2/10** after fixes; the last four low findings were applied afterwards.

## 1. Goal

The streamer finds, in one place, which words a viewer can type in each language, and can tell a viewer. Nothing is configurable and no language is detected.

## 2. Commands page

### 2.1 Placement

A new `<section aria-labelledby>` between "How permissions work" and the permissions form, with a visible `h2` and, below it, a native `<details>`, **closed by default**, so the permissions form barely moves. It reads the shared word module (no API call), so it also renders while the command catalog is loading or unavailable.

- `h2` (outside `<summary>`, so heading navigation keeps it): "Command words by language". `<summary>`: "Show the word table".
- Inside `<details>`, in order: intro, two examples, note on capitals and accents, note on replies, note on who can use each command, community note (only when it applies), table.

### 2.2 Table

One `<table>` with a `<caption>` (may be visually hidden), columns **Action · Português (Brasil) · English · Español**, always in this order (same as the docs).

- Four `<tbody>` groups, each opened by a `<th scope="rowgroup" colspan="4">`: "First word", "After !fila / !queue / !cola", "After the queue name", "To confirm clearing". The group title names all three roots literally.
- Rows follow the order of the closed list in the story (21 rows). The action label is `<th scope="row">`.
- Each word is in `<code>`; language headers and word cells carry `lang="pt-BR"`, `en` or `es`.
- The panel language column has the visible text "(panel language)" in its header plus a background tint (`--surface-hover`). Never colour alone.
- The words shown are the ones in the shared module, unaccented. The command cards keep their current accented syntax.

### 2.3 Narrow screens and accessibility

- The table keeps table semantics. Its wrapper is `role="region"`, `aria-labelledby` the `<caption>`, `tabindex="0"`, `overflow-x:auto`; the table has `min-width: 34rem`, so the region does scroll on narrow screens. It uses the existing `:focus-visible` outline. The page itself never scrolls sideways (checked at 320, 620 and 850 px).
- `<summary>` target at least 44 px high; native keyboard behaviour; no scripted open state, no live region, no animation.
- Text contrast uses existing tokens (`--text`, `--muted`, `--surface`); text on the tint must keep 4.5:1. **Measured on 2026-12-24 (RAI-159): 15.28:1** (`#f2f1f8` on `#191b25`), passes.
- The `<caption>` is hidden with a visually-hidden utility with the same declarations as `.widget-link-visually-hidden`.
- Changing the panel language updates labels and the marked column without reloading.

### 2.4 Community catalog as panel language (D2)

The view receives the panel locale as a new `locale` prop (today it gets only `t` and `request`). With a community language, the queue placeholder is `<fila>`. No new API: the page does not list community words and marks no column. It shows: "Your panel language comes from a community catalog. Its words also work while it is the panel language; chat help shows each person the ones their role allows. A word that collides with another command is ignored."

## 3. Chat help

- **No new text and no extra words in chat.** `!<queue> commands` and `!queue commands` (or any accepted variant) reply in the language of the **panel**, within 500 characters, as today: a viewer or moderator gets only the commands their role allows; the streamer gets only the pointer to the Commands page, with no words. No link or suffix pointing to the table is added.
- **Community words:** when a community word is ignored by collision, the help must show the word that does work (the pt-BR project word), never the ignored one. `help.mjs` and `parser.mjs` must use the same resolution.

Examples (panel in pt-BR; the replies are today's texts):

| Viewer types | Result |
| --- | --- |
| `!raid position` | "@ana, você está na posição 3." |
| `!queue queues` | the list of queues, in pt-BR |
| `!raid commands` | "Comandos de raid: !raid lista, …", words in pt-BR, only what @ana may use |
| `!raid commands` typed by the streamer | the current pointer to the Commands page, no word list |

`raid` is a queue name. Roles and cooldown are the same whatever the word's language.

## 4. Texts

New keys in the three panel catalogs, prefix `panel.commands.words.`:

| Key | pt-BR | en | es |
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

Language names in headers are fixed in their own language and are not translated. `{mixed}` = `!queue filas`; `{queue}` = `!<fila> leave`, with the queue placeholder of the panel language (`<fila>`, `<queue>`, `<cola>`).

Row labels, `panel.commands.words.action.<id>`:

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

## 5. Wrong words shown today (fix with this story)

| Catalog key | Shows | Must show |
| --- | --- | --- |
| `panel.command.syntax.global_conta_reset` (`es`) | `!cola cuenta reiniciar` | `!cola cuenta restablecer` (RAI-153) |
| `panel.command.syntax.queue_atender` (`en`) | `!<queue> attend [user]` | `!<queue> serve [user]` |

`attend` is not accepted by the parser today, so a moderator who copies it gets no reply. Same treatment as RAI-153: fix the displayed text, add no alias.

## 6. Public documentation

`docs/USER_GUIDE-en_US.md` and `docs/MANUAL_DE_USUARIO-pt_BR.md` get the same three-column table. Also remove "The product command text is currently Portuguese", and replace every standalone form the parser rejects: `!filas`, `!conta`, `!conta <name>` and `!conta reset` become `!queue queues`, `!queue account`, `!queue account <name>` and `!queue account reset` (pt-BR guide: `!fila filas`, `!fila conta`, `!fila conta <nome>`, `!fila conta reset`).

`[AUTO-DECISION]` The project has no Spanish guide; no new guide is created. Criterion 5 is met by the Spanish column in both guides and by the Spanish panel. `@po` confirms.

## 7. Acceptance checks for `@dev`

1. The table equals the shared module (every row, three languages); for each card and each project language, the displayed syntax with placeholders filled in parses to that card’s own command and `rootAction` (`global_conta_reset` -> `account_reset`, `queue_atender` -> `atender`). Parsing without error is not enough: `!cola cuenta reiniciar` parses as `account_set`.
2. The section renders with the catalog API failing; closed by default; opens by keyboard.
3. The marked column follows the panel language; a community language marks none and shows the note.
4. No sideways page scroll at 320 px; the table region is focusable and scrolls.
5. Chat help stays within 500 characters and unchanged for the three project languages; an ignored community word never appears in it.
6. Visual check in the browser before merge (standing rule for visible changes).

## 8. Owner decisions

None new. D1 and D2 of the story cover reply language and community words.
