import { createQueueRepository } from './persistence/queue-repository.mjs';
import { createQueueDomainService } from './domain/queue-service.mjs';
import { createFinancialOutboxWorker } from './outbox/financial-worker.mjs';
import { createChatOutboxWorker } from './outbox/chat-worker.mjs';
import { createChatNoticeWorker } from './outbox/chat-notice-worker.mjs';
import { createRewardOutboxWorker } from './outbox/reward-worker.mjs';
import { createOutboxLoop } from './outbox/loop.mjs';
import { createLiveSessionRepository } from './persistence/live-session-repository.mjs';
import { createTwitchIntegration } from './twitch/integration.mjs';
import { createCallTimeoutLoop } from './outbox/timeout-loop.mjs';

/** @param {Record<string, any>} dependencies */
export async function createApplicationRuntime({
  app, pool, prisma, repository = createQueueRepository(prisma),
  credentialRepository: suppliedCredentialRepository,
  financialWorker = null, chatWorker = null,
  rewardWorker = null,
  financialWorkerFactory = createFinancialOutboxWorker,
  chatWorkerFactory = createChatOutboxWorker,
  noticeWorker = null,
  noticeWorkerFactory = createChatNoticeWorker,
  getChatCatalogs = async () => ({}),
  getPanelCatalogs = async () => ({}),
  rewardWorkerFactory = createRewardOutboxWorker,
  integrationFactory = createTwitchIntegration,
  liveSessionRepository = null,
  loopFactory = createOutboxLoop,
  timeoutLoopFactory = createCallTimeoutLoop,
  onChatMessage = () => undefined,
  onError = () => undefined,
  reportDiagnostic = () => undefined,
  logEvent = () => undefined,
}) {
  let integration;
  const domainService = createQueueDomainService({ repository, getTwitch: () => integration?.twitch ?? null });
  const credentialRepository = suppliedCredentialRepository ?? dependenciesCredentialRepository(prisma);
  // OPS-31 P6b: the live session lives in its own repository (LIVE-1: it never touches the queue repository).
  liveSessionRepository ??= createLiveSessionRepository(prisma, { logEvent });
  integration = await integrationFactory({ credentialRepository, repository, domainService, liveSessionRepository, onChatMessage, onStatus: onError, reportDiagnostic, logEvent });
  let financialImplementation = financialWorker ?? null;
  let chatImplementation = chatWorker ?? null;
  let rewardImplementation = rewardWorker ?? null;
  const financial = {
    async processOne() {
      if (!integration.twitch) return 'idle';
      financialImplementation ??= financialWorkerFactory({ repository, getTwitch: () => integration.twitch, twitch: integration.twitch, logEvent });
      return financialImplementation.processOne();
    },
  };
  const chat = {
    async processOne() {
      if (!integration.twitch) return 'idle';
      chatImplementation ??= chatWorkerFactory({ repository, getTwitch: () => integration.twitch, twitch: integration.twitch, getPanelCatalogs, logEvent });
      return chatImplementation.processOne();
    },
  };
  let noticeImplementation = noticeWorker ?? null;
  const notice = {
    async processOne() {
      if (!integration.twitch) return 'idle';
      noticeImplementation ??= noticeWorkerFactory({ repository, getTwitch: () => integration.twitch, twitch: integration.twitch, getChatCatalogs, logEvent });
      return noticeImplementation.processOne();
    },
  };
  const reward = {
    async processOne() {
      if (!integration.twitch) return 'idle';
      rewardImplementation ??= rewardWorkerFactory({ repository, getTwitch: () => integration.twitch, twitch: integration.twitch, onDiagnostic: reportDiagnostic });
      return rewardImplementation.processOne();
    },
  };
  const loops = [
    loopFactory({ worker: financial, onError, source: 'outbox.financial', onDiagnostic: reportDiagnostic }),
    loopFactory({ worker: chat, onError, source: 'outbox.chat', onDiagnostic: reportDiagnostic }),
    loopFactory({ worker: notice, onError, source: 'outbox.notice', onDiagnostic: reportDiagnostic }),
    loopFactory({ worker: reward, onError, source: 'outbox.reward', onDiagnostic: reportDiagnostic }),
  ];
  for (const loop of loops) loop.start();
  const timeoutLoop = timeoutLoopFactory({ repository, domainService, onError, isRecovered: () => integration?.status === 'connected' });
  timeoutLoop.start();
  let stopped = false;
  return {
    app, pool, prisma, repository, domainService, integration, financialWorker: financial, chatWorker: chat, noticeWorker: notice, rewardWorker: reward,
    get twitchStatus() { return integration?.status ?? 'not_configured'; },
    async stop() {
      if (stopped) return;
      stopped = true;
      await Promise.all(loops.map((loop) => loop.stop()));
      await timeoutLoop.stop();
      await integration?.stop?.();
      await app?.close?.();
      await prisma?.$disconnect?.();
      await pool?.end?.();
    },
  };
}

function dependenciesCredentialRepository(prisma) {
  return prisma?.credentialRepository ?? {
    async getAuthRecord() { return null; },
  };
}
