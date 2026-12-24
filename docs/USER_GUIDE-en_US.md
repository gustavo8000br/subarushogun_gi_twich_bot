# User guide

[Leia em português brasileiro](MANUAL_DE_USUARIO-pt_BR.md) · [Installation guide](INSTALLATION.md)

This guide describes the product as it exists in the current project version. The product locale can be changed with the **language picker in the panel's top bar**; available catalogs cover Brazilian Portuguese, English, and Spanish, plus complete community locales discovered at runtime. The selected locale controls product-owned panel, chat, OBS, and lifecycle copy.

## What the bot does

This is a local Twitch chat bot and control panel for organizing Genshin Impact sessions. A streamer can create several named queues, connect each queue to its own Twitch Channel Points reward, admit people manually, call viewers, track service, and follow point-operation status.

The application is intended to run on the streamer's own computer. Queue order and work in progress are saved there and can be recovered after a restart. The bot does not enter a game, contact viewers privately, verify game accounts, take payments, or ask for game passwords.

## Who uses it

| Person | What they can do |
| --- | --- |
| Streamer | Set up the channel, create and manage queues, choose command access, operate the panel, and use every command. |
| Moderator | Use queue-management and account-label commands. Some safe commands can be opened to other roles by the streamer. |
| Viewer | Redeem a queue reward, ask for their own position, leave their own place, and see the commands allowed for their role. A viewer cannot join by typing a command. |

The streamer is identified by the Twitch account connected to this installation. Moderator access comes from Twitch's current chat badge, not from a typed name. Commands from another channel are ignored.

## Before first use

Follow the [installation guide](INSTALLATION.md) for exact host requirements, current GHCR package access, platform-specific startup, and certificate trust. The source repository and the image package are public, so no registry login is normally needed; Node.js and PostgreSQL do not need to be installed on the host. Once the panel opens at `https://localhost:3000`, continue with **Connecting Twitch** below.

## Connecting Twitch

In the Twitch Developer Console, create a confidential app and register the exact callback address shown by the panel. By default it is `https://localhost:3000/callback`; if the installation uses another port, register the exact address shown there.

Enter the app's Client ID and Client Secret in the panel and choose **Validate and save app**. The panel checks the pair before saving. After that, choose **Connect to Twitch** and approve the requested access:

- Manage the channel's custom rewards and redemptions.
- Read chat messages.
- Send chat messages from the connected streamer account.

The secret is masked after saving and cannot be read back from the panel. The channel must be a Twitch Affiliate or Partner and have Channel Points available for queue rewards. If it is not eligible, reward-based queues stay unavailable; the panel explains the reason in Portuguese. Manual-only operation for ineligible channels is a planned separate feature, not available in this version.

Each installation is tied to one Twitch channel and one Twitch app. Reconnecting that same channel is supported. Changing the channel or app while records exist is blocked so old rewards are not silently reassigned.

## Creating and preparing a queue

Use **New queue** in the panel. A new queue has a unique command name, a display title, and a Twitch custom reward created specifically for this bot. It does not adopt a reward from another app, even if that reward already exists in the channel.

You can set the queue name and aliases, reward title and description, point cost, UID mode, Twitch's own per-stream/per-viewer limits and cooldown, call text, call timeout, account switching, and point policies. Queue names use 2–24 lowercase English letters, numbers, and hyphens. The initial queue is closed while its reward is being prepared. Open it only after the panel reports the reward is ready.

- **Open:** asks Twitch to accept new redemptions. The panel shows the operation as pending until Twitch confirms it.
- **Close:** pauses new reward redemptions. Existing viewers can still be called and served; manual additions remain possible.
- **Archive:** hides the queue from `!queue queues` and pauses its reward. Existing entries stay available to the streamer in the panel and can still be served. Unarchiving leaves it closed.
- **Delete:** requires confirmation. The app pauses the reward, requests cancellation for every pending redemption, waits for confirmations, and only then removes the Twitch reward. If an operation is uncertain or fails, deletion stays pending for recovery. Queue history is retained.

Twitch currently permits up to 50 custom rewards for a channel; the panel warns as the channel approaches that limit. Archived rewards still count until removed from Twitch.

## Joining a queue

There are two ways to enter:

1. **Reward redemption:** a viewer redeems that queue's dedicated Channel Points reward. This spends the displayed points while the request is pending.
2. **Manual addition:** the streamer or a moderator adds a Twitch login in the panel or with `!<queue> add <user> [UID]`. The viewer cannot add themselves through chat or the panel.

There can be only one active place per viewer in the same queue, but the viewer may be active in other queues. New standard entries go to the end of their waiting line. A manually verified priority place is placed in the priority line, which is served before the standard line; order within each line remains first-in, first-out. The priority feature records the operator and a category such as PIX/external payment, Bits, or subscription. It does not verify or process that benefit. Manual entries never create Channel Points refund or consumption requests.

## After someone joins: order, UID, and privacy

The panel and chat show waiting, called, and in-service people separately. A waiting position is numbered continuously. `!<queue> posicao` reports only the sender's own place or active state; `!<queue> sair` affects only the sender's own entry.

UID is optional or required according to the queue's setting:

- **Oculto / hidden:** the reward does not ask for a UID, manual UID input is discarded, and the bot must not display or retain it for that queue.
- **Visível / visible:** the reward asks for a UID. The accepted format is exactly nine ASCII digits, after trimming spaces at the beginning and end. A manually added viewer may omit it.

This format check does not prove that the game account exists or identify its server. A UID is a public game identifier, not a password. Never send a game password, login details, email, URL, or other private text to the bot. Share sensitive coordination privately outside this application. The streamer controls whether a visible UID appears in the chat list, call message, or OBS widget. Switching a queue to hidden removes stored UIDs and pending call text that could contain one.

## Calling and serving viewers

Use `!<queue> proximo [1-10]` to call one viewer or a group. If fewer people are waiting, the bot calls the available people and reports the actual count. A call message is sent to chat using the configured safe placeholders: `{user}`, `{queue}`, `{position}`, `{uid}`, and `{account}`.

The default call message of a new queue is “{user}, it’s your turn! Use “!<queue> present” to confirm your presence.”, written in the panel language with the queue's own command. A queue whose call message is empty or still the old default (`{user}, sua vez!`) sends this localized message instead; the stored text is not changed, and the panel shows what chat receives. Any other text you saved is sent as written. The called person can use `!<queue> present` to confirm presence, which stops the absence timer.

The absence timer starts only after Twitch confirms the first call message was sent. If delivery fails, the bot retries with growing intervals and stops after 8 attempts. The panel does not show this failure yet: if the message did not appear in chat, use **Resend call** on the person's row. No absence decision is made until a call is confirmed. A retry does not silently extend an existing deadline.

Use `!<queue> atender [user]` to start service. Starting service stops the absence timer. Every start, from the panel or from chat, is announced once in chat (“@viewer, your service in <queue title> has started.”). A successful `atender` command gets no other reply; the bot still answers when the command cannot be carried out. Use `!<queue> concluir [user]` when the work is finished. If a call times out before service starts, the entry becomes **No-show**; whether its points are requested back depends on the queue setting. On the panel, **postpone** on a called person's row sends them back to the waiting list (second place of their own lane) without any points action; the panel shows the new position, and **call** brings them back to the called list. People marked absent are listed in the **Absent** group, the last group of the queue (collapsed, with a counter; the 20 most recent are shown); **restore** on a row returns the person to the waiting list (second place of their own lane) and the panel shows the new position. A restore is refused, with the reason shown, when the refund or completion of their points is already recorded or when the person already has another active entry in the queue. The recent history still lists absences, read-only.

## Chat notices

The bot can tell viewers what happens in a queue, in the channel language: their position when they join, a refused redemption (queue closed, already in the queue, queue unavailable, invalid UID) with the note that the return of the points was requested, the start and the end of their service, when they are marked absent, when their turn is skipped (with their new position), when an absence is undone (with their new position), and when the queue is closed, reopened or cleared. When you reorder the queue, one message lists the people whose place changed (the first five by name, then "and N more"). A postponed (skipped) or restored person comes back second in their own line: a standard entry never passes the priority line, and with priority people waiting it lands behind the first standard person. The service-start announcement is always sent and has no switch; it is skipped if the service already ended before it could be delivered. Open **Configure** on a queue to turn each of the other groups on or off: joining, service (end of service, absence, skip and restore), queue state, reordering and points. A new queue starts with joining, service and queue state on, and reordering and points off (points stay off until a later release turns them on for new queues); queues created before this feature keep every switchable notice off until you turn it on.

Notices never delay the queue or any points operation. One shared limit keeps every message the bot sends (calls, command answers and notices) under the Twitch ceiling: the "your turn" call always goes first, and a notice that cannot be delivered after a few tries or a short wait is dropped, not repeated forever. Several people joining at once are announced in one summary message. Several reorders within a few seconds are also announced in one message.

## How Channel Points are returned or consumed

“Requested” or “pending” means the bot has asked Twitch to change the redemption and is waiting for confirmation. It does not mean the points have already been returned or consumed. The panel's **Twitch sync & point refunds** page shows pending, confirmed, uncertain, or conflicting operations.

| Situation | Redemption result requested |
| --- | --- |
| Remove a waiting reward entry, or the viewer leaves while waiting | Cancel the redemption; points return after Twitch confirms. |
| Complete a reward entry after service | Fulfill the redemption; points are consumed after Twitch confirms. |
| Remove a called/in-service viewer by an operator | Controlled by **Request a refund when removing a called or in-service person**; default is on. |
| Viewer leaves after being called or while in service | Controlled by **Request a refund if a called viewer leaves**; default is off. |
| A called viewer does not begin service in time | Controlled by **Request a refund after a no-show**; default is off. |
| Clear a queue or delete it | Requests cancellation for all active reward entries, regardless of the three options above. |
| A viewer who already has an active entry in the same queue redeems the reward again (`duplicate_active_entry`) | No second entry is created. The bot automatically requests cancellation of the new redemption; the points return after Twitch confirms. The existing entry is not changed. |
| Manually added entry | No Twitch points are involved. |

Starting service alone does not consume points; completion does. An externally confirmed cancellation or completion is recorded without sending a second request. If Twitch's final state cannot be confirmed or conflicts with the requested result, the panel keeps the issue visible for review. Removing a reward is delayed until outstanding cancellations are confirmed because deleting a reward too early can affect its pending redemptions.

## Available chat commands

Commands are written below with the Portuguese words; the English and Spanish words in [Command words by language](#command-words-by-language) work too. Replace `<queue>` with the queue's configured lowercase name or alias.

### Viewers

| Command | Who can use it | What it does |
| --- | --- | --- |
| `!<queue>` or `!<queue> lista` | Roles allowed for that command | Shows up to five waiting people, how many remain, and called/in-service people. |
| `!<queue> comandos` | Everyone | Shows commands allowed for the sender's role in that queue. |
| `!<queue> posicao` | Roles allowed for that command | Shows the sender's own position or state. |
| `!<queue> present` | Everyone | Confirms the sender's presence after being called. |
| `!<queue> sair` | Roles allowed for that command | Leaves the sender's own active place. |
| `!queue queues` | Roles allowed for that command | Lists visible queues, including closed queues; excludes archived/deleted queues. |
| `!queue account` | Roles allowed for that command | Shows the current account label. |
| `!queue comandos` | Everyone | Lists global and queue commands allowed for the sender's role. |

### Streamer and moderators

These queue-management actions are reserved to the streamer and moderators and cannot be opened to other roles:

| Command | What it does |
| --- | --- |
| `!<queue> add <user> [UID]` | Adds a person manually by Twitch login. A chat-added entry is standard priority. |
| `!<queue> remover <user>` | Removes a person's active entry. |
| `!<queue> proximo [1-10]` | Calls up to ten waiting people; default is one. |
| `!<queue> atender [user]` | Starts a called person's service. |
| `!<queue> concluir [user]` | Completes a called or in-service entry. |
| `!<queue> mover <user> <position>` | Reorders a waiting person inside their current priority line. |
| `!<queue> abrir` / `!<queue> fechar` | Opens or pauses new reward redemptions. |
| `!<queue> limpar` | Previews how many active people and reward cancellations would be affected. |
| `!<queue> limpar confirmar` | Confirms that preview for the same operator and queue, within 15 seconds, if the entries have not changed. |
| `!queue account <name>` | Sets the current account label. |
| `!queue account reset` | Restores the default account label. |
| `!queue ping` | Replies `Pong 🏓`, the running version, and the most recently measured Twitch response time. Streamer/moderator only. |

The streamer always has access. Product copy follows the locale selected in the top-bar language picker. Streamer-authored queue/reward text is preserved verbatim. For supported commands, the streamer chooses an explicit list of allowed roles in **Chat commands**. Selected roles work independently; there is no automatic role inheritance. VIP access also depends on the separate VIP-management setting. Viewer commands have a five-second per-person cooldown; management commands do not. Replies are kept within Twitch's 500-character message limit. The parser accepts upper/lowercase and repeated spaces, and accepts `posicao`/`posição` and `proximo`/`próximo`.

## Command words by language

Chat accepts the words of all three languages, even mixed (`!queue filas`, `!<queue> leave`), whatever the panel language is. Nothing is configurable and no viewer language is detected. Capitals do not matter; after the first word, accents do not either. Queue names and aliases do not change. The bot always replies in the panel language, and chat help shows only that language's words. Roles and cooldown are the same for every word. The **Chat commands** page shows the same table.

| Action | Português (Brasil) | English | Español |
| --- | --- | --- | --- |
| General command | `fila` | `queue` | `cola` |
| See commands | `comandos` | `commands` | `comandos` |
| Check the bot | `ping` | `ping` | `ping` |
| See queues | `filas` | `queues` | `colas` |
| Current account | `conta` | `account` | `cuenta` |
| Restore default account | `reset` | `reset` | `restablecer` |
| See the queue | `lista` | `list` | `lista` |
| See queue commands | `comandos` | `commands` | `comandos` |
| See my position | `posicao` | `position` | `posicion` |
| Leave | `sair` | `leave` | `salir` |
| Confirm presence | `presente` | `present` | `presente` |
| Add a person | `add` | `add` | `agregar` |
| Remove a person | `remover` | `remove` | `quitar` |
| Call next | `proximo` | `next` | `siguiente` |
| Start service | `atender` | `serve` | `atender` |
| Complete | `concluir` | `complete` | `completar` |
| Move | `mover` | `move` | `mover` |
| Open | `abrir` | `open` | `abrir` |
| Close | `fechar` | `close` | `cerrar` |
| Clear | `limpar` | `clear` | `limpiar` |
| Confirm | `confirmar` | `confirm` | `confirmar` |

With a community catalog as the panel language, its own words also work while it is the panel language; a word that collides with another command is ignored.

## Current account

`!queue account` shows the label, initially **Streamer**. The streamer or a moderator can set it with `!queue account <name>` or restore the initial label with `!queue account reset`. The name is a live display label, not a game login or credential.

With the queue's automatic account switch on call enabled, calling exactly one person switches the label to that viewer's display name. Calling a group never switches it. When the entry that owns the automatic switch ends, the label returns to the default. Finishing a different entry does not change it. A manual label lasts until reset or the next eligible one-person automatic switch, subject to the current owner entry.

## The own refund list

**Settings** has an **Own refund list**: a short list of people you trust, kept for the whole channel (not per queue). You add a person by typing the Twitch login; the panel looks it up once and stores only the Twitch account number and a label of up to 40 characters (it starts as the login and you can change it). The panel shows the label and the date added, never the account number. You can remove one person at a time or clear the whole list after a confirmation that warns the action cannot be undone. The list holds at most 500 people; adding a person who is already there, or the 501st, is refused with a message. Deleting a queue never removes people from the list.

In this version the list is only stored: no queue uses it yet and the bot does not return points by group. Choosing "return the points when the service ends" for a queue is not available yet and is refused by the API.

## The control panel

The local panel is at `https://localhost:3000` by default. It includes:

- An overview with local service and Twitch connection status.
- **Queues and service** for queue members, calling, service, removal, reordering, and recent history.
- **New queue** for creating a dedicated reward-backed queue.
- **Twitch sync & point refunds** for pending/confirmed/uncertain point actions and recovery.
- **Chat commands** for the command catalog and allowed roles.
- **OBS widgets** for local stream labels and queue information.
- **Settings** for account labels and the own refund list.
- **Channel connection** during setup or when reconnecting is needed; otherwise, it shows the connected account and recovery actions.

The OBS page creates local Browser Source widgets for one selected value or fixed text. The source **Next person waiting in a queue** shows "Next: {name}" with the display name of the first waiting person of the chosen queue (the priority lane first, then the queue order); it follows calls, skips, restores and reorders, and shows nothing (or your fallback text) when nobody is waiting. Only the display name is sent to the widget, never an account id or login. When you set up the widget, the form shows the **recommended Browser Source height** (widget height plus top and bottom margins); a shorter source can cut off the bottom of the widget. Each widget link is shown only once when created or regenerated. Keep it private; revoke or replace it if exposed. The verified OBS setup is Ubuntu 24.04 with OBS Studio 32.2.2 and CEF 127. Windows and macOS OBS certificate behavior has not been verified.

## Stopping or restarting the bot

Stop the product from Docker Desktop or the Docker Engine controls on your computer; this pauses the app without deleting its saved information. To start it again, open the single installer and choose **Install / Start**. Restarting the computer or app preserves queues and pending operations. After reconnecting, the app checks Twitch and resumes recoverable work. Anything whose final points state cannot be confirmed remains visible for operator review.

For service status, use Docker Desktop or Docker Engine tools to inspect the product containers. To troubleshoot, inspect the bot logs in the installer-managed Compose project. Stopping or restarting containers preserves product volumes; never remove volumes when merely stopping or updating.

For installation, update, or removal, use the same unified installer file for your operating system: `subarushogun_twich_bot_setup.bat` on Windows, `subarushogun_twich_bot_setup.command` on macOS, or `subarushogun_twich_bot_setup.sh` on Linux. Download the file from the [GitHub Releases page](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/releases) (the current builds are marked pre-release); its notes summarize the matching version in the changelog for its release stage. On Linux, use the downloaded file directly as shown in the [installer guide](INSTALLERS.md). Choose **Update** or **Uninstall** from its menu, or use the documented `--silent` command-line actions for non-interactive deployment. A normal update preserves queues, history, Twitch authorization, secrets, language, and port. Before uninstalling, the installer asks whether to keep or erase the product's data. Keep-data uninstall removes the product's containers, networks, unused images, and embedded Compose file while retaining volumes/settings/CA; erase-data uninstall removes only those product resources after confirmation. Shared images remain when another container uses them. Docker, virtualization, and other shared host dependencies remain installed and must be removed manually through their vendors if desired. Do not remove Docker volumes when stopping or updating the product.

## Common problems

| What you see | What to do |
| --- | --- |
| The browser warns about the local certificate | Follow the certificate trust step for your system in the [installation guide](INSTALLATION.md), then restart the browser and reopen `https://localhost:3000`. Do not switch to an insecure address. |
| Panel says Twitch needs reconnection | Open **Channel connection**, reconnect the same channel, and approve the requested access. The panel and saved work remain available while reconnecting. |
| Channel is ineligible or points rewards are unavailable | Only Twitch Affiliates/Partners with Channel Points can use reward-backed queues in this version. Manual-only ineligible-channel support is planned, not yet available. |
| A reward is pending or an operation is uncertain | Open **Twitch sync & point refunds** or **Channel connection**, review the message, and use its retry/sync/recovery action. Do not assume points changed until confirmed. |
| A reward redemption does not appear in the queue | Confirm that the viewer redeemed this bot's own reward, that the queue is open, and that the channel connection is healthy. Other apps' rewards are not adopted. Use **Reconcile now** on the connection page when available. |
| A chat command is ignored | Check the queue spelling, command list with `!queue comandos` or `!<queue> comandos`, and the sender's allowed role. Management commands require streamer/moderator access. |
| A viewer cannot join | There is no viewer self-join command. They must redeem the queue reward or be added by the streamer/moderator. |
| Queue is closed | New reward redemptions are paused. The streamer/moderator can use `!<queue> abrir`; existing people can still be served. |
| A call did not start an absence timer | The bot starts it only after chat confirms the call message. Check the call in the panel and retry the notification if offered. |

## Privacy and safety

The app is intended to listen only on this computer by default. The saved queue data and connection secrets stay in local app storage. Anyone with access to the computer or its saved app files may be able to access that information; local storage is not a promise of disk encryption.

The app uses Twitch account identity, chat role badges, queue entries, the own refund list (Twitch account number and label), optional public game UID, reward status, and the minimum connection details needed to run. It should not receive passwords, Twitch secrets in chat, Genshin login details, payment receipts, or private messages. Chat text is treated as untrusted input; rejected text is not meant to be repeated back.

For a visible UID queue, tell viewers clearly that the UID may be shown publicly. Use the visibility settings for the queue list, call message, and OBS widget. If a one-time OBS link is exposed, revoke or regenerate it. Do not share installation folders, saved data, or local secret files publicly.

## What is not available yet

**Available now:** local queue management, reward-based admissions for eligible channels, manual admissions, audited operator-verified priority, command permissions, point-operation tracking, account labels, Twitch recovery controls, and local OBS widgets on the verified platform.

**Planned, not available in this version:** manual-only queue operation for channels ineligible for Channel Points; multi-channel operation; Discord/private messaging; automatic verification or processing of PIX, Bits, or subscriptions; and public OBS hosting.

There is no viewer self-enrollment command, game-account verification, payment collection, or second bot account.

## Items to confirm

- The project includes automated tests and local integration evidence. A complete eligible-channel live session that creates/opens a reward, receives a viewer redemption, and confirms real cancellation/fulfillment has not been verified.
- An authorized read-only Twitch health check was recorded, but it does not verify reward writes, chat delivery, or real points changes.
- Invalid-UID redemptions are recorded for cancellation without creating a queue entry. The explanatory chat notice is sent when the queue's **joining** notices are on (see **Chat notices**); live delivery on Twitch has not been verified.
- A prior Windows run reported an input-redirection warning from the now-removed startup helper. The replacement single-file installer is tested on native Windows CI; an operator run on a Windows computer is still needed to confirm the full Docker Desktop flow.
- macOS setup and OBS certificate trust have not been tested by this project.
- The global chat roots `!fila`, `!queue`, and `!cola` work in every panel language. Queue slugs and aliases remain the streamer-defined identifiers.
- Installer tests use an isolated fake Docker executable. They do not claim that a real data-preserving update or uninstall was performed on an operator's computer.

## How this guide was verified

This guide was compared with the [project README](../README.md), [integration notes](integrations.md), [story progress](stories.md), and the current queue, command, and recovery behavior. Planned work was not presented as available.
