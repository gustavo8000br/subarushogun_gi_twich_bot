# Testes instáveis sob carga (registro, 2026-11-19)

> **Registro histórico (marcado em 2026-12-23).** Retrato da sua data; caminhos, branches, números de issue e gates citados podem não valer mais. O trabalho do PR #190 (RAI-150) sobre CI instável é posterior a este registro. Para o estado atual, veja os cards do Linear e o [current-state](../current-state.md).

Status: **registro aberto, sem correção ainda.** A decisão de abrir story/issue é do `@sm`/`@devops` (o quadro e as issues não são editados aqui). Cópia em inglês: [`docs/process/flaky-tests-2026-11.md`](../../process/flaky-tests-2026-11.md).

| Teste | Sintoma | Onde foi observado | Frequência observada |
|---|---|---|---|
| `tests/unit/next-queue-lifecycle-recovery.test.jsx`, "maps the API cancellation conflict into safe UI feedback" | `expected 'null' to contain 'panel.queue.delete.cancel.processing'` | bateria completa do `@qa` no pacote do fluxo de pesquisa (2026-11-18, execução de 333 s, 231/232 arquivos); CI da PR #148 | 1 falha nessa execução completa; o arquivo passou 3/3 quando reexecutado sozinho. Ocorrência no CI informada pelo orquestrador (não reverificada aqui) |
| `compose-widgets-overlay-revoke` (integração com Chromium) | timeout de etapa do Chromium | CI da PR #148 | informado pelo orquestrador, 1 ocorrência (não reverificada aqui) |
| `tests/unit/next-refund-list-section.test.jsx`, "removes a person with a status message…" | falha na asserção de foco | CI da PR #156 | 1 falha; passou em `gh run rerun --failed` (informado pelo orquestrador, não reverificado aqui) |
| `tests/e2e/route-parity-browser-only.mjs` (Chrome) | `chrome-error` em `page.goto('/commands/')` no servidor de desenvolvimento | execução do `@qa` no pacote "Ausentes" (2026-11-19) | 3 falhas em 6 execuções, também na base limpa (portanto não causada pelo pacote) |

**Atualização 2026-12-23 (`route-parity`, FT-52):** reproduzido (5 falhas em 10 rodadas), causa raiz no harness (o `route.abort()` padrão carregava `chrome-error://` e interrompia o `goto` seguinte), corrigida com `route.abort('aborted')`; 20/20 depois. Pela política de estabilidade do [CI-CD](../CI-CD.md), uma falha browser-only não é reexecutada até ficar verde.

## Hipótese (não comprovada)

- O teste unitário falha só sob carga da bateria completa ou do CI: passou 3/3 quando rodado sozinho, único resultado de isolamento comprovado até agora; o caso do Chromium é um relato único e não foi reexecutado sozinho. A asserção compete com um estado assíncrono de UI/rede (o feedback de cancelamento pendente aparece depois) e uma espera fixa ou curta demais perde a janela em um worker lento.
- O caso do Chromium é timeout, compatível com runner carregado e não com erro de lógica.
- Trabalho anterior relacionado: TS-15 (teste instável de exclusão de fila no Chromium, corrigido em `0644cec`, PR #101) e TS-22 (`compose-runtime.test.js:1022`) em [`backlog-inventory.md`](backlog-inventory.md).

## Próximo passo (quando agendado)

1. Reproduzir com a bateria completa sob carga de CPU (não isolado) e registrar a taxa de falha em um número fixo de execuções.
2. Trocar a espera fixa pela espera do estado observável (`findBy*` / `waitFor` no elemento de feedback, ou `waitForResponse` na chamada de rede), test-first, sem enfraquecer a asserção.
3. Não pular nem afrouxar os testes enquanto isso; falha causada por essa instabilidade é reexecutada no CI e relatada, nunca dispensada em silêncio.
