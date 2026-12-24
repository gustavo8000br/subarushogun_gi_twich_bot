# OPS-27 — Guarda automática contra vazamento de dados sensíveis (commits, arquivos, corpos de PR e de issue)

[English](../../../stories/OPS-27/story.md)

**Status:** Ready (Pronta; GO do `@po` 9,0/10 em 2026-11-05 com a issue #104, ver [po-validation.md](po-validation.md); redigida pelo `@sm` em 2026-11-04). Ready significa validada para planejamento; os gates de fatia abaixo continuam valendo. **Issue:** [#104](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/issues/104) (criada pelo `@devops` antes de 2026-11-05 a partir de [improvement-issue-bodies-2026-11-04.md](../../process/improvement-issue-bodies-2026-11-04.md); sem comentários em issues).

> **Conferido em 2026-12-23:** o card RAI-45 está Todo; a entrega das fatias não foi conferida nesta passada. Conferido em 2026-12-24: só o núcleo puro da FT-45 está na `main` (PR #195, commit `1af7f08`, `tests/unit/leak-check.test.js`); nenhum hook ou job de CI o executa.

**Origem:** ideia nº 5 do [levantamento de melhorias](../../process/improvement-ideas-2026-11-04.md) (pedido do proprietário, 2026-11-04). Evidência: a URL de uma sessão do Claude chegou a 45 commits deste repositório público; a proteção existente era só um texto no `AGENTS.md` (regra "nunca expor a URL da sessão"). Uma regra em texto não impede um agente cuja ferramenta acrescenta uma linha de atribuição por padrão. Decisão do Orion (2026-11-04): esta ideia começa primeiro, logo depois do pacote da OPS-22.
**Relacionadas:** OPS-28 (regras do OpenGrep para código; segredo em código é terreno comum, ver "Dependências"); OPS-24 (linguagem do script e Biome); OPS-30 e OPS-29 (também acrescentam jobs de CI; as edições de workflow são em série); [improvement-actions-2026-11-04.md](../../process/improvement-actions-2026-11-04.md) (régua de 9,5, ideia nº 5, ações AÇ-21..AÇ-26).
**Itens registrados:** inventário ST-20 (esta story), FT-45 e FT-46 (fatias); ver [backlog-inventory](../../process/backlog-inventory.md).
**Coordenação necessária:** `$aiox-po` (validação), `$aiox-architect` (lista de padrões, mecanismo do hook, gatilho do CI e como os corpos são passados como dado), `$aiox-devops` (issue; revisa o workflow antes do commit), `$aiox-qa` independente (plano de testes com vazamentos plantados e mutações à mão, atestado do 9,5), `$aiox-analyst` só se surgir uma LACUNA de formato de token (consulte antes [research-index.md](../../research-index.md)). `$aiox-ux-design-expert` e `$aiox-data-engineer`: não se aplicam (sem texto visível à pessoa usuária, sem banco).

**Nota de escrita:** nesta story os padrões aparecem de forma desarmada (`claude\.ai/` como expressão regular, e o nome `Claude-Session` sem os dois-pontos), para que a futura verificação não acuse a própria story.

## Problema

- A única barreira contra a exposição de uma URL de sessão, de um token ou de uma chave em um repositório público é uma frase no `AGENTS.md`. Não há verificação automática nos quatro lugares por onde um vazamento viaja: mensagens de commit (incluindo trailers), arquivos versionados, corpos de pull request e corpos de issue.
- Recuperar um vazamento que já chegou a um remoto público exige reescrever o histórico e fazer force push, o que é caro e reservado ao proprietário. Prevenir é barato.
- Uma verificação ingênua também acusaria os lugares que legitimamente *citam* o padrão: o texto da regra no `AGENTS.md`, handoffs e gates do QA que o citam e documentos do framework sobre roteamento de LLM. A verificação precisa de uma lista de exceções documentada e testada, para não ensinar as pessoas a contorná-la.

## História

Como proprietário de um repositório público mantido com agentes de IA,
quero um hook local e uma verificação de CI que rejeitem o host de sessão, o trailer de sessão e textos com formato de credencial antes que cheguem a um commit, a um arquivo, ao corpo de um PR ou ao corpo de uma issue,
para que a proteção deixe de depender de um agente lembrar de uma frase.

## Escopo

**Dentro (duas fatias, nesta ordem):**

- **FT-45 — núcleo da verificação e hook local.** Um script de verificação (caminho fixado pelo `@architect`) construído em torno de uma função pura que recebe texto e devolve achados (id da regra, local, nunca o valor encontrado). Regras: (a) o host de sessão `claude\.ai/`; (b) o nome de trailer `Claude-Session` seguido de dois-pontos; (c) famílias de credenciais com formatos públicos (cabeçalhos de bloco de chave privada, prefixos de token de provedores, strings de conexão com senha embutida, atribuições no estilo `client_secret`) listadas pelo `@architect` a partir da documentação pública dos provedores, nenhuma inventada pelo `@dev`. Hook local: `commit-msg` (mensagem), `pre-commit` (arquivos em stage) e um `pre-push` opcional (intervalo), ativados por um único comando documentado (um diretório de hooks versionado mais `git config core.hooksPath`). Uma entrada `npm run` executa a mesma verificação à mão, inclusive sobre um arquivo de corpo. Lista de exceções por caminho, com um motivo por entrada.
- **FT-46 — verificação no CI e dos corpos.** Um job de CI em pull requests que roda o mesmo script sobre as mensagens de commit do intervalo, os arquivos versionados e o corpo do PR; o corpo é passado como dado (variável de ambiente ou arquivo), nunca interpolado em um comando de shell. O mesmo script roda sobre o rascunho do corpo de uma issue **antes** de o `@devops` criar ou editar a issue (passo documentado). Opcionalmente o job também roda no evento `issues`; ele só reprova a execução, **nunca comenta** na issue (regra do projeto). Uma varredura-base da árvore atual e do intervalo de commits informa apenas hashes e caminhos.

**Fora do escopo:**

- Reescrever o histórico, force push, rotacionar uma credencial real (reservado ao proprietário; se a varredura-base achar uma credencial real, a story para e avisa o orquestrador).
- Serviços de terceiros de varredura de segredos e configurações do repositório (push protection, checks obrigatórios, regras de branch): opções complementares do proprietário, não exigidas aqui.
- Regras do OpenGrep para padrões de código (OPS-28). Mudar o texto do `AGENTS.md` (proprietário; os agentes só podem propor redação).
- Bump de versão, commit, push, PR, release.

## Critérios de aceite

As classes de evidência ficam separadas: unitária (função pura), hook local (Git real em um repositório temporário dentro do projeto), CI. Todo comportamento começa com um teste que falha. A saída da verificação nomeia a regra e o local e nunca imprime o valor encontrado.

1. **Dado** uma mensagem de commit que contém o nome de trailer `Claude-Session` seguido de dois-pontos, **quando** o hook `commit-msg` roda, **então** o commit é rejeitado, a saída nomeia a regra e a linha, e a saída não repete o valor.
2. **Dado** um arquivo em stage que contém `claude\.ai/` fora da lista de exceções, **quando** o `pre-commit` roda, **então** o commit é rejeitado; **dado** o mesmo texto em um caminho da lista de exceções, **então** ele passa.
3. **Dado** um caso positivo e um caso negativo parecido para cada família de credencial listada pelo `@architect`, **quando** a função pura roda, **então** todo positivo é achado e nenhum negativo é.
4. **Dado** um pull request cujo intervalo, arquivos ou corpo carregam um vazamento plantado, **quando** o job de CI roda, **então** ele falha; **dado** um pull request limpo, **então** ele passa. O job lê o corpo como dado, nunca como texto de shell. (Os casos locais provam a lógica; a execução no CI precisa de um PR ou de um disparo manual do workflow, delegado ao orquestrador.)
5. **Dado** o rascunho de um corpo de issue com um vazamento plantado, **quando** a verificação documentada antes do envio roda, **então** ela sai com código diferente de zero; **dada** a execução no evento `issues` (se adotada), **então** a execução falha e nenhum comentário é postado.
6. **Dado** a árvore atual e o intervalo do pull request da branch (`origin/main..HEAD`; o histórico antigo já enviado e as branches locais de backup ficam fora deste intervalo e seguem o processo reservado ao proprietário, nunca corrigidos por esta story), **quando** a varredura-base roda, **então** ela informa zero achados não aceitos; todo achado aceito é listado na evidência da story com seu motivo, e a saída lista apenas hashes e caminhos.
7. **Dado** os testes da própria verificação, **quando** cada padrão é enfraquecido à mão (uma mutação por regra, registrada pelo `@qa`), **então** pelo menos um teste falha para cada mutação; os arquivos de teste montam as strings proibidas em tempo de execução para que a verificação não acuse os próprios testes.
8. **Dado** `git commit --no-verify`, **quando** o commit chega a um pull request, **então** o job de CI ainda o reprova: o CI é a camada que não pode ser pulada, e isso está escrito na documentação.
9. **Dada** a documentação, **então** ela explica em inglês e em pt-BR como ativar o hook, como acrescentar um padrão e como acrescentar uma exceção com seu motivo; os testes de contrato de documentação passam; o `AGENTS.md` não é editado por agentes.
10. **Dados** os quality gates, **quando** rodam, **então** `npm run lint`, `npm run typecheck`, `npm test`, `npm run validate:localization`, `npm run validate:version`, `npm run validate:port-denylist` e `npm run review:static` ficam verdes.
11. **Dada** qualquer verificação que falhe (hook local, execução manual ou CI), **quando** ela rejeita uma entrada, **então** a falha é clara e fecha por padrão: código de saída diferente de zero e distinto do código de erro interno (valores fixados pelo `@architect`); uma linha por achado com o id da regra e o local (commit, arquivo e linha, ou o nome do corpo) e a indicação da seção da documentação sobre a lista de exceções, nunca o valor encontrado; um erro interno (arquivo ilegível, entrada acima do limite de tamanho, entrada da lista de exceções sem motivo) também falha e diz isso, nunca passa em silêncio.

## Dependências

- **Começa depois** do commit do pacote da OPS-22: atendido em 2026-11-05 (comitado e enviado, HEAD `1767c24`, CI do PR #101 11/11 verde; Orion, 2026-11-04). Nenhuma outra story a bloqueia.
- **Edição de workflow** (FT-46): nenhum arquivo de workflow muda sem o desenho do `@architect` e a revisão do `@devops`; em série com a OPS-29 e a OPS-30, que editam os mesmos workflows (um conjunto de escrita por vez).
- **OPS-28:** as duas stories tratam de segredos. O `@architect` fixa quem é dono de quê: esta verificação cobre commits, corpos e todos os arquivos versionados; o OpenGrep cobre construções do código-fonte. Sem lista de padrões duplicada.
- **OPS-24:** o script começa como `.mjs`; se `apps/` for convertido depois, o script segue a regra de pasta que o `@architect` fixar.
- **Falsos positivos conhecidos (semente da lista de exceções, a confirmar pela varredura-base):** o texto da regra no `AGENTS.md`; handoffs e gates do QA que citam o padrão; o levantamento de melhorias que enuncia o padrão; documentos do framework em `.aiox-core/` sobre roteamento de LLM. A semente é dado na lista de exceções, com um motivo cada, não uma exceção escondida no código.

## Dependências do proprietário

Nada bloqueia a validação nem o início: nenhuma decisão do proprietário é necessária antes de o `@po` validar, e a nota 9,5 não depende do proprietário. Itens reservados ao proprietário que esta story toca (os agentes só propõem):

- O texto da regra no `AGENTS.md` ou no `CLAUDE.md` (CA 9): os agentes propõem o texto; o proprietário edita.
- Configurações do repositório que complementam a verificação (proteção de push, check obrigatório no novo job de CI, regras de branch): opcionais; a story funciona sem elas.
- Uma credencial real achada pela varredura-base (CA 6): a story para e informa o orquestrador; rotação, reescrita de histórico e force push são reservados ao proprietário.
- Merge do pull request, tag e release.
- A execução opcional no evento `issues`: técnica, decidida pelo `@architect` com o `@devops`; só vira item do proprietário se exigir permissão ou segredo novo.

## Riscos

1. **Falsos positivos bloqueiam commits legítimos.** Mitigação: varredura-base (CA 6), lista de exceções testada (CA 2), motivos registrados.
2. **Contorno com `--no-verify` ou hook não instalado.** Mitigação: a camada de CI (CA 8).
3. **A mensagem de erro vaza o valor que bloqueia.** Mitigação: o CA 1 afirma que a saída nunca repete o achado.
4. **Injeção em workflow pelo corpo de um PR ou de uma issue.** Mitigação: corpo como dado (CA 4), revisado pelo `@architect` e pelo `@devops`.
5. **Custo da regex em arquivos grandes.** Mitigação: padrões limitados e um limite de tamanho decidido pelo `@architect`, testado com um arquivo grande.
6. **Conflito de edição em workflows compartilhados.** Mitigação: a serialização acima.
7. **Falsos negativos: um vazamento que os padrões não reconhecem** (formatos novos de token, variantes de URL como maiúsculas, `http://`, sem barra final ou codificação percentual, outros hosts que a regra do `AGENTS.md` também cita). Mitigação: a lista de padrões é versionada, com uma fonte pública por família; o `@architect` fixa as decisões sobre maiúsculas, variantes de URL e strings codificadas; cada decisão tem um caso positivo (CA 3, mais um caso de variante se o `@architect` pedir); a documentação afirma que a verificação é uma barreira e não uma prova de ausência, e explica como acrescentar um padrão (CA 9). Teste que cobre o risco: os casos do CA 3 (um positivo por família e por variante de URL decidida) e a mutação à mão por regra do CA 7.

## Complexidade (estimativa do `@sm`, a confirmar pelo `@architect`)

Escopo 2, integração 2, infraestrutura 3, conhecimento 2, risco 3 = **12 → STANDARD**. Dificuldade **M** (o levantamento estimou P; duas fatias e um job de CI tornam M). Prioridade **P1** `[AUTO-DECISION] prioridade → P1 (motivo: Orion, 2026-11-04, começa primeiro; um vazamento em repositório público é caro e a verificação é barata)`.

## Valor de negócio

Um vazamento para no commit ou no pull request em vez de terminar em uma reescrita de histórico público. A regra passa a ser executável e testável.

## Plano de testes (teste primeiro)

1. **Unitário:** a função pura sobre casos montados em tempo de execução (positivos, parecidos, lista de exceções, limite de tamanho, saída que nunca repete o achado).
2. **Hook:** um repositório Git temporário criado dentro da árvore do projeto, com os hooks ativados pelo comando documentado, conduzido por chamadas reais de `git commit` (mensagem, arquivo em stage, `--no-verify` documentado).
3. **Mutação à mão:** o `@qa` enfraquece cada padrão em sequência e confirma que um teste falha (sem dependência nova; uma ferramenta automática de mutação só se o `@architect` aprovar).
4. **CI:** o teste de contrato do workflow fixa o job; uma execução em PR ou disparo manual com um vazamento plantado em uma branch descartável falha, uma execução limpa passa.
5. **Gates:** os sete gates do projeto; o `@qa` emite o veredito antes de o `@devops` comitar.

Red/Green por fatia (cada comportamento começa com um teste que falha):

| Fatia | Red (escrito primeiro, falha pelo motivo certo) | Green (menor mudança que passa) | Guarda |
|---|---|---|---|
| FT-45 | Unitário: um caso positivo e um parecido por regra contra uma função que não acha nada; hook: um `git commit` real com um trailer plantado deve ser rejeitado antes de o hook existir | Função pura com as regras listadas pelo `@architect`; hooks `commit-msg` e `pre-commit`; leitor da lista de exceções com um motivo por entrada | A saída nunca repete o achado (CA 1, CA 11); limite de tamanho; uma mutação à mão por regra (CA 7) |
| FT-46 | O teste de contrato do workflow falha enquanto o job não existe; uma execução com vazamento plantado em branch descartável deve ficar vermelha | Job de CI sobre o intervalo de commits, os arquivos versionados e o corpo do PR passado como dado; passo documentado antes de enviar corpos de issue | Teste de injeção com corpo hostil (aspas, substituição de comando, quebras de linha); varredura-base (CA 6); commit com `--no-verify` continua vermelho no CI (CA 8) |

## Meta 9,5 (levantamento de 2026-11-04)

Nota atual (estimativa do Orion): **5,0**. Meta: **9,5**. O `@qa` atesta a nota com a régua de [improvement-actions-2026-11-04.md](../../process/improvement-actions-2026-11-04.md) (ideia nº 5): as quatro dimensões (cobertura, automação, prova, operação) precisam ter média 9,5, nenhuma abaixo de 9,0. Critérios de saída: as quatro superfícies cobertas pelo hook e pelo CI (CAs 1, 2, 4, 5); todo padrão com um teste positivo e um negativo (CA 3); uma mutação à mão por regra faz um teste falhar (CA 7); zero achados-base não aceitos (CA 6); documentação nos dois idiomas (CA 9); saída de falha clara que fecha por padrão (CA 11). Nenhuma parte depende do proprietário, então os agentes podem chegar a 9,5.

## Gates de planejamento antes da implementação

- [x] Validação do `@po` (10 pontos) e GO (9,0/10, 2026-11-05, [po-validation.md](po-validation.md)).
- [x] O `@devops` criou a issue no GitHub [#104](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/issues/104) (vista no quadro real em 2026-11-05).
- [ ] `@architect`: lista de padrões com fontes, mecanismo do hook, gatilho do CI, desenho do corpo como dado, formato da lista de exceções, limite de tamanho, divisão de responsabilidade com a OPS-28. **Parcial (2026-12-23):** só o núcleo puro da FT-45, ver "Parecer do @architect — FT-45"; mecanismo do hook, gatilho do CI e corpo como dado seguem abertos.
- [ ] Plano de testes do `@qa` (vazamentos plantados, mutações à mão, classes de evidência).
- [ ] LACUNA de pesquisa (registrada pelo `@po` em 2026-11-05): [research-index.md](../../research-index.md) não tem nota sobre formatos de credencial e de token nem sobre mecanismos de hook do Git. O `@architect` fecha a lacuna citando a documentação pública dos provedores para cada família e a documentação do Git para os hooks; o `@analyst` só entra se o `@architect` não conseguir citar fonte pública para uma família. Regra de ouro: sem pesquisa nova fora disso.
- [x] Gate de UX: não se aplica (voltado a quem desenvolve); o `@po` confirmou na validação (2026-11-05): não há texto para a pessoa usuária nem tela; as linhas de saída são mensagens de desenvolvimento regidas pelo CA 11.

## Definição de pronto

- CAs 1 a 11 com evidência Red-first por classe; a parte do CI é executada em PR ou disparo manual ou registrada explicitamente como pendente.
- Quality gates verdes; veredito do `@qa` e atestado do 9,5 registrados; File List e checklists atualizados em inglês e pt-BR.

## Validação do rascunho pelo SM (story-draft-checklist, 2026-11-04)

1. Objetivo e contexto: claros (incidente, proteção só em texto, quatro superfícies). PASS.
2. Orientação técnica: superfícies, padrões por família, forma do hook e do CI; pontos de desenho em aberto atribuídos ao `@architect`; nenhum formato de token inventado. PASS.
3. Referências: ideia nº 5 do levantamento, régua de 9,5, OPS-28, OPS-24. PASS.
4. Autossuficiência: falsos positivos e semente da lista de exceções declarados; reescrita de histórico explicitamente fora. PASS.
5. Testes: classes separadas; mutação à mão; auto-acusação evitada. PASS.
6. Análise estática: `npm run review:static` nos gates. PASS.
- Resultado: pronta para o `@po`. Nada foi inventado além do levantamento; a mudança de estimativa de P para M está registrada acima.

## Revisão do SM antes do `@po` (story-draft-checklist, 2026-11-05)

Reverificada depois do gate de QA de 2026-11-05 (PASS 9,1; pacote da OPS-22 comitado e enviado).

1. Critérios de aceite testáveis (Dado/Quando/Então com saídas nomeadas): PASS; o CA 11 foi acrescentado para que a falha seja clara e feche por padrão.
2. Fatias FT-45 e FT-46 com ordem, escopo e tabela Red/Green: PASS.
3. O escopo cobre o hook/guarda local, a varredura de commits, corpos de PR, corpos de issue e arquivos, e uma falha clara: PASS (as superfícies mapeiam para os CAs 1, 2, 4, 5; a varredura-base para o CA 6; a falha para o CA 11).
4. Plano de testes Red/Green com classes de evidência separadas e mutações à mão: PASS.
5. Meta 9,5 com a régua e os critérios de saída; nenhuma parte depende do proprietário: PASS.
6. Itens reservados ao proprietário listados (seção Dependências do proprietário): PASS.
7. A issue existe (#104) e a dependência de início está atendida: PASS.
- Resultado: **pronta para o `@po`**. Mudanças desta revisão: CA 11, Dependências do proprietário, tabela Red/Green, link da issue, dependência atendida. Nada foi inventado além do levantamento; a lista de formatos de token continua com o `@architect`.

## Parecer do @architect — FT-45

2026-12-23, `@architect` (Aria). Escopo: **somente o núcleo puro**. Hook, CI, CLI e ativação não são decididos aqui.

**Caminhos.** Módulo `apps/infra/src/leak-check.mjs` (sem imports, sistema de arquivos ou Git, para rodar sem `node_modules`); dados-semente `apps/infra/src/leak-check-allowlist.json`; teste `tests/unit/leak-check.test.js`; a CLI, depois, em `apps/infra/scripts/leak-check.mjs`. Não há pasta `scripts/` na raiz; os globs atuais de lint, typecheck e Vitest cobrem esses caminhos.

**Assinatura.**

```js
scanText({ text, location: { kind, name }, allowlist = [] }) // kind: 'file' | 'commit-message' | 'pr-body' | 'issue-body'
// -> { findings: [{ ruleId, location: { kind, name }, line }], accepted: [{ ruleId, location, line, reason }] }
validateAllowlist(json) // -> entradas, ou lança erro
```

Linha a partir de 1; um resultado por regra e linha. Nenhum resultado carrega o valor, o tamanho nem o contexto. Erros são um `LeakCheckError` com `code` `INVALID_INPUT`, `INPUT_TOO_LARGE` ou `INVALID_ALLOWLIST`; a mensagem nunca cita a entrada.

**Regras** (testadas linha a linha).

```js
'session-url'       /(?:(?<![a-z0-9-])|(?<=%(?:25)?2f))claude\.ai(?::\d{1,5})?(?:\\?\/|%(?:25)?2f)(?:code|chat|share)(?:\\?\/|%(?:25)?2f)(?=[a-z0-9_-]{0,80}\d)[a-z0-9_-]{16,}/i
'session-host'      /(?:(?<![a-z0-9-])|(?<=%(?:25)?2f))claude(?:\.|%(?:25)?2e)ai(?::\d{1,5})?(?:\\?\/|%(?:25)?2f)/i
'session-trailer'   /claude-session[ \t]*(?::|%(?:25)?3a)/i
'private-key'       /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/
'github-token'      /(?<![A-Za-z0-9_])(?:gh[pour]_[A-Za-z0-9]{36,}|ghs_[A-Za-z0-9._-]{36,}|github_pat_[A-Za-z0-9_]{22,})/
'anthropic-key'     /(?<![A-Za-z0-9_-])sk-ant-[a-z]{2,10}\d{2}-[A-Za-z0-9_-]{20,}/
'openai-key'        /(?<![A-Za-z0-9_-])sk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{20,}/
'linear-key'        /(?<![A-Za-z0-9_])lin_(?:api|oauth)_[A-Za-z0-9]{20,}/
'aws-access-key-id' /(?<![A-Za-z0-9])(?:AKIA|ASIA)(?![A-Z0-9]{9}EXAMPLE)[A-Z0-9]{16}(?![A-Za-z0-9])/
'slack-token'       /(?<![A-Za-z0-9])(?:xox[bp]|xoxe\.xapp|xapp|xwfp)-(?=[A-Za-z0-9-]{0,40}\d)[A-Za-z0-9-]{20,}/
'npm-token'         /(?<![A-Za-z0-9_])npm_[A-Za-z0-9]{36}(?![A-Za-z0-9])/
'connection-string' /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|https?|wss?):\/\/[^\s/?#:@"'`<>]{0,256}:(?<v>[^\s/?#@"'`<>]{1,512})@(?!(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?![A-Za-z0-9.-]))/i
'assigned-secret'   /(?:client[_-]?secret|access[_-]?token|refresh[_-]?token|api[_-]?key|secret[_-]?key)["']?[ \t]{0,8}[:=][ \t]{0,8}(?:(["'`])(?<v>(?=[^"'`\s]{0,200}\d)(?=[^"'`\s]{0,200}[A-Za-z])[A-Za-z0-9_~+\/.=-]{16,512})\1|(?<u>(?=[A-Za-z0-9_~+\/=-]{0,200}\d)(?=[A-Za-z0-9_~+\/=-]{0,200}[A-Za-z])[A-Za-z0-9_~+\/=-]{16,512})(?![A-Za-z0-9_~+\/=.(\[-]))/i
// teste de placeholder sobre o grupo v ou u; se casar, não há achado
/^(?:\$.*|\{.*\}|\[.*\]|%[A-Za-z_]+%|\*+|x+|\.{3,}|password|pass|postgres|secret|changeme|example|test|senha|token)$/i
```

**Fontes.** Da fonte vem só o prefixo ou a sintaxe; os tamanhos mínimos são limites do projeto.

- `session-url`, `session-host`, `session-trailer`: regra do proprietário em `AGENTS.md` (2026-10-29).
- `private-key`: https://www.rfc-editor.org/rfc/rfc7468 ; PGP https://www.rfc-editor.org/rfc/rfc4880#section-6.2 ; OpenSSH https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.key
- `github-token`: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github
- `anthropic-key`: https://platform.claude.com/docs/en/manage-claude/admin-api-keys (`api01`, `admin01`)
- `openai-key` (PARCIAL): `admin` https://developers.openai.com/api/reference/resources/organization/subresources/admin_api_keys/methods/list ; `proj` https://community.openai.com/t/how-to-create-an-api-secret-key-with-prefix-sk-only-always-creates-sk-proj-keys/1263531 ; `svcacct` https://openrouter.ai/docs/guides/features/guardrails/secret-formats
- `linear-key`: https://linear.app/changelog/2021-08-19-github-secret-scanning
- `aws-access-key-id`: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html#identifiers-prefixes
- `slack-token`: https://docs.slack.dev/authentication/tokens
- `npm-token`: https://blog.github.com/security/announcing-npms-new-access-token-format/
- `connection-string`: https://www.rfc-editor.org/rfc/rfc3986#section-3.2.1 ; https://www.postgresql.org/docs/current/libpq-connect.html#LIBPQ-CONNSTRING-URIS
- `assigned-secret`: https://www.rfc-editor.org/rfc/rfc6749 (`client_secret`, `access_token`, `refresh_token`)

**Variantes.** Host, trailer e nomes de atribuição ignoram caixa; prefixos de chave e token, não. O host casa com ou sem esquema (`http` coberto), com subdomínio, porta, barra escapada em JSON e percent-encoding simples ou duplo. Host puro sem barra **não** é achado (fixture negativa). O `AGENTS.md` não nomeia outro host. Connection strings de loopback ficam isentas (custo: uma senha local real passa; evita liberar muitos arquivos de teste e esconder neles uma string remota). Referências a variáveis, placeholders entre delimitadores, asteriscos e palavras triviais ficam isentos.

**Fora da cobertura (documentar).** Base64, valores quebrados em linhas, tokens com percent-encoding, chaves `sk-` antigas, segredos da Twitch fora de uma atribuição (sem prefixo documentado, https://dev.twitch.tv/docs/authentication/), valores sem aspas com ponto, arquivos UTF-16.

**Lista de exceções.** JSON `{ "version": 1, "entries": [{ "paths": [...], "rules": [...], "reason": "..." }] }`. Caminhos exatos relativos ao repositório (sem glob, caminho absoluto ou `..`); `rules` não vazio com ids conhecidos; `reason` não vazio; o resto lança erro. Vale só para `kind: 'file'`: mensagens e corpos nunca têm exceção. `session-url` **nunca** pode ser liberada, então um link real de sessão falha mesmo em documento liberado.

**Sementes** (árvore versionada em `f6909d4`; só caminhos):

- `session-host`: `AGENTS.md`; as definições de agente do Claude `aiox-audit.md` e `aiox-devops.md` e a skill `aiox-commit/SKILL.md` (no diretório do Claude); versões en e pt-BR de `docs/process/improvement-ideas-2026-11-04.md`, `docs/process/research-learning-flow.md`, `docs/research/2026-11-06-git-history-rewrite/README.md`, `docs/stories/OPS-15/qa-gate-{2026-10-30,2026-10-30b,2026-10-30c,2026-10-30d,2026-11-04,2026-11-05,2026-11-06b-release-fix,2026-11-06c-release-tag}.md` e `docs/stories/OPS-22/qa-test-plan.md` (expandir cada caminho no JSON).
- `session-trailer`: `AGENTS.md`, `tests/unit/research-index-contract.test.js` e versões en e pt-BR de `docs/process/improvement-ideas-2026-11-04.md`, `docs/process/research-learning-flow.md`, `docs/session-handoff.md`.
- `private-key`: `tests/unit/research-index-contract.test.js`.
- `connection-string` (o `@dev` confirma antes que cada um é fixture ou placeholder): `.aiox-core/docs/standards/AIOX-LIVRO-DE-OURO-V2.2-SUMMARY.md`, `Dockerfile`, `docs/research/2026-11-10-language-conventions-infra/README.md` (en e pt-BR), `tests/unit/database-url.test.js`, `tests/unit/pool-error-handler.test.js`.
- Nenhum achado para `session-url`, `assigned-secret` nem token de provedor.

**Limite e falha.** 2 MiB (bytes UTF-8) por entrada; o maior arquivo versionado tem cerca de 0,35 MB. Acima do limite falha; nada é truncado nem pulado. Códigos de saída reservados para a CLI: `0` limpo, `3` achados, `4` erro interno (capturar tudo). `1` e `2` ficam para o Node e o shell; hook e CI bloqueiam qualquer código diferente de zero.

**Fronteira com a OPS-28.** Este módulo é o único dono dos padrões literais de segredo e de sessão, em todas as superfícies de texto. O OpenGrep fica com construções de código (por exemplo `no-credential-logging`, um fluxo de dados) e não ganha regra de token literal. A guarda de autoridade Git e o `research-index-contract.test.js` não mudam nesta fatia.

**Testes para o `@dev`.** Red primeiro: um positivo e um parecido por regra, cada variante, placeholders, lista de exceções (escopo, falta de motivo, recusa de `session-url`), limite de tamanho, saída sem o valor. Strings proibidas são montadas em tempo de execução.

**Gate.** O gate de planejamento do `@architect` está **parcial**: só o núcleo puro da FT-45.

## File List

- `docs/stories/OPS-27/story.md` (novo)
- `docs/pt-BR/stories/OPS-27/story.md` (novo)
- `docs/stories.md` e `docs/pt-BR/stories.md` (entrada no índice)
- `docs/process/improvement-actions-2026-11-04.md`, `docs/process/improvement-issue-bodies-2026-11-04.md` e as versões pt-BR (novos)
- `docs/process/backlog-inventory.md` e `docs/process/kanban-board-design.md` e as versões pt-BR (itens ST-20, FT-45, FT-46)

Implementação (núcleo puro da FT-45, `@dev`, 2026-12-23):

- `apps/infra/src/leak-check.mjs` (novo)
- `apps/infra/src/leak-check-allowlist.json` (novo)
- `tests/unit/leak-check.test.js` (novo)

## Change Log

- 2026-11-04 — `@sm` (River): story redigida a partir da ideia nº 5 do levantamento de melhorias. Status Draft. Fatias FT-45 e FT-46 registradas.
- 2026-11-05 — `@sm` (River): revisada antes do `@po` (seção acima): acrescentados o CA 11 (falha clara que fecha por padrão), a seção Dependências do proprietário e a tabela Red/Green; registrados a issue #104 e a dependência de início atendida. O status continua Draft.
- 2026-11-05 — `@po` (Pax): `*validate-story-draft` 10 pontos = 9,0/10, **GO**. Status Draft → Ready (issue #104). Nenhum CA alterado. Quatro correções exigidas do `@sm` (risco de falso negativo, critérios de saída da régua 1 a 11, definição do intervalo da linha de base, nota de LACUNA de pesquisa) e condições para o `@architect`; nenhuma bloqueia o início do desenho. Detalhes: [po-validation.md](po-validation.md).
- 2026-11-05 — `@sm` (River): aplicadas as quatro correções do `@po`: Risco 7 (falsos negativos), critérios de saída da régua 1 a 11 (em improvement-actions), intervalo do CA 6 fixado em `origin/main..HEAD`, LACUNA de pesquisa registrada nos gates de planejamento. Só a faixa do CA 6 foi reescrita. O status continua Ready.
- 2026-12-23 — `@architect` (Aria): parecer do núcleo puro da FT-45 (seção "Parecer do @architect — FT-45"). Gate de planejamento parcial. Nenhum CA alterado; status continua Ready.
- 2026-12-23 — `@dev` (Dex): núcleo puro da FT-45 entregue test-first. Red: módulo ausente; depois uma variante falhando mostrou que as regras de host perdiam o prefixo percent-encoded, e o lookbehind agora o aceita (regexes acima atualizados). Varredura-base avulsa da árvore: 0 achados não aceitos, 54 aceitos pela allowlist, nenhum `session-url`; a branch não tinha commits. Hook, CLI, CI, ativação, documentação de uso e as mutações manuais (AC 7) não fazem parte desta entrega.
