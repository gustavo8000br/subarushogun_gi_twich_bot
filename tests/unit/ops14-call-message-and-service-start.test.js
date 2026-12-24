// OPS-14 (AC 1-4): localized default call message on creation and fallback, and the service-start announcement.
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { registerQueueRoutes } from '../../apps/api/src/http/queue-routes.mjs';
import { createChatOutboxWorker } from '../../apps/api/src/outbox/chat-worker.mjs';
import { createChatNoticeWorker } from '../../apps/api/src/outbox/chat-notice-worker.mjs';
import { enqueueChatNotice } from '../../apps/api/src/persistence/chat-notice-outbox.mjs';
import { composeChatNotice } from '../../apps/api/src/domain/chat-notice-composer.mjs';
import { discoverCatalogBundle } from '../../apps/shared/localization/discover-catalog-bundle.mjs';
import { resolveFirstPartyCatalogRoot } from '../../apps/shared/localization/first-party-catalogs.mjs';

let panel;
let chat;
beforeAll(async () => {
  const bundle = await discoverCatalogBundle(resolveFirstPartyCatalogRoot(fileURLToPath(new URL('../../', import.meta.url))));
  panel = bundle.modules.panel.catalogs;
  chat = bundle.modules.chat.catalogs;
});

const DEFAULTS = {
  'pt-BR': '{user}, agora é sua vez! Use “!abismo presente” para confirmar sua presença.',
  en: '{user}, it’s your turn! Use “!abismo present” to confirm your presence.',
  es: '{user}, ¡es tu turno! Usa “!abismo presente” para confirmar tu presencia.',
};

async function create(payload, { locale = 'en', getPanelCatalogs = async () => panel } = {}) {
  const repository = {
    getProductLocale: vi.fn(async () => ({ locale, revision: 1 })),
    beginPanelOperation: vi.fn(async () => ({ status: 'new' })),
    completePanelOperation: vi.fn(async () => undefined),
    createManualQueue: vi.fn(async (input) => ({ id: 'q', ...input })),
    createQueueWithRewardIntent: vi.fn(async (input) => ({ queue: { id: 'q', ...input } })),
  };
  const app = Fastify();
  registerQueueRoutes(app, { repository, getPanelCatalogs });
  const response = await app.inject({ method: 'POST', url: '/api/queues', headers: { 'idempotency-key': 'ops14-key-000001' }, payload });
  await app.close();
  expect(response.statusCode).toBe(201);
  return (repository.createManualQueue.mock.calls[0] ?? repository.createQueueWithRewardIntent.mock.calls[0])[0].callMessage;
}

const MANUAL = { slug: 'abismo', title: 'Abismo', queueMode: 'manual_only' };
const POINTS = { slug: 'abismo', title: 'Abismo', queueMode: 'channel_points', cost: 10 };

describe('OPS-14 default call message on creation (AC 1)', () => {
  it.each(Object.keys(DEFAULTS))('stores the %s default with the queue slug for both creation modes', async (locale) => {
    expect(await create(MANUAL, { locale })).toBe(DEFAULTS[locale]);
    expect(await create(POINTS, { locale })).toBe(DEFAULTS[locale]);
  });

  it('keeps custom, empty and legacy texts as typed', async () => {
    for (const callMessage of ['{user}, vem!', '', '{user}, sua vez!']) {
      expect(await create({ ...MANUAL, callMessage })).toBe(callMessage);
    }
  });

  it('stores the legacy constant when the catalog cannot be read', async () => {
    expect(await create(MANUAL, { getPanelCatalogs: async () => { throw new Error('no catalog'); } })).toBe('{user}, sua vez!');
  });
});

async function call(callMessage, { locale = 'en', getPanelCatalogs = async () => panel } = {}) {
  const repository = {
    claimNextChatNotification: vi.fn(async () => ({ id: 't', previousPosition: 1, entry: { id: 'e', status: 'called', userLogin: 'maria_tv', queue: { slug: 'abismo', title: 'Spiral Abyss', uidMode: 'hidden', callMessage, callTimeoutMin: 10 } } })),
    getProductLocale: vi.fn(async () => ({ locale, revision: 1 })),
    recordCallNotificationResult: vi.fn(async () => undefined),
    finishCallNotification: vi.fn(async () => undefined),
  };
  const twitch = { sendChatMessage: vi.fn(async () => ({ sent: true })) };
  await createChatOutboxWorker({ repository, twitch, getPanelCatalogs }).processOne();
  return twitch.sendChatMessage.mock.calls[0][0];
}

describe('OPS-14 call rendering and legacy fallback (AC 2; O-2 C)', () => {
  it.each(Object.keys(DEFAULTS))('replaces the empty and the legacy text by the current %s default', async (locale) => {
    const expected = DEFAULTS[locale].replace('{user}', '@maria_tv');
    expect(await call('{user}, sua vez!', { locale })).toBe(expected);
    expect(await call('', { locale })).toBe(expected);
    expect(await call(null, { locale })).toBe(expected);
  });

  it('keeps a custom text, even one that differs by a space, and survives a missing catalog', async () => {
    expect(await call('{user}, sua vez! ')).toBe('@maria_tv, sua vez! ');
    expect(await call('{user} em {queue}')).toBe('@maria_tv em Spiral Abyss');
    expect(await call('{user}, sua vez!', { getPanelCatalogs: async () => ({}) })).toBe('@maria_tv, sua vez!');
  });
});

const STARTED = {
  en: '@maria_tv, your service in Spiral Abyss has started.',
  es: '@maria_tv, tu atención en la cola Spiral Abyss comenzó.',
  'pt-BR': '@maria_tv, seu atendimento na fila Spiral Abyss começou.',
};
const OFF = { id: 'q1', title: 'Spiral Abyss', noticeService: false };

async function announce({ entryStatus = 'in_progress', locale = 'en' } = {}) {
  const repository = {
    claimNextChatNotice: vi.fn(async () => ({ id: 'n', ids: ['n'], attempts: 1, leaseToken: 'l', queue: OFF, entryStatus, payload: { kind: 'service_started', user: 'maria_tv', entryId: 'e', maxAttempts: 3, expiresAt: '2099-01-01T00:00:00.000Z' } })),
    finishChatNotice: vi.fn(async () => undefined),
    getProductLocale: vi.fn(async () => ({ locale })),
  };
  const twitch = { sendChatMessage: vi.fn(async () => ({ sent: true })) };
  const outcome = await createChatNoticeWorker({ repository, twitch, getChatCatalogs: async () => chat }).processOne();
  return { outcome, repository, twitch };
}

describe('OPS-14 service-start announcement (AC 3, 4)', () => {
  it.each(Object.keys(STARTED))('composes the %s text', (locale) => {
    expect(composeChatNotice({ kind: 'service_started', locale, catalogs: chat, params: { user: 'maria_tv', queue: 'Spiral Abyss' } })).toBe(STARTED[locale]);
  });

  it('is enqueued with the queue switches off, carrying the entry id', async () => {
    const tx = { outbox: { findUnique: vi.fn(async () => null), create: vi.fn(async () => undefined) } };
    expect(await enqueueChatNotice(tx, { kind: 'service_started', queue: OFF, now: new Date(), entryId: 'e', entryVersion: 3, user: 'maria_tv' })).toEqual({ status: 'enqueued' });
    expect(tx.outbox.create.mock.calls[0][0].data).toMatchObject({ idempotencyKey: 'chat.notice:service_started:e:3', payload: { kind: 'service_started', entryId: 'e', user: 'maria_tv', maxAttempts: 3 } });
  });

  it('is sent with the switch off', async () => {
    const result = await announce({ locale: 'pt-BR' });
    expect(result.outcome).toBe('confirmed');
    expect(result.twitch.sendChatMessage).toHaveBeenCalledWith(STARTED['pt-BR'], { priority: 1 });
  });

  it.each(['completed', 'removed', null])('is cancelled as stale when the entry is %s', async (entryStatus) => {
    const result = await announce({ entryStatus });
    expect(result.outcome).toBe('cancelled');
    expect(result.twitch.sendChatMessage).not.toHaveBeenCalled();
    expect(result.repository.finishChatNotice).toHaveBeenCalledWith(['n'], expect.objectContaining({ status: 'cancelled', errorCode: 'notice_stale' }));
  });
});
