# Hooks do Claude Code neste repositório (estado real, 2026-12-23)

Este arquivo descreve **só o que existe e o que está ligado** no SubaruShogun
Twitch Bot. Os hooks Python do template do framework não existem aqui e não
são documentados.
Regras normativas: `AGENTS.md` ("Git e commits", "Guarda-corpo versionado",
"Limite dos hooks", "`permissionMode: bypassPermissions` mantido").

## Arquivos nesta pasta

| Arquivo | Papel | Ligado onde |
|---|---|---|
| `git-authority-guard.cjs` | Autoridade de Git/GitHub e escrita dos arquivos de governança | **Desligado por completo** desde 2026-12-23: nem `.claude/settings.json` nem `.claude/agents/` o ligam |
| `read-only-bash-guard.cjs` | Allowlist de `Bash` somente leitura | Frontmatter de `aiox-search` (`--role=search`), `aiox-grep` (`--role=grep`) e `aiox-audit` (`--role=audit`) |
| `lib/shell-words.cjs` | Tokenizador de comandos usado pelos dois hooks acima | Biblioteca, sem registro próprio |
| `enforce-git-push-authority.cjs` | Cópia do template do framework | **Não está ligado** aqui; o frontmatter dos agentes não o referencia (um teste de contrato garante) |
| `synapse-engine.cjs`, `synapse-wrapper.cjs`, `precompact-wrapper.cjs` | Hooks do template do framework (contexto SYNAPSE e digest de compactação) | **Não estão registrados** em `.claude/settings.json` |

## Guarda-corpo desligado (proprietário, 2026-12-23)

`.claude/settings.json` não registra nenhum hook: as duas entradas `PreToolUse`
do `git-authority-guard.cjs` (`Bash`/escrita e Linear) foram retiradas. Commit,
push e escrita nos arquivos de governança passam a ser tecnicamente possíveis a
qualquer agente; a divisão de papéis (só o `@devops` faz Git e escreve no
Linear) continua como regra escrita no `AGENTS.md`. Continuam o
`permissions.deny` para força, `reset --hard`, `clean -f`, `filter-branch`,
`gh repo delete`, `gh release delete` e leituras de `.env*`, `runtime-secrets/`,
`backups/`, `data/`, `*.pem`, `*.key`, a proteção da `main` no GitHub e o CI.

### Alcance e limites do `permissions.deny` (2026-12-24)

As regras de `Bash` casam o texto do comando; `*` casa qualquer texto, com
espaços, em qualquer posição ([documentação](https://code.claude.com/docs/en/permissions)).
Cobrem, em qualquer posição dos argumentos: `git push` com `--force*` (inclui
`--force-with-lease=…`), `-f*`, `-uf`, `--mirror`, `--no-verify` e refspec `+ref`;
`git reset --hard`; `git clean` com `--force`, `-f*` e os grupos `-df`, `-xf`,
`-Xf`, `-qf`, `-dxf`, `-xdf`, `-dXf`, `-Xdf`; `--no-verify` em `commit`, `merge`,
`rebase` e `am`; `git commit -n…` logo após `commit`. O `deny` vale em cada parte
de comando composto e após atribuições de variável (`X=1 git push …`).

**Não coberto** (a própria documentação diz que a regra não é fronteira de segurança):

- opção global antes do subcomando (`git -C dir push --force`, `git -c k=v push -f`);
- flag entre aspas, abreviada (`--forc`, `--no-ver`), em variável ou em outra
  combinação curta (`-vuf`, `-idf`);
- `git commit -m x -n` (o `-n` só é barrado logo após `commit`, para não barrar mensagens);
- alias, `sh -c`, script, `GIT_CONFIG_*` e configuração (`remote.*.mirror`, `core.hooksPath`);
- remoção de ref remota por `git push --delete` ou `:ref`.

**Falso positivo conhecido:** mensagem de commit ou merge que contenha
` --no-verify` é negada; use `git commit -F <arquivo>`. Teste:
`tests/unit/claude-governance-contract.test.js`.

### Leitura de segredos pelo terminal (2026-12-24, RAI-165)

Além das regras `Read(...)`, há regras `Bash(...)` para `cat`, `less`, `more`,
`head`, `tail`, `xxd`, `strings`, `base64`, `grep`, `rg`, `sed`, `awk`, `cp`,
`git show` e `git diff` sobre `.env`, `.env.local`, `.env.product.local`,
`runtime-secrets/`, `*.pem` e `*.key`. `.env.example` e `.env.product.example`
continuam liberados, assim como `cp .env.example .env` (em `cp` só a origem é
barrada).

**Não coberto** (a regra casa o texto do comando e
[não é fronteira de segurança](https://code.claude.com/docs/en/permissions#what-a-bash-rule-doesnt-match)):

- outros comandos (`python`, `node`, `jq`, `cut`, `sort`, `diff`, `source`, `.`,
  `tar`, `zip`, `mv`, `scp`, `docker`, `env`, `printenv`, `git cat-file`, `git grep`, `git log -p`);
- outra forma de chamar (`/bin/cat`, `sh -c`, script, alias, `git -C dir show`,
  `git --no-pager diff`);
- caminho entre aspas, com glob (`cat .en*`), em variável ou por link;
- busca recursiva sem citar o arquivo (`grep -r x .`) ou `cd runtime-secrets && cat db`;
- outros nomes (`.env.production`, `backups/`, `data/`); em `grep`/`rg`/`sed`/`awk`,
  `*.pem` e `*.key` só como último argumento.

Para proteção no sistema operacional seria preciso o sandbox do Claude Code.
**Falsos positivos conhecidos:** `grep runtime-secrets/ docs`, `cat > .env`
e `sed -i … .env` são negados; para escrever, use a ferramenta de edição.

Nenhum agente em `.claude/agents/` o liga no frontmatter. Os três agentes de
leitura mantêm o `read-only-bash-guard.cjs`. Para religar, devolva a
`.claude/settings.json` as duas entradas `PreToolUse` com o comando
`node "$CLAUDE_PROJECT_DIR/.claude/hooks/git-authority-guard.cjs"`, matchers
`Bash|Write|Edit|MultiEdit|NotebookEdit` e `mcp__.*[Ll][Ii][Nn][Ee][Aa][Rr].*`,
e a mesma entrada (matcher `Bash`) ao frontmatter dos agentes.

As seções abaixo descrevem o que o script faz **quando ligado**.

## `git-authority-guard.cjs`: classes e decisões

Identidade: o tipo do subagente que o harness grava na entrada do hook
(`agent_type`); sem ele, a sessão principal, que vale como `@devops` somente se
`AIOX_ACTIVE_AGENT` estiver no ambiente do processo do Claude Code. Prefixo
digitado no comando é ignorado de propósito.

**Negar por padrão para quem não é o `@devops`:** só passa o que está na
allowlist de leitura de Git/GitHub.

**O guarda-corpo não pede confirmação desde 2026-12-23 (decisão do
proprietário), também na `main`:** a sessão principal e o `aiox-devops` passam;
os demais subagentes continuam bloqueados e as classes D e E são negadas a
todos. Merge, tag, release e apagamento seguem sujeitos às regras escritas do
`AGENTS.md`.

| Classe | O que cobre | `aiox-devops` | Sessão principal | Outros subagentes |
|---|---|---|---|---|
| A | Publicação remota (push, escrita de PR/issue, `gh api` de escrita) | permitido | permitido | nega |
| B | Escrita no histórico/estado local (add, commit, stash, fetch, ...) | permitido | permitido | nega |
| C | Reservado ao dono (merge em `main`, tag, release, apagar, comentário raro, alvo de push montado em tempo de execução) | permitido | permitido | nega |
| D | Destruição ou contorno (force, `reset --hard`, `--no-verify` e abreviações, alias, `GIT_CONFIG_*`, `--config-env`, config que executa programa) | nega | nega | nega |
| E | Verbo montado em tempo de execução | nega | nega | nega |
| U | Fora da allowlist de leitura (verbo `git`/grupo `gh` desconhecido, `gh api graphql` de consulta) | permitido | permitido | nega |
| G | Escrita nos arquivos de governança pelo shell (`sed -i`, `tee`, redirecionamento, interpretador) | permitido | permitido | nega |

Escrita com as ferramentas `Write`/`Edit` em `.claude/settings.json`,
`.claude/settings.local.json`, `.claude/hooks/**` e `.claude/agents/**` passa
na sessão principal e no `aiox-devops` e é negada aos demais subagentes.

**`orca linear`** (issues e quadro, desde 2026-12-23) usa as mesmas classes: leituras (`issue`, `search`, `list`, `list-issues`, `view`, `team`, `project list`, `--help`) passam para todos; escritas em card (`save-issue`, `create`, `status`, `assignee`, `priority`, `estimate`, `due-date`, `label`, `relation`, `attach`) são A; `comment` e `connect` são C; subcomando desconhecido é U; montado em tempo de execução é E.

**Linear sem a CLI** (desde 2026-12-23), com as mesmas classes:

- Ferramentas MCP cujo nome cita Linear (`mcp__*linear*`): `get`, `list`, `search`, `read`, `fetch`, `find`, `view` e `extract` são leitura; comentário, `delete`, `archive` e autenticação são C; o resto é A.
- HTTP (`curl`, `wget`, `httpie`, `xh`) para `api`, `uploads` ou `mcp.linear.app`: `mutation` é A (C se comenta, exclui ou arquiva); corpo que o hook não lê (stdin, arquivo ausente, `-K`, variável) é A; consulta GraphQL passa. Código inline de interpretador que cita a API é U.

**O que ele não pega:** scripts em arquivo e processos filhos (`node x.mjs`, `npm run`, SDK do Linear); código passado por heredoc a um interpretador; URL montada em variável ou escondida em arquivo de configuração; `mutation` ofuscada (por exemplo escape `\u006d` no JSON); arquivo de corpo reescrito ou com caminho mudado no mesmo comando (`cd`, redirecionamento); outros clientes (PowerShell, `openssl`, `nc`); automação de navegador na interface do Linear; ferramentas MCP cujo nome não cita Linear (por exemplo um executor genérico de gateway); e harnesses que não rodam hooks do Claude Code.

## `read-only-bash-guard.cjs`

Falha fechada: o que não está na allowlist é negado. Além dos comandos de
leitura, nega caminhos fora do repositório (absolutos existentes, `~`, `..`,
links simbólicos), nomes de credencial (`.npmrc`, `.netrc`, `.ssh`, `.config/gh`,
`.git/config`, ...), variáveis (`$VAR`), redirecionamento de entrada e saída, e
opções que executam ou escrevem (`rg --pre`, `sort --compress-program`,
`ugrep --filter`, `file -C`, `git diff --textconv`, ...). O `aiox-audit` pode
rodar somente `npm run <script fixo>`; não há `npx` nem vitest.

## Hook local antigo do dono (`.claude/settings.local.json`)

O arquivo `.claude/settings.local.json` é ignorado pelo Git e pertence ao dono.
Hoje ele liga a cópia de template
`.aiox-core/infrastructure/templates/grok-hooks/enforce-git-push-authority.cjs`
em `PreToolUse` (matcher `Bash|run_terminal_command`) e o
`synapse-wrapper.cjs` do mesmo diretório em `UserPromptSubmit`.

O que o hook antigo aceita e recusa:

- Casa expressões regulares com o **texto** do comando: recusa qualquer comando
  cujo texto contenha `git push`, `gh pr create`, `gh pr merge`, escrita de PR
  pela API ou mutação GraphQL de PR, mesmo dentro de `echo`, heredoc ou `python3`
  que só edita um arquivo.
- Libera quando o agente ativo resolve para `devops` por variável de ambiente,
  por prefixo `AIOX_ACTIVE_AGENT=devops` no próprio comando ou por arquivos-ponte
  (`.aiox/active-agent*`). A identidade é cooperativa: qualquer processo do
  espaço de trabalho a define.
- Onde existir, é o único hook de Git na sessão principal; o
  `git-authority-guard.cjs` está desligado.

Retirar ou trocar esse hook é decisão e passo do dono; nenhum agente edita o
`settings.local.json`. Enquanto ele existir, escreva textos que contenham esses
verbos com `Write`/`Edit`, nunca por heredoc.

## Limite dos hooks

Os hooks leem o texto do comando. Processos filhos (`npm run`, `npx`, `node`,
interpretadores, `vitest`, `eslint`) executam código que o hook não enxerga.
Credenciais, proteção de branch e o CI no PR são a barreira real.
Resíduos aceitos (auditoria 2026-11-14): o corpo de um heredoc é lido linha a
linha como se fosse comando; `Read`, `Grep` e `Glob` dos agentes de leitura não
passam pela allowlist de `Bash`; e `gh api graphql` somente leitura cai na
classe U.

## `bypassPermissions` e a pendência V-HOOK

Os dez agentes AIOX de escrita usam `permissionMode: bypassPermissions`; os
três agentes de leitura usam `plan`. Desde 2026-12-23 só os agentes de leitura
têm hook `PreToolUse` (o `read-only-bash-guard.cjs`). A prova de que o hook roda
e bloqueia numa sessão real do Claude Code (V-HOOK) **não foi obtida nesta
instalação**.

## Divergência de configuração

`.aiox-core/core-config.yaml` tem `boundary.frameworkProtection: false` neste
projeto. As regras de negação L1/L2 do framework descritas em `.claude/CLAUDE.md`
**não estão ativas**; a proteção vem de `permissions.deny`, da `main` protegida e
do CI no PR.

## Entrada e saída dos hooks

Entrada em JSON pelo stdin (`tool_name`, `tool_input`, `cwd`, `agent_type` quando
a chamada vem de subagente). Saída: `hookSpecificOutput.permissionDecision` com
`deny` (quando libera, o hook não escreve nada). Código de saída 0 libera ou segue a decisão; 2
bloqueia e mostra o stderr. Mensagens nunca trazem caminhos, usuário ou host.

## Testes

- `tests/unit/git-authority-guard.test.js`: classificação, decisão por papel,
  processo do hook e o guarda de leitura.
- `tests/unit/claude-governance-contract.test.js`: agentes, fiação, privacidade
  e este contrato.

Para experimentar um comando sem executá-lo, use um script de teste ou o
Vitest; não rode o hook por heredoc com texto de publicação (ver acima).
