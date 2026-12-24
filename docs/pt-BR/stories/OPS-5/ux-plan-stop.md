# OPS-5: plano de UX, opção "Parar" no instalador (RAI-160)

[English](../../../stories/OPS-5/ux-plan-stop.md) · [Story](story.md)

**Autoria:** `@ux-design-expert` (Uma). **Data:** 2026-12-24. **Base:** `6a7eecf`.
**Estado:** plano; nada foi implementado. A story OPS-5 está Done e é histórica: o `@sm` registra este incremento nela antes do `@dev`.
**Evidência:** leitura do código e um projeto Compose descartável no Linux (seção 8). Nenhum teste em Windows, macOS, Twitch ou OBS.
**Revisão independente:** subagente `aiox-ux`, estática: 7,4, 8,2, 8,8 e **9,1/10** após correções; os dois últimos pontos baixos foram incluídos depois da nota.

## 1. Problema e objetivo

O menu tem Instalar / Iniciar, Atualizar e Desinstalar. Para só desligar o bot, a pessoa precisa do Docker Desktop ou de comandos em uma pasta escondida, ou escolhe Desinstalar com receio de perder dados.

Objetivo: parar e voltar pelo mesmo arquivo, com os dados mantidos, em Linux, macOS e Windows.

## 2. Decisões de desenho

| # | Decisão | Motivo |
| --- | --- | --- |
| D1 | Novo item **4) Parar**, depois de Desinstalar. 1, 2, 3 e 0 não mudam. | Quem decorou "3 = Desinstalar" não pode cair em outra ação; guias e roteiros continuam certos. |
| D2 | Voltar é o item **1) Instalar / Iniciar**, sem item novo. | Já é o caminho documentado e já preserva os dados. |
| D3 | Parar pergunta `(s/N)`; Enter cancela. Sem palavra digitada. | Nada é apagado, mas uma live em andamento é interrompida. A palavra digitada fica só para apagar dados. |
| D4 | O texto de Parar nunca usa "remover", "apagar" ou "desinstalar", exceto para dizer que os dados não foram apagados. | Separa Parar de Desinstalar. |
| D5 | Voltar com a mesma versão não baixa nada de novo. | Hoje o item 1 sempre baixa imagens: uma falha no GHCR ou no Docker Hub impediria voltar, mesmo com tudo no computador. |
| D6 | Textos também em espanhol. | O instalador já tem os três idiomas; faltar um mostraria a chave crua no Linux/macOS. |

## 3. Menu

Uma linha, até 78 colunas (cabe em um terminal de 80):

```text
1) Instalar / Iniciar   2) Atualizar   3) Desinstalar   4) Parar   0) Sair
1) Install / Start   2) Update   3) Uninstall   4) Stop   0) Exit
1) Instalar / Iniciar   2) Actualizar   3) Desinstalar   4) Detener   0) Salir
```

No Linux/macOS, a dica de opção inválida passa a `1 / 2 / 3 / 4 / 0`. No Windows, uma opção inválida continua fechando o instalador, como hoje, e devolve o resultado da última ação, igual ao `0`.

## 4. Fluxo de Parar

1. Ler o idioma salvo e verificar o Docker, sem mostrar o texto numerado `[1/4]` (Parar não tem quatro etapas).
   - `docker info` falhou: `docker_not_responding` e `stop_unknown`, erro.
2. Consultar os contêineres **em execução** deste projeto pelo rótulo do Compose.
   - A consulta falhou: `stop_failed`, erro.
   - Nenhum: `stop_not_running`, sucesso. Vale para já parado, desinstalado e nunca instalado.
3. Mostrar `stop_explain` e perguntar `stop_confirm`.
   - Aceitar: pt-BR `s`/`sim`; en `y`/`yes`; es `s`/`si`/`sí`; maiúsculas também.
   - Qualquer outra resposta, Enter ou fim da entrada: `stop_cancelled`, sucesso.
4. Mostrar `stop_progress` e parar (seção 7, A1). Sem `--timeout`: o bot tem 30 s para terminar o que está fazendo.
5. Consultar de novo. Só sem nenhum contêiner em execução mostrar `stop_done`; senão, `stop_failed`, erro.
6. Voltar ao menu, com o resultado logo acima dele.

Parar nunca escreve nem apaga `.env`, `compose.yaml`, `.local`, volumes, redes ou imagens. Não abre o navegador e não pede porta nem idioma do produto. Na primeira abertura sem instalação, o instalador já pergunta o idioma antes do menu; isso não muda.

### O menu continua depois de um erro

Hoje, no Linux/macOS, qualquer ação que falha **fecha o instalador** (`set -e` com a chamada direta no `case` do menu). No Windows, o menu volta nas falhas tratadas, mas uma exceção (por exemplo, ao gravar um arquivo) também fecha o instalador. Com isso, "escolha 4 de novo" seria um beco sem saída.

- Regra: nas três plataformas, o menu volta depois de um erro em qualquer ação.
- Nas três plataformas, sair com `0` ou por fim da entrada devolve o resultado da última ação (1 se falhou). No Linux/macOS isso mantém válidos os testes atuais que esperam saída 1; no Windows é uma mudança, porque hoje o menu sai sempre com 0.
- No Linux/macOS, não usar `acao || ...` nem `if acao`: nessas formas o `sh` ignora o `set -e` dentro da ação, e uma falha ao gravar um arquivo passaria despercebida. Forma testada em `dash` e `bash`: `set +e; ( set -e; acao ); resultado=$?; set -e`. Como a ação roda em subshell, o menu relê o idioma salvo depois dela.
- No Windows, zerar `OperationFailed` antes de cada ação e envolver cada ação do menu em `try/catch`; no `catch`, mostrar a mensagem de falha da ação (`stop_failed` em Parar, `uninstallFailed` em Desinstalar, `failure` nas demais) e marcar a falha.
- `--silent` não muda: sai logo com 0 ou 1.

### Docker fechado

Hoje, com o Docker instalado mas fechado, o Linux/macOS diz "Não foi possível detectar a arquitetura do Docker". É o caso mais comum ao voltar depois de reiniciar o computador, e a mensagem não ajuda. A nova regra vale para todas as ações:

| Situação | Mensagem |
| --- | --- |
| `docker` não existe ou `compose version` falha | a atual, que oferece o guia de instalação |
| `compose version` responde e `docker info` falha | `docker_not_responding` |
| `docker info` responde sem arquitetura | `architecture_unavailable` (mudança: hoje o vazio cai em `architecture_unsupported`, com aspas vazias) |

No Windows PowerShell 5.1, com `$ErrorActionPreference = 'Stop'`, a saída de erro redirecionada de um programa pode virar exceção e cair no `catch`, que oferece instalar o Docker. O `docker info` precisa ser tratado à parte para chegar à mensagem certa (a confirmar no runner Windows; não testado aqui).

## 5. Fluxo de voltar (item 1)

A pergunta "Manter configurações? [S/n]" continua. Com uma instalação existente, a ordem depois dela é esta, **antes de gravar qualquer arquivo**:

1. **Versão.** Se a `IMAGE_TAG` salva é diferente da do instalador e o projeto tem contêineres ou volumes: mostrar `start_other_version` e perguntar `start_other_confirm`. Só um sim explícito (as respostas aceitas em Parar) continua; Enter, fim da entrada ou qualquer outra resposta mostra `start_cancelled` e volta ao menu, com sucesso. Em `--silent`, mostra o texto sem perguntar. Se a consulta de contêineres ou volumes falhar, mostrar `failure` e parar com erro, sem mudar arquivos: falha nunca vale como "não há nada".
2. **Porta.** Se a porta escolhida está ocupada:
   - pelo próprio bot (contêiner `bot` em execução e porta igual à salva): não é erro. Vale também para quem respondeu `n` e repetiu a mesma porta, e para `--silent install`, que hoje recusam a porta do próprio bot;
   - por outro programa, com a porta salva mantida: `start_port_busy`, erro, sem mudar arquivos nem contêineres;
   - por outro programa, ao digitar uma porta: a mensagem atual, que pergunta de novo; em `--silent install --port`, a mesma mensagem e saída 1.
   - Limite no Linux/macOS: sem `nc` nem `lsof`, a porta não pode ser conferida e é tratada como livre, como hoje. Se o `up -d` falhar por isso, aparece `failure` e o banco pode ficar ligado; Parar resolve.
3. **Imagem.** Perguntar ao Docker se a imagem **deste instalador** existe no computador (`docker image inspect` na referência completa). Não usar a `IMAGE_TAG` salva como prova: ela pode ter sido gravada antes de um download que falhou.
   - Existe: mostrar `start_local`, pular a verificação do GHCR e os downloads e ir direto a `up -d`. Se faltar a imagem do banco, o próprio Compose a baixa.
   - Não existe: caminho atual, com download.
4. A `IMAGE_TAG` nova só é gravada quando a imagem já está no computador, como Atualizar já faz. Até lá, os comandos do Compose recebem a versão nova pela variável de ambiente `IMAGE_TAG`, como no `do_update`. Assim a "versão instalada" mostrada no passo 1 é verdadeira depois de uma falha.
5. O fim não muda: espera de saúde, endereço do painel e abertura do navegador.

Na primeira instalação não há passo 1, e o `.env` é gravado antes do download, como hoje: não há versão anterior a preservar, e as escolhas ficam salvas se o download falhar.

**Atualizar** com o bot parado também liga o bot no fim (já é assim); o guia passa a dizer isso.

## 6. Textos

Chaves do `installer.sh`; no `installer.ps1`, a mesma chave em camelCase (`stopExplain`). A chave `stop` do PowerShell já existe e pertence à desinstalação: não reutilizar. Usar só aspas retas: o PowerShell interpreta aspas curvas como delimitador (regressão já registrada na OPS-5).

As quebras de linha abaixo são as do terminal (até 79 colunas). `{A}` = versão instalada, `{B}` = versão do instalador, as duas sem o trecho `@sha256:...`; `{P}` = porta. Nenhum sinal depende só de cor, símbolo ou animação; leitor de tela e terminal simples recebem a mesma informação.

- `start_local` substitui o passo `[2/4]`: no Linux/macOS leva o prefixo `[2/4] `; no Windows, que não numera, vai sem prefixo.
- `docker_not_responding` vale para todas as ações. `stop_unknown` vem logo depois, só em Parar.

### pt-BR

```text
[stop_explain]
Parar desliga o bot e o painel neste computador.
Filas, histórico, conexão com a Twitch e configurações continuam salvos.

Enquanto estiver parado:
- os comandos do chat não respondem e os widgets do OBS não atualizam;
- resgates feitos na Twitch são conferidos quando o bot voltar.

Antes de parar:
- para não receber resgates novos, feche as filas no painel;
- atenda quem já foi chamado: se o prazo acabar com o bot parado, a
  pessoa é marcada como ausente na volta.

[stop_confirm]
Parar agora? (s/N): 

[stop_cancelled]
Nada mudou. O bot continua ligado.

[stop_progress]
Parando o bot e o banco de dados. Pode levar cerca de um minuto...

[stop_done]
Bot parado. Seus dados continuam salvos.
Ele continua parado mesmo depois de reiniciar o computador.
Para voltar, escolha 1) Instalar / Iniciar.

[stop_not_running]
O bot não está ligado neste computador. Nada mudou.
Para ligar, escolha 1) Instalar / Iniciar.

[stop_failed]
Não foi possível confirmar que o bot parou. Seus dados não foram apagados.
Escolha 4) Parar de novo. Se continuar assim, reinicie o Docker e tente
outra vez.

[start_local]
Esta versão já está no computador; não é preciso baixar de novo.

[start_other_version]
Versão instalada: {A}
Versão deste instalador: {B}
O bot vai passar para a versão deste instalador, com os seus dados.
Se ela for mais antiga que a instalada, não continue: use o instalador
mais novo.

[start_other_confirm]
Continuar? (s/N): 

[start_cancelled]
Nada mudou.

[start_port_busy]
Outro programa está usando a porta {P}. O bot não foi ligado e nada mudou.
Feche esse programa e escolha 1) de novo.
Para usar outra porta, escolha 1), responda n em "Manter configurações?" e
atualize o endereço de callback na Twitch.

[docker_not_responding]
O Docker está instalado, mas não respondeu.
Abra o Docker Desktop, espere ele ficar pronto e tente de novo.
No Linux, inicie o serviço do Docker e confira se o seu usuário pode usá-lo.

[stop_unknown]
Não foi possível verificar se o bot está ligado.
Se o Docker estava fechado, o bot pode voltar sozinho quando ele abrir.
Para mantê-lo parado, abra o Docker e escolha 4) Parar.
```

### en

```text
[stop_explain]
Stopping turns off the bot and the panel on this computer.
Queues, history, Twitch connection, and settings stay saved.

While it is stopped:
- chat commands do not answer and OBS widgets do not update;
- redemptions made on Twitch are checked when the bot is back.

Before stopping:
- to avoid new redemptions, close the queues in the panel;
- serve anyone already called: if their time runs out while the bot is
  stopped, they are marked absent when it is back.

[stop_confirm]
Stop now? (y/N): 

[stop_cancelled]
Nothing changed. The bot is still running.

[stop_progress]
Stopping the bot and the database. This can take about a minute...

[stop_done]
Bot stopped. Your data is still saved.
It stays stopped even after you restart the computer.
To turn it back on, choose 1) Install / Start.

[stop_not_running]
The bot is not running on this computer. Nothing changed.
To turn it on, choose 1) Install / Start.

[stop_failed]
Could not confirm that the bot stopped. Your data was not erased.
Choose 4) Stop again. If this continues, restart Docker and try once more.

[start_local]
This version is already on this computer; no new download is needed.

[start_other_version]
Installed version: {A}
This installer's version: {B}
The bot will move to this installer's version, with your data.
If it is older than the installed one, do not continue: use the newest
installer.

[start_other_confirm]
Continue? (y/N): 

[start_cancelled]
Nothing changed.

[start_port_busy]
Another program is using port {P}. The bot was not turned on and nothing
changed.
Close that program and choose 1) again.
To use another port, choose 1), answer n to "Keep settings?", and update
the callback address on Twitch.

[docker_not_responding]
Docker is installed but did not respond.
Open Docker Desktop, wait until it is ready, and try again.
On Linux, start the Docker service and check that your user can use it.

[stop_unknown]
Could not check whether the bot is running.
If Docker was closed, the bot may come back on its own when Docker opens.
To keep it stopped, open Docker and choose 4) Stop.
```

### es

```text
[stop_explain]
Detener apaga el bot y el panel en este equipo.
Las colas, el historial, la conexión con Twitch y la configuración siguen
guardados.

Mientras esté detenido:
- los comandos del chat no responden y los widgets de OBS no se actualizan;
- los canjes hechos en Twitch se revisan cuando el bot vuelva.

Antes de detener:
- para no recibir canjes nuevos, cierra las colas en el panel;
- atiende a quien ya fue llamado: si el plazo termina con el bot detenido,
  la persona queda marcada como ausente al volver.

[stop_confirm]
¿Detener ahora? (s/N): 

[stop_cancelled]
Nada cambió. El bot sigue encendido.

[stop_progress]
Deteniendo el bot y la base de datos. Puede tardar cerca de un minuto...

[stop_done]
Bot detenido. Tus datos siguen guardados.
Seguirá detenido incluso después de reiniciar el equipo.
Para volver, elige 1) Instalar / Iniciar.

[stop_not_running]
El bot no está encendido en este equipo. Nada cambió.
Para encenderlo, elige 1) Instalar / Iniciar.

[stop_failed]
No se pudo confirmar que el bot se detuvo. Tus datos no se borraron.
Elige 4) Detener de nuevo. Si continúa, reinicia Docker e inténtalo otra
vez.

[start_local]
Esta versión ya está en el equipo; no hace falta descargarla de nuevo.

[start_other_version]
Versión instalada: {A}
Versión de este instalador: {B}
El bot pasará a la versión de este instalador, con tus datos.
Si es más antigua que la instalada, no continúes: usa el instalador más
nuevo.

[start_other_confirm]
¿Continuar? (s/N): 

[start_cancelled]
Nada cambió.

[start_port_busy]
Otro programa está usando el puerto {P}. El bot no se encendió y nada
cambió.
Cierra ese programa y elige 1) de nuevo.
Para usar otro puerto, elige 1), responde n en la pregunta de mantener la
configuración y actualiza la dirección de callback en Twitch.

[docker_not_responding]
Docker está instalado, pero no respondió.
Abre Docker Desktop, espera a que esté listo e inténtalo de nuevo.
En Linux, inicia el servicio de Docker y comprueba que tu usuario puede usarlo.

[stop_unknown]
No se pudo comprobar si el bot está encendido.
Si Docker estaba cerrado, el bot puede volver solo cuando se abra.
Para mantenerlo detenido, abre Docker y elige 4) Detener.
```

## 7. Pontos para o `@architect`

Nenhum bloqueia o desenho; os textos valem com qualquer resposta.

- **A1, como parar.** Recomendado: `compose stop` quando `compose.yaml` e `.env` existem. Se faltar algum e houver contêineres em execução, `docker stop` nos IDs achados pelo rótulo do projeto, primeiro o serviço `bot`, depois os demais. Assim Parar funciona com a pasta danificada ou com outro `QUEUEBOT_INSTALL_HOME`, sem recriar um `.env` com a porta 3000, como a desinstalação faz.
- **A2, pular o download (D5).** Recomendado: a regra da seção 5, passos 3 e 4. As tags de release são fixas por commit; em builds de manutenção com tag móvel (`main`), Iniciar deixa de buscar imagem nova e Atualizar passa a ser o caminho.
- **A3, instalador mais antigo que a instalação.** Já acontece hoje: o item 1 com um arquivo antigo troca a versão para trás, com um banco já migrado. A pergunta da seção 5 avisa e deixa sair, mas não compara versões nem impede. Recomendado: card próprio para decidir se deve bloquear.

## 8. O que foi verificado

Projeto Compose descartável, com a mesma forma do produto (inicialização única, banco, bot), Docker 29.10.0 e Compose 5.8.0 no Linux; removido no fim.

| Verificação | Resultado |
| --- | --- |
| `compose stop` e depois `up -d` | Os mesmos contêineres voltam; o volume é mantido; a inicialização única roda de novo. |
| `compose stop` com tudo já parado | Saída 0 e imprime "Stopped": por isso o passo 2 consulta antes. |
| `up -d` com a porta ocupada | Saída 1, bot desligado e **banco ligado**: por isso a porta é conferida antes. |
| `docker stop` pelo rótulo, bot primeiro | Para tudo; `up -d` volta normalmente. O contêiner guarda o prazo de 30 s. |
| Docker inacessível | `compose version` responde com saída 0 e `docker info` falha: origem da mensagem enganosa. |

Lido no código: `restart: unless-stopped` em `compose.yaml`; resgates pendentes conferidos ao reconectar (`apps/api/src/twitch/integration.mjs`, `reconcile('startup')`); prazo de chamada por horário absoluto, com 60 s de tolerância e só depois de reconectar (`apps/api/src/outbox/timeout-loop.mjs`); quem confirmou presença não tem prazo. Se a fila devolve pontos por ausência, a ausência na volta também pede a devolução (`apps/api/src/domain/entry-transitions.mjs:53`).

**Não verificado:** reinício real do computador e do Docker Desktop, Windows, macOS, resgate real durante a parada.

## 9. Linha de comando

- Nova ação: `--silent stop`. Sem pergunta e sem `stop_explain`; mostra progresso e resultado. Para voltar: `--silent install`, que usa a porta e o idioma salvos.
- Saída 0: parou ou já estava parado. Saída 1: falhou. Saída 2: opções inválidas.
- `stop` com `--erase-data`, `--locale` ou `--port` é recusado antes de tocar no Docker, como nas outras ações. `--keep-data` é aceito e não muda nada.
- Atualizar `--help` e "A silent run requires install, update, uninstall, or stop." nos dois arquivos.

## 10. Critérios de aceite

1. O menu mostra `4) Parar` nos três idiomas e nas três plataformas; 1, 2, 3 e 0 levam às mesmas ações.
2. Confirmar para o bot e o banco; volumes, `.env`, `compose.yaml` e `.local` ficam idênticos.
3. Enter, "n", outra resposta ou fim da entrada não param nada e mostram `stop_cancelled`.
4. Sem nada em execução, Parar mostra `stop_not_running` sem perguntar, com sucesso.
5. `stop_done` só aparece depois de a consulta confirmar que nada do projeto está em execução; consulta ou parada com falha mostra `stop_failed`.
6. Depois de um erro em qualquer ação, o menu volta nas três plataformas; o código de saída segue a seção 4. Uma falha ao gravar um arquivo interrompe a ação e não mostra sucesso.
7. Depois de Parar, o item 1 com a mesma versão liga o bot sem `docker pull` nem `compose pull`, com porta, idioma e dados mantidos.
8. Depois de um download que falhou, `start_local` não aparece e a `IMAGE_TAG` salva continua a anterior (com instalação existente).
9. Com outra versão, o item 1 mostra `start_other_version` e pergunta; sem um sim explícito, nada muda.
10. Porta salva ocupada por outro programa: `start_port_busy`, sem mudar arquivos nem ligar o banco. Porta do próprio bot: sem erro, no menu e em `--silent install`.
11. Docker fechado: `docker_not_responding` em todas as ações, nas três plataformas, e também `stop_unknown` em Parar.
12. Parar funciona sem `compose.yaml` ou sem `.env`, sem criar arquivos (conforme A1).
13. `--silent stop` segue a seção 9.
14. Contêineres de outros projetos nunca são parados.

## 11. Testes e validação

- POSIX, com Docker falso, em `tests/integration/unified-installer.test.js`: critérios 1 a 14, incluindo uma falha de escrita (critério 6). Hoje `QUEUEBOT_TEST_MODE=1` pula "Manter configurações?" (`installer.sh:404`); o `@dev` precisa permitir responder a essa pergunta em teste para cobrir "n" com a mesma porta.
- Windows, executando o `.bat` com o `docker.cmd` falso de `tests/platform/installer-native.mjs`, ampliado para responder a consulta de execução, `stop`, `image inspect` e falhas: critérios 2 a 14. O 1, por contrato em `tests/unit/windows-installer-contract.test.js` (as linhas 136 a 138 fixam o menu atual).
- macOS e Linux nativos no mesmo arquivo de plataforma: instalar, parar e voltar.
- Paridade: toda chave nova existe em pt-BR, en e es nos dois arquivos.
- Um ciclo com Docker real no Linux: criar uma fila fictícia, parar, voltar e conferir a fila.
- Aceite físico em Windows e macOS, incluindo reiniciar o computador com o bot parado: pendente até alguém executar; não declarar antes.

## 12. Documentação no mesmo PR (en e pt-BR)

| Documento | Mudança |
| --- | --- |
| `INSTALLERS.md` / `INSTALADORES.md` | Citar **Parar** na introdução e nos passos por sistema; linha "Parar" na tabela de escolhas; "Atualizar também liga o bot"; exemplo `--silent stop`. |
| `INSTALLATION.md` / `INSTALACAO.md` | Na seção de parar e voltar, primeiro o instalador (4 e 1); `docker compose stop/start` fica como alternativa. Incluir "parar" onde o texto lista as ações que exigem `QUEUEBOT_INSTALL_HOME`. |
| `USER_GUIDE-en_US.md` / `MANUAL_DE_USUARIO-pt_BR.md` | Em "Parar ou reiniciar o bot", trocar Docker Desktop por **4) Parar**; dizer o que acontece com resgates e chamadas, inclusive a devolução de pontos por ausência, se a fila a usa; dizer que fechar a janela do instalador não para o bot. |
| `CHANGELOG-beta.md` (en e pt-BR) | Adicionado: opção Parar e volta sem novo download. Alterado: aviso ao iniciar com um instalador de outra versão. Corrigido: mensagem quando o Docker está fechado; o instalador não fecha mais depois de um erro no Linux/macOS; a porta do próprio bot não é mais recusada. |
| `apps/infra/scripts/package-installer.mjs:89` | Comentário do `.bat` que lista as ações. |

Texto do manual (pt-BR): "Para desligar o bot sem perder nada, abra o instalador e escolha **4) Parar**. Para voltar, abra-o de novo e escolha **1) Instalar / Iniciar**. Fechar a janela do instalador não para o bot."

Texto do manual (en): "To turn the bot off without losing anything, open the installer and choose **4) Stop**. To turn it back on, open it again and choose **1) Install / Start**. Closing the installer window does not stop the bot."

## 13. Fora do escopo

Botão de parar no painel, ícone na bandeja, item "Reiniciar", estado ligado/parado no cabeçalho, bloqueio de versão antiga (A3) e fechar filas automaticamente ao parar.
