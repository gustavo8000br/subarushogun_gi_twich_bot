# Plano de UX: seletor de idioma do painel (RAI-64, RAI-65, RAI-66)

Data: 2026-12-23. Branch: `fix/rai-64-language-picker`. Situação: plano aprovado para implementação, **nota 9,3/10** (mínimo 9,0).

A nota vale só para este escopo e vem de **leitura estática** do código mais cálculo de contraste. Não houve validação em navegador, visual ou com tecnologia assistiva.

Escopo: o `select` de idioma e seus avisos em `apps/frontend/components/ui/language-picker.jsx` e `apps/frontend/styles/panel.css`. Nada além disso.

## RAI-64: cor de erro

`--danger` é usado em `panel.css:111` e não é definido em lugar nenhum, então o aviso de erro sai sem cor de erro.

- Adicionar ao `:root` de `panel.css`: `--danger: #ff9a9a;`
- `#ff9a9a` já é a cor de texto de erro do painel (`.form-error`, `.queue-action-feedback.is-error`); nenhum tom novo é criado.
- Manter a linha 111 como está. Não migrar outras cores de erro fixas.

Contraste (WCAG 1.4.3, mínimo 4,5:1). A barra superior é `rgb(12 13 18 / 92%)` com desfoque, então o fundo real depende do que rola por trás.

| Conteúdo atrás da barra | Fundo composto | `#ff9a9a` |
|---|---|---|
| `--surface` #0c0d12 | rgb(12, 13, 18) | 9,56:1 |
| `--surface-raised` #12141b | cerca de rgb(12,5, 13,6, 18,7) | 9,52:1 |
| branco puro (pior caso) | cerca de rgb(31,4, 32,4, 37) | 7,97:1 |

A cor não é o único sinal: o texto informa a falha e o nó tem `role="alert"`.

## RAI-65: tamanho do texto

A leitura estática mostra que os 10 px de `panel.css:108-109` já são sobrescritos por `panel.css:460-461` (mesma especificidade, depois no arquivo, fora de qualquer media query). O tamanho computado esperado do rótulo, do `select` e dos avisos é, portanto, **12 px**.

- Trocar `font-size: 10px` por `font-size: 12px` nas regras das linhas 108 e 109.
- Retirar `.language-picker` da lista de seletores da linha 460 (manter `.breadcrumb, .local-indicator`) e apagar a linha 461.
- 12 px é o tamanho pequeno mais frequente do painel (12 px: 40 declarações; 13 px: 46; 11 px: 11). Não ficar abaixo de 12 px.
- Mudança visual esperada: nenhuma. Se um navegador mostrar 10 px hoje, a correção ainda resulta em 12 px.

`.local-indicator` também tem uma declaração morta de 10 px; está fora do escopo.

## RAI-66: foco do teclado durante o salvamento

Hoje `disabled={... || saving}` desabilita o `select` focado, e o navegador joga o foco para o `body`.

Comportamento:

1. `disabled` fica apenas para `status !== 'ready' || locales.length === 0`.
2. Enquanto `saving`, o `select` recebe `aria-disabled="true"` e continua focável. Fora do salvamento, o atributo é omitido.
3. O `onChange` retorna cedo quando `saving` é verdadeiro, **antes** do `setChoice`, para o valor exibido não mudar.
4. Sem chamadas a `focus()` e sem temporizadores. O foco simplesmente não sai do lugar.
5. `saving` é global (ações de fila também o ativam); a mesma regra vale para elas.
6. Para manter o aspecto esmaecido do estado desabilitado atual: `.language-picker select[aria-disabled="true"] { opacity: .7; cursor: default; }`. O valor .7 imita o padrão do Chromium para selects desabilitados (não verificado em navegador aqui).

O anel de foco permanece no `select` durante o salvamento se já estava visível. É o resultado desejado, não um estilo novo.

Rejeitado: restaurar o foco depois de salvar, porque o foco continua perdido durante o salvamento e pode ser roubado de onde a pessoa o levou.

Limite: com `aria-disabled` a lista ainda pode ser aberta durante o salvamento; a escolha é ignorada. A mensagem de "salvando" explica o estado.

## Critérios de aceitação (testáveis)

- [x] AC1: o `:root` de `panel.css` declara `--danger: #ff9a9a`.
- [x] AC2: um teste calcula o contraste de `--danger` contra a cor da barra superior composta sobre branco e obtém >= 4,5.
- [x] AC3: nenhuma regra de `.language-picker` declara fonte abaixo de 12 px; `.language-picker` e seu `select` resolvem para 12 px.
- [x] AC4: com o `select` focado, após uma troca e com o PATCH pendente, `document.activeElement` é o `select`, `disabled` é falso e `aria-disabled` é `"true"`.
- [x] AC5: uma segunda troca com o PATCH pendente não envia nova requisição e o valor não muda.
- [x] AC6: após sucesso e após falha, o foco continua no `select` e `aria-disabled` não existe.
- [x] AC7: com `status !== 'ready'` ou sem idiomas, o `select` continua `disabled`.
- [x] AC8 (navegador, pendente): chegar ao seletor com Tab, escolher um idioma pelo teclado e confirmar que o foco fica; conferir a cor de erro e o esmaecimento.

Implementação (2026-12-23): AC1 a AC7 cobertos por testes unitários. AC8 conferido em Google Chrome headless com fixtures de API (`next dev`, sem banco): 12px, foco e anel mantidos durante e depois do salvamento (sucesso e falha), um único PATCH, opacidade .7, cor de erro rgb(255, 154, 154). Não conferido: navegador com janela, mouse, revisão visual e tecnologia assistiva.

Nota: `tests/unit/next-locale-picker.test.jsx` (por volta da linha 95) afirma `disabled === true` durante o salvamento e precisa ser atualizado para o AC4. O jsdom não perde o foco exatamente como os navegadores, então o AC8 continua necessário.

## Ajuste após o teste visual (2026-12-23)

- `select`: `max-width` passa de 140 px para **170 px**. "Português (Brasil)" em 12 px precisa de 151 px (medido); o restante é folga para outras fontes do sistema.
- Até 620 px: `.language-picker .locale-notice { line-height: 1.1; }`. Com o `select` mais largo, o aviso mais longo ocupa 4 linhas em inglês: 53 px dentro da barra de 54 px.
- Conferido no navegador interno do Orca (`next dev`, API falsa), em 1280x800 e 390x844, en, es e pt-BR, com o aviso de conflito: nome do idioma inteiro, 12px, cor de erro rgb(255, 154, 154), foco mantido no `select`. O anel de foco visível não foi conferido ali (`:focus-visible` não casou); nenhum estilo de foco mudou.

## Fora do escopo

Cor do rótulo `#9395a5` (6,5:1, passa), outros textos de 9 e 10 px, outras cores de erro.
