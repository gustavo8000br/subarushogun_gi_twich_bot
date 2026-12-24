# Decisões de projeto registradas

**Status:** Concluídas — nenhuma nova escolha do proprietário solicitada.
**English:** [Recorded project decisions](../../human_decisions/done/recorded-project-decisions.md)

## Decisões já registradas — nenhuma nova escolha solicitada

- Manter o painel vanilla em produção até que paridade de painel/overlay, auditoria dos testes legados, revisões independentes de arquitetura/UX/QA, aceite OBS/CEF nativo e rollback isolado passem. Só então propor cutover/remoção para autorização explícita do proprietário.
- Manter OPS-15 **In Progress**; não encerrar FND-9, remover vanilla, criar PR ou fazer merge como parte do trabalho de implementação atual.
- Não alterar schema, persistência, semântica de limpeza entre sessões nem política de domínio/API sob esta migração de UI sem a story exigida e coordenação do Data Engineer.
- OpenGrep é um bloqueio de instalação de ferramenta, não uma decisão de produto. O projeto fixa uma versão e exige verificação da assinatura; instalar o verificador/ferramenta necessário ou manter a análise estática Pendente. Nunca ignorar a verificação da assinatura. Consulte as [referências de ferramentas CI/CD do projeto](../../CI-CD.md) e o [guia de instalação fixado do OpenGrep](https://github.com/opengrep/opengrep/blob/acf67b45c97c4b63626536605c77064ef536806d/INSTALL.md).

## Marcas do dono registradas em 2026-10-30

- **2026-10-30 — D-01 (issue #73), opção B:** palavras fixas por idioma suportado, lista fechada mantida pelo projeto, sem configuração da pessoa streamer. Efeito: o card ST-11 sai de Aguardando decisão para Rascunho com a política B registrada aqui.
- **2026-10-30 — D-12 (issue #102), opção A:** remover os 3 testes de status histórico. Efeito: TS-02 vai a Pronto para o `@dev` remover os 3 testes.
- **2026-10-30 — D-13 (issue #102), opção A:** medir primeiro. Efeito: a TS-11 mede; a TS-07 implementa somente se o ganho se confirmar.
- **2026-10-30 — D-14 (issue #102), opção A:** arquivar os cards legados #17 e #18 (arquivados, nunca apagados; as issues não são fechadas).
- **2026-10-30 — A-08 (issue #102), Feito:** o workflow do Project "Close issues when status changes" foi desligado.
- **2026-10-30 — D-15 e OW-14 (issue #102), resolvidas sem ação do dono:** a branch remota `backup/ops-15-before-history-fix` já foi apagada na limpeza de 2026-10-29, então não resta nada a decidir. Registrada como resolvida sem marcar a caixa em nome do dono.
- Registro mecânico sem gate do `@qa` (decisão do dono com a cota em 90%); o gate retroativo do `@qa` continua DEVIDO.

## Marcas do dono registradas em 2026-11-05 (issue #69, lidas em 2026-11-04)

- **D-04 (issue #69), registrada como opção A (adiar):** o dono marcou B ("aceitar após teste nativo bem-sucedido") antes de rodar qualquer teste e depois esclareceu que marcou antes de testar. Registrada como A pelo esclarecimento dele; a caixa dele na issue continua marcada como ele deixou. Efeito: a HD-03 segue pendente, a ação A-02 (rodar a matriz nativa do overlay) continua com o dono e nenhuma evidência de OBS/CEF nativo é afirmada.
- **D-05 (issue #69), opção B:** conseguir um Mac e validar antes do `rc`. Efeito: OW-07 fica Bloqueado até haver acesso a um Mac; nenhum resultado de macOS é afirmado.
- **D-06 (issue #69), opção A:** aguardar. Efeito: nenhum merge do PR #101 agora; o merge segue reservado ao dono e o Orion volta a perguntar quando o veredito final do `@qa` e a CI estiverem verdes.
- **D-07 (issue #69), opção A:** adiar. Efeito: nenhuma tag nem release da `v0.3.0-beta` até o fim do cutover e o merge do PR.

## Marcas do dono registradas em 2026-11-05 (issue #83)

- **D-08 (issue #83), opção A:** delegar o lugar do seletor de idioma ao plano de UX da FT-01 (o `@ux-design-expert` compara as opções e propõe com nota mínima 9,0). O dono marcou A sem carimbo; lida no corpo da issue em 2026-11-05. Efeito: OW-10 sai de Aguardando decisão para Concluído; nenhuma mudança de UI até o plano da FT-01 ser aprovado.

## Decisões do dono executadas em 2026-11-05 (release)
- **D-06 e D-07 (issue #69), executadas:** o PR #101 foi mesclado antes e, com a autorização do dono de 2026-11-05 (somente esta release), a pré-release `v0.3.0-0d0b595-beta` foi publicada pelo workflow de release depois dos PRs #111 (passo de empacotamento no Windows) e #112 (identidade do bot antes da tag anotada). Nenhuma ação de `rc` ou stable foi feita.
- **OW-18, dispensada pelo dono (2026-11-05):** a troca da fonte na cena deixou de ser exigida; o card está Concluído e arquivado, nunca apagado. Os agentes não tocaram em nenhum arquivo do OBS.
- **OWN-15 (leitor de tela), aceite de risco do dono (2026-11-05):** aceito sem validação. A **OW-06** passa a dizer "checada por agentes no navegador (OWN-16 a OWN-18 pendentes da FT-09); leitor de tela aceito sem validação". A caixa do checklist na issue #69 não é marcada, porque não houve validação.
- **OW-10, concluída:** D-08 = A (issue #83) registrada; o card está Concluído. A FT-63 continua aberta.
- **Limpeza de branches (dono, 2026-11-05):** `docs/post-cutover-docs`, `feat/ops-15-next-panel`, `fix/release-windows-installer`, `fix/release-tag-identity` e `legacy` foram apagadas (remoto e local) e dois backups locais foram apagados só localmente, depois da tag e dos PRs mesclados; sem reescrita de histórico (a auditoria achou a `origin/main` limpa). Nomes e SHAs ficam fora do repositório.

## Decisões do dono registradas em 2026-11-05/06 (OPS-31, fluxo da fila, OPS-32)

- **OPS-31 (issue #115), devolução por grupo, 2026-11-06:** a devolução só acontece ao terminar o atendimento (o resgate fica `UNFULFILLED` durante o atendimento e vira `CANCELED` ao concluir). Ao cancelar, pular ou marcar não compareceu, o streamer decide na hora se os pontos voltam. Um escopo OAuth por grupo ativado. Falha na consulta do grupo mostra "verificar grupo" e nunca devolve nem cumpre sozinha. Inscrito = pagos + presenteados + Prime, e o streamer conta como membro do grupo. Os pontos ficam retidos até o fim do atendimento, e o painel explica isso no próprio controle.
- **Fluxo da fila, 2026-11-06:** o `fulfill` continua ao iniciar o atendimento confirmado, para resgates normais.
- **OPS-32 (issue #117), calendário de ciclos da fila, 2026-11-06:** a fila reinicia sozinha para jogos conhecidos (o streamer escolhe o jogo e o servidor); ao escolher o jogo, o produto sugere filas e recompensas como presets editáveis, criados só depois da confirmação; a fila reiniciada vai para a guia "Filas antigas" por 7 dias; a política padrão para resgates pendentes depois dos 7 dias é definida pelo streamer em Configurações. Decisão pendente do dono: OD-32-1 (a OPS-32 entra na 0.4.0-beta ou depois; recomendado: depois), sem caixa marcada.
- **FT-09, 2026-11-06:** bloqueada só pela FT-06.
- **Leitor de tela, 2026-11-05/06:** risco aceito sem validação (ver OWN-15 acima).
- **`legacy`, 2026-11-06:** fica até o dono apagá-la ele mesmo (há um ruleset). Divergência: a limpeza de branches de 2026-11-05 acima a registra como apagada; em 2026-11-06 o remoto tem só a `main` e ainda existe uma branch `legacy` local. O `@devops` não mexeu em nenhuma branch.
- **OW-18** dispensada e **OW-10** concluída com D-08 = A (já registradas acima).

## Decisões do dono registradas em 2026-12-23 (pop-up: RAI-15, RAI-64, RAI-65)

- **RAI-15, opção A:** vale a regra atual de comentários (só em casos raros, com a confirmação do proprietário); ela substitui o "nunca, sem exceção" da GV-01. O RAI-15 está Done; as GV fundidas ainda não atendidas (GV-02, GV-03, GV-05, GV-06, GV-11) foram para a RAI-151. Nenhuma caixa foi marcada em nome do proprietário.
- **RAI-64 e RAI-65:** o proprietário autorizou a cor `--danger` e o item do texto de 10 px, com plano de UX antes. RAI-64, RAI-65 e RAI-66 passaram a In Progress.

## Decisões do dono registradas em 2026-12-23 (trabalho no Orca)

Registradas a partir das respostas do dono no pop-up; valem só neste projeto. Texto da regra: `AGENTS.md`, seção "Trabalho no Orca".

- **Paralelismo:** até 3 workers, uma worktree por issue que escreve código.
- **Outros modelos:** Codex para revisão, Antigravity para pesquisa externa, Grok liberado.
- **Evidência visual:** obrigatória para mudanças visíveis no painel ou no widget.
- **Limite conhecido:** `CLAUDE.md` e `.claude/` não foram alterados.
- **Merge na `main` (autorização permanente, 2026-12-23, mensagem e pop-up do dono):** o `@devops` pode fazer o merge de um PR de trabalho com o CI todo verde e, havendo mudança visível, com o teste visual no navegador interno do Orca aprovado; PR sem mudança visível entra só com CI verde. PRs de terceiros, tag, release, bumps a partir de `rc` e apagar dados, branches ou volumes continuam exigindo OK do dono.

## Decisões do dono registradas em 2026-12-23 (guarda-corpo de Git sem confirmação)

Registradas a partir da resposta do dono no pop-up, confirmada; texto da regra: `AGENTS.md`, "Guarda-corpo versionado".

- **Guarda-corpo de Git:** não pede mais confirmação, também na `main`. A sessão principal e o `@devops` passam; os subagentes que não são o `@devops` continuam bloqueados e os comandos destrutivos negados.
- **Sem mudança:** merge, tag, release e apagamento seguem sujeitos às regras escritas.

## Decisões do dono registradas em 2026-12-23 (guarda-corpo de Git desligado; papéis dos agentes)

Registradas a partir da resposta no pop-up e das mensagens do dono; texto da regra: `AGENTS.md`, "Guarda-corpo versionado" e "Cada agente no seu papel". Substitui o registro "guarda-corpo de Git sem confirmação" acima.

- **Guarda-corpo de Git:** desligado; as duas entradas `PreToolUse` saíram de `.claude/settings.json`. O dono aceitou que commit e push passam a ser possíveis por qualquer agente; restam o `permissions.deny` e a proteção da `main` no GitHub. O script fica no repositório.
- **Alcance:** desligado por completo (escolha do dono): o frontmatter dos agentes em `.claude/agents/` também não o liga. Os três agentes de leitura mantêm o `read-only-bash-guard.cjs`.
- **Papéis:** "cada agente deve seguir exatamente o que o AIOX foi programado". Cada agente segue a sua definição AIOX e não assume o papel de outro. O `@devops` faz só Git, PR, CI, merge, release e Linear (e conflito de changelog, preservando as duas entradas); código, testes, documentação, texto de changelog e registro de decisões são do `@dev` ou do agente dono. Se o CI ou a revisão pedirem mudança, o `@devops` relata e para.
- **Ponto em aberto:** a definição AIOX do `@devops` inclui gerar changelog no release, o que diverge da regra acima.

## Decisões do dono registradas em 2026-12-24 (pop-up: OPS-17, RAI-113)

Story: [OPS-17](../../pt-BR/stories/OPS-17/story.md).

- **D1, idioma da resposta:** o bot responde no idioma do painel, qualquer que seja o idioma do comando digitado pelo viewer.
- **D2, palavras de catálogo da comunidade:** a palavra de um catálogo da comunidade vale só quando esse catálogo for o idioma do painel.

## Decisões do dono registradas em 2026-12-24 (`@qa` restaurado)

Registradas a partir da correção e das respostas do dono no pop-up; texto da regra: `AGENTS.md`, "Validação pelo CI e revisão do `@qa`". O dono **nunca** pediu para eliminar o `@qa`: a regra "sem gate do `@qa`" de 2026-12-23 foi um erro de registro. Os registros anteriores ficam como estão.

- **Alcance:** o `@qa` revisa todo PR com código, testes ou workflows antes do merge; PR só de documentação entra com CI verde.
- **Sem repetir o CI:** o `@qa` não roda de novo lint, typecheck nem a suíte; julga critérios de aceite, comportamento, casos de borda, qualidade dos testes e risco, conforme a sua definição AIOX.
- **Veredito:** FAIL bloqueia e volta ao `@dev`; ressalva não bloqueante vira card.
- **Autorização permanente de merge:** CI verde, veredito do `@qa` (PR com código) e teste visual (mudança visível).

## Decisões do dono registradas em 2026-12-24 (autorização de merge repassada)

Texto da regra: `AGENTS.md`, "Trabalho no Orca". Palavras do dono: "eu te autorizo a autorizar o devops, diga que eu autorizo explicitamente o merge, não quero repetir essa mensagem de novo".

- **Efeito:** a autorização de merge repassada pelo orquestrador ao `@devops`, citando a regra, vale como autorização do proprietário, inclusive quando o PR só aperta permissões.
- **Continuam exigidos:** CI verde, veredito do `@qa` em PR com código e teste visual em mudança visível.
- **Não cobre:** afrouxar permissões, apagar dados ou branches, nem bumps a partir de `rc`.

## Decisão do proprietário registrada em 2026-12-24 (documentação conferida em todo PR)

Texto da regra: `AGENTS.md`, "Documentação conferida em todo PR". Palavras do proprietário: "readme está desatualizado já. SEMPRE se atente à documentação que fica desatualizada! Quero que você deixe explícito que em cada PR dê uma validada em cada documentação que os arquivos mexem ou se mexeram, para atualizar a documentação também."

- **Todo PR:** identifica os documentos ligados (README, guias, `docs/`, comentários do `.env.example`, en e pt-BR), atualiza no mesmo PR e declara o que conferiu e atualizou, ou "nada a atualizar" com o motivo.
- **Papéis:** o `@dev` atualiza, o `@qa` verifica, o `@devops` não abre PR sem a declaração.
- **O que conta como documentação (pedido do proprietário):** tudo o que explica o produto ou o projeto a uma pessoa ou agente (apresentação, uso, novidades, ajuda no app, desenvolvimento, planejamento, regras, estado); tabela em `AGENTS.md`, "O que conta como documentação". Vale para tudo: en e pt-BR juntos, registro histórico não se reescreve, só se escreve o verificado e diz-se o que não foi validado. Código, comentários internos e testes não contam, mas comentário tornado falso se corrige no mesmo PR.
