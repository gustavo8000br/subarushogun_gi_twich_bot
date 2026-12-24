// RAI-158 (OPS-14 follow-up): the panel catalog reaches the call worker, and a catalog failure is diagnosed safely.
import { describe, expect, it, vi } from 'vitest';
import { composeDefaultCallMessage } from '../../apps/api/src/domain/default-call-message.mjs';
import { createStructuredLogger } from '../../apps/api/src/observability/structured-logger.mjs';
import { createApplicationRuntime } from '../../apps/api/src/runtime.mjs';

const panel = {
  en: {
    'panel.queue_settings.call_message_default': 'wired default',
    'panel.command.syntax.queue_presente': 'present',
  },
};
const repository = { getProductLocale: async () => ({ locale: 'en' }) };

describe('RAI-158 runtime catalog wiring', () => {
  it('hands getPanelCatalogs and the logger to the call worker', async () => {
    const getPanelCatalogs = async () => panel;
    const logEvent = vi.fn();
    const chatWorkerFactory = vi.fn(() => ({ processOne: async () => 'idle' }));
    const runtime = await createApplicationRuntime({
      app: {}, pool: {}, prisma: {}, repository: {}, credentialRepository: { getAuthRecord: async () => null },
      integrationFactory: async () => ({ status: 'connected', stop: vi.fn(), twitch: {} }), chatWorkerFactory,
      loopFactory: () => ({ start() {}, stop() {} }), timeoutLoopFactory: () => ({ start() {}, stop() {} }),
      getPanelCatalogs, logEvent,
    });
    await runtime.chatWorker.processOne();
    expect(chatWorkerFactory).toHaveBeenCalledWith(expect.objectContaining({ getPanelCatalogs, logEvent }));
    await runtime.stop();
  });

});

describe('RAI-158 catalog failure diagnostic', () => {
  const secret = 'postgres://user:secret@db uid=123';
  const fail = async () => { throw new Error(secret); };

  it.each([
    ['locale_unavailable', { repository: { getProductLocale: fail }, getPanelCatalogs: async () => panel }],
    ['catalog_unavailable', { repository, getPanelCatalogs: fail }],
    ['catalog_key_missing', { repository, getPanelCatalogs: async () => ({}) }],
  ])('logs %s without sensitive data and keeps the legacy phrase', async (reason, input) => {
    const lines = [];
    const logEvent = createStructuredLogger({ level: 'info', write: (line) => lines.push(line) });
    expect(await composeDefaultCallMessage({ ...input, slug: 'abyss', logEvent })).toBe('{user}, sua vez!');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({ event: 'default_call_message_fallback', level: 'warn', details: { reason } });
    expect(lines[0]).not.toContain('secret');
  });

  it.each([
    ['locale_unavailable', { repository: { getProductLocale: fail }, getPanelCatalogs: async () => panel }],
    ['catalog_unavailable', { repository, getPanelCatalogs: fail }],
    ['catalog_key_missing', { repository, getPanelCatalogs: async () => ({}) }],
  ])('RAI-163: keeps the legacy phrase on %s when the logger throws', async (_reason, input) => {
    const logEvent = vi.fn(() => { throw new Error('logger down'); });
    await expect(composeDefaultCallMessage({ ...input, slug: 'abyss', logEvent })).resolves.toBe('{user}, sua vez!');
    expect(logEvent).toHaveBeenCalledTimes(1);
  });

  it('logs nothing when the localized text is composed', async () => {
    const logEvent = vi.fn();
    await composeDefaultCallMessage({ repository, getPanelCatalogs: async () => panel, slug: 'abyss', logEvent });
    expect(logEvent).not.toHaveBeenCalled();
  });
});
