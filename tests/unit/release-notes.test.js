import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { createReleaseNotes, getChangelogHeading, getChangelogPaths } from '../../apps/infra/scripts/create-release-notes.mjs';

function getReleaseSection(changelog, version) {
  const start = changelog.indexOf(`## ${version}`);
  if (start === -1) return '';
  const nextVersion = changelog.indexOf('\n## v', start + 1);
  return changelog.slice(start, nextVersion === -1 ? undefined : nextVersion);
}

describe('release notes from bilingual public changelogs', () => {
  it('ties the current beta target to the first bilingual changelog section', async () => {
    const [packageJson, stage, version, english, portuguese] = await Promise.all([
      readFile(new URL('../../package.json', import.meta.url), 'utf8').then(JSON.parse),
      readFile(new URL('../../.release-stage', import.meta.url), 'utf8'),
      readFile(new URL('../../VERSION', import.meta.url), 'utf8'),
      readFile(new URL('../../CHANGELOG-beta.md', import.meta.url), 'utf8'),
      readFile(new URL('../../docs/pt-BR/CHANGELOG-beta.md', import.meta.url), 'utf8'),
    ]);

    expect(packageJson.version).toBe('0.4.0');
    expect(stage.trim()).toBe('beta');
    expect(version.trim()).toBe('v0.4.0-0000000-beta');
    expect(english).toContain('## v0.4.0-beta');
    expect(portuguese).toContain('## v0.4.0-beta');
    expect(english.indexOf('## v0.4.0-beta')).toBeLessThan(english.indexOf('## v0.3.0-beta'));
    expect(portuguese.indexOf('## v0.4.0-beta')).toBeLessThan(portuguese.indexOf('## v0.3.0-beta'));
    expect(english).toContain('## v0.3.0-beta');
    expect(portuguese).toContain('## v0.3.0-beta');
    expect(english.indexOf('## v0.3.0-beta')).toBeLessThan(english.indexOf('## v0.2.1-beta'));
    expect(portuguese.indexOf('## v0.3.0-beta')).toBeLessThan(portuguese.indexOf('## v0.2.1-beta'));
    expect(english).toContain('## v0.2.1-beta');
    expect(portuguese).toContain('## v0.2.1-beta');
    expect(english.indexOf('## v0.2.1-beta')).toBeLessThan(english.indexOf('## v0.2.0-beta'));
    expect(portuguese.indexOf('## v0.2.1-beta')).toBeLessThan(portuguese.indexOf('## v0.2.0-beta'));
    expect(english).toContain('## v0.2.0-beta');
    expect(portuguese).toContain('## v0.2.0-beta');
    expect(english.indexOf('## v0.2.0-beta')).toBeLessThan(english.indexOf('## v0.1.2-beta'));
    expect(english.indexOf('## v0.1.1-beta')).toBeLessThan(english.indexOf('## v0.1.0-beta'));
    expect(getReleaseSection(english, 'v0.1.2-beta')).toContain('preserves the pending Twitch fulfillment');
    expect(getReleaseSection(english, 'v0.2.0-beta')).toContain('cancel a pending reward-backed queue deletion');
    expect(portuguese.indexOf('## v0.2.0-beta')).toBeLessThan(portuguese.indexOf('## v0.1.2-beta'));
    expect(portuguese.indexOf('## v0.1.2-beta')).toBeLessThan(portuguese.indexOf('## v0.1.1-beta'));
    expect(portuguese.indexOf('## v0.1.1-beta')).toBeLessThan(portuguese.indexOf('## v0.1.0-beta'));
    expect(getReleaseSection(portuguese, 'v0.1.2-beta')).toContain('a conclusão pendente na Twitch agora é preservada');
    expect(getReleaseSection(portuguese, 'v0.2.0-beta')).toContain('podem cancelar a exclusão pendente');
    expect(english).toContain('## v0.1.1-beta');
    expect(portuguese).toContain('## v0.1.1-beta');
    expect(english).toContain('## v0.1.0-beta');
    expect(portuguese).toContain('## v0.1.0-beta');
    expect(english.split('## v0.1.0-beta')[1]).not.toContain('OBS browser sources retain their active widget capability');
    expect(portuguese.split('## v0.1.0-beta')[1]).not.toContain('Fontes de navegador do OBS mantêm a capacidade ativa do widget');
    expect(english).not.toMatch(/anonymous|authentication|login/i);
    expect(portuguese).not.toMatch(/anônim|autenticaç|login/i);
  });

  it('maps a materialized runtime identity to its matching bilingual changelog sections', () => {
    const english = '# Changelog\n\n## v1.0.0-beta\n\n- Queue improvements.\n\n## v0.9.0-alpha\n\n- Older change.\n';
    const portuguese = '# Histórico\n\n## v1.0.0-beta\n\n- Melhorias nas filas.\n\n## v0.9.0-alpha\n\n- Mudança antiga.\n';

    expect(getChangelogHeading('v1.0.0-a1b2c3d-beta')).toBe('v1.0.0-beta');
    expect(getChangelogPaths('v1.0.0-a1b2c3d-beta')).toEqual({
      english: 'CHANGELOG-beta.md',
      portuguese: 'docs/pt-BR/CHANGELOG-beta.md',
    });
    expect(getChangelogPaths('v1.0.0-a1b2c3d-stable')).toEqual({
      english: 'CHANGELOG-stable.md',
      portuguese: 'docs/pt-BR/CHANGELOG-stable.md',
    });
    expect(createReleaseNotes({ version: 'v1.0.0-a1b2c3d-beta', english, portuguese })).toBe([
      '# v1.0.0-a1b2c3d-beta',
      '',
      '## English',
      '',
      '- Queue improvements.',
      '',
      '## Português brasileiro',
      '',
      '- Melhorias nas filas.',
      '',
    ].join('\n'));
  });

  it('rejects malformed identities instead of guessing a changelog section', () => {
    expect(() => getChangelogHeading('v1.0.0-abcdef-alpha')).toThrow(/seven hexadecimal characters/i);
    expect(() => getChangelogHeading('v1.0.0-a1b2c3d-preview')).toThrow(/release identity/i);
    for (const stage of ['alpha', 'beta', 'rc', 'stable']) {
      const paths = getChangelogPaths(`v1.0.0-a1b2c3d-${stage}`);
      expect(paths.english).toBe(`CHANGELOG-${stage}.md`);
      expect(paths.portuguese).toBe(`docs/pt-BR/CHANGELOG-${stage}.md`);
    }
  });

  it('fails when either public-language changelog has no matching release section', () => {
    expect(() => createReleaseNotes({
      version: 'v1.0.0-a1b2c3d-beta',
      english: '# Changelog\n\n## v1.0.0-beta\n\n- English change.\n',
      portuguese: '# Histórico\n\n## v0.9.0-beta\n\n- Mudança antiga.\n',
    })).toThrow(/matching section.*Português brasileiro/i);
  });
});
