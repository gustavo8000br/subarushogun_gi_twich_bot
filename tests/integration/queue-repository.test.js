import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-image.mjs';
import { createTestDatabase } from '../helpers/shared-postgres.mjs';
import { createQueueDomainService } from '../../apps/api/src/domain/queue-service.mjs';
import { normalizeQueueKeys } from '../../apps/api/src/domain/queue-keys.mjs';
import { createQueueRepository } from '../../apps/api/src/persistence/queue-repository.mjs';
import { createChatOutboxWorker } from '../../apps/api/src/outbox/chat-worker.mjs';
import { createTwitchCredentialRepository } from '../../apps/api/src/persistence/twitch-credential-repository.mjs';
import { createCredentialFingerprint } from '../../apps/api/src/twitch/credential-fingerprint.mjs';
import { createTwitchRedemptionProcessor } from '../../apps/api/src/twitch/redemption-processor.mjs';
import { createTwitchReconciler } from '../../apps/api/src/twitch/reconciliation.mjs';
import { twurpleHttpError } from '../helpers/twurple-real-instances.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
/** @type {Awaited<ReturnType<typeof createTestDatabase>> | undefined} */
let testDatabase;
let prisma;
let repository;
let queueService;
let credentialRepository;
const tombstoneCursorKey = 'twitch_converted_tombstone_reconciliation_cursor';

async function createConvertedTombstone(id) {
  return prisma.queue.create({ data: {
    id, slug: `tomb-${id.slice(-8)}`, title: 'Converted tombstone', cost: 1,
    queueMode: 'manual_only', rewardId: `reward-${id}`, rewardOrigin: 'bot_created',
    modeTransitionStatus: 'confirmed', lifecycleStatus: 'deleted', remoteSyncStatus: 'local_only',
    deletedAt: new Date(), isArchived: true, isOpen: false,
  } });
}

async function expectConvertedTombstoneInReconciliationPage(queueId) {
  await prisma.setting.upsert({
    where: { key: tombstoneCursorKey },
    create: { key: tombstoneCursorKey, value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } },
    update: { value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } },
  });
  const page = await repository.claimConvertedTombstoneReconciliationPage({ limit: 100 });
  expect(page.queues.some(({ id }) => id === queueId)).toBe(true);
  expect(await repository.completeConvertedTombstoneReconciliationPage({ leaseId: page.leaseId, lastQueueId: page.queues.at(-1)?.id ?? null })).toBe(true);
}

// FT-22: claims only the given chat.call task by parking every other eligible chat.call row, then restores them.
async function claimOnlyChatTask(taskId, now = new Date()) {
  const others = await prisma.outbox.findMany({
    where: { operationType: 'chat.call', id: { not: taskId }, status: { in: ['pending', 'retry', 'processing'] } },
    select: { id: true, nextAttemptAt: true, leaseUntil: true },
  });
  const parked = new Date(now.getTime() + 365 * 86_400_000);
  for (const other of others) await prisma.outbox.update({ where: { id: other.id }, data: { nextAttemptAt: parked, leaseUntil: other.leaseUntil ? parked : null } });
  try {
    return await repository.claimNextChatNotification({ now });
  } finally {
    for (const other of others) await prisma.outbox.update({ where: { id: other.id }, data: { nextAttemptAt: other.nextAttemptAt, leaseUntil: other.leaseUntil } });
  }
}

// FT-22: runs the real chat worker against the real repository for one task; only the Twitch adapter is a fake.
async function deliverChatTask(taskId) {
  const sent = [];
  const twitch = { sendChatMessage: async (message) => { sent.push(message); return { sent: true }; } };
  const worker = createChatOutboxWorker({ repository: { ...repository, claimNextChatNotification: () => claimOnlyChatTask(taskId) }, twitch });
  const outcome = await worker.processOne();
  return { outcome, sent, task: await prisma.outbox.findUnique({ where: { id: taskId } }) };
}

async function chatCallRow(entryId) {
  const [row] = await prisma.$queryRaw`SELECT id, payload, jsonb_typeof(payload->'previousPosition') AS kind FROM outbox WHERE idempotency_key = ${`chat.call:${entryId}`}`;
  return row;
}

async function positionQueue(label, waitingCount) {
  const queue = await repository.createQueue({ slug: `ft22-${label}-${randomUUID().slice(0, 8)}`, title: `FT22 ${label}`, cost: 1 });
  await prisma.queue.update({ where: { id: queue.id }, data: { callMessage: '{user} (posição {position})' } });
  const entries = [];
  for (let index = 0; index < waitingCount; index += 1) {
    const added = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `ft22-${label}-${index}-${randomUUID()}`, userLogin: `ft22${label}${index}`, displayName: `FT22 ${index}` });
    entries.push(added.entry);
  }
  return { queue, entries };
}

describe('PostgreSQL queue repository', () => {
  it('clears a prior remote divergence only after reconciliation confirms the managed queue state', async () => {
    const queue = await repository.createQueue({ slug: `recovered-${randomUUID().slice(0, 8)}`, title: 'Recovered reward', cost: 250 });
    await prisma.queue.update({ where: { id: queue.id }, data: {
      rewardId: `managed-${randomUUID()}`, rewardOrigin: 'bot_created', remoteSyncStatus: 'diverged', version: { increment: 1 },
    } });

    const verifiedVersion = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    await expect(repository.confirmQueueRemoteState(queue.id, { expectedVersion: verifiedVersion })).resolves.toBe(true);

    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ remoteSyncStatus: 'synced', version: 3 });
    expect(await prisma.auditLog.findFirst({ where: { queueId: queue.id, event: 'queue.remote_state_confirmed' } }))
      .toMatchObject({ origin: 'reconciliation', previousState: 'diverged', nextState: 'synced', reason: 'twitch_reward_state_verified' });
  });

  it('OPS-31 K72-01b: the projection carries absent {total, entries<=20} per queue (newest first, own queue only, no UID), never inside entries', async () => {
    const queue = await repository.createQueue({ slug: `abs-${randomUUID().slice(0, 8)}`, title: 'Absent group', cost: 1 });
    const other = await repository.createQueue({ slug: `abs-o-${randomUUID().slice(0, 8)}`, title: 'Other queue', cost: 1 });
    const quiet = await repository.createQueue({ slug: `abs-q-${randomUUID().slice(0, 8)}`, title: 'No absent', cost: 1 });
    const base = Date.parse('2030-03-01T10:00:00.000Z');
    const absentRow = (queueId, index, extra = {}) => ({
      queueId, twitchUserId: `abs-${index}-${randomUUID()}`, userLogin: `absent${index}`, displayName: `Absent ${index}`, uid: '123456789',
      source: 'manual', status: 'no_show', version: 3 + index, finishedAt: new Date(base + index * 60_000), ...extra,
    });
    await prisma.entry.createMany({ data: [
      ...Array.from({ length: 25 }, (_, index) => absentRow(queue.id, index)),
      absentRow(queue.id, 99, { finishedAt: null }),
      absentRow(other.id, 0),
      { queueId: queue.id, twitchUserId: `abs-done-${randomUUID()}`, userLogin: 'done', displayName: 'Done', source: 'manual', status: 'completed', finishedAt: new Date(base) },
    ] });
    await repository.addManualEntry({ queueId: queue.id, twitchUserId: `abs-wait-${randomUUID()}`, userLogin: 'waiting1', displayName: 'Waiting 1' });

    const projection = await repository.listQueueProjection();
    const byId = Object.fromEntries(projection.map((item) => [item.id, item]));

    expect(byId[queue.id].absent.total).toBe(26);
    expect(byId[queue.id].absent.entries).toHaveLength(20);
    expect(byId[queue.id].absent.entries.map(({ displayName }) => displayName).slice(0, 3)).toEqual(['Absent 24', 'Absent 23', 'Absent 22']);
    expect(byId[queue.id].absent.entries.at(-1).displayName).toBe('Absent 5'); // the null `finishedAt` row sorts last, never first
    expect(Object.keys(byId[queue.id].absent.entries[0]).sort()).toEqual(['displayName', 'finishedAt', 'id', 'userLogin', 'version']);
    expect(byId[queue.id].absent.entries[0]).toMatchObject({ userLogin: 'absent24', version: 27 });
    expect(byId[queue.id].absent.entries[0].finishedAt).toEqual(new Date(base + 24 * 60_000));
    expect(byId[other.id].absent).toMatchObject({ total: 1, entries: [{ displayName: 'Absent 0' }] });
    expect(byId[quiet.id].absent).toEqual({ total: 0, entries: [] });
    // `entries` keeps feeding the public DTO, the summary and the chat: only live statuses, never `no_show`.
    expect(byId[queue.id].entries.map(({ status }) => status)).toEqual(['waiting']);
    expect(JSON.stringify(byId[queue.id].absent)).not.toContain('123456789');
  });

  it('OPS-31 K72-01b: absent is read with one grouped count for every queue plus one bounded page per queue that has absent people', async () => {
    const queue = await repository.createQueue({ slug: `abs-c-${randomUUID().slice(0, 8)}`, title: 'Counted', cost: 1 });
    await prisma.entry.create({ data: { queueId: queue.id, twitchUserId: `abs-c-${randomUUID()}`, userLogin: 'counted', displayName: 'Counted', source: 'manual', status: 'no_show', finishedAt: new Date() } });
    const calls = [];
    const counting = new Proxy(prisma, { get(target, property) {
      if (property !== 'entry') return Reflect.get(target, property);
      return new Proxy(target.entry, { get(model, method) {
        const value = Reflect.get(model, method);
        return typeof value === 'function' ? (...args) => { calls.push({ method: String(method), args }); return value.apply(model, args); } : value;
      } });
    } });
    await createQueueRepository(counting).listQueueProjection();
    expect(calls.filter(({ method }) => method === 'groupBy')).toHaveLength(1);
    const pages = calls.filter(({ method, args }) => method === 'findMany' && args[0]?.where?.status === 'no_show');
    expect(pages.length).toBeGreaterThanOrEqual(1);
    for (const { args } of pages) expect(args[0].take).toBe(20); // never an unbounded read
  });

  it('OPS-31 K72-01b: an unreadable absent list leaves the field out (unknown, never a false 0) without breaking the projection', async () => {
    const broken = new Proxy(prisma, { get(target, property) {
      if (property !== 'entry') return Reflect.get(target, property);
      return new Proxy(target.entry, { get(model, method) { return method === 'groupBy' ? async () => { throw new Error('boom'); } : Reflect.get(model, method); } });
    } });
    const projection = await createQueueRepository(broken).listQueueProjection();
    expect(projection.length).toBeGreaterThanOrEqual(1);
    for (const queue of projection) expect(queue).not.toHaveProperty('absent');
  });

  it('does not clear a remote divergence when queue configuration changed after the Twitch read', async () => {
    const queue = await repository.createQueue({ slug: `stale-reconcile-${randomUUID().slice(0, 8)}`, title: 'Stale reconciliation', cost: 250 });
    await prisma.queue.update({ where: { id: queue.id }, data: {
      rewardId: `managed-${randomUUID()}`, rewardOrigin: 'bot_created', remoteSyncStatus: 'diverged', version: { increment: 1 },
    } });
    const verifiedVersion = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    await prisma.queue.update({ where: { id: queue.id }, data: { title: 'Changed after Twitch read', version: { increment: 1 } } });

    await expect(repository.confirmQueueRemoteState(queue.id, { expectedVersion: verifiedVersion })).resolves.toBe(false);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ remoteSyncStatus: 'diverged', title: 'Changed after Twitch read' });
  });

  it('persists the admission mode and reward provenance for existing and local queues', async () => {
    const rewardQueue = await repository.createQueue({ slug: `mode-reward-${randomUUID().slice(0, 8)}`, title: 'Reward queue', cost: 1 });
    const localQueue = await repository.createQueue({ slug: `mode-local-${randomUUID().slice(0, 8)}`, title: 'Local queue', cost: 1 });

    await prisma.$executeRaw`UPDATE queues SET reward_id = ${`historical-${randomUUID()}`} WHERE id = ${rewardQueue.id}::uuid`;
    const rows = await prisma.$queryRaw`SELECT id, queue_mode, reward_id, reward_origin, mode_transition_status FROM queues WHERE id IN (${rewardQueue.id}::uuid, ${localQueue.id}::uuid) ORDER BY slug`;

    expect(rows).toHaveLength(2);
    expect(rows.find(({ id }) => id === rewardQueue.id)).toMatchObject({ reward_id: expect.stringMatching(/^historical-/), queue_mode: 'channel_points', reward_origin: 'legacy_unknown', mode_transition_status: 'none' });
    expect(rows.find(({ id }) => id === localQueue.id)).toMatchObject({ reward_id: null, queue_mode: 'channel_points', reward_origin: 'legacy_unknown', mode_transition_status: 'none' });
  });

  it('creates a local manual-only queue without a Twitch reward or financial task', async () => {
    const slug = `local-${randomUUID().slice(0, 8)}`;
    const actorId = `operator-${randomUUID()}`;
    const result = await repository.createManualQueue({ slug, aliases: [`${slug}-alt`], title: 'Manual queue', actorId, callMessage: 'Chegou sua vez, {user}!', callTimeoutMin: 15, uidMode: 'visible' });

    expect(result).toMatchObject({
      slug, cost: null, queueMode: 'manual_only', rewardOrigin: 'none', rewardId: null,
      remoteSyncStatus: 'local_only', lifecycleStatus: 'active', isOpen: false,
      callMessage: 'Chegou sua vez, {user}!', callTimeoutMin: 15, uidMode: 'visible',
    });
    expect(await prisma.outbox.count({ where: { entityId: result.id } })).toBe(0);
    expect(await prisma.auditLog.findFirst({ where: { queueId: result.id } }))
      .toMatchObject({ event: 'queue.manual_created', actorId, origin: 'panel', nextState: 'manual_only', reason: 'local_queue_created' });
    expect(await repository.getQueueByKey(`${slug}-alt`)).toMatchObject({ id: result.id, queueMode: 'manual_only' });
    const admission = await repository.addManualEntry({ queueId: result.id, twitchUserId: `viewer-${randomUUID()}`, userLogin: 'local_viewer', displayName: 'Local Viewer', actorId, origin: 'panel' });
    expect(admission).toMatchObject({ status: 'created', entry: { source: 'manual', redemptionId: null, position: 1 } });
    expect(await prisma.outbox.count({ where: { entityId: result.id } })).toBe(0);
  });

  it('includes operator queue settings in the panel projection', async () => {
    const slug = `projection-${randomUUID().slice(0, 8)}`;
    const queue = await repository.createManualQueue({
      slug,
      title: 'Projection settings',
      actorId: 'operator',
      callMessage: 'Sua vez, {user}!',
      callTimeoutMin: 25,
      uidMode: 'visible',
    });
    await prisma.queue.update({ where: { id: queue.id }, data: {
      autoSwitchAccount: true,
      refundIfRemovedWhileCalled: false,
      refundOnNoShow: true,
      refundIfViewerLeavesCalled: true,
    } });

    const projection = (await repository.listQueueProjection()).find(({ id }) => id === queue.id);

    expect(projection).toMatchObject({
      callMessage: 'Sua vez, {user}!',
      callTimeoutMin: 25,
      autoSwitchAccount: true,
      refundIfRemovedWhileCalled: false,
      refundOnNoShow: true,
      refundIfViewerLeavesCalled: true,
    });
  });

  it('persists reward queues from the normalized key bundle passed by the HTTP route', async () => {
    const normalized = normalizeQueueKeys({ slug: `route-reward-${randomUUID().slice(0, 8)}`, aliases: [] });
    const result = await repository.createQueueWithRewardIntent({
      ...normalized, title: 'Route reward queue', cost: 1000, rewardPrompt: '',
      maxRedemptionsPerStream: null, maxRedemptionsPerUserPerStream: null, globalCooldownSeconds: null,
      callMessage: '{user}, sua vez!', callTimeoutMin: 10, uidMode: 'hidden', isOpen: false,
    });

    expect(result).toMatchObject({ status: 'pending', queue: { slug: normalized.slug, title: 'Route reward queue', queueMode: 'channel_points', remoteSyncStatus: 'pending_create' } });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `queue:${result.queue.id}:reward.create` } })).toMatchObject({ operationType: 'reward.create', entityId: result.queue.id });
  });

  it('persists manual queues from the normalized key bundle passed by the HTTP route', async () => {
    const normalized = normalizeQueueKeys({ slug: `route-manual-${randomUUID().slice(0, 8)}`, aliases: [] });
    const queue = await repository.createManualQueue({
      ...normalized, title: 'Route manual queue', callMessage: '{user}, sua vez!', callTimeoutMin: 10, uidMode: 'hidden',
    });

    expect(queue).toMatchObject({ slug: normalized.slug, title: 'Route manual queue', queueMode: 'manual_only', remoteSyncStatus: 'local_only' });
    expect(await prisma.outbox.count({ where: { entityId: queue.id } })).toBe(0);
  });

  it('opens and closes a local queue using only local state and audit records', async () => {
    const queue = await repository.createManualQueue({ slug: `local-state-${randomUUID().slice(0, 8)}`, title: 'Local state' });
    const opened = await repository.setQueueOpen(queue.id, true, 'operator-1');
    expect(opened).toMatchObject({ status: 'confirmed', isOpen: true, remoteSyncStatus: 'local_only' });
    const closed = await repository.setQueueOpen(queue.id, false, 'operator-1');
    expect(closed).toMatchObject({ status: 'confirmed', isOpen: false, remoteSyncStatus: 'local_only' });
    // No reward or financial task; only the OPS-31 P2 chat notices (new queues start with them on).
    expect(await prisma.outbox.count({ where: { entityId: queue.id, operationType: { not: 'chat.notice' } } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { queueId: queue.id, event: 'queue.open_state_changed' } })).toBe(2);
  });

  it('paginates converted queue tombstones fairly and resumes the persisted cursor after repository restart', async () => {
    const queueIds = Array.from({ length: 13 }, (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`);
    await prisma.setting.upsert({ where: { key: tombstoneCursorKey }, create: { key: tombstoneCursorKey, value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } }, update: { value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } } });
    for (const queueId of queueIds) await createConvertedTombstone(queueId);
    const sortedIds = queueIds;
    expect((await repository.listManagedQueues()).some(({ id }) => queueIds.includes(id))).toBe(false);

    const first = await repository.claimConvertedTombstoneReconciliationPage({ limit: 5 });
    expect(first).toMatchObject({ status: 'acquired', wrapped: false });
    expect(first.queues.map(({ id }) => id)).toEqual(sortedIds.slice(0, 5));
    expect(await repository.claimConvertedTombstoneReconciliationPage({ limit: 5 })).toMatchObject({ status: 'busy', queues: [] });
    expect(await repository.completeConvertedTombstoneReconciliationPage({ leaseId: first.leaseId, lastQueueId: first.queues.at(-1).id })).toBe(true);

    const restartedRepository = createQueueRepository(prisma);
    const second = await restartedRepository.claimConvertedTombstoneReconciliationPage({ limit: 5 });
    expect(second.queues.map(({ id }) => id)).toEqual(sortedIds.slice(5, 10));
    expect(await restartedRepository.completeConvertedTombstoneReconciliationPage({ leaseId: second.leaseId, lastQueueId: second.queues.at(-1).id })).toBe(true);
    const third = await repository.claimConvertedTombstoneReconciliationPage({ limit: 5 });
    expect(third.queues.map(({ id }) => id)).toEqual(sortedIds.slice(10));
    expect(await repository.completeConvertedTombstoneReconciliationPage({ leaseId: third.leaseId, lastQueueId: third.queues.at(-1).id })).toBe(true);
    const wrapped = await repository.claimConvertedTombstoneReconciliationPage({ limit: 5 });
    expect(wrapped).toMatchObject({ status: 'acquired', wrapped: true });
    expect(wrapped.queues.map(({ id }) => id)).toEqual(sortedIds.slice(0, 5));
    expect(await repository.completeConvertedTombstoneReconciliationPage({ leaseId: wrapped.leaseId, lastQueueId: wrapped.queues.at(-1).id })).toBe(true);
  });

  it('replays a tombstone page after lease expiry and prevents the stale lease owner from moving the cursor', async () => {
    const queueIds = Array.from({ length: 3 }, (_, index) => `00000000-0000-4000-8000-${String(index + 14).padStart(12, '0')}`);
    await prisma.setting.upsert({ where: { key: tombstoneCursorKey }, create: { key: tombstoneCursorKey, value: { schemaVersion: 1, revision: 0, lastId: '00000000-0000-4000-8000-000000000013', leaseId: null, leaseUntil: null } }, update: { value: { schemaVersion: 1, revision: 0, lastId: '00000000-0000-4000-8000-000000000013', leaseId: null, leaseUntil: null } } });
    for (const queueId of queueIds) await createConvertedTombstone(queueId);
    let now = new Date('2026-10-11T00:00:00.000Z');
    const leasedRepository = createQueueRepository(prisma, { clock: () => now });
    const first = await leasedRepository.claimConvertedTombstoneReconciliationPage({ limit: 2, leaseMs: 1_000 });
    expect(first.queues).toHaveLength(2);
    now = new Date(now.getTime() + 1_001);
    const replacement = await leasedRepository.claimConvertedTombstoneReconciliationPage({ limit: 2, leaseMs: 1_000 });
    expect(replacement.queues.map(({ id }) => id)).toEqual(first.queues.map(({ id }) => id));
    expect(replacement.leaseId).not.toBe(first.leaseId);
    expect(await leasedRepository.completeConvertedTombstoneReconciliationPage({ leaseId: first.leaseId, lastQueueId: first.queues.at(-1).id })).toBe(false);
    expect(await leasedRepository.completeConvertedTombstoneReconciliationPage({ leaseId: replacement.leaseId, lastQueueId: replacement.queues.at(-1).id })).toBe(true);
    const next = await leasedRepository.claimConvertedTombstoneReconciliationPage({ limit: 2 });
    expect(next.queues.map(({ id }) => id)).toContain(queueIds[2]);
  });

  it('resets a malformed tombstone cursor to the start instead of skipping queues', async () => {
    await createConvertedTombstone('00000000-0000-4000-8000-000000000000');
    await prisma.setting.upsert({
      where: { key: 'twitch_converted_tombstone_reconciliation_cursor' },
      create: { key: 'twitch_converted_tombstone_reconciliation_cursor', value: { schemaVersion: 7, revision: 'bad', lastId: 'not-a-uuid' } },
      update: { value: { schemaVersion: 7, revision: 'bad', lastId: 'not-a-uuid' } },
    });
    const page = await repository.claimConvertedTombstoneReconciliationPage({ limit: 2 });
    const firstRows = await prisma.queue.findMany({ where: { queueMode: 'manual_only', lifecycleStatus: 'deleted', rewardId: { not: null } }, orderBy: { id: 'asc' }, take: 2 });
    expect(page.queues.map(({ id }) => id)).toEqual(firstRows.map(({ id }) => id));
    expect(page.wrapped).toBe(false);
    expect(await repository.completeConvertedTombstoneReconciliationPage({ leaseId: page.leaseId, lastQueueId: page.queues.at(-1).id })).toBe(true);
  });

  it('releases an aborted reconciliation lease without advancing its PostgreSQL cursor', async () => {
    const queueId = '00000000-0000-4000-8000-000000000099';
    await createConvertedTombstone(queueId);
    const active = await repository.createQueue({ slug: `recon-fail-${randomUUID().slice(0, 7)}`, title: 'Reconciliation fail', cost: 1 });
    await prisma.queue.update({ where: { id: active.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'unknown' } });
    await prisma.setting.upsert({
      where: { key: tombstoneCursorKey },
      create: { key: tombstoneCursorKey, value: { schemaVersion: 1, revision: 0, lastId: '00000000-0000-4000-8000-000000000098', leaseId: null, leaseUntil: null } },
      update: { value: { schemaVersion: 1, revision: 0, lastId: '00000000-0000-4000-8000-000000000098', leaseId: null, leaseUntil: null } },
    });
    const failingRepository = {
      ...repository,
      listManagedQueues: async () => (await repository.listManagedQueues()).filter(({ id }) => id === active.id),
      markQueueRemoteUnknown: async () => { throw new Error('audit database unavailable'); },
    };
    const failingReconciler = createTwitchReconciler({
      repository: failingRepository,
      broadcasterId: 'broadcaster-1',
      twitch: { getReward: async () => { throw new Error('temporary Twitch failure'); } },
      processor: { onRedemptionAdd: async () => ({}), onRedemptionUpdate: async () => ({}) },
    });

    await expect(failingReconciler.run()).rejects.toThrow('audit database unavailable');
    expect(await prisma.setting.findUnique({ where: { key: tombstoneCursorKey } })).toMatchObject({
      value: { lastId: '00000000-0000-4000-8000-000000000098', leaseId: null, leaseUntil: null },
    });

    const replayed = await repository.claimConvertedTombstoneReconciliationPage({ limit: 1 });
    expect(replayed).toMatchObject({ status: 'acquired', queues: [{ id: queueId }] });
    expect(await repository.completeConvertedTombstoneReconciliationPage({ leaseId: replayed.leaseId, lastQueueId: queueId })).toBe(true);
  });

  it('creates a valid PostgreSQL partial index for only converted deleted reward queues', async () => {
    const rows = await prisma.$queryRaw`
      SELECT index_state.indisvalid, pg_get_indexdef(index_state.indexrelid) AS index_definition,
        pg_get_expr(index_state.indpred, index_state.indrelid) AS predicate
      FROM pg_index AS index_state
      JOIN pg_class AS index_class ON index_class.oid = index_state.indexrelid
      WHERE index_class.relname = 'queues_converted_tombstone_reconcile_idx'
    `;

    expect(rows).toHaveLength(1);
    expect(rows[0].indisvalid).toBe(true);
    expect(rows[0].index_definition).toMatch(/USING btree \(id\)/);
    expect(rows[0].predicate).toContain('reward_id IS NOT NULL');
    expect(rows[0].predicate).toContain("queue_mode = 'manual_only'");
    expect(rows[0].predicate).toContain("lifecycle_status = 'deleted'");
    await prisma.$executeRawUnsafe('DROP INDEX "queues_converted_tombstone_reconcile_idx"');
    expect(await prisma.$queryRaw`SELECT 1 FROM pg_class WHERE relname = 'queues_converted_tombstone_reconcile_idx'`).toHaveLength(0);
    await prisma.$executeRawUnsafe(`CREATE INDEX "queues_converted_tombstone_reconcile_idx" ON "queues" ("id") WHERE "reward_id" IS NOT NULL AND "queue_mode" = 'manual_only' AND "lifecycle_status" = 'deleted'`);
  });

  it('records the natural planner choice for all-mode tombstone paging on representative disposable data', async () => {
    const cursor = '80000000-0000-0000-0000-000000000000';
    const scanSql = `SELECT id FROM queues WHERE reward_id IS NOT NULL AND lifecycle_status = 'deleted' AND id > '${cursor}'::uuid ORDER BY id ASC LIMIT 10`;
    try {
      await prisma.$executeRaw`DELETE FROM queues WHERE slug LIKE 'ops11-explain-%'`;
      await prisma.$executeRaw`
        INSERT INTO queues (id, slug, title, cost, lifecycle_status, remote_sync_status, reward_id, queue_mode, reward_origin, mode_transition_status, deleted_at, is_archived, is_open)
        SELECT md5('ops11-explain-' || series)::uuid, 'ops11-explain-' || series, 'Planner evidence', 1,
          CASE WHEN series <= 5000 THEN 'deleted' ELSE 'active' END,
          CASE WHEN series <= 5000 THEN 'unknown' ELSE 'synced' END,
          CASE WHEN series <= 40000 THEN 'ops11-explain-reward-' || series ELSE NULL END,
          CASE WHEN series <= 5000 AND series % 5 = 0 THEN 'manual_only' ELSE 'channel_points' END,
          CASE WHEN series <= 5000 AND series % 5 = 0 THEN 'bot_created' ELSE 'legacy_unknown' END,
          'none', CASE WHEN series <= 5000 THEN CURRENT_TIMESTAMP ELSE NULL END,
          series <= 5000, false
        FROM generate_series(1, 45000) AS series
      `;
      await prisma.$executeRaw`ANALYZE queues`;
      const explain = await prisma.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${scanSql}`);
      const plan = explain[0]['QUERY PLAN'][0].Plan;
      const flatten = (plan) => [plan, ...(plan.Plans ?? []).flatMap((child) => flatten(child))];
      const planNodes = flatten(plan).map(({ 'Node Type': nodeType, 'Index Name': indexName }) => `${nodeType}${indexName ? ` (${indexName})` : ''}`);
      expect(planNodes.join(' ')).toContain('queues_pkey');
      expect(plan['Actual Rows']).toBe(10);
      if (process.env.OPS11_EXPLAIN === '1') process.stdout.write(`${JSON.stringify({ rows: 45000, tombstones: 5000, query: scanSql, plan }, null, 2)}\n`);
    } finally {
      await prisma.$executeRaw`DELETE FROM queues WHERE slug LIKE 'ops11-explain-%'`;
    }
  });

  it('deletes a never-rewarded local queue while preserving entry history and requesting no points operation', async () => {
    const queue = await repository.createManualQueue({ slug: `local-delete-${randomUUID().slice(0, 8)}`, title: 'Local deletion' });
    const added = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `viewer-${randomUUID()}`, userLogin: 'viewer', displayName: 'Viewer' });
    const result = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(result).toMatchObject({ status: 'deleted', activeRemoved: 1, refundsRequested: 0, queue: { lifecycleStatus: 'deleted', deletedAt: expect.any(Date) } });
    expect(await repository.getEntry(added.entry.id)).toMatchObject({ status: 'removed', terminalReason: 'queue_deleted' });
    expect(await repository.getQueueById(queue.id)).toMatchObject({ lifecycleStatus: 'deleted' });
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id } })).toHaveLength(0);
    expect(await prisma.outbox.count({ where: { entityId: queue.id } })).toBe(0);
  });

  it('deletes a converted queue locally only after its pending redemption cancellation is confirmed', async () => {
    const queue = await repository.createQueue({ slug: `conv-del-${randomUUID().slice(0, 8)}`, title: 'Converted deletion', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const pause = await repository.claimNextRewardOperation();
    expect(pause).toMatchObject({ operationType: 'reward.set_open', payload: { convertToManualAfterConfirm: true, isOpen: false } });
    expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);
    const redemptionId = `redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'pending', rejectionReason: 'queue_mode_transition' } });
    const cancellation = await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, payload: {}, redemptionId, status: 'pending' } });
    await prisma.queueKey.create({ data: { key: `conv-del-${randomUUID().slice(0, 8)}`, queueId: queue.id, keyType: 'alias' } });
    const imported = await repository.importRedemption({ id: `redemption-${randomUUID()}`, rewardId, broadcasterId: 'broadcaster-1', userId: `viewer-${randomUUID()}`, redeemedAt: new Date(), status: 'UNFULFILLED', userInput: '' });
    expect(imported).toMatchObject({ status: 'cancellation_pending', reason: 'channel_points_disabled' });

    const requested = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(requested).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting', remoteSyncStatus: 'local_only', rewardId, rewardOrigin: 'bot_created' }, refundsRequested: 0 });
    expect(await prisma.outbox.findFirst({ where: { entityId: queue.id, operationType: 'reward.delete' } })).toBeNull();
    expect(await prisma.outbox.count({ where: { entityId: queue.id, operationType: 'reward.set_open', payload: { path: ['deleteAfterConfirm'], equals: true } } })).toBe(0);
    expect(await prisma.outbox.findUnique({ where: { id: cancellation.id } })).toMatchObject({ operationType: 'redemption.cancel', status: 'pending' });

    const waitingRetry = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(waitingRetry).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting', rewardId } });
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id } })).toHaveLength(2);

    await prisma.outbox.update({ where: { id: cancellation.id }, data: { status: 'confirmed' } });
    await prisma.redemption.update({ where: { redemptionId }, data: { remoteStatus: 'CANCELED', syncStatus: 'confirmed' } });
    const lateCancellation = await prisma.outbox.findFirst({ where: { redemptionId: imported.redemptionId, operationType: 'redemption.cancel' } });
    await prisma.outbox.update({ where: { id: lateCancellation.id }, data: { status: 'confirmed' } });
    await prisma.redemption.update({ where: { redemptionId: imported.redemptionId }, data: { remoteStatus: 'CANCELED', syncStatus: 'confirmed' } });
    await prisma.queue.update({ where: { id: queue.id }, data: { remoteSyncStatus: 'diverged' } });
    const blockedByDivergence = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(blockedByDivergence).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting', remoteSyncStatus: 'diverged', rewardId, rewardOrigin: 'bot_created' } });
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id } })).toHaveLength(2);

    const reconciler = createTwitchReconciler({
      repository: { ...repository, listManagedQueues: async () => [await repository.getQueueById(queue.id)] },
      broadcasterId: 'broadcaster-1',
      twitch: {
        getReward: async () => ({ id: rewardId, autoFulfill: false, shouldRedemptionsSkipRequestQueue: false, isEnabled: true, isPaused: true, userInputRequired: false }),
        listUnfulfilledRedemptions: async () => [],
      },
      processor: { onRedemptionAdd: async () => ({ status: 'already_recorded' }), onRedemptionUpdate: async () => ({ status: 'external_state_recorded' }) },
    });
    await reconciler.run();
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ remoteSyncStatus: 'local_only' });

    const finalized = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(finalized).toMatchObject({ status: 'deleted', queue: { lifecycleStatus: 'deleted', remoteSyncStatus: 'local_only', rewardId, rewardOrigin: 'bot_created' } });
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id } })).toHaveLength(0);
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ remoteStatus: 'CANCELED', queueId: queue.id });
    expect(await prisma.outbox.count({ where: { entityId: queue.id, operationType: { in: ['reward.delete', 'reward.set_open'] }, payload: { path: ['deleteAfterConfirm'], equals: true } } })).toBe(0);
  });

  it.each(['pending', 'retry', 'processing', 'unknown', 'failed', 'conflict', 'resolved_manual'])(
    'keeps converted queue deletion pending when a redemption financial operation is %s', async (outboxStatus) => {
      const queue = await repository.createQueue({ slug: `cvd-${randomUUID().slice(0, 7)}`, title: `Converted ${outboxStatus}`, cost: 100 });
      const rewardId = `reward-${randomUUID()}`;
      await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced' } });
      await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
      const pause = await repository.claimNextRewardOperation();
      expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);
      const redemptionId = `redemption-${randomUUID()}`;
      await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'CANCELED', expectedStatus: 'CANCELED', syncStatus: 'confirmed' } });
      await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, payload: {}, redemptionId, status: outboxStatus } });

      const result = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });

      expect(result).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting', remoteSyncStatus: 'local_only' } });
      expect(await prisma.queueKey.count({ where: { queueId: queue.id } })).toBeGreaterThan(0);
    },
  );

  it('keeps converted queue deletion pending when an expected financial operation is missing', async () => {
    const queue = await repository.createQueue({ slug: `cvn-${randomUUID().slice(0, 7)}`, title: 'Missing financial intent', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced' } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const pause = await repository.claimNextRewardOperation();
    expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);
    await prisma.redemption.create({ data: { redemptionId: `redemption-${randomUUID()}`, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'CANCELED', expectedStatus: 'CANCELED', syncStatus: 'confirmed' } });

    const result = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });

    expect(result).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting', remoteSyncStatus: 'local_only' } });
    expect(await prisma.queueKey.count({ where: { queueId: queue.id } })).toBeGreaterThan(0);
  });

  it('finalizes converted queue deletion after cancellation confirmation survives a service restart', async () => {
    const queue = await repository.createQueue({ slug: `cv-restart-${randomUUID().slice(0, 7)}`, title: 'Deletion recovery after restart', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced' } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const pause = await repository.claimNextRewardOperation();
    expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);

    const redemptionId = `redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, queueId: queue.id,
      redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'pending',
      rejectionReason: 'queue_mode_transition',
    } });
    const cancellation = await prisma.outbox.create({ data: {
      operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId,
      idempotencyKey: `financial:${redemptionId}`, payload: {}, redemptionId, status: 'pending',
    } });

    const pendingDelete = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(pendingDelete).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting' } });
    expect(await prisma.queueKey.count({ where: { queueId: queue.id } })).toBeGreaterThan(0);

    await prisma.outbox.update({ where: { id: cancellation.id }, data: { status: 'confirmed' } });
    await prisma.redemption.update({ where: { redemptionId }, data: { remoteStatus: 'CANCELED', syncStatus: 'confirmed' } });
    const restartedRepository = createQueueRepository(prisma);
    const restartedService = createQueueDomainService({ repository: restartedRepository });
    const finalized = await restartedService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });

    expect(finalized).toMatchObject({ status: 'deleted', queue: { lifecycleStatus: 'deleted', rewardId, rewardOrigin: 'bot_created' } });
    expect(await prisma.queueKey.count({ where: { queueId: queue.id } })).toBe(0);
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ queueId: queue.id, remoteStatus: 'CANCELED', syncStatus: 'confirmed' });
    expect(await prisma.outbox.findUnique({ where: { id: cancellation.id } })).toMatchObject({ status: 'confirmed' });
  });

  it('keeps deleted converted reward mappings available for racing and missed redemption recovery', async () => {
    const queue = await repository.createQueue({ slug: `conv-del-race-${randomUUID().slice(0, 8)}`, title: 'Converted deletion race', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const pause = await repository.claimNextRewardOperation();
    expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);

    const redemptionId = `redemption-${randomUUID()}`;
    const event = { id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, redeemedAt: new Date(), status: 'UNFULFILLED', userInput: '' };
    const [deleted, imported] = await Promise.all([
      queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' }),
      repository.importRedemption(event),
    ]);

    expect(imported).toMatchObject({ status: 'cancellation_pending', reason: 'channel_points_disabled', redemptionId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ queueId: queue.id, remoteStatus: 'UNFULFILLED', rejectionReason: 'channel_points_disabled' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } })).toMatchObject({ operationType: 'redemption.cancel', status: 'pending', redemptionId });
    expect(['deleting', 'deleted']).toContain(deleted.queue.lifecycleStatus);

    const terminal = await repository.recordExternalRedemptionState({ ...event, status: 'CANCELED' });
    expect(terminal).toMatchObject({ status: 'external_state_recorded', redemptionId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ queueId: queue.id, remoteStatus: 'CANCELED', syncStatus: 'confirmed' });
    await prisma.outbox.update({ where: { idempotencyKey: `financial:${redemptionId}` }, data: { status: 'confirmed' } });
    expect((await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' })).queue.lifecycleStatus).toBe('deleted');

    const missedId = `redemption-${randomUUID()}`;
    const missed = await repository.importRedemption({ ...event, id: missedId });
    expect(missed).toMatchObject({ status: 'cancellation_pending', reason: 'channel_points_disabled', redemptionId: missedId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId: missedId } })).toMatchObject({ queueId: queue.id, remoteStatus: 'UNFULFILLED' });
    expect((await repository.listManagedQueues()).some(({ id }) => id === queue.id)).toBe(false);
    await expectConvertedTombstoneInReconciliationPage(queue.id);
  });

  it('reconciles a late unfulfilled redemption for an already deleted converted queue', async () => {
    const queue = await repository.createQueue({ slug: `cvr-${randomUUID().slice(0, 7)}`, title: 'Converted late redemption', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const pause = await repository.claimNextRewardOperation();
    expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);
    const deleted = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' });
    expect(deleted).toMatchObject({ status: 'deleted', queue: { lifecycleStatus: 'deleted', modeTransitionStatus: 'confirmed', remoteSyncStatus: 'local_only' } });

    const redemption = { id: `redemption-${randomUUID()}`, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, redeemedAt: new Date(), status: 'UNFULFILLED', userInput: '' };
    const processor = createTwitchRedemptionProcessor({ repository, domainService: queueService, broadcasterId: 'broadcaster-1' });
    const reconciler = createTwitchReconciler({
      repository: { ...repository, listManagedQueues: async () => [await repository.getQueueById(queue.id)] },
      broadcasterId: 'broadcaster-1',
      twitch: {
        getReward: async () => ({ id: rewardId, autoFulfill: false, shouldRedemptionsSkipRequestQueue: false, isEnabled: true, isPaused: true, userInputRequired: false }),
        listUnfulfilledRedemptions: async () => [redemption],
      },
      processor,
    });

    await expect(reconciler.run()).resolves.toMatchObject({ queues: expect.any(Number) });
    expect(await prisma.redemption.findUnique({ where: { redemptionId: redemption.id } })).toMatchObject({ queueId: queue.id, remoteStatus: 'UNFULFILLED', syncStatus: 'pending' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemption.id}` } })).toMatchObject({ operationType: 'redemption.cancel', status: 'pending' });
    expect((await repository.listManagedQueues()).some(({ id }) => id === queue.id)).toBe(false);
    await expectConvertedTombstoneInReconciliationPage(queue.id);
  });

  it('FT-69: reconciling a deleted queue whose reward answers 404 stays complete and keeps the tombstone untouched', async () => {
    const queue = await repository.createQueue({ slug: `ft69-${randomUUID().slice(0, 8)}`, title: 'Deleted reward 404', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const pause = await repository.claimNextRewardOperation();
    expect(await repository.confirmRewardOpen(pause.id, { isOpen: false }, pause.leaseToken)).toBe(true);
    expect((await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-1' })).queue.lifecycleStatus).toBe('deleted');
    const before = await prisma.queue.findUnique({ where: { id: queue.id } });

    await prisma.setting.upsert({
      where: { key: tombstoneCursorKey },
      create: { key: tombstoneCursorKey, value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } },
      update: { value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } },
    });
    const lookedUp = [];
    const processor = createTwitchRedemptionProcessor({ repository, domainService: queueService, broadcasterId: 'broadcaster-1' });
    const reconciler = createTwitchReconciler({
      // The shared database holds tombstones of earlier tests: claim a page wide enough to include this one.
      repository: { ...repository, listManagedQueues: async () => [], claimConvertedTombstoneReconciliationPage: () => repository.claimConvertedTombstoneReconciliationPage({ limit: 100 }) },
      broadcasterId: 'broadcaster-1',
      twitch: {
        getReward: async (id) => { lookedUp.push(id); throw twurpleHttpError(404); },
        listUnfulfilledRedemptions: async () => [],
        getRedemptionStatus: async () => 'UNFULFILLED',
      },
      processor,
    });

    const result = await reconciler.run();
    expect(lookedUp).toContain(rewardId);
    expect(result.status).toBe('complete');
    expect(result.issues.filter(({ code }) => code === 'reward_verification_failed')).toEqual([]);
    const after = await prisma.queue.findUnique({ where: { id: queue.id } });
    expect(after).toMatchObject({ lifecycleStatus: 'deleted', remoteSyncStatus: before.remoteSyncStatus, version: before.version });
  });

  it('cancels a Twitch redemption received while a reward-backed queue is switching to manual mode', async () => {
    const queue = await repository.createQueue({ slug: `switch-redempt-${randomUUID().slice(0, 8)}`, title: 'Switch redemption', cost: 100 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `reward-${randomUUID()}`, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const imported = await repository.importRedemption({ id: `redemption-${randomUUID()}`, rewardId: (await repository.getQueueById(queue.id)).rewardId, broadcasterId: 'broadcaster-1', userId: `viewer-${randomUUID()}`, redeemedAt: new Date(), status: 'UNFULFILLED', userInput: '' });
    expect(imported).toMatchObject({ status: 'cancellation_pending', reason: 'queue_mode_transition' });
    expect(await prisma.outbox.findFirst({ where: { redemptionId: imported.redemptionId } })).toMatchObject({ operationType: 'redemption.cancel', status: 'pending' });
    expect(await repository.getActiveEntryForUser(queue.id, 'unused')).toBeNull();
  });

  it('keeps free operator adds available during conversion while preserving racing redemption cancellation', async () => {
    const queue = await repository.createQueue({ slug: `switch-add-${randomUUID().slice(0, 8)}`, title: 'Switch manual add', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const redemption = await repository.importRedemption({
      id: `redemption-${randomUUID()}`, rewardId, broadcasterId: 'broadcaster-1', userId: `reward-viewer-${randomUUID()}`,
      redeemedAt: new Date(), status: 'UNFULFILLED', userInput: '',
    });

    const added = await repository.addManualEntry({
      queueId: queue.id, twitchUserId: `manual-viewer-${randomUUID()}`, userLogin: 'manual_viewer',
      displayName: 'Manual Viewer', actorId: 'operator-2', origin: 'panel',
    });

    expect(added).toMatchObject({ status: 'created', entry: { source: 'manual', redemptionId: null, status: 'waiting', position: 1 } });
    expect(await prisma.outbox.findMany({ where: { entityId: added.entry.id } })).toEqual([]);
    expect(await prisma.outbox.findMany({ where: { redemptionId: redemption.redemptionId } })).toMatchObject([
      { operationType: 'redemption.cancel', status: 'pending' },
    ]);
    expect(await repository.getQueueById(queue.id)).toMatchObject({ queueMode: 'channel_points', modeTransitionStatus: 'pending_pause' });
  });

  it('switches to manual mode only after the durable Twitch pause task is confirmed', async () => {
    const queue = await repository.createQueue({ slug: `switch-confirm-${randomUUID().slice(0, 8)}`, title: 'Switch confirmation', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    const requested = await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    expect(requested).toMatchObject({ status: 'pending', queue: { queueMode: 'channel_points', modeTransitionStatus: 'pending_pause', isOpen: false, rewardId } });
    const beforeConfirmation = await repository.getQueueById(queue.id);
    expect(beforeConfirmation).toMatchObject({ queueMode: 'channel_points', rewardId });
    const task = await repository.claimNextRewardOperation();
    expect(task).toMatchObject({ operationType: 'reward.set_open', payload: { convertToManualAfterConfirm: true, isOpen: false } });
    expect(await repository.confirmRewardOpen(task.id, { isOpen: false }, task.leaseToken)).toBe(true);
    expect(await repository.getQueueById(queue.id)).toMatchObject({ queueMode: 'manual_only', modeTransitionStatus: 'confirmed', remoteSyncStatus: 'local_only', rewardOrigin: 'bot_created', rewardId, cost: 100 });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'confirmed' });
    expect(await prisma.auditLog.findFirst({ where: { queueId: queue.id, event: 'queue.manual_mode_confirmed' } })).toMatchObject({ reason: 'twitch_reward_pause_confirmed' });
  });

  it('allows an operator to safely retry an unknown Twitch pause before switching modes', async () => {
    const queue = await repository.createQueue({ slug: `switch-retry-${randomUUID().slice(0, 8)}`, title: 'Switch retry', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced' } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const first = await repository.claimNextRewardOperation();
    await repository.unknownRewardOperation(first.id, 'reward_open_result_unknown', first.leaseToken);
    const retry = await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-2' });
    expect(retry).toMatchObject({ status: 'pending', queue: { queueMode: 'channel_points', modeTransitionStatus: 'pending_pause', rewardId } });
    expect(await prisma.outbox.count({ where: { entityId: queue.id, operationType: 'reward.set_open' } })).toBe(2);
  });

  it('reconciles a remotely confirmed pause into manual mode after an unknown worker result', async () => {
    const queue = await repository.createQueue({ slug: `switch-recon-${randomUUID().slice(0, 8)}`, title: 'Switch reconcile', cost: 100 });
    const rewardId = `reward-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced' } });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator-1' });
    const task = await repository.claimNextRewardOperation();
    await repository.unknownRewardOperation(task.id, 'reward_open_result_unknown', task.leaseToken);
    const result = await repository.confirmManualModeFromReconciliation(queue.id);
    expect(result).toMatchObject({ status: 'confirmed', queue: { queueMode: 'manual_only', modeTransitionStatus: 'confirmed', rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'local_only' } });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'confirmed' });
  });

  it('rejects a converted manual queue that loses its historical Twitch reward identity', async () => {
    await expect(prisma.queue.create({ data: {
      slug: `invalid-conversion-${randomUUID().slice(0, 8)}`,
      title: 'Invalid converted queue',
      cost: 100,
      queueMode: 'manual_only',
      rewardOrigin: 'bot_created',
      modeTransitionStatus: 'confirmed',
      remoteSyncStatus: 'local_only',
    } })).rejects.toThrow(/queues_mode_reward_origin_consistency_check/);
    await expect(prisma.queue.create({ data: {
      slug: `invalid-transition-${randomUUID().slice(0, 8)}`,
      title: 'Invalid transition state',
      cost: 100,
      queueMode: 'channel_points',
      rewardOrigin: 'bot_created',
      modeTransitionStatus: 'confirmed',
      remoteSyncStatus: 'synced',
    } })).rejects.toThrow(/queues_mode_transition_consistency_check/);
  });

  it('defaults the installation locale to Brazilian Portuguese and persists a revisioned locale change with audit', async () => {
    await prisma.setting.deleteMany({ where: { key: 'product_locale' } });
    await expect(repository.getProductLocale()).resolves.toEqual({ locale: 'pt-BR', revision: 1 });

    const actorId = `locale-operator-${randomUUID()}`;
    await expect(repository.setProductLocale({ locale: 'en', expectedRevision: 1, actorId }))
      .resolves.toEqual({ locale: 'en', revision: 2 });
    await expect(repository.getProductLocale()).resolves.toEqual({ locale: 'en', revision: 2 });
    await expect(prisma.auditLog.findFirst({ where: { event: 'product.locale_changed', actorId } }))
      .resolves.toMatchObject({ previousState: 'pt-BR', nextState: 'en', reason: 'operator_locale_change', safeDetail: { revision: 2 } });
  });

  it('rejects invalid locale identifiers and stale revisions without writing audit events', async () => {
    await prisma.setting.deleteMany({ where: { key: 'product_locale' } });
    const actorId = `invalid-locale-operator-${randomUUID()}`;
    await expect(repository.setProductLocale({ locale: 'not_a_locale', expectedRevision: 1 }))
      .rejects.toMatchObject({ code: 'INVALID_PRODUCT_LOCALE' });
    await expect(repository.setProductLocale({ locale: 'de', expectedRevision: 0, actorId }))
      .rejects.toMatchObject({ code: 'PRODUCT_LOCALE_VERSION_CONFLICT' });
    await expect(repository.getProductLocale()).resolves.toEqual({ locale: 'pt-BR', revision: 1 });
    await expect(prisma.auditLog.count({ where: { event: 'product.locale_changed', actorId } })).resolves.toBe(0);
  });

  it('serializes concurrent locale changes using the expected revision', async () => {
    await prisma.setting.deleteMany({ where: { key: 'product_locale' } });
    const actorId = `concurrent-locale-operator-${randomUUID()}`;
    const changes = await Promise.allSettled([
      repository.setProductLocale({ locale: 'en', expectedRevision: 1, actorId }),
      repository.setProductLocale({ locale: 'es', expectedRevision: 1, actorId }),
    ]);
    expect(changes.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(changes.filter((result) => result.status === 'rejected')).toHaveLength(1);
    await expect(repository.getProductLocale()).resolves.toMatchObject({ revision: 2, locale: expect.stringMatching(/^(en|es)$/) });
    await expect(prisma.auditLog.count({ where: { event: 'product.locale_changed', actorId } })).resolves.toBe(1);
  });

  it('persists idempotency reservations, completed responses, and payload conflicts', async () => {
    const operationKey = `panel:${randomUUID()}`;
    const fingerprint = 'a'.repeat(64);
    await expect(repository.beginPanelOperation({ operationKey, fingerprint })).resolves.toEqual({ status: 'started' });
    await expect(repository.beginPanelOperation({ operationKey, fingerprint })).resolves.toMatchObject({ status: 'in_progress' });
    await repository.completePanelOperation({ operationKey, fingerprint, statusCode: 201, responseBody: { id: 'queue-id' } });
    await expect(repository.beginPanelOperation({ operationKey, fingerprint })).resolves.toEqual({ status: 'replay', statusCode: 201, responseBody: { id: 'queue-id' } });
    await expect(repository.beginPanelOperation({ operationKey, fingerprint: 'b'.repeat(64) })).resolves.toEqual({ status: 'conflict' });
  });

  it('serializes concurrent first use of the same idempotency key in PostgreSQL', async () => {
    const operationKey = `panel:${randomUUID()}`;
    const fingerprint = 'c'.repeat(64);
    const attempts = await Promise.all([
      repository.beginPanelOperation({ operationKey, fingerprint }),
      repository.beginPanelOperation({ operationKey, fingerprint }),
    ]);
    expect(attempts.map(({ status }) => status).sort()).toEqual(['in_progress', 'started']);
  });

  beforeAll(async () => {
    testDatabase = await createTestDatabase({ label: 'repo', migrated: false });
    const connectionString = testDatabase.connectionString;
    const migration = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      cwd: root, encoding: 'utf8', timeout: 60_000,
      env: { ...process.env, DATABASE_URL: connectionString },
    });
    expect(migration.status, migration.stderr || migration.stdout).toBe(0);
    const repeatedMigration = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      cwd: root, encoding: 'utf8', timeout: 60_000,
      env: { ...process.env, DATABASE_URL: connectionString },
    });
    expect(repeatedMigration.status, repeatedMigration.stderr || repeatedMigration.stdout).toBe(0);
    expect(repeatedMigration.stdout).toContain('No pending migrations to apply.');
    const adapter = new PrismaPg({ connectionString });
    prisma = new PrismaClient({ adapter });
    repository = createQueueRepository(prisma);
    queueService = createQueueDomainService({ repository });
    credentialRepository = createTwitchCredentialRepository(prisma);
  }, ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS);

  afterAll(async () => {
    await prisma?.$disconnect();
    testDatabase?.drop();
  }, ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS);

  it('appends manual entries and preserves one continuous waiting order', async () => {
    const queue = await repository.createQueue({ slug: `order-${randomUUID().slice(0, 8)}`, title: 'Order', cost: 1 });
    const first = await repository.addManualEntry({ queueId: queue.id, twitchUserId: 'user-1', userLogin: 'one', displayName: 'One' });
    const second = await repository.addManualEntry({ queueId: queue.id, twitchUserId: 'user-2', userLogin: 'two', displayName: 'Two' });
    const third = await repository.addManualEntry({ queueId: queue.id, twitchUserId: 'user-3', userLogin: 'three', displayName: 'Three' });

    expect([first.entry.position, second.entry.position, third.entry.position]).toEqual([1, 2, 3]);
    expect(await repository.listWaiting(queue.id)).toMatchObject([
      { id: first.entry.id, position: 1 }, { id: second.entry.id, position: 2 }, { id: third.entry.id, position: 3 },
    ]);
  });

  it('audits who manually admitted a viewer without linking the entry to point redemption', async () => {
    const queue = await repository.createQueue({ slug: `manual-audit-${randomUUID().slice(0, 8)}`, title: 'Manual audit', cost: 1 });
    const actorId = `operator-${randomUUID()}`;
    const result = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `external-${randomUUID()}`, userLogin: 'external_viewer', displayName: 'External Viewer', actorId, origin: 'panel' });
    const audit = await prisma.auditLog.findFirst({ where: { entryId: result.entry.id, event: 'entry.manual_added' } });

    expect(audit).toMatchObject({ actorId, origin: 'panel', nextState: 'waiting', reason: 'manual_admission', safeDetail: { source: 'manual' } });
    expect(result.entry).toMatchObject({ source: 'manual', redemptionId: null });
  });

  it('keeps verified priority entries ahead of standard entries in FIFO order without creating point operations', async () => {
    const queue = await repository.createQueue({ slug: `priority-${randomUUID().slice(0, 8)}`, title: 'Priority', cost: 1 });
    const standardA = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `std-a-${randomUUID()}`, userLogin: 'standard_a', displayName: 'Standard A' });
    const priorityA = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `pri-a-${randomUUID()}`, userLogin: 'priority_a', displayName: 'Priority A' });
    const standardB = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `std-b-${randomUUID()}`, userLogin: 'standard_b', displayName: 'Standard B' });
    const actorId = `operator-${randomUUID()}`;

    const promoted = await repository.setEntryPriority({ queueId: queue.id, entryId: priorityA.entry.id, priority: true, reason: 'external_payment', actorId });
    const promotedLater = await repository.setEntryPriority({ queueId: queue.id, entryId: standardB.entry.id, priority: true, reason: 'subscription', actorId });

    expect(promoted).toMatchObject({ status: 'updated', priorityClass: 'priority' });
    expect(promotedLater).toMatchObject({ status: 'updated', priorityClass: 'priority' });
    expect(await repository.listWaiting(queue.id)).toMatchObject([
      { id: priorityA.entry.id, position: 1, priorityClass: 'priority' },
      { id: standardB.entry.id, position: 2, priorityClass: 'priority' },
      { id: standardA.entry.id, position: 3, priorityClass: 'standard' },
    ]);
    expect(await prisma.auditLog.findFirst({ where: { entryId: priorityA.entry.id, event: 'entry.priority_changed' } }))
      .toMatchObject({ actorId, reason: 'external_payment', safeDetail: { priorityClass: 'priority', verification: 'operator' } });
    expect(await prisma.outbox.count({ where: { entryId: { in: [standardA.entry.id, priorityA.entry.id, standardB.entry.id] } } })).toBe(0);
  });

  it('admits an operator verified external-benefit viewer directly into the priority FIFO lane', async () => {
    const queue = await repository.createQueue({ slug: `priority-add-${randomUUID().slice(0, 8)}`, title: 'Priority add', cost: 1 });
    const standard = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `std-${randomUUID()}`, userLogin: 'standard', displayName: 'Standard' });
    const actorId = `operator-${randomUUID()}`;
    const priority = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `vip-${randomUUID()}`, userLogin: 'benefit_viewer', displayName: 'Benefit Viewer', priorityReason: 'bits', actorId, origin: 'panel' });

    expect(priority.entry).toMatchObject({ priorityClass: 'priority', priorityReason: 'bits', redemptionId: null, position: 1 });
    expect(await repository.listWaiting(queue.id)).toMatchObject([
      { id: priority.entry.id, priorityClass: 'priority', position: 1 },
      { id: standard.entry.id, priorityClass: 'standard', position: 2 },
    ]);
    expect(await prisma.outbox.count({ where: { entryId: priority.entry.id } })).toBe(0);
    expect(await prisma.auditLog.findFirst({ where: { entryId: priority.entry.id, event: 'entry.priority_changed' } }))
      .toMatchObject({ actorId, origin: 'panel', reason: 'bits', safeDetail: { verification: 'operator', benefitCategory: 'bits' } });
  });

  it('enforces allowed priority classes and benefit categories in the PostgreSQL migration', async () => {
    const queue = await repository.createQueue({ slug: `priority-check-${randomUUID().slice(0, 8)}`, title: 'Priority check', cost: 1 });
    await expect(prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: `invalid-${randomUUID()}`, userLogin: 'invalid', displayName: 'Invalid',
      source: 'manual', status: 'waiting', priorityClass: 'vip', position: 1,
    } })).rejects.toThrow();
    await expect(prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: `invalid-${randomUUID()}`, userLogin: 'invalid', displayName: 'Invalid',
      source: 'manual', status: 'waiting', priorityClass: 'priority', priorityReason: 'untrusted-text', position: 1,
    } })).rejects.toThrow();
    await expect(prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: `inconsistent-${randomUUID()}`, userLogin: 'inconsistent', displayName: 'Inconsistent',
      source: 'manual', status: 'waiting', priorityClass: 'priority', priorityReason: null, position: 1,
    } })).rejects.toThrow();
  });

  it('calls priority FIFO entries before standard entries regardless of global position history', async () => {
    const queue = await repository.createQueue({ slug: `priority-call-${randomUUID().slice(0, 8)}`, title: 'Priority call', cost: 1 });
    const standard = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `std-${randomUUID()}`, userLogin: 'standard', displayName: 'Standard' });
    const priority = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `pri-${randomUUID()}`, userLogin: 'priority', displayName: 'Priority' });
    await repository.setEntryPriority({ queueId: queue.id, entryId: priority.entry.id, priority: true, reason: 'bits', actorId: 'operator' });

    const called = await queueService.callNext({ queueId: queue.id, count: 1 });
    expect(called.map(({ id }) => id)).toEqual([priority.entry.id]);
    expect(await repository.listWaiting(queue.id)).toMatchObject([{ id: standard.entry.id, position: 1, priorityClass: 'standard' }]);
  });

  it('records the operator actorId in the audit of every batch-called entry (RAI-144)', async () => {
    const queue = await repository.createQueue({ slug: `call-actor-${randomUUID().slice(0, 8)}`, title: 'Call actor', cost: 1 });
    for (const login of ['first', 'second']) {
      await repository.addManualEntry({ queueId: queue.id, twitchUserId: `${login}-${randomUUID()}`, userLogin: login, displayName: login });
    }

    const called = await queueService.callNext({ queueId: queue.id, count: 2, actorId: 'mod-batch' });

    const audits = await prisma.auditLog.findMany({ where: { queueId: queue.id, event: 'entry.transitioned', reason: 'operator_call' } });
    expect(audits.map(({ entryId }) => entryId).sort()).toEqual(called.map(({ id }) => id).sort());
    expect(audits.map(({ actorId }) => actorId)).toEqual(['mod-batch', 'mod-batch']);
  });

  it.each([
    ['chat', { origin: 'chat' }, 'chat'],
    ['panel', {}, 'panel'],
  ])('audits a call made from %s with its origin (RAI-157)', async (_label, extra, origin) => {
    const queue = await repository.createQueue({ slug: `call-origin-${randomUUID().slice(0, 8)}`, title: 'Call origin', cost: 1 });
    await repository.addManualEntry({ queueId: queue.id, twitchUserId: `viewer-${randomUUID()}`, userLogin: 'viewer', displayName: 'Viewer' });

    await queueService.callNext({ queueId: queue.id, count: 1, actorId: 'mod-origin', ...extra });

    const audits = await prisma.auditLog.findMany({ where: { queueId: queue.id, event: { in: ['entry.transitioned', 'account.auto_switched'] } } });
    expect(audits.map((audit) => [audit.event, audit.origin]).sort()).toEqual([['account.auto_switched', origin], ['entry.transitioned', origin]]);
  });

  it('persists queue creation and a managed reward creation intent atomically', async () => {
    const slug = `reward-${randomUUID().slice(0, 8)}`;
    const result = await repository.createQueueWithRewardIntent({
      slug,
      title: 'Reward queue',
      cost: 250,
      rewardPrompt: 'Send only your UID.',
      uidMode: 'visible',
      maxRedemptionsPerStream: 20,
      maxRedemptionsPerUserPerStream: 2,
      globalCooldownSeconds: 90,
      actorId: 'operator-session',
    });

    expect(result.queue).toMatchObject({ slug, title: 'Reward queue', rewardId: null, queueMode: 'channel_points', rewardOrigin: 'bot_created', modeTransitionStatus: 'none', remoteSyncStatus: 'pending_create', maxRedemptionsPerStream: 20, maxRedemptionsPerUserPerStream: 2, globalCooldownSeconds: 90 });
    await expect(repository.listQueueProjection()).resolves.toEqual(expect.arrayContaining([
      expect.objectContaining({ id: result.queue.id, maxRedemptionsPerStream: 20, maxRedemptionsPerUserPerStream: 2, globalCooldownSeconds: 90 }),
    ]));
    const task = await prisma.outbox.findUnique({ where: { idempotencyKey: `queue:${result.queue.id}:reward.create` } });
    expect(task).toMatchObject({
      operationType: 'reward.create',
      entityType: 'queue',
      entityId: result.queue.id,
      status: 'pending',
      payload: { title: 'Reward queue', cost: 250, prompt: 'Send only your UID.', uidMode: 'visible', maxRedemptionsPerStream: 20, maxRedemptionsPerUserPerStream: 2, globalCooldownSeconds: 90 },
    });
    expect(await prisma.auditLog.findMany({ where: { queueId: result.queue.id } })).toMatchObject([
      { event: 'queue.reward_creation_requested', actorId: 'operator-session', origin: 'panel' },
    ]);
  });

  it('enforces positive values for persisted Twitch-native reward limits', async () => {
    const queue = await repository.createQueue({ slug: `lim-${randomUUID().slice(0, 8)}`, title: 'Limit check', cost: 1 });
    await expect(prisma.queue.update({ where: { id: queue.id }, data: { globalCooldownSeconds: 0 } })).rejects.toThrow(/queues_global_cooldown_seconds_positive_check/);
    await expect(prisma.queue.update({ where: { id: queue.id }, data: { maxRedemptionsPerStream: -1 } })).rejects.toThrow(/queues_max_redemptions_per_stream_positive_check/);
  });

  it('persists app-owned reward edits and their prior snapshot atomically', async () => {
    const queue = await repository.createQueue({ slug: `edit-${randomUUID().slice(0, 8)}`, title: 'Old reward', cost: 100, rewardPrompt: 'Old prompt', uidMode: 'visible' });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', maxRedemptionsPerStream: 10 } });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `viewer-${randomUUID()}`, userLogin: 'viewer', displayName: 'Viewer', uid: '123456789' });
    await prisma.outbox.create({ data: { operationType: 'chat.call', entityType: 'entry', entityId: viewer.entry.id, idempotencyKey: `chat.call:${viewer.entry.id}`, payload: { renderedText: 'uid 123456789' }, entryId: viewer.entry.id } });
    const result = await repository.updateQueueRewardSettings({
      queueId: queue.id, expectedVersion: 1,
      settings: { title: 'New reward', cost: 200, rewardPrompt: 'New prompt', uidMode: 'hidden', maxRedemptionsPerStream: 20, maxRedemptionsPerUserPerStream: null, globalCooldownSeconds: 60 },
      actorId: 'operator', origin: 'panel',
    });
    expect(result.status).toBe('pending');
    expect(result.queue).toMatchObject({ title: 'New reward', cost: 200, rewardId, remoteSyncStatus: 'pending_update', version: 2, uidMode: 'hidden' });
    expect(await prisma.entry.findUnique({ where: { id: viewer.entry.id } })).toMatchObject({ uid: null });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `chat.call:${viewer.entry.id}` } })).toMatchObject({ status: 'cancelled', payload: {} });
    await expect(repository.updateQueueRewardSettings({ queueId: queue.id, expectedVersion: 2, settings: { title: 'Later' } })).rejects.toMatchObject({ code: 'QUEUE_REWARD_UPDATE_PENDING' });
    const outbox = await prisma.outbox.findUnique({ where: { idempotencyKey: `queue:${queue.id}:reward.update:2` } });
    expect(outbox).toMatchObject({
      operationType: 'reward.update', status: 'pending',
      payload: { queueVersion: 2, requestMayHaveReachedTwitch: false, previous: { title: 'Old reward', cost: 100, prompt: 'Old prompt', uidMode: 'visible', maxRedemptionsPerStream: 10, maxRedemptionsPerUserPerStream: null, globalCooldownSeconds: null } },
    });
    const claimed = await repository.claimNextRewardOperation();
    expect(claimed).toMatchObject({ id: outbox.id, operationType: 'reward.update', queue: { id: queue.id, rewardId } });
    await expect(repository.prepareRewardUpdate(outbox.id, claimed.leaseToken)).resolves.toBe(true);
    await expect(repository.confirmRewardUpdated(outbox.id, claimed.leaseToken)).resolves.toBe(true);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ remoteSyncStatus: 'synced', version: 3 });
    expect(await prisma.outbox.findUnique({ where: { id: outbox.id } })).toMatchObject({ status: 'confirmed', payload: { requestMayHaveReachedTwitch: true } });
    expect(await prisma.auditLog.findMany({ where: { queueId: queue.id, event: 'queue.reward_settings_confirmed' } })).toHaveLength(1);
  });

  it('rolls back queue and reward intent together when queue keys collide', async () => {
    const slug = `collision-${randomUUID().slice(0, 8)}`;
    await repository.createQueue({ slug, title: 'Existing', cost: 1 });
    const rewardIntentCountBefore = await prisma.outbox.count({ where: { operationType: 'reward.create' } });

    await expect(repository.createQueueWithRewardIntent({ slug, title: 'Duplicate', cost: 250 }))
      .rejects.toMatchObject({ code: 'DUPLICATE_QUEUE_KEY' });
    expect(await prisma.queue.count({ where: { slug } })).toBe(1);
    expect(await prisma.outbox.count({ where: { operationType: 'reward.create' } })).toBe(rewardIntentCountBefore);
  });

  it('claims reward creation with a lease, records safe intent, confirms ownership, and recovers expired leases', async () => {
    const queue = await repository.createQueueWithRewardIntent({
      slug: `reward-worker-${randomUUID().slice(0, 8)}`, title: 'Worker queue', cost: 250,
      rewardPrompt: 'Only UID.', uidMode: 'visible',
    });
    const now = new Date(Date.now() + 1000);
    const claimed = await repository.claimNextRewardOperation({ now: new Date(now.getTime() + 86_400_000), leaseMs: 1000 });
    expect(claimed).toMatchObject({ operationType: 'reward.create', status: 'processing', attempts: 1, queue: { id: queue.queue.id } });
    expect(claimed.leaseToken).toBeTruthy();
    expect(await repository.prepareRewardCreate(claimed.id, { baselineRewardIds: ['old-id'], requestMayHaveReachedTwitch: true }, claimed.leaseToken)).toBe(true);

    const task = await prisma.outbox.findUnique({ where: { id: claimed.id } });
    expect(task).toMatchObject({ status: 'processing', payload: { baselineRewardIds: ['old-id'], requestMayHaveReachedTwitch: true } });
    expect(await repository.confirmRewardCreated(claimed.id, { rewardId: 'managed-reward-id' }, claimed.leaseToken)).toBe(true);
    expect(await prisma.queue.findUnique({ where: { id: queue.queue.id } })).toMatchObject({ rewardId: 'managed-reward-id', remoteSyncStatus: 'synced' });
    expect(await prisma.outbox.findUnique({ where: { id: claimed.id } })).toMatchObject({ status: 'confirmed', leaseToken: null });

    const nextQueue = await repository.createQueueWithRewardIntent({
      slug: `reward-lease-${randomUUID().slice(0, 8)}`, title: 'Lease queue', cost: 300,
    });
    const firstClaim = await repository.claimNextRewardOperation({ now: new Date(now.getTime() + 86_401_000), leaseMs: 1000 });
    expect(firstClaim).toMatchObject({ queue: { id: nextQueue.queue.id }, attempts: 1 });
    const recovered = await repository.claimNextRewardOperation({ now: new Date(now.getTime() + 86_402_001), leaseMs: 1000 });
    expect(recovered).toMatchObject({ id: firstClaim.id, queue: { id: nextQueue.queue.id }, attempts: 2 });
    expect(recovered.leaseToken).not.toBe(firstClaim.leaseToken);
  });

  it('confirms reward ownership without persisting unsupported Twitch stock state', async () => {
    const created = await repository.createQueueWithRewardIntent({
      slug: `reward-stock-${randomUUID().slice(0, 8)}`, title: 'Stock capture queue', cost: 250,
    });
    const task = await repository.claimNextRewardOperation({ now: new Date(Date.now() + 86_400_000) });
    expect(task).toMatchObject({ id: expect.any(String), queue: { id: created.queue.id } });

    await expect(repository.confirmRewardCreated(
      task.id, { rewardId: 'stock-captured-reward' }, task.leaseToken,
    )).resolves.toBe(true);

    expect(await prisma.queue.findUnique({ where: { id: created.queue.id } }))
      .toMatchObject({ rewardId: 'stock-captured-reward', remoteSyncStatus: 'synced' });
    expect(await prisma.queue.findUnique({ where: { id: created.queue.id } })).not.toHaveProperty('rewardStockBeforeClose');
  });

  it('keeps an ambiguous reward association visible and prevents queue activation', async () => {
    const result = await repository.createQueueWithRewardIntent({
      slug: `reward-unknown-${randomUUID().slice(0, 8)}`, title: 'Unknown queue', cost: 100,
    });
    const task = await repository.claimNextRewardOperation({ now: new Date(Date.now() + 86_400_000) });
    await repository.unknownRewardOperation(task.id, 'reward_create_association_ambiguous', task.leaseToken);
    expect(await prisma.queue.findUnique({ where: { id: result.queue.id } })).toMatchObject({ rewardId: null, remoteSyncStatus: 'create_unknown' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'unknown', lastError: 'reward_create_association_ambiguous', leaseToken: null });
  });

  it('resolves an ambiguous managed reward only with an operator actor and preserves the audit trail', async () => {
    const result = await repository.createQueueWithRewardIntent({
      slug: `reward-manual-${randomUUID().slice(0, 8)}`, title: 'Manual resolve', cost: 125,
    });
    const task = await repository.claimNextRewardOperation({ now: new Date(Date.now() + 86_400_000) });
    await repository.unknownRewardOperation(task.id, 'reward_create_association_ambiguous', task.leaseToken);

    const resolved = await repository.resolveUnknownRewardCreation({ queueId: result.queue.id, rewardId: 'picked-managed-reward', actorId: 'operator-session' });
    expect(resolved).toMatchObject({ status: 'resolved', queue: { rewardId: 'picked-managed-reward', remoteSyncStatus: 'synced_manual', isOpen: false } });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'resolved_manual', lastError: null });
    expect(await prisma.auditLog.findMany({ where: { queueId: result.queue.id, event: 'queue.reward_creation_resolved_manually' } })).toMatchObject([
      { actorId: 'operator-session', origin: 'panel', safeDetail: { rewardId: 'picked-managed-reward', remoteConfirmed: false } },
    ]);
  });

  it('rejects manual reward association when no ambiguous creation is pending', async () => {
    const queue = await repository.createQueue({ slug: `not-unk-${randomUUID().slice(0, 8)}`, title: 'Not unknown', cost: 50 });
    await expect(repository.resolveUnknownRewardCreation({ queueId: queue.id, rewardId: 'arbitrary-reward', actorId: 'operator-session' }))
      .rejects.toMatchObject({ code: 'REWARD_ASSOCIATION_NOT_PENDING' });
  });

  it('clears the preflight request marker transactionally after Twitch explicitly rate-limits reward creation', async () => {
    const result = await repository.createQueueWithRewardIntent({
      slug: `rate-${randomUUID().slice(0, 8)}`, title: 'Rate limited queue', cost: 50,
    });
    const now = new Date(Date.now() + 86_400_000);
    const task = await repository.claimNextRewardOperation({ now });
    expect(task.queue.id).toBe(result.queue.id);
    await repository.prepareRewardCreate(task.id, { baselineRewardIds: ['known-before'], requestMayHaveReachedTwitch: true }, task.leaseToken);
    await repository.retryRewardOperation(task.id, {
      nextAttemptAt: new Date(now.getTime() + 17_000), errorCode: 'reward_create_rate_limited',
      payloadUpdates: { requestMayHaveReachedTwitch: false },
    }, task.leaseToken);
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({
      status: 'retry', attempts: 1,
      payload: { baselineRewardIds: ['known-before'], requestMayHaveReachedTwitch: false },
      lastError: 'reward_create_rate_limited', leaseToken: null,
    });
  });

  it('calls a bounded next group atomically and returns prior positions', async () => {
    const queue = await repository.createQueue({ slug: `call-${randomUUID().slice(0, 8)}`, title: 'Call', cost: 1 });
    const first = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `c-${randomUUID()}`, userLogin: 'first', displayName: 'First' });
    const second = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `c-${randomUUID()}`, userLogin: 'second', displayName: 'Second' });
    const selected = await queueService.callNext({ queueId: queue.id, count: 2 });
    expect(selected).toMatchObject([{ id: first.entry.id, previousPosition: 1, status: 'called' }, { id: second.entry.id, previousPosition: 2, status: 'called' }]);
    expect(await repository.listWaiting(queue.id)).toEqual([]);
  });

  it('blocks new calls while a reward-backed queue is switching to manual mode', async () => {
    const queue = await repository.createQueue({ slug: `switch-call-${randomUUID().slice(0, 8)}`, title: 'Switch call', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `reward-${randomUUID()}`, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', isOpen: true } });
    const first = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `switch-a-${randomUUID()}`, userLogin: 'first', displayName: 'First' });
    const second = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `switch-b-${randomUUID()}`, userLogin: 'second', displayName: 'Second' });
    await repository.requestManualModeTransition({ queueId: queue.id, actorId: 'operator' });

    await expect(queueService.callNext({ queueId: queue.id, count: 1, actorId: 'operator' }))
      .rejects.toMatchObject({ code: 'QUEUE_MODE_TRANSITION_PENDING' });
    await expect(queueService.callSpecificEntry({ queueId: queue.id, entryId: first.entry.id, actorId: 'operator' }))
      .rejects.toMatchObject({ code: 'QUEUE_MODE_TRANSITION_PENDING' });

    expect(await repository.listWaiting(queue.id)).toMatchObject([
      { id: first.entry.id, position: 1, status: 'waiting' },
      { id: second.entry.id, position: 2, status: 'waiting' },
    ]);
    expect(await prisma.outbox.count({ where: { entityId: { in: [first.entry.id, second.entry.id] }, operationType: 'chat.call' } })).toBe(0);
  });

  it('calls a selected waiting entry through the domain service and preserves remaining order', async () => {
    const queue = await repository.createQueue({ slug: `call-one-${randomUUID().slice(0, 8)}`, title: 'Call one', cost: 1 });
    const first = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `call-a-${randomUUID()}`, userLogin: 'first', displayName: 'First' });
    const second = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `call-b-${randomUUID()}`, userLogin: 'second', displayName: 'Second' });

    const called = await queueService.callSpecificEntry({ queueId: queue.id, entryId: second.entry.id, actorId: 'operator' });

    expect(called).toMatchObject({ id: second.entry.id, status: 'called', previousPosition: 2 });
    expect(await repository.listWaiting(queue.id)).toMatchObject([{ id: first.entry.id, position: 1 }]);
    expect(await prisma.auditLog.findMany({ where: { entryId: second.entry.id, event: 'entry.transitioned' } })).toMatchObject([
      { previousState: 'waiting', nextState: 'called', reason: 'operator_call' },
    ]);
  });

  it('does not reclaim a chat call notification until its persisted retry time', async () => {
    const queue = await repository.createQueue({ slug: `chat-retry-${randomUUID().slice(0, 8)}`, title: 'Chat retry', cost: 1 });
    const added = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `retry-${randomUUID()}`, userLogin: 'retryuser', displayName: 'Retry User' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: added.entry.id, actorId: 'operator' });
    const dueAt = new Date(Date.now() + 120_000);
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: added.entry.id });
    const task = await prisma.outbox.findFirst({ where: { operationType: 'chat.call', entityId: added.entry.id } });
    expect(task).toBeTruthy();
    const claimed = await repository.claimNextChatNotification({ now: new Date() });
    expect(claimed).toMatchObject({ id: task.id });
    await repository.finishCallNotification(task.id, {
      status: 'retry', errorCode: 'chat_delivery_not_confirmed', nextAttemptAt: dueAt,
    });

    expect(await repository.claimNextChatNotification({ now: new Date(dueAt.getTime() - 1) })).toBeNull();
    expect(await repository.claimNextChatNotification({ now: dueAt })).toMatchObject({ id: task.id });
  });

  it('resends an existing call notification without changing the call transition or deadline', async () => {
    const queue = await repository.createQueue({ slug: `call-resend-${randomUUID().slice(0, 8)}`, title: 'Call resend', cost: 1 });
    const added = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `resend-${randomUUID()}`, userLogin: 'resenduser', displayName: 'Resend User' });
    const called = await queueService.callSpecificEntry({ queueId: queue.id, entryId: added.entry.id, actorId: 'operator' });
    const deadline = new Date(Date.now() + 60_000);
    await prisma.entry.update({ where: { id: added.entry.id }, data: { callNotifiedAt: new Date(), callDeadlineAt: deadline } });
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: added.entry.id });
    const original = await prisma.outbox.findUnique({ where: { idempotencyKey: `chat.call:${added.entry.id}` } });
    await prisma.outbox.update({ where: { id: original.id }, data: { status: 'confirmed', attempts: 1 } });

    const result = await repository.resendCallNotification({ entryId: added.entry.id, actorId: 'operator' });

    expect(result).toMatchObject({ status: 'queued', entryId: added.entry.id });
    expect(await prisma.outbox.findUnique({ where: { id: original.id } })).toMatchObject({ status: 'pending', attempts: 0 });
    expect(await prisma.entry.findUnique({ where: { id: added.entry.id } })).toMatchObject({ status: 'called', calledAt: called.calledAt, callDeadlineAt: deadline });
    expect(await prisma.auditLog.findMany({ where: { entryId: added.entry.id, event: 'entry.call_notification_resent' } })).toMatchObject([
      { actorId: 'operator', reason: 'operator_call_notification_resend' },
    ]);
  });

  it('acknowledges presence only for the called owner and persists an idempotent marker without advancing the entry', async () => {
    const queue = await repository.createQueue({ slug: `present-${randomUUID().slice(0, 8)}`, title: 'Presence', cost: 1 });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `present-${randomUUID()}`, userLogin: 'present', displayName: 'Present Viewer' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });
    const deadline = new Date(Date.now() + 60_000);
    await prisma.entry.update({ where: { id: viewer.entry.id }, data: { callNotifiedAt: new Date(), callDeadlineAt: deadline } });

    await expect(repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: 'different-viewer' })).resolves.toMatchObject({ status: 'not_called' });
    const acknowledged = await repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId });
    const replayed = await repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId });

    expect(acknowledged).toMatchObject({ status: 'acknowledged', entry: { id: viewer.entry.id, status: 'called', callDeadlineAt: null, callAcknowledgedAt: expect.any(Date) } });
    expect(replayed).toMatchObject({ status: 'already_acknowledged', entry: { id: viewer.entry.id, status: 'called', callDeadlineAt: null } });
    expect(await prisma.entry.findUnique({ where: { id: viewer.entry.id } })).toMatchObject({ status: 'called', callAcknowledgedAt: acknowledged.entry.callAcknowledgedAt, callDeadlineAt: null });
    expect(await prisma.auditLog.count({ where: { entryId: viewer.entry.id, event: 'entry.call_presence_acknowledged' } })).toBe(1);

    const restartedRepository = createQueueRepository(prisma);
    await expect(restartedRepository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId }))
      .resolves.toMatchObject({ status: 'already_acknowledged', entry: { callAcknowledgedAt: acknowledged.entry.callAcknowledgedAt } });
  });

  it('does not let a late confirmed call notification recreate a deadline after presence was acknowledged', async () => {
    const queue = await repository.createQueue({ slug: `present-late-${randomUUID().slice(0, 8)}`, title: 'Presence late', cost: 1 });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `present-late-${randomUUID()}`, userLogin: 'late', displayName: 'Late Viewer' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });
    await repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId });

    await expect(repository.recordCallNotificationResult({ entryId: viewer.entry.id, sent: true, timeoutMin: 10 })).resolves.toBeNull();
    expect(await prisma.entry.findUnique({ where: { id: viewer.entry.id } })).toMatchObject({ status: 'called', callAcknowledgedAt: expect.any(Date), callDeadlineAt: null, callNotifiedAt: null });
  });

  it('serializes concurrent presence and late notification results so acknowledgment suppresses the deadline', async () => {
    const queue = await repository.createQueue({ slug: `presence-notify-${randomUUID().slice(0, 6)}`, title: 'Presence notification race', cost: 1 });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `present-notify-${randomUUID()}`, userLogin: 'notify', displayName: 'Notify Viewer' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });

    const [presence] = await Promise.all([
      repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId }),
      repository.recordCallNotificationResult({ entryId: viewer.entry.id, sent: true, timeoutMin: 10 }),
    ]);

    expect(presence.status).toBe('acknowledged');
    expect(await prisma.entry.findUnique({ where: { id: viewer.entry.id } })).toMatchObject({ status: 'called', callAcknowledgedAt: expect.any(Date), callDeadlineAt: null });
  });

  it('revalidates an expired timeout candidate after presence wins the queue lock', async () => {
    const queue = await repository.createQueue({ slug: `present-timeout-${randomUUID().slice(0, 8)}`, title: 'Presence timeout', cost: 1, refundOnNoShow: true });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `present-timeout-${randomUUID()}`, userLogin: 'timeout', displayName: 'Timeout Viewer' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });
    const deadline = new Date(Date.now() - 120_000);
    await prisma.entry.update({ where: { id: viewer.entry.id }, data: { callNotifiedAt: new Date(deadline.getTime() - 60_000), callDeadlineAt: deadline } });
    const cutoff = new Date();
    const staleCandidates = await repository.listExpiredCalledEntries(cutoff);
    expect(staleCandidates.some(({ id }) => id === viewer.entry.id)).toBe(true);

    await repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId });
    const timeout = await queueService.transitionEntry({ entryId: viewer.entry.id, to: 'no_show', origin: 'timer', reason: 'call_timeout', deadlineCutoff: cutoff });

    expect(timeout).toBeNull();
    expect(await repository.listExpiredCalledEntries(cutoff)).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: viewer.entry.id })]));
    expect(await prisma.entry.findUnique({ where: { id: viewer.entry.id } })).toMatchObject({ status: 'called', callAcknowledgedAt: expect.any(Date), callDeadlineAt: null });
    expect(await prisma.outbox.count({ where: { entryId: viewer.entry.id, operationType: 'redemption.cancel' } })).toBe(0);
  });

  it('allows only one persisted outcome when presence competes concurrently with an expired timeout', async () => {
    const queue = await repository.createQueue({ slug: `presence-race-${randomUUID().slice(0, 8)}`, title: 'Presence timeout race', cost: 1, refundOnNoShow: true });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `presence-race-${randomUUID()}`, userLogin: 'race', displayName: 'Race Viewer' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });
    const deadline = new Date(Date.now() - 120_000);
    await prisma.entry.update({ where: { id: viewer.entry.id }, data: { callNotifiedAt: new Date(deadline.getTime() - 60_000), callDeadlineAt: deadline } });
    const cutoff = new Date();

    const [presence, timeout] = await Promise.all([
      repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId }),
      queueService.transitionEntry({ entryId: viewer.entry.id, to: 'no_show', origin: 'timer', reason: 'call_timeout', deadlineCutoff: cutoff }),
    ]);
    const stored = await prisma.entry.findUnique({ where: { id: viewer.entry.id } });

    if (stored.status === 'called') {
      expect(presence.status).toBe('acknowledged');
      expect(timeout).toBeNull();
      expect(stored).toMatchObject({ callAcknowledgedAt: expect.any(Date), callDeadlineAt: null });
      expect(await prisma.outbox.count({ where: { entryId: viewer.entry.id, operationType: 'redemption.cancel' } })).toBe(0);
    } else {
      expect(stored.status).toBe('no_show');
      expect(presence.status).toBe('not_called');
      expect(timeout).toMatchObject({ status: 'no_show' });
      expect(stored.callAcknowledgedAt).toBeNull();
      expect(await prisma.auditLog.count({ where: { entryId: viewer.entry.id, event: 'entry.transitioned', nextState: 'no_show' } })).toBe(1);
    }
  });

  it('cancels a pending chat call during claim when presence was acknowledged first', async () => {
    const queue = await repository.createQueue({ slug: `present-outbox-${randomUUID().slice(0, 8)}`, title: 'Presence outbox', cost: 1 });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `present-outbox-${randomUUID()}`, userLogin: 'outbox', displayName: 'Outbox Viewer' });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: viewer.entry.id });
    const task = await prisma.outbox.findUnique({ where: { idempotencyKey: `chat.call:${viewer.entry.id}` } });
    await prisma.outbox.update({ where: { id: task.id }, data: { nextAttemptAt: new Date(0) } });
    await repository.acknowledgeCallPresence({ queueId: queue.id, twitchUserId: viewer.entry.twitchUserId });

    const now = new Date();
    const eligibleBeforeClaim = await prisma.outbox.findMany({
      where: { operationType: 'chat.call', OR: [
        { status: { in: ['pending', 'retry'] }, nextAttemptAt: { lte: now } },
        { status: 'processing', leaseUntil: { lte: now } },
      ] },
      orderBy: [{ nextAttemptAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, status: true, attempts: true, leaseToken: true, leaseUntil: true },
    });
    const claimed = await repository.claimNextChatNotification({ now });
    expect(claimed?.id).not.toBe(task.id);
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'cancelled', attempts: 0, lastError: 'call_presence_acknowledged' });
    if (claimed) {
      const previous = eligibleBeforeClaim.find(({ id }) => id === claimed.id);
      expect(previous).toBeDefined();
      await prisma.outbox.update({ where: { id: claimed.id }, data: {
        status: previous.status, attempts: previous.attempts, leaseToken: previous.leaseToken, leaseUntil: previous.leaseUntil,
      } });
    }
  });

  it('clears prior presence and notification timestamps when an entry is called again', async () => {
    const queue = await repository.createQueue({ slug: `present-reset-${randomUUID().slice(0, 8)}`, title: 'Presence reset', cost: 1 });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `present-reset-${randomUUID()}`, userLogin: 'reset', displayName: 'Reset Viewer' });
    const oldTimestamp = new Date(Date.now() - 120_000);
    await prisma.entry.update({ where: { id: viewer.entry.id }, data: { callAcknowledgedAt: oldTimestamp, callNotifiedAt: oldTimestamp, callDeadlineAt: oldTimestamp } });

    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });

    expect(await prisma.entry.findUnique({ where: { id: viewer.entry.id } })).toMatchObject({ status: 'called', callAcknowledgedAt: null, callNotifiedAt: null, callDeadlineAt: null });
  });

  it('FT-22 (1): a panel call of a specific entry stores the numeric previousPosition and the notice shows it', async () => {
    const { queue, entries } = await positionQueue('panel', 2);
    const moved = await queueService.callSpecificEntry({ queueId: queue.id, entryId: entries[1].id, actorId: 'operator' });
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: entries[1].id, previousPosition: moved.previousPosition });

    const row = await chatCallRow(entries[1].id);
    expect(row.payload).toEqual({ previousPosition: 2 });
    expect(row.kind).toBe('number');
    const delivered = await deliverChatTask(row.id);
    expect(delivered).toMatchObject({ outcome: 'confirmed', sent: ['@ft22panel1 (posição 2)'], task: { status: 'confirmed', payload: { previousPosition: 2 } } });
  });

  it('FT-22 (2): a group call stores each entry position, matching the audit of the same entry', async () => {
    const { queue, entries } = await positionQueue('group', 3);
    const called = await queueService.callNext({ queueId: queue.id, count: 2, actorId: 'operator' });
    for (const entry of called) await repository.enqueueCallNotification({ queueId: queue.id, entryId: entry.id, previousPosition: entry.previousPosition });

    for (const [index, entry] of entries.slice(0, 2).entries()) {
      const row = await chatCallRow(entry.id);
      const audit = await prisma.auditLog.findFirst({ where: { entryId: entry.id, event: 'entry.transitioned', previousState: 'waiting', nextState: 'called' } });
      expect(row.payload).toEqual({ previousPosition: index + 1 });
      expect(row.kind).toBe('number');
      expect(audit.safeDetail.previousPosition).toBe(index + 1);
      expect((await deliverChatTask(row.id)).sent).toEqual([`@ft22group${index} (posição ${index + 1})`]);
    }
    expect(await chatCallRow(entries[2].id)).toBeUndefined();
  });

  it('FT-22 (3): calling the next single entry (chat !fila proximo path) notifies position 1 (LB-29)', async () => {
    const { queue, entries } = await positionQueue('next', 2);
    const [called] = await queueService.callNext({ queueId: queue.id, count: 1, actorId: 'mod-1' });
    await repository.enqueueCallNotification({ entryId: called.id, queueId: queue.id, previousPosition: called.previousPosition });

    const row = await chatCallRow(entries[0].id);
    expect(row.payload).toEqual({ previousPosition: 1 });
    expect((await deliverChatTask(row.id)).sent).toEqual(['@ft22next0 (posição 1)']);
  });

  it('FT-22 (4): a legacy row with an empty payload falls back to the audit previousPosition', async () => {
    const { queue, entries } = await positionQueue('legacy', 2);
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: entries[1].id, actorId: 'operator' });
    await prisma.outbox.create({ data: {
      operationType: 'chat.call', entityType: 'entry', entityId: entries[1].id,
      idempotencyKey: `chat.call:${entries[1].id}`, payload: {}, entryId: entries[1].id,
    } });

    const row = await chatCallRow(entries[1].id);
    expect(row.payload).toEqual({});
    expect(await deliverChatTask(row.id)).toMatchObject({ outcome: 'confirmed', sent: ['@ft22legacy1 (posição 2)'], task: { payload: {} } });
  });

  it('FT-22 (5): with no payload value and no audit transition the notice keeps ? and the task still finishes', async () => {
    const { queue, entries } = await positionQueue('nodata', 1);
    await prisma.entry.update({ where: { id: entries[0].id }, data: { status: 'called', position: null, calledAt: new Date() } });
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: entries[0].id });

    const row = await chatCallRow(entries[0].id);
    expect(row.payload).toEqual({});
    expect(await deliverChatTask(row.id)).toMatchObject({ outcome: 'confirmed', sent: ['@ft22nodata0 (posição ?)'], task: { status: 'confirmed' } });
  });

  it('FT-22 (6): a panel resend after a failure keeps the payload and the position', async () => {
    const { queue, entries } = await positionQueue('resend', 2);
    const moved = await queueService.callSpecificEntry({ queueId: queue.id, entryId: entries[1].id, actorId: 'operator' });
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: entries[1].id, previousPosition: moved.previousPosition });
    const row = await chatCallRow(entries[1].id);
    await prisma.outbox.update({ where: { id: row.id }, data: { status: 'failed', attempts: 5, lastError: 'chat_send_failed' } });

    expect(await repository.resendCallNotification({ entryId: entries[1].id, actorId: 'operator' })).toMatchObject({ status: 'queued' });
    expect(await prisma.outbox.findUnique({ where: { id: row.id } })).toMatchObject({ status: 'pending', payload: { previousPosition: 2 } });
    expect((await deliverChatTask(row.id)).sent).toEqual(['@ft22resend1 (posição 2)']);
  });

  it('FT-22 (7): after a UID-hidden change empties the payload, a resend falls back to the audit position', async () => {
    const queue = await repository.createQueue({ slug: `ft22-uid-${randomUUID().slice(0, 8)}`, title: 'FT22 uid', cost: 1, uidMode: 'visible' });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `ft22-reward-${randomUUID()}`, remoteSyncStatus: 'synced', callMessage: '{user} (posição {position})' } });
    await repository.addManualEntry({ queueId: queue.id, twitchUserId: `ft22-uid-a-${randomUUID()}`, userLogin: 'ft22uida', displayName: 'A' });
    const target = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `ft22-uid-b-${randomUUID()}`, userLogin: 'ft22uidb', displayName: 'B', uid: '123456789' });
    const moved = await queueService.callSpecificEntry({ queueId: queue.id, entryId: target.entry.id, actorId: 'operator' });
    await repository.enqueueCallNotification({ queueId: queue.id, entryId: target.entry.id, previousPosition: moved.previousPosition });
    const { version } = await prisma.queue.findUnique({ where: { id: queue.id }, select: { version: true } });

    await repository.updateQueueRewardSettings({ queueId: queue.id, expectedVersion: version, settings: { uidMode: 'hidden' } });

    const row = await chatCallRow(target.entry.id);
    expect(await prisma.outbox.findUnique({ where: { id: row.id } })).toMatchObject({ status: 'cancelled', payload: {} });
    expect(await repository.resendCallNotification({ entryId: target.entry.id, actorId: 'operator' })).toMatchObject({ status: 'queued' });
    expect((await deliverChatTask(row.id)).sent).toEqual(['@ft22uidb (posição 2)']);
  });

  it('FT-22 (8): a missing or invalid previousPosition is stored as an empty payload, never null', async () => {
    const invalid = [undefined, null, 0, -1, 1.5, '2', Number.NaN];
    const { queue, entries } = await positionQueue('invalid', invalid.length);
    for (const [index, previousPosition] of invalid.entries()) {
      await prisma.entry.update({ where: { id: entries[index].id }, data: { status: 'called', position: null, calledAt: new Date() } });
      await repository.enqueueCallNotification({ queueId: queue.id, entryId: entries[index].id, previousPosition });
      const row = await chatCallRow(entries[index].id);
      expect(row.payload).toEqual({});
      expect(row.kind).toBeNull();
    }
  });

  it('resolves a viewer entry strictly by Twitch identity and moves only waiting entries', async () => {
    const queue = await repository.createQueue({ slug: `viewer-ops-${randomUUID().slice(0, 8)}`, title: 'Viewer ops', cost: 1 });
    const first = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `v-${randomUUID()}`, userLogin: 'first', displayName: 'First' });
    await repository.addManualEntry({ queueId: queue.id, twitchUserId: `v-${randomUUID()}`, userLogin: 'second', displayName: 'Second' });
    expect(await repository.getActiveEntryForUser(queue.id, first.entry.twitchUserId)).toMatchObject({ id: first.entry.id });
    expect(await repository.getActiveEntryForUser(queue.id, 'display-name-is-not-an-id')).toBeNull();
    expect(await repository.moveWaitingEntry({ queueId: queue.id, entryId: first.entry.id, position: 2 })).toMatchObject({ status: 'moved', position: 2 });
    expect(await repository.listWaiting(queue.id)).toMatchObject([{ position: 1 }, { id: first.entry.id, position: 2 }]);
  });

  it('provides queue key, ordered chat lists, and own active entry projections', async () => {
    const queue = await repository.createQueue({ slug: `query-${randomUUID().slice(0, 8)}`, title: 'Query', cost: 1 });
    const created = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `q-${randomUUID()}`, userLogin: 'queryuser', displayName: 'Query User' });
    expect(await repository.getQueueByKey(queue.slug)).toMatchObject({ id: queue.id });
    expect(await repository.listEntriesByStatus(queue.id, ['waiting'])).toMatchObject([{ id: created.entry.id, position: 1 }]);
    expect(await repository.listQueueChatEntries(queue.id)).toMatchObject({ totalWaiting: 1, waiting: [{ id: created.entry.id, position: 1 }] });
  });

  it('persists manual account changes and resets to the configured default', async () => {
    const changed = await repository.setCurrentAccount('Spiral Abyss', 'operator-1');
    expect(changed).toMatchObject({ label: 'Spiral Abyss', source: 'manual', ownerEntryId: expect.any(String) });
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Spiral Abyss', source: 'manual' });
    expect(await repository.resetCurrentAccount('operator-1')).toMatchObject({ label: 'Streamer', source: 'default', ownerEntryId: null });
  });

  it('changes the default account label and updates the active label only when source is default', async () => {
    const initial = await repository.setDefaultAccountLabel('Default One', 'operator');
    expect(initial).toMatchObject({ label: 'Default One', defaultLabel: 'Default One', source: 'default' });
    await repository.setCurrentAccount('Manual Label', 'operator');
    const updated = await repository.setDefaultAccountLabel('Default Two', 'operator');
    expect(updated).toMatchObject({ label: 'Manual Label', defaultLabel: 'Default Two', source: 'manual' });
    await repository.resetCurrentAccount('operator');
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Default Two', defaultLabel: 'Default Two', source: 'default' });
  });

  it('binds automatic account switching to a single call and only its owner can reset it', async () => {
    await repository.setDefaultAccountLabel('Streamer', 'operator');
    await repository.resetCurrentAccount('operator');
    const queue = await repository.createQueue({ slug: `account-owner-${randomUUID().slice(0, 8)}`, title: 'Account owner', cost: 1, autoSwitchAccount: true });
    const owner = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `owner-${randomUUID()}`, userLogin: 'owner', displayName: 'Owner Display' });
    const other = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `other-${randomUUID()}`, userLogin: 'other', displayName: 'Other Display' });
    await queueService.callNext({ queueId: queue.id, count: 1, actorId: 'operator' });
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Owner Display', source: 'queue_auto', ownerEntryId: owner.entry.id });
    await queueService.transitionEntry({ entryId: other.entry.id, to: 'removed', origin: 'moderator', actorId: 'operator', reason: 'operator_removed' });
    expect(await repository.getCurrentAccount()).toMatchObject({ ownerEntryId: owner.entry.id });
    await repository.setCurrentAccount('Manual override', 'operator');
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Manual override', ownerEntryId: owner.entry.id });
    await queueService.transitionEntry({ entryId: owner.entry.id, to: 'in_progress', origin: 'panel', actorId: 'operator', reason: 'service_started' });
    await queueService.transitionEntry({ entryId: owner.entry.id, to: 'completed', origin: 'panel', actorId: 'operator', reason: 'service_completed' });
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Streamer', source: 'default', ownerEntryId: null });
  });

  it('switches the current account and overlay after an individual call regardless of the legacy auto-switch setting', async () => {
    await repository.resetCurrentAccount('operator');
    const queue = await repository.createQueue({ slug: `as-${randomUUID().slice(0, 8)}`, title: 'Account specific', cost: 1, autoSwitchAccount: false });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `specific-${randomUUID()}`, userLogin: 'specific', displayName: 'Specific Viewer' });

    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });

    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Specific Viewer', source: 'queue_auto', ownerEntryId: viewer.entry.id });
    await expect(repository.getOverlaySourceValue({ sourceType: 'account_label' })).resolves.toBe('Specific Viewer');
    await repository.resetCurrentAccount('operator');
  });

  it('updates current account after an individual call when the legacy auto-switch setting is disabled', async () => {
    await repository.resetCurrentAccount('operator');
    await repository.setCurrentAccount('Manual Account', 'operator');
    const queue = await repository.createQueue({ slug: `aso-${randomUUID().slice(0, 8)}`, title: 'Account specific off', cost: 1, autoSwitchAccount: false });
    const viewer = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `specific-off-${randomUUID()}`, userLogin: 'specific_off', displayName: 'Specific Viewer' });

    await queueService.callSpecificEntry({ queueId: queue.id, entryId: viewer.entry.id, actorId: 'operator' });

    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Specific Viewer', source: 'queue_auto', ownerEntryId: viewer.entry.id });
    await expect(repository.getOverlaySourceValue({ sourceType: 'account_label' })).resolves.toBe('Specific Viewer');
    await repository.resetCurrentAccount('operator');
  });

  it('persists changed command policies and returns them with the incremented revision on reload', async () => {
    const prior = await prisma.setting.findUnique({ where: { key: 'chat_command_policies' } });
    const current = await repository.getCommandPolicyState();
    try {
      const saved = await repository.updateCommandPolicies({
        expectedVersion: current.version,
        policies: { 'queue:lista': { minimumRole: 'subscriber' } },
        actorId: 'policy-regression-test',
      });

      expect(saved).toMatchObject({ version: current.version + 1, policies: { 'queue:lista': { minimumRole: 'subscriber' } } });
      await expect(repository.getCommandPolicyState()).resolves.toMatchObject({
        version: current.version + 1,
        policies: { 'queue:lista': { minimumRole: 'subscriber' } },
      });
    } finally {
      if (prior) await prisma.setting.upsert({ where: { key: prior.key }, create: prior, update: { value: prior.value } });
      else await prisma.setting.deleteMany({ where: { key: 'chat_command_policies' } });
    }
  });

  it('does not switch current account for a group call with only one available viewer', async () => {
    await repository.resetCurrentAccount('operator');
    const queue = await repository.createQueue({ slug: `account-group-${randomUUID().slice(0, 8)}`, title: 'Account group', cost: 1, autoSwitchAccount: true });
    const only = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `group-${randomUUID()}`, userLogin: 'group', displayName: 'Group Viewer' });
    await queueService.callNext({ queueId: queue.id, count: 2, actorId: 'operator' });
    expect(await repository.getCurrentAccount()).not.toMatchObject({ label: 'Group Viewer', ownerEntryId: only.entry.id });
  });

  it('serializes automatic account ownership across concurrent calls from separate queues', async () => {
    await repository.resetCurrentAccount('operator');
    const firstQueue = await repository.createQueue({ slug: `account-race-a-${randomUUID().slice(0, 8)}`, title: 'Account Race A', cost: 1, autoSwitchAccount: true });
    const secondQueue = await repository.createQueue({ slug: `account-race-b-${randomUUID().slice(0, 8)}`, title: 'Account Race B', cost: 1, autoSwitchAccount: true });
    const first = await repository.addManualEntry({ queueId: firstQueue.id, twitchUserId: `race-a-${randomUUID()}`, userLogin: 'racea', displayName: 'Race A' });
    const second = await repository.addManualEntry({ queueId: secondQueue.id, twitchUserId: `race-b-${randomUUID()}`, userLogin: 'raceb', displayName: 'Race B' });
    await prisma.$executeRawUnsafe(`CREATE FUNCTION test_delay_account_state_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.key = 'account_state' THEN PERFORM pg_sleep(0.2); END IF; RETURN NEW; END $$`);
    await prisma.$executeRawUnsafe('CREATE TRIGGER test_delay_account_state_write BEFORE INSERT OR UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION test_delay_account_state_write()');

    try {
      await Promise.all([
        queueService.callNext({ queueId: firstQueue.id, count: 1, actorId: 'operator' }),
        queueService.callNext({ queueId: secondQueue.id, count: 1, actorId: 'operator' }),
      ]);
    } finally {
      await prisma.$executeRawUnsafe('DROP TRIGGER test_delay_account_state_write ON settings');
      await prisma.$executeRawUnsafe('DROP FUNCTION test_delay_account_state_write()');
    }

    const switches = await prisma.auditLog.findMany({
      where: { event: 'account.auto_switched', entryId: { in: [first.entry.id, second.entry.id] } },
      orderBy: { createdAt: 'asc' },
    });
    expect(switches).toHaveLength(2);
    expect(switches.map((item) => item.previousState)).toEqual(['Streamer', switches[0].nextState]);
    const account = await repository.getCurrentAccount();
    expect(account).toMatchObject({ ownerEntryId: switches[1].entryId, label: switches[1].nextState });
  });

  it('persists chat message deduplication and viewer cooldown across repository recreation', async () => {
    const now = new Date('2026-10-06T12:00:00.000Z');
    const claim = (messageId, at) => repository.claimChatCommand({
      messageId, channelId: 'broadcaster-1', userId: 'viewer-cooldown-1', role: 'viewer',
      cooldownExempt: false, now: new Date(now.getTime() + at),
    });
    expect(await claim('cooldown-message-1', 0)).toEqual({ status: 'accepted' });
    expect(await createQueueRepository(prisma).claimChatCommand({
      messageId: 'cooldown-message-1', channelId: 'broadcaster-1', userId: 'viewer-cooldown-1', role: 'viewer',
      cooldownExempt: false, now: new Date(now.getTime() + 10_000),
    })).toEqual({ status: 'duplicate' });
    expect(await claim('cooldown-message-2', 4_999)).toEqual({ status: 'cooldown' });
    expect(await claim('cooldown-message-2', 10_000)).toEqual({ status: 'duplicate' });
    expect(await claim('cooldown-message-3', 5_000)).toEqual({ status: 'accepted' });
  });

  it('serializes viewer cooldown claims across concurrent messages and exempts managers', async () => {
    const now = new Date('2026-10-06T12:01:00.000Z');
    const claimViewer = (messageId) => repository.claimChatCommand({
      messageId, channelId: 'broadcaster-1', userId: 'viewer-race-1', role: 'viewer', cooldownExempt: false, now,
    });
    const parallel = await Promise.all([claimViewer('cooldown-race-1'), claimViewer('cooldown-race-2')]);
    expect(parallel.map(({ status }) => status).sort()).toEqual(['accepted', 'cooldown']);
    expect(await repository.claimChatCommand({
      messageId: 'manager-race-1', channelId: 'broadcaster-1', userId: 'moderator-1', role: 'moderator', cooldownExempt: false, now,
    })).toEqual({ status: 'accepted' });
    expect(await repository.claimChatCommand({
      messageId: 'manager-race-2', channelId: 'broadcaster-1', userId: 'moderator-1', role: 'moderator', cooldownExempt: false, now,
    })).toEqual({ status: 'accepted' });
  });

  it('applies the viewer cooldown to follower, subscriber, and VIP roles as well as viewers', async () => {
    const now = new Date('2026-04-21T12:00:00.000Z');
    await expect(repository.claimChatCommand({ messageId: 'hierarchy-cooldown-1', channelId: 'cooldown-channel', userId: 'hierarchy-user', role: 'viewer', now }))
      .resolves.toMatchObject({ status: 'accepted' });
    await expect(repository.claimChatCommand({ messageId: 'hierarchy-cooldown-2', channelId: 'cooldown-channel', userId: 'hierarchy-user', role: 'subscriber', now: new Date(now.getTime() + 1000) }))
      .resolves.toMatchObject({ status: 'cooldown' });
  });

  it('persists a remote reward pause intent when opening a managed queue', async () => {
    const queue = await repository.createQueue({ slug: `open-${randomUUID().slice(0, 8)}`, title: 'Open queue', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'synced' } });

    const result = await repository.setQueueOpen(queue.id, true, 'moderator-1');
    const task = await prisma.outbox.findFirst({ where: { operationType: 'reward.set_open', entityId: queue.id } });

    expect(result).toMatchObject({ status: 'pending', isOpen: true, remoteSyncStatus: 'pending_open' });
    expect(task).toMatchObject({ operationType: 'reward.set_open', entityType: 'queue', status: 'pending', payload: { isOpen: true } });
    expect(task.idempotencyKey).toMatch(new RegExp(`^queue:${queue.id}:reward\\.open:`));
    const claimed = await repository.claimNextRewardOperation();
    expect(claimed).toMatchObject({ id: task.id, operationType: 'reward.set_open', queue: { id: queue.id, rewardId: expect.any(String) } });
    expect(await repository.prepareRewardOpen(claimed.id, claimed.leaseToken)).toBe(true);
    expect(await repository.confirmRewardOpen(claimed.id, { isOpen: true }, claimed.leaseToken)).toBe(true);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ isOpen: true, remoteSyncStatus: 'synced' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'confirmed', leaseToken: null });
  });

  it('keeps a repeated open request pending until the remote reward state is confirmed', async () => {
    const queue = await repository.createQueue({ slug: `open-repeat-${randomUUID().slice(0, 8)}`, title: 'Open repeat', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'synced' } });

    expect(await repository.setQueueOpen(queue.id, true, 'operator-1')).toMatchObject({ status: 'pending', remoteSyncStatus: 'pending_open' });
    const repeated = await repository.setQueueOpen(queue.id, true, 'operator-2');

    expect(repeated).toMatchObject({ status: 'pending', isOpen: true, remoteSyncStatus: 'pending_open' });
    expect(await prisma.outbox.count({ where: { operationType: 'reward.set_open', entityId: queue.id } })).toBe(1);
  });

  it('keeps archived queue entries callable while blocking new entries', async () => {
    const queue = await repository.createQueue({ slug: `archive-call-${randomUUID().slice(0, 8)}`, title: 'Archive call', cost: 1 });
    const entry = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `archive-call-user-${randomUUID()}`, userLogin: 'archivecaller', displayName: 'Archive Caller' });
    await prisma.queue.update({ where: { id: queue.id }, data: { isArchived: true } });

    const called = await queueService.callNext({ queueId: queue.id, count: 1 });

    expect(called).toMatchObject([{ id: entry.entry.id, status: 'called' }]);
    await expect(repository.addManualEntry({ queueId: queue.id, twitchUserId: 'new-archive-user', userLogin: 'newuser', displayName: 'New User' }))
      .rejects.toMatchObject({ code: 'QUEUE_NOT_AVAILABLE' });
  });

  it('unarchives a queue without reopening it or changing its entries', async () => {
    const queue = await repository.createQueue({ slug: `unarchive-${randomUUID().slice(0, 8)}`, title: 'Unarchive', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'synced', isOpen: false } });
    const entry = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `unarchive-user-${randomUUID()}`, userLogin: 'unarchiveuser', displayName: 'Unarchive User' });
    await prisma.queue.update({ where: { id: queue.id }, data: { isArchived: true } });
    const result = await repository.unarchiveQueue({ queueId: queue.id, actorId: 'operator-unarchive' });

    expect(result).toMatchObject({ status: 'unarchived', queue: { isArchived: false, isOpen: false, remoteSyncStatus: 'synced' } });
    expect(await repository.getEntry(entry.entry.id)).toMatchObject({ status: 'waiting', position: 1 });
  });

  it('requests resumable deletion, removes active entries and forces cancellation regardless of queue policy', async () => {
    const queue = await repository.createQueue({ slug: `delete-open-${randomUUID().slice(0, 8)}`, title: 'Delete open', cost: 1, refundIfRemovedWhileCalled: false });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', isOpen: true } });
    const redemptionId = `delete-r-${randomUUID()}`;
    const redemption = await repository.importRedemption({ id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: 'delete-user', userLogin: 'deleteuser', displayName: 'Delete User', userInput: '', redeemedAt: new Date(), status: 'UNFULFILLED' });
    expect(redemption.status).toBe('added');
    const manual = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `delete-manual-${randomUUID()}`, userLogin: 'manual', displayName: 'Manual' });

    const result = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-delete' });

    expect(result).toMatchObject({ status: 'pending', activeRemoved: 2, refundsRequested: 1, queue: { lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'pending_close' } });
    expect(await repository.getEntry(redemption.entryId)).toMatchObject({ status: 'removed', terminalReason: 'queue_deleted' });
    expect(await repository.getEntry(manual.entry.id)).toMatchObject({ status: 'removed', terminalReason: 'queue_deleted' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } })).toMatchObject({ operationType: 'redemption.cancel', status: 'pending' });
    expect(await prisma.outbox.findFirst({ where: { operationType: 'reward.set_open', entityId: queue.id } })).toMatchObject({ payload: { isOpen: false, deleteAfterConfirm: true } });
  });

  it('preserves completed-service fulfillment while deletion sees the redemption still unfulfilled remotely', async () => {
    const queue = await repository.createQueue({ slug: `del-done-${randomUUID().slice(0, 8)}`, title: 'Delete fulfilled', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', isOpen: true } });
    const redemptionId = `delete-fulfilled-r-${randomUUID()}`;
    const redeemedAt = new Date();
    const imported = await repository.importRedemption({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`,
      userLogin: 'completedviewer', displayName: 'Completed Viewer', userInput: '', redeemedAt, status: 'UNFULFILLED',
    });
    expect(imported).toMatchObject({ status: 'added' });

    await queueService.transitionEntry({ entryId: imported.entryId, to: 'called', origin: 'panel', reason: 'operator_call' });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'in_progress', origin: 'panel', reason: 'service_started' });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'completed', origin: 'panel', reason: 'service_completed' });
    const fulfillment = await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } });
    expect(fulfillment).toMatchObject({ operationType: 'redemption.fulfill', status: 'pending', redemptionId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ expectedStatus: 'FULFILLED', remoteStatus: 'UNFULFILLED', syncStatus: 'pending' });

    await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-delete' });
    const remoteStillUnfulfilled = {
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: (await prisma.redemption.findUnique({ where: { redemptionId } })).userId,
      redeemedAt, status: 'UNFULFILLED',
    };

    await expect(repository.recordQueueDeletionRedemptions({ queueId: queue.id, redemptions: [remoteStillUnfulfilled] }))
      .resolves.toEqual({ status: 'recorded', recorded: 0, conflicts: 0 });

    expect(await prisma.outbox.findUnique({ where: { id: fulfillment.id } })).toMatchObject({
      operationType: 'redemption.fulfill', status: 'pending', leaseToken: null, lastError: null,
    });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } })).toMatchObject({ id: fulfillment.id });
    expect(await prisma.outbox.findFirst({ where: { redemptionId, operationType: 'redemption.cancel' } })).toBeNull();
    expect(await repository.getQueueDeletionBlockers(queue.id)).toEqual({ pending: 1, blocked: 0 });
  });

  it('requests Twitch fulfillment when service starts and reuses the same intent through completion', async () => {
    const queue = await repository.createQueue({ slug: `start-fulfill-${randomUUID().slice(0, 8)}`, title: 'Start fulfillment', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', isOpen: true } });
    const redemptionId = `start-fulfill-r-${randomUUID()}`;
    const imported = await repository.importRedemption({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`,
      userLogin: 'startviewer', displayName: 'Start Viewer', userInput: '', redeemedAt: new Date(), status: 'UNFULFILLED',
    });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'called', origin: 'panel', reason: 'operator_call' });

    const started = await queueService.transitionEntry({ entryId: imported.entryId, to: 'in_progress', origin: 'panel', reason: 'service_started' });
    const firstIntent = await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } });
    expect(started).toMatchObject({ status: 'in_progress', financialDecision: 'request_fulfill' });
    expect(firstIntent).toMatchObject({ operationType: 'redemption.fulfill', status: 'pending', redemptionId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ expectedStatus: 'FULFILLED', remoteStatus: 'UNFULFILLED', syncStatus: 'pending' });

    const completed = await queueService.transitionEntry({ entryId: imported.entryId, to: 'completed', origin: 'panel', reason: 'service_completed' });
    expect(completed).toMatchObject({ status: 'completed', financialDecision: 'no_operation' });
    expect(await prisma.outbox.count({ where: { redemptionId, operationType: { in: ['redemption.fulfill', 'redemption.cancel'] } } })).toBe(1);
    expect(await prisma.outbox.findUnique({ where: { id: firstIntent.id } })).toMatchObject({ operationType: 'redemption.fulfill', status: 'pending' });
  });

  it('does not replace a started service fulfillment with a cancellation on later viewer removal', async () => {
    const queue = await repository.createQueue({ slug: `start-no-cancel-${randomUUID().slice(0, 8)}`, title: 'Started no cancel', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', isOpen: true, refundIfViewerLeavesCalled: true } });
    const redemptionId = `start-no-cancel-r-${randomUUID()}`;
    const imported = await repository.importRedemption({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`,
      userLogin: 'leavingviewer', displayName: 'Leaving Viewer', userInput: '', redeemedAt: new Date(), status: 'UNFULFILLED',
    });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'called', origin: 'panel', reason: 'operator_call' });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'in_progress', origin: 'panel', reason: 'service_started' });

    await queueService.transitionEntry({ entryId: imported.entryId, to: 'removed', origin: 'viewer', reason: 'viewer_left' });

    expect(await prisma.outbox.count({ where: { redemptionId, operationType: { in: ['redemption.fulfill', 'redemption.cancel'] } } })).toBe(1);
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } })).toMatchObject({ operationType: 'redemption.fulfill', status: 'pending' });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ expectedStatus: 'FULFILLED', syncStatus: 'pending' });
  });

  it('syncs Twitch fulfillment without completing the active service or resetting its current account', async () => {
    await repository.setDefaultAccountLabel('Streamer', 'operator');
    await repository.resetCurrentAccount('operator');
    const queue = await repository.createQueue({ slug: `start-event-${randomUUID().slice(0, 8)}`, title: 'Start event fulfillment', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', isOpen: true, autoSwitchAccount: true } });
    const redemptionId = `start-event-r-${randomUUID()}`;
    const imported = await repository.importRedemption({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`,
      userLogin: 'activeviewer', displayName: 'Active Viewer', userInput: '', redeemedAt: new Date(), status: 'UNFULFILLED',
    });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: imported.entryId, actorId: 'operator' });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'in_progress', origin: 'panel', reason: 'service_started' });
    const processor = createTwitchRedemptionProcessor({ repository, domainService: queueService, broadcasterId: 'broadcaster-1' });

    await processor.onRedemptionUpdate({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: 'ignored', status: 'FULFILLED',
    });

    expect(await repository.getEntry(imported.entryId)).toMatchObject({ status: 'in_progress', finishedAt: null });
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Active Viewer', ownerEntryId: imported.entryId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ expectedStatus: 'FULFILLED', remoteStatus: 'FULFILLED', syncStatus: 'confirmed' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } })).toMatchObject({ operationType: 'redemption.fulfill', status: 'confirmed' });
    await repository.resetCurrentAccount('operator');
  });

  it('keeps an in-progress service active and marks an opposing Twitch cancellation as conflict', async () => {
    await repository.setDefaultAccountLabel('Streamer', 'operator');
    await repository.resetCurrentAccount('operator');
    const queue = await repository.createQueue({ slug: `start-conflict-${randomUUID().slice(0, 8)}`, title: 'Start conflict', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'synced', isOpen: true, autoSwitchAccount: true } });
    const redemptionId = `start-conflict-r-${randomUUID()}`;
    const imported = await repository.importRedemption({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`,
      userLogin: 'conflictviewer', displayName: 'Conflict Viewer', userInput: '', redeemedAt: new Date(), status: 'UNFULFILLED',
    });
    await queueService.callSpecificEntry({ queueId: queue.id, entryId: imported.entryId, actorId: 'operator' });
    await queueService.transitionEntry({ entryId: imported.entryId, to: 'in_progress', origin: 'panel', reason: 'service_started' });
    const processor = createTwitchRedemptionProcessor({ repository, domainService: queueService, broadcasterId: 'broadcaster-1' });

    await expect(processor.onRedemptionUpdate({
      id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: 'ignored', status: 'CANCELED',
    })).resolves.toMatchObject({ status: 'conflict' });

    expect(await repository.getEntry(imported.entryId)).toMatchObject({ status: 'in_progress', finishedAt: null });
    expect(await repository.getCurrentAccount()).toMatchObject({ label: 'Conflict Viewer', ownerEntryId: imported.entryId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ expectedStatus: 'FULFILLED', remoteStatus: 'CANCELED', syncStatus: 'conflict' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemptionId}` } })).toMatchObject({ operationType: 'redemption.fulfill', status: 'conflict' });
    await repository.resetCurrentAccount('operator');
  });

  it.each(['pending', 'retry', 'processing', 'unknown', 'failed', 'conflict'])('preserves %s fulfillment during reward deletion reconciliation', async (status) => {
    const suffix = randomUUID().slice(0, 8);
    const queue = await repository.createQueue({ slug: `del-${suffix}`, title: 'Deletion fulfillment state', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    const redemptionId = `del-state-${randomUUID()}`;
    const redeemedAt = new Date();
    const leaseToken = status === 'processing' ? randomUUID() : null;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${suffix}`, queueId: queue.id,
      redeemedAt, remoteStatus: 'UNFULFILLED', expectedStatus: 'FULFILLED', syncStatus: 'pending',
    } });
    const fulfillment = await prisma.outbox.create({ data: {
      operationType: 'redemption.fulfill', entityType: 'redemption', entityId: redemptionId,
      idempotencyKey: `financial:${redemptionId}`, payload: {}, redemptionId, status, leaseToken,
      ...(status === 'processing' ? { leaseUntil: new Date(Date.now() + 60_000) } : {}),
    } });

    const result = await repository.recordQueueDeletionRedemptions({
      queueId: queue.id,
      redemptions: [{ id: redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${suffix}`, redeemedAt, status: 'UNFULFILLED' }],
    });

    expect(result).toEqual({ status: 'recorded', recorded: 0, conflicts: 0 });
    expect(await prisma.outbox.findUnique({ where: { id: fulfillment.id } })).toMatchObject({
      operationType: 'redemption.fulfill', status, leaseToken,
    });
    expect(await prisma.outbox.findFirst({ where: { redemptionId, operationType: 'redemption.cancel' } })).toBeNull();
    expect(await repository.getQueueDeletionBlockers(queue.id)).toEqual(
      ['pending', 'retry', 'processing'].includes(status) ? { pending: 1, blocked: 0 } : { pending: 0, blocked: 1 },
    );
  });

  it('restores the pending pause stage when an operator retries an unknown queue deletion', async () => {
    const queue = await repository.createQueue({ slug: `delete-retry-${randomUUID().slice(0, 8)}`, title: 'Delete retry', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'synced', isOpen: true } });
    await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-delete' });
    const task = await prisma.outbox.findFirst({ where: { operationType: 'reward.set_open', entityId: queue.id } });
    const leaseToken = randomUUID();
    await prisma.outbox.update({ where: { id: task.id }, data: { status: 'processing', leaseToken, leaseUntil: new Date(Date.now() + 60_000) } });

    expect(await repository.unknownRewardOperation(task.id, 'reward_open_result_unknown', leaseToken)).toBe(true);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ remoteSyncStatus: 'close_unknown', lifecycleStatus: 'deleting' });
    expect((await repository.retryOutboxManually(task.id, { actorId: 'operator-123' })).count).toBe(1);

    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ remoteSyncStatus: 'pending_close', lifecycleStatus: 'deleting' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'pending' });
  });

  it('keeps deletion tasks visible when the financial operation history exceeds the panel page limit', async () => {
    const queue = await repository.createQueue({ slug: `delete-visible-${randomUUID().slice(0, 8)}`, title: 'Delete visible', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    const old = new Date(Date.now() - 60_000);
    const deletion = await prisma.outbox.create({ data: { operationType: 'reward.delete', entityType: 'queue', entityId: queue.id, idempotencyKey: `queue:${queue.id}:reward.delete`, payload: {}, status: 'unknown', createdAt: old, updatedAt: old } });
    await prisma.outbox.createMany({ data: Array.from({ length: 205 }, (_, index) => ({ operationType: 'redemption.cancel', entityType: 'redemption', entityId: `noise-${queue.id}-${index}`, idempotencyKey: `noise:${queue.id}:${index}`, payload: {}, status: 'confirmed' })) });

    const operations = await repository.listFinancialOperations();

    expect(operations.some(({ id }) => id === deletion.id)).toBe(true);
  });

  it('counts unresolved financial outbox work beyond the 200-row history window', async () => {
    const suffix = randomUUID();
    const before = await repository.getFinancialOperationSummary();
    const oldUnresolved = await prisma.outbox.create({ data: {
      operationType: 'redemption.fulfill', entityType: 'redemption', entityId: `old-${suffix}`,
      idempotencyKey: `old-unresolved:${suffix}`, payload: {}, status: 'unknown',
      createdAt: new Date(Date.now() - 120_000), updatedAt: new Date(Date.now() - 120_000),
    } });
    await prisma.outbox.createMany({ data: Array.from({ length: 205 }, (_, index) => ({
      operationType: 'redemption.cancel', entityType: 'redemption', entityId: `terminal-${suffix}-${index}`,
      idempotencyKey: `terminal:${suffix}:${index}`, payload: {}, status: 'confirmed',
    })) });

    const history = await repository.listFinancialOperations();
    const summary = await repository.getFinancialOperationSummary();

    expect(history.some(({ id }) => id === oldUnresolved.id)).toBe(false);
    expect(summary).toEqual({ total: before.total + 1, needsReview: before.needsReview + 1 });
  });

  it('projects deletion-pause intent as a safe confirmation flag without exposing outbox payload', async () => {
    const queue = await repository.createQueue({ slug: `delete-intent-${randomUUID().slice(0, 8)}`, title: 'Delete intent', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { lifecycleStatus: 'deleting' } });
    const task = await prisma.outbox.create({ data: {
      operationType: 'reward.set_open', entityType: 'queue', entityId: queue.id,
      idempotencyKey: `queue:${queue.id}:delete-pause`, payload: { isOpen: false, deleteAfterConfirm: true, internalNote: 'must not leak' }, status: 'unknown',
    } });

    const operations = await repository.listFinancialOperations();
    const operation = operations.find(({ id }) => id === task.id);

    expect(operation).toMatchObject({ requiresDeleteConfirmation: true, operationType: 'reward.set_open' });
    expect(operation).not.toHaveProperty('payload');
  });

  it('starts reward deletion directly only when the managed reward is already confirmed paused', async () => {
    const queue = await repository.createQueue({ slug: `delete-closed-${randomUUID().slice(0, 8)}`, title: 'Delete closed', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'synced', isOpen: false } });

    const result = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-delete' });

    expect(result).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    expect(await prisma.outbox.findFirst({ where: { operationType: 'reward.delete', entityId: queue.id } })).toMatchObject({ status: 'pending' });
  });

  it('cancels a verified paused reward deletion, preserves finance state, and safely reuses the intent later', async () => {
    const queue = await repository.createQueue({ slug: `delete-cancel-${randomUUID().slice(0, 8)}`, title: 'Cancel deletion', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: {
      rewardId, rewardOrigin: 'bot_created', lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending',
    } });
    const redemptionId = `delete-cancel-r-${randomUUID()}`;
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: `viewer-${randomUUID()}`, queueId: queue.id,
      redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'FULFILLED', syncStatus: 'conflict',
    } });
    const financial = await prisma.outbox.create({ data: {
      operationType: 'redemption.fulfill', entityType: 'redemption', entityId: redemptionId,
      idempotencyKey: `financial:${redemptionId}`, payload: { preserve: 'exact' }, redemptionId, status: 'conflict', lastError: 'remote_state_conflict',
    } });
    const originalPayload = { safeToDelete: true, requestMayHaveReachedTwitch: true, marker: 'attempt-evidence' };
    const deletion = await prisma.outbox.create({ data: {
      operationType: 'reward.delete', entityType: 'queue', entityId: queue.id,
      idempotencyKey: `queue:${queue.id}:reward.delete`, payload: originalPayload, status: 'unknown', lastError: 'queue_deletion_financial_conflict',
    } });
    const twitchReward = {
      id: rewardId, title: queue.title, cost: queue.cost, prompt: queue.rewardPrompt ?? '', isPaused: true, isEnabled: true,
      userInputRequired: queue.uidMode === 'visible', autoFulfill: false, shouldRedemptionsSkipRequestQueue: false,
      maxRedemptionsPerStream: queue.maxRedemptionsPerStream ?? null,
      maxRedemptionsPerUserPerStream: queue.maxRedemptionsPerUserPerStream ?? null, globalCooldown: queue.globalCooldownSeconds ?? null,
    };
    const cancelService = createQueueDomainService({ repository, getTwitch: () => ({ getReward: async () => twitchReward }) });

    // Simulate a process restart after reserving the two-phase remote verification.
    const reserved = await repository.beginQueueDeletionCancellation({ queueId: queue.id, actorId: 'operator-cancel' });
    expect(reserved).toMatchObject({ status: 'verification_required', operationId: deletion.id });
    await repository.claimNextRewardOperation();
    expect(await prisma.outbox.findUnique({ where: { id: deletion.id } })).toMatchObject({ status: 'cancel_verification', leaseToken: null, leaseUntil: null });
    expect(await repository.retryOutboxManually(deletion.id, { actorId: 'operator-123' })).toMatchObject({ count: 0 });

    const cancelled = await cancelService.cancelQueueDeletion({ queueId: queue.id, actorId: 'operator-cancel' });

    expect(cancelled).toMatchObject({ status: 'cancelled', queue: { lifecycleStatus: 'active', isArchived: true, isOpen: false, remoteSyncStatus: 'synced' } });
    expect(await prisma.outbox.findUnique({ where: { id: deletion.id } })).toMatchObject({ status: 'cancelled', payload: originalPayload, lastError: 'queue_deletion_cancelled_by_operator' });
    expect(await prisma.outbox.findUnique({ where: { id: financial.id } })).toMatchObject({ status: 'conflict', payload: { preserve: 'exact' }, lastError: 'remote_state_conflict' });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ remoteStatus: 'UNFULFILLED', expectedStatus: 'FULFILLED', syncStatus: 'conflict' });

    const laterDelete = await queueService.deleteQueue({ queueId: queue.id, actorId: 'operator-delete-later' });
    const reused = await prisma.outbox.findUnique({ where: { id: deletion.id } });
    expect(laterDelete).toMatchObject({ status: 'pending', queue: { lifecycleStatus: 'deleting' } });
    expect(reused.status).toBe('pending');
    expect(reused.payload).toMatchObject({ requestMayHaveReachedTwitch: false, safeToDelete: false, previousCancelledAttempt: { requestMayHaveReachedTwitch: true, safeToDelete: true, attempts: 0 } });
    expect(await prisma.outbox.count({ where: { operationType: 'reward.delete', entityId: queue.id } })).toBe(1);
    expect(await prisma.outbox.findUnique({ where: { id: financial.id } })).toMatchObject({ status: 'conflict' });
  });

  it('will not reserve cancellation while a reward mutation has an active worker lease', async () => {
    const queue = await repository.createQueue({ slug: `del-busy-${randomUUID().slice(0, 8)}`, title: 'Busy deletion', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    const task = await prisma.outbox.create({ data: {
      operationType: 'reward.delete', entityType: 'queue', entityId: queue.id,
      idempotencyKey: `queue:${queue.id}:reward.delete`, payload: {}, status: 'processing', leaseToken: randomUUID(), leaseUntil: new Date(Date.now() + 60_000),
    } });

    await expect(repository.beginQueueDeletionCancellation({ queueId: queue.id, actorId: 'operator-cancel' }))
      .rejects.toMatchObject({ code: 'QUEUE_REWARD_OPERATION_PROCESSING' });

    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'processing' });
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'deleting' });
  });

  it.each([
    ['absent reward', null, 'queue_delete_reward_absent'],
    ['diverged reward', { title: 'A different Twitch reward' }, 'queue_delete_reward_diverged'],
  ])('keeps deletion recoverable when cancellation verification finds an %s', async (_caseName, rewardOverride, reason) => {
    const queue = await repository.createQueue({ slug: `del-verify-${randomUUID().slice(0, 8)}`, title: 'Verification deletion', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: {
      rewardId, rewardOrigin: 'bot_created', lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_unknown',
    } });
    const deletion = await prisma.outbox.create({ data: {
      operationType: 'reward.delete', entityType: 'queue', entityId: queue.id,
      idempotencyKey: `queue:${queue.id}:reward.delete`, payload: { requestMayHaveReachedTwitch: true, safeToDelete: true }, status: 'unknown',
    } });
    const reward = rewardOverride === null ? null : {
      id: rewardId, title: queue.title, cost: queue.cost, prompt: queue.rewardPrompt ?? '', isPaused: true, isEnabled: true,
      userInputRequired: queue.uidMode === 'visible', autoFulfill: false, shouldRedemptionsSkipRequestQueue: false,
      maxRedemptionsPerStream: queue.maxRedemptionsPerStream ?? null,
      maxRedemptionsPerUserPerStream: queue.maxRedemptionsPerUserPerStream ?? null, globalCooldown: queue.globalCooldownSeconds ?? null,
      ...rewardOverride,
    };
    const cancelService = createQueueDomainService({ repository, getTwitch: () => ({ getReward: async () => reward }) });

    // OPS-22 FT-36, Orion decision (2026-10-30): after a possibly-sent DELETE a NEGATIVE read is a 409 refusal; the
    // conclusive negative read still leaves the task `unknown` with its reason and is audited with the actor.
    await expect(cancelService.cancelQueueDeletion({ queueId: queue.id, actorId: 'operator-cancel' }))
      .rejects.toMatchObject({ code: 'QUEUE_DELETION_REMOTE_DELETE_ATTEMPTED' });

    expect(await prisma.outbox.findUnique({ where: { id: deletion.id } })).toMatchObject({ status: 'unknown', lastError: reason, payload: { requestMayHaveReachedTwitch: true, safeToDelete: true } });
    expect(await prisma.auditLog.findMany({ where: { queueId: queue.id, event: 'queue.deletion_cancellation_not_confirmed' } }))
      .toMatchObject([{ actorId: 'operator-cancel', nextState: 'unknown', reason, safeDetail: { restored: false, previousStatus: 'unknown' } }]);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'deleting', isOpen: false });
  });

  it('prevents reward deletion while any redemption cancellation is unconfirmed and releases keys only after confirmation', async () => {
    const slug = `delete-safe-${randomUUID().slice(0, 8)}`;
    const queue = await repository.createQueue({ slug, aliases: [`safe-${slug.slice(-6)}`], title: 'Delete safe', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    const redemptionId = `delete-safe-r-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: 'delete-safe-user', queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'pending' } });
    const deletion = await prisma.outbox.create({ data: { operationType: 'reward.delete', entityType: 'queue', entityId: queue.id, idempotencyKey: `queue:${queue.id}:reward.delete`, payload: { safeToDelete: true }, status: 'processing', leaseToken: randomUUID() } });
    const leaseToken = deletion.leaseToken;
    expect(await repository.prepareRewardDelete(deletion.id, leaseToken)).toBe(false);
    expect(await repository.completeQueueDeletion(deletion.id, leaseToken)).toBe(false);

    await prisma.redemption.update({ where: { redemptionId }, data: { remoteStatus: 'CANCELED', syncStatus: 'confirmed' } });
    await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, payload: {}, redemptionId, status: 'confirmed' } });
    expect(await repository.prepareRewardDelete(deletion.id, leaseToken)).toBe(true);
    expect(await repository.completeQueueDeletion(deletion.id, leaseToken)).toBe(true);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'deleted', remoteSyncStatus: 'deleted', deletedAt: expect.any(Date) });
    expect(await prisma.queueKey.count({ where: { queueId: queue.id } })).toBe(0);

    const replacement = await repository.createQueue({ slug, title: 'Replacement', cost: 1 });
    expect(replacement.id).not.toBe(queue.id);
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ queueId: queue.id, remoteStatus: 'CANCELED' });
  });

  it('archives an uncertain managed reward locally with a one-use challenge and preserves history and finance', async () => {
    const slug = `archive-uncertain-${randomUUID().slice(0, 6)}`;
    const queue = await repository.createQueue({ slug, aliases: [`alias-${slug.slice(-6)}`], title: 'Uncertain archive', cost: 2 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'unknown' } });
    const added = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `viewer-${randomUUID()}`, userLogin: 'archiver', displayName: 'Archiver' });
    const redemptionId = `archive-redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster-1', rewardId, userId: added.entry.twitchUserId, queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'unknown' } });
    const financeTask = await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, payload: {}, redemptionId, status: 'unknown' } });
    const notSentRewardTask = await prisma.outbox.create({ data: { operationType: 'reward.update', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-safe:${queue.id}`, payload: { requestMayHaveReachedTwitch: false }, status: 'pending' } });
    const possiblySentRewardTask = await prisma.outbox.create({ data: { operationType: 'reward.set_open', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-unknown:${queue.id}`, payload: { requestMayHaveReachedTwitch: true }, status: 'retry' } });
    const expectedVersion = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;

    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion });
    expect(challenge).toMatchObject({ status: 'challenge_issued', challengeId: expect.any(String), expectedVersion, remoteSyncStatus: 'unknown' });
    const storedChallenge = await prisma.processedOperation.findUnique({ where: { operationKey: `queue.local_archive.challenge:${createHash('sha256').update(challenge.challengeId).digest('hex')}` } });
    expect(JSON.stringify(storedChallenge)).not.toContain(challenge.challengeId);
    const confirmInput = { queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: challenge.expectedVersion, remoteSyncStatus: challenge.remoteSyncStatus };
    const result = await repository.confirmLocalQueueArchive(confirmInput);

    expect(result).toMatchObject({ status: 'archived', queue: { id: queue.id, slug, rewardId, lifecycleStatus: 'deleted', isArchived: true, isOpen: false, remoteSyncStatus: 'unknown' } });
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id }, orderBy: { key: 'asc' } })).toHaveLength(2);
    expect(await prisma.entry.findUnique({ where: { id: added.entry.id } })).toMatchObject({ status: 'waiting', queueId: queue.id });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ queueId: queue.id, expectedStatus: 'CANCELED', syncStatus: 'unknown' });
    expect(await prisma.outbox.findUnique({ where: { id: financeTask.id } })).toMatchObject({ status: 'unknown' });
    expect(await prisma.outbox.findUnique({ where: { id: notSentRewardTask.id } })).toMatchObject({ status: 'cancelled', lastError: 'queue_archived_locally' });
    expect(await prisma.outbox.findUnique({ where: { id: possiblySentRewardTask.id } })).toMatchObject({ status: 'unknown', lastError: 'local_archive_request_outcome_unknown' });
    expect(await prisma.outbox.count({ where: { entityId: queue.id, operationType: 'reward.delete' } })).toBe(0);
    expect(await prisma.auditLog.findFirst({ where: { queueId: queue.id, event: 'queue.local_only_archived' } })).toMatchObject({ reason: 'operator_local_archive_after_sync_uncertain', safeDetail: { observedVersion: expectedVersion, remoteSyncStatus: 'unknown' } });
    await expect(repository.confirmLocalQueueArchive(confirmInput)).resolves.toMatchObject({ status: 'archived', queue: { remoteSyncStatus: 'unknown' } });
  });

  it('preserves the exact pending remote status when locally archiving a known reward', async () => {
    const queue = await repository.createQueue({ slug: `pending-arch-${randomUUID().slice(0, 8)}`, title: 'Pending status archive', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'pending_update' } });
    const rewardTask = await prisma.outbox.create({ data: { operationType: 'reward.update', entityType: 'queue', entityId: queue.id, idempotencyKey: `pending-archive:${queue.id}`, payload: { requestMayHaveReachedTwitch: false }, status: 'pending' } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: version });

    const result = await repository.confirmLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: version, remoteSyncStatus: 'pending_update' });

    expect(result.queue).toMatchObject({ lifecycleStatus: 'deleted', rewardId, remoteSyncStatus: 'pending_update' });
    expect(await prisma.outbox.findUnique({ where: { id: rewardTask.id } })).toMatchObject({ status: 'cancelled' });
  });

  it('blocks local archive for a processing reward operation even when its lease expired and does not consume the challenge', async () => {
    const queue = await repository.createQueue({ slug: `archive-busy-${randomUUID().slice(0, 8)}`, title: 'Archive busy', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    const task = await prisma.outbox.create({ data: { operationType: 'reward.delete', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-processing:${queue.id}`, payload: { requestMayHaveReachedTwitch: true }, status: 'processing', leaseUntil: new Date(Date.now() - 1000), leaseToken: randomUUID() } });
    const expectedVersion = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion });

    const confirmInput = { queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: challenge.expectedVersion, remoteSyncStatus: challenge.remoteSyncStatus };
    await expect(repository.confirmLocalQueueArchive(confirmInput))
      .rejects.toMatchObject({ code: 'QUEUE_REWARD_OPERATION_PROCESSING' });
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'deleting', remoteSyncStatus: 'delete_pending' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'processing' });
    await prisma.outbox.update({ where: { id: task.id }, data: { status: 'unknown', leaseUntil: null, leaseToken: null } });
    await expect(repository.confirmLocalQueueArchive(confirmInput)).resolves.toMatchObject({ status: 'archived', queue: { remoteSyncStatus: 'delete_pending' } });
  });

  it('blocks local archive while queue deletion cancellation verifies Twitch and leaves the challenge resumable', async () => {
    const queue = await repository.createQueue({ slug: `arc-cancel-${randomUUID().slice(0, 8)}`, title: 'Archive cancellation verification', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, lifecycleStatus: 'deleting', isArchived: true, isOpen: false, remoteSyncStatus: 'delete_pending' } });
    const payload = { safeToDelete: true, requestMayHaveReachedTwitch: true, previousCancelledAttempt: { attempt: 1 } };
    const task = await prisma.outbox.create({ data: { operationType: 'reward.delete', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-cancel-verifying:${queue.id}`, payload, status: 'cancel_verification', leaseToken: null, leaseUntil: null } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: version });
    const confirmInput = { queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: version, remoteSyncStatus: 'delete_pending' };

    await expect(repository.confirmLocalQueueArchive(confirmInput)).rejects.toMatchObject({ code: 'QUEUE_DELETION_CANCELLATION_IN_PROGRESS' });

    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'deleting', remoteSyncStatus: 'delete_pending', version, deletedAt: null });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'cancel_verification', payload, leaseToken: null, leaseUntil: null });
    expect(await prisma.auditLog.count({ where: { queueId: queue.id, event: 'queue.local_only_archived' } })).toBe(0);
    const challengeRecord = await prisma.processedOperation.findUnique({ where: { operationKey: `queue.local_archive.challenge:${createHash('sha256').update(challenge.challengeId).digest('hex')}` } });
    expect(challengeRecord.result).toMatchObject({ state: 'issued' });

    await expect(repository.beginQueueDeletionCancellation({ queueId: queue.id, actorId: 'operator-cancel' })).resolves.toMatchObject({ status: 'verification_required', operationId: task.id });
  });

  it('rejects expired stale challenges and refuses unresolved reward creation without an ID', async () => {
    const queue = await repository.createQueue({ slug: `archive-stale-${randomUUID().slice(0, 8)}`, title: 'Archive stale', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'failed' } });
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: queue.version });
    await prisma.queue.update({ where: { id: queue.id }, data: { title: 'Changed after challenge', version: { increment: 1 } } });
    await expect(repository.confirmLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: challenge.expectedVersion, remoteSyncStatus: challenge.remoteSyncStatus })).rejects.toMatchObject({ code: 'STALE_QUEUE_VERSION' });

    const unresolved = await repository.createQueue({ slug: `archive-create-${randomUUID().slice(0, 8)}`, title: 'Unresolved create', cost: 1 });
    await prisma.queue.update({ where: { id: unresolved.id }, data: { remoteSyncStatus: 'create_unknown' } });
    await expect(repository.beginLocalQueueArchive({ queueId: unresolved.id, actorId: 'operator-local-archive', expectedVersion: unresolved.version })).rejects.toMatchObject({ code: 'QUEUE_REWARD_UNRESOLVED' });
  });

  it('reports a stale challenge when reward synchronization makes the queue ineligible for local archive', async () => {
    const queue = await repository.createQueue({ slug: `arst-${randomUUID().slice(0, 8)}`, title: 'Archive stale sync', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'pending_update' } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: version });

    await prisma.queue.update({ where: { id: queue.id }, data: { remoteSyncStatus: 'synced', version: { increment: 1 } } });

    await expect(repository.confirmLocalQueueArchive({
      queueId: queue.id,
      actorId: 'operator-local-archive',
      challengeId: challenge.challengeId,
      expectedVersion: challenge.expectedVersion,
      remoteSyncStatus: challenge.remoteSyncStatus,
    })).rejects.toMatchObject({ code: 'STALE_QUEUE_VERSION' });
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'active', remoteSyncStatus: 'synced' });
  });

  it('serializes local archive against a racing reward-operation claim under the queue lock', async () => {
    const queue = await repository.createQueue({ slug: `clmr-${randomUUID().slice(0, 8)}`, title: 'Archive claim race', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'unknown' } });
    const task = await prisma.outbox.create({ data: { operationType: 'reward.update', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-race-task:${queue.id}`, payload: { requestMayHaveReachedTwitch: false }, status: 'pending' } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: version });
    const input = { queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: version, remoteSyncStatus: 'unknown' };

    const [archiveAttempt, claimAttempt] = await Promise.allSettled([
      repository.confirmLocalQueueArchive(input),
      repository.claimNextRewardOperation(),
    ]);
    const currentQueue = await prisma.queue.findUnique({ where: { id: queue.id } });
    const currentTask = await prisma.outbox.findUnique({ where: { id: task.id } });
    if (currentQueue.lifecycleStatus === 'deleted') {
      expect(archiveAttempt.status).toBe('fulfilled');
      expect(currentTask.status).toBe('cancelled');
      expect(claimAttempt.status === 'rejected' || claimAttempt.value === null || claimAttempt.value?.id !== task.id).toBe(true);
    } else {
      expect(archiveAttempt.status).toBe('rejected');
      expect(archiveAttempt.reason).toMatchObject({ code: 'QUEUE_REWARD_OPERATION_PROCESSING' });
      expect(claimAttempt.status).toBe('fulfilled');
      expect(claimAttempt.value?.id).toBe(task.id);
      expect(currentTask.status).toBe('processing');
    }
  });

  it('serializes reward completion against archive and rejects the stale challenge', async () => {
    const queue = await repository.createQueue({ slug: `arcomp-${randomUUID().slice(0, 8)}`, title: 'Archive completion race', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    const leaseToken = randomUUID();
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'pending_update' } });
    const task = await prisma.outbox.create({ data: { operationType: 'reward.update', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-completion:${queue.id}`, payload: {}, status: 'processing', leaseToken, leaseUntil: new Date(Date.now() + 30_000) } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: version });

    const [completion, archiveAttempt] = await Promise.allSettled([
      repository.confirmRewardUpdated(task.id, leaseToken),
      repository.confirmLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: version, remoteSyncStatus: 'pending_update' }),
    ]);

    expect(completion).toMatchObject({ status: 'fulfilled', value: true });
    expect(archiveAttempt.status).toBe('rejected');
    expect(['QUEUE_REWARD_OPERATION_PROCESSING', 'STALE_QUEUE_VERSION']).toContain(archiveAttempt.reason.code);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'active', remoteSyncStatus: 'synced' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'confirmed' });
  });

  it('holds archive finalization while reward completion waits on the shared queue lock', async () => {
    const queue = await repository.createQueue({ slug: `arhold-${randomUUID().slice(0, 8)}`, title: 'Archive held completion', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    const leaseToken = randomUUID();
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'pending_update' } });
    const task = await prisma.outbox.create({ data: { operationType: 'reward.update', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-held:${queue.id}`, payload: {}, status: 'processing', leaseToken, leaseUntil: new Date(Date.now() + 30_000) } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    const challenge = await repository.beginLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', expectedVersion: version });
    let notifyReached;
    let releaseRead;
    const reachedOutboxRead = new Promise((resolve) => { notifyReached = resolve; });
    const holdOutboxRead = new Promise((resolve) => { releaseRead = resolve; });
    let held = false;
    const delayedPrisma = new Proxy(prisma, {
      get(target, property) {
        if (property === '$transaction') {
          return (callback, options) => target.$transaction((tx) => callback(new Proxy(tx, {
            get(txTarget, txProperty) {
              if (txProperty !== 'outbox') return Reflect.get(txTarget, txProperty, txTarget);
              const delegate = Reflect.get(txTarget, txProperty, txTarget);
              return new Proxy(delegate, {
                get(delegateTarget, method) {
                  if (method === 'findMany') return async (args) => {
                    if (!held && args?.where?.entityId === queue.id && args?.where?.operationType?.in?.includes('reward.update')) {
                      held = true;
                      notifyReached();
                      await holdOutboxRead;
                    }
                    return delegateTarget.findMany(args);
                  };
                  const value = Reflect.get(delegateTarget, method, delegateTarget);
                  return typeof value === 'function' ? value.bind(delegateTarget) : value;
                },
              });
            },
          })), options);
        }
        return Reflect.get(target, property, target);
      },
    });
    const delayedRepository = createQueueRepository(delayedPrisma);
    const archiveAttempt = delayedRepository.confirmLocalQueueArchive({ queueId: queue.id, actorId: 'operator-local-archive', challengeId: challenge.challengeId, expectedVersion: version, remoteSyncStatus: 'pending_update' });
    await reachedOutboxRead;
    const completion = repository.confirmRewardUpdated(task.id, leaseToken);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ version, lifecycleStatus: 'active', remoteSyncStatus: 'pending_update' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'processing' });
    releaseRead();

    const [archiveResult, completionResult] = await Promise.allSettled([archiveAttempt, completion]);
    expect(archiveResult.status).toBe('rejected');
    expect(archiveResult.reason.code).toBe('QUEUE_REWARD_OPERATION_PROCESSING');
    expect(completionResult).toMatchObject({ status: 'fulfilled', value: true });
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'active', remoteSyncStatus: 'synced' });
  });

  it('retires a reward-backed queue only after exact reward absence at the observed version', async () => {
    const queue = await repository.createQueue({ slug: `absence-${randomUUID().slice(0, 8)}`, title: 'Exact absence', cost: 1 });
    const keysBefore = await prisma.queueKey.findMany({ where: { queueId: queue.id }, orderBy: { key: 'asc' } });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'unknown' } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;

    await expect(repository.retireQueueForConfirmedRewardAbsence({ queueId: queue.id, expectedVersion: version, rewardId: `other-${rewardId}` })).resolves.toBe(false);
    expect(await repository.retireQueueForConfirmedRewardAbsence({ queueId: queue.id, expectedVersion: version, rewardId })).toMatchObject({ lifecycleStatus: 'deleted', rewardId, remoteSyncStatus: 'deleted' });
    const retired = await prisma.queue.findUnique({ where: { id: queue.id } });
    expect(retired).toMatchObject({ slug: queue.slug, rewardId, lifecycleStatus: 'deleted', remoteSyncStatus: 'deleted' });
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id }, orderBy: { key: 'asc' } })).toEqual(keysBefore);
    const auditCount = await prisma.auditLog.count({ where: { queueId: queue.id, event: 'queue.reward_absence_confirmed' } });
    expect(await repository.retireQueueForConfirmedRewardAbsence({ queueId: queue.id, expectedVersion: retired.version, rewardId })).toMatchObject({ id: queue.id, version: retired.version, deletedAt: retired.deletedAt });
    expect(await prisma.auditLog.count({ where: { queueId: queue.id, event: 'queue.reward_absence_confirmed' } })).toBe(auditCount);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ version: retired.version, deletedAt: retired.deletedAt });
  });

  it('does not retire a reward as absent while a reward operation is processing', async () => {
    const queue = await repository.createQueue({ slug: `absence-busy-${randomUUID().slice(0, 8)}`, title: 'Absence busy', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, remoteSyncStatus: 'unknown' } });
    await prisma.outbox.create({ data: { operationType: 'reward.create', entityType: 'queue', entityId: queue.id, idempotencyKey: `absence-busy:${queue.id}`, payload: {}, status: 'processing', leaseToken: randomUUID(), leaseUntil: new Date() } });
    const version = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;

    await expect(repository.retireQueueForConfirmedRewardAbsence({ queueId: queue.id, expectedVersion: version, rewardId })).resolves.toBe(false);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'active', remoteSyncStatus: 'unknown' });
  });

  it('ignores stale reconciliation writes and never changes a local tombstone remote status', async () => {
    const queue = await repository.createQueue({ slug: `stale-tombstone-${randomUUID().slice(0, 8)}`, title: 'Stale tombstone', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, remoteSyncStatus: 'unknown' } });
    const observedVersion = (await prisma.queue.findUnique({ where: { id: queue.id } })).version;
    await prisma.queue.update({ where: { id: queue.id }, data: { lifecycleStatus: 'deleted', deletedAt: new Date(), isArchived: true, isOpen: false, version: { increment: 1 } } });

    await expect(repository.markQueueRemoteDivergence(queue.id, 'twitch_reward_state_mismatch', observedVersion)).resolves.toBe(false);
    await expect(repository.markQueueRemoteUnknown(queue.id, 'twitch_reward_lookup_failed', observedVersion)).resolves.toBe(false);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ lifecycleStatus: 'deleted', remoteSyncStatus: 'unknown' });
  });

  it('claims no reward mutation for a reward-backed tombstone', async () => {
    const queue = await repository.createQueue({ slug: `archive-claim-${randomUUID().slice(0, 8)}`, title: 'Archive claim', cost: 1 });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `managed-${randomUUID()}`, lifecycleStatus: 'deleted', deletedAt: new Date(), isArchived: true, isOpen: false, remoteSyncStatus: 'unknown' } });
    const task = await prisma.outbox.create({ data: { operationType: 'reward.update', entityType: 'queue', entityId: queue.id, idempotencyKey: `archive-claim-task:${queue.id}`, payload: {}, status: 'pending' } });
    const claimed = await repository.claimNextRewardOperation();
    expect(claimed?.id).not.toBe(task.id);
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'cancelled' });
  });

  it('pages every reward-backed tombstone mode and imports financial redemptions for channel-points tombstones', async () => {
    const queue = await repository.createQueue({ slug: `archive-ingest-${randomUUID().slice(0, 8)}`, title: 'Archive ingest', cost: 1 });
    const rewardId = `managed-${randomUUID()}`;
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId, lifecycleStatus: 'deleted', deletedAt: new Date(), isArchived: true, isOpen: false, remoteSyncStatus: 'unknown' } });
    await prisma.setting.upsert({ where: { key: 'twitch_converted_tombstone_reconciliation_cursor' }, create: { key: 'twitch_converted_tombstone_reconciliation_cursor', value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } }, update: { value: { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null } } });
    const page = await repository.claimConvertedTombstoneReconciliationPage({ limit: 100 });
    expect(page.queues.some(({ id }) => id === queue.id)).toBe(true);
    await repository.completeConvertedTombstoneReconciliationPage({ leaseId: page.leaseId, lastQueueId: page.queues.at(-1)?.id });

    const imported = await repository.importRedemption({ id: `late-${randomUUID()}`, broadcasterId: 'broadcaster-1', rewardId, userId: 'late-viewer', redeemedAt: new Date(), status: 'UNFULFILLED', userInput: '' });
    expect(imported.status).toBe('cancellation_pending');
    const redemption = await prisma.redemption.findFirst({ where: { queueId: queue.id, userId: 'late-viewer' } });
    expect(redemption).toMatchObject({ expectedStatus: 'CANCELED', syncStatus: 'pending' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${redemption.redemptionId}` } })).toMatchObject({ operationType: 'redemption.cancel', status: 'pending' });
  });

  it('lists unresolved tombstone finance but excludes terminal confirmed records with stale expected status', async () => {
    const queue = await repository.createQueue({ slug: `unresolved-${randomUUID().slice(0, 8)}`, title: 'Unresolved finance', cost: 1 });
    const records = [
      { id: 'terminal-confirmed', remoteStatus: 'CANCELED', syncStatus: 'confirmed', expectedStatus: 'CANCELED', taskStatus: 'confirmed' },
      { id: 'unknown', remoteStatus: 'UNFULFILLED', syncStatus: 'unknown', expectedStatus: 'CANCELED', taskStatus: 'retry' },
      { id: 'pending', remoteStatus: 'UNFULFILLED', syncStatus: 'pending', expectedStatus: 'CANCELED', taskStatus: 'pending' },
      { id: 'conflicting', remoteStatus: 'FULFILLED', syncStatus: 'pending', expectedStatus: 'CANCELED', taskStatus: 'conflict' },
    ];
    for (const record of records) {
      const redemptionId = `unresolved-${record.id}-${randomUUID()}`;
      await prisma.redemption.create({ data: {
        redemptionId, broadcasterId: 'broadcaster-1', rewardId: 'reward-1', userId: `viewer-${record.id}`,
        queueId: queue.id, redeemedAt: new Date(), remoteStatus: record.remoteStatus,
        syncStatus: record.syncStatus, expectedStatus: record.expectedStatus,
      } });
      await prisma.outbox.create({ data: {
        operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId,
        redemptionId, idempotencyKey: `financial:${redemptionId}`, payload: {}, status: record.taskStatus,
      } });
      record.redemptionId = redemptionId;
    }

    const unresolved = await repository.listUnresolvedRedemptions(queue.id);
    expect(unresolved.map(({ redemptionId }) => redemptionId).sort()).toEqual(records.slice(1).map(({ redemptionId }) => redemptionId).sort());
  });

  it('serializes competing duplicate adds to one active entry per queue', async () => {
    const queue = await repository.createQueue({ slug: `race-${randomUUID().slice(0, 8)}`, title: 'Race', cost: 1 });
    const attempts = await Promise.all([
      repository.addManualEntry({ queueId: queue.id, twitchUserId: 'same-user', userLogin: 'same', displayName: 'Same' }),
      repository.addManualEntry({ queueId: queue.id, twitchUserId: 'same-user', userLogin: 'same', displayName: 'Same' }),
    ]);

    expect(attempts.filter((item) => item.status === 'created')).toHaveLength(1);
    expect(attempts.filter((item) => item.status === 'duplicate_active_entry')).toHaveLength(1);
    expect(await repository.listWaiting(queue.id)).toHaveLength(1);
  });

  it('allows the same viewer in another queue but only once within each queue', async () => {
    const firstQueue = await repository.createQueue({ slug: `viewer-a-${randomUUID().slice(0, 8)}`, title: 'Viewer A', cost: 1 });
    const secondQueue = await repository.createQueue({ slug: `viewer-b-${randomUUID().slice(0, 8)}`, title: 'Viewer B', cost: 1 });

    const first = await repository.addManualEntry({ queueId: firstQueue.id, twitchUserId: 'shared-viewer', userLogin: 'Viewer', displayName: 'Viewer' });
    const duplicate = await repository.addManualEntry({ queueId: firstQueue.id, twitchUserId: 'shared-viewer', userLogin: 'viewer', displayName: 'Viewer' });
    const otherQueue = await repository.addManualEntry({ queueId: secondQueue.id, twitchUserId: 'shared-viewer', userLogin: 'viewer', displayName: 'Viewer' });

    expect(first.status).toBe('created');
    expect(duplicate.status).toBe('duplicate_active_entry');
    expect(otherQueue.status).toBe('created');
    expect(await prisma.entry.count({ where: { twitchUserId: 'shared-viewer', status: { in: ['waiting', 'called', 'in_progress'] } } })).toBe(2);
  });

  it('permits manual additions to closed queues and rejects archived or deleting queues', async () => {
    const closedQueue = await repository.createQueue({ slug: `closed-${randomUUID().slice(0, 8)}`, title: 'Closed', cost: 1, isOpen: false });
    const closedAdd = await repository.addManualEntry({ queueId: closedQueue.id, twitchUserId: 'closed-user', userLogin: 'closed', displayName: 'Closed' });
    expect(closedAdd.status).toBe('created');

    const archivedQueue = await repository.createQueue({ slug: `archived-${randomUUID().slice(0, 8)}`, title: 'Archived', cost: 1, isArchived: true });
    await expect(repository.addManualEntry({ queueId: archivedQueue.id, twitchUserId: 'archived-user', userLogin: 'archived', displayName: 'Archived' }))
      .rejects.toMatchObject({ code: 'QUEUE_NOT_AVAILABLE' });

    const deletingQueue = await repository.createQueue({ slug: `deleting-${randomUUID().slice(0, 8)}`, title: 'Deleting', cost: 1, lifecycleStatus: 'deleting' });
    await expect(repository.addManualEntry({ queueId: deletingQueue.id, twitchUserId: 'deleting-user', userLogin: 'deleting', displayName: 'Deleting' }))
      .rejects.toMatchObject({ code: 'QUEUE_NOT_AVAILABLE' });
  });

  it('moves a waiting entry atomically and renumbers only its queue', async () => {
    const queue = await repository.createQueue({ slug: `move-${randomUUID().slice(0, 8)}`, title: 'Move', cost: 1 });
    const otherQueue = await repository.createQueue({ slug: `other-${randomUUID().slice(0, 8)}`, title: 'Other', cost: 1 });
    const entries = await Promise.all(['one', 'two', 'three'].map((id) => repository.addManualEntry({
      queueId: queue.id, twitchUserId: id, userLogin: id, displayName: id,
    })));
    const beforeMove = await repository.listWaiting(queue.id);
    const other = await repository.addManualEntry({ queueId: otherQueue.id, twitchUserId: 'other', userLogin: 'other', displayName: 'Other' });

    await repository.moveWaitingEntry({ queueId: queue.id, entryId: entries[2].entry.id, position: 1 });

    expect((await repository.listWaiting(queue.id)).map(({ id, position }) => [id, position]))
      .toEqual([
        [entries[2].entry.id, 1],
        ...beforeMove.filter(({ id }) => id !== entries[2].entry.id).map(({ id }, index) => [id, index + 2]),
      ]);
    expect(await repository.listWaiting(otherQueue.id)).toMatchObject([{ id: other.entry.id, position: 1 }]);
  });

  it('keeps continuous positions when two moves race on one queue', async () => {
    const queue = await repository.createQueue({ slug: `moves-${randomUUID().slice(0, 8)}`, title: 'Moves', cost: 1 });
    const entries = [];
    for (const id of ['move-a', 'move-b', 'move-c', 'move-d']) {
      entries.push(await repository.addManualEntry({ queueId: queue.id, twitchUserId: id, userLogin: id, displayName: id }));
    }

    await Promise.all([
      repository.moveWaitingEntry({ queueId: queue.id, entryId: entries[1].entry.id, position: 4 }),
      repository.moveWaitingEntry({ queueId: queue.id, entryId: entries[3].entry.id, position: 1 }),
    ]);

    const waiting = await repository.listWaiting(queue.id);
    expect(waiting.map(({ position }) => position)).toEqual([1, 2, 3, 4]);
    expect(new Set(waiting.map(({ id }) => id))).toEqual(new Set(entries.map(({ entry }) => entry.id)));
  });

  it('projects a bounded terminal history for the operator without exposing redemption payloads', async () => {
    const queue = await repository.createQueue({ slug: `history-${randomUUID().slice(0, 8)}`, title: 'History', cost: 1, uidMode: 'visible' });
    const active = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `viewer-${randomUUID()}`, userLogin: 'history_viewer', displayName: 'History Viewer', uid: '123456789' });
    await queueService.transitionEntry({ entryId: active.entry.id, to: 'removed', origin: 'panel', actorId: 'operator', reason: 'operator_removed' });

    const projection = await repository.listQueueHistoryProjection(queue.id);

    expect(projection).toHaveLength(1);
    expect(projection[0]).toMatchObject({ id: active.entry.id, status: 'removed', displayName: 'History Viewer', terminalReason: 'operator_removed' });
    expect(projection[0]).not.toHaveProperty('redemptionId');
    expect(projection[0]).not.toHaveProperty('payload');
  });

  it('prevents another queue from claiming an existing slug or alias key', async () => {
    await repository.createQueue({ slug: `keys-${randomUUID().slice(0, 8)}`, aliases: ['shared-alias'], title: 'Keys', cost: 1 });
    await expect(repository.createQueue({ slug: 'shared-alias', title: 'Collision', cost: 1 }))
      .rejects.toMatchObject({ code: 'DUPLICATE_QUEUE_KEY' });
  });

  it('enforces source and redemption identifier integrity in PostgreSQL', async () => {
    const queue = await repository.createQueue({ slug: `integrity-${randomUUID().slice(0, 8)}`, title: 'Integrity', cost: 1 });
    const redemptionId = `redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer',
      redeemedAt: new Date(), queueId: queue.id,
    } });

    await expect(prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: 'manual-with-redemption', userLogin: 'manual', displayName: 'Manual',
      source: 'manual', redemptionId,
    } })).rejects.toThrow(/entries_source_redemption_check/);
    await expect(prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: 'redemption-without-id', userLogin: 'redeemed', displayName: 'Redeemed',
      source: 'redemption',
    } })).rejects.toThrow(/entries_source_redemption_check/);
  });

  it('replaces a queue slug and aliases atomically and frees the prior names', async () => {
    const queue = await repository.createQueue({
      slug: `old-${randomUUID().slice(0, 8)}`, aliases: ['old-alias'], title: 'Keys', cost: 1,
    });
    const updated = await repository.replaceQueueKeys({ queueId: queue.id, slug: 'new-slug', aliases: ['new-alias'] });

    expect(updated.keys).toEqual([
      { key: 'new-slug', keyType: 'slug' }, { key: 'new-alias', keyType: 'alias' },
    ]);
    expect(await prisma.queueKey.findMany({ where: { queueId: queue.id }, orderBy: { keyType: 'asc' } }))
      .toMatchObject([{ key: 'new-alias', keyType: 'alias' }, { key: 'new-slug', keyType: 'slug' }]);
  });

  it('keeps prior queue keys when a replacement collides with another queue', async () => {
    const first = await repository.createQueue({
      slug: `first-${randomUUID().slice(0, 8)}`, aliases: ['owned-alias'], title: 'First', cost: 1,
    });
    await repository.createQueue({ slug: `second-${randomUUID().slice(0, 8)}`, aliases: ['reserved-for-second'], title: 'Second', cost: 1 });

    await expect(repository.replaceQueueKeys({ queueId: first.id, slug: 'reserved-for-second' }))
      .rejects.toMatchObject({ code: 'DUPLICATE_QUEUE_KEY' });
    expect(await prisma.queueKey.findMany({ where: { queueId: first.id }, orderBy: { key: 'asc' } }))
      .toMatchObject([{ key: first.slug, keyType: 'slug' }, { key: 'owned-alias', keyType: 'alias' }]);
  });

  it('clears stored UIDs atomically through a Twitch reward edit to hidden mode', async () => {
    const queue = await repository.createQueue({
      slug: `privacy-${randomUUID().slice(0, 8)}`, title: 'Privacy', cost: 1, uidMode: 'visible',
    });
    await prisma.queue.update({ where: { id: queue.id }, data: { rewardId: `privacy-reward-${randomUUID()}`, remoteSyncStatus: 'synced' } });
    const added = await repository.addManualEntry({
      queueId: queue.id, twitchUserId: 'privacy-user', userLogin: 'privacy', displayName: 'Privacy', uid: '123456789',
    });
    expect(added.entry.uid).toBe('123456789');
    const notification = await prisma.outbox.create({ data: {
      operationType: 'chat.call', entityType: 'entry', entityId: added.entry.id,
      idempotencyKey: `call-${randomUUID()}`, payload: { text: 'Privacy: 123456789' }, entryId: added.entry.id,
    } });

    await repository.updateQueueRewardSettings({
      queueId: queue.id, expectedVersion: 1,
      settings: { uidMode: 'hidden' },
    });

    expect(await prisma.entry.findUnique({ where: { id: added.entry.id } })).toMatchObject({ uid: null });
    expect(await repository.listWaiting(queue.id)).toMatchObject([{ uid: null }]);
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ uidMode: 'hidden' });
    expect(await prisma.outbox.findUnique({ where: { id: notification.id } }))
      .toMatchObject({ status: 'cancelled', payload: {} });
  });

  it('updates operator queue settings without changing Twitch reward privacy', async () => {
    const slug = `settings-${randomUUID().slice(0, 8)}`;
    const alias = `${slug}-alt`;
    const queue = await repository.createQueue({ slug, aliases: [alias], title: 'Settings', cost: 1, uidMode: 'visible', showUidOnCall: true });
    const entry = await repository.addManualEntry({ queueId: queue.id, twitchUserId: `settings-user-${randomUUID()}`, userLogin: 'settings_user', displayName: 'Settings User', uid: '123456789' });
    const notification = await prisma.outbox.create({ data: {
      operationType: 'chat.call', entityType: 'entry', entityId: entry.entry.id,
      idempotencyKey: `settings-call-${randomUUID()}`, payload: { text: '123456789' }, entryId: entry.entry.id,
    } });
    const actorId = `operator-${randomUUID()}`;

    const updated = await repository.updateLocalQueueSettings({
      queueId: queue.id, expectedVersion: 1, actorId, origin: 'panel',
      settings: { callTimeoutMin: null, showUidOnCall: true, autoSwitchAccount: true },
    });

    expect(updated).toMatchObject({ aliases: [alias], version: 2, callTimeoutMin: null, uidMode: 'visible', showUidOnCall: true, autoSwitchAccount: true });
    expect(await prisma.entry.findUnique({ where: { id: entry.entry.id } })).toMatchObject({ uid: '123456789' });
    expect(await prisma.outbox.findUnique({ where: { id: notification.id } })).toMatchObject({ status: 'pending', payload: { text: '123456789' } });
    expect(await prisma.auditLog.findFirst({ where: { queueId: queue.id, event: 'queue.settings_updated' } }))
      .toMatchObject({ actorId, origin: 'panel', safeDetail: { updatedFields: expect.arrayContaining(['callTimeoutMin', 'autoSwitchAccount']) } });
    await expect(repository.updateLocalQueueSettings({ queueId: queue.id, expectedVersion: 1, settings: { callTimeoutMin: 5 } }))
      .rejects.toMatchObject({ code: 'STALE_QUEUE_VERSION' });
  });

  it('rejects UID visibility changes through the local-only settings path', async () => {
    const queue = await repository.createQueue({ slug: `local-${randomUUID().slice(0, 8)}`, title: 'Local settings', cost: 1, uidMode: 'visible' });
    await expect(repository.updateLocalQueueSettings({ queueId: queue.id, expectedVersion: 1, settings: { uidMode: 'hidden' } }))
      .rejects.toMatchObject({ code: 'INVALID_LOCAL_QUEUE_SETTING' });
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).toMatchObject({ uidMode: 'visible', version: 1 });
  });

  it('applies entry transitions, audit, and waiting renumbering inside PostgreSQL transactions', async () => {
    const queue = await repository.createQueue({
      slug: `transition-${randomUUID().slice(0, 8)}`, title: 'Transition', cost: 1,
      refundIfRemovedWhileCalled: false, refundOnNoShow: true, refundIfViewerLeavesCalled: false,
    });
    const first = await repository.addManualEntry({ queueId: queue.id, twitchUserId: 'first', userLogin: 'first', displayName: 'First' });
    const second = await repository.addManualEntry({ queueId: queue.id, twitchUserId: 'second', userLogin: 'second', displayName: 'Second' });

    const called = await queueService.transitionEntry({
      entryId: first.entry.id, to: 'called', origin: 'panel', actorId: 'broadcaster', reason: 'operator_call',
    });
    expect(called).toMatchObject({ status: 'called', position: null });
    expect(await repository.listWaiting(queue.id)).toMatchObject([{ id: second.entry.id, position: 1 }]);

    const started = await queueService.transitionEntry({
      entryId: first.entry.id, to: 'in_progress', origin: 'panel', actorId: 'broadcaster', reason: 'service_started',
    });
    expect(started.startedAt).toBeInstanceOf(Date);
    expect(started.callDeadlineAt).toBeNull();

    await expect(queueService.transitionEntry({
      entryId: first.entry.id, to: 'no_show', origin: 'timer', actorId: null, reason: 'timeout',
    })).rejects.toMatchObject({ code: 'INVALID_ENTRY_TRANSITION' });
    expect(await prisma.entry.findUnique({ where: { id: first.entry.id } })).toMatchObject({ status: 'in_progress' });
    const audit = await prisma.auditLog.findMany({ where: { entryId: first.entry.id, event: 'entry.transitioned' }, orderBy: { createdAt: 'asc' } });
    expect(audit).toHaveLength(2);
    expect(audit[0]).toMatchObject({
      origin: 'panel', actorId: 'broadcaster', previousState: 'waiting', nextState: 'called', reason: 'operator_call',
      safeDetail: { financialDecision: 'no_operation', policySnapshot: { refundIfRemovedWhileCalled: false } },
    });
    expect(audit[1]).toMatchObject({
      origin: 'panel', actorId: 'broadcaster', previousState: 'called', nextState: 'in_progress', reason: 'service_started',
    });
    expect(await prisma.outbox.count({ where: { entryId: first.entry.id } })).toBe(0);
  });

  it('commits a redemption terminal transition, audit, and one financial outbox intent atomically', async () => {
    const queue = await repository.createQueue({ slug: `outbox-${randomUUID().slice(0, 8)}`, title: 'Outbox', cost: 1 });
    const redemptionId = `financial-${randomUUID()}`;
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer',
      redeemedAt: new Date(), queueId: queue.id,
    } });
    const entry = await prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: 'viewer', userLogin: 'viewer', displayName: 'Viewer',
      source: 'redemption', redemptionId, status: 'waiting', position: 1,
    } });

    const transition = await queueService.transitionEntry({
      entryId: entry.id, to: 'removed', origin: 'panel', actorId: 'broadcaster', reason: 'operator_removed',
    });

    expect(transition).toMatchObject({ status: 'removed', financialDecision: 'request_cancel' });
    expect(await prisma.outbox.findMany({ where: { redemptionId } })).toMatchObject([{
      operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId,
      idempotencyKey: `financial:${redemptionId}`, status: 'pending', payload: {},
    }]);
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({
      expectedStatus: 'CANCELED', syncStatus: 'pending',
    });
    expect(await prisma.auditLog.count({ where: { entryId: entry.id, event: 'entry.transitioned' } })).toBe(1);
    expect(await prisma.outbox.count({ where: { redemptionId } })).toBe(1);
  });

  it('clears a confirmed snapshot atomically and requests cancellation regardless of called-state policy', async () => {
    const queue = await repository.createQueue({ slug: `clear-${randomUUID().slice(0, 8)}`, title: 'Clear', cost: 1, refundIfRemovedWhileCalled: false });
    const redemptionId = `clear-redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', redeemedAt: new Date(), queueId: queue.id } });
    const waiting = await prisma.entry.create({ data: { queueId: queue.id, twitchUserId: 'viewer-a', userLogin: 'viewer-a', displayName: 'Viewer A', source: 'redemption', redemptionId, status: 'waiting', position: 1 } });
    const called = await prisma.entry.create({ data: { queueId: queue.id, twitchUserId: 'viewer-b', userLogin: 'viewer-b', displayName: 'Viewer B', source: 'manual', status: 'called', position: null } });
    const snapshot = [waiting, called].map(({ id, version, status, source, redemptionId: idRedemption }) => ({ id, version, status, source, redemptionId: idRedemption }));
    const cleared = await queueService.clearActiveEntries({ queueId: queue.id, snapshot, actorId: 'operator', origin: 'panel' });
    expect(cleared).toMatchObject({ status: 'cleared', count: 2, refundsRequested: 1 });
    expect(await prisma.entry.findMany({ where: { id: { in: [waiting.id, called.id] } }, orderBy: { id: 'asc' } })).toMatchObject([{ status: 'removed', terminalReason: 'queue_cleared' }, { status: 'removed', terminalReason: 'queue_cleared' }]);
    expect(await prisma.outbox.count({ where: { redemptionId, operationType: 'redemption.cancel' } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { queueId: queue.id, reason: 'queue_cleared' } })).toBe(2);
  });

  it('leases pending financial work once and recovers it after the lease expires', async () => {
    const drainNow = new Date();
    let pendingTask = await repository.claimNext({ now: drainNow, leaseMs: 30_000 });
    while (pendingTask) pendingTask = await repository.claimNext({ now: drainNow, leaseMs: 30_000 });
    const queue = await repository.createQueue({ slug: `lease-${randomUUID().slice(0, 8)}`, title: 'Lease', cost: 1 });
    const redemptionId = `lease-redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer',
      redeemedAt: new Date(), queueId: queue.id,
    } });
    const entry = await prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: 'lease-viewer', userLogin: 'viewer', displayName: 'Viewer',
      source: 'redemption', redemptionId, status: 'waiting', position: 1,
    } });
    await queueService.transitionEntry({ entryId: entry.id, to: 'removed', reason: 'operator_removed' });
    expect(await prisma.outbox.count({ where: { redemptionId } })).toBe(1);

    const now = new Date();
    const [first, second] = await Promise.all([
      repository.claimNext({ now, leaseMs: 30_000 }),
      repository.claimNext({ now, leaseMs: 30_000 }),
    ]);
    const initialLease = first ?? second;
    expect(Number(Boolean(first)) + Number(Boolean(second))).toBe(1);
    expect(initialLease).toMatchObject({ redemptionId, status: 'processing', attempts: 1 });
    expect(initialLease.leaseToken).toMatch(/^[0-9a-f-]{36}$/i);

    await prisma.outbox.update({ where: { id: initialLease.id }, data: { leaseUntil: new Date(now.getTime() - 1) } });
    const recovered = await repository.claimNext({ now, leaseMs: 30_000 });
    expect(recovered).toMatchObject({ id: initialLease.id, redemptionId, status: 'processing', attempts: 2 });
    expect(recovered.leaseToken).not.toBe(initialLease.leaseToken);
    expect(await repository.confirm(initialLease.id, 'CANCELED', initialLease.leaseToken)).toBe(false);
    expect(await prisma.outbox.findUnique({ where: { id: initialLease.id } })).toMatchObject({ status: 'processing', attempts: 2 });
    expect(await repository.confirm(recovered.id, 'CANCELED', recovered.leaseToken)).toBe(true);
    expect(await prisma.outbox.findUnique({ where: { id: recovered.id } })).toMatchObject({ status: 'confirmed' });
  });

  it('persists a rejected redemption cancellation without an entry for recovery after restart', async () => {
    const redemptionId = `rejected-${randomUUID()}`;
    const result = await repository.recordRejectedRedemption({
      redemptionId, broadcasterId: 'broadcaster', rewardId: 'managed-reward', userId: 'viewer',
      redeemedAt: new Date(), reason: 'invalid_uid',
    });

    expect(result).toMatchObject({ status: 'cancellation_pending', redemptionId });
    expect(await prisma.entry.count({ where: { redemptionId } })).toBe(0);
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({
      remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'pending', rejectionReason: 'invalid_uid',
    });
    expect(await prisma.outbox.findMany({ where: { redemptionId } })).toMatchObject([{
      idempotencyKey: `financial:${redemptionId}`, operationType: 'redemption.cancel', status: 'pending', payload: {},
    }]);

    const duplicate = await repository.recordRejectedRedemption({
      redemptionId, broadcasterId: 'broadcaster', rewardId: 'managed-reward', userId: 'viewer',
      redeemedAt: new Date(), reason: 'invalid_uid',
    });
    expect(duplicate).toEqual({ status: 'already_recorded', redemptionId });
    expect(await prisma.outbox.count({ where: { redemptionId } })).toBe(1);
  });

  it('stores Twitch secrets and tokens privately while exposing only connection metadata', async () => {
    const saved = await credentialRepository.saveValidatedApplication({ clientId: 'client-private', clientSecret: 'secret-1' });
    expect(saved).toEqual({ clientId: 'client-private', secretConfigured: true, broadcasterId: null });
    await credentialRepository.storeTokens({
      clientId: 'client-private', broadcasterId: 'channel-1', accessToken: 'access-1', refreshToken: 'refresh-1',
      scopes: ['channel:manage:redemptions', 'user:read:chat', 'user:write:chat'], expiresIn: 3600, obtainmentTimestamp: Date.now(),
    });

    expect(await credentialRepository.getPublicStatus()).toEqual({
      clientId: 'client-private', secretConfigured: true, connected: true, broadcasterId: 'channel-1',
      scopes: ['channel:manage:redemptions', 'user:read:chat', 'user:write:chat'],
    });
    expect(JSON.stringify(await credentialRepository.getPublicStatus())).not.toMatch(/secret-1|access-1|refresh-1/);
    expect(await prisma.oAuthCredential.findUnique({ where: { clientId: 'client-private' } })).toMatchObject({
      clientSecret: 'secret-1', accessToken: 'access-1', refreshToken: 'refresh-1', broadcasterId: 'channel-1',
    });
  });

  it('commits staged OAuth policy work atomically with the replacement token', async () => {
    let priorCredential = await credentialRepository.getAuthRecord();
    const createdCredentialForTest = !priorCredential;
    const clientId = priorCredential?.clientId ?? 'atomic-oauth-client';
    if (!priorCredential) {
      await credentialRepository.saveValidatedApplication({ clientId, clientSecret: 'atomic-secret' });
      priorCredential = await credentialRepository.getAuthRecord();
    }
    const broadcasterId = priorCredential.broadcasterId ?? '123456';
    const priorPolicies = await prisma.setting.findUnique({ where: { key: 'chat_command_policies' } });
    const currentPolicy = await repository.getCommandPolicyState();
    try {
      await expect(credentialRepository.storeTokens({
        clientId, broadcasterId, accessToken: 'staged-success', refreshToken: 'staged-success-refresh',
        scopes: ['user:read:chat', 'moderator:read:followers'], expiresIn: 3600, obtainmentTimestamp: Date.now(),
        authorizationContext: { kind: 'follower_policy', expectedVersion: currentPolicy.version },
        commitAdditional: (tx) => repository.updateCommandPoliciesInTransaction(tx, {
          expectedVersion: currentPolicy.version,
          policies: { 'queue:lista': { minimumRole: 'follower' } },
          actorId: 'oauth-atomic-session', origin: 'oauth_follower_consent',
        }),
      })).resolves.toBeTruthy();
      await expect(repository.getCommandPolicyState()).resolves.toMatchObject({
        version: currentPolicy.version + 1,
        policies: { 'queue:lista': { minimumRole: 'follower' } },
      });
      await expect(prisma.oAuthCredential.findUnique({ where: { clientId } }))
        .resolves.toMatchObject({ accessToken: 'staged-success', refreshToken: 'staged-success-refresh', scopes: ['user:read:chat', 'moderator:read:followers'] });

      await expect(credentialRepository.storeTokens({
        clientId, broadcasterId, accessToken: 'staged-stale', refreshToken: 'staged-stale-refresh',
        scopes: ['user:read:chat'], expiresIn: 3600, obtainmentTimestamp: Date.now(),
        commitAdditional: (tx) => repository.updateCommandPoliciesInTransaction(tx, {
          expectedVersion: currentPolicy.version,
          policies: { 'queue:posicao': { minimumRole: 'subscriber' } },
          actorId: 'oauth-stale-session', origin: 'oauth_follower_consent',
        }),
      })).rejects.toMatchObject({ code: 'COMMAND_POLICY_VERSION_CONFLICT' });
      await expect(prisma.oAuthCredential.findUnique({ where: { clientId } }))
        .resolves.toMatchObject({ accessToken: 'staged-success', refreshToken: 'staged-success-refresh' });
      await expect(repository.getCommandPolicyState()).resolves.toMatchObject({ version: currentPolicy.version + 1 });
    } finally {
      if (priorPolicies) await prisma.setting.upsert({ where: { key: priorPolicies.key }, create: priorPolicies, update: { value: priorPolicies.value } });
      else await prisma.setting.deleteMany({ where: { key: 'chat_command_policies' } });
      if (createdCredentialForTest) await prisma.oAuthCredential.delete({ where: { clientId } });
      else if (priorCredential.accessToken && priorCredential.refreshToken) await credentialRepository.storeTokens({
        clientId, broadcasterId, accessToken: priorCredential.accessToken, refreshToken: priorCredential.refreshToken,
        scopes: priorCredential.scopes, expiresIn: priorCredential.tokenExpiresAt ? Math.max(0, (priorCredential.tokenExpiresAt.getTime() - Date.now()) / 1000) : undefined,
        obtainmentTimestamp: Date.now(),
      });
      else await prisma.oAuthCredential.update({ where: { clientId }, data: {
        broadcasterId: priorCredential.broadcasterId, accessToken: null, refreshToken: null,
        scopes: priorCredential.scopes, tokenExpiresAt: priorCredential.tokenExpiresAt, authStatus: priorCredential.authStatus,
      } });
    }
  });

  it('stores scope-only consent exactly and rejects stale OAuth callbacks without changing policy state', async () => {
    const priorCredential = await credentialRepository.getAuthRecord();
    const createdCredentialForTest = !priorCredential;
    const clientId = priorCredential?.clientId ?? `oauth-scope-${randomUUID()}`;
    const broadcasterId = priorCredential?.broadcasterId ?? 'scope-test-channel';
    const policyRecordBefore = await prisma.setting.findUnique({ where: { key: 'chat_command_policies' } });
    const policyStateBefore = await repository.getCommandPolicyState();
    const policyAuditsBefore = await prisma.auditLog.count({ where: { event: 'command.policies_updated' } });
    try {
      if (!priorCredential) await credentialRepository.saveValidatedApplication({ clientId, clientSecret: 'scope-test-secret' });
      const generationBeforeConsent = await credentialRepository.getAuthRecord();
      const expectedCredentialFingerprint = createCredentialFingerprint(generationBeforeConsent);
      const grantedScopes = ['channel:manage:redemptions', 'user:read:chat', 'user:write:chat', 'moderator:read:followers'];

      await credentialRepository.storeTokens({
        clientId, broadcasterId, accessToken: 'scope-consent-access', refreshToken: 'scope-consent-refresh',
        scopes: grantedScopes, expiresIn: 3600, obtainmentTimestamp: Date.now(), expectedCredentialFingerprint,
      });

      const afterConsent = await credentialRepository.getAuthRecord();
      expect(afterConsent).toMatchObject({
        accessToken: 'scope-consent-access', refreshToken: 'scope-consent-refresh', scopes: grantedScopes,
      });
      expect(await repository.getCommandPolicyState()).toEqual(policyStateBefore);
      expect(await prisma.setting.findUnique({ where: { key: 'chat_command_policies' } })).toEqual(policyRecordBefore);
      expect(await prisma.auditLog.count({ where: { event: 'command.policies_updated' } })).toBe(policyAuditsBefore);

      await expect(credentialRepository.storeTokens({
        clientId, broadcasterId, accessToken: 'stale-policy-access', refreshToken: 'stale-policy-refresh',
        scopes: ['channel:manage:redemptions', 'user:read:chat', 'user:write:chat'],
        expiresIn: 3600, obtainmentTimestamp: Date.now(), expectedCredentialFingerprint,
        commitAdditional: (tx) => repository.updateCommandPoliciesInTransaction(tx, {
          expectedVersion: policyStateBefore.version,
          policies: { 'queue:lista': { minimumRole: 'subscriber' } },
          actorId: 'stale-oauth-callback', origin: 'oauth_follower_consent',
        }),
      })).rejects.toMatchObject({ code: 'OAUTH_CREDENTIAL_STALE' });

      const afterStaleCallback = await credentialRepository.getAuthRecord();
      expect(afterStaleCallback).toMatchObject({
        accessToken: 'scope-consent-access', refreshToken: 'scope-consent-refresh', scopes: grantedScopes,
      });
      expect(await repository.getCommandPolicyState()).toEqual(policyStateBefore);
      expect(await prisma.auditLog.count({ where: { event: 'command.policies_updated' } })).toBe(policyAuditsBefore);
    } finally {
      if (policyRecordBefore) await prisma.setting.upsert({ where: { key: policyRecordBefore.key }, create: policyRecordBefore, update: { value: policyRecordBefore.value } });
      else await prisma.setting.deleteMany({ where: { key: 'chat_command_policies' } });
      if (createdCredentialForTest) await prisma.oAuthCredential.deleteMany({ where: { clientId } });
      else await prisma.oAuthCredential.update({ where: { clientId }, data: {
        clientSecret: priorCredential.clientSecret, broadcasterId: priorCredential.broadcasterId,
        accessToken: priorCredential.accessToken, refreshToken: priorCredential.refreshToken,
        scopes: priorCredential.scopes, tokenExpiresAt: priorCredential.tokenExpiresAt,
        authStatus: priorCredential.authStatus, updatedAt: priorCredential.updatedAt,
      } });
    }
  });

  it('allows only one of two concurrent callbacks based on the same credential snapshot', async () => {
    const priorCredential = await credentialRepository.getAuthRecord();
    const createdCredentialForTest = !priorCredential;
    const clientId = priorCredential?.clientId ?? `oauth-cas-${randomUUID()}`;
    const broadcasterId = priorCredential?.broadcasterId ?? 'oauth-cas-channel';
    try {
      if (!priorCredential) await credentialRepository.saveValidatedApplication({ clientId, clientSecret: 'oauth-cas-secret' });
      const initialRecord = await credentialRepository.getAuthRecord();
      const expectedCredentialFingerprint = createCredentialFingerprint(initialRecord);
      const attempts = [
        { accessToken: 'oauth-cas-first', refreshToken: 'oauth-cas-first-refresh', scopes: ['user:read:chat'] },
        { accessToken: 'oauth-cas-second', refreshToken: 'oauth-cas-second-refresh', scopes: ['user:write:chat', 'moderator:read:followers'] },
      ];
      const outcomes = await Promise.allSettled(attempts.map((tokens) => credentialRepository.storeTokens({
        clientId, broadcasterId, ...tokens, expiresIn: 3600, obtainmentTimestamp: Date.now(), expectedCredentialFingerprint,
      })));

      expect(outcomes.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
      expect(outcomes.filter(({ status, reason }) => status === 'rejected' && reason?.code === 'OAUTH_CREDENTIAL_STALE')).toHaveLength(1);
      const current = await credentialRepository.getAuthRecord();
      const winner = attempts.find(({ accessToken }) => accessToken === current.accessToken);
      expect(winner).toBeDefined();
      expect(current.scopes).toEqual(winner.scopes);
    } finally {
      if (createdCredentialForTest) await prisma.oAuthCredential.deleteMany({ where: { clientId } });
      else await prisma.oAuthCredential.update({ where: { clientId }, data: {
        broadcasterId: priorCredential.broadcasterId, accessToken: priorCredential.accessToken, refreshToken: priorCredential.refreshToken,
        scopes: priorCredential.scopes, tokenExpiresAt: priorCredential.tokenExpiresAt, authStatus: priorCredential.authStatus,
        updatedAt: priorCredential.updatedAt,
      } });
    }
  });

  it('allows same-app secret rotation but locks app/channel switching when product data exists', async () => {
    const current = await credentialRepository.getAuthRecord();
    const clientId = current?.clientId ?? 'bound-client';
    const broadcasterId = current?.broadcasterId ?? 'bound-channel';
    await credentialRepository.saveValidatedApplication({ clientId, clientSecret: 'old-secret' });
    await credentialRepository.storeTokens({
      clientId, broadcasterId, accessToken: 'access', refreshToken: 'refresh',
      scopes: [], expiresIn: 3600, obtainmentTimestamp: Date.now(),
    });
    const queue = await repository.createQueue({ slug: `binding-${randomUUID().slice(0, 8)}`, title: 'Binding', cost: 1 });

    expect(await credentialRepository.saveValidatedApplication({ clientId, clientSecret: 'new-secret' }))
      .toMatchObject({ clientId, secretConfigured: true, broadcasterId });
    await expect(credentialRepository.saveValidatedApplication({ clientId: 'other-client', clientSecret: 'another-secret' }))
      .rejects.toMatchObject({ code: 'CHANNEL_BINDING_LOCKED' });
    await expect(credentialRepository.bindChannel({ clientId, broadcasterId: 'other-channel' }))
      .rejects.toMatchObject({ code: 'CHANNEL_BINDING_LOCKED' });
    expect(await prisma.queue.findUnique({ where: { id: queue.id } })).not.toBeNull();
    expect(await prisma.oAuthCredential.findUnique({ where: { clientId } }))
      .toMatchObject({ clientSecret: 'new-secret', broadcasterId });
  });

  it('imports only valid unfulfilled redemptions and never persists hidden or rejected input', async () => {
    const queue = await repository.createQueue({
      slug: `import-${randomUUID().slice(0, 8)}`, title: 'Import', cost: 1, isOpen: true, rewardId: `managed-${randomUUID()}`,
    });
    const event = {
      id: `valid-${randomUUID()}`, broadcasterId: 'broadcaster', rewardId: queue.rewardId, userId: 'viewer-1',
      userLogin: 'Viewer', displayName: 'Viewer', userInput: 'login-secret 123456789',
      status: 'UNFULFILLED', redeemedAt: new Date(),
    };
    const imported = await repository.importRedemption(event);
    expect(imported).toMatchObject({ status: 'added', position: 1 });
    expect(await prisma.entry.findUnique({ where: { redemptionId: event.id } })).toMatchObject({
      source: 'redemption', status: 'waiting', uid: null, userLogin: 'viewer',
    });
    expect(await prisma.redemption.findUnique({ where: { redemptionId: event.id } })).toMatchObject({ syncStatus: 'observed' });
    expect(await repository.importRedemption(event)).toEqual({ status: 'already_recorded', redemptionId: event.id });
    expect(await prisma.entry.count({ where: { redemptionId: event.id } })).toBe(1);
    const privateRows = JSON.stringify(await prisma.auditLog.findMany({ where: { redemptionId: event.id } }));
    expect(privateRows).not.toContain('login-secret');
    expect(privateRows).not.toContain('123456789');
  });

  it('stores a visible valid UID but requests cancellation for invalid UID or closed queues', async () => {
    const visibleQueue = await repository.createQueue({
      slug: `visible-${randomUUID().slice(0, 8)}`, title: 'Visible', cost: 1, isOpen: true, uidMode: 'visible', rewardId: `visible-reward-${randomUUID()}`,
    });
    const visibleEvent = {
      id: `uid-valid-${randomUUID()}`, broadcasterId: 'broadcaster', rewardId: visibleQueue.rewardId, userId: 'uid-user',
      userLogin: 'uiduser', displayName: 'UID user', userInput: ' 123456789 ', status: 'unfulfilled', redeemedAt: new Date(),
    };
    expect(await repository.importRedemption(visibleEvent)).toMatchObject({ status: 'added', position: 1 });
    expect(await prisma.entry.findUnique({ where: { redemptionId: visibleEvent.id } })).toMatchObject({ uid: '123456789' });

    const invalidEvent = { ...visibleEvent, id: `uid-invalid-${randomUUID()}`, userInput: 'password 123456789' };
    expect(await repository.importRedemption(invalidEvent)).toMatchObject({ status: 'cancellation_pending', reason: 'invalid_uid' });
    expect(await prisma.entry.findUnique({ where: { redemptionId: invalidEvent.id } })).toBeNull();
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${invalidEvent.id}` } })).toMatchObject({ status: 'pending' });
    const persistedRejection = JSON.stringify(await prisma.redemption.findUnique({ where: { redemptionId: invalidEvent.id } }));
    expect(persistedRejection).not.toContain('password');

    const closedQueue = await repository.createQueue({
      slug: `not-open-${randomUUID().slice(0, 8)}`, title: 'Closed', cost: 1, isOpen: false, rewardId: `closed-reward-${randomUUID()}`,
    });
    const closedEvent = { ...visibleEvent, id: `closed-${randomUUID()}`, rewardId: closedQueue.rewardId };
    expect(await repository.importRedemption(closedEvent)).toMatchObject({ status: 'cancellation_pending', reason: 'queue_closed' });
  });

  it('records a terminal update before add so a later add cannot become active', async () => {
    const queue = await repository.createQueue({
      slug: `early-terminal-${randomUUID().slice(0, 8)}`, title: 'Early terminal', cost: 1, rewardId: `early-${randomUUID()}`,
    });
    const id = `terminal-before-add-${randomUUID()}`;
    const terminal = {
      id, broadcasterId: 'broadcaster', rewardId: queue.rewardId, userId: 'viewer', userLogin: 'viewer',
      displayName: 'Viewer', status: 'FULFILLED', redeemedAt: new Date(),
    };
    expect(await repository.recordTerminalRedemption(terminal)).toEqual({ status: 'terminal_observed', redemptionId: id });
    expect(await repository.importRedemption({ ...terminal, userInput: '', status: 'UNFULFILLED' }))
      .toEqual({ status: 'already_recorded', redemptionId: id });
    expect(await prisma.entry.count({ where: { redemptionId: id } })).toBe(0);
    expect(await prisma.redemption.findUnique({ where: { redemptionId: id } })).toMatchObject({ remoteStatus: 'FULFILLED', syncStatus: 'confirmed' });
  });

  it('applies an external terminal update through the domain service without sending another point operation', async () => {
    const queue = await repository.createQueue({ slug: `external-${randomUUID().slice(0, 8)}`, title: 'External', cost: 1 });
    const redemptionId = `external-redemption-${randomUUID()}`;
    await prisma.redemption.create({ data: {
      redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', redeemedAt: new Date(), queueId: queue.id,
    } });
    const entry = await prisma.entry.create({ data: {
      queueId: queue.id, twitchUserId: 'external-viewer', userLogin: 'viewer', displayName: 'Viewer',
      source: 'redemption', redemptionId, status: 'waiting', position: 1,
    } });

    await queueService.transitionEntry({
      entryId: entry.id, to: 'completed', origin: 'external', reason: 'external_fulfillment', remoteStatus: 'FULFILLED',
    });

    expect(await prisma.entry.findUnique({ where: { id: entry.id } })).toMatchObject({ status: 'completed' });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ remoteStatus: 'FULFILLED', syncStatus: 'confirmed' });
    expect(await prisma.outbox.count({ where: { redemptionId } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { entryId: entry.id, event: 'entry.transitioned' } })).toBe(1);
  });

  it('resolves matching external financial state and records an opposing state as conflict', async () => {
    const queue = await repository.createQueue({ slug: `remote-intent-${randomUUID().slice(0, 8)}`, title: 'Remote intent', cost: 1 });
    const matchingId = `matching-${randomUUID()}`;
    const opposingId = `opposing-${randomUUID()}`;
    for (const [redemptionId, operationType] of [[matchingId, 'redemption.cancel'], [opposingId, 'redemption.cancel']]) {
      await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: redemptionId, queueId: queue.id, redeemedAt: new Date(), expectedStatus: 'CANCELED', syncStatus: 'pending' } });
      await prisma.outbox.create({ data: { operationType, entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, redemptionId, payload: {} } });
    }
    expect(await repository.recordExternalRedemptionState({ id: matchingId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: matchingId, status: 'CANCELED', redeemedAt: new Date() })).toMatchObject({ status: 'external_state_recorded' });
    expect(await repository.recordExternalRedemptionState({ id: opposingId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: opposingId, status: 'FULFILLED', redeemedAt: new Date() })).toMatchObject({ status: 'conflict' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${matchingId}` } })).toMatchObject({ status: 'confirmed' });
    expect(await prisma.outbox.findUnique({ where: { idempotencyKey: `financial:${opposingId}` } })).toMatchObject({ status: 'conflict' });
    expect(await prisma.redemption.findUnique({ where: { redemptionId: opposingId } })).toMatchObject({ remoteStatus: 'FULFILLED', expectedStatus: 'CANCELED', syncStatus: 'conflict' });
  });

  it('exposes sanitized financial operation status and allows only explicit manual retry of terminal uncertainty', async () => {
    const queue = await repository.createQueue({ slug: `operations-${randomUUID().slice(0, 8)}`, title: 'Operations', cost: 1 });
    const redemptionId = `operation-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', queueId: queue.id, redeemedAt: new Date(), expectedStatus: 'CANCELED', syncStatus: 'unknown' } });
    const task = await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, redemptionId, status: 'unknown', lastError: 'remote_history_unavailable', payload: {} } });
    expect((await repository.listFinancialOperations()).find(({ id }) => id === task.id)).toMatchObject({ id: task.id, status: 'unknown', lastError: 'remote_history_unavailable', redemptionId });
    expect(await repository.retryOutboxManually(task.id, { actorId: 'operator-123' })).toMatchObject({ count: 1 });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'pending', lastError: null });
  });

  it('records operator resolution of unknown financial state without claiming Twitch confirmation or retrying', async () => {
    const queue = await repository.createQueue({ slug: `resolve-${randomUUID().slice(0, 8)}`, title: 'Resolve', cost: 1 });
    const redemptionId = `resolve-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'unknown' } });
    const task = await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, redemptionId, status: 'unknown', lastError: 'remote_history_unavailable', payload: {} } });

    const result = await repository.resolveUnknownFinancialOperation(task.id, 'operator-123');

    expect(result).toMatchObject({ status: 'resolved_manual' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'resolved_manual', attempts: 0 });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'operator_resolved' });
    expect(await prisma.auditLog.findFirst({ where: { redemptionId, event: 'financial.operation_resolved_manually' } })).toMatchObject({ actorId: 'operator-123', origin: 'panel', previousState: 'unknown', nextState: 'resolved_manual', reason: 'operator_acknowledged_unknown', safeDetail: { remoteConfirmed: false, expectedStatus: 'CANCELED' } });
    expect(await repository.retryOutboxManually(task.id, { actorId: 'operator-123' })).toMatchObject({ count: 0 });
    const claimed = await repository.claimNext();
    expect(claimed?.id).not.toBe(task.id);
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'resolved_manual', attempts: 0 });
  });

  it('does not manually resolve a financial operation outside unknown state', async () => {
    const redemptionId = `resolve-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', redeemedAt: new Date(), expectedStatus: 'CANCELED', syncStatus: 'pending' } });
    const task = await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, redemptionId, status: 'pending', payload: {} } });

    const result = await repository.resolveUnknownFinancialOperation(task.id, 'operator-123');

    expect(result).toMatchObject({ status: 'not_unknown' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'pending' });
    expect(await prisma.auditLog.count({ where: { redemptionId, event: 'financial.operation_resolved_manually' } })).toBe(0);
  });

  it('applies a later Twitch terminal observation to a manually resolved operation', async () => {
    const queue = await repository.createQueue({ slug: `late-event-${randomUUID().slice(0, 8)}`, title: 'Late event', cost: 1 });
    const redemptionId = `late-event-${randomUUID()}`;
    await prisma.redemption.create({ data: { redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', queueId: queue.id, redeemedAt: new Date(), remoteStatus: 'UNFULFILLED', expectedStatus: 'CANCELED', syncStatus: 'operator_resolved' } });
    const task = await prisma.outbox.create({ data: { operationType: 'redemption.cancel', entityType: 'redemption', entityId: redemptionId, idempotencyKey: `financial:${redemptionId}`, redemptionId, status: 'resolved_manual', payload: {} } });

    const result = await repository.recordExternalRedemptionState({ id: redemptionId, broadcasterId: 'broadcaster', rewardId: 'reward', userId: 'viewer', redeemedAt: new Date(), status: 'CANCELED' });

    expect(result).toMatchObject({ status: 'external_state_recorded', redemptionId });
    expect(await prisma.redemption.findUnique({ where: { redemptionId } })).toMatchObject({ remoteStatus: 'CANCELED', expectedStatus: 'CANCELED', syncStatus: 'confirmed' });
    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'confirmed' });
  });

  it('serializes competing terminal transitions so only one decision is recorded', async () => {
    const queue = await repository.createQueue({ slug: `terminal-race-${randomUUID().slice(0, 8)}`, title: 'Terminal race', cost: 1 });
    const added = await repository.addManualEntry({ queueId: queue.id, twitchUserId: 'terminal-race-user', userLogin: 'terminal', displayName: 'Terminal' });
    await queueService.transitionEntry({ entryId: added.entry.id, to: 'called', origin: 'panel', reason: 'operator_call' });

    const outcomes = await Promise.allSettled([
      queueService.transitionEntry({ entryId: added.entry.id, to: 'completed', origin: 'panel', reason: 'service_completed' }),
      queueService.transitionEntry({ entryId: added.entry.id, to: 'removed', origin: 'panel', reason: 'operator_removed' }),
    ]);

    expect(outcomes.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter(({ status, reason }) => status === 'rejected' && reason.code === 'INVALID_ENTRY_TRANSITION')).toHaveLength(1);
    expect(await prisma.auditLog.count({ where: { entryId: added.entry.id, event: 'entry.transitioned' } })).toBe(2);
    expect(await prisma.entry.findUnique({ where: { id: added.entry.id } })).toMatchObject({
      status: expect.stringMatching(/^(completed|removed)$/), position: null,
    });
  });

  it('rolls back cancel verification to unknown while preserving payload evidence', async () => {
    const queue = await repository.createQueue({ slug: `rollback-cancel-${randomUUID().slice(0, 8)}`, title: 'Rollback cancel', cost: 1 });
    const task = await prisma.outbox.create({ data: {
      operationType: 'reward.delete', entityType: 'queue', entityId: queue.id,
      idempotencyKey: `queue:${queue.id}:reward.delete`, status: 'cancel_verification',
      payload: { requestMayHaveReachedTwitch: true, safeToDelete: true, marker: 'preserve' },
      leaseToken: randomUUID(), leaseUntil: new Date(Date.now() + 60_000),
    } });
    const rollback = await readFile(new URL('../../apps/api/prisma/migrations/20261014230000_outbox_deletion_cancel_verification/rollback.sql', import.meta.url), 'utf8');
    const statements = rollback.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n').split(';').map((statement) => statement.trim()).filter(Boolean);

    for (const statement of statements) await prisma.$executeRawUnsafe(statement);

    expect(await prisma.outbox.findUnique({ where: { id: task.id } })).toMatchObject({
      status: 'unknown', lastError: 'queue_deletion_cancel_verification_rolled_back',
      payload: { requestMayHaveReachedTwitch: true, safeToDelete: true, marker: 'preserve' }, leaseToken: null, leaseUntil: null,
    });
    await expect(prisma.outbox.update({ where: { id: task.id }, data: { status: 'cancel_verification' } })).rejects.toThrow();
  });
});
