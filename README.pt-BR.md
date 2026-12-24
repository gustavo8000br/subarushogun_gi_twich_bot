# Bot de filas da Twitch para Genshin Impact

[![CI](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/actions/workflows/ci.yml)
[![Status: beta](https://img.shields.io/badge/status-beta-8a2be2)](VERSION)
[![JavaScript ESM](https://img.shields.io/badge/JavaScript-ESM-f7df1e?logo=javascript&logoColor=222)](package.json)
[![Docker Compose v2](https://img.shields.io/badge/Docker-Compose_v2-2496ed?logo=docker&logoColor=white)](compose.yaml)
[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-yellow.svg)](LICENSE)

[English](README.md) | Português (Brasil)

Um **chatbot da Twitch com painel local para o streamer** organizar filas de Genshin Impact. Execute no seu computador; o app mantém o PostgreSQL e os segredos operacionais em volumes Docker locais.

> **Beta:** a última pre-release publicada, com os instaladores, é a `v0.4.0-916b385-beta` (2026-12-24); veja o [changelog beta](docs/pt-BR/CHANGELOG-beta.md). Escritas reais de recompensas/pontos e avisos ao vivo no chat não foram verificados.

## Início rápido

1. Instale/inicie Docker Engine ou Docker Desktop com Compose v2; se necessário, o instalador oferece instruções oficiais do fornecedor.
2. Baixe e execute o instalador para seu sistema em [GitHub Releases](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/releases) (as builds atuais são marcadas como pre-release). O app do usuário usa imagem pré-compilada; não exige Node.js, npm, clone do código nem build local. Consulte a [disponibilidade do instalador](docs/pt-BR/INSTALADORES.md).
3. Escolha **Instalar / Iniciar**, confie no certificado local e abra a URL do painel mostrada pelo instalador, conforme [Instalação](docs/pt-BR/INSTALACAO.md).
4. Conecte seu aplicativo Twitch em **Conexão do canal**. O [manual do usuário](docs/MANUAL_DE_USUARIO-pt_BR.md) explica filas, comandos, widgets OBS, recuperação, atualização e desinstalação.

Desenvolvedores: consulte [Desenvolvimento](docs/pt-BR/DESENVOLVIMENTO.md): execute `npm ci` uma vez e depois `npm run dev` para HTTPS com hot reload e banco de desenvolvimento isolado.

## Documentação

| Guia | Conteúdo |
| --- | --- |
| [Guia de download do instalador](docs/pt-BR/INSTALADORES.md) | Onde encontrar o instalador unificado, como abrir, opções do menu e efeitos sobre os dados |
| [Instalação](docs/pt-BR/INSTALACAO.md) | Requisitos, primeira execução em Windows/Linux/macOS, confiança HTTPS e configuração Twitch |
| [Manual do usuário](docs/MANUAL_DE_USUARIO-pt_BR.md) | Filas, comandos, painel, Pontos do Canal, OBS, operação e recuperação |
| [Desenvolvimento](docs/pt-BR/DESENVOLVIMENTO.md) | Ferramentas, testes, CI e estrutura do repositório |
| [Como contribuir](docs/pt-BR/CONTRIBUICAO.md) | TDD, documentação bilíngue, padrão de README, Conventional Commits e fluxo de PR |
| [Roadmap](docs/pt-BR/ROADMAP.md) | Estado atual das stories e issues |
| [Integrações](docs/pt-BR/integrations.md) · [Versionamento](docs/pt-BR/VERSIONING.md) | Referências técnicas e identidade de versão |
| [Stories](docs/pt-BR/stories.md) · [Changelog](docs/pt-BR/CHANGELOG.md) | Evidências de aceite e mudanças para usuários |

Cada guia aponta para sua versão em português brasileiro. A interface, ajuda e mensagens do chat oferecem pt-BR, inglês, espanhol e locales comunitários completos.

## O que o bot faz

- Funciona como chatbot da Twitch e painel local do streamer para várias filas personalizadas.
- Recebe viewers por recompensas próprias de Pontos do Canal ou inclusão manual autorizada; viewer não pode se inscrever pelo chat nem pelo painel.
- Acompanha ordem, chamadas, atendimento, adiamento e restauração de ausentes, estado das operações de pontos (permitindo marcar conflitos como conferidos) e recuperação após interrupções.
- Envia avisos no chat por fila (entrada, atendimento, estado da fila, reordenação) e anuncia todo início de atendimento.
- Aceita palavras de comando em português, inglês ou espanhol em qualquer idioma do painel; responde no idioma do painel.
- Oferece widgets locais de Browser Source para OBS, inclusive o próximo da fila. A configuração OBS nativa validada usa Ubuntu 24.04 e OBS Studio 32.2.2 / CEF 127; a confiança do certificado no OBS para Windows/macOS não foi verificada.
- Guarda uma lista própria de estorno de pessoas de confiança; nenhuma fila a usa ainda.
- Não solicita credenciais de Genshin, processa pagamentos nem envia mensagens privadas.

## Comandos

No chat (troque `<fila>` pelo nome da fila; todas as palavras e cargos estão no [manual do usuário](docs/MANUAL_DE_USUARIO-pt_BR.md)): `!<fila>`, `!<fila> posicao`, `!<fila> presente`, `!<fila> sair` para viewers; `!<fila> proximo`, `atender`, `concluir` para streamer e moderadores; `!fila comandos` e `!fila ping`.

A partir do código-fonte (Node.js `24.24.0`, Docker Compose v2):

| Comando | O que faz |
| --- | --- |
| `npm ci` | Instala as dependências fixadas |
| `npm run dev` | Painel HTTPS em `https://localhost:3000` com hot reload e banco isolado |
| `npm run dev:stop` | Para tudo e **apaga o banco de desenvolvimento**; use `-- --keep-data` para mantê-lo |
| `npm run lint` · `npm run typecheck` · `npm test` | Verificações de qualidade |
| `npm run build` | Constrói a imagem localmente |

## Estado do projeto

A versão `0.4.0-beta` está publicada como pre-release. O estado das stories fica no Linear e é resumido no [índice de stories](docs/pt-BR/stories.md) e no [roadmap](docs/pt-BR/ROADMAP.md). A OPS-5 gera um artefato de instalador por sistema desktop; verificações nativas na CI e aceite no computador do usuário são acompanhados separadamente, e o aceite de operador em Windows/macOS segue pendente.

## Como contribuir

O repositório-fonte é público. Para conhecer os requisitos de contribuição, comece por [Como contribuir](docs/pt-BR/CONTRIBUICAO.md) e [Desenvolvimento](docs/pt-BR/DESENVOLVIMENTO.md). Mudanças de comportamento seguem Red → Green → Refactor test-first; a documentação afetada é mantida em inglês e pt-BR.

## Dados e licença

O banco e os segredos operacionais são locais e podem conter informações sensíveis. Não compartilhe volumes Docker, dumps de banco, arquivos `.env`, tokens ou logs com dados sensíveis. Persistência em volume local não garante criptografia em repouso.

Licenciado sob a [Licença MIT](LICENSE).
