# Plano de reescrita das regras (2026-12-24)

[English](../../process/rules-rewrite-plan.md)

**Autor:** `@architect` (Aria). **Estado:** executado em 2026-12-24. As respostas do proprietário à seção 10 estão no [`HD-04`](../../decisoes_humanas/concluidas/HD-04-regras-do-projeto.md); onde divergirem (nota mínima 8,0), prevalecem. **Base:** `origin/main` em `ecb82e0`.

## 1. Decisões do proprietário (2026-12-24)

1. Reescrever enxuto: `AGENTS.md` curto; `CLAUDE.md` importa `@AGENTS.md` e traz só o que é do Claude; detalhes em `docs/process`.
2. Retirar o que o Orca substituiu: faixas, advisor, três agentes de leitura, relatório de 11 itens. Ficam a memória privada e uma regra simples de cota.
3. Datas e frases do proprietário vão para `docs/human_decisions`.
4. Fazer agora.

## 2. Diagnóstico

| Medida | Hoje | Meta |
|---|---|---|
| `AGENTS.md` | 294 linhas, 59 KB | até 130 linhas, até 12 KB |
| `CLAUDE.md` | 71 linhas, 14 KB, repete o `AGENTS.md` | até 20 linhas |
| `.claude/CLAUDE.md` | 370 linhas, 15 KB, texto genérico | até 15 linhas |
| `.claude/rules/` | 11 arquivos, 41 KB | 7 arquivos curtos, carregados por caminho |

O Codex documenta limite padrão de 32 KiB para o `AGENTS.md` (`project_doc_max_bytes`). Se o padrão vale aqui (não verifiquei), o `@qa` lê hoje pouco mais da metade das regras.

## 3. Estrutura nova

```text
AGENTS.md                      fonte única (Codex e Claude)
  0 Antes de começar           current-state, cwd/branch, dependências, Node
  1 Papéis                     tabela; cada um no seu; Codex é o @qa
  2 Fluxo                      pesquisa → plano (UX) → @dev → @devops/PR → CI + @qa → merge → Linear
  3 O que conta como pronto    CI, veredito e nota, teste visual, documentação (tabela), changelog, en+pt-BR
  4 Merge e autorizações
  5 Proibições
  6 Orca, cota e memória
  7 Onde está o detalhe        links
  blocos AIOX-MANAGED          sem alteração
CLAUDE.md                      @AGENTS.md + pop-up (AskUserQuestion), --model, Co-Authored-By
.claude/CLAUDE.md              ponteiro para o AGENTS.md e nota do frameworkProtection
docs/process/ (en e pt-BR)
  review-and-merge.md          @qa, gates, merge, corpo de PR
  releases-and-changelogs.md   bumps, formato, meta do beta
  agent-operations.md          Orca, cota, memória, Docker, arquivos quentes, hooks, atualização do AIOX
  engineering.md               pesquisa, UX, banco, erros e logs, stack, medir antes de otimizar
  linear-tracking.md           já existe; recebe cards, checklist e caixas do proprietário
  research-learning-flow.md    já existe; sem mudança
docs/decisoes_humanas/concluidas/HD-04-regras-do-projeto.md
docs/human_decisions/done/HD-04-project-rules.md
```

Regra de escrita: uma regra, um lugar; sem data nem citação no texto normativo (o `HD-04` guarda id, data, frase e onde a regra ficou).

## 4. Para onde vai cada regra

| Regra atual | Destino |
|---|---|
| Constitution, CLI First, stories, não inventar | `AGENTS.md` (blocos) |
| Worktree, branch, dependências, Node | `AGENTS.md` §0; atualização de Node em `engineering` |
| Cada agente no seu papel; só `@devops` faz Git e escreve no Linear; `@data-engineer` no banco | `AGENTS.md` §1 |
| Codex é o `@qa`; nota 0–10 sempre (**nova no repositório**) | `AGENTS.md` §1 e §3; detalhe em `review-and-merge` |
| Validação pelo CI e revisão do `@qa`; `FAIL` bloqueia; `CONCERNS` vira card | `AGENTS.md` §3; detalhe em `review-and-merge` |
| Merge: CI verde, veredito, teste visual; autorização permanente e repassada ao `@devops` | `AGENTS.md` §4 |
| Só com OK: PR de terceiros, tag, release, bumps a partir de `rc`, apagar dados/branches/volumes, credenciais, escrita fora do projeto | `AGENTS.md` §4 |
| Documentação conferida em todo PR e tabela "O que conta como documentação" | `AGENTS.md` §3 |
| Changelog público no mesmo PR | `AGENTS.md` §3 |
| Formato e ordem dos changelogs; política de bumps | `releases-and-changelogs` |
| en e pt-BR; score UX >= 9,0 | `AGENTS.md` §2 e §3; detalhe em `engineering` |
| Nunca URL de sessão; comando de conferência | `AGENTS.md` §5 |
| Destrutivos (`push --force`, `reset --hard`, `clean -f`, `--no-verify`), segredos, volumes e dados ativos | `AGENTS.md` §5 |
| Sem contas pessoais nem lives nesta máquina; dados fictícios (**nova no repositório**) | `AGENTS.md` §5 |
| Revisão estática só OpenGrep; sem `legacy` | `AGENTS.md` §5 (uma linha cada) |
| Worktree por card, até 3 workers, um escritor por arquivo, um recurso exclusivo por vez | `AGENTS.md` §6; lista de arquivos quentes em `agent-operations` |
| Cota (**regra nova, simples**) | `AGENTS.md` §6: "Com pouca cota: não abra trabalho novo; comite, abra o PR e anote o ponto de parada no handoff" |
| Memória privada e handoff; memória de agentes versionada | `AGENTS.md` §6 |
| Modelos | `AGENTS.md` §6 (três linhas) |
| Navegador do Orca, delegação, outros modelos, sem shells órfãos, Docker | `agent-operations` |
| Perguntas em pop-up | `AGENTS.md` §6 |
| Pesquisa e fluxo de aprendizagem | `engineering`, com link; manter `research:stale` e `Revisar depois de` no `AGENTS.md` |
| Erros e diagnóstico, PostgreSQL isolado | `engineering` (uma linha em §5) |
| Cards, roadmap, sub-issues, checklist, caixas do proprietário | `linear-tracking` |
| Prompts legíveis, corpo de PR em 8 seções | `agent-operations`, `review-and-merge` |
| Autonomia do orquestrador | uma linha em §1 |
| **Sai:** faixas L/W/X, "Faixas abertas", advisor, `aiox-search`/`grep`/`audit`, `V-ADV`, relatório de 11 itens, coluna "Modelo"/advisor em toda resposta, fila de gates, protocolo longo de interrupção, percentuais 60/80 % | `HD-04` registra a retirada |

A coluna "Modelo" e a lista dos próximos agentes em toda resposta saem por consequência da decisão 2; se o proprietário quiser mantê-las, volta uma linha em §6.

## 5. Contradições e solução

| # | Contradição | Solução |
|---|---|---|
| C1 | Bumps: "push e PR pedem OK" x "push e PR delegados" | Vale a delegação |
| C2 | "Gates completos" do `@dev` e bloco `quality` ("rode `npm test`") x `@dev` testa a área e o CI roda tudo | `@dev` testa o que tocou; CI decide. O bloco gerenciado fica; o texto do projeto prevalece |
| C3 | `story-lifecycle`: `PASS` leva ao push; na prática o PR vem antes do `@qa` | Reescrever a tabela |
| C4 | Quem muda o status para `Done`: `@po` (lifecycle) x `@qa` (`workflow-execution`) | `@po` |
| C5 | Global: "não use `@qa`" x projeto: `@qa` revisa todo PR | Vale o projeto; o proprietário corrige o arquivo global (dúvida 2) |
| C6 | Global: Codex "uma vez por PR, só mudança relevante" x nova revisão a cada mudança após o veredito | Dúvida 2 |
| C7 | "Não há nota mínima" x "Codex sempre dá nota" | Nota 0-10 sempre; o merge exige 8,0 ou mais e veredito diferente de `FAIL` (HD-04.5) |
| C8 | OBS ao vivo com canal de teste autorizado x "nunca conectar Twitch/OBS aqui" | A mais nova vale nesta máquina (dúvida 4) |
| C9 | Três registros de estado: `current-state`, `session-handoff`, handoff privado; `CLAUDE.md` aponta para handoff antigo | `current-state` (projeto) e handoff privado (orquestrador); os outros são histórico |
| C10 | `.claude/CLAUDE.md`: "nunca `grep` no bash", `localhost`, Supabase, `aiox.config.js`, Docker MCP | Sai |
| C11 | `AGENTS.md` se apresenta como do Codex, mas é a fonte de todos | Novo cabeçalho |
| C12 | `agent-memory-imports` usa `.aiox-core/.../MEMORY.md`; a memória em uso é `.claude/agent-memory/` | Apontar para a segunda |
| C13 | Guarda "só leitura" existe só para os três agentes retirados | Remover junto (dúvida 6) |
| C14 | Alternativa "fora do Orca, faixas" sem faixas | "Fora do Orca: um agente de escrita por vez" |

## 6. Arquivos afetados

| Arquivo | Ação |
|---|---|
| `AGENTS.md`, `CLAUDE.md`, `.claude/CLAUDE.md` | Reescrever |
| `.claude/rules/agent-handoff.md`, `tool-examples.md`, `tool-response-filtering.md`, `handoff-consolidation.md` | Apagar (o `doctor` não os exige) |
| `.claude/rules/agent-authority.md`, `workflow-execution.md`, `mcp-usage.md`, `story-lifecycle.md`, `ids-principles.md`, `opengrep-static-analysis.md`, `agent-memory-imports.md` | Manter o nome (exigido pelo `aiox doctor`), encurtar e dar `paths:` restrito (`mcp-usage` hoje é `**/*`) |
| `.claude/agents/aiox-search.md`, `aiox-grep.md`, `aiox-audit.md` | Apagar |
| `.claude/agents/aiox-qa.md` | Acrescentar nota 0–10 |
| `.claude/agents/*` (demais) e `.claude/skills/*` com override | Conferir os títulos citados; manter "Git e commits", "Validação pelo CI e revisão do `@qa`", "Documentação conferida em todo PR" |
| `.claude/hooks/read-only-bash-guard.cjs` e `README.md` | Remover o guarda; atualizar o README. `lib/shell-words.cjs` fica |
| `.aiox-core/core-config.yaml` | Só se a dúvida 1 retirar o Haiku |
| `docs/process/*`, `README.md` do índice, `current-state`, `DEVELOPMENT`/`DESENVOLVIMENTO`, `.github/copilot-instructions.md` (cita a seção antiga) | Criar ou atualizar, en e pt-BR |
| `.codex/`, `.github/agents/` | Nada a mudar; rodar `npm run sync:ide:check` |
| `scripts quota:*` e `claude-quota-automation.md` | Ficam como ferramenta opcional; saem das regras |
| Memória privada do orquestrador | Atualizar notas vencidas (faixas, advisor, multi-agents, coluna de modelo) |

Blocos `AIOX-MANAGED` (`core`, `quality`, `codebase`, `commands`, `shortcuts`): ficam com os mesmos marcadores e conteúdo, no fim do arquivo.

## 7. Testes de contrato

| Teste | Mudança |
|---|---|
| `claude-governance-contract`: lista de 13 agentes, Haiku, agentes de leitura, formato do audit, fingerprint | Passa a 10 agentes; remover os casos de leitura e a paridade de verbos Git (F14) |
| Idem: frases "Execução por faixas", "Arquivos quentes", "Agentes de leitura", "Haiku 5.5", "Sem fila de gates" | Trocar pelas regras novas |
| Idem: `CLAUDE.md` com seção de advisor | Passa a exigir `@AGENTS.md` e tamanho máximo |
| Idem: "casos raros", "repositório privado de memória" e frases do `@qa` no `CLAUDE.md`/`AGENTS.md` | Exigir só no `AGENTS.md` |
| Idem: `.claude/CLAUDE.md` contém "Synkra AIOX is a meta-framework" e `frameworkProtection` | Ajustar (dúvida 5) |
| `documentation-contract` | Linear, changelog, documentação: ler o destino novo; frase sem a data |
| `research-index-contract` | Sem mudança (as duas expressões ficam) |
| `git-authority-guard` | Remover os blocos do `read-only-bash-guard` |
| **Novos** | `AGENTS.md` <= 12 KB; links para `docs/process` existem em en e pt-BR; presença de "nota 0-10", do mínimo 8,0 para o merge, "URL de sessão", "sem lives"; nenhuma menção a advisor, faixas ou agentes retirados nas regras ativas |

## 8. Ordem de execução

1. `HD-04` e os quatro documentos de `docs/process` (en e pt-BR), movendo o texto antes de cortar.
2. `AGENTS.md`, `CLAUDE.md`, `.claude/`.
3. Testes (vermelho, depois verde), `lint`, `aiox doctor`, `sync:ide:check`.
4. Um PR só, revisado pelo `@qa` comparando a tabela da seção 4 com o diff.

Um único escritor (`@dev`): todos os arquivos são quentes. Esta decisão é a autorização para mexer em `.claude/agents/`, `.claude/hooks/` e testes; nada em `permissions.deny`.

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Regra perdida no corte | Tabela da seção 4 vira checklist da revisão; mover antes de cortar |
| Regra movida deixa de ser lida | O indispensável fica no `AGENTS.md`; o resto tem gatilho ("antes de abrir PR, leia...") |
| Sincronização do AIOX recria arquivos e texto genérico | Lista de reaplicação em `agent-operations`; testes de contrato |
| `aiox doctor --fix` restaura regras antigas | Manter os 7 nomes |
| Teste afrouxado para passar | Cada asserção retirada é justificada por uma linha do `HD-04` |
| Workers em andamento com regras antigas | Fazer o merge com as faixas fechadas |

## 10. Dúvidas que só o proprietário decide

1. **Modelos:** sem os agentes de leitura, o Haiku sai da política? Recomendado: sim; Sonnet padrão, Opus em tarefa muito complexa, Fable proibido.
2. **Codex:** revisar todo PR com código, inclusive nova revisão após correção (recomendado), ou só os relevantes? Sem cota, um worker Claude novo vale como `@qa`, declarando que não foi o Codex (recomendado)? O arquivo global ainda diz "não use `@qa`".
3. **Nota 0–10:** só informativa (recomendado) ou há mínimo para o merge?
4. **Canal de teste no OBS:** a autorização antiga continua em outra máquina, ou está revogada (recomendado: revogada nesta; fora dela, pedir de novo)?
5. **`.claude/CLAUDE.md`:** reduzir a um ponteiro (recomendado) ou manter o texto do framework?
6. **Guarda "só leitura":** apagar junto com os três agentes (recomendado)? O guarda-corpo de Git, desligado, fica como está.
