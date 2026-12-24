/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { apiClient } = vi.hoisted(() => ({
  apiClient: { initializeSession: vi.fn(), request: vi.fn() },
}));

vi.mock('../../apps/frontend/lib/api/client.mjs', () => ({ apiClient }));

import PanelShell from '../../apps/frontend/features/panel-shell/panel-shell.jsx';

afterEach(cleanup);
beforeEach(() => {
  apiClient.initializeSession.mockResolvedValue({ csrfToken: 'a'.repeat(24) });
  apiClient.request.mockImplementation(async (path, options = {}) => {
    if (path === '/api/localization/catalogs') return {
      locales: ['pt-BR', 'en', 'es'],
      modules: { panel: { catalogs: {
        'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma', 'panel.locale.updated': 'Idioma atualizado.', 'panel.locale.saving': 'Salvando idioma…', 'panel.error.generic': 'Não foi possível concluir. Tente novamente.', 'panel.error.locale_conflict': 'O idioma mudou em outra solicitação. Atualize a página.' },
        en: { 'panel.navigation.overview': 'Overview', 'panel.locale.label': 'Language', 'panel.locale.updated': 'Language updated.', 'panel.locale.saving': 'Saving language…', 'panel.error.generic': 'Could not complete. Try again.', 'panel.error.locale_conflict': 'The language changed in another request. Refresh the page.' },
        es: { 'panel.navigation.overview': 'Resumen', 'panel.locale.label': 'Idioma', 'panel.locale.updated': 'Idioma actualizado.', 'panel.locale.saving': 'Guardando idioma…', 'panel.error.generic': 'No se pudo completar la acción. Inténtalo de nuevo.', 'panel.error.locale_conflict': 'El idioma cambió en otra solicitud. Actualiza la página.' },
      } } },
    };
    if (path === '/api/state') return { product_version: 'v0.2.0-beta', product_locale: { locale: 'pt-BR', revision: 4 }, account: { label: 'Streamer' }, pending_operations: [] };
    if (path === '/api/setup') return { connected: false };
    if (path === '/api/queues') return [];
    if (path === '/api/localization/locale' && options.method === 'PATCH') return { locale: 'en', revision: 5 };
    throw new Error(`Unexpected request ${path}`);
  });
});

describe('Next panel language picker', () => {
  it('persists the selected language and updates the visible panel copy', async () => {
    render(<PanelShell fallbackCatalog={{ 'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma' } }} />);
    const picker = screen.getByRole('combobox', { name: 'Idioma' });
    expect(picker.disabled).toBe(true);
    await waitFor(() => expect(picker.options).toHaveLength(3));
    expect(picker.disabled).toBe(false);

    fireEvent.change(picker, { target: { value: 'en' } });

    expect(await screen.findByRole('combobox', { name: 'Language' })).toHaveProperty('value', 'en');
    await waitFor(() => expect(screen.getAllByText('Overview').length).toBeGreaterThan(0));
    expect(await screen.findByText('Language updated.')).toBeTruthy();
    expect(apiClient.request).toHaveBeenCalledWith('/api/localization/locale', {
      method: 'PATCH',
      body: JSON.stringify({ locale: 'en', expectedRevision: 4 }),
    });
  });

  it('shows a localized error and keeps the prior language if persistence fails', async () => {
    apiClient.request.mockImplementation(async (path, options = {}) => {
      if (path === '/api/localization/catalogs') return {
        locales: ['pt-BR', 'en'], modules: { panel: { catalogs: {
          'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma', 'panel.error.generic': 'Não foi possível concluir.' },
          en: { 'panel.navigation.overview': 'Overview', 'panel.locale.label': 'Language', 'panel.error.generic': 'Could not complete. Try again.' },
        } } },
      };
      if (path === '/api/state') return { product_version: 'v0.2.0-beta', product_locale: { locale: 'pt-BR', revision: 4 }, account: { label: 'Streamer' }, pending_operations: [] };
      if (path === '/api/setup') return { connected: false };
      if (path === '/api/queues') return [];
      if (path === '/api/localization/locale' && options.method === 'PATCH') throw Object.assign(new Error('private'), { code: 'PRODUCT_LOCALE_UNAVAILABLE' });
      throw new Error(`Unexpected request ${path}`);
    });
    render(<PanelShell fallbackCatalog={{ 'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma' } }} />);
    const picker = await screen.findByRole('combobox', { name: 'Idioma' });
    await waitFor(() => expect(picker.options).toHaveLength(2));
    picker.focus();

    fireEvent.change(picker, { target: { value: 'en' } });

    // The persistent outcome region keeps an always-mounted (empty) alert element (FT-23 R4): look at the alerts that carry text.
    await waitFor(() => expect(screen.getAllByRole('alert').map((element) => element.textContent).join(' ')).toContain('Não foi possível concluir.'));
    expect(screen.getByRole('combobox', { name: 'Idioma' })).toHaveProperty('value', 'pt-BR');
    expect(screen.getAllByText('Visão geral').length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Idioma' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Idioma' }).hasAttribute('aria-disabled')).toBe(false));
  });

  it('keeps focus on the picker while saving and ignores a second selection', async () => {
    let finishWrite;
    const defaultRequest = apiClient.request.getMockImplementation();
    apiClient.request.mockImplementation((path, options = {}) => {
      if (path === '/api/localization/locale' && options.method === 'PATCH') {
        return new Promise((resolve) => { finishWrite = () => resolve({ locale: 'en', revision: 5 }); });
      }
      return defaultRequest(path, options);
    });
    const patches = () => apiClient.request.mock.calls.filter(([, options]) => options?.method === 'PATCH');
    apiClient.request.mockClear();
    render(<PanelShell fallbackCatalog={{ 'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma' } }} />);
    const picker = await screen.findByRole('combobox', { name: 'Idioma' });
    await waitFor(() => expect(picker.options).toHaveLength(3));
    expect(picker.hasAttribute('aria-disabled')).toBe(false);
    picker.focus();

    fireEvent.change(picker, { target: { value: 'en' } });

    expect(await screen.findByText('Salvando idioma…')).toBeTruthy();
    expect(document.activeElement).toBe(picker);
    expect(picker.disabled).toBe(false);
    expect(picker.getAttribute('aria-disabled')).toBe('true');

    fireEvent.change(picker, { target: { value: 'es' } });
    expect(picker.value).toBe('en');
    expect(patches()).toHaveLength(1);

    finishWrite();
    expect(await screen.findByText('Language updated.')).toBeTruthy();
    expect(document.activeElement).toBe(picker);
    expect(picker.hasAttribute('aria-disabled')).toBe(false);
    expect(patches()).toHaveLength(1);
  });

  it('stays disabled when the catalog has no locales', async () => {
    const defaultRequest = apiClient.request.getMockImplementation();
    apiClient.request.mockImplementation(async (path, options = {}) => {
      if (path === '/api/localization/catalogs') return { locales: [], modules: {} };
      return defaultRequest(path, options);
    });
    apiClient.request.mockClear();
    render(<PanelShell fallbackCatalog={{ 'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma' } }} />);
    await waitFor(() => expect(apiClient.request).toHaveBeenCalledWith('/api/localization/catalogs'));
    expect(screen.getByRole('combobox', { name: 'Idioma' }).disabled).toBe(true);
  });

  it('reconciles the selected locale when the write response is lost after persistence', async () => {
    let stateReads = 0;
    apiClient.request.mockImplementation(async (path, options = {}) => {
      if (path === '/api/localization/catalogs') return {
        locales: ['pt-BR', 'en'], modules: { panel: { catalogs: {
          'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma', 'panel.locale.updated': 'Idioma atualizado.', 'panel.error.generic': 'Não foi possível concluir.' },
          en: { 'panel.navigation.overview': 'Overview', 'panel.locale.label': 'Language', 'panel.locale.updated': 'Language updated.', 'panel.error.generic': 'Could not complete.' },
        } } },
      };
      if (path === '/api/state') {
        stateReads += 1;
        return {
          product_version: 'v0.2.0-beta', account: { label: 'Streamer' }, pending_operations: [],
          product_locale: stateReads === 1 ? { locale: 'pt-BR', revision: 4 } : { locale: 'en', revision: 5 },
        };
      }
      if (path === '/api/setup') return { connected: false };
      if (path === '/api/queues') return [];
      if (path === '/api/localization/locale' && options.method === 'PATCH') {
        throw Object.assign(new Error('response lost'), { code: 'REQUEST_FAILED' });
      }
      throw new Error(`Unexpected request ${path}`);
    });
    render(<PanelShell fallbackCatalog={{ 'pt-BR': { 'panel.navigation.overview': 'Visão geral', 'panel.locale.label': 'Idioma' } }} />);
    const picker = await screen.findByRole('combobox', { name: 'Idioma' });
    await waitFor(() => expect(picker.options).toHaveLength(2));

    fireEvent.change(picker, { target: { value: 'en' } });

    expect(await screen.findByText('Language updated.')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveProperty('value', 'en');
  });
});
