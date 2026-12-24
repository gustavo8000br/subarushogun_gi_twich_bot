# CLAUDE.md

@AGENTS.md

## Só do Claude Code

- Toda pergunta que o proprietário precise responder vai em pop-up (`AskUserQuestion`), em português.
- Dispare cada papel pelo Orca (`worker-start --agent --model --effort`) com os valores de `docs/process/agent-models.yaml`. Subagente só quando o arquivo aponta `claude` com o modelo do frontmatter; sem passar `model`.
- Commits e PRs: `Co-Authored-By: Claude <modelo> <noreply@anthropic.com>` com o modelo que fez o trabalho; nunca URL de sessão.
