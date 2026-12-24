# OPS-5: UX plan, "Stop" option in the installer (RAI-160)

[Português brasileiro](../../pt-BR/stories/OPS-5/ux-plan-stop.md) · [Story](story.md)

**Author:** `@ux-design-expert` (Uma). **Date:** 2026-12-24. **Base:** `6a7eecf`.
**State:** plan; nothing was implemented. Story OPS-5 is Done and historical: `@sm` records this increment in it before `@dev` starts.
**Evidence:** code reading and a disposable Compose project on Linux (section 8). No Windows, macOS, Twitch, or OBS test.
**Independent review:** `aiox-ux` subagent, static: 7.4, 8.2, 8.8, and **9.1/10** after fixes; the last two low findings were added after the score.

## 1. Problem and goal

The menu has Install / Start, Update, and Uninstall. To simply turn the bot off, a person needs Docker Desktop or commands in a hidden folder, or picks Uninstall while afraid of losing data.

Goal: stop and come back from the same file, keeping the data, on Linux, macOS, and Windows.

## 2. Design decisions

| # | Decision | Reason |
| --- | --- | --- |
| D1 | New item **4) Stop**, after Uninstall. 1, 2, 3, and 0 do not change. | Someone who memorized "3 = Uninstall" must not land on another action; guides and scripts stay right. |
| D2 | Coming back is item **1) Install / Start**, with no new item. | It is already the documented path and already keeps the data. |
| D3 | Stop asks `(y/N)`; Enter cancels. No typed word. | Nothing is erased, but a stream in progress is interrupted. The typed word stays reserved for erasing data. |
| D4 | The Stop copy never uses "remove", "erase", or "uninstall", except to say data was not erased. | Keeps Stop apart from Uninstall. |
| D5 | Coming back with the same version downloads nothing again. | Today item 1 always downloads images: a GHCR or Docker Hub failure would block the return even with everything on the computer. |
| D6 | Copy also in Spanish. | The installer already has the three languages; a missing one would show the raw key on Linux/macOS. |

## 3. Menu

One line, up to 78 columns (fits an 80-column terminal):

```text
1) Instalar / Iniciar   2) Atualizar   3) Desinstalar   4) Parar   0) Sair
1) Install / Start   2) Update   3) Uninstall   4) Stop   0) Exit
1) Instalar / Iniciar   2) Actualizar   3) Desinstalar   4) Detener   0) Salir
```

On Linux/macOS, the invalid-option hint becomes `1 / 2 / 3 / 4 / 0`. On Windows, an invalid option still closes the installer, as today, and returns the last action's result, same as `0`.

## 4. Stop flow

1. Read the saved language and check Docker, without the numbered `[1/4]` text (Stop does not have four steps).
   - `docker info` failed: `docker_not_responding` and `stop_unknown`, error.
2. Query this project's **running** containers by the Compose label.
   - The query failed: `stop_failed`, error.
   - None: `stop_not_running`, success. This covers already stopped, uninstalled, and never installed.
3. Show `stop_explain` and ask `stop_confirm`.
   - Accept: pt-BR `s`/`sim`; en `y`/`yes`; es `s`/`si`/`sí`; uppercase too.
   - Any other answer, Enter, or end of input: `stop_cancelled`, success.
4. Show `stop_progress` and stop (section 7, A1). No `--timeout`: the bot has 30 s to finish what it is doing.
5. Query again. Only with no running container show `stop_done`; otherwise `stop_failed`, error.
6. Back to the menu, with the result right above it.

Stop never writes or deletes `.env`, `compose.yaml`, `.local`, volumes, networks, or images. It does not open the browser and does not ask for port or product language. On a first launch with no installation, the installer already asks for the language before the menu; that does not change.

### The menu continues after an error

Today, on Linux/macOS, any action that fails **closes the installer** (`set -e` with the direct call in the menu's `case`). On Windows, the menu comes back after handled failures, but an exception (for example, when writing a file) also closes the installer. With that, "choose 4 again" would be a dead end.

- Rule: on the three platforms, the menu comes back after an error in any action.
- On the three platforms, leaving with `0` or by end of input returns the last action's result (1 if it failed). On Linux/macOS this keeps the current tests that expect exit 1 valid; on Windows it is a change, because today the menu always exits with 0.
- On Linux/macOS, do not use `action || ...` or `if action`: in those forms `sh` ignores `set -e` inside the action, and a failure to write a file would go unnoticed. Form tested in `dash` and `bash`: `set +e; ( set -e; action ); result=$?; set -e`. Since the action runs in a subshell, the menu reads the saved language again after it.
- On Windows, reset `OperationFailed` before each action and wrap each menu action in `try/catch`; in the `catch`, show the action's failure message (`stop_failed` in Stop, `uninstallFailed` in Uninstall, `failure` in the others) and mark the failure.
- `--silent` does not change: it exits right away with 0 or 1.

### Docker closed

Today, with Docker installed but closed, Linux/macOS says "Could not detect the Docker architecture". This is the most common case when coming back after a computer restart, and the message does not help. The new rule applies to all actions:

| Situation | Message |
| --- | --- |
| `docker` does not exist or `compose version` fails | the current one, which offers the installation guide |
| `compose version` answers and `docker info` fails | `docker_not_responding` |
| `docker info` answers without an architecture | `architecture_unavailable` (a change: today an empty value falls into `architecture_unsupported`, with empty quotes) |

On Windows PowerShell 5.1, with `$ErrorActionPreference = 'Stop'`, a program's redirected error output can become an exception and land in the `catch`, which offers to install Docker. `docker info` must be handled separately to reach the right message (to be confirmed on the Windows runner; not tested here).

## 5. Coming back (item 1)

The "Keep settings? [Y/n]" question stays. With an existing installation, the order after it is this, **before writing any file**:

1. **Version.** If the saved `IMAGE_TAG` differs from the installer's and the project has containers or volumes: show `start_other_version` and ask `start_other_confirm`. Only an explicit yes (the answers accepted in Stop) continues; Enter, end of input, or any other answer shows `start_cancelled` and goes back to the menu, with success. In `--silent`, it shows the text without asking. If the container or volume query fails, show `failure` and stop with an error, changing no files: a failure never counts as "there is nothing".
2. **Port.** If the chosen port is taken:
   - by the bot itself (`bot` container running and port equal to the saved one): not an error. This also covers someone who answered `n` and repeated the same port, and `--silent install`, which today refuse the bot's own port;
   - by another program, with the saved port kept: `start_port_busy`, error, with no file or container change;
   - by another program, when typing a port: the current message, which asks again; in `--silent install --port`, the same message and exit 1.
   - Limit on Linux/macOS: without `nc` or `lsof`, the port cannot be checked and is treated as free, as today. If `up -d` fails because of it, `failure` appears and the database may stay on; Stop fixes it.
3. **Image.** Ask Docker whether **this installer's** image exists on the computer (`docker image inspect` on the full reference). Do not use the saved `IMAGE_TAG` as proof: it may have been written before a download that failed.
   - It exists: show `start_local`, skip the GHCR check and the downloads, and go straight to `up -d`. If the database image is missing, Compose downloads it itself.
   - It does not exist: current path, with the download.
4. The new `IMAGE_TAG` is written only once the image is on the computer, as Update already does. Until then, Compose commands receive the new version through the `IMAGE_TAG` environment variable, as in `do_update`. The "installed version" shown in step 1 is then true after a failure.
5. The ending does not change: health wait, panel address, and browser launch.

On a first install there is no step 1, and `.env` is written before the download, as today: there is no earlier version to preserve, and the choices stay saved if the download fails.

**Update** with the bot stopped also turns the bot on at the end (already so); the guide will say it.

## 6. Copy

Keys are from `installer.sh`; `installer.ps1` uses the same key in camelCase (`stopExplain`). The PowerShell key `stop` already exists and belongs to uninstall: do not reuse it. Use straight quotes only: PowerShell reads curly quotes as delimiters (a regression already recorded in OPS-5).

The line breaks below are the terminal's (up to 79 columns). `{A}` = installed version, `{B}` = installer version, both without the `@sha256:...` part; `{P}` = port. No signal depends only on color, symbol, or animation; a screen reader and a plain terminal get the same information.

- `start_local` replaces step `[2/4]`: on Linux/macOS it takes the prefix `[2/4] `; on Windows, which does not number steps, it has no prefix.
- `docker_not_responding` applies to all actions. `stop_unknown` comes right after it, only in Stop.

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

## 7. Points for `@architect`

None blocks the design; the copy holds with any answer.

- **A1, how to stop.** Recommended: `compose stop` when `compose.yaml` and `.env` exist. If one is missing and containers are running, `docker stop` on the IDs found by the project label, the `bot` service first, then the rest. Stop then works with a damaged folder or another `QUEUEBOT_INSTALL_HOME`, without recreating a `.env` with port 3000, as uninstall does.
- **A2, skipping the download (D5).** Recommended: the rule in section 5, steps 3 and 4. Release tags are fixed per commit; in maintainer builds with a moving tag (`main`), Start no longer fetches a new image and Update becomes the way.
- **A3, installer older than the installation.** This already happens today: item 1 from an old file moves the version backwards, with a database already migrated. The question in section 5 warns and lets the person leave, but it does not compare versions or prevent it. Recommended: a separate card to decide whether to block it.

## 8. What was verified

Disposable Compose project with the product's shape (one-time startup, database, bot), Docker 29.10.0 and Compose 5.8.0 on Linux; removed at the end.

| Check | Result |
| --- | --- |
| `compose stop`, then `up -d` | The same containers come back; the volume is kept; the one-time startup runs again. |
| `compose stop` with everything already stopped | Exit 0 and prints "Stopped": this is why step 2 queries first. |
| `up -d` with the port taken | Exit 1, bot off, and **database on**: this is why the port is checked first. |
| `docker stop` by label, bot first | Stops everything; `up -d` comes back normally. The container keeps the 30 s limit. |
| Docker unreachable | `compose version` answers with exit 0 and `docker info` fails: the source of the misleading message. |

Read in the code: `restart: unless-stopped` in `compose.yaml`; pending redemptions checked on reconnect (`apps/api/src/twitch/integration.mjs`, `reconcile('startup')`); call limit by absolute time, with a 60 s tolerance and only after reconnecting (`apps/api/src/outbox/timeout-loop.mjs`); anyone who confirmed presence has no limit. If the queue refunds points on absence, the absence on return also requests the refund (`apps/api/src/domain/entry-transitions.mjs:53`).

**Not verified:** a real computer or Docker Desktop restart, Windows, macOS, a real redemption while stopped.

## 9. Command line

- New action: `--silent stop`. No question and no `stop_explain`; it shows progress and result. To come back: `--silent install`, which uses the saved port and language.
- Exit 0: stopped or already stopped. Exit 1: failed. Exit 2: invalid options.
- `stop` with `--erase-data`, `--locale`, or `--port` is refused before touching Docker, as in the other actions. `--keep-data` is accepted and changes nothing.
- Update `--help` and "A silent run requires install, update, uninstall, or stop." in both files.

## 10. Acceptance criteria

1. The menu shows `4) Stop` in the three languages and on the three platforms; 1, 2, 3, and 0 lead to the same actions.
2. Confirming stops the bot and the database; volumes, `.env`, `compose.yaml`, and `.local` stay identical.
3. Enter, "n", any other answer, or end of input stops nothing and shows `stop_cancelled`.
4. With nothing running, Stop shows `stop_not_running` without asking, with success.
5. `stop_done` appears only after the query confirms nothing from the project is running; a failed query or stop shows `stop_failed`.
6. After an error in any action, the menu comes back on the three platforms; the exit code follows section 4. A failure to write a file stops the action and never shows success.
7. After Stop, item 1 with the same version turns the bot on with no `docker pull` or `compose pull`, keeping port, language, and data.
8. After a download that failed, `start_local` does not appear and the saved `IMAGE_TAG` is still the previous one (with an existing installation).
9. With another version, item 1 shows `start_other_version` and asks; without an explicit yes, nothing changes.
10. Saved port taken by another program: `start_port_busy`, with no file change and without turning the database on. The bot's own port: no error, in the menu and in `--silent install`.
11. Docker closed: `docker_not_responding` in all actions, on the three platforms, plus `stop_unknown` in Stop.
12. Stop works without `compose.yaml` or without `.env`, creating no files (per A1).
13. `--silent stop` follows section 9.
14. Containers from other projects are never stopped.

## 11. Tests and validation

- POSIX, with a fake Docker, in `tests/integration/unified-installer.test.js`: criteria 1 to 14, including a write failure (criterion 6). Today `QUEUEBOT_TEST_MODE=1` skips "Keep settings?" (`installer.sh:404`); `@dev` must allow that question to be answered in tests to cover "n" with the same port.
- Windows, running the `.bat` with the fake `docker.cmd` from `tests/platform/installer-native.mjs`, extended to answer the running query, `stop`, `image inspect`, and failures: criteria 2 to 14. Criterion 1 by contract in `tests/unit/windows-installer-contract.test.js` (lines 136 to 138 pin the current menu).
- Native macOS and Linux in the same platform file: install, stop, and come back.
- Parity: every new key exists in pt-BR, en, and es in both files.
- One cycle with real Docker on Linux: create a made-up queue, stop, come back, and check the queue.
- Physical acceptance on Windows and macOS, including a computer restart with the bot stopped: pending until someone runs it; do not claim it before.

## 12. Documentation in the same PR (en and pt-BR)

| Document | Change |
| --- | --- |
| `INSTALLERS.md` / `INSTALADORES.md` | Mention **Stop** in the introduction and in the steps per system; "Stop" row in the choices table; "Update also turns the bot on"; `--silent stop` example. |
| `INSTALLATION.md` / `INSTALACAO.md` | In the stop and restart section, the installer first (4 and 1); `docker compose stop/start` stays as the alternative. Add "stop" where the text lists the actions that need `QUEUEBOT_INSTALL_HOME`. |
| `USER_GUIDE-en_US.md` / `MANUAL_DE_USUARIO-pt_BR.md` | In "Stopping or restarting the bot", replace Docker Desktop with **4) Stop**; say what happens to redemptions and calls, including the point refund on absence when the queue uses it; say that closing the installer window does not stop the bot. |
| `CHANGELOG-beta.md` (en and pt-BR) | Added: Stop option and coming back without a new download. Changed: notice when starting with an installer of another version. Fixed: message when Docker is closed; the installer no longer closes after an error on Linux/macOS; the bot's own port is no longer refused. |
| `apps/infra/scripts/package-installer.mjs:89` | `.bat` comment that lists the actions. |

Manual copy (pt-BR): "Para desligar o bot sem perder nada, abra o instalador e escolha **4) Parar**. Para voltar, abra-o de novo e escolha **1) Instalar / Iniciar**. Fechar a janela do instalador não para o bot."

Manual copy (en): "To turn the bot off without losing anything, open the installer and choose **4) Stop**. To turn it back on, open it again and choose **1) Install / Start**. Closing the installer window does not stop the bot."

## 13. Out of scope

A stop button in the panel, a tray icon, a "Restart" item, a running/stopped state in the header, blocking an older version (A3), and closing queues automatically on stop.
