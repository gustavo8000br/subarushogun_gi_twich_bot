import { composeDefaultCallMessage } from '../domain/default-call-message.mjs';
import { isLegacyQueueCallMessage } from '../../../shared/panel/queue-call-message.mjs';
import { twitchHttpError } from '../twitch/http-error.mjs';

const maxRetryMs = 60 * 60 * 1000;
/** After this many attempts the call stops in `failed`; the operator's resend reopens it with zero attempts. */
export const CHAT_CALL_MAX_ATTEMPTS = 8;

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
      // A refusal of the local limiter never reached Twitch, so it does not end the call.
      const settleFailure = async (errorCode, failure) => {
        const attempts = task.attempts ?? 1;
        if (attempts >= CHAT_CALL_MAX_ATTEMPTS && failure.rateLimited !== true) {
          await repository.finishCallNotification(task.id, { status: 'failed', errorCode });
          return 'failed';
        }
        await repository.finishCallNotification(task.id, {
          status: 'retry', errorCode, nextAttemptAt: new Date(clock().getTime() + retryDelay(failure, attempts, random)),
        });
        return 'retry';
      };
      try {
        const result = await adapter.sendChatMessage(message.slice(0, 500));
        if (result.sent !== true) {
          // Only a short reason code is persisted, never free text from the provider.
          const code = /^[a-z0-9_]{1,64}$/.test(result.dropReasonCode ?? '') ? `:${result.dropReasonCode}` : '';
          return await settleFailure(`chat_delivery_not_confirmed${code}`, result);
        }
        await repository.recordCallNotificationResult({ entryId: entry.id, sent: true, timeoutMin: queue.callTimeoutMin, at: clock() });
        await repository.finishCallNotification(task.id, { status: 'confirmed' });
        return 'confirmed';
      } catch (error) {
        const { httpStatus, retryAfterSeconds } = twitchHttpError(error);
        return settleFailure('chat_send_failed', { status: httpStatus, retryAfterSeconds });
      }
    },
  };
}
