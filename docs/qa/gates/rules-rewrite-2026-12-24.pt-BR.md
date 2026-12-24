# Gate de QA — Reescrita das regras (2026-12-24)

**Veredito:** PASS — **Nota:** 8,0/10
**Escopo:** Reescrita sem commit comparada com `origin/main` (`ecb82e0`), usando a tabela da seção 4 de `docs/process/rules-rewrite-plan.md`. CI e testes não foram repetidos.

## Re-revisão

- Os dois achados anteriores foram resolvidos: C7 agora reflete o mínimo 8,0 definido pelo proprietário, e o contrato de governança exige esse mínimo em `AGENTS.md`, nas orientações de QA, nos dois planos de processo e nos documentos de revisão.
- O contrato F14 agora verifica as negações restantes de escrita de governança e variáveis de ambiente e exige a lista completa de negação de segredos `Read(...)`. `.claude/settings.json` está byte a byte igual a `origin/main`.
- `AGENTS.md` tem 11.085 bytes e mantém os blocos AIOX gerenciados. Papéis, merge, permissões, documentação e fluxo correspondem ao mapeamento da seção 4; `agent-models.yaml` corresponde à política declarada de plataforma/modelo, tarefas complexas, Fable e reserva de QA.
- Os links de processo em inglês e pt-BR resolvem, inclusive os links entre idiomas; o mínimo da nota e C7 estão alinhados nos dois idiomas.
- `AGENTS.md` tem 143 linhas, acima da meta de 130 da seção 2 do plano; o contrato permite até 145. O arquivo atende ao limite de 12 KB.
- Limite residual da evidência: os casos do guarda Bash de somente leitura removido (incluindo `git show` de caminhos de segredos) não são mais testados por contrato executável. O contrato atual protege caminhos de `Read(...)` do Claude, não leituras via shell; isso é compatível com a remoção autorizada do guarda, mas não comprova proteção equivalente de Bash.

## Limites da evidência

Somente inspeção estática do diff, contratos, permissões e links; CI não foi repetido conforme instruído. Os 2 pontos abaixo de 10 refletem a lacuna de cobertura para leitura via shell, o excesso sobre a meta de linhas e a ausência de evidência de runtime/CI.
