# AGENTS.md - regras do projeto

Fonte única das regras para todos os agentes (Claude Code e Codex, CLI e IDE). Regras do proprietário e sobreposições ao framework AIOX: este arquivo prevalece sobre `.claude/`, `.github/` e `.aiox-core/`. Detalhe na seção 7; datas e frases de origem em `docs/human_decisions/done/HD-04-project-rules.md`.

## 0. Antes de começar
Leia `docs/current-state.md` (par em `docs/pt-BR/`); nunca leia `docs/session-handoff.md` inteiro. Confirme `pwd`, `git rev-parse --show-toplevel` e `git branch --show-current`; no VS Code abra a mesma worktree. Dependências não são compartilhadas entre worktrees: `npm ci`, `npm ci --prefix .aiox-core`, `npm run sync:skills:codex`, `npm run sync:skills:claude`, `npm run sync:ide:check`. Node é o pin do `package.json`.

## 1. Papéis
| Agente | Faz |
|---|---|
| `@aiox-master` (Orion) | orquestra e delega; decide pela própria recomendação e justifica; o proprietário pode reverter |
| `@dev` | implementa e testa; atualiza documentação |
| `@qa` (Codex) | revisa o PR com código |
| `@devops` | Git remoto, PR, CI, merge, release; único que escreve no Linear |
| `@data-engineer` | coordena todo trabalho de banco de dados |
| `@architect`, `@analyst`, `@ux-design-expert` | arquitetura, pesquisa, UX |
| `@pm`, `@po`, `@sm` | produto, backlog e stories (`Done` é do `@po`) |

**Cada agente no seu papel:** segue a sua definição em `.claude/agents/` e não assume o de outro; se ela divergir de uma regra do projeto, relata. Não alegue que uma persona validou algo sem executar o fluxo dela.

### Git e commits
O `@dev` e os demais não executam `git add`, `git commit`, `git merge` nem `git push`. Só o `@devops` faz Git e GitHub de escrita, com pathspec explícito (`git commit -- <caminhos>`), depois do pacote pronto. Poder executar um comando não dá autoridade.

## 2. Fluxo
`main` -> pesquisa -> plano (UX com score >= 9,0 antes de mudar a experiência) -> `@dev` em branch Conventional Commits -> `@devops` abre PR -> CI + `@qa` -> merge -> Linear.

- Antes de pesquisar, consulte `docs/research-index.md` (`npm run research:stale`; coluna `Revisar depois de`); pesquise só LACUNA ou gatilho ([fluxo](docs/pt-BR/process/research-learning-flow.md)).

### Sincronização de stories e Linear
O Linear (time `RAI`, `orca linear`) substitui as GitHub Issues e o GitHub Project #5. Story e roadmap novos têm card antes da implementação. **A mudança do proprietário prevalece.** O `@devops` atualiza a descrição e o estado do card Linear correspondente quando publicar uma story marcada como Done por PR mesclada; comentários só são publicados se forem necessários (casos raros, com a confirmação do proprietário).

## 3. O que conta como pronto
### Validação pelo CI e revisão do `@qa`

- O CI do GitHub Actions valida; check vermelho volta ao `@dev` e nunca é afrouxado.
- O Codex, como `@qa`, revisa todo PR com código, testes ou workflows antes do merge e de novo após correção; PR só de documentação entra com CI verde. Sem cota, um worker Claude novo é o `@qa` e declara que não foi o Codex.
- O `@qa` não roda de novo lint, typecheck nem a suíte. Dá veredito e nota 0-10; **mínimo 8,0 para o merge**. `FAIL` bloqueia o merge e volta ao `@dev`; `CONCERNS` vira card.
- Gates locais: `npm run lint`, `typecheck`, `test`, `validate:localization`, `validate:version`, `validate:port-denylist`, `review:static` (o `@dev` testa o que tocou; o CI decide). Atualize checklist e file list da story.
- Mudança visível: teste visual no navegador do Orca (desktop e 390×844) antes do PR.
- Mudança visível ao usuário entra no changelog público do estágio no mesmo PR; changelogs públicos não citam issues (GitHub ou Linear) nem PRs. Documentação, story e handoff em en e pt-BR.

### Documentação conferida em todo PR
Todo PR confere os documentos ligados aos arquivos alterados, atualiza no mesmo PR e declara no corpo o que conferiu e atualizou, ou "nada a atualizar" com o motivo. O `@dev` declara, o `@qa` verifica, o `@devops` não abre PR sem isso.

### O que conta como documentação
| Tipo | Exemplos |
|---|---|
| Apresentação e uso | `README.md`, manual, guias, instaladores, capturas |
| Novidades e ajuda | changelogs, página de Comandos, mensagens do painel e chat |
| Desenvolvimento | guias, CI/CD, arquitetura, contratos, `.env*.example` |
| Planejamento e estado | roadmap, stories, gates, `current-state`, handoffs, cards |
| Regras | `AGENTS.md`, `CLAUDE.md`, agentes, decisões |

Registro histórico não se reescreve; só se escreve o verificado; comentário tornado falso se corrige no mesmo PR.

## 4. Merge e autorizações
- O `@devops` faz merge de PR de trabalho com CI verde, veredito do `@qa` que não seja `FAIL` e nota >= 8,0 (PR com código) e teste visual (mudança visível). A autorização é permanente e vale quando repassada pelo orquestrador; não cobre afrouxar permissões.
- Exigem OK do proprietário: PR de terceiros, tag, release, bumps a partir de `rc`, apagar dados, branches ou volumes, credenciais e escrita fora do projeto.

## 5. Proibições
- **Nunca** URL de sessão do Claude em commit, PR, issue, documento, log ou memória (repositório público); antes de enviar, `grep -n "claude.ai/"` no diff e no texto. `Co-Authored-By: Claude <modelo> <noreply@anthropic.com>` é permitido.
- `push --force`, `reset --hard`, `clean -f`, `--no-verify`; ler ou publicar segredos; mexer em volumes, containers ou dados ativos; SQLite ou mock de Prisma como prova de banco.
- Nesta máquina: sem contas pessoais nem lives (a autorização do canal de teste OBS está revogada aqui); só dados fictícios.
- Erro ao usuário é genérico com `referenceId`; sem dados sensíveis em logs.
- Revisão estática: só OpenGrep (`npm run review:static`). A branch `legacy` não existe.
- **Guarda-corpo versionado: desligado**; a divisão de papéis é regra escrita. Não mude `.claude/settings.json`, hooks ou agentes sem o proprietário.

## 6. Orca, cota e memória
- Uma worktree por card de código, até 3 workers, um escritor por arquivo, um recurso exclusivo por vez; fora do Orca, um agente de escrita por vez.
- Cota baixa: não abra trabalho novo; comite, abra o PR e grave o ponto de parada no handoff.
- O Orion mantém memória e handoff no repositório privado de memória (push pelo `@devops`); `.claude/agent-memory/**` é versionada, sem segredos.
- Modelos: [`agent-models.yaml`](docs/process/agent-models.yaml) define plataforma, modelo, effort, reserva e a variação `complexo` de cada papel. Complexo = arquitetura que atravessa vários módulos, desenho de segurança do estado financeiro, refatoração grande e arriscada, análise de segurança crítica ou depuração que já falhou duas vezes; o orquestrador decide e registra o motivo. O orquestrador dispara cada papel com eles, sem escolher outro; só o proprietário altera o arquivo. Nas plataformas sem definição nativa, o worker recebe o caminho `.aiox-core/development/agents/<papel>.md`. Fable está proibido. Próxima verificação de modelos novos: 2027-03-23.
- O modelo dos agentes aparece na resposta só ao disparar ou acompanhar agentes. Perguntas ao proprietário em pop-up, em português; workers perguntam ao coordenador.

## 7. Onde está o detalhe
- Antes de abrir, revisar ou mesclar PR: [review-and-merge](docs/process/review-and-merge.md)
- Antes de changelog ou bump: [releases-and-changelogs](docs/process/releases-and-changelogs.md)
- Antes de disparar agentes, usar Docker ou atualizar o AIOX: [agent-operations](docs/process/agent-operations.md)
- Pesquisa, UX, banco, erros, stack: [engineering](docs/process/engineering.md)
- Cards e decisões: [linear-tracking](docs/process/linear-tracking.md)

<!-- AIOX-MANAGED-START: core -->
## Core Rules

1. Siga a Constitution em `.aiox-core/constitution.md`
2. Priorize `CLI First -> Observability Second -> UI Third`
3. Trabalhe por stories em `docs/stories/`
4. Nao invente requisitos fora dos artefatos existentes
5. Documentacao e obrigatoria: atualize os documentos afetados em ingles e pt-BR no mesmo incremento; uma story ou PR nao esta concluida sem ambas as versoes equivalentes e verificadas
<!-- AIOX-MANAGED-END: core -->
<!-- AIOX-MANAGED-START: quality -->
## Quality Gates

- Rode `npm run lint`
- Rode `npm run typecheck`
- Rode `npm test`
- Atualize checklist e file list da story antes de concluir
- Confirme que README, stories, integracoes, changelog e demais documentos afetados estao sincronizados em ingles e pt-BR antes de concluir story ou PR
<!-- AIOX-MANAGED-END: quality -->
<!-- AIOX-MANAGED-START: codebase -->
## Project Map

- Core framework: `.aiox-core/`
- CLI entrypoints: `bin/`
- Shared packages: `packages/`
- Tests: `tests/`
- Docs: `docs/`
<!-- AIOX-MANAGED-END: codebase -->
<!-- AIOX-MANAGED-START: commands -->
## Common Commands

- `npm run sync:ide`
- `npm run sync:ide:check`
- `npm run sync:skills:codex`
- `npm run sync:skills:claude` (gera as skills e comandos dos agentes AIOX para o Claude Code em `.claude/`)
- `npm run sync:skills:codex:global` (opcional; neste repo o padrao e local-first)
- `npm run validate:structure`
- `npm run validate:agents`
<!-- AIOX-MANAGED-END: commands -->
<!-- AIOX-MANAGED-START: shortcuts -->
## Agent Shortcuts (CLI and IDE)

Use as mesmas personas no CLI e na IDE:
1. Use `/skills` e selecione `aiox-<agent-id>` vindo de `.codex/skills` (ex.: `aiox-architect`)
2. Se preferir, use os atalhos abaixo (`@architect`, `/architect`, etc.)

No CLI, os atalhos podem ser digitados como slash commands. Na IDE, selecione a skill correspondente ou mencione explicitamente a persona na conversa. Em ambos os casos, consulte a definicao local abaixo e preserve seu escopo de autorizacao.

Interprete os atalhos abaixo carregando o arquivo correspondente em `.aiox-core/development/agents/` (fallback: `.codex/agents/`), renderize o greeting via `generate-greeting.js` e assuma a persona ate `*exit`:

- `@architect`, `/architect`, `/architect.md` -> `.aiox-core/development/agents/architect.md`
- `@dev`, `/dev`, `/dev.md` -> `.aiox-core/development/agents/dev.md`
- `@qa`, `/qa`, `/qa.md` -> `.aiox-core/development/agents/qa.md`
- `@pm`, `/pm`, `/pm.md` -> `.aiox-core/development/agents/pm.md`
- `@po`, `/po`, `/po.md` -> `.aiox-core/development/agents/po.md`
- `@sm`, `/sm`, `/sm.md` -> `.aiox-core/development/agents/sm.md`
- `@analyst`, `/analyst`, `/analyst.md` -> `.aiox-core/development/agents/analyst.md`
- `@devops`, `/devops`, `/devops.md` -> `.aiox-core/development/agents/devops.md`
- `@data-engineer`, `/data-engineer`, `/data-engineer.md` -> `.aiox-core/development/agents/data-engineer.md`
- `@ux-design-expert`, `/ux-design-expert`, `/ux-design-expert.md` -> `.aiox-core/development/agents/ux-design-expert.md`
- `@squad-creator`, `/squad-creator`, `/squad-creator.md` -> `.aiox-core/development/agents/squad-creator.md`
- `@aiox-master`, `/aiox-master`, `/aiox-master.md` -> `.aiox-core/development/agents/aiox-master.md`
<!-- AIOX-MANAGED-END: shortcuts -->
