# Releases e changelogs

[English](../../process/releases-and-changelogs.md)

Detalhe do [`AGENTS.md`](../../../AGENTS.md). Leia antes de editar um changelog ou bumpar uma versão.

## 1. Formato da versão e autoridade

- `vMAJOR.MINOR.PATCH-<estágio>` (`alpha`, `beta`, `rc`, `stable`). A base vem de `package.json` e `.release-stage`; a identidade runtime acrescenta o commit (`vX.Y.Z-HHHHHHH-<estágio>`).
- Em `alpha` e `beta`, o `@aiox-master` (Orion) decide o bump, manda o `@devops` executá-lo e avisa o proprietário, sem OK por bump. A partir de `rc`, cada bump exige OK expresso do proprietário. Tag e release exigem OK separado em qualquer estágio.
- Bumps são densos: nunca por onda, por story isolada, por mudança só de documentação ou por refatoração interna. MINOR = marco denso e coerente, com CI verde e changelogs en+pt-BR; PATCH = somente correção do que já foi lançado; MAJOR = mudança incompatível de contrato público e pode subir já na beta.
- Na troca de estágio a versão zera. Depois da beta vêm `v1.0.0-rc` e `v1.0.0-stable` (o sufixo `-stable` é mantido). `validate:version`, `materialize:version` e `create-release-notes.mjs` aceitam a volta a `v1.0.0` na troca de estágio.
- Antes de bumpar: `validate:version` verde; `CHANGELOG-<estágio>.md` e `docs/pt-BR/CHANGELOG-<estágio>.md` atualizados juntos; PR com CI verde na `main`.
- Onde `docs/VERSIONING.md` divergir desta política (por exemplo, PATCH para mudança só documental), este documento prevalece até o alinhamento.

## 2. Meta do beta

A `v1.0.0-beta` sai com **pelo menos 80% das funcionalidades planejadas testadas e funcionais** (fórmula, lista e ledger em [`open-acceptance-criteria-2026-11-10.md`](../../process/open-acceptance-criteria-2026-11-10.md)). Até lá, `0.N.0-beta` (plano, não compromisso). `rc` e `stable` exigem o OK expresso do proprietário a cada bump.

## 3. Ordem e momento

- Em cada changelog de estágio a versão mais recente vem primeiro, logo depois do título e da linha explicativa ou de links; as anteriores seguem em ordem decrescente.
- Todo PR com mudança visível para a pessoa usuária atualiza o changelog público do estágio, en e pt-BR, no mesmo PR.
- Antes de qualquer commit, atualize os changelogs de estágio afetados nos dois idiomas e confira a equivalência e a ordem.

## 4. Formato dos changelogs públicos

Base: Keep a Changelog 1.1.0 e a nota [`changelog-color-research.md`](../../research/changelog-color-research.md). Vale para `CHANGELOG-<estágio>.md` e `docs/pt-BR/CHANGELOG-<estágio>.md`, não para o `CHANGELOG_INTERNAL.md`.

- O título da versão é exatamente `## vMAJOR.MINOR.PATCH-<estágio>`; nunca ponha data, emoji, selo ou link nessa linha, e nunca use `## ` dentro de uma versão (`apps/infra/scripts/create-release-notes.mjs` depende disso). Logo abaixo pode vir uma linha simples `Released: AAAA-MM-DD` (en) / `Lançado em: AAAA-MM-DD` (pt-BR).
- Changelogs públicos não citam issues (GitHub ou Linear) nem PRs, por link nem por identificador (`#N`, `RAI-N`, ID de defeito como `D-N`). Esse vínculo vive nos cards, stories e `CHANGELOG_INTERNAL.md`.
- Com mudanças incompatíveis (algo que deixa de funcionar ou exige ação depois da atualização), comece a versão com um único bloco `> [!WARNING]` intitulado **Incompatible changes** / **Mudanças incompatíveis**, um item por mudança com a ação necessária; `> [!CAUTION]` só para risco de perda de dados ou de segurança. Não repita esses itens abaixo. Nenhum outro alerta.
- Depois, as categorias nesta ordem, omitindo as vazias, com o quadrado colorido Unicode: `### 🟧 Security` / `### 🟧 Segurança`, `### 🟩 Added` / `### 🟩 Adicionado`, `### 🟦 Changed` / `### 🟦 Alterado`, `### 🟨 Deprecated` / `### 🟨 Obsoleto`, `### 🟥 Removed` / `### 🟥 Removido`, `### 🟪 Fixed` / `### 🟪 Corrigido`. Cada item aparece uma vez; remoções vão em Removido, não em Corrigido.
- A cor nunca é o único sinal: mantenha o texto da categoria e a linha de legenda abaixo do título do arquivo. Sem blocos `diff`, matemática `$\color{}$`, selos, `:shortcodes:` nem estilo HTML inline.
- Links no corpo das versões são absolutos (o corpo é colado na GitHub Release).
- Inglês e pt-BR permanecem espelhados: mesmas versões, blocos, categorias, emoji e ordem dos itens.
