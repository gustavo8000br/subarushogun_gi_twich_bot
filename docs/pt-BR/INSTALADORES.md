# Baixar e usar o instalador

[English](../INSTALLERS.md) · [Voltar ao README](../../README.pt-BR.md)

O projeto oferece um único arquivo de instalador por sistema operacional suportado. Ele reúne **Instalar / Iniciar**, **Atualizar** e **Desinstalar** em um menu. Você não precisa instalar Node.js/npm, clonar o repositório-fonte ou compilar a imagem: o instalador baixa a imagem GHCR pré-compilada correspondente à release. A imagem `main` serve para builds de CI/manutenção, não é o padrão de instalação do usuário final.

## Baixar uma release

Baixe o instalador na página pública de [GitHub Releases](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/releases). Escolha a versão desejada, leia as notas e baixe o único arquivo do seu sistema:

- Windows: `subarushogun_twich_bot_setup.bat`
- macOS: `subarushogun_twich_bot_setup.command`
- Linux: `subarushogun_twich_bot_setup.sh`

A descrição de cada release contém as mudanças para usuários das seções correspondentes à versão em `CHANGELOG-<stage>.md` e `docs/pt-BR/CHANGELOG-<stage>.md`. A tag e o título usam a identidade completa da versão. Somente o proprietário do repositório pode acionar manualmente o workflow a partir da `main`; ele deriva a tag de versão desse commit, empacota e abre um instalador em cada runner nativo e então cria a tag e publica juntos os três arquivos e as notas bilíngues (prerelease para `alpha`/`beta`/`rc`). Push comum de branch nunca cria release.

**Estado das releases:** a última pre-release, [`v0.4.0-916b385-beta`](https://github.com/gustavo8000br/subarushogun_gi_twich_bot/releases/tag/v0.4.0-916b385-beta), foi publicada em 2026-12-24 com os três instaladores. Ela não inclui o trabalho mesclado depois dessa release. A primeira foi a `v0.3.0-0d0b595-beta` (2026-11-06). A data da beta não está definida para a `v1.0.0`: ela depende da meta de lançamento do `AGENTS.md` (pelo menos 80% das funcionalidades planejadas testadas e funcionais), e a aceitação completa da FND-9 e o aceite nativo no Windows seguem pendentes. Artefatos do GitHub Actions são builds temporários de engenharia/QA, não o caminho de download para usuários.

**Estado do GHCR:** o repositório-fonte e o pacote da imagem são públicos; um pull anônimo foi conferido em 2026-12-23 e respondeu para `main` e para a tag da release. Se um pull anônimo falhar, consulte o [guia de instalação](INSTALACAO.md).

## Abrir o instalador

### Windows

1. Instale e inicie o Docker Desktop com containers Linux.
2. Abra o arquivo `.bat` baixado com clique duplo ou pelo Prompt de Comando/PowerShell. Ele funciona em caminhos com espaços.
3. Escolha **Instalar / Iniciar**, **Atualizar** ou **Desinstalar**. Na primeira instalação, escolha o idioma do produto e a porta; os padrões são pt-BR e `3000`.

Se o Windows bloquear o arquivo, confirme que ele veio da página GitHub Releases do projeto antes de liberá-lo nos controles de segurança do arquivo.

### macOS

1. Instale e inicie o Docker Desktop para Mac.
2. Abra o arquivo `.command` baixado pelo Finder. Se o macOS bloquear, confirme a origem e permita em **Ajustes do Sistema → Privacidade e Segurança**. Você também pode abrir o Terminal na pasta do download e executar:

   ```sh
   chmod +x subarushogun_twich_bot_setup.command
   ./subarushogun_twich_bot_setup.command
   ```

3. Escolha **Instalar / Iniciar**, **Atualizar** ou **Desinstalar** no menu.

### Linux

1. Instale Docker Engine e o plugin Docker Compose v2.
2. Abra um terminal na pasta onde baixou o arquivo `.sh`. Se ele estiver em `Downloads`, execute:

   ```sh
   sh "$HOME/Downloads/subarushogun_twich_bot_setup.sh"
   ```

   Troque o caminho se salvou o arquivo em outra pasta. Isso funciona mesmo quando o download não preserva a permissão executável. Para abrir depois, execute `chmod +x subarushogun_twich_bot_setup.sh` uma vez e então `./subarushogun_twich_bot_setup.sh`.
3. Escolha **Instalar / Iniciar**, **Atualizar** ou **Desinstalar** no menu.

## Escolhas de dados

| Opção do menu | Resultado |
| --- | --- |
| **Instalar / Iniciar** | Cria ou inicia o app local. Instalações existentes podem manter ou alterar idioma e porta. |
| **Atualizar → Manter dados** | Atualiza o app preservando volumes de banco/segredos e configurações. |
| **Atualizar → Apagar dados e instalar do zero** | Exige confirmação digitada e então remove os dados deste produto antes de iniciar uma instalação limpa. |
| **Desinstalar → Manter dados** | Remove containers/redes deste projeto, imagens exclusivas sem uso e o Compose embutido; preserva volumes, configurações e certificado local. Imagens ainda usadas em outro lugar permanecem. |
| **Desinstalar → Apagar todos os dados do produto** | Exige confirmação digitada e então remove containers/redes, imagens exclusivas sem uso, volumes, configurações, segredos e certificado local deste projeto. |

## Comandos sem interação

O instalador aceita ações pela linha de comando para scripts e ambientes gerenciados. “Silencioso” significa **sem perguntas interativas**; ele ainda exibe progresso localizado, falhas e a URL do painel, e não abre o navegador. Uma instalação sem interação usa pt-BR e porta `3000` por padrão, salvo se `--locale` e `--port` forem informados. Atualizações preservam dados por padrão. A desinstalação também preserva dados por padrão. Apagar dados exige sempre `--erase-data` e `--confirm-erase`; não existe uma opção genérica `--yes` que ignore essa proteção.

```sh
# Linux
sh ./subarushogun_twich_bot_setup.sh --silent install --locale pt-BR --port 3000
sh ./subarushogun_twich_bot_setup.sh --silent update
sh ./subarushogun_twich_bot_setup.sh --silent uninstall --keep-data
sh ./subarushogun_twich_bot_setup.sh --silent uninstall --erase-data --confirm-erase

# macOS
./subarushogun_twich_bot_setup.command --silent install --locale en --port 3000
./subarushogun_twich_bot_setup.command --silent update

# Windows PowerShell ou Prompt de Comando
.\subarushogun_twich_bot_setup.bat --silent install --locale en --port 3000
.\subarushogun_twich_bot_setup.bat --silent update
```

Para uma atualização limpa, use `--silent update --erase-data --confirm-erase`. As duas flags de confirmação precisam ser explícitas; opções inválidas ou contraditórias encerram antes de alterar recursos Docker. `--help` lista a sintaxe aceita.

A desinstalação remove containers e redes deste projeto Compose e imagens do produto que nenhum container restante utiliza. Uma imagem compartilhada por outro container é preservada. **Manter dados** verifica que os volumes do projeto continuam presentes; **Apagar todos os dados** remove somente os volumes do projeto após confirmação e verifica a remoção. Se não conseguir validar a limpeza, o instalador informa desinstalação incompleta em vez de declarar sucesso. A mensagem de que não encontrou uma instalação gerenciada significa que nada foi removido.

O instalador não remove Docker, WSL, virtualização, pacotes do sistema nem outras dependências compartilhadas do host. Se desejar, remova-as manualmente pelas instruções dos fornecedores. Não use `docker compose down -v` como comando normal para parar ou atualizar: ele apaga dados salvos.

Para confiança do certificado, configuração Twitch e requisitos completos, consulte o [guia de instalação](INSTALACAO.md). Para a operação diária, consulte o [manual do usuário](../MANUAL_DE_USUARIO-pt_BR.md).
