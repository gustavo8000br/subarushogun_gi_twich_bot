# Installation guide

[Leia em português brasileiro](pt-BR/INSTALACAO.md) · [Back to README](../README.md)

This guide covers host requirements, first startup, local HTTPS trust, and Twitch setup. For a quick per-platform download and menu walkthrough, see [Download and use the installer](INSTALLERS.md). For queue and panel use, see the [user guide](USER_GUIDE-en_US.md).

## Requirements

- A 64-bit computer running Docker Engine or Docker Desktop in Linux-container mode, with the Docker Compose v2 plugin (`docker compose`) and permission to run Docker commands.
- A supported 64-bit `amd64`/`x86_64` or `arm64`/`aarch64` host architecture. The published application image currently targets Linux `amd64` and `arm64`.
- A current browser on the same computer that can trust a local certificate authority.
- Internet access for GHCR image pulls and Twitch connectivity.
- The source repository and the GHCR image package are public, so no GitHub login is needed (anonymous pull checked on 2026-12-23). Only if a pull fails, follow the login step for your system below; never put a token in project files.
- Node.js, npm, PostgreSQL, Git, and a compiler are not needed on the host to run the end-user installer. It pulls a prebuilt image; users do not build the application locally. Node.js `24.24.0` is only needed for development.

### Host platforms

- **Ubuntu/Linux:** Ubuntu 24.04 LTS x86-64 with Docker Engine and Compose v2 is the validated Linux setup. Other distributions need a compatible shell and Docker installation and have not all been tested.
- **Windows:** Docker Desktop with the WSL 2 backend and Linux containers. Check [Docker's current Windows requirements](https://docs.docker.com/desktop/setup/install/windows-install/) before installing; Windows Server is not supported by Docker Desktop.
- **macOS:** Docker Desktop for Mac with Linux containers. Host behavior has not been validated by this project.

### Approximate hardware estimates

These are **approximate estimates for the current beta**, not guaranteed minimums. Actual use depends on product version, operating system, queue history, logs, and other applications. Requirements may change between versions and will be reviewed as usage is measured. A normal installation pulls a prebuilt image; users do not build the application image locally.

- CPU: about 2 logical cores available to Docker for normal operation.
- Memory: about 4 GB available to Docker; 8 GB system RAM is a practical target. Docker Desktop for Mac itself requires at least 4 GB RAM.
- Disk: about 10 GB free for downloaded images, database/secrets volumes, logs, and updates.
- No dedicated GPU is required.

Local image builds are needed only by maintainers/CI and can require additional CPU, memory, and disk for build cache; ordinary development uses `npm run dev`. End users pull a prebuilt image through the installer. See the [development guide](DEVELOPMENT.md).

Windows figures also reflect Docker Desktop prerequisites. Check the current [Windows guide](https://docs.docker.com/desktop/setup/install/windows-install/), [Ubuntu Engine instructions](https://docs.docker.com/engine/install/ubuntu/), [Linux post-install guide](https://docs.docker.com/engine/install/linux-postinstall/), or [Compose plugin instructions](https://docs.docker.com/compose/install/linux/) for platform requirements.

## First startup

OPS-5 provides **one unified installer file per operating system**. Each file opens a menu for **Install / Start**, **Update**, or **Uninstall**; there are no separate updater or uninstaller downloads. When available, download the platform file from the public [GitHub Releases page](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/releases). Each release contains one installer for Windows, macOS, and Linux, with user-facing notes in English and pt-BR taken from the matching sections of both public changelogs. The latest pre-release, `v0.4.0-916b385-beta`, was published on 2026-12-24; native Windows/macOS operator acceptance is still pending. CI artifacts are temporary engineering/QA builds, not the end-user download path. The installer includes its Compose configuration, so end users do not clone the source repository. The GHCR image package allows anonymous pulls (checked on 2026-12-23), and the release workflow checks an anonymous pull before publishing. On Linux, run the downloaded `.sh` file from its saved location as shown under [Ubuntu/Linux](#ubuntulinux).

The first launch asks for the product language (pt-BR, English, or Spanish) and host port (3000 by default), then shows the exact panel and Twitch callback addresses. The product language can later be changed in the panel. If port 3000 is occupied, choose another port; the installer never changes it silently.

If Docker/Compose is unavailable, the installer asks before opening the official vendor instructions for your system. Install Docker yourself, accept its terms, enable WSL/virtualization, restart if required, and reopen the installer. It does not elevate privileges or alter system virtualization automatically.

### Windows

1. Install and start Docker Desktop with Linux containers. Its WSL 2 backend requires Windows prerequisites; use the current [official Windows installation guide](https://docs.docker.com/desktop/setup/install/windows-install/). Docker Desktop is not supported on Windows Server.
   In PowerShell, `wsl --version` reports the installed WSL version. If WSL is missing or needs an update, follow Microsoft's current WSL setup instructions and restart when Windows requests it.
2. Only if an anonymous pull from GHCR fails, authenticate in PowerShell with an account authorized for the package:

   ```powershell
   docker login ghcr.io --username YOUR_GITHUB_USERNAME
   ```

   Enter a classic GitHub token with `read:packages` at the password prompt. Do not put it in a file. Skip this step whenever an anonymous pull succeeds.
3. Open the downloaded release file `subarushogun_twich_bot_setup.bat` (double-click or run it from Command Prompt/PowerShell). Choose **Install / Start**, the language, and port. The file is self-contained and works from paths containing spaces.
4. The installer starts Compose, waits for health, and opens the panel. The public local CA is at `%LOCALAPPDATA%\SubaruShogun\subarushogun-gi-twitch-bot\.local\localhost-ca.crt`. To trust it for the current Windows user:

   ```powershell
   Import-Certificate -FilePath (Join-Path $env:LOCALAPPDATA 'SubaruShogun\subarushogun-gi-twitch-bot\.local\localhost-ca.crt') -CertStoreLocation Cert:\CurrentUser\Root
   ```

5. Open the panel URL printed by the installer. If you chose another port, use that port in the URL and register its exact `/callback` URL in Twitch.

### Ubuntu/Linux

1. Install Docker Engine and the Compose plugin. Ubuntu 24.04 LTS is the Linux environment validated by this project; see Docker's [supported Linux installation procedures](https://docs.docker.com/engine/install/).
2. If an anonymous pull from GHCR fails, run `docker login ghcr.io --username YOUR_GITHUB_USERNAME` with an account authorized for the package and enter a classic GitHub token with `read:packages`. Never store the token with the installer or in `.env`. Skip this step whenever an anonymous pull succeeds.
3. Download `subarushogun_twich_bot_setup.sh` from the release page. If you saved it in `Downloads`, open a terminal and run:

   ```sh
   sh "$HOME/Downloads/subarushogun_twich_bot_setup.sh"
   ```

   Replace the path if you saved it elsewhere. This works even without executable permission. For later launches, run `chmod +x subarushogun_twich_bot_setup.sh` once and then `./subarushogun_twich_bot_setup.sh`. A graphical launcher without an interactive terminal receives a clear exit message.
4. Trust the local CA generated under `$HOME/.local/share/subarushogun-gi-twitch-bot/.local/localhost-ca.crt`:

   ```sh
   sudo install -Dm644 "$HOME/.local/share/subarushogun-gi-twitch-bot/.local/localhost-ca.crt" /usr/local/share/ca-certificates/queuebot-localhost-ca.crt
   sudo update-ca-certificates
   ```

   This updates the system store only; a browser may not use it:

   - **Chrome/Chromium:** on Linux it uses the NSS Shared DB ([Chromium documentation](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/linux/cert_management.md)). Import the file at `chrome://settings/certificates` (**Manage Certificates**), or with `certutil`. Since version 146 the default database is `$HOME/.local/share/pki/nssdb`:

     ```sh
     certutil -d sql:$HOME/.local/share/pki/nssdb -A -t "C,," -n queuebot-localhost -i "$HOME/.local/share/subarushogun-gi-twitch-bot/.local/localhost-ca.crt"
     ```

   - **Firefox:** the setting that imports system roots (`ImportEnterpriseRoots`) only works on Windows and macOS. For Linux, Mozilla documents the [`Certificates` → `Install` policy](https://firefox-admin-docs.mozilla.org/reference/policies/certificates/).

5. Open the panel URL printed by the installer. The displayed callback matches the selected port.

### macOS

1. Install and open [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/). Docker supports the current and two previous major macOS releases and requires at least 4 GB RAM; check its current requirements before installing. This project's installer smoke test runs on a GitHub-hosted macOS runner; a physical Mac operator run is still separate acceptance.
2. If an anonymous pull from GHCR fails, authenticate with `docker login ghcr.io --username YOUR_GITHUB_USERNAME` using an account authorized for the package and a classic GitHub token with `read:packages`. Skip this step whenever an anonymous pull succeeds.
3. Open `subarushogun_twich_bot_setup.command` from the release download in Finder. If Gatekeeper blocks a downloaded unsigned command file, verify its source and use the macOS security prompt/Privacy & Security controls to allow it, or run it from Terminal with `chmod +x subarushogun_twich_bot_setup.command && ./subarushogun_twich_bot_setup.command`.
4. Trust the local CA at `~/Library/Application Support/SubaruShogun/subarushogun-gi-twitch-bot/.local/localhost-ca.crt` in Keychain Access. The CLI trust command is:

   ```sh
   security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db "$HOME/Library/Application Support/SubaruShogun/subarushogun-gi-twitch-bot/.local/localhost-ca.crt"
   ```

5. Open the panel and callback addresses printed by the installer.

## Installation folder, stop, restart, and logs

The installer keeps `compose.yaml`, `.env`, and the public CA in one installation folder:

| System | Default folder |
| --- | --- |
| Windows | `%LOCALAPPDATA%\SubaruShogun\subarushogun-gi-twitch-bot` |
| Linux | `$HOME/.local/share/subarushogun-gi-twitch-bot` (under `$XDG_DATA_HOME` when set) |
| macOS | `$HOME/Library/Application Support/SubaruShogun/subarushogun-gi-twitch-bot` |

To use another folder, set `QUEUEBOT_INSTALL_HOME` to an absolute path **every time** you open the installer (install, update, and uninstall); the choice is not saved. Use a dedicated folder: **Uninstall → Erase all product data** deletes the whole folder, including any other files in it.

```sh
# Linux/macOS
QUEUEBOT_INSTALL_HOME="$HOME/queuebot" sh "$HOME/Downloads/subarushogun_twich_bot_setup.sh"
```

```powershell
# Windows PowerShell
$env:QUEUEBOT_INSTALL_HOME = 'D:\queuebot'
.\subarushogun_twich_bot_setup.bat
```

The CA path changes with it, to `<folder>/.local/localhost-ca.crt`; use that path in the trust commands above. Changing the folder does not create a second, separate installation: the Docker project name and volumes stay the same.

To stop the app and start it again without removing data, run Compose **inside the installation folder** (replace the path if you chose another one):

```sh
# Linux (on macOS, use the folder from the table)
cd "$HOME/.local/share/subarushogun-gi-twitch-bot"
docker compose stop
docker compose start
```

```powershell
# Windows PowerShell
Set-Location (Join-Path $env:LOCALAPPDATA 'SubaruShogun\subarushogun-gi-twitch-bot')
docker compose stop
docker compose start
```

If the installer suggests `docker compose logs -f bot`, run it from that same folder; elsewhere Compose does not find this project's `compose.yaml`.

## Connect the Twitch channel

1. Open the panel at `https://localhost:3000` and note the exact callback address, normally `https://localhost:3000/callback`.
2. In the [Twitch Developer Console](https://dev.twitch.tv/console/apps), create a confidential app and register that exact HTTPS callback. Protocol, host, port, and path must match. Enable the Twitch account security requested by Twitch.
3. Enter Client ID and Client Secret in the local panel, validate/save, then select **Connect with Twitch** and approve the requested scopes. Secrets and tokens are not entered in `.env`, YAML, chat, issues, or screenshots.
4. Confirm the expected channel identity in the panel. Reward-backed queues require Affiliate/Partner eligibility and Channel Points. The panel explains ineligible status; see the [user guide](USER_GUIDE-en_US.md) for current product limits.

The local CA is private to this installation, not a public certificate authority. Its private key stays in the Docker secrets volume; only the public certificate is exported. If that volume is removed, bootstrap creates a new CA. On Windows, remove the old trust entry through `certmgr.msc` under **Trusted Root Certification Authorities > Certificates**.

## Advanced host port

Port `3000` is not changed automatically when occupied. Open the installer, choose **Install / Start**, and decline to keep the current settings when prompted. Select the product language and new port; the installer prints the matching panel and callback URLs. Register that exact callback with Twitch. For daily operation, updates, and uninstall choices, see the [user guide](USER_GUIDE-en_US.md).
