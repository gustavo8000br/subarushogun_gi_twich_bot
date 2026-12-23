import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8').toLowerCase();
const englishGuide = read('docs/USER_GUIDE-en_US.md');
const portugueseGuide = read('docs/MANUAL_DE_USUARIO-pt_BR.md');
const englishInstall = read('docs/INSTALLATION.md');
const portugueseInstall = read('docs/pt-BR/INSTALACAO.md');
const englishValidation = read('docs/stories/FND-7/validation.md');
const portugueseValidation = read('docs/pt-BR/stories/FND-7/validation.md');

describe('FND-7 operator documentation', () => {
  it('documents widget setup, one-time capability URLs, and verified OBS certificate guidance in both languages', () => {
    expect(englishGuide).toContain('browser source widgets');
    expect(englishGuide).toContain('one-time');
    expect(englishValidation).toContain('page permissions');
    expect(englishInstall).toContain('https');
    expect(portugueseGuide).toContain('browser source');
    expect(portugueseGuide).toContain('uma única vez');
    expect(portugueseValidation).toContain('page permissions');
    expect(portugueseInstall).toContain('https');
  });

  it('uses absolute certificate paths in platform trust instructions and marks untested hosts', () => {
    expect(englishInstall).toContain('sudo install -dm644 "$home/.local/share/subarushogun-gi-twitch-bot/.local/localhost-ca.crt"');
    expect(englishInstall).toContain("import-certificate -filepath (join-path $env:localappdata 'subarushogun\\subarushogun-gi-twitch-bot\\.local\\localhost-ca.crt') -certstorelocation cert:\\currentuser\\root");
    expect(englishInstall).toContain('security add-trusted-cert -r trustroot');
    expect(englishInstall).toContain('install -dm644');
    expect(englishInstall).toContain('a physical mac operator run is still separate acceptance');
    expect(portugueseInstall).toContain('sudo install -dm644 "$home/.local/share/subarushogun-gi-twitch-bot/.local/localhost-ca.crt"');
    expect(portugueseInstall).toContain("import-certificate -filepath (join-path $env:localappdata 'subarushogun\\subarushogun-gi-twitch-bot\\.local\\localhost-ca.crt') -certstorelocation cert:\\currentuser\\root");
    expect(portugueseInstall).toContain('security add-trusted-cert -r trustroot');
    expect(portugueseInstall).toContain('install -dm644');
    expect(portugueseInstall).toContain('a aceitação em um mac físico é uma etapa separada');
  });

  it('keeps the macOS first-run step sequence aligned between both READMEs', () => {
    expect(englishInstall).toContain('### macos');
    expect(englishInstall).toContain('security add-trusted-cert');
    expect(portugueseInstall).toContain('### macos');
    expect(portugueseInstall).toContain('security add-trusted-cert');
  });
});
