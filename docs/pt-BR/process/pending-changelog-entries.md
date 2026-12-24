# Entradas pendentes de changelog (ainda não lançadas)

[English](../../process/pending-changelog-entries.md)

O `docs/pt-BR/VERSIONING.md` proíbe uma seção `Unreleased` nos changelogs públicos, e a seção `v0.3.0-beta` publicada deve ficar como foi lançada (2026-11-06). As entradas da próxima versão esperam aqui e passam para a nova seção `## vX.Y.Z-beta` (nos dois idiomas, com os quadrados coloridos das categorias) quando o `@devops` fizer o próximo bump (D-12, 2026-11-14).

## 🟩 Adicionado

- Anúncio no chat quando um atendimento começa, e explicação de cada campo da mensagem de chamada nos formulários de fila.
- Avisos no chat sobre o que acontece na fila, com chaves por fila.
- **Adiar** uma pessoa chamada e **restaurar** alguém pelo novo grupo **Ausentes**.
- Fonte de widget OBS com a próxima pessoa em espera.
- **Lista própria de devolução** em Configurações (apenas armazenada; nenhuma fila a usa ainda).
- O formulário do widget mostra a altura recomendada da fonte Navegador no OBS.

## 🟦 Alterado

- A mensagem de chamada padrão é localizada e informa o comando de presença; `atender` não responde mais no sucesso, o anúncio substitui a resposta.
- Os contêineres `db` e `bot` agora usam `restart: unless-stopped`. Instalações existentes só recebem isso depois de `docker compose up -d`, que recria `db` e `bot`.

## 🟪 Corrigido

- O seletor de idioma do painel mantém o foco do teclado durante o salvamento e mostra o erro na cor de erro.
- Ao remover alguém da lista própria de devolução, o foco vai para a próxima linha.
- Um widget revogado com altura fixa continua mostrando o status.
- A criação de fila agora valida a mensagem e o prazo da chamada.

Texto em inglês da mesma entrada: `docs/process/pending-changelog-entries.md`.

Nota: esta entrada tinha sido acrescentada por engano à seção já publicada `v0.3.0-beta` na árvore de trabalho da branch antiga; essa edição não deve ir para a branch nova.
