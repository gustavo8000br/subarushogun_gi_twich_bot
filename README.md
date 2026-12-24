# Genshin Twitch Queue Bot

[![CI](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/actions/workflows/ci.yml)
[![Status: beta](https://img.shields.io/badge/status-beta-8a2be2)](VERSION)
[![JavaScript ESM](https://img.shields.io/badge/JavaScript-ESM-f7df1e?logo=javascript&logoColor=222)](package.json)
[![Docker Compose v2](https://img.shields.io/badge/Docker-Compose_v2-2496ed?logo=docker&logoColor=white)](compose.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

English | [Português brasileiro](README.pt-BR.md)

A local-first **Twitch chat bot with a streamer control panel** for Genshin Impact queues. Run it on your own computer; the app keeps its PostgreSQL data and operational secrets in local Docker volumes.

> **Beta:** the latest published pre-release, with the installers, is `v0.4.0-916b385-beta` (2026-12-24); see the [beta changelog](CHANGELOG-beta.md). Live reward/point writes and live chat notices are not verified.

## Quick start

1. Install/start Docker Engine or Docker Desktop with Compose v2; the installer offers the vendor's official setup instructions if needed.
2. Download and run the platform installer from [GitHub Releases](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/releases) (current builds are marked pre-release). The end-user app uses a prebuilt image; no Node.js, npm, source checkout, or local build is required. See [installer availability](docs/INSTALLERS.md).
3. Choose **Install / Start**, then trust the local certificate and open the panel URL shown by the installer as described in [Installation](docs/INSTALLATION.md).
4. Connect your Twitch app in **Channel connection**. The [user guide](docs/USER_GUIDE-en_US.md) covers queues, chat commands, OBS widgets, recovery, updates, and uninstall.

Developers: use [Development](docs/DEVELOPMENT.md): run `npm ci` once, then `npm run dev` for HTTPS hot reload and an isolated development database.

## Documentation

| Guide | Covers |
| --- | --- |
| [Installer download guide](docs/INSTALLERS.md) | Where to find the unified installer, how to open it, menu choices, and data behavior |
| [Installation](docs/INSTALLATION.md) | Requirements, first run on Windows/Linux/macOS, HTTPS trust, Twitch setup |
| [User guide](docs/USER_GUIDE-en_US.md) | Queues, commands, panel, Channel Points, OBS, daily operation, recovery |
| [Development](docs/DEVELOPMENT.md) | Tooling, tests, CI, and repository structure |
| [Contributing](docs/CONTRIBUTING.md) | TDD, bilingual docs, README rules, Conventional Commits, PR flow |
| [Roadmap](docs/ROADMAP.md) | Current story and issue status |
| [Integrations](docs/integrations.md) · [Versioning](docs/VERSIONING.md) | Technical references and release identity |
| [Stories](docs/stories.md) · [Changelog](CHANGELOG.md) | Acceptance evidence and user-facing changes |

Each guide links to its Brazilian Portuguese version. Product UI, help, and chat copy support Brazilian Portuguese, English, Spanish, and complete community locales.

## What the bot does

- Runs as a Twitch chatbot and local streamer panel for multiple named queues.
- Accepts viewers through queue-specific Channel Points rewards or authorized manual addition; viewers cannot self-join by chat command or panel.
- Tracks queue order, calls, service, postpone and restore of absent viewers, point-operation status (with a way to mark conflicts as reviewed) and recovery after interruption.
- Sends per-queue chat notices (joining, service, queue state, reordering) and announces every service start.
- Accepts chat command words in Portuguese, English or Spanish in any panel language; replies use the panel language.
- Provides local OBS Browser Source widgets, including the next person waiting. The validated native OBS setup is Ubuntu 24.04 with OBS Studio 32.2.2 / CEF 127; Windows/macOS OBS certificate trust remains unverified.
- Stores an own refund list of trusted people; no queue uses it yet.
- Does not ask for Genshin credentials, process payments, or send private messages.

## Commands

In chat (replace `<queue>` with the queue name; all words and roles are in the [user guide](docs/USER_GUIDE-en_US.md)): `!<queue>`, `!<queue> position`, `!<queue> present`, `!<queue> leave` for viewers; `!<queue> next`, `serve`, `complete` for the streamer and moderators; `!queue commands` and `!queue ping`.

From a source checkout (Node.js `24.24.0`, Docker Compose v2):

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the locked dependencies |
| `npm run dev` | HTTPS panel at `https://localhost:3000` with hot reload and an isolated database |
| `npm run dev:stop` | Stops it and **deletes the development database**; add `-- --keep-data` to keep it |
| `npm run lint` · `npm run typecheck` · `npm test` | Quality checks |
| `npm run build` | Builds the image locally |

## Project status

Version `0.4.0-beta` is published as a pre-release. Story status is tracked in Linear and summarized in the [story index](docs/stories.md) and [roadmap](docs/ROADMAP.md). OPS-5 provides one installer artifact per desktop OS; native CI checks and user-machine acceptance are tracked separately, and Windows/macOS operator acceptance is still pending.

## Contributing

The source repository is public. For contribution requirements, start with [Contributing](docs/CONTRIBUTING.md) and [Development](docs/DEVELOPMENT.md). Product behavior follows test-first Red → Green → Refactor, and affected documentation is maintained in English and pt-BR.

## Data and license

The database and operational secrets are local and may contain sensitive information. Do not share Docker volumes, database dumps, `.env` files, tokens, or logs containing sensitive data. Local volume persistence does not guarantee encryption at rest.

Released under the [MIT License](LICENSE).
