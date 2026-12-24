/** @vitest-environment jsdom */
// OPS-14 (AC 6; UX U-2 to U-4): placeholder guidance and the legacy-phrase note in both queue forms.
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NewQueueForm from '../../apps/frontend/features/queues/new-queue-form.jsx';
import QueueSettingsForm from '../../apps/frontend/features/queues/queue-settings-form.jsx';
import { buildQueueCreationPayload } from '../../apps/frontend/features/queues/queue-creation.mjs';
import { translateCatalog } from '../../apps/shared/browser/translate-catalog.mjs';
import { parseTsvCatalog } from '../../apps/shared/localization/tsv-catalog.mjs';
import { PANEL_PLACEHOLDERS } from '../../apps/shared/panel/panel-catalog.mjs';

const catalogs = Object.fromEntries(['en', 'es', 'pt-BR'].map((locale) => [locale,
  parseTsvCatalog(readFileSync(resolve(`apps/shared/localization/catalogs/panel/${locale}.tsv`), 'utf8'))]));
afterEach(cleanup);

const translator = (locale) => (key, options) => translateCatalog(catalogs, locale, key, { ...options, placeholders: PANEL_PLACEHOLDERS });
const queue = (callMessage, id = 'q1', slug = 'arena') => ({ id, version: 1, title: 'Arena', slug, callMessage, callTimeoutMin: 10 });
const settingsForm = (locale, callMessage, extra = {}) => React.createElement(QueueSettingsForm, { queue: queue(callMessage), t: translator(locale), saving: false, feedback: null, onSave: vi.fn(), ...extra });
const newForm = (locale) => React.createElement(NewQueueForm, { t: translator(locale), saving: false, feedback: null, onCreate: vi.fn() });
const textarea = (view) => view.container.querySelector('textarea[name="callMessage"]');
const described = (view) => textarea(view).getAttribute('aria-describedby').split(' ').map((id) => view.container.querySelector(`#${id}`));
const describedText = (view) => described(view).map((node) => node.textContent).join(' ');

describe.each(['en', 'es', 'pt-BR'])('OPS-14 call message guidance (%s)', (locale) => {
  const forms = [['settings', () => settingsForm(locale, 'Hi {user}'), 'panel.queue_settings.call_message'], ['new', () => newForm(locale), 'panel.form.call_message']];

  it.each(forms)('%s form: five tokens, UID condition, command, association and accessible name', (_name, element, labelKey) => {
    const t = translator(locale);
    const view = render(element());
    const list = view.container.querySelector('dl');
    expect([...list.querySelectorAll('dt code')].map((node) => node.textContent)).toEqual(['{user}', '{queue}', '{position}', '{uid}', '{account}']);
    expect([...list.querySelectorAll('dd')].map((node) => node.textContent)).toEqual(['user', 'queue', 'position', 'uid', 'account'].map((token) => t(`panel.queue_settings.call_token.${token}`)));
    expect(list.textContent).toContain('UID 123456789');
    expect(textarea(view).labels).toHaveLength(1);
    expect(textarea(view).labels[0].textContent).toBe(t(labelKey));
    expect(list.closest('label')).toBeNull();
    expect(describedText(view)).toContain(list.textContent);
    expect(describedText(view)).not.toContain(t('panel.queue_settings.call_placeholders', { values: { user: '{user}', queue: '{queue}', position: '{position}', uid: '{uid}', account: '{account}' } }));
    expect(list.closest('[role="group"]').getAttribute('aria-labelledby')).toBeTruthy();
    expect(view.container.querySelector('[aria-live] dl, [role="alert"] dl')).toBeNull();
  });
});

describe('OPS-14 legacy phrase note', () => {
  const t = () => translator('en');
  it.each(['{user}, sua vez!', ''])('shows the note and what chat receives for %j, with no pending change on open', (callMessage) => {
    const view = render(settingsForm('en', callMessage));
    expect(textarea(view).value).toBe(callMessage);
    expect(screen.getByText(t()('panel.queue_settings.call_message_legacy_note'))).toBeTruthy();
    expect(describedText(view)).toContain('@Alex, it’s your turn! Use “!arena present” to confirm your presence.');
    expect(describedText(view)).toContain('Presence command for this queue: !arena present');
    expect(view.container.querySelector('button[type="submit"]').disabled).toBe(true);
    expect(view.container.querySelector('.settings-dirty-indicator')).toBeNull();
  });

  it.each(['{user}, sua vez! ', '{user}, come!'])('shows no note for %j and hides it as soon as the text changes', (callMessage) => {
    const view = render(settingsForm('en', callMessage));
    expect(screen.queryByText(t()('panel.queue_settings.call_message_legacy_note'))).toBeNull();
    fireEvent.change(textarea(view), { target: { value: '{user}, sua vez!' } });
    expect(screen.getByText(t()('panel.queue_settings.call_message_legacy_note'))).toBeTruthy();
    fireEvent.change(textarea(view), { target: { value: '{user}, sua vez!!' } });
    expect(screen.queryByText(t()('panel.queue_settings.call_message_legacy_note'))).toBeNull();
  });

  it('new form: command without and with slug; the note has its own text and the preview is unchanged', () => {
    const view = render(newForm('en'));
    expect(describedText(view)).toContain('Presence command for this queue: !<queue> present');
    fireEvent.change(view.container.querySelector('input[name="slug"]'), { target: { value: 'abismo' } });
    expect(describedText(view)).toContain('Presence command for this queue: !abismo present');
    expect(screen.queryByText(t()('panel.queue_settings.call_message_legacy_note_new'))).toBeNull();
    fireEvent.change(textarea(view), { target: { value: '' } });
    expect(screen.getByText(t()('panel.queue_settings.call_message_legacy_note_new'))).toBeTruthy();
    expect(view.container.querySelector('#new-queue-call-message-preview output').textContent).toContain('!abismo present');
  });

  it('ids are unique across the settings forms of two queues', () => {
    const view = render(React.createElement(React.Fragment, null,
      settingsForm('en', ''), settingsForm('en', '', { queue: queue('', 'q2', 'other') })));
    const ids = [...view.container.querySelectorAll('[id*="call-message"]')].map((node) => node.id);
    expect(ids.length).toBeGreaterThan(8);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('the new-queue payload no longer adds the legacy phrase by itself', () => {
    expect(buildQueueCreationPayload({ title: 'A', slug: 'abismo', queueMode: 'manual_only' })).not.toHaveProperty('callMessage');
    expect(buildQueueCreationPayload({ title: 'A', slug: 'abismo', queueMode: 'manual_only', callMessage: '' }).callMessage).toBe('');
  });
});
