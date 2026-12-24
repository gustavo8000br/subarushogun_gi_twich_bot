# OPS-31: decisões do dono sobre as opções de devolução (P-1..P-7)

[English](../../../stories/OPS-31/owner-decisions-manual-refund.md)

Recomendações do `@po` para as [ACs 42-50](story.md) (Draft). Nada está decidido: marque uma caixa por bloco. A primeira opção de cada bloco é a recomendada. Os textos de tela e de chat são exemplos, ainda não entregues.

## Decisões do dono: P-1

**Numa fila de devolução manual, quando você decide se devolve os pontos?**

Exemplo: Tela: você clica em "Concluir" no atendimento da @ana e abre um diálogo "Devolver os pontos de @ana?".

- [ ] **Diálogo ao concluir, com "Decidir depois"** (recomendada). Motivo: decide na hora sem travar a live. Consequência: o que ficar para depois vai para a lista de pendências.
- [ ] **Diálogo ao concluir, sem "Decidir depois"**. Motivo: nada se acumula. Consequência: você precisa responder a cada atendimento, mesmo ocupado.
- [ ] **Sem diálogo; tudo vai para a lista de pendências**. Motivo: não interrompe a live. Consequência: a lista cresce e precisa ser revisada depois.
- [ ] **Botões "Concluir e devolver" e "Concluir sem devolver" na própria linha**. Motivo: um clique só. Consequência: clique errado em "sem devolver" não tem volta.

## Decisões do dono: P-2

**Na fila manual, quando alguém sai sem ser atendido (saiu, foi removido, limpeza da fila), os pontos também esperam a sua decisão?**

Exemplo: Chat: "!fila sair" de @ana, que ainda estava esperando. Os pontos voltam sozinhos ou ficam aguardando você?

- [ ] **Sim, tudo aguarda; nada é automático** (recomendada). Motivo: "manual" significa uma regra só. Consequência: quem saiu só recebe os pontos quando você decidir.
- [ ] **Não: quem não foi atendido recebe de volta sozinho**. Motivo: é o que mais protege o espectador. Consequência: o modo manual vale só para quem foi atendido.
- [ ] **Só a saída do próprio espectador devolve sozinha; o resto aguarda**. Motivo: quem desiste não fica esperando. Consequência: dá para entrar e sair sem custo; são duas regras para lembrar.
- [ ] **Só a limpeza da fila devolve sozinha; o resto aguarda**. Motivo: evita dezenas de pendências de uma vez. Consequência: limpar a fila passa a devolver pontos sem perguntar.

## Decisões do dono: P-3

**Numa fila "não devolve", quem não chegou a ser atendido continua recebendo os pontos de volta, como hoje?**

Exemplo: Tela: você remove da espera a @ana, que nunca foi chamada. Hoje os pontos dela voltam.

- [ ] **Sim; o rótulo diz "não devolve depois do atendimento"** (recomendada). Motivo: não muda o que já funciona. Consequência: o rótulo fica um pouco mais longo.
- [ ] **Não: nunca devolve**. Motivo: é o sentido literal de "não devolve". Consequência: muda o comportamento das filas atuais (contraria a AC 49) e o espectador paga sem ser atendido.
- [ ] **Só devolve quando quem remove é você ou um moderador; se a pessoa sair, não**. Motivo: desistência tem custo. Consequência: muda o comportamento atual do "!fila sair" (AC 49).
- [ ] **Uma chave por fila para ligar ou desligar essas devoluções**. Motivo: cada streamer escolhe. Consequência: mais uma configuração na tela e mais casos para testar.

## Decisões do dono: P-4

**Numa fila manual, o que o espectador lê no chat sobre os pontos?**

Exemplo: Chat (exemplo): "@ana, o streamer vai decidir sobre os seus pontos da fila Boss." e depois "@ana, seus Pontos do Canal foram devolvidos."

- [ ] **Aviso de espera e depois o resultado (devolvido ou não)** (recomendada). Motivo: o espectador sabe o que aconteceu. Consequência: até duas mensagens a mais por atendimento; a chave de avisos da fila desliga.
- [ ] **Só o resultado**. Motivo: menos mensagens no chat. Consequência: enquanto você não decide, o espectador não sabe de nada.
- [ ] **Só quando os pontos forem devolvidos**. Motivo: evita anunciar uma negativa em público. Consequência: quem não recebeu pode continuar esperando.
- [ ] **Nenhuma mensagem sobre pontos**. Motivo: chat limpo. Consequência: dúvidas viram perguntas para você ou para os moderadores.

## Decisões do dono: P-5

**Se você troca a opção de devolução com gente na fila, qual regra vale para quem ainda está esperando?**

Exemplo: Tela: a fila está em "não devolve", @ana espera; você muda para "manual" e salva.

- [ ] **A regra nova** (recomendada). Motivo: o que a tela mostra é o que acontece. Consequência: @ana entrou sob outra regra; o diálogo de salvar mostra quantos são afetados.
- [ ] **A regra de quando a pessoa entrou**. Motivo: respeita o combinado na entrada. Consequência: duas regras convivem na mesma fila e a tela precisa mostrar qual vale para cada um.
- [ ] **Você escolhe no diálogo de salvar**. Motivo: controle caso a caso. Consequência: mais uma pergunta e mais trabalho de desenvolvimento e teste.
- [ ] **Não deixar trocar enquanto houver gente na fila**. Motivo: sem ambiguidade. Consequência: você precisa esvaziar a fila para mudar a opção.

## Decisões do dono: P-6

**Numa fila automática, um membro (ex.: inscrito) é concluído direto, sem você ter iniciado o atendimento. Devolve?**

Exemplo: Tela: @ana (inscrita) foi chamada e você clica em "Concluir" sem clicar em "Iniciar".

- [ ] **Devolve** (recomendada). Motivo: é uma fila automática e o atendimento terminou. Consequência: um "Concluir" clicado por engano devolve os pontos, sem volta. Muda o padrão `wait` que você definiu para a S2 (O-3).
- [ ] **Aguarda a sua decisão (`wait`, padrão atual da S2)**. Motivo: mantém a decisão O-3. Consequência: nasce uma pendência mesmo na fila automática.
- [ ] **Não devolve: os pontos ficam com você**. Motivo: é a regra de hoje. Consequência: o membro foi atendido e não recebe o benefício.
- [ ] **Continua configurável por fila, com "devolver" como padrão**. Motivo: cada streamer ajusta. Consequência: mais uma configuração na tela.

## Decisões do dono: P-7

**A devolução automática no dia 7 das filas antigas (OPS-32) vale para filas manuais e "não devolve"?**

Exemplo: Tela: a fila manual foi reiniciada com 3 pendências em "Filas antigas"; passam 7 dias sem você decidir.

- [ ] **Não; ficam pendentes, a menos que você ligue a devolução** (recomendada). Motivo: respeita quem escolheu não devolver sozinho. Consequência: as pendências podem se acumular; a retenção de dados pessoais precisa ser definida pelo `@architect`.
- [ ] **Sim, devolve no dia 7 com aviso nos dias 5 e 6**. Motivo: nada fica esquecido. Consequência: devolve pontos que você talvez não quisesse devolver.
- [ ] **No dia 7 conclui sem devolver**. Motivo: limpa a lista. Consequência: irreversível: esses pontos nunca mais podem ser devolvidos.
- [ ] **Depende da configuração geral da OPS-32 (devolver, manter ou cumprir), igual para todas as filas**. Motivo: uma regra só. Consequência: a configuração geral pode contrariar a opção escolhida na fila.
