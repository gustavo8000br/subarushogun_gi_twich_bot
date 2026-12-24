# FT-59 — painel pt-BR: "reward" vira "recompensa" fora da família de exclusão da OPS-22 (RAI-67)

[English](../../../stories/FT-59/story.md)

**Status:** Done — mesclada na `main` (PR #192). **Card:** RAI-67 (Linear). **Origem:** [revisão de UX antes do bump](../../../stories/OPS-15/ux-review-pre-bump.md), seção 2.3; mesma regra de termos da FT-54.

> **Conferido em 2026-12-24:** o card RAI-67 está em Done.

## Critérios de aceite

1. Nenhum valor de catálogo pt-BR contém a palavra inglesa "reward"/"rewards" (chaves não são texto traduzido).
2. O termo é "recompensa", com gênero e artigo do português; "redemption" continua "resgate".
3. Placeholders e conjunto de chaves não mudam; testes de paridade e plural seguem verdes.
4. Os catálogos en e es não mudam (fora do escopo).

## Plano de UX

O card conta 12 chaves; 8 ainda contêm "reward" na `main` (4 já foram corrigidas pela FT-54). Só os valores abaixo mudam, em `apps/shared/localization/catalogs/panel/pt-BR.tsv`. Sem mudança de layout, componente ou comportamento.

| Chave | Superfície | Novo valor pt-BR |
|---|---|---|
| `panel.queue.action_blocked.queue_mode_transition_pending` | card da fila, aviso de bloqueio | As chamadas e os controles da fila ficam pausados até a Twitch confirmar que a recompensa está pausada. A inclusão manual continua disponível enquanto a alteração não é resolvida. |
| `panel.reward_settings.eyebrow` | diálogo de edição da recompensa, sobretítulo | RECOMPENSA PERSONALIZADA DA FILA |
| `panel.queue.confirm.manual_mode_retry` | confirmação | Repetir a solicitação segura para pausar esta recompensa da Twitch? A fila continua vinculada à recompensa até a Twitch confirmar a pausa; os registros de resgate e os pedidos de devolução de pontos existentes serão preservados. |
| `panel.queue.mode_transition.failed` | sem renderização atual | A Twitch não confirmou a pausa. Revise a conexão e tente novamente; a fila continua vinculada à recompensa até a confirmação. |
| `panel.queue.mode.converted` | sem renderização atual | Convertida de uma recompensa da Twitch · a recompensa histórica continua pausada |
| `panel.form.section_reward` | formulário de nova fila, legenda | Recompensa de Pontos do Canal |
| `panel.form.mode_channel_points_hint` | formulário de nova fila, dica | O público resgata uma recompensa da Twitch para entrar. O bot cria e gerencia essa recompensa. |
| `panel.form.twitch_setup_required` | formulário de nova fila, nota | A Twitch não está conectada. A fila manual funciona localmente; conecte a Twitch para criar uma recompensa de Pontos do Canal. |

**Risco:** os textos crescem alguns caracteres. Checagem visual em 1280x800 e 390x844: sobretítulo do diálogo de edição, legenda, dica e nota do formulário de nova fila, aviso de bloqueio no card e confirmação de nova tentativa de pausa quebram linha sem cortar nem criar rolagem horizontal. `mode.converted` e `mode_transition.failed` não são renderizadas hoje; a troca fica por causa do critério 1.

**Verificação:** um teste unitário varre todos os catálogos pt-BR e fixa os oito valores; checagem visual no Next dev com API falsa.

**Revisão de UX independente:** GO, 9,3 (`aiox-ux`, 2026-12-23), revisão estática; a primeira rodada deu 8,8 (NO-GO) por causa da descrição das superfícies.

## Evidência (2026-12-23)

- Vermelho e depois verde em `tests/unit/ft59-recompensa-term.test.js`; testes das áreas tocadas: 66 arquivos, 719 testes. `validate:localization`, lint, typecheck e `review:static` limpos.
- Visual PASSOU: Next dev com API falsa no navegador interno do Orca, 1280x800 e 390x844, sem rolagem horizontal; capturas em `.local/visual/` (não versionadas). O sobretítulo quebra em duas linhas em 390 px, sem corte.
- Não conferido: leitor de tela, API real, Twitch, OBS. `mode.converted` e `mode_transition.failed` não são renderizadas hoje.
- Observado fora do escopo: `apps/api/src/http/queue-routes.mjs` ainda devolve "operação da reward" em texto fixo.

## Tarefas

- [x] Revisão de UX independente (nota >= 9,0)
- [x] Teste vermelho, mudança no catálogo, teste verde
- [x] Evidência visual (1280x800 e 390x844)
- [x] Quality gates

## File List

- `apps/shared/localization/catalogs/panel/pt-BR.tsv`
- `tests/unit/ft59-recompensa-term.test.js` (novo)
- `tests/unit/next-queue-list.test.js`
- `docs/stories/FT-59/story.md`, `docs/pt-BR/stories/FT-59/story.md`
