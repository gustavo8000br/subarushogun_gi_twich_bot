# Synkra AIOX neste projeto

As regras estão em `AGENTS.md` (importado pelo `CLAUDE.md` da raiz) e prevalecem sobre o framework. Em resumo: só o `@devops` faz Git; o CI do GitHub Actions valida; o `@qa` revisa o PR com código.

`boundary.frameworkProtection` está `false` em `.aiox-core/core-config.yaml`: as regras deny de L1/L2 do framework não estão ativas. Constitution: `.aiox-core/constitution.md`.
