/** @vitest-environment jsdom */
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandPermissionsPageView } from '../../apps/frontend/features/commands/command-permissions-page-content.jsx';
import { translateCatalog } from '../../apps/shared/browser/translate-catalog.mjs';
import { PANEL_PLACEHOLDERS } from '../../apps/shared/panel/panel-catalog.mjs';
import { CHAT_COMMAND_WORD_ROWS, PROJECT_LOCALES } from '../../apps/shared/panel/chat-command-words.mjs';

afterEach(cleanup);

const catalogs = Object.fromEntries(PROJECT_LOCALES.map((locale) => [locale, Object.fromEntries(
  readFileSync(resolve(import.meta.dirname, `../../apps/shared/localization/catalogs/panel/${locale}.tsv`), 'utf8').trim().split('\n')
    .map((line) => [line.slice(0, line.indexOf('\t')), line.slice(line.indexOf('\t') + 1)]),
)]));
const translator = (locale) => (key, options) => translateCatalog(catalogs, locale, key, { values: options?.values, placeholders: PANEL_PLACEHOLDERS });

function renderView(locale) {
  render(<CommandPermissionsPageView t={translator(locale)} locale={locale} request={vi.fn(async () => { throw new Error('offline'); })} />);
  return document.querySelector('.command-words');
}

describe('OPS-17: command words on the Commands page', () => {
  it('shows up even when the command catalog API fails, closed by default', async () => {
    const section = renderView('en');
    await screen.findByRole('alert');
    expect(within(section).getByRole('heading', { level: 2, name: 'Command words by language' })).toBeTruthy();
    expect(section.querySelector('details').open).toBe(false);
    expect(section.querySelector('summary').textContent).toBe('Show the word table');
  });

  it('renders every row of the shared list in the fixed column order, marked with each language', () => {
    const section = renderView('en');
    const rows = [...section.querySelectorAll('tbody tr')].filter((row) => row.querySelector('td'));
    expect(rows.map((row) => [...row.querySelectorAll('td code')].map((code) => code.textContent)))
      .toEqual(CHAT_COMMAND_WORD_ROWS.map(({ words }) => PROJECT_LOCALES.map((locale) => words[locale])));
    expect([...rows[0].querySelectorAll('td')].map((cell) => cell.getAttribute('lang'))).toEqual(PROJECT_LOCALES);
    expect(section.querySelectorAll('tbody')).toHaveLength(4);
    expect([...section.querySelectorAll('th[scope="rowgroup"]')].map((cell) => cell.textContent))
      .toEqual(['First word', 'After !fila / !queue / !cola', 'After the queue name', 'To confirm clearing']);
    const region = section.querySelector('[role="region"]');
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(document.getElementById(region.getAttribute('aria-labelledby')).tagName).toBe('CAPTION');
  });

  it.each([['pt-BR', '(idioma do painel)', '!<fila> leave'], ['en', '(panel language)', '!<queue> leave'], ['es', '(idioma del panel)', '!<cola> leave']])('marks the %s column in text and uses its queue marker', (locale, marker, example) => {
    const section = renderView(locale);
    const headers = [...section.querySelectorAll('thead th[lang]')];
    expect(headers.filter((header) => header.textContent.includes(marker)).map((header) => header.getAttribute('lang'))).toEqual([locale]);
    expect(section.textContent).toContain(example);
    expect(section.textContent).toContain('!queue filas');
    expect(section.textContent).not.toContain(catalogs[locale]['panel.commands.words.community']);
  });

  it('marks no column and explains community words when the panel language comes from a community catalog', () => {
    render(<CommandPermissionsPageView t={translator('en')} locale="fr" request={vi.fn(async () => new Promise(() => {}))} />);
    const section = document.querySelector('.command-words');
    expect(section.querySelectorAll('.is-panel-language')).toHaveLength(0);
    expect(section.textContent).toContain(catalogs.en['panel.commands.words.community']);
    expect(section.textContent).toContain('!<fila> leave');
  });
});
