# Revisão e merge

[English](../../process/review-and-merge.md)

Detalhe do [`AGENTS.md`](../../../AGENTS.md), seções 3 e 4. Leia antes de abrir, revisar ou fazer merge de um pull request.

## 1. Ordem

1. O `@dev` testa o que tocou durante a implementação (Red, Green, mutações da fatia; a suíte uma vez quando fizer sentido) e declara o pacote pronto, com a declaração de documentos.
2. O `@devops` comita por pathspec explícito, faz push e abre o PR. Não há fila nem impressão digital de gate.
3. O CI do GitHub Actions valida lint, typecheck e suíte. Um check vermelho volta ao `@dev` (teste primeiro); nunca é contornado, pulado nem afrouxado.
4. O `@qa` revisa todo PR com código, testes ou workflows antes do merge. PR só de documentação precisa apenas de CI verde.

## 2. Quem é o `@qa`

- O Codex, disparado pelo Orca, com a skill `aiox-qa`, sem editar código. Ele revisa de novo depois de qualquer correção (qualquer mudança de código, testes ou workflows depois do veredito).
- Sem cota do Codex, ou se o Codex não puder ser iniciado, um worker Claude novo é o `@qa` e declara no veredito que não foi o Codex.
- O `@qa` não roda de novo lint, typecheck nem a suíte (lê o resultado do CI). Julga critérios de aceite, comportamento, casos de borda, qualidade dos testes e risco, e confere a declaração de documentos contra o diff.

## 3. Veredito e nota

- Veredito: `PASS`, `CONCERNS`, `FAIL` ou `WAIVED` (só com decisão expressa do proprietário), com o commit revisado.
- Toda revisão também dá uma nota de 0 a 10. **O merge exige nota 8,0 ou mais.** Abaixo disso volta ao `@dev`, mesmo com veredito diferente de `FAIL`.
- Registre em `docs/qa/gates/` e em QA Results da story (en e pt-BR); sem story, o `@devops` cita no corpo do PR.
- `FAIL` bloqueia o merge e volta ao `@dev`. Ressalva não bloqueante (`CONCERNS`) vira card no Linear, criado pelo `@devops`.
- Gates e vereditos passados continuam como estão.

## 4. Merge na `main`

O `@devops` pode fazer o merge de um PR de trabalho quando tudo isto valer:

- CI todo verde;
- em código, testes ou workflows: veredito do `@qa` diferente de `FAIL` e nota 8,0 ou mais sobre o código atual;
- em mudança visível: o teste visual no navegador interno do Orca passou (desktop e 390×844, com capturas). Item não conferido não conta como aprovado.

A autorização é permanente. A autorização de merge repassada pelo orquestrador ao `@devops`, citando esta regra, vale como autorização do proprietário, inclusive quando o PR só aperta permissões. Não cobre afrouxar permissões, apagar dados ou branches, nem bumps a partir de `rc`.

## 5. O que ainda exige o OK do proprietário

PRs de terceiros (por exemplo Dependabot), tag, release, bumps a partir de `rc`, apagar dados, branches ou volumes que não sejam comprovadamente descartáveis, credenciais e segredos, e qualquer escrita fora do diretório do projeto.

## 6. Corpo do PR

Oito seções, em pt-BR e inglês: Resumo, Mudanças, Causa raiz, Evidência, Riscos e limites, Como verificar, Links, Checklist. O Checklist tem o item obrigatório "Documentação conferida: <documentos> / atualizados: <documentos>", ou "nada a atualizar" com o motivo; o `@devops` não abre o PR sem ele. Sem URL de sessão, tokens, nem outros projetos ou repositórios da conta; só a linha de atribuição permitida.

## 7. Limites da evidência

O que o CI não cobre (OBS/CEF nativo, Twitch ao vivo, hosts Windows e macOS) continua sem resultado declarado até haver evidência real. O navegador do Orca é um navegador real e não vale por nenhum deles.
