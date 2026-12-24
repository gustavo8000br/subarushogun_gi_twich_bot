# Auditoria de consistência documental (DOC-3, RAI-111)

[English](../../audits/documentation-consistency.md)

**Status:** parcial. Três rodadas; base da terceira: `main` em `55177cb` (2026-12-24).

## Coberto

- Rodadas 1 e 2 (PRs #193 e #194): README, guias, arquitetura, `process/`, `audits/`, notas de conferência nas stories, `.env.example`, `AGENTS.md`/`CLAUDE.md`.
- Rodada 3: caixas das stories com evidência, links internos e âncoras do Markdown versionado (sem arquivos arquivados nem pastas geradas de agentes), links externos, status antigos, OPS-20/21/27, texto sobre o guarda-corpo de Git.

## Achados da rodada 3

- **Caixas:** conciliadas onde há evidência (FND-7, FND-9, OPS-5, OPS-8, OPS-10, OPS-15); cada linha marcada, ou uma nota ao lado, diz a evidência.
- **Status:** OPS-15, OPS-18 e DOC-3 corrigidos.
- **OPS-21:** não entregue. **OPS-27:** só o núcleo puro da FT-45. **OPS-20:** a regra única não existe; a OPS-31 tem grupos de devolução.
- **Links internos:** os quebrados em `docs/` foram corrigidos. Restam três em arquivos gerados de `.kimi/skills/` (conteúdo do framework, fora do escopo).
- **Links externos:** 250 conferidos; os de issues e PRs deste repositório ficaram de fora. 5 responderam 403 ao cliente automático (não provados mortos); 2 artifacts de CI expirados no handoff de sessão e 3 referências em notas de pesquisa não abriram e ficam como registro histórico; 1 pedido falhou (`gnu.org`, em `docs/integrations.md`) sem confirmar que o link morreu.
- **Guarda-corpo e papéis:** os documentos de regra mantidos já dizem que o guarda-corpo está desligado e que os papéis seguem como regra escrita; nada a mudar.

## Adiado

- Caixas abertas que dependem do proprietário, Twitch ao vivo, OBS nativo, hosts Windows/macOS ou leitor de tela.
- Caixas do `@qa`: o gate não se aplica mais (2026-12-23); ficam desmarcadas como registro.
- Checklists de pacotes da OPS-31 e a maioria das tarefas de migração da OPS-15: não conferidos um a um.
- Caixas de planejamento da OPS-23 à OPS-32: nenhuma evidência encontrada ou procurada que as feche.
- Se a OPS-31 substitui a OPS-20, e se a auditoria de testes legados da OPS-15 é dispensada: decisão do proprietário ou do `@po`.
- Itens de aceite da DOC-3 não feitos: inventário completo caminho a caminho (AC 1) e revisão de UX (AC 4); o AC 8 (`@qa`) não se aplica desde 2026-12-23.
- Capturas de tela e imagens: o repositório não tem capturas do produto (DOC-2).

## Validação

Os resultados ficam registrados no pull request; o CI é a validação.
