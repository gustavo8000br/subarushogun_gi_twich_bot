import { describe, expect, it, vi } from 'vitest';
import { CHAT_CALL_MAX_ATTEMPTS, createChatOutboxWorker } from '../../apps/api/src/outbox/chat-worker.mjs';

function harness({ sent = true, status = 'called', uidMode = 'hidden', showUidOnCall = false } = {}) {
  const repository = {
    claimNextChatNotification: vi.fn(async () => ({ id: 'task', previousPosition: 3, entry: { id: 'entry', status, userLogin: 'viewer', uid: '123456789', position: null, queue: { title: 'Abyss', uidMode, showUidOnCall, callMessage: '{user} {queue} {position}{uid}', callTimeoutMin: 10 } } })),
    recordCallNotificationResult: vi.fn(async () => undefined),
    finishCallNotification: vi.fn(async () => undefined),
    getCurrentAccount: vi.fn(async () => ({ label: 'World' })),
  };
  const twitch = { sendChatMessage: vi.fn(async () => ({ sent })) };
  return { worker: createChatOutboxWorker({ repository, twitch }), repository, twitch };
}

describe('chat call outbox', () => {
  it('uses current privacy state and starts no deadline until actual delivery is confirmed', async () => {
    const h = harness({ sent: false, uidMode: 'visible', showUidOnCall: true });
    expect(await h.worker.processOne()).toBe('retry');
    expect(h.twitch.sendChatMessage).toHaveBeenCalledWith('@viewer Abyss 3 · UID 123456789');
    expect(h.repository.recordCallNotificationResult).not.toHaveBeenCalled();
  });

  it('omits UID when the queue has since switched to hidden mode', async () => {
    const h = harness({ uidMode: 'hidden', showUidOnCall: true });
    expect(await h.worker.processOne()).toBe('confirmed');
    expect(h.twitch.sendChatMessage).toHaveBeenCalledWith('@viewer Abyss 3');
    expect(h.repository.recordCallNotificationResult).toHaveBeenCalledWith(expect.objectContaining({ entryId: 'entry', sent: true }));
  });

  it('cancels a stale call instead of notifying a terminal entry', async () => {
    const h = harness({ status: 'removed' });
    expect(await h.worker.processOne()).toBe('cancelled');
    expect(h.twitch.sendChatMessage).not.toHaveBeenCalled();
    expect(h.repository.finishCallNotification).toHaveBeenCalledWith('task', { status: 'cancelled', errorCode: 'entry_not_called' });
  });

  it('FT-22: renders the claimed task previousPosition, not an entry field (called entries have no position)', async () => {
    const h = harness();
    h.repository.claimNextChatNotification.mockResolvedValue({ id: 'task', previousPosition: 1, entry: { id: 'entry', status: 'called', userLogin: 'viewer', uid: null, position: null, callPosition: 9, queue: { title: 'Abyss', uidMode: 'hidden', showUidOnCall: false, callMessage: '{user} (posição {position})', callTimeoutMin: 10 } } });

    expect(await h.worker.processOne()).toBe('confirmed');
    expect(h.twitch.sendChatMessage).toHaveBeenCalledWith('@viewer (posição 1)');
  });

  it('FT-22: keeps ? when the claimed task carries no valid previousPosition', async () => {
    for (const previousPosition of [undefined, null, 0, 1.5, '2']) {
      const h = harness();
      h.repository.claimNextChatNotification.mockResolvedValue({ id: 'task', previousPosition, entry: { id: 'entry', status: 'called', userLogin: 'viewer', uid: null, position: null, queue: { title: 'Abyss', uidMode: 'hidden', showUidOnCall: false, callMessage: '(posição {position})', callTimeoutMin: 10 } } });

      expect(await h.worker.processOne()).toBe('confirmed');
      expect(h.twitch.sendChatMessage).toHaveBeenCalledWith('(posição ?)');
    }
  });

  it('backs off after unconfirmed delivery instead of retrying chat immediately', async () => {
    const h = harness({ sent: false });
    const now = new Date('2026-10-06T12:00:00.000Z');
    h.repository.claimNextChatNotification.mockResolvedValue({ id: 'task', attempts: 3, previousPosition: 3, entry: { id: 'entry', status: 'called', userLogin: 'viewer', uid: null, position: null, queue: { title: 'Abyss', uidMode: 'hidden', showUidOnCall: false, callMessage: '{user} {queue} {position}', callTimeoutMin: 10 } } });
    const worker = createChatOutboxWorker({ repository: h.repository, twitch: h.twitch, clock: () => now, random: () => 0 });

    expect(await worker.processOne()).toBe('retry');
    expect(h.repository.finishCallNotification).toHaveBeenCalledWith('task', expect.objectContaining({
      status: 'retry', errorCode: 'chat_delivery_not_confirmed', nextAttemptAt: new Date(now.getTime() + 4_000),
    }));
  });

  const now = new Date('2026-12-24T12:00:00.000Z');
  function retryHarness(sendChatMessage, attempts) {
    const h = harness();
    h.repository.claimNextChatNotification.mockResolvedValue({ id: 'task', attempts, previousPosition: 1, entry: { id: 'entry', status: 'called', userLogin: 'viewer', uid: null, position: null, queue: { title: 'Abyss', uidMode: 'hidden', showUidOnCall: false, callMessage: '{user}', callTimeoutMin: 10 } } });
    const worker = createChatOutboxWorker({ repository: h.repository, twitch: { sendChatMessage }, clock: () => now, random: () => 0 });
    return { repository: h.repository, worker };
  }

  it.each(['status', 'statusCode'])('CH-5: a thrown 429 (%s) waits the retryAfterSeconds it carries', async (field) => {
    const h = retryHarness(async () => { throw Object.assign(new Error('limited'), { [field]: 429, retryAfterSeconds: 120 }); }, 1);
    expect(await h.worker.processOne()).toBe('retry');
    expect(h.repository.finishCallNotification).toHaveBeenCalledWith('task', {
      status: 'retry', errorCode: 'chat_send_failed', nextAttemptAt: new Date(now.getTime() + 120_000),
    });
  });

  it.each([
    ['refusal with dropReasonCode', async () => ({ sent: false, dropReasonCode: 'automod_held' }), 'chat_delivery_not_confirmed:automod_held'],
    ['refusal with an unsafe dropReasonCode', async () => ({ sent: false, dropReasonCode: 'Bearer secret text' }), 'chat_delivery_not_confirmed'],
    ['thrown error', async () => { throw new Error('down'); }, 'chat_send_failed'],
  ])('CH-5: stops in a terminal failed state with a safe reason at the attempt limit: %s', async (_name, send, errorCode) => {
    const h = retryHarness(send, CHAT_CALL_MAX_ATTEMPTS);
    expect(await h.worker.processOne()).toBe('failed');
    expect(h.repository.finishCallNotification).toHaveBeenCalledWith('task', { status: 'failed', errorCode });
    expect(h.repository.recordCallNotificationResult).not.toHaveBeenCalled();
  });

  it('CH-5: still retries one attempt before the limit', async () => {
    const h = retryHarness(async () => ({ sent: false, dropReasonCode: 'msg_rejected' }), CHAT_CALL_MAX_ATTEMPTS - 1);
    expect(await h.worker.processOne()).toBe('retry');
    expect(h.repository.finishCallNotification).toHaveBeenCalledWith('task', expect.objectContaining({ status: 'retry', errorCode: 'chat_delivery_not_confirmed:msg_rejected' }));
  });

  it('CH-5: the local limiter never reached Twitch, so it does not end the call', async () => {
    const h = retryHarness(async () => ({ sent: false, rateLimited: true, dropReasonCode: 'local_rate_limit' }), CHAT_CALL_MAX_ATTEMPTS);
    expect(await h.worker.processOne()).toBe('retry');
  });
});
