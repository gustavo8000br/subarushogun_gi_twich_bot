import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

describe('foundation operator documentation contract', () => {
  it('puts each shipping changelog version above its own entries in both languages', async () => {
    const [englishPublic, englishInternal, portuguesePublic, portugueseInternal] = await Promise.all([
      read('CHANGELOG-alpha.md'), read('CHANGELOG_INTERNAL.md'),
      read('docs/pt-BR/CHANGELOG-alpha.md'), read('docs/pt-BR/CHANGELOG_INTERNAL.md'),
    ]);

    for (const changelog of [englishPublic, englishInternal, portuguesePublic, portugueseInternal]) {
      expect(changelog.indexOf('## v0.4.0-alpha')).toBeGreaterThanOrEqual(0);
      expect(changelog.indexOf('## v0.3.0-alpha')).toBeGreaterThan(changelog.indexOf('## v0.4.0-alpha'));
    }
  });
  it('keeps issue and pull request references out of every public changelog', async () => {
    const tracking = /#\d+|\bissues?\b|(?<![\p{L}\d])PRs?(?![\p{L}\d])|\b[Pp]ull [Rr]equests?\b|\/(?:issues|pull)\/\d|linear\.app|\bRAI-\d+|\bD-\d+/u;
    for (const stage of ['alpha', 'beta', 'rc', 'stable']) {
      for (const path of [`CHANGELOG-${stage}.md`, `docs/pt-BR/CHANGELOG-${stage}.md`]) {
        expect({ path, match: (await read(path)).match(tracking)?.[0] ?? null }).toEqual({ path, match: null });
      }
    }
    for (const path of ['CHANGELOG.md', 'docs/pt-BR/CHANGELOG.md']) expect(await read(path)).not.toMatch(tracking);
    expect(await read('AGENTS.md')).toContain('changelogs públicos não citam issues (GitHub ou Linear) nem PRs');
  });
  it('provides linked public changelog files for every release stage', async () => {
    const stages = ['alpha', 'beta', 'rc', 'stable'];
    for (const stage of stages) {
      const [english, portuguese] = await Promise.all([
        read(`CHANGELOG-${stage}.md`), read(`docs/pt-BR/CHANGELOG-${stage}.md`),
      ]);
      expect(english).toContain(`docs/pt-BR/CHANGELOG-${stage}.md`);
      expect(portuguese).toContain(`../../CHANGELOG-${stage}.md`);
    }
    expect(await read('CHANGELOG.md')).toContain('[Stable](CHANGELOG-stable.md)');
    expect(await read('docs/pt-BR/CHANGELOG.md')).toContain('[Stable](../../CHANGELOG-stable.md)');
  });
  it('defines the owner-controlled per-PR version increment and release-stage policy in both languages', async () => {
    const [english, portuguese] = await Promise.all([
      read('docs/VERSIONING.md'), read('docs/pt-BR/VERSIONING.md'),
    ]);
    const englishPolicy = english.replaceAll('`', '');
    const portuguesePolicy = portuguese.replaceAll('`', '');
    expect(englishPolicy).toContain('Increment PATCH only for a fix to something already released.');
    expect(englishPolicy).toContain('Increment MINOR for a dense, coherent milestone');
    expect(englishPolicy).toContain('Increment MAJOR for an incompatible change to a public contract');
    expect(englishPolicy).toContain('Only the product owner may change the release stage.');
    expect(portuguesePolicy).toContain('Incremente PATCH somente para corrigir algo já lançado.');
    expect(portuguesePolicy).toContain('Incremente MINOR para um marco denso e coerente');
    expect(portuguesePolicy).toContain('Incremente MAJOR para uma mudança incompatível de um contrato público');
    expect(portuguesePolicy).toContain('Somente o proprietário do produto decide quando avançar o estágio.');
  });

  it('requires DevOps to update the linked issue after publishing a completed story', async () => {
    const instructions = await read('AGENTS.md');
    expect(instructions).toContain('O `@devops` atualiza a descrição e o estado do card Linear correspondente quando publicar uma story marcada como Done por PR');
    expect(instructions).toContain('comentários só são publicados se forem necessários');
  });

  it('tracks issues and the board in Linear, in the rules and in both operating documents', async () => {
    const [agents, claude, devops, english, portuguese] = await Promise.all([
      read('AGENTS.md'), read('CLAUDE.md'), read('.claude/agents/aiox-devops.md'),
      read('docs/process/linear-tracking.md'), read('docs/pt-BR/process/linear-tracking.md'),
    ]);
    expect(agents).toContain('substitui as GitHub Issues e o GitHub Project #5');
    expect(agents).toContain('A mudança do proprietário prevalece');
    expect(claude).toContain('@AGENTS.md');
    expect(agents).toContain('orca linear');
    expect(devops).toContain('orca linear save-issue');
    expect(devops).not.toContain('gh issue edit');
    for (const document of [english, portuguese]) {
      expect(document).toContain('**Bloqueado:**');
      expect(document).toContain('**Aguardando decisão:**');
      expect(document).toContain('orca linear');
    }
  });

  it('keeps public changelogs concise and readable without implementation jargon in both languages', async () => {
    const [english, portuguese] = await Promise.all([
      read('CHANGELOG-alpha.md'), read('docs/pt-BR/CHANGELOG-alpha.md'),
    ]);
    const technicalTerms = /advisory lock|outbox|retry-after|qemu|prisma|opengrep|ghcr|linux\/amd64|linux\/arm64|959\s*mb|musl|endpoint|ci quality gates|identidade runtime|identidade de runtime|backoff|worker durável/i;
    for (const document of [english, portuguese]) {
      expect(document).not.toMatch(technicalTerms);
      expect(document).toContain('v0.3.0-alpha');
      expect(document).toContain('v0.2.0-alpha');
      expect(document).toContain('v0.1.0-3e0c935-alpha');
      const releaseSections = document.split(/^## /m).slice(1);
      for (const section of releaseSections) {
        const bulletCount = section.split('\n').filter((line) => /^-\s/.test(line)).length;
        expect(bulletCount).toBeLessThanOrEqual(5);
        expect(section.split('\n').filter((line) => /^-\s/.test(line)).join(' ')).not.toMatch(/\b(API|CI|SDK|UID|PostgreSQL|HTTPS|OAuth|Twitch Helix)\b/i);
      }
    }
    expect(english.toLowerCase()).toContain('streamer');
    expect(portuguese.toLowerCase()).toContain('streamer');
  });

  it('provides linked English and Brazilian Portuguese setup and operations guides', async () => {
    const [english, portuguese, englishGuide, portugueseGuide, englishUse, portugueseUse] = await Promise.all([
      read('README.md'), read('README.pt-BR.md'),
      read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md'),
      read('docs/USER_GUIDE-en_US.md'), read('docs/MANUAL_DE_USUARIO-pt_BR.md'),
    ]);
    expect(english).toContain('[Português brasileiro](README.pt-BR.md)');
    expect(portuguese).toContain('[English](README.md)');
    expect(english).toContain('docs/INSTALLATION.md');
    expect(portuguese).toContain('docs/pt-BR/INSTALACAO.md');
    expect(englishUse).toContain('[Leia em português brasileiro](MANUAL_DE_USUARIO-pt_BR.md)');
    expect(portugueseUse).toContain('[Read in English](USER_GUIDE-en_US.md)');
    for (const [document, terms] of [
      [englishGuide, ['Docker Compose', 'localhost:3000', 'volume']],
      [portugueseGuide, ['Docker Compose', 'localhost:3000', 'volume']],
      [englishUse, ['stop', 'update']],
      [portugueseUse, ['parar', 'atualizar']],
    ]) {
      for (const term of terms) expect(document.toLowerCase()).toContain(term.toLowerCase());
    }
    const [englishResearch, portugueseResearch] = await Promise.all([
      read('docs/stories/FND-6/ux-research.md'), read('docs/pt-BR/stories/FND-6/ux-research.md'),
    ]);
    for (const reference of ['Streamer.bot', 'StreamElements', 'Twitch Channel Points']) {
      expect(englishResearch).toContain(reference);
      expect(portugueseResearch).toContain(reference);
    }
  });

  it('documents the developer hot-reload and end-user prebuilt installer paths consistently', async () => {
    const [enReadme, ptReadme, enDev, ptDev, enInstaller, ptInstaller] = await Promise.all([
      read('README.md'), read('README.pt-BR.md'), read('docs/DEVELOPMENT.md'), read('docs/pt-BR/DESENVOLVIMENTO.md'),
      read('docs/INSTALLERS.md'), read('docs/pt-BR/INSTALADORES.md'),
    ]);
    for (const doc of [enReadme, ptReadme]) expect(doc).toContain('npm run dev');
    for (const doc of [enDev, ptDev]) {
      expect(doc).toContain('npm ci');
      expect(doc).toContain('npm run dev');
      expect(doc).toContain('https://localhost:${NEXT_DEV_PORT:-3000}');
      expect(doc).toContain('compose.build.yaml');
    }
    for (const doc of [enInstaller, ptInstaller]) {
      expect(doc.toLowerCase()).toMatch(/prebuilt.*image|imagem.*pré-compilada/);
      expect(doc.toLowerCase()).toContain('node.js/npm');
    }
  });

  it('documents version-scoped approximate hardware requirements and complete Windows HTTPS first run in both languages', async () => {
    const [english, portuguese] = await Promise.all([read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md')]);
    for (const term of ['Approximate', 'CPU', 'memory', 'GB', 'change between versions', 'Windows', 'WSL', 'wsl --version', 'Import-Certificate', 'https://localhost:3000/callback']) {
      expect(english.toLowerCase()).toContain(term.toLowerCase());
    }
    for (const term of ['aproximad', 'CPU', 'memória', 'GB', 'mudar entre versões', 'Windows', 'WSL', 'wsl --version', 'Import-Certificate', 'https://localhost:3000/callback']) {
      expect(portuguese.toLowerCase()).toContain(term.toLowerCase());
    }
    expect(english).toContain('docs.docker.com/desktop/setup/install/windows-install/');
    expect(portuguese).toContain('docs.docker.com/desktop/setup/install/windows-install/');
    const instructions = await read('AGENTS.md');
    expect(instructions.toLowerCase()).toContain('documentacao e obrigatoria');
    expect(instructions.toLowerCase()).toContain('em ingles e pt-br');
    expect(instructions.toLowerCase()).toContain('antes de concluir story ou pr');
  });

  it('documents Linux and macOS executable permissions before first start in both languages', async () => {
    const [english, portuguese] = await Promise.all([read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md')]);
    for (const document of [english, portuguese]) {
      expect(document).toContain('sh "$HOME/Downloads/subarushogun_twich_bot_setup.sh"');
      expect(document).toContain('chmod +x subarushogun_twich_bot_setup.sh');
      expect(document).toMatch(/### macOS/);
      expect(document).toContain('./subarushogun_twich_bot_setup.sh');
      expect(document).toContain('subarushogun_twich_bot_setup.command');
      expect(document).toContain('subarushogun_twich_bot_setup.bat');
      expect(document).toContain('Docker Desktop');
      expect(document).toContain('security add-trusted-cert');
    }
  });

  it('documents the single-file lifecycle menu and safe data choices in both languages', async () => {
    const [english, portuguese] = await Promise.all([read('docs/USER_GUIDE-en_US.md'), read('docs/MANUAL_DE_USUARIO-pt_BR.md')]);
    for (const term of ['subarushogun_twich_bot_setup.bat', 'subarushogun_twich_bot_setup.command', 'subarushogun_twich_bot_setup.sh', 'Update', 'Uninstall', 'asks whether to keep or erase', 'shared host dependencies remain installed']) {
      expect(english.toLowerCase()).toContain(term.toLowerCase());
    }
    for (const term of ['subarushogun_twich_bot_setup.bat', 'subarushogun_twich_bot_setup.command', 'subarushogun_twich_bot_setup.sh', 'atualizar', 'desinstalar', 'manter ou apagar', 'continuam instaladas']) {
      expect(portuguese.toLowerCase()).toContain(term.toLowerCase());
    }
  });

  it('uses GitHub Releases as the end-user installer download path', async () => {
    const [englishReadme, portugueseReadme, englishInstallers, portugueseInstallers, englishVersions, portugueseVersions] = await Promise.all([
      read('README.md'), read('README.pt-BR.md'), read('docs/INSTALLERS.md'), read('docs/pt-BR/INSTALADORES.md'),
      read('docs/VERSIONING.md'), read('docs/pt-BR/VERSIONING.md'),
    ]);
    expect(englishReadme).toContain('docs/INSTALLERS.md');
    expect(portugueseReadme).toContain('docs/pt-BR/INSTALADORES.md');
    expect(englishInstallers).toContain('[Português brasileiro](pt-BR/INSTALADORES.md)');
    expect(portugueseInstallers).toContain('[English](../INSTALLERS.md)');
    for (const name of ['subarushogun_twich_bot_setup.bat', 'subarushogun_twich_bot_setup.command', 'subarushogun_twich_bot_setup.sh']) {
      expect(englishInstallers).toContain(name);
      expect(portugueseInstallers).toContain(name);
    }
    for (const term of ['Install / Start', 'Update', 'Uninstall']) expect(englishInstallers).toContain(term);
    for (const term of ['Instalar / Iniciar', 'Atualizar', 'Desinstalar']) expect(portugueseInstallers).toContain(term);
    expect(englishInstallers).toContain('image matching its release identity');
    expect(portugueseInstallers).toContain('imagem GHCR pré-compilada correspondente à release');
    expect(englishVersions).toContain('Each attached installer embeds the full release identity and the verified GHCR manifest digest');
    expect(portugueseVersions).toContain('Cada instalador anexado incorpora a identidade completa da release e o digest do manifest GHCR validado');
    expect(englishVersions).toContain('<version>@sha256:<digest>');
    expect(portugueseVersions).toContain('<versão>@sha256:<digest>');
    for (const guide of [englishInstallers, portugueseInstallers]) {
      expect(guide.toLowerCase()).toContain('/releases');
      expect(guide.toLowerCase()).toContain('fnd-9');
      expect(guide.toLowerCase()).toContain('changelog');
      expect(guide.toLowerCase()).not.toContain('actions → ci');
      expect(guide.toLowerCase()).toMatch(/beta timing is not scheduled|a data da beta não está definida/);
      expect(guide.toLowerCase()).toMatch(/matching version sections|seções correspondentes/);
      expect(guide).toContain('CHANGELOG-<stage>.md');
      expect(guide).toContain('docs/pt-BR/CHANGELOG-<stage>.md');
    }
    for (const document of [englishReadme, portugueseReadme, englishInstallers, portugueseInstallers]) {
      expect(document).not.toContain('subarushogun_twich_bot_installer');
      expect(document).not.toContain('queue-bot-installer-');
    }
    for (const document of [englishReadme, portugueseReadme, englishInstallers, portugueseInstallers]) {
      expect(document.toLowerCase()).not.toContain('latest successful ci run');
      expect(document.toLowerCase()).not.toContain('workflow-artifact');
    }
  });

  it('labels initial Greenfield planning as historical and keeps later story candidates bilingual', async () => {
    const [englishPlanning, portuguesePlanning, englishRoadmap, portugueseRoadmap] = await Promise.all([
      read('docs/planning-validation.md'), read('docs/pt-BR/planning-validation.md'),
      read('docs/ROADMAP.md'), read('docs/pt-BR/ROADMAP.md'),
    ]);
    expect(englishPlanning).toContain('Historical planning record');
    expect(portuguesePlanning).toContain('Registro histórico de planejamento');
    expect(englishRoadmap.toLowerCase()).toContain('eventsub');
    expect(englishRoadmap.toLowerCase()).toContain('screenshots');
    expect(englishRoadmap.toLowerCase()).toContain('not scoped stories or issues');
    expect(portugueseRoadmap.toLowerCase()).toContain('eventsub');
    expect(portugueseRoadmap.toLowerCase()).toContain('capturas de tela');
    expect(portugueseRoadmap.toLowerCase()).toContain('ainda não são stories ou issues refinadas');
  });

  it('tells Linux users how to launch the standalone release file without extracting an Actions artifact', async () => {
    const [english, portuguese, englishGuide, portugueseGuide, englishInstallerGuide, portugueseInstallerGuide] = await Promise.all([
      read('README.md'), read('README.pt-BR.md'), read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md'),
      read('docs/INSTALLERS.md'), read('docs/pt-BR/INSTALADORES.md'),
    ]);
    expect(english.toLowerCase()).toContain('github releases');
    expect(english.toLowerCase()).toContain('download and run the platform installer');
    expect(english.toLowerCase()).toContain('installer download guide');
    expect(portuguese.toLowerCase()).toContain('github releases');
    expect(portuguese.toLowerCase()).toContain('baixe e execute o instalador');
    expect(portuguese.toLowerCase()).toContain('guia de download do instalador');
    expect(englishGuide).toContain('subarushogun_twich_bot_setup.sh');
    expect(portugueseGuide).toContain('subarushogun_twich_bot_setup.sh');
    expect(englishGuide).toContain('GitHub Releases');
    expect(portugueseGuide).toContain('GitHub Releases');
    expect(englishGuide).toContain('sh "$HOME/Downloads/subarushogun_twich_bot_setup.sh"');
    expect(portugueseGuide).toContain('sh "$HOME/Downloads/subarushogun_twich_bot_setup.sh"');
    for (const guide of [englishInstallerGuide, portugueseInstallerGuide]) {
      expect(guide).toContain('subarushogun_twich_bot_setup.sh');
      expect(guide.toLowerCase()).toMatch(/releases do github|github releases/);
    }
  });

  it('keeps lifecycle instructions aligned around one unified per-platform artifact', async () => {
    const documents = await Promise.all([
      read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md'),
      read('docs/INSTALLERS.md'), read('docs/pt-BR/INSTALADORES.md'), read('docs/USER_GUIDE-en_US.md'),
      read('docs/MANUAL_DE_USUARIO-pt_BR.md'),
    ]);
    for (const document of documents) {
      expect(document).toContain('subarushogun_twich_bot_setup.bat');
      expect(document).toContain('subarushogun_twich_bot_setup.command');
      expect(document).toContain('subarushogun_twich_bot_setup.sh');
      expect(document).not.toContain('subarushogun_twich_bot_update');
      expect(document).not.toContain('subarushogun_twich_bot_uninstall');
    }
  });

  it('documents the public repository and how to verify anonymous GHCR access', async () => {
    const [englishReadme, portugueseReadme, englishContributing, portugueseContributing,
      englishInstallation, portugueseInstallation, englishInstallers, portugueseInstallers,
      englishIntegrations, portugueseIntegrations] = await Promise.all([
      read('README.md'), read('README.pt-BR.md'), read('docs/CONTRIBUTING.md'), read('docs/pt-BR/CONTRIBUICAO.md'),
      read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md'), read('docs/INSTALLERS.md'), read('docs/pt-BR/INSTALADORES.md'),
      read('docs/integrations.md'), read('docs/pt-BR/integrations.md'),
    ]);
    for (const document of [englishReadme, portugueseReadme, englishContributing, portugueseContributing, englishInstallation, portugueseInstallation, englishInstallers, portugueseInstallers]) {
      expect(document.toLowerCase()).not.toMatch(/repository is private|private repository|repositório (está )?privado|repositório privado/);
    }
    expect(englishInstallation.toLowerCase()).toContain('ghcr image package are public');
    expect(portugueseInstallation.toLowerCase()).toContain('pacote da imagem ghcr são públicos');
    expect(englishInstallers.toLowerCase()).toContain('anonymous pull verified');
    expect(portugueseInstallers.toLowerCase()).toContain('pull anônimo foi conferido');
    for (const document of [englishIntegrations, portugueseIntegrations]) {
      expect(document.toLowerCase()).toMatch(/(source repository|repositório-fonte).{0,100}(public|público)/);
      expect(document).toContain('HTTP 403');
    }
  });

  it('documents the owner-gated beta plan and changelog-derived bilingual release notes', async () => {
    const [english, portuguese] = await Promise.all([read('docs/VERSIONING.md'), read('docs/pt-BR/VERSIONING.md')]);
    expect(english).toContain('The current shipping target is product base version `0.4.0`');
    expect(english).toContain('the unmaterialized checkout identity is `v0.4.0-0000000-beta`');
    expect(english).toContain('This minor milestone ships the chat notices');
    expect(english).toContain('The owner must verify this build locally');
    expect(english).toContain('no live Twitch operation is claimed by automated tests');
    expect(english).toContain('does not create a Git tag or GitHub Release');
    expect(english).toContain('Record user-facing changes under the matching version heading in the stage-specific English and pt-BR changelogs');
    expect(english).toContain('Only the repository owner manually dispatches the release workflow');
    expect(portuguese).toContain('O alvo atual de distribuição é a versão base do produto `0.4.0`');
    expect(portuguese).toContain('a identidade não materializada do checkout é `v0.4.0-0000000-beta`');
    expect(portuguese).toContain('Este marco MINOR entrega os avisos no chat');
    expect(portuguese).toContain('O proprietário deve verificar esta build localmente');
    expect(portuguese).toContain('testes automatizados não comprovam operações Twitch ao vivo');
    expect(portuguese).toContain('não cria tag Git nem GitHub Release');
    expect(portuguese).toContain('changelogs em inglês e pt-BR próprios do estágio');
    expect(portuguese).toContain('Somente o proprietário do repositório aciona manualmente o workflow de release');
  });

  it('separates end-user runtime estimates from developer image-build requirements in both installation guides', async () => {
    const [english, portuguese] = await Promise.all([read('docs/INSTALLATION.md'), read('docs/pt-BR/INSTALACAO.md')]);
    expect(english).toContain('pulls a prebuilt image');
    expect(english).toContain('Local image builds are needed only by maintainers/CI');
    expect(english).not.toContain('during the first image build');
    expect(portuguese).toContain('baixa uma imagem pré-construída');
    expect(portuguese).toContain('Compilar imagem localmente é necessário somente para CI/manutenção');
    expect(portuguese).not.toContain('no primeiro build');
  });

  it('documents checked Twitch SDK operations, scopes, versions and consultation date in both languages', async () => {
    const [english, portuguese] = await Promise.all([
      read('docs/integrations.md'), read('docs/pt-BR/integrations.md'),
    ]);
    expect(english).toContain('[Português brasileiro](pt-BR/integrations.md)');
    expect(portuguese).toContain('[English](../integrations.md)');
    expect(english).toMatch(/\*\*Documentation checked:\*\*\s*\d{4}-\d{2}-\d{2}/);
    expect(portuguese).toMatch(/\*\*Documentação consultada:\*\*\s*\d{4}-\d{2}-\d{2}/);
    for (const term of ['getCustomRewards(broadcasterId, false)', 'channel:manage:redemptions', 'user:read:chat', 'user:write:chat', 'is_sent', 'is_in_stock', 'Twurple 8.2.0']) {
      expect(english.toLowerCase()).toContain(term.toLowerCase());
    }
    expect(portuguese.toLowerCase()).toContain('getcustomrewards(broadcasterid, false)');
    expect(portuguese.toLowerCase()).toContain('channel:manage:redemptions');
    expect(portuguese.toLowerCase()).toContain('user:read:chat');
    expect(portuguese.toLowerCase()).toContain('user:write:chat');
    expect(portuguese.toLowerCase()).toContain('is_sent');
    expect(portuguese.toLowerCase()).toContain('is_in_stock');
    expect(portuguese.toLowerCase()).toContain('twurple 8.2.0');
    expect(english).toContain('updateCustomReward');
    expect(english).toContain('not an update request field');
    expect(portuguese.toLowerCase()).toContain('updatecustomreward');
    expect(portuguese.toLowerCase()).toContain('não aceita esse campo no corpo de atualização');
    expect(portuguese.toLowerCase()).not.toContain('captura/restauração do estoque twitch');
  });

  it('requires every PR to check and declare the related documentation', async () => {
    const [agentsRules, reviewRules, dev, qa, devops, englishReadme, portugueseReadme, packageJson] = await Promise.all([
      read('AGENTS.md'), read('docs/pt-BR/process/review-and-merge.md'), read('.claude/agents/aiox-dev.md'), read('.claude/agents/aiox-qa.md'),
      read('.claude/agents/aiox-devops.md'), read('README.md'), read('README.pt-BR.md'), read('package.json'),
    ]);
    expect(agentsRules).toContain('### Documentação conferida em todo PR');
    for (const document of [agentsRules, reviewRules]) expect(document).toContain('nada a atualizar');
    expect(agentsRules).toContain('### O que conta como documentação');
    for (const definition of [dev, qa, devops]) expect(definition).toContain('Documentação conferida em todo PR');
    const { version } = JSON.parse(packageJson);
    for (const document of [englishReadme, portugueseReadme]) expect(document).toContain(`${version}-beta`);
  });
});
