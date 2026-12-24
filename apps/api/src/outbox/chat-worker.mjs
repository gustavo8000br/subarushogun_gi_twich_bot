import { composeDefaultCallMessage } from '../domain/default-call-message.mjs';
import { isLegacyQueueCallMessage } from '../../../shared/panel/queue-call-message.mjs';

const maxRetryMs = 60 * 60 * 1000;

function retryDelay(error, attempts, random) {
  if (error?.status === 429 && Number.isFinite(error.retryAfterSeconds)) return Math.min(maxRetryMs, Math.max(0, error.retryAfterSeconds * 1000));
  const base = Math.min(maxRetryMs, 1000 * (2 ** Math.min(attempts, 12)));
  return Math.min(maxRetryMs, Math.round(base * (0.5 + random())));
}

/** @param {{repository: any, twitch?: any, getTwitch?: () => any, clock?: () => Date, random?: () => number, getPanelCatalogs?: () => Promise<Record<string, Record<string, string>>>, logEvent?: (event: object) => unknown}} dependencies */
export function createChatOutboxWorker({ repository, twitch, getTwitch, clock = () => new Date(), random = Math.random, getPanelCatalogs = async () => ({}), logEvent = () => undefined }) {
  return {
    async processOne() {
      const adapter = getTwitch?.() ?? twitch;
      if (!adapter) return 'idle';
      const task = await repository.claimNextChatNotification?.();
      if (!task) return 'idle';
      const entry = task.entry;
      if (!entry || entry.status !== 'called') {
        await repository.finishCallNotification(task.id, { status: 'cancelled', errorCode: 'entry_not_called' });
        return 'cancelled';
      }
      const queue = entry.queue;
      const showUid = queue.uidMode === 'visible' && queue.showUidOnCall;
      const uid = showUid && entry.uid ? ` · UID ${entry.uid}` : '';
      const account = await repository.getCurrentAccount?.() ?? { label: 'Streamer' };
      // OPS-14 (O-2 C): the empty or old default text is translated at send time; nothing is written.
      const template = isLegacyQueueCallMessage(queue.callMessage)
        ? await composeDefaultCallMessage({ repository, getPanelCatalogs, slug: queue.slug, logEvent })
        : queue.callMessage;
      const message = String(template)
        .replaceAll('{user}', `@${entry.userLogin}`)
        .replaceAll('{queue}', queue.title)
        .replaceAll('{position}', Number.isInteger(task.previousPosition) && task.previousPosition >= 1 ? String(task.previousPosition) : '?')
        .replaceAll('{uid}', uid)
        .replaceAll('{account}', account.label);
      try {
        const result = await adapter.sendChatMessage(message.slice(0, 500));
        if (result.sent !== true) {
          await repository.finishCallNotification(task.id, {
            status: 'retry', errorCode: 'chat_delivery_not_confirmed',
            nextAttemptAt: new Date(clock().getTime() + retryDelay(result, task.attempts ?? 1, random)),
          });
          return 'retry';
        }
        await repository.recordCallNotificationResult({ entryId: entry.id, sent: true, timeoutMin: queue.callTimeoutMin, at: clock() });
        await repository.finishCallNotification(task.id, { status: 'confirmed' });
        return 'confirmed';
      } catch {
        await repository.finishCallNotification(task.id, {
          status: 'retry', errorCode: 'chat_send_failed',
          nextAttemptAt: new Date(clock().getTime() + retryDelay({}, task.attempts ?? 1, random)),
        });
        return 'retry';
      }
    },
  };
}
