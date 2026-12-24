// RAI-163: runs apps/api/src/server.mjs with its edges stubbed and checks what it hands to the routes and the runtime.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({ routes: null, runtime: null }));

vi.mock('fastify', () => ({ default: () => ({ server: {}, listen: async () => undefined }) }));
vi.mock('pg', () => ({ default: { Pool: class {} } }));
vi.mock('@prisma/adapter-pg', () => ({ PrismaPg: class {} }));
vi.mock('@prisma/client', () => ({ PrismaClient: class {} }));
vi.mock('node:fs/promises', async (importOriginal) => ({ ...await importOriginal(), readFile: async () => 'stub' }));
vi.mock('../../apps/infra/src/database-url.mjs', () => ({ createDatabaseUrl: async () => 'postgresql://stub' }));
vi.mock('../../apps/infra/src/product-locale-projection.mjs', () => ({ writeProductLocaleProjection: async () => undefined }));
vi.mock('../../apps/shared/localization/discover-catalog-bundle.mjs', () => ({
  discoverCatalogBundle: async () => ({ modules: {
    panel: { catalogs: { en: { marker: 'panel' } } },
    chat: { catalogs: { en: { marker: 'chat' } } },
  } }),
}));
vi.mock('../../apps/api/src/persistence/queue-repository.mjs', () => ({ createQueueRepository: () => ({ getProductLocale: async () => ({ locale: 'en' }) }) }));
vi.mock('../../apps/api/src/persistence/overlay-widget-repository.mjs', () => ({ createOverlayWidgetRepository: () => ({}) }));
vi.mock('../../apps/api/src/persistence/twitch-credential-repository.mjs', () => ({ createTwitchCredentialRepository: () => ({ getAuthRecord: async () => null }) }));
vi.mock('../../apps/api/src/persistence/pool-error-handler.mjs', () => ({ attachPoolErrorHandler: () => undefined }));
vi.mock('../../apps/api/src/http/safe-http-error-handler.mjs', () => ({ registerSafeHttpErrorHandler: () => undefined }));
vi.mock('../../apps/api/src/http/local-session.mjs', () => ({ registerLocalSession: () => undefined }));
vi.mock('../../apps/api/src/health-route.mjs', () => ({ registerHealthRoute: () => undefined }));
vi.mock('../../apps/api/src/http/overlay-routes.mjs', () => ({ registerOverlayRoutes: () => undefined }));
vi.mock('../../apps/api/src/http/localization-routes.mjs', () => ({ registerLocalizationRoutes: () => undefined }));
vi.mock('../../apps/api/src/http/queue-routes.mjs', () => ({ registerQueueRoutes: (_app, options) => { captured.routes = options; } }));
vi.mock('../../apps/api/src/runtime.mjs', () => ({ createApplicationRuntime: async (options) => { captured.runtime = options; return { stop: async () => undefined }; } }));

const signals = ['SIGTERM', 'SIGINT'];
let listenersBefore;

describe('RAI-163 server catalog wiring', () => {
  beforeAll(async () => {
    listenersBefore = signals.map((signal) => process.listeners(signal));
    vi.stubEnv('DATABASE_URL', ''); // server.mjs writes it; restored by unstubAllEnvs.
    await import('../../apps/api/src/server.mjs');
  });

  afterAll(() => {
    signals.forEach((signal, index) => {
      for (const listener of process.listeners(signal)) {
        if (!listenersBefore[index].includes(listener)) process.removeListener(signal, listener);
      }
    });
    vi.unstubAllEnvs();
  });

  it.each(['routes', 'runtime'])('gives the panel catalog to the %s', async (target) => {
    await expect(captured[target].getPanelCatalogs()).resolves.toEqual({ en: { marker: 'panel' } });
  });

  it.each(['routes', 'runtime'])('gives the structured logger to the %s', (target) => {
    expect(captured[target].logEvent).toBeTypeOf('function');
  });
});
