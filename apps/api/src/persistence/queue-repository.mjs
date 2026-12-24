import { createHash, randomUUID } from 'node:crypto';
import { isDatabaseTimeout } from './database-errors.mjs';
import { findFinancialTask, loadStoredSettlementPolicy, recordFinancialIntent } from './financial-gate.mjs';
import { SETTLEMENT_ENFORCEMENT_ACTIVE, changedFields, policyDto, refusalFor } from '../domain/settlement-policy.mjs';
import { createChatNoticeStore, enqueueChatNotice } from './chat-notice-outbox.mjs';
import { createRefundListStore } from './refund-list-store.mjs';
import { createGroupDecisionStore } from './group-decision-store.mjs';
import { REFUND_ON_END_DELIVERED, SETTLEMENT_MODES, normalizeRefundGroups, refundGroupColumnsFor, refundGroupsOf } from '../domain/settlement-setting.mjs';
import { REFUSAL_NOTICE_KIND_BY_REASON } from '../domain/chat-notice-composer.mjs';
import { normalizeQueueKeys } from '../domain/queue-keys.mjs';
import { validateUidInput } from '../domain/uid.mjs';
import { CHAT_COMMANDS, COMMAND_POLICY_MINIMUM_ROLES } from '../commands/catalog.mjs';
import { matchesManagedRewardState } from '../twitch/reward-state.mjs';
import { FINANCIAL_MAX_ATTEMPTS, FINANCIAL_REASON_CLASSES, FINANCIAL_TERMINAL_REASON, cycleStartAttemptsOf, freshCycleStart } from '../outbox/financial-retry-policy.mjs';
import { QUEUE_DELETION_BLOCKED_BY_REVIEW, REWARD_AUTHORIZATION_REQUIRED, isResumableQueueDeletion } from '../outbox/queue-deletion-policy.mjs';
import { CANCELLABLE_DELETE_STATUSES, CANCELLABLE_PAUSE_STATUSES, decideQueueDeletionCancellation } from '../../../shared/panel/queue-action-state.mjs';

/** @typedef {Record<string, any>} PrismaClientLike */

const activeStatuses = ['waiting', 'called', 'in_progress'];
const unresolvedFinancialStatuses = ['pending', 'retry', 'processing', 'unknown', 'conflict', 'failed'];
const unresolvedDeletionStatuses = [...unresolvedFinancialStatuses, 'cancel_verification'];
const reviewableFinancialStatuses = ['unknown', 'conflict', 'failed'];
// OPS-31 P2 (O-10, owner decision 2026-11-17): a NEW queue starts with the join, service and state notices on and the
// reorder and points notices off (points stay off until P7 flips the default); the database default stays false,
// so existing queues keep every notice off.
const NEW_QUEUE_NOTICE_DEFAULTS = Object.freeze({ noticeJoined: true, noticeService: true, noticeState: true, noticeReordered: false, noticePoints: false });

function repositoryError(code, message) {
  return Object.assign(new Error(message), { code });
}

// FT-22: a call position is persisted/rendered only as an integer >= 1 (entries.position CHECK > 0).
function isCallPosition(value) {
  return Number.isInteger(value) && value >= 1;
}

function ensureQueueCanBeCalled(queue) {
  if (queue.queueMode === 'channel_points' && ['pending_pause', 'unknown', 'failed'].includes(queue.modeTransitionStatus)) {
    throw repositoryError('QUEUE_MODE_TRANSITION_PENDING', 'Queue calls are blocked while its reward is being paused for manual mode');
  }
}

function isUniqueConstraintError(error) {
  return Boolean(error && typeof error === 'object' && error.code === 'P2002');
}

async function lockQueue(tx, queueId) {
  await tx.$queryRaw`SELECT 1::int AS locked FROM (SELECT pg_advisory_xact_lock(hashtextextended(${queueId}, 0))) AS queue_lock`;
}

async function lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType }) {
  const where = { id: outboxId, status: 'processing', operationType: Array.isArray(operationType) ? { in: operationType } : operationType };
  if (leaseToken !== undefined) where.leaseToken = leaseToken;
  const candidate = await tx.outbox.findFirst({ where, select: { entityId: true } });
  if (!candidate?.entityId) return null;
  await lockQueue(tx, candidate.entityId);
  await tx.$queryRaw`SELECT id FROM outbox WHERE id = ${outboxId}::uuid FOR UPDATE`;
  const task = await tx.outbox.findFirst({ where: { ...where, entityId: candidate.entityId } });
  return task?.entityId === candidate.entityId ? task : null;
}

// OPS-22 FT-25 (DATA C2/C3): financial transitions are lease-guarded, locked and merge `payload` (never replace it).
const financialOperationTypes = ['redemption.cancel', 'redemption.fulfill'];
const manualRetryStatuses = ['unknown', 'conflict', 'failed'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function payloadObject(payload) {
  return payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
}

function safeAuditCode(code) {
  return typeof code === 'string' && /^[a-z][a-z0-9_]{1,63}$/.test(code) ? code : null;
}

/** Locks one processing financial task that still holds `leaseToken`; null when the lease was lost. */
async function lockProcessingFinancialTask(tx, outboxId, leaseToken) {
  if (!isUuid(outboxId) || !isUuid(leaseToken)) return null;
  const rows = await tx.$queryRaw`
    SELECT id FROM outbox
    WHERE id = ${outboxId}::uuid AND status = 'processing' AND lease_token = ${leaseToken}::uuid
      AND operation_type IN ('redemption.cancel', 'redemption.fulfill')
    FOR UPDATE`;
  if (!rows.length) return null;
  return tx.outbox.findFirst({ where: { id: outboxId, status: 'processing', leaseToken }, include: { redemption: { select: { redemptionId: true, queueId: true } } } });
}

async function lockCurrentAccount(tx) {
  await tx.$queryRaw`SELECT 1::int AS locked FROM (SELECT pg_advisory_xact_lock(1868787013, 1)) AS account_lock`;
}

async function applyAutomaticAccountSwitch(tx, { entry, actorId, origin = 'panel' }) {
  await lockCurrentAccount(tx);
  const accountSetting = await tx.setting.findUnique({ where: { key: 'account_state' } });
  const previousAccount = accountSetting?.value ?? { label: 'Streamer', source: 'default', ownerEntryId: null, defaultLabel: 'Streamer' };
  const nextAccount = { ...previousAccount, label: entry.displayName, source: 'queue_auto', ownerEntryId: entry.id };
  await tx.setting.upsert({ where: { key: 'account_state' }, create: { key: 'account_state', value: nextAccount }, update: { value: nextAccount } });
  await tx.auditLog.create({ data: {
    queueId: entry.queueId, entryId: entry.id, event: 'account.auto_switched', actorId, origin,
    previousState: previousAccount.label, nextState: nextAccount.label, reason: 'single_entry_called', safeDetail: { ownerEntryId: entry.id },
  } });
}

async function lockScopedOperation(tx, key) {
  await tx.$queryRaw`SELECT 1::int AS locked FROM (SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))) AS operation_lock`;
}

const convertedTombstoneCursorSettingKey = 'twitch_converted_tombstone_reconciliation_cursor';
const convertedTombstoneCursorLockKey = 'twitch_converted_tombstone_reconciliation_cursor_lock';
const rewardOperationTypes = ['reward.create', 'reward.update', 'reward.set_open', 'reward.delete'];
const localArchiveRemoteStatuses = ['pending', 'pending_create', 'create_unknown', 'create_failed', 'pending_open', 'pending_close', 'open_unknown', 'close_unknown', 'open_failed', 'close_failed', 'pending_update', 'update_unknown', 'update_failed', 'pending_delete', 'delete_pending', 'delete_unknown', 'delete_failed', 'failed', 'unknown', 'diverged'];
const localArchiveChallengeTtlMs = 5 * 60_000;

function parseConvertedTombstoneCursor(value, now) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || value.schemaVersion !== 1 || !Number.isInteger(value.revision) || value.revision < 0
      || !(value.lastId === null || (typeof value.lastId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.lastId)))) {
    return { schemaVersion: 1, revision: 0, lastId: null, leaseId: null, leaseUntil: null };
  }
  const leaseUntil = typeof value.leaseUntil === 'string' && Number.isFinite(Date.parse(value.leaseUntil)) ? value.leaseUntil : null;
  const leaseId = typeof value.leaseId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.leaseId) ? value.leaseId : null;
  return {
    schemaVersion: 1,
    revision: value.revision,
    lastId: value.lastId,
    leaseId: leaseUntil && leaseId && Date.parse(leaseUntil) > now.getTime() ? leaseId : null,
    leaseUntil: leaseUntil && leaseId && Date.parse(leaseUntil) > now.getTime() ? leaseUntil : null,
  };
}

// OPS-22 FT-36: tasks that "cancel deletion" may target, and the status a verification restores (T36-14: a legacy
// `cancel_verification` row without `payload.cancelVerification` restores to `unknown`, as the old failure path did).
const QUEUE_DELETION_CANCEL_TARGET_TYPES = ['reward.delete', 'reward.set_open'];
function cancelVerificationPreviousStatus(task) {
  const previous = payloadObject(task?.payload).cancelVerification?.previousStatus;
  const accepted = task?.operationType === 'reward.set_open' ? CANCELLABLE_PAUSE_STATUSES : CANCELLABLE_DELETE_STATUSES;
  return accepted.includes(previous) ? previous : 'unknown';
}

// Confirm and fail remove the key, so a later resume never reads a stale `previousStatus` (data-engineer (a) 1.ii).
function withoutCancelVerification(value) {
  const payload = { ...payloadObject(value) };
  delete payload.cancelVerification;
  return payload;
}

// OPS-31 P0 (DB-11, TS-20): every repository transaction runs through ONE wrapper that sets `lock_timeout` and
// `statement_timeout` with `SET LOCAL` semantics (`set_config(..., true)`: reset at COMMIT/ROLLBACK, never leaks to the
// pooled connection) and an explicit Prisma interactive-transaction timeout. Order: lock_timeout < statement_timeout <
// transaction timeout, so PostgreSQL fails first and the application sees a database error, not a client-side timeout
// over a statement that is still running. Never set at role or database level (migrations, dumps, workers).
export const DEFAULT_TRANSACTION_LIMITS = Object.freeze({ lockTimeoutMs: 2_000, statementTimeoutMs: 4_000, transactionTimeoutMs: 10_000 });

function resolveTransactionLimits(limits = {}) {
  const resolved = { ...DEFAULT_TRANSACTION_LIMITS, ...limits };
  const { lockTimeoutMs, statementTimeoutMs, transactionTimeoutMs } = resolved;
  if (![lockTimeoutMs, statementTimeoutMs, transactionTimeoutMs].every((value) => Number.isInteger(value) && value > 0)
      || !(lockTimeoutMs < statementTimeoutMs && statementTimeoutMs < transactionTimeoutMs)) {
    throw repositoryError('INVALID_TRANSACTION_LIMITS', 'Transaction limits must satisfy lock_timeout < statement_timeout < transaction timeout');
  }
  return Object.freeze(resolved);
}

function createTransactionRunner(prisma, limits) {
  return async function transact(callback, { transactionTimeoutMs = limits.transactionTimeoutMs } = {}) {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT set_config('lock_timeout', ${`${limits.lockTimeoutMs}ms`}, true) AS lock_timeout, set_config('statement_timeout', ${`${limits.statementTimeoutMs}ms`}, true) AS statement_timeout`;
        return callback(tx);
      }, { timeout: transactionTimeoutMs, maxWait: limits.transactionTimeoutMs });
    } catch (error) {
      // 55P03 (lock_not_available) and 57014 (query_canceled): a retryable condition. The original error is dropped on purpose:
      // its message can carry SQL or object names that must never reach a response (the caller adds a referenceId).
      if (isDatabaseTimeout(error)) throw Object.assign(repositoryError('DATABASE_TIMEOUT', 'The database did not answer in time'), { retryable: true });
      throw error;
    }
  };
}

/**
 * OPS-31 P5b (AC 38, O-7): the number of redemptions waiting for a decision, for ALL queues in ONE grouped query (the count
 * does not grow with the number of queues). `held_for_service` is not a decision and is not counted. Returns `null` when the
 * count cannot be read, so the field is omitted and the panel shows nothing (unknown), never a false 0.
 * @returns {Promise<Map<string, {awaitingChoice: number, checkGroup: number}> | null>}
 */
async function loadPendingDecisionCounts(client, queueIds) {
  if (queueIds.length === 0) return new Map();
  try {
    const rows = await client.redemption.groupBy({
      by: ['queueId', 'settlementState'],
      where: { queueId: { in: queueIds }, settlementState: { in: ['awaiting_choice', 'check_group'] } },
      _count: { _all: true },
    });
    const counts = new Map();
    for (const row of rows) {
      const entry = counts.get(row.queueId) ?? { awaitingChoice: 0, checkGroup: 0 };
      if (row.settlementState === 'awaiting_choice') entry.awaitingChoice = row._count._all;
      else if (row.settlementState === 'check_group') entry.checkGroup = row._count._all;
      counts.set(row.queueId, entry);
    }
    return counts;
  } catch {
    return null;
  }
}

function pendingDecisionsOf(counts, queueId) {
  const { awaitingChoice, checkGroup } = counts.get(queueId) ?? { awaitingChoice: 0, checkGroup: 0 };
  return { awaitingChoice, checkGroup, total: awaitingChoice + checkGroup };
}

/** OPS-31 K72-01b: the most recent absent people the operator list shows per queue (the rest stay in the history, read-only). */
const ABSENT_LIST_LIMIT = 20;

/**
 * OPS-31 K72-01b: absent (`no_show`) people per queue for the operator list: one grouped count for every queue, then one bounded page
 * (newest first, `take` 20, served by the (queue_id, status) prefix of the existing entries index) only for queues that have any.
 * Unreadable -> `null` so the field is omitted (unknown), never a false 0, and the projection still works.
 * @returns {Promise<Map<string, {total: number, entries: Array<Record<string, any>>}> | null>}
 */
async function loadAbsentGroups(client, queueIds) {
  if (queueIds.length === 0) return new Map();
  try {
    const rows = await client.entry.groupBy({
      by: ['queueId'],
      where: { queueId: { in: queueIds }, status: 'no_show' },
      _count: { _all: true },
    });
    const groups = new Map(queueIds.map((id) => [id, { total: 0, entries: [] }]));
    await Promise.all(rows.map(async (row) => {
      const entries = await client.entry.findMany({
        where: { queueId: row.queueId, status: 'no_show' },
        select: { id: true, userLogin: true, displayName: true, version: true, finishedAt: true },
        orderBy: [{ finishedAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
        take: ABSENT_LIST_LIMIT,
      });
      groups.set(row.queueId, { total: row._count._all, entries });
    }));
    return groups;
  } catch {
    return null;
  }
}

async function withQueueTransaction(transact, queueId, callback) {
  return transact(async (tx) => {
    await lockQueue(tx, queueId);
    return callback(tx);
  });
}

async function renumberWaitingEntries(tx, queueId) {
  const waiting = await tx.entry.findMany({
    where: { queueId, status: 'waiting' },
    orderBy: [{ priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
  });
  await Promise.all(waiting.map(({ id }, index) => tx.entry.update({
    where: { id },
    data: { position: index + 1 },
  })));
}

const CANONICAL_WAITING_ORDER = [{ priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }];
const ACTIVE_ENTRY_STATUSES = ['waiting', 'called', 'in_progress'];

/** OPS-31 P3 (G-8, G-9): stable codes for the optimistic version and the restore refusal; the body carries no internal data. */
function staleEntryVersionError(currentVersion) {
  return Object.assign(repositoryError('ENTRY_VERSION_STALE', 'Entry changed since it was loaded'), { currentVersion });
}

function restoreNotAllowedError(reason) {
  return Object.assign(repositoryError('ENTRY_RESTORE_NOT_ALLOWED', 'Entry cannot be restored'), { reason });
}

/**
 * OPS-31 P3 (design 5): an entry that returns to `waiting` (skip of a called entry, restore of an absent one) goes right
 * into the second place of its OWN lane (UX Q8; lane-relative rule, UX review P3): a default entry never crosses the
 * priority lane and, with priority entries waiting, lands behind the first default one; a priority entry goes second of the priority lane.
 * Renumbers every waiting entry and returns the position of the returning one.
 */
async function placeReturningEntry(tx, queueId, entry, entryData) {
  const others = await tx.entry.findMany({ where: { queueId, status: 'waiting', id: { not: entry.id } }, orderBy: CANONICAL_WAITING_ORDER, select: { id: true, priorityClass: true } });
  const priorityCount = others.filter(({ priorityClass }) => priorityClass === 'priority').length;
  const index = entry.priorityClass === 'priority' ? Math.min(1, priorityCount) : Math.min(others.length, priorityCount + 1);
  const ordered = [...others.map(({ id }) => id)];
  ordered.splice(index, 0, entry.id);
  await Promise.all(ordered.map((id, position) => (id === entry.id
    ? tx.entry.update({ where: { id }, data: { ...entryData, position: position + 1 } })
    : tx.entry.update({ where: { id }, data: { position: position + 1 } }))));
  return index + 1;
}

async function assertEntryRestorable(tx, entry) {
  const other = await tx.entry.findFirst({ where: { queueId: entry.queueId, twitchUserId: entry.twitchUserId, id: { not: entry.id }, status: { in: ACTIVE_ENTRY_STATUSES } }, select: { id: true } });
  if (other) throw restoreNotAllowedError('other_active_entry');
  if (!entry.redemptionId) return;
  // AC 29: a terminal money operation (recorded intent, or a remote state that is no longer open) cannot be walked back.
  const redemption = await tx.redemption.findUnique({ where: { redemptionId: entry.redemptionId }, select: { expectedStatus: true, remoteStatus: true } });
  if (redemption && (redemption.expectedStatus !== null || redemption.remoteStatus !== 'UNFULFILLED')) throw restoreNotAllowedError('intent_recorded');
}

async function enqueueRewardDeleteIntent(tx, queueId, now) {
  const idempotencyKey = `queue:${queueId}:reward.delete`;
  const previous = await tx.outbox.findUnique({ where: { idempotencyKey } });
  if (previous?.status === 'cancelled' && previous.lastError === 'queue_deletion_cancelled_by_operator') {
    const payload = previous.payload && typeof previous.payload === 'object' && !Array.isArray(previous.payload) ? previous.payload : {};
    await tx.outbox.update({ where: { id: previous.id }, data: {
      status: 'pending', nextAttemptAt: now, lastError: null, leaseToken: null, leaseUntil: null,
      payload: {
        ...payload,
        previousCancelledAttempt: {
          requestMayHaveReachedTwitch: payload.requestMayHaveReachedTwitch === true,
          safeToDelete: payload.safeToDelete === true,
          attempts: previous.attempts,
          cancelledAt: now.toISOString(),
        },
        requestMayHaveReachedTwitch: false,
        safeToDelete: false,
      },
    } });
    return;
  }
  if (previous) throw repositoryError('QUEUE_DELETION_NOT_READY', 'Queue deletion has an existing unresolved operation');
  await tx.outbox.create({ data: {
    operationType: 'reward.delete', entityType: 'queue', entityId: queueId,
    idempotencyKey,
    payload: { requestMayHaveReachedTwitch: false, safeToDelete: false },
  } });
}

// OPS-22 FT-26 (AC 14 a/b, I7): resume a deletion held in `retry` once a blocker settles. Callers hold the queue
// advisory lock first (lock order of ft-36-data-engineer-confirmation (e)); `cancelled`/`cancel_verification` stay untouched.
async function resumeQueueDeletion(tx, queueId, { now, resolvedBy, origin, actorId = null }) {
  if (!queueId) return false;
  const queue = await tx.queue.findUnique({ where: { id: queueId }, select: { lifecycleStatus: true } });
  const task = await tx.outbox.findFirst({ where: { entityId: queueId, operationType: 'reward.delete' } });
  if (!isResumableQueueDeletion(queue, task)) return false;
  const payload = { ...payloadObject(task.payload) };
  delete payload.blockedCount;
  const updated = await tx.outbox.updateMany({ where: { id: task.id, status: 'retry' }, data: {
    nextAttemptAt: now, payload,
    ...(task.lastError === QUEUE_DELETION_BLOCKED_BY_REVIEW ? { lastError: null } : {}),
  } });
  if (updated.count !== 1) return false;
  await tx.auditLog.create({ data: {
    queueId, event: 'queue.deletion_resumed', actorId, origin, previousState: 'deleting', nextState: 'deleting',
    reason: 'blockers_cleared', safeDetail: { resolvedBy },
  } });
  return true;
}

// OPS-22 FT-26 (AC 14 b): a re-list taken after a manual resolution still shows the redemption UNFULFILLED, so the
// resolution is contradicted: the task goes back to `pending` with a fresh cycle of 6 (caller holds the queue lock).
async function rearmContradictedResolution(tx, taskId, now) {
  await tx.$queryRaw`SELECT id FROM outbox WHERE id = ${taskId}::uuid FOR UPDATE`;
  const task = await tx.outbox.findFirst({ where: { id: taskId, status: 'resolved_manual', operationType: { in: financialOperationTypes } } });
  if (!task) return false;
  const cycleStartAttempts = freshCycleStart(task);
  const updated = await tx.outbox.updateMany({ where: { id: task.id, status: 'resolved_manual' }, data: {
    status: 'pending', nextAttemptAt: now, lastError: null, leaseToken: null, leaseUntil: null,
    payload: { ...payloadObject(task.payload), cycleStartAttempts },
  } });
  if (updated.count !== 1) return false;
  const redemption = task.redemptionId
    ? await tx.redemption.update({ where: { redemptionId: task.redemptionId }, data: { syncStatus: 'pending' }, select: { queueId: true } })
    : null;
  await tx.auditLog.create({ data: {
    queueId: redemption?.queueId ?? null, redemptionId: task.redemptionId ?? null,
    event: 'financial.manual_resolution_contradicted', origin: 'system', previousState: 'resolved_manual', nextState: 'pending',
    reason: 'remote_still_unfulfilled', safeDetail: { operationType: task.operationType, attempts: task.attempts, cycleStartAttempts },
  } });
  return true;
}

// OPS-22 FT-26 (AC 14 b, DATA C5): a redemption blocks the DELETE while it is UNFULFILLED without a manual resolution,
// or while its financial task is neither confirmed nor manually resolved. Manual resolutions get the re-list guard.
function unresolvedDeletionRedemptionWhere(queue) {
  return { queueId: queue.id, rewardId: queue.rewardId, OR: [
    { remoteStatus: 'UNFULFILLED', outbox: { none: { operationType: { in: financialOperationTypes }, status: 'resolved_manual' } } },
    { outbox: { some: { operationType: { in: financialOperationTypes }, status: { notIn: ['confirmed', 'resolved_manual'] } } } },
  ] };
}

/** OPS-22 FT-26 (AC 15): durable facts behind the deletion projection of `deleting` queues; codes and counts only. */
async function loadQueueDeletionFacts(prisma, queueIds = []) {
  const ids = [...new Set((Array.isArray(queueIds) ? queueIds : []).filter(isUuid))];
  const facts = new Map(ids.map((id) => [id, { rewardDelete: null, rewardPause: null, rewardTaskProcessing: false, blockingOperations: 0, authorizationBlocked: false }]));
  if (!ids.length) return facts;
  const [rewardTasks, financialTasks] = await Promise.all([
    prisma.outbox.findMany({
      where: { entityId: { in: ids }, operationType: { in: rewardOperationTypes } },
      select: { entityId: true, operationType: true, status: true, lastError: true, payload: true },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
    }),
    prisma.outbox.findMany({
      where: { operationType: { in: financialOperationTypes }, status: { in: reviewableFinancialStatuses }, redemption: { queueId: { in: ids } } },
      select: { lastError: true, redemption: { select: { queueId: true } } },
    }),
  ]);
  for (const task of rewardTasks) {
    const fact = facts.get(task.entityId);
    if (!fact) continue;
    if (task.status === 'processing') fact.rewardTaskProcessing = true;
    if (task.operationType === 'reward.delete') fact.rewardDelete = { status: task.status, lastError: task.lastError };
    if (task.operationType === 'reward.set_open' && payloadObject(task.payload).deleteAfterConfirm === true && !['confirmed', 'cancelled'].includes(task.status)) {
      fact.rewardPause = { status: task.status, lastError: task.lastError };
    }
  }
  for (const task of financialTasks) {
    const fact = facts.get(task.redemption?.queueId);
    if (!fact) continue;
    fact.blockingOperations += 1;
    if (task.lastError === 'authorization_required') fact.authorizationBlocked = true;
  }
  return facts;
}

function isSafeReason(reason) {
  return typeof reason === 'string' && /^[a-z][a-z0-9_]{1,47}$/.test(reason);
}

function parseCommandPolicyState(value) {
  if (!value) return { schemaVersion: 3, version: 1, policies: {} };
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || !value.policies || typeof value.policies !== 'object' || Array.isArray(value.policies)) {
    throw repositoryError('INVALID_COMMAND_POLICY_STATE', 'Stored command policy state is invalid');
  }
  const schemaVersion = value.schemaVersion;
  const version = value.revision;
  if (schemaVersion !== 3 || !Number.isInteger(version) || version < 1) {
    throw repositoryError('INVALID_COMMAND_POLICY_STATE', 'Stored command policy state is invalid');
  }
  for (const [key, policy] of Object.entries(value.policies)) {
    const definition = CHAT_COMMANDS.find((entry) => entry.key === key);
    if (!definition) throw repositoryError('INVALID_COMMAND_POLICY_STATE', 'Stored command policy state is invalid');
    if (!policy || typeof policy !== 'object' || Array.isArray(policy) || definition.access.kind !== 'configurable'
        || !COMMAND_POLICY_MINIMUM_ROLES.includes(policy.minimumRole)
        || Object.keys(policy).some((property) => property !== 'minimumRole')) {
      throw repositoryError('INVALID_COMMAND_POLICY_STATE', 'Stored command policy state is invalid');
    }
  }
  return { schemaVersion, version, policies: value.policies };
}

function validateCommandPolicyChanges(policies) {
  if (!policies || typeof policies !== 'object' || Array.isArray(policies) || !Object.keys(policies).length) {
    throw repositoryError('INVALID_COMMAND_POLICY', 'Command policy update is invalid');
  }
  for (const [key, policy] of Object.entries(policies)) {
    const definition = CHAT_COMMANDS.find((entry) => entry.key === key);
    if (!definition || definition.access.kind !== 'configurable' || !policy || typeof policy !== 'object' || Array.isArray(policy)
        || !COMMAND_POLICY_MINIMUM_ROLES.includes(policy.minimumRole)
        || Object.keys(policy).some((property) => property !== 'minimumRole')) {
      throw repositoryError('INVALID_COMMAND_POLICY', 'Command policy update is invalid');
    }
  }
}

async function updateCommandPoliciesInTransaction(tx, { expectedVersion, policies, actorId = null, origin = 'panel' }) {
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    throw repositoryError('INVALID_COMMAND_POLICY', 'Command policy update is invalid');
  }
  validateCommandPolicyChanges(policies);
  await lockScopedOperation(tx, 'setting:chat-command-policies');
  const record = await tx.setting.findUnique({ where: { key: 'chat_command_policies' } });
  const current = parseCommandPolicyState(record?.value);
  if (current.version !== expectedVersion) {
    throw repositoryError('COMMAND_POLICY_VERSION_CONFLICT', 'Command policy version changed');
  }
  const next = { schemaVersion: 3, version: current.version + 1, policies: { ...current.policies, ...policies } };
  const stored = { schemaVersion: 3, revision: next.version, policies: next.policies };
  await tx.setting.upsert({
    where: { key: 'chat_command_policies' },
    create: { key: 'chat_command_policies', value: stored },
    update: { value: stored },
  });
  await tx.auditLog.create({ data: {
    event: 'command.policies_updated', actorId, origin, reason: 'command_role_policy_changed',
    safeDetail: { commandIds: Object.keys(policies).sort(), changedPolicies: policies, version: next.version },
  } });
  return next;
}

async function readCommandPolicyState(prisma) {
  const record = await prisma.setting.findUnique({ where: { key: 'chat_command_policies' } });
  return parseCommandPolicyState(record?.value);
}

/** @typedef {{locale: string, revision: number}} ProductLocaleState */

/** @type {ProductLocaleState} */
const DEFAULT_PRODUCT_LOCALE = Object.freeze({ locale: 'pt-BR', revision: 1 });

/** @param {unknown} value @param {ProductLocaleState} [fallback] @returns {ProductLocaleState} */
function parseProductLocaleState(value, fallback = DEFAULT_PRODUCT_LOCALE) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return fallback;
  }
  const candidate = /** @type {Record<string, unknown>} */ (value);
  if (typeof candidate.locale !== 'string' || typeof candidate.revision !== 'number'
    || !Number.isInteger(candidate.revision) || candidate.revision < 1) return fallback;
  try {
    if (globalThis.Intl.getCanonicalLocales(candidate.locale)[0] !== candidate.locale) return fallback;
  } catch {
    return fallback;
  }
  return { locale: candidate.locale, revision: candidate.revision };
}

function normalizeRedemptionStatus(status) {
  const value = String(status ?? 'unknown').toUpperCase();
  return ['UNFULFILLED', 'FULFILLED', 'CANCELED'].includes(value) ? value : 'UNKNOWN';
}

function validateAccountLabel(label) {
  if (typeof label !== 'string' || label.trim().length < 1 || label.trim().length > 60 || Array.from(label).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    throw repositoryError('INVALID_ACCOUNT_LABEL', 'Account label is invalid');
  }
}

// OPS-31 P1: every financial row goes through the single gate (`financial-gate.mjs`). A redemption that already has an
// intent (for example the fulfill of an `in_progress` entry) gets `already_same`/`contradictory`, never a second row
// (P0, W3-1). Returns true only when a cancellation was recorded.
async function requestCancellation(tx, redemptionId, entryId, { cause, origin = 'system', actorId = null }) {
  const outcome = await recordFinancialIntent(tx, { redemptionId, operation: 'cancel', cause, entryId, origin, actorId });
  return outcome.status === 'created';
}

/**
 * @param {PrismaClientLike} prisma
 * @param {{clock?: () => Date, defaultProductLocale?: string, transactionLimits?: {lockTimeoutMs?: number, statementTimeoutMs?: number, transactionTimeoutMs?: number}, settlementEnforcementActive?: boolean}} [options]
 */
export function createQueueRepository(prisma, { clock = () => new Date(), defaultProductLocale = 'pt-BR', transactionLimits = undefined, settlementEnforcementActive = SETTLEMENT_ENFORCEMENT_ACTIVE } = {}) {
  const transact = createTransactionRunner(prisma, resolveTransactionLimits(transactionLimits));
  let initialProductLocale = 'pt-BR';
  try {
    const candidate = globalThis.Intl.getCanonicalLocales(defaultProductLocale)[0];
    if (candidate === defaultProductLocale) initialProductLocale = candidate;
  } catch { /* Keep the Portuguese default when a host value is invalid. */ }
  /** @type {ProductLocaleState} */
  const productLocaleFallback = Object.freeze({ locale: initialProductLocale, revision: 1 });
  const noticeStore = createChatNoticeStore({ prisma, transact, clock });
  const refundListStore = createRefundListStore({ prisma, transact });
  const groupDecisionStore = createGroupDecisionStore({ transact, clock });
  return {
    ...noticeStore,
    ...refundListStore,
    ...groupDecisionStore,
    async getCommandPolicyState() {
      return readCommandPolicyState(prisma);
    },

    async getCommandPolicies() {
      return (await readCommandPolicyState(prisma)).policies;
    },

    async updateCommandPolicies({ expectedVersion, policies, actorId = null, origin = 'panel' }) {
      if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
        throw repositoryError('INVALID_COMMAND_POLICY', 'Command policy update is invalid');
      }
      validateCommandPolicyChanges(policies);
      return transact((tx) => updateCommandPoliciesInTransaction(tx, { expectedVersion, policies, actorId, origin }));
    },

    async updateCommandPoliciesInTransaction(tx, input) {
      return updateCommandPoliciesInTransaction(tx, input);
    },

    async beginPanelOperation({ operationKey, fingerprint }) {
      try {
        await prisma.processedOperation.create({ data: { operationKey, result: { kind: 'panel_mutation', fingerprint, state: 'processing' } } });
        return { status: 'started' };
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const previous = await prisma.processedOperation.findUnique({ where: { operationKey } });
        const result = previous?.result;
        if (result?.kind !== 'panel_mutation') return { status: 'conflict' };
        if (result.fingerprint !== fingerprint) return { status: 'conflict' };
        if (result.state === 'completed') return { status: 'replay', statusCode: result.statusCode, responseBody: result.responseBody ?? null };
        return { status: 'in_progress' };
      }
    },

    async completePanelOperation({ operationKey, fingerprint, statusCode, responseBody }) {
      const current = await prisma.processedOperation.findUnique({ where: { operationKey } });
      if (current?.result?.kind !== 'panel_mutation' || current.result.fingerprint !== fingerprint || current.result.state !== 'processing') return false;
      await prisma.processedOperation.update({ where: { operationKey }, data: { result: { ...current.result, state: 'completed', statusCode, responseBody: responseBody ?? null } } });
      return true;
    },

    async listFinancialOperations() {
      // OPS-22 FT-25/FT-26 follow-up: a re-armed manual resolution is read from its audit fact (no raw field leaves the repository).
      const flagContradictedResolutions = async (operations) => {
        const live = operations.filter(({ status, redemptionId }) => ['pending', 'retry', 'processing'].includes(status) && redemptionId);
        if (!live.length) return operations;
        const rows = await prisma.auditLog.findMany({
          where: { event: 'financial.manual_resolution_contradicted', redemptionId: { in: live.map(({ redemptionId }) => redemptionId) } },
          select: { redemptionId: true },
        });
        const contradicted = new Set(rows.map(({ redemptionId }) => redemptionId));
        return operations.map((operation) => (contradicted.has(operation.redemptionId) && live.includes(operation)
          ? { ...operation, manualContradicted: true } : operation));
      };
      const deletingQueues = await prisma.queue.findMany({ where: { lifecycleStatus: 'deleting' }, select: { id: true } });
      const [financialOperations, deletionOperations, rewardUpdates] = await Promise.all([
        prisma.outbox.findMany({
          where: { operationType: { in: ['redemption.cancel', 'redemption.fulfill'] } },
          select: {
            id: true, operationType: true, entityId: true, redemptionId: true, status: true, attempts: true, nextAttemptAt: true, lastError: true, createdAt: true, updatedAt: true,
            redemption: { select: { queueId: true, remoteStatus: true, queue: { select: { lifecycleStatus: true } } } },
          },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: 200,
        }).then((operations) => operations.map(({ redemption, ...operation }) => ({
          ...operation,
          // OPS-31 P0 (O-1): for `conflict` the person sees what Twitch showed at the worker's last read. The outbox `updatedAt`
          // is the moment the conflict was found (the row is terminal until a manual resolution); no new Twitch call.
          ...(operation.status === 'conflict' && redemption ? { remoteStatus: normalizeRedemptionStatus(redemption.remoteStatus), conflictDetectedAt: operation.updatedAt } : {}),
          // OPS-22 FT-25 (AC 11): a financial task that needs review on a queue being deleted blocks that deletion.
          ...(reviewableFinancialStatuses.includes(operation.status) && redemption?.queue?.lifecycleStatus === 'deleting' && redemption.queueId
            ? { blockingQueueId: redemption.queueId } : {}),
        }))).then(flagContradictedResolutions),
        deletingQueues.length ? prisma.outbox.findMany({
          where: { operationType: { in: ['reward.set_open', 'reward.delete'] }, entityId: { in: deletingQueues.map(({ id }) => id) } },
          select: { id: true, operationType: true, entityId: true, redemptionId: true, status: true, attempts: true, nextAttemptAt: true, lastError: true, payload: true, createdAt: true, updatedAt: true },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        }) : Promise.resolve([]),
        prisma.outbox.findMany({
          where: { operationType: 'reward.update', status: { in: ['pending', 'retry', 'processing', 'unknown', 'conflict', 'failed'] } },
          select: { id: true, operationType: true, entityId: true, redemptionId: true, status: true, attempts: true, nextAttemptAt: true, lastError: true, createdAt: true, updatedAt: true },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        }),
      ]);
      const safeDeletionOperations = deletionOperations.map(({ payload, ...operation }) => ({
        ...operation,
        ...(operation.operationType === 'reward.set_open' && payload?.deleteAfterConfirm === true
          ? { requiresDeleteConfirmation: true }
          : {}),
      }));
      return [...financialOperations, ...safeDeletionOperations, ...rewardUpdates].sort((first, second) => second.updatedAt.getTime() - first.updatedAt.getTime() || second.id.localeCompare(first.id));
    },
    async getFinancialOperationSummary() {
      const deletingQueues = await prisma.queue.findMany({ where: { lifecycleStatus: 'deleting' }, select: { id: true } });
      const [redemptions, deletions, rewardUpdates] = await Promise.all([
        prisma.outbox.groupBy({
          by: ['status'], where: { operationType: { in: ['redemption.cancel', 'redemption.fulfill'] }, status: { in: unresolvedFinancialStatuses } },
          _count: { _all: true },
        }),
        deletingQueues.length ? prisma.outbox.groupBy({
          by: ['status'], where: { operationType: { in: ['reward.set_open', 'reward.delete'] }, entityId: { in: deletingQueues.map(({ id }) => id) }, status: { in: unresolvedDeletionStatuses } },
          _count: { _all: true },
        }) : Promise.resolve([]),
        prisma.outbox.groupBy({
          by: ['status'], where: { operationType: 'reward.update', status: { in: unresolvedFinancialStatuses } },
          _count: { _all: true },
        }),
      ]);
      return [...redemptions, ...deletions, ...rewardUpdates].reduce((summary, group) => {
        const count = group._count._all;
        summary.total += count;
        if (reviewableFinancialStatuses.includes(group.status)) summary.needsReview += count;
        return summary;
      }, { total: 0, needsReview: 0 });
    },
    async getCurrentAccount() {
      const setting = await prisma.setting.findUnique({ where: { key: 'account_state' } });
      return setting?.value ?? { label: 'Streamer', source: 'default', ownerEntryId: null, defaultLabel: 'Streamer' };
    },

    async getOverlaySourceValue({ sourceType, queueId = null, tx = prisma }) {
      if (sourceType === 'account_label' || sourceType === 'in_service_viewer_display_name') {
        const setting = await tx.setting.findUnique({ where: { key: 'account_state' } });
        return typeof setting?.value?.label === 'string' ? setting.value.label : 'Streamer';
      }
      if (sourceType === 'queue_name' || sourceType === 'queue_state' || sourceType === 'queue_waiting_count' || sourceType === 'next_waiting_viewer_display_name') {
        if (typeof queueId !== 'string') return null;
        const queue = await tx.queue.findUnique({ where: { id: queueId }, select: { title: true, isOpen: true, lifecycleStatus: true, remoteSyncStatus: true } });
        if (!queue || queue.lifecycleStatus === 'deleted') return null;
        if (sourceType === 'queue_name') return queue.title;
        if (sourceType === 'queue_state') {
          if (!['synced', 'synced_manual', 'delete_pending'].includes(queue.remoteSyncStatus)) return null;
          return queue.isOpen ? 'open' : 'closed';
        }
        if (sourceType === 'next_waiting_viewer_display_name') {
          // OPS-31 P4 (FT-73, AC 8): the display name of the head of the waiting lane only. The select is the allow-list:
          // no user id, login, uid, redemption or position of anyone leaves this read. Nobody waiting -> null (nothing shown).
          const next = await tx.entry.findFirst({ where: { queueId, status: 'waiting' }, orderBy: CANONICAL_WAITING_ORDER, select: { displayName: true } });
          return typeof next?.displayName === 'string' && next.displayName ? next.displayName : null;
        }
        return tx.entry.count({ where: { queueId, status: 'waiting' } });
      }
      if (sourceType === 'called_viewer_display_name' || sourceType === 'called_viewer_position') {
        const entry = await tx.entry.findFirst({
          where: { status: 'called', calledAt: { not: null } },
          orderBy: [{ calledAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
          select: { id: true, displayName: true },
        });
        if (!entry) return null;
        if (sourceType === 'called_viewer_display_name') return entry.displayName;
        const transition = await tx.auditLog.findFirst({
          where: { entryId: entry.id, event: 'entry.transitioned', previousState: 'waiting', nextState: 'called' },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { safeDetail: true },
        });
        return Number.isInteger(transition?.safeDetail?.previousPosition) ? transition.safeDetail.previousPosition : null;
      }
      return null;
    },

    async claimChatCommand({ messageId, channelId, userId, role, cooldownExempt = false, now = clock(), cooldownMs = 5_000 }) {
      if (typeof messageId !== 'string' || !messageId || typeof channelId !== 'string' || !channelId
          || typeof userId !== 'string' || !userId || !['viewer', 'follower', 'subscriber', 'vip', 'moderator', 'streamer'].includes(role)
          || !(now instanceof Date) || !Number.isFinite(now.getTime()) || !Number.isInteger(cooldownMs) || cooldownMs < 0) {
        throw repositoryError('INVALID_CHAT_OPERATION', 'Chat operation identity or timing is invalid');
      }
      return transact(async (tx) => {
        const messageKey = `chat-message:${messageId}`;
        await lockScopedOperation(tx, messageKey);
        const previousMessage = await tx.processedOperation.findUnique({ where: { operationKey: messageKey } });
        if (previousMessage) return { status: 'duplicate' };

        if (!['moderator', 'streamer'].includes(role) && !cooldownExempt) {
          const cooldownKey = `chat-viewer-cooldown:${channelId}:${userId}`;
          await lockScopedOperation(tx, cooldownKey);
          const cooldownRecord = await tx.processedOperation.findUnique({ where: { operationKey: cooldownKey } });
          const lastAcceptedAt = cooldownRecord?.result?.lastAcceptedAt ? new Date(cooldownRecord.result.lastAcceptedAt) : null;
          if (lastAcceptedAt && now.getTime() - lastAcceptedAt.getTime() < cooldownMs) {
            await tx.processedOperation.create({ data: { operationKey: messageKey, result: { status: 'cooldown', channelId, userId } } });
            return { status: 'cooldown' };
          }
          await tx.processedOperation.upsert({
            where: { operationKey: cooldownKey },
            create: { operationKey: cooldownKey, result: { lastAcceptedAt: now.toISOString() } },
            update: { result: { lastAcceptedAt: now.toISOString() } },
          });
        }
        await tx.processedOperation.create({ data: { operationKey: messageKey, result: { status: 'accepted', channelId, userId, role } } });
        return { status: 'accepted' };
      });
    },

    async getLocalState() {
      const [account, credential, queueCount, pendingOperations, productLocale] = await Promise.all([
        prisma.setting.findUnique({ where: { key: 'account_state' } }),
        prisma.oAuthCredential.findFirst({ select: { clientId: true, broadcasterId: true, authStatus: true, scopes: true } }),
        prisma.queue.count({ where: { lifecycleStatus: { not: 'deleted' } } }),
        prisma.outbox.count({ where: { status: { in: ['pending', 'retry', 'processing', 'unknown', 'conflict', 'failed'] }, operationType: { not: 'chat.notice' } } }),
        prisma.setting.findUnique({ where: { key: 'product_locale' } }),
      ]);
      return { account: account?.value ?? { label: 'Streamer', source: 'default' }, productLocale: parseProductLocaleState(productLocale?.value, productLocaleFallback), twitch: credential ? { clientId: credential.clientId, broadcasterId: credential.broadcasterId, status: credential.authStatus, scopes: credential.scopes } : null, queueCount, pendingOperations };
    },

    async getProductLocale() {
      const setting = await prisma.setting.findUnique({ where: { key: 'product_locale' } });
      return parseProductLocaleState(setting?.value, productLocaleFallback);
    },

    async setProductLocale({ locale, expectedRevision, actorId = null }) {
      let canonicalLocale;
      try { canonicalLocale = globalThis.Intl.getCanonicalLocales(locale)[0]; } catch { canonicalLocale = null; }
      if (typeof locale !== 'string' || canonicalLocale !== locale) {
        throw repositoryError('INVALID_PRODUCT_LOCALE', 'Product locale must be a canonical BCP 47 identifier');
      }
      if (!Number.isInteger(expectedRevision) || expectedRevision < 1) {
        throw repositoryError('PRODUCT_LOCALE_VERSION_CONFLICT', 'Product locale revision is invalid');
      }
      return transact(async (tx) => {
        await lockScopedOperation(tx, 'setting:product-locale');
        const currentRecord = await tx.setting.findUnique({ where: { key: 'product_locale' } });
        const previous = parseProductLocaleState(currentRecord?.value, productLocaleFallback);
        if (previous.revision !== expectedRevision) {
          throw repositoryError('PRODUCT_LOCALE_VERSION_CONFLICT', 'Product locale changed since it was read');
        }
        if (previous.locale === locale) return previous;

        const next = { locale, revision: previous.revision + 1 };
        await tx.setting.upsert({
          where: { key: 'product_locale' },
          create: { key: 'product_locale', value: next },
          update: { value: next },
        });
        await tx.auditLog.create({ data: {
          event: 'product.locale_changed', actorId, origin: 'panel',
          previousState: previous.locale, nextState: next.locale,
          reason: 'operator_locale_change', safeDetail: { revision: next.revision },
        } });
        return next;
      });
    },

    async setCurrentAccount(label, actorId = null) {
      validateAccountLabel(label);
      return transact(async (tx) => {
        await lockCurrentAccount(tx);
        const current = await tx.setting.findUnique({ where: { key: 'account_state' } });
        const previous = current?.value ?? { label: 'Streamer', source: 'default', ownerEntryId: null, defaultLabel: 'Streamer' };
        const next = { ...previous, label: label.trim(), source: 'manual', updatedBy: actorId };
        await tx.setting.upsert({ where: { key: 'account_state' }, create: { key: 'account_state', value: next }, update: { value: next } });
        await tx.auditLog.create({ data: { event: 'account.changed', origin: 'panel', actorId, previousState: previous.label, nextState: next.label, reason: 'manual_account_change', safeDetail: { source: 'manual', ownerEntryId: next.ownerEntryId } } });
        return next;
      });
    },

    async setQueueOpen(queueId, isOpen, actorId = null, origin = 'panel') {
      if (typeof isOpen !== 'boolean') throw repositoryError('INVALID_QUEUE_OPEN_STATE', 'Queue open state must be boolean');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active' || queue.isArchived) throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot be opened or closed');
        if (queue.isOpen === isOpen) {
          if (['synced', 'synced_manual'].includes(queue.remoteSyncStatus)) return { status: 'confirmed', isOpen, remoteSyncStatus: queue.remoteSyncStatus };
          if (['pending_open', 'pending_close'].includes(queue.remoteSyncStatus)) return { status: 'pending', isOpen, remoteSyncStatus: queue.remoteSyncStatus };
          return { status: queue.remoteSyncStatus, isOpen, remoteSyncStatus: queue.remoteSyncStatus };
        }
        if (queue.queueMode === 'manual_only') {
          const updated = await tx.queue.update({ where: { id: queueId }, data: { isOpen, remoteSyncStatus: 'local_only', version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId, event: 'queue.open_state_changed', actorId, origin, previousState: String(queue.isOpen), nextState: String(isOpen), reason: isOpen ? 'local_queue_opened' : 'local_queue_closed', safeDetail: { remoteSyncStatus: 'local_only', historicalRewardId: queue.rewardId } } });
          await enqueueChatNotice(tx, { kind: isOpen ? 'queue_reopened' : 'queue_closed', queue: updated, now: clock() });
          return { status: 'confirmed', isOpen: updated.isOpen, remoteSyncStatus: 'local_only' };
        }
        if (!queue.rewardId || !['synced', 'synced_manual'].includes(queue.remoteSyncStatus)) throw repositoryError('QUEUE_REWARD_NOT_READY', 'Queue reward is not ready for an open-state change');
        const nextVersion = queue.version + 1;
        const updated = await tx.queue.update({ where: { id: queueId }, data: { isOpen, remoteSyncStatus: isOpen ? 'pending_open' : 'pending_close', version: nextVersion } });
        await tx.outbox.create({ data: {
          operationType: 'reward.set_open', entityType: 'queue', entityId: queueId,
          idempotencyKey: `queue:${queueId}:reward.open:${nextVersion}`,
          payload: { isOpen, queueVersion: nextVersion, requestMayHaveReachedTwitch: false },
        } });
        await tx.auditLog.create({ data: { queueId, event: 'queue.open_state_requested', actorId, origin, previousState: String(queue.isOpen), nextState: String(isOpen), reason: isOpen ? 'queue_open_requested' : 'queue_close_requested', safeDetail: { remoteSyncStatus: updated.remoteSyncStatus } } });
        return { status: 'pending', isOpen: updated.isOpen, remoteSyncStatus: updated.remoteSyncStatus };
      });
    },

    async requestManualModeTransition({ queueId, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active' || queue.isArchived) throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot change admission mode');
        if (queue.queueMode === 'manual_only' && queue.modeTransitionStatus === 'confirmed') return { status: 'confirmed', queue };
        if (queue.queueMode !== 'channel_points' || !['none', 'unknown', 'failed'].includes(queue.modeTransitionStatus)) throw repositoryError('QUEUE_MODE_TRANSITION_UNAVAILABLE', 'Queue mode transition is already in progress or unavailable');
        const retrying = queue.modeTransitionStatus === 'unknown' || queue.modeTransitionStatus === 'failed';
        const readyStatuses = retrying ? ['close_unknown', 'close_failed'] : ['synced', 'synced_manual'];
        if (!queue.rewardId || !readyStatuses.includes(queue.remoteSyncStatus)) throw repositoryError('QUEUE_REWARD_NOT_READY', 'The Twitch reward must be confirmed before switching modes');
        const version = queue.version + 1;
        const updated = await tx.queue.update({ where: { id: queueId }, data: {
          isOpen: false, remoteSyncStatus: 'pending_close', modeTransitionStatus: 'pending_pause', version,
        } });
        await tx.outbox.create({ data: {
          operationType: 'reward.set_open', entityType: 'queue', entityId: queueId,
          idempotencyKey: `queue:${queueId}:mode.manual:${version}`,
          payload: { isOpen: false, queueVersion: version, convertToManualAfterConfirm: true, requestMayHaveReachedTwitch: false },
        } });
        await tx.auditLog.create({ data: { queueId, event: retrying ? 'queue.manual_mode_retry_requested' : 'queue.manual_mode_requested', actorId, origin, previousState: retrying ? queue.modeTransitionStatus : 'channel_points', nextState: 'manual_only_pending', reason: retrying ? 'operator_retried_manual_mode_transition' : 'operator_requested_manual_mode', safeDetail: { rewardId: queue.rewardId, remoteSyncStatus: 'pending_close' } } });
        return { status: 'pending', queue: updated };
      });
    },

    async confirmManualModeFromReconciliation(queueId) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (queue.queueMode === 'manual_only' && queue.modeTransitionStatus === 'confirmed') return { status: 'confirmed', queue };
        if (queue.queueMode !== 'channel_points' || !['pending_pause', 'unknown', 'failed'].includes(queue.modeTransitionStatus) || !queue.rewardId) return { status: 'not_pending', queue };
        const updated = await tx.queue.updateMany({
          where: { id: queueId, version: queue.version, queueMode: 'channel_points', modeTransitionStatus: { in: ['pending_pause', 'unknown', 'failed'] } },
          data: { queueMode: 'manual_only', modeTransitionStatus: 'confirmed', isOpen: false, remoteSyncStatus: 'local_only', version: { increment: 1 } },
        });
        if (updated.count !== 1) return { status: 'changed', queue: await tx.queue.findUnique({ where: { id: queueId } }) };
        await tx.outbox.updateMany({
          where: { entityId: queueId, operationType: 'reward.set_open', status: { in: ['pending', 'retry', 'processing', 'unknown', 'failed'] }, payload: { path: ['convertToManualAfterConfirm'], equals: true } },
          data: { status: 'confirmed', lastError: null, leaseToken: null, leaseUntil: null },
        });
        const next = await tx.queue.findUnique({ where: { id: queueId } });
        await tx.auditLog.create({ data: { queueId, event: 'queue.manual_mode_confirmed', origin: 'reconciliation', previousState: queue.modeTransitionStatus, nextState: 'manual_only', reason: 'twitch_pause_confirmed_during_reconciliation', safeDetail: { rewardId: queue.rewardId, remoteSyncStatus: 'local_only' } } });
        return { status: 'confirmed', queue: next };
      });
    },

    async beginLocalQueueArchive({ queueId, actorId = null, expectedVersion }) {
      if (!Number.isInteger(expectedVersion) || expectedVersion < 1) throw repositoryError('INVALID_LOCAL_ARCHIVE_CHALLENGE', 'Local archive confirmation is invalid');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (queue.remoteSyncStatus === 'create_unknown' && !queue.rewardId) throw repositoryError('QUEUE_REWARD_UNRESOLVED', 'The uncertain reward creation must be recovered first');
        if (!['active', 'deleting'].includes(queue.lifecycleStatus) || !queue.rewardId || !localArchiveRemoteStatuses.includes(queue.remoteSyncStatus)) {
          throw repositoryError('QUEUE_LOCAL_ARCHIVE_UNAVAILABLE', 'Queue cannot be archived locally in its current state');
        }
        if (queue.version !== expectedVersion) throw repositoryError('STALE_QUEUE_VERSION', 'Queue changed since it was loaded');
        const challengeId = randomUUID();
        const challengeHash = createHash('sha256').update(challengeId).digest('hex');
        const expiresAt = new Date(clock().getTime() + localArchiveChallengeTtlMs);
        await tx.processedOperation.create({ data: { operationKey: `queue.local_archive.challenge:${challengeHash}`, result: {
          kind: 'queue_local_archive_challenge', state: 'issued', queueId, action: 'archive_local', actorId,
          expectedVersion: queue.version, remoteSyncStatus: queue.remoteSyncStatus, expiresAt: expiresAt.toISOString(),
        } } });
        return { status: 'challenge_issued', challengeId, expectedVersion: queue.version, remoteSyncStatus: queue.remoteSyncStatus, expiresAt };
      });
    },

    async confirmLocalQueueArchive({ queueId, actorId = null, challengeId, expectedVersion, remoteSyncStatus }) {
      if (typeof challengeId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(challengeId)) {
        throw repositoryError('INVALID_LOCAL_ARCHIVE_CHALLENGE', 'Local archive confirmation is invalid');
      }
      return withQueueTransaction(transact, queueId, async (tx) => {
        const challengeHash = createHash('sha256').update(challengeId).digest('hex');
        const operationKey = `queue.local_archive.challenge:${challengeHash}`;
        const record = await tx.processedOperation.findUnique({ where: { operationKey } });
        const challenge = record?.result;
        if (!challenge || challenge.kind !== 'queue_local_archive_challenge' || challenge.queueId !== queueId
          || challenge.action !== 'archive_local' || challenge.actorId !== actorId
          || challenge.expectedVersion !== expectedVersion || challenge.remoteSyncStatus !== remoteSyncStatus) {
          throw repositoryError('INVALID_LOCAL_ARCHIVE_CHALLENGE', 'Local archive confirmation is invalid');
        }
        if (challenge.state === 'completed' && challenge.response) return challenge.response;
        if (challenge.state !== 'issued' || Date.parse(challenge.expiresAt) <= clock().getTime()) {
          throw repositoryError('LOCAL_ARCHIVE_CHALLENGE_EXPIRED', 'Local archive confirmation expired');
        }
        await tx.$queryRaw`SELECT id FROM outbox WHERE entity_id = ${queueId} AND operation_type LIKE 'reward.%' ORDER BY id FOR UPDATE`;
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (queue.version !== challenge.expectedVersion || queue.version !== expectedVersion || queue.remoteSyncStatus !== challenge.remoteSyncStatus) {
          throw repositoryError('STALE_QUEUE_VERSION', 'Queue changed since confirmation began');
        }
        if (queue.remoteSyncStatus === 'create_unknown' && !queue.rewardId) throw repositoryError('QUEUE_REWARD_UNRESOLVED', 'The uncertain reward creation must be recovered first');
        if (!['active', 'deleting'].includes(queue.lifecycleStatus) || !queue.rewardId || !localArchiveRemoteStatuses.includes(queue.remoteSyncStatus)) {
          throw repositoryError('QUEUE_LOCAL_ARCHIVE_UNAVAILABLE', 'Queue cannot be archived locally in its current state');
        }
        const rewardTasks = await tx.outbox.findMany({ where: { entityId: queueId, operationType: { in: rewardOperationTypes } } });
        if (rewardTasks.some(({ operationType, status }) => operationType === 'reward.delete' && status === 'cancel_verification')) {
          throw repositoryError('QUEUE_DELETION_CANCELLATION_IN_PROGRESS', 'Queue deletion cancellation is verifying the Twitch reward');
        }
        if (rewardTasks.some(({ status }) => status === 'processing')) {
          throw repositoryError('QUEUE_REWARD_OPERATION_PROCESSING', 'A Twitch reward operation is still processing');
        }
        const now = clock();
        for (const task of rewardTasks) {
          if (!['pending', 'retry'].includes(task.status)) continue;
          const possiblySent = task.payload?.requestMayHaveReachedTwitch === true;
          await tx.outbox.update({ where: { id: task.id }, data: {
            status: possiblySent ? 'unknown' : 'cancelled',
            lastError: possiblySent ? 'local_archive_request_outcome_unknown' : 'queue_archived_locally',
            leaseToken: null, leaseUntil: null,
          } });
        }
        const changed = await tx.queue.updateMany({ where: {
          id: queueId, version: expectedVersion, remoteSyncStatus, lifecycleStatus: queue.lifecycleStatus,
        }, data: {
          lifecycleStatus: 'deleted', deletedAt: now, isArchived: true, isOpen: false, version: { increment: 1 },
        } });
        if (changed.count !== 1) throw repositoryError('STALE_QUEUE_VERSION', 'Queue changed since confirmation began');
        const updated = await tx.queue.findUnique({ where: { id: queueId } });
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.local_only_archived', actorId, origin: 'panel',
          previousState: queue.lifecycleStatus, nextState: 'deleted', reason: 'operator_local_archive_after_sync_uncertain',
          safeDetail: { observedVersion: queue.version, remoteSyncStatus: queue.remoteSyncStatus, rewardId: queue.rewardId },
        } });
        const response = { status: 'archived', queue: updated };
        await tx.processedOperation.update({ where: { operationKey }, data: { result: { ...challenge, state: 'completed', completedAt: now.toISOString(), response } } });
        return response;
      });
    },

    async unarchiveQueue({ queueId, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active') throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot be unarchived');
        if (!queue.isArchived) return { status: 'unchanged', queue };
        if (queue.isOpen) throw repositoryError('QUEUE_OPEN_WHILE_ARCHIVED', 'Archived queue must remain closed');
        if (queue.queueMode === 'manual_only') {
          const updated = await tx.queue.update({ where: { id: queueId }, data: { isArchived: false, version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId, event: 'queue.unarchived', actorId, origin, previousState: 'archived', nextState: 'active_closed', reason: 'local_queue_unarchived_closed', safeDetail: { isOpen: false } } });
          return { status: 'unarchived', queue: updated };
        }
        if (!['synced', 'synced_manual'].includes(queue.remoteSyncStatus)) throw repositoryError('QUEUE_REWARD_NOT_READY', 'Queue pause must be confirmed before unarchiving');
        const updated = await tx.queue.update({ where: { id: queueId }, data: { isArchived: false, version: { increment: 1 } } });
        await tx.auditLog.create({ data: { queueId, event: 'queue.unarchived', actorId, origin, previousState: 'archived', nextState: 'active_closed', reason: 'queue_unarchived_closed', safeDetail: { isOpen: false } } });
        return { status: 'unarchived', queue: updated };
      });
    },

    async requestQueueDeletion({ queueId, actorId = null, origin = 'panel', decideTransition }) {
      if (typeof decideTransition !== 'function') throw repositoryError('DOMAIN_TRANSITION_REQUIRED', 'Queue transitions must use the domain service');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (queue.lifecycleStatus === 'deleted') return { status: 'deleted', queue, activeRemoved: 0, refundsRequested: 0 };
        if (queue.lifecycleStatus === 'deleting') {
          let refundsRequested = 0;
          const active = await tx.entry.findMany({ where: { queueId, status: { in: activeStatuses } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
          if (!queue.rewardId || queue.queueMode !== 'manual_only') return { status: 'pending', queue, activeRemoved: 0, refundsRequested: 0 };
          if (active.length) {
            await lockCurrentAccount(tx);
            const accountSetting = await tx.setting.findUnique({ where: { key: 'account_state' } });
            let ownerEntryEnded = false;
            for (const entry of active) {
              const decision = decideTransition({ entry, queue, input: { to: 'removed', origin, actorId, trigger: 'queue_deleted', reason: 'queue_deleted' } });
              await tx.entry.update({ where: { id: entry.id }, data: { status: 'removed', position: null, finishedAt: clock(), terminalReason: 'queue_deleted', callDeadlineAt: null, version: { increment: 1 } } });
              await tx.auditLog.create({ data: { queueId, entryId: entry.id, redemptionId: entry.redemptionId, event: 'entry.transitioned', actorId, origin, previousState: entry.status, nextState: 'removed', reason: 'queue_deleted', safeDetail: { policySnapshot: decision.policySnapshot, financialDecision: decision.financialDecision } } });
              if (decision.financialDecision === 'request_cancel' && entry.redemptionId) {
                if (await requestCancellation(tx, entry.redemptionId, entry.id, { cause: 'queue_deleted', origin, actorId })) refundsRequested += 1;
              }
              if (entry.id === accountSetting?.value?.ownerEntryId) ownerEntryEnded = true;
            }
            if (ownerEntryEnded && accountSetting?.value?.ownerEntryId) {
              const reset = { ...accountSetting.value, label: accountSetting.value.defaultLabel || 'Streamer', source: 'default', ownerEntryId: null, updatedBy: actorId };
              await tx.setting.update({ where: { key: 'account_state' }, data: { value: reset } });
              await tx.auditLog.create({ data: { queueId, event: 'account.auto_reset', actorId, origin, previousState: accountSetting.value.label, nextState: reset.label, reason: 'owner_entry_ended', safeDetail: { ownerEntryId: accountSetting.value.ownerEntryId } } });
            }
            await renumberWaitingEntries(tx, queueId);
          }
          const remoteStateVerified = queue.queueMode === 'manual_only'
            && queue.modeTransitionStatus === 'confirmed'
            && !queue.isOpen
            && queue.remoteSyncStatus === 'local_only';
          const remainingUnresolved = await tx.redemption.findFirst({ where: {
            queueId,
            OR: [
              { remoteStatus: { notIn: ['FULFILLED', 'CANCELED'] } },
              { syncStatus: { not: 'confirmed' } },
            ],
          }, select: { redemptionId: true } });
          const remainingFinancialTask = await tx.outbox.findFirst({ where: {
            operationType: { in: ['redemption.cancel', 'redemption.fulfill'] },
            status: { not: 'confirmed' },
            redemption: { queueId },
          }, select: { id: true } });
          const missingFinancialIntent = await tx.redemption.findFirst({ where: {
            queueId,
            expectedStatus: { not: null },
            outbox: { none: { operationType: { in: ['redemption.cancel', 'redemption.fulfill'] } } },
          }, select: { redemptionId: true } });
          if (!remoteStateVerified || remainingUnresolved || remainingFinancialTask || missingFinancialIntent || refundsRequested > 0) {
            await tx.auditLog.create({ data: { queueId, event: 'queue.local_deletion_requested', actorId, origin, previousState: 'deleting', nextState: 'deleting', reason: 'operator_retried_converted_queue_local_deletion', safeDetail: { historicalRewardId: queue.rewardId, activeRemoved: active.length, refundsRequested } } });
            return { status: 'pending', queue, activeRemoved: active.length, refundsRequested };
          }
          const completed = await tx.queue.update({ where: { id: queueId }, data: { lifecycleStatus: 'deleted', deletedAt: clock(), isArchived: true, isOpen: false, version: { increment: 1 } } });
          await tx.queueKey.deleteMany({ where: { queueId } });
          await tx.auditLog.create({ data: { queueId, event: 'queue.deleted', actorId, origin, previousState: 'deleting', nextState: 'deleted', reason: 'converted_queue_locally_deleted_reward_preserved', safeDetail: { historicalRewardId: queue.rewardId, activeRemoved: 0, refundsRequested: 0 } } });
          return { status: 'deleted', queue: completed, activeRemoved: 0, refundsRequested: 0 };
        }
        const localOnly = queue.queueMode === 'manual_only' && queue.rewardOrigin === 'none' && queue.rewardId === null;
        const convertedLocal = queue.queueMode === 'manual_only' && queue.remoteSyncStatus === 'local_only' && Boolean(queue.rewardId);
        if (convertedLocal && queue.isOpen) throw repositoryError('QUEUE_REWARD_NOT_READY', 'Converted queue must be closed before local deletion');
        if (!localOnly && !convertedLocal && (!queue.rewardId || !['synced', 'synced_manual'].includes(queue.remoteSyncStatus))) throw repositoryError('QUEUE_REWARD_NOT_READY', 'Managed reward must be resolved and synchronized before deletion');

        const active = await tx.entry.findMany({ where: { queueId, status: { in: activeStatuses } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
        const nextVersion = queue.version + 1;
        const now = clock();
        const needsPause = queue.isOpen;
        const next = await tx.queue.update({ where: { id: queueId }, data: {
          lifecycleStatus: localOnly ? 'deleted' : 'deleting', isArchived: true, isOpen: false,
          remoteSyncStatus: localOnly || convertedLocal ? 'local_only' : needsPause ? 'pending_close' : 'delete_pending',
          ...(localOnly ? { deletedAt: now } : {}), version: nextVersion,
        } });
        let refundsRequested = 0;
        let accountSetting = null;
        if (active.length) {
          await lockCurrentAccount(tx);
          accountSetting = await tx.setting.findUnique({ where: { key: 'account_state' } });
        }
        const currentAccount = accountSetting?.value;
        let ownerEntryEnded = false;
        for (const entry of active) {
          const decision = decideTransition({ entry, queue, input: { to: 'removed', origin, actorId, trigger: 'queue_deleted', reason: 'queue_deleted' } });
          await tx.entry.update({ where: { id: entry.id }, data: { status: 'removed', position: null, finishedAt: now, terminalReason: 'queue_deleted', callDeadlineAt: null, version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId, entryId: entry.id, redemptionId: entry.redemptionId, event: 'entry.transitioned', actorId, origin, previousState: entry.status, nextState: 'removed', reason: 'queue_deleted', safeDetail: { policySnapshot: decision.policySnapshot, financialDecision: decision.financialDecision } } });
          if (decision.financialDecision === 'request_cancel' && entry.redemptionId) {
            if (await requestCancellation(tx, entry.redemptionId, entry.id, { cause: 'queue_deleted', origin, actorId })) refundsRequested += 1;
          }
          if (entry.id === currentAccount?.ownerEntryId) ownerEntryEnded = true;
        }
        if (active.length) await renumberWaitingEntries(tx, queueId);
        if (ownerEntryEnded) {
          if (currentAccount?.ownerEntryId && active.some(({ id }) => id === currentAccount.ownerEntryId)) {
            const reset = { ...currentAccount, label: currentAccount.defaultLabel || 'Streamer', source: 'default', ownerEntryId: null, updatedBy: actorId };
            await tx.setting.update({ where: { key: 'account_state' }, data: { value: reset } });
            await tx.auditLog.create({ data: { queueId, event: 'account.auto_reset', actorId, origin, previousState: currentAccount.label, nextState: reset.label, reason: 'owner_entry_ended', safeDetail: { ownerEntryId: currentAccount.ownerEntryId } } });
          }
        }
        if (localOnly) {
          await tx.queueKey.deleteMany({ where: { queueId } });
          await tx.auditLog.create({ data: { queueId, event: 'queue.deleted', actorId, origin, previousState: queue.lifecycleStatus, nextState: 'deleted', reason: 'local_queue_deleted', safeDetail: { activeRemoved: active.length, refundsRequested } } });
          return { status: 'deleted', queue: next, activeRemoved: active.length, refundsRequested };
        }
        if (convertedLocal) {
          const remoteStateVerified = queue.modeTransitionStatus === 'confirmed' && queue.remoteSyncStatus === 'local_only';
          const unresolved = await tx.redemption.findFirst({ where: {
            queueId,
            OR: [
              { remoteStatus: { notIn: ['FULFILLED', 'CANCELED'] } },
              { syncStatus: { not: 'confirmed' } },
            ],
          }, select: { redemptionId: true } });
          const unresolvedFinancialTask = await tx.outbox.findFirst({ where: {
            operationType: { in: ['redemption.cancel', 'redemption.fulfill'] },
            status: { not: 'confirmed' },
            redemption: { queueId },
          }, select: { id: true } });
          const missingFinancialIntent = await tx.redemption.findFirst({ where: {
            queueId,
            expectedStatus: { not: null },
            outbox: { none: { operationType: { in: ['redemption.cancel', 'redemption.fulfill'] } } },
          }, select: { redemptionId: true } });
          if (!remoteStateVerified || unresolved || unresolvedFinancialTask || missingFinancialIntent || refundsRequested > 0) {
            await tx.auditLog.create({ data: { queueId, event: 'queue.local_deletion_requested', actorId, origin, previousState: queue.lifecycleStatus, nextState: 'deleting', reason: 'operator_requested_converted_queue_local_deletion', safeDetail: { historicalRewardId: queue.rewardId, activeRemoved: active.length, refundsRequested } } });
            return { status: 'pending', queue: next, activeRemoved: active.length, refundsRequested };
          }
          const completed = await tx.queue.update({ where: { id: queueId }, data: { lifecycleStatus: 'deleted', deletedAt: now, version: { increment: 1 } } });
          await tx.queueKey.deleteMany({ where: { queueId } });
          await tx.auditLog.create({ data: { queueId, event: 'queue.deleted', actorId, origin, previousState: 'deleting', nextState: 'deleted', reason: 'converted_queue_locally_deleted_reward_preserved', safeDetail: { historicalRewardId: queue.rewardId, activeRemoved: active.length, refundsRequested } } });
          return { status: 'deleted', queue: completed, activeRemoved: active.length, refundsRequested };
        }
        if (needsPause) {
          await tx.outbox.create({ data: {
            operationType: 'reward.set_open', entityType: 'queue', entityId: queueId,
            idempotencyKey: `queue:${queueId}:reward.delete.pause:${nextVersion}`,
            payload: { isOpen: false, queueVersion: nextVersion, deleteAfterConfirm: true, requestMayHaveReachedTwitch: false },
          } });
        } else {
          await enqueueRewardDeleteIntent(tx, queueId, now);
        }
        await tx.auditLog.create({ data: { queueId, event: 'queue.deletion_requested', actorId, origin, previousState: queue.lifecycleStatus, nextState: 'deleting', reason: 'operator_requested_queue_deletion', safeDetail: { rewardId: queue.rewardId, activeRemoved: active.length, refundsRequested } } });
        return { status: 'pending', queue: next, activeRemoved: active.length, refundsRequested };
      });
    },

    // OPS-22 FT-36 (#100, architect-review-ft36 §1.2-1.5, ft-36-data-engineer-confirmation (a)-(c)): begin, fail and
    // confirm of "cancel deletion". Each is one transaction: queue advisory lock, then `FOR UPDATE` on the queue's
    // `reward.%` rows. The Twitch read runs between them, outside any transaction, with the target in the unclaimable
    // `cancel_verification` status. `redemptions` and `redemption.*` rows are never written here (I2).
    async beginQueueDeletionCancellation({ queueId, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        await tx.$queryRaw`SELECT id FROM outbox WHERE entity_id = ${queueId} AND operation_type LIKE 'reward.%' ORDER BY id FOR UPDATE`;
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        const rewardTasks = await tx.outbox.findMany({ where: { entityId: queueId, operationType: { in: rewardOperationTypes } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
        const decision = decideQueueDeletionCancellation(queue, rewardTasks);
        if (decision.outcome === 'refused') throw repositoryError(decision.code, 'Queue deletion cannot be cancelled in its current state');
        const target = decision.target;
        const payload = payloadObject(target.payload);
        const reservation = (previousStatus) => ({
          status: 'verification_required', operationId: target.id, operationType: target.operationType, queueId, rewardId: queue.rewardId,
          expectedVersion: queue.version, queue, previousStatus,
          // Only a `reward.delete` can carry a possibly-sent DELETE; on a pause task the flag refers to the pause write.
          requestMayHaveReachedTwitch: target.operationType === 'reward.delete' && payload.requestMayHaveReachedTwitch === true,
        });
        // Resume (crash or second click): no new audit row; a legacy row without the key restores to `unknown` (T36-14).
        if (decision.outcome === 'resume') return reservation(cancelVerificationPreviousStatus(target));
        const reserved = await tx.outbox.updateMany({ where: { id: target.id, status: target.status }, data: {
          status: 'cancel_verification', leaseToken: null, leaseUntil: null,
          payload: { ...payload, cancelVerification: { previousStatus: target.status, previousLastError: target.lastError ?? null, requestedAt: clock().toISOString() } },
        } });
        if (reserved.count !== 1) throw repositoryError('QUEUE_DELETION_CANCELLATION_STALE', 'Queue deletion changed during cancellation');
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.deletion_cancel_verification_requested', actorId, origin,
          previousState: target.status, nextState: 'cancel_verification', reason: 'operator_requested_queue_deletion_cancellation',
          safeDetail: {
            rewardId: queue.rewardId, operationId: target.id, operationType: target.operationType,
            deletionState: decision.deletionState, blockReason: decision.blockReason,
            requestMayHaveReachedTwitch: payload.requestMayHaveReachedTwitch === true, safeToDelete: payload.safeToDelete === true,
          },
        } });
        return reservation(target.status);
      });
    },

    /**
     * The read did not prove a paused reward. A non-conclusive read (5xx, network, timeout, 401, stale confirm) restores the
     * previous status (F20, D-36-4); only a conclusive negative read sets `unknown`, except a blocked pause that is merely
     * not paused, which is restored too. Guarded by `WHERE status = 'cancel_verification'` (`count === 1`).
     */
    async failQueueDeletionCancellation({ queueId, operationId, errorCode, conclusive = false, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        await tx.$queryRaw`SELECT id FROM outbox WHERE entity_id = ${queueId} AND operation_type LIKE 'reward.%' ORDER BY id FOR UPDATE`;
        const task = await tx.outbox.findFirst({ where: { id: operationId, entityId: queueId, operationType: { in: QUEUE_DELETION_CANCEL_TARGET_TYPES }, status: 'cancel_verification' } });
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!task || !queue || queue.lifecycleStatus !== 'deleting') return { status: 'not_cancelled', reason: errorCode, queue: queue ?? null };
        const previousStatus = cancelVerificationPreviousStatus(task);
        const restored = !conclusive || (task.operationType === 'reward.set_open' && errorCode === 'queue_delete_cancel_reward_not_paused');
        const nextStatus = restored ? previousStatus : 'unknown';
        const payload = withoutCancelVerification(task.payload);
        // C-2: a 401 read keeps the worker's marker in `last_error`, so the projection and the FT-26 re-arm still see the
        // task; the refusal reason and the audit row keep `authorization_required`.
        const storedError = errorCode === 'authorization_required' ? REWARD_AUTHORIZATION_REQUIRED : errorCode;
        const changed = await tx.outbox.updateMany({ where: { id: task.id, status: 'cancel_verification' }, data: {
          status: nextStatus, lastError: storedError, leaseToken: null, leaseUntil: null, payload,
        } });
        if (changed.count !== 1) return { status: 'not_cancelled', reason: errorCode, queue };
        if (errorCode === 'queue_delete_reward_diverged') {
          await tx.queue.updateMany({ where: { id: queueId, lifecycleStatus: 'deleting' }, data: { remoteSyncStatus: 'diverged', version: { increment: 1 } } });
        }
        const updatedQueue = await tx.queue.findUnique({ where: { id: queueId } });
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.deletion_cancellation_not_confirmed', actorId, origin,
          previousState: 'cancel_verification', nextState: nextStatus, reason: errorCode,
          safeDetail: { rewardId: queue.rewardId, operationId: task.id, restored, previousStatus },
        } });
        return { status: 'not_cancelled', reason: errorCode, queue: updatedQueue };
      });
    },

    async confirmQueueDeletionCancellation({ queueId, operationId, expectedVersion, reward, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        await tx.$queryRaw`SELECT id FROM outbox WHERE entity_id = ${queueId} AND operation_type LIKE 'reward.%' ORDER BY id FOR UPDATE`;
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        const task = await tx.outbox.findFirst({ where: { id: operationId, entityId: queueId, operationType: { in: QUEUE_DELETION_CANCEL_TARGET_TYPES }, status: 'cancel_verification' } });
        if (!queue || !task || queue.lifecycleStatus !== 'deleting') throw repositoryError('QUEUE_DELETION_CANCELLATION_STALE', 'Queue deletion changed during cancellation verification');
        if (queue.version !== expectedVersion) throw repositoryError('QUEUE_DELETION_CANCELLATION_STALE', 'Queue changed during cancellation verification');
        if (!matchesManagedRewardState(reward, queue) || reward.isPaused !== true) throw repositoryError('QUEUE_DELETION_CANCELLATION_UNVERIFIED', 'Twitch reward does not match the paused managed queue');
        const rewardTasks = await tx.outbox.findMany({ where: { entityId: queueId, operationType: { in: rewardOperationTypes } } });
        if (rewardTasks.some(({ status }) => status === 'processing')) throw repositoryError('QUEUE_REWARD_OPERATION_PROCESSING', 'A Twitch reward operation is still processing');
        const payload = withoutCancelVerification(task.payload);
        const changedTask = await tx.outbox.updateMany({ where: { id: task.id, status: 'cancel_verification' }, data: {
          status: 'cancelled', lastError: 'queue_deletion_cancelled_by_operator', leaseToken: null, leaseUntil: null, payload,
        } });
        if (changedTask.count !== 1) throw repositoryError('QUEUE_DELETION_CANCELLATION_STALE', 'Queue deletion changed during cancellation verification');
        // Every other non-final deletion task of this queue (the delete or its pause) is cancelled with it; history stays.
        const otherIds = rewardTasks
          .filter((other) => other.id !== task.id && CANCELLABLE_DELETE_STATUSES.includes(other.status)
            && (other.operationType === 'reward.delete' || (other.operationType === 'reward.set_open' && payloadObject(other.payload).deleteAfterConfirm === true)))
          .map(({ id }) => id);
        const others = otherIds.length ? await tx.outbox.updateMany({ where: { id: { in: otherIds }, status: { in: CANCELLABLE_DELETE_STATUSES } }, data: {
          status: 'cancelled', lastError: 'queue_deletion_cancelled_by_operator', leaseToken: null, leaseUntil: null,
        } }) : { count: 0 };
        const changedQueue = await tx.queue.updateMany({ where: { id: queueId, lifecycleStatus: 'deleting', version: expectedVersion }, data: {
          lifecycleStatus: 'active', isArchived: true, isOpen: false, remoteSyncStatus: 'synced', version: { increment: 1 },
        } });
        if (changedQueue.count !== 1) throw repositoryError('QUEUE_DELETION_CANCELLATION_STALE', 'Queue changed during cancellation verification');
        const financialTasksLeftRunning = await tx.outbox.count({ where: { operationType: { in: financialOperationTypes }, status: { in: ['pending', 'retry', 'processing'] }, redemption: { queueId } } });
        const updatedQueue = await tx.queue.findUnique({ where: { id: queueId } });
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.deletion_cancelled', actorId, origin, previousState: 'deleting', nextState: 'active_closed_archived', reason: 'operator_cancelled_queue_deletion_after_reward_verification',
          safeDetail: { rewardId: queue.rewardId, operationId: task.id, remoteSyncStatus: 'synced', isPaused: true, cancelledTasks: 1 + others.count, financialTasksLeftRunning },
        } });
        return { status: 'cancelled', queue: updatedQueue };
      });
    },

    async resetCurrentAccount(actorId = null) {
      return transact(async (tx) => {
        await lockCurrentAccount(tx);
        const current = await tx.setting.findUnique({ where: { key: 'account_state' } });
        const previous = current?.value ?? { label: 'Streamer', source: 'default', ownerEntryId: null, defaultLabel: 'Streamer' };
        const next = { ...previous, label: previous.defaultLabel || 'Streamer', source: 'default', ownerEntryId: null, updatedBy: actorId };
        await tx.setting.upsert({ where: { key: 'account_state' }, create: { key: 'account_state', value: next }, update: { value: next } });
        await tx.auditLog.create({ data: { event: 'account.reset', origin: 'panel', actorId, previousState: previous.label, nextState: next.label, reason: 'account_reset', safeDetail: { source: 'default' } } });
        return next;
      });
    },

    async setDefaultAccountLabel(label, actorId = null) {
      validateAccountLabel(label);
      return transact(async (tx) => {
        await lockCurrentAccount(tx);
        const current = await tx.setting.findUnique({ where: { key: 'account_state' } });
        const previous = current?.value ?? { label: 'Streamer', source: 'default', ownerEntryId: null, defaultLabel: 'Streamer' };
        const next = { ...previous, defaultLabel: label.trim(), ...(previous.source === 'default' ? { label: label.trim() } : {}), updatedBy: actorId };
        await tx.setting.upsert({ where: { key: 'account_state' }, create: { key: 'account_state', value: next }, update: { value: next } });
        await tx.auditLog.create({ data: { event: 'account.default_label_changed', origin: 'panel', actorId, previousState: previous.defaultLabel || 'Streamer', nextState: next.defaultLabel, reason: 'default_account_label_changed', safeDetail: { source: next.source, ownerEntryId: next.ownerEntryId } } });
        return next;
      });
    },


    async enqueueCallNotification({ entryId, queueId, previousPosition }) {
      return transact(async (tx) => {
        const entry = await tx.entry.findUnique({ where: { id: entryId } });
        if (!entry || entry.queueId !== queueId || entry.status !== 'called') return { status: 'cancelled' };
        // OPS-31 P3: an entry that was skipped and is called again reuses its row (the key is unique per entry); a row that is
        // still waiting to be sent keeps its place, and one being sent is left alone.
        const callKey = `chat.call:${entryId}`;
        const previous = await tx.outbox.findUnique({ where: { idempotencyKey: callKey } });
        if (previous) {
          if (['pending', 'retry', 'processing'].includes(previous.status)) return previous;
          return tx.outbox.update({ where: { id: previous.id }, data: {
            status: 'pending', attempts: 0, nextAttemptAt: clock(), lastError: null, leaseToken: null, leaseUntil: null,
            payload: isCallPosition(previousPosition) ? { previousPosition } : {},
          } });
        }
        return tx.outbox.create({ data: {
          operationType: 'chat.call', entityType: 'entry', entityId: entryId,
          idempotencyKey: `chat.call:${entryId}`, payload: isCallPosition(previousPosition) ? { previousPosition } : {}, entryId,
        } });
      });
    },

    async resendCallNotification({ entryId, actorId = null }) {
      const entry = await prisma.entry.findUnique({ where: { id: entryId } });
      if (!entry) return { status: 'entry_not_found' };
      return withQueueTransaction(transact, entry.queueId, async (tx) => {
        const current = await tx.entry.findUnique({ where: { id: entryId } });
        if (!current || current.status !== 'called') return { status: 'entry_not_called' };
        const task = await tx.outbox.findUnique({ where: { idempotencyKey: `chat.call:${entryId}` } });
        if (!task) return { status: 'notification_not_found' };
        if (task.status === 'processing') return { status: 'already_processing' };
        if (['pending'].includes(task.status)) return { status: 'already_queued' };
        await tx.outbox.update({ where: { id: task.id }, data: {
          status: 'pending', attempts: 0, nextAttemptAt: clock(), lastError: null, leaseToken: null, leaseUntil: null,
        } });
        await tx.auditLog.create({ data: {
          queueId: entry.queueId, entryId, event: 'entry.call_notification_resent', actorId, origin: 'panel',
          previousState: task.status, nextState: 'pending', reason: 'operator_call_notification_resend',
          safeDetail: { callDeadlinePreserved: true },
        } });
        return { status: 'queued', entryId };
      });
    },

    async recordCallNotificationResult({ entryId, sent, timeoutMin }) {
      if (!sent) return null;
      const initial = await prisma.entry.findUnique({ where: { id: entryId }, select: { queueId: true } });
      if (!initial) return null;
      return withQueueTransaction(transact, initial.queueId, async (tx) => {
        const entry = await tx.entry.findUnique({ where: { id: entryId }, include: { queue: { select: { callTimeoutMin: true, uidMode: true, showUidOnCall: true } } } });
        if (!entry || entry.queueId !== initial.queueId || entry.status !== 'called' || entry.callAcknowledgedAt || entry.callNotifiedAt) return null;
        const now = clock();
        const duration = Number.isInteger(timeoutMin) ? timeoutMin : entry.queue.callTimeoutMin;
        const deadline = duration === null ? null : new Date(now.getTime() + duration * 60_000);
        const updated = await tx.entry.update({ where: { id: entryId }, data: { callNotifiedAt: now, callDeadlineAt: deadline, version: { increment: 1 } } });
        await tx.auditLog.create({ data: { queueId: entry.queueId, entryId, redemptionId: entry.redemptionId, event: 'entry.call_notified', origin: 'chat', reason: 'chat_delivery_confirmed', safeDetail: { deadlineConfigured: deadline !== null } } });
        return updated;
      });
    },

    async listPendingCallNotifications() {
      return prisma.outbox.findMany({ where: { operationType: 'chat.call', status: { in: ['pending', 'retry'] } }, include: { entry: { include: { queue: true } } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    },

    async claimNextChatNotification({ now = clock(), leaseMs = 30_000 } = {}) {
      const eligible = { OR: [
        { status: { in: ['pending', 'retry'] }, nextAttemptAt: { lte: now } },
        { status: 'processing', leaseUntil: { lte: now } },
      ] };
      const candidates = await prisma.outbox.findMany({ where: { operationType: 'chat.call', ...eligible }, orderBy: [{ nextAttemptAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }], take: 20, select: { id: true, entryId: true } });
      for (const candidate of candidates) {
        const initial = candidate.entryId ? await prisma.entry.findUnique({ where: { id: candidate.entryId }, select: { queueId: true } }) : null;
        if (!initial) {
          await prisma.outbox.updateMany({ where: { id: candidate.id, operationType: 'chat.call', ...eligible }, data: { status: 'cancelled', lastError: 'entry_not_called', leaseToken: null, leaseUntil: null } });
          continue;
        }
        const claimed = await withQueueTransaction(transact, initial.queueId, async (tx) => {
          const task = await tx.outbox.findFirst({ where: { id: candidate.id, operationType: 'chat.call', ...eligible } });
          if (!task) return null;
          const entry = await tx.entry.findUnique({ where: { id: candidate.entryId }, include: { queue: true } });
          if (!entry || entry.queueId !== initial.queueId || entry.status !== 'called' || entry.callAcknowledgedAt) {
            const reason = entry?.callAcknowledgedAt ? 'call_presence_acknowledged' : 'entry_not_called';
            await tx.outbox.update({ where: { id: task.id }, data: { status: 'cancelled', lastError: reason, leaseToken: null, leaseUntil: null } });
            return null;
          }
          const updated = await tx.outbox.update({ where: { id: task.id }, data: { status: 'processing', attempts: { increment: 1 }, leaseUntil: new Date(now.getTime() + leaseMs), leaseToken: randomUUID() } });
          let previousPosition = isCallPosition(task.payload?.previousPosition) ? task.payload.previousPosition : null;
          if (previousPosition === null) {
            const transition = await tx.auditLog.findFirst({
              where: { entryId: entry.id, event: 'entry.transitioned', previousState: 'waiting', nextState: 'called' },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { safeDetail: true },
            });
            previousPosition = isCallPosition(transition?.safeDetail?.previousPosition) ? transition.safeDetail.previousPosition : null;
          }
          return { id: updated.id, entryId: updated.entryId, attempts: updated.attempts, leaseToken: updated.leaseToken, entry, previousPosition };
        });
        if (claimed) return claimed;
      }
      return null;
    },

    async finishCallNotification(outboxId, { status, errorCode = null, nextAttemptAt = null }) {
      return prisma.outbox.updateMany({ where: { id: outboxId, status: { in: ['pending', 'retry', 'processing'] } }, data: {
        status, lastError: errorCode, leaseToken: null, leaseUntil: null,
        ...(status === 'retry' && nextAttemptAt instanceof Date ? { nextAttemptAt } : {}),
      } });
    },

    async getQueueByKey(key) {
      return prisma.queue.findFirst({ where: { keys: { some: { key } }, lifecycleStatus: { not: 'deleted' } } });
    },

    async getQueueById(id) { return prisma.queue.findUnique({ where: { id } }); },
    async getEntry(id) { return prisma.entry.findUnique({ where: { id } }); },

    async updateLocalQueueSettings({ queueId, expectedVersion, settings, actorId = null, origin = 'panel' }) {
      const localSettings = new Set(['callTimeoutMin', 'callMessage', 'showUidInList', 'showUidInOverlay', 'showUidOnCall', 'autoSwitchAccount', 'refundIfRemovedWhileCalled', 'refundOnNoShow', 'refundIfViewerLeavesCalled', 'noticeJoined', 'noticeService', 'noticeState', 'noticeReordered', 'noticePoints', 'settlement', 'refundGroups']);
      if (Object.keys(settings).some((key) => !localSettings.has(key))) throw repositoryError('INVALID_LOCAL_QUEUE_SETTING', 'A local settings update contains a Twitch-managed field');
      // OPS-31 P5 (FT-74): the settlement setting and the refund groups. AC 30: `refund_on_end` is refused until P7 (one code flag).
      if ('settlement' in settings && !SETTLEMENT_MODES.includes(settings.settlement)) throw repositoryError('INVALID_LOCAL_QUEUE_SETTING', 'The settlement setting is invalid');
      if ('settlement' in settings && settings.settlement === 'refund_on_end' && !REFUND_ON_END_DELIVERED) {
        throw Object.assign(repositoryError('SETTLEMENT_MODE_UNAVAILABLE', 'The refund at the end of the service is not available yet'), { reason: 'not_delivered' });
      }
      const groupList = 'refundGroups' in settings ? normalizeRefundGroups(settings.refundGroups) : undefined;
      if (groupList === null) throw repositoryError('INVALID_LOCAL_QUEUE_SETTING', 'The refund groups are invalid');
      const columnSettings = Object.fromEntries(Object.entries(settings).filter(([key]) => key !== 'refundGroups'));
      const data = { ...columnSettings, ...(groupList ? refundGroupColumnsFor(groupList) : {}) };
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus === 'deleted') throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (queue.lifecycleStatus !== 'active') throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot be edited');
        if (queue.version !== expectedVersion) throw repositoryError('STALE_QUEUE_VERSION', 'Queue changed since it was loaded');
        const updated = await tx.queue.update({ where: { id: queueId }, data: { ...data, version: { increment: 1 } } });
        const aliases = await tx.queueKey.findMany({
          where: { queueId, keyType: 'alias' }, orderBy: { key: 'asc' }, select: { key: true },
        });
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.settings_updated', actorId, origin,
          safeDetail: { updatedFields: Object.keys(settings).sort(), uidMode: updated.uidMode },
        } });
        const previousGroups = refundGroupsOf(queue);
        const nextGroups = refundGroupsOf(updated);
        if (updated.settlement !== queue.settlement || previousGroups.join(',') !== nextGroups.join(',')) {
          await tx.auditLog.create({ data: {
            queueId, event: 'queue.settlement_changed', actorId, origin,
            previousState: queue.settlement, nextState: updated.settlement,
            safeDetail: { previousGroups, nextGroups },
          } });
        }
        return { ...updated, aliases: aliases.map(({ key }) => key) };
      });
    },

    /** OPS-31 P5b (AC 35): the stored settlement policy of one queue in its API shape, or `null` when the queue does not exist. */
    async getQueueSettlementPolicy(queueId) {
      const stored = await loadStoredSettlementPolicy(prisma, queueId);
      if (!stored || stored.lifecycleStatus === 'deleted') return null;
      return policyDto(stored, { enforcementActive: settlementEnforcementActive });
    },

    /**
     * OPS-31 P5b (AC 35, design 3.10, 3.14 D): edit the policy under the queue lock. Order inside the lock: the queue must be
     * editable, the revision must match (`SETTLEMENT_POLICY_STALE`), then the change is narrowed to real differences; an equal
     * body writes nothing and keeps the revision; `legacy` cannot be selected again; until P7 any real change is refused
     * (`policy_not_active`) and the whole call is atomic. The values and the new revision go in the SAME update.
     * @param {{queueId: string, expectedPolicyRev: number, changes: Record<string, unknown>, actorId?: string|null, origin?: string}} input
     */
    async updateQueueSettlementPolicy({ queueId, expectedPolicyRev, changes, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const stored = await loadStoredSettlementPolicy(tx, queueId);
        if (!stored || stored.lifecycleStatus === 'deleted') throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (stored.lifecycleStatus !== 'active' || stored.isArchived) throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot be edited');
        if (stored.rev !== expectedPolicyRev) {
          throw Object.assign(repositoryError('SETTLEMENT_POLICY_STALE', 'The settlement policy changed since it was loaded'), { settlementPolicyRev: stored.rev });
        }
        const changed = changedFields(stored, changes);
        if (Object.keys(changed).length === 0) return policyDto(stored, { enforcementActive: settlementEnforcementActive });
        const refusal = refusalFor(stored, changed, { enforcementActive: settlementEnforcementActive });
        if (refusal) throw Object.assign(repositoryError('SETTLEMENT_MODE_UNAVAILABLE', 'The settlement policy cannot be changed this way'), { reason: refusal.reason });
        const columnOf = {
          onCloseSwitchOff: 'settlementOnCloseSwitchOff', onDirectConclusion: 'settlementOnDirectConclusion',
          onModeratorConclude: 'settlementOnModeratorConclude', onChatClear: 'settlementOnChatClear',
          reentryRefundCap: 'reentryRefundCap', reentryWindowHours: 'reentryWindowHours',
          reentryCapHold: 'reentryCapHold', reentryCapCountsManual: 'reentryCapCountsManual',
        };
        // One statement carries the values and the increment, guarded by the revision read under the lock.
        const written = await tx.queue.updateMany({
          where: { id: queueId, settlementPolicyRev: expectedPolicyRev },
          data: { ...Object.fromEntries(Object.entries(changed).map(([field, value]) => [columnOf[field], value])), settlementPolicyRev: { increment: 1 } },
        });
        if (written.count !== 1) {
          throw Object.assign(repositoryError('SETTLEMENT_POLICY_STALE', 'The settlement policy changed since it was loaded'), { settlementPolicyRev: stored.rev });
        }
        const next = await loadStoredSettlementPolicy(tx, queueId);
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.settlement_policy_changed', actorId, origin,
          // Closed-set values, numbers and booleans only: no viewer identifier, no label, no free text.
          safeDetail: {
            fields: Object.keys(changed).sort(),
            previous: Object.fromEntries(Object.keys(changed).map((field) => [field, stored[field]])),
            next: Object.fromEntries(Object.keys(changed).map((field) => [field, next[field]])),
            policyRev: next.rev,
          },
        } });
        return policyDto(next, { enforcementActive: settlementEnforcementActive });
      });
    },

    async updateQueueRewardSettings({ queueId, expectedVersion, settings, actorId = null, origin = 'panel' }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus === 'deleted') throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        if (queue.lifecycleStatus !== 'active') throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot be edited');
        if (queue.version !== expectedVersion) throw repositoryError('STALE_QUEUE_VERSION', 'Queue changed since it was loaded');
        const activeUpdate = await tx.outbox.findFirst({ where: { entityId: queueId, operationType: 'reward.update', status: { in: ['pending', 'retry', 'processing', 'unknown'] } }, select: { id: true } });
        if (activeUpdate) throw repositoryError('QUEUE_REWARD_UPDATE_PENDING', 'A reward update is already pending');
        if (!queue.rewardId || !['synced', 'synced_manual'].includes(queue.remoteSyncStatus)) throw repositoryError('QUEUE_REWARD_NOT_READY', 'Managed Twitch reward is not synchronized');
        const previous = {
          title: queue.title, cost: queue.cost, prompt: queue.rewardPrompt, uidMode: queue.uidMode,
          maxRedemptionsPerStream: queue.maxRedemptionsPerStream,
          maxRedemptionsPerUserPerStream: queue.maxRedemptionsPerUserPerStream,
          globalCooldownSeconds: queue.globalCooldownSeconds,
        };
        const nextVersion = queue.version + 1;
        const nextUidMode = settings.uidMode ?? queue.uidMode;
        const updated = await tx.queue.update({ where: { id: queueId }, data: {
          ...settings, remoteSyncStatus: 'pending_update', version: nextVersion,
        } });
        if (nextUidMode === 'hidden') {
          await tx.entry.updateMany({ where: { queueId, uid: { not: null } }, data: { uid: null, version: { increment: 1 } } });
          await tx.outbox.updateMany({
            where: { operationType: 'chat.call', status: { in: ['pending', 'retry', 'processing'] }, entry: { is: { queueId } } },
            data: { status: 'cancelled', payload: {} },
          });
        }
        await tx.outbox.create({ data: {
          operationType: 'reward.update', entityType: 'queue', entityId: queueId,
          idempotencyKey: `queue:${queueId}:reward.update:${nextVersion}`,
          payload: { queueVersion: nextVersion, requestMayHaveReachedTwitch: false, previous },
        } });
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.reward_settings_requested', actorId, origin,
          previousState: 'synced', nextState: 'pending_update', reason: 'managed_reward_settings_changed',
          safeDetail: { rewardId: queue.rewardId, updatedFields: Object.keys(settings).sort(), uidMode: updated.uidMode },
        } });
        return { status: 'pending', queue: updated };
      });
    },

    async callSpecificEntry({ queueId, entryId, actorId = null, calledAt = clock(), decideTransition }) {
      if (typeof decideTransition !== 'function') throw repositoryError('DOMAIN_TRANSITION_REQUIRED', 'Queue transitions must use the domain service');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active') throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot call entries');
        ensureQueueCanBeCalled(queue);
        const entry = await tx.entry.findFirst({ where: { id: entryId, queueId, status: 'waiting' } });
        if (!entry) throw repositoryError('ENTRY_NOT_WAITING', 'Entry is not waiting in this queue');
        decideTransition({ entry, queue, input: { to: 'called', origin: 'panel', actorId, reason: 'operator_call' } });
        const updated = await tx.entry.update({ where: { id: entryId }, data: { status: 'called', position: null, calledAt, callNotifiedAt: null, callDeadlineAt: null, callAcknowledgedAt: null, version: { increment: 1 } } });
        await renumberWaitingEntries(tx, queueId);
        await tx.auditLog.create({ data: { queueId, entryId, redemptionId: entry.redemptionId, event: 'entry.transitioned', actorId, origin: 'panel', previousState: 'waiting', nextState: 'called', reason: 'operator_call', safeDetail: { previousPosition: entry.position } } });
        await applyAutomaticAccountSwitch(tx, { entry: updated, actorId });
        return { ...updated, previousPosition: entry.position };
      });
    },

    async listEntriesByStatus(queueId, statuses) {
      return prisma.entry.findMany({ where: { queueId, status: { in: statuses } }, orderBy: [{ priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] });
    },

    async listQueueChatEntries(queueId) {
      const [waiting, called, inProgress, totalWaiting] = await Promise.all([
        prisma.entry.findMany({ where: { queueId, status: 'waiting' }, orderBy: [{ priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }], take: 5 }),
        prisma.entry.findMany({ where: { queueId, status: 'called' }, orderBy: [{ calledAt: 'asc' }, { createdAt: 'asc' }] }),
        prisma.entry.findMany({ where: { queueId, status: 'in_progress' }, orderBy: [{ startedAt: 'asc' }, { createdAt: 'asc' }] }),
        prisma.entry.count({ where: { queueId, status: 'waiting' } }),
      ]);
      return { waiting, called, inProgress, totalWaiting };
    },

    async callNext({ queueId, count = 1, calledAt = clock(), actorId = null, origin = 'panel', decideTransition }) {
      if (typeof decideTransition !== 'function') throw repositoryError('DOMAIN_TRANSITION_REQUIRED', 'Queue transitions must use the domain service');
      if (!Number.isInteger(count) || count < 1 || count > 10) throw repositoryError('INVALID_CALL_COUNT', 'Call count must be between one and ten');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active') throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue cannot call entries');
        ensureQueueCanBeCalled(queue);
        const waiting = await tx.entry.findMany({ where: { queueId, status: 'waiting' }, orderBy: [{ priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }], take: count });
        const selected = [];
        for (const entry of waiting) {
          decideTransition({ entry, queue, input: { to: 'called', origin, actorId, reason: 'operator_call' } });
          const updated = await tx.entry.update({ where: { id: entry.id }, data: { status: 'called', position: null, calledAt, callNotifiedAt: null, callDeadlineAt: null, callAcknowledgedAt: null, version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId, entryId: entry.id, redemptionId: entry.redemptionId, event: 'entry.transitioned', actorId, origin, previousState: 'waiting', nextState: 'called', reason: 'operator_call', safeDetail: { previousPosition: entry.position } } });
          selected.push({ ...updated, previousPosition: entry.position });
        }
        if (count === 1 && selected.length === 1) await applyAutomaticAccountSwitch(tx, { entry: selected[0], actorId, origin });
        await renumberWaitingEntries(tx, queueId);
        return selected;
      });
    },

    async getActiveEntryForUser(queueId, twitchUserId) {
      return prisma.entry.findFirst({ where: { queueId, twitchUserId, status: { in: activeStatuses } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    },

    async listExpiredCalledEntries(cutoff = clock()) {
      return prisma.entry.findMany({ where: { status: 'called', callAcknowledgedAt: null, callDeadlineAt: { lte: cutoff } }, orderBy: [{ callDeadlineAt: 'asc' }, { id: 'asc' }] });
    },

    async acknowledgeCallPresence({ queueId, twitchUserId, actorId = twitchUserId, at = clock() }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const entry = await tx.entry.findFirst({ where: { queueId, twitchUserId, status: 'called' }, orderBy: [{ calledAt: 'desc' }, { createdAt: 'desc' }] });
        if (!entry) return { status: 'not_called' };
        if (entry.callAcknowledgedAt) return { status: 'already_acknowledged', entry };
        const updated = await tx.entry.update({ where: { id: entry.id }, data: { callAcknowledgedAt: at, callDeadlineAt: null, version: { increment: 1 } } });
        await tx.auditLog.create({ data: { queueId, entryId: entry.id, redemptionId: entry.redemptionId, event: 'entry.call_presence_acknowledged', actorId, origin: 'chat', reason: 'viewer_acknowledged_presence', safeDetail: { calledAt: entry.calledAt?.toISOString?.() ?? null } } });
        return { status: 'acknowledged', entry: updated };
      });
    },

    async listQueueProjection() {
      const queues = await prisma.queue.findMany({
        where: { lifecycleStatus: { not: 'deleted' } },
        include: { keys: true, entries: { where: { status: { in: activeStatuses } }, orderBy: [{ status: 'asc' }, { priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }] } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      const deletionFacts = await loadQueueDeletionFacts(prisma, queues.filter(({ lifecycleStatus }) => lifecycleStatus === 'deleting').map(({ id }) => id));
      const pending = await loadPendingDecisionCounts(prisma, queues.map(({ id }) => id));
      const absent = await loadAbsentGroups(prisma, queues.map(({ id }) => id));
      return queues.map((queue) => ({
        ...(absent ? { absent: absent.get(queue.id) } : {}),
        ...(pending ? { pendingDecisions: pendingDecisionsOf(pending, queue.id) } : {}),
        ...(deletionFacts.has(queue.id) ? { deletion: deletionFacts.get(queue.id) } : {}),
        id: queue.id, slug: queue.slug, aliases: queue.keys.filter(({ keyType }) => keyType === 'alias').map(({ key }) => key),
        title: queue.title, rewardPrompt: queue.rewardPrompt, cost: queue.cost, uidMode: queue.uidMode,
        queueMode: queue.queueMode, rewardOrigin: queue.rewardOrigin, modeTransitionStatus: queue.modeTransitionStatus, rewardId: queue.rewardId,
        maxRedemptionsPerStream: queue.maxRedemptionsPerStream,
        maxRedemptionsPerUserPerStream: queue.maxRedemptionsPerUserPerStream,
        globalCooldownSeconds: queue.globalCooldownSeconds,
        callMessage: queue.callMessage, callTimeoutMin: queue.callTimeoutMin,
        showUidInList: queue.showUidInList, showUidInOverlay: queue.showUidInOverlay, showUidOnCall: queue.showUidOnCall,
        autoSwitchAccount: queue.autoSwitchAccount,
        refundIfRemovedWhileCalled: queue.refundIfRemovedWhileCalled,
        refundOnNoShow: queue.refundOnNoShow,
        refundIfViewerLeavesCalled: queue.refundIfViewerLeavesCalled,
        noticeJoined: queue.noticeJoined, noticeService: queue.noticeService, noticeState: queue.noticeState,
        noticeReordered: queue.noticeReordered, noticePoints: queue.noticePoints,
        settlement: queue.settlement, refundGroups: refundGroupsOf(queue),
        isOpen: queue.isOpen, isArchived: queue.isArchived, lifecycleStatus: queue.lifecycleStatus,
        remoteSyncStatus: queue.remoteSyncStatus, version: queue.version,
        entries: queue.entries.map((entry) => ({
          id: entry.id, userId: entry.twitchUserId, userLogin: entry.userLogin, displayName: entry.displayName,
          uid: queue.uidMode === 'visible' && queue.showUidInOverlay ? entry.uid : null,
          status: entry.status, priorityClass: entry.priorityClass, priorityReason: entry.priorityReason,
          position: entry.position, version: entry.version,
          calledAt: entry.calledAt, callNotifiedAt: entry.callNotifiedAt, callDeadlineAt: entry.callDeadlineAt,
        })),
      }));
    },

    /** OPS-22 FT-26 (AC 15): durable facts behind the deletion projection; codes and counts only. */
    async getQueueDeletionFacts(queueIds = []) {
      return loadQueueDeletionFacts(prisma, queueIds);
    },

    async listQueueHistoryProjection(queueId, { limit = 100 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw repositoryError('INVALID_HISTORY_LIMIT', 'History limit must be between 1 and 200');
      const entries = await prisma.entry.findMany({
        where: { queueId, status: { in: ['completed', 'removed', 'no_show'] } },
        select: { id: true, userLogin: true, displayName: true, status: true, finishedAt: true, terminalReason: true },
        orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
        take: limit,
      });
      return entries;
    },

    async listManagedQueues() {
      return prisma.queue.findMany({
        where: { rewardId: { not: null }, lifecycleStatus: { not: 'deleted' } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
    },

    /** @param {{limit?: number, leaseMs?: number}} [options] */
    async claimConvertedTombstoneReconciliationPage({ limit = 10, leaseMs = 15 * 60 * 1000 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(leaseMs) || leaseMs < 1_000) {
        throw repositoryError('INVALID_RECONCILIATION_PAGE', 'Tombstone reconciliation page is invalid');
      }
      return transact(async (tx) => {
        await lockScopedOperation(tx, convertedTombstoneCursorLockKey);
        const now = clock();
        const setting = await tx.setting.findUnique({ where: { key: convertedTombstoneCursorSettingKey } });
        const cursor = parseConvertedTombstoneCursor(setting?.value, now);
        if (cursor.leaseId) return { status: 'busy', queues: [], leaseId: null, revision: cursor.revision, wrapped: false };
        const where = {
          rewardId: { not: null }, lifecycleStatus: 'deleted',
          ...(cursor.lastId ? { id: { gt: cursor.lastId } } : {}),
        };
        let queues = await tx.queue.findMany({ where, orderBy: { id: 'asc' }, take: limit });
        let wrapped = false;
        if (!queues.length && cursor.lastId) {
          queues = await tx.queue.findMany({
            where: { rewardId: { not: null }, lifecycleStatus: 'deleted' },
            orderBy: { id: 'asc' }, take: limit,
          });
          wrapped = true;
        }
        const leaseId = randomUUID();
        const next = {
          schemaVersion: 1, revision: cursor.revision + 1, lastId: wrapped ? null : cursor.lastId,
          leaseId, leaseUntil: new Date(now.getTime() + leaseMs).toISOString(),
        };
        await tx.setting.upsert({
          where: { key: convertedTombstoneCursorSettingKey },
          create: { key: convertedTombstoneCursorSettingKey, value: next },
          update: { value: next },
        });
        return { status: 'acquired', queues, leaseId, revision: next.revision, wrapped };
      });
    },

    /** @param {{leaseId: string, lastQueueId?: string|null, complete?: boolean}} input */
    async completeConvertedTombstoneReconciliationPage({ leaseId, lastQueueId = null, complete = true }) {
      if (typeof leaseId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leaseId)
          || !(lastQueueId === null || (typeof lastQueueId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lastQueueId)))
          || typeof complete !== 'boolean') return false;
      return transact(async (tx) => {
        await lockScopedOperation(tx, convertedTombstoneCursorLockKey);
        const now = clock();
        const setting = await tx.setting.findUnique({ where: { key: convertedTombstoneCursorSettingKey } });
        const cursor = parseConvertedTombstoneCursor(setting?.value, now);
        if (cursor.leaseId !== leaseId || !setting?.value?.leaseUntil || Date.parse(setting.value.leaseUntil) <= now.getTime()) return false;
        const next = {
          schemaVersion: 1, revision: cursor.revision + 1,
          lastId: complete ? lastQueueId : cursor.lastId,
          leaseId: null, leaseUntil: null,
        };
        await tx.setting.update({ where: { key: convertedTombstoneCursorSettingKey }, data: { value: next } });
        return true;
      });
    },

    async listActiveRedemptionEntries(queueId) {
      return prisma.entry.findMany({
        where: { queueId, source: 'redemption', status: { in: activeStatuses } },
        include: { redemption: { select: { rewardId: true, remoteStatus: true } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
    },

    async listUnresolvedRedemptions(queueId) {
      return prisma.redemption.findMany({
        where: { queueId, OR: [
          { remoteStatus: { notIn: ['FULFILLED', 'CANCELED'] } },
          { syncStatus: { in: ['pending', 'unknown'] } },
          { outbox: { some: {
            operationType: { in: ['redemption.cancel', 'redemption.fulfill'] },
            status: { in: ['pending', 'processing', 'retry', 'unknown', 'conflict'] },
          } } },
        ] },
        include: { entry: { select: { id: true, twitchUserId: true, userLogin: true, displayName: true, status: true } } },
        orderBy: [{ redeemedAt: 'asc' }, { redemptionId: 'asc' }],
      });
    },

    async markQueueRemoteDivergence(queueId, reason, expectedVersion) {
      if (!isSafeReason(reason)) throw repositoryError('INVALID_AUDIT_REASON', 'Remote divergence reason is invalid');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active' || (Number.isInteger(expectedVersion) && queue.version !== expectedVersion)) return false;
        const updated = await tx.queue.update({ where: { id: queueId }, data: { remoteSyncStatus: 'diverged', version: { increment: 1 } } });
        await tx.auditLog.create({ data: { queueId, event: 'queue.remote_divergence', origin: 'reconciliation', previousState: queue.remoteSyncStatus, nextState: 'diverged', reason, safeDetail: { observedVersion: queue.version } } });
        return updated;
      });
    },

    async markQueueRemoteUnknown(queueId, reason, expectedVersion) {
      if (!isSafeReason(reason)) throw repositoryError('INVALID_AUDIT_REASON', 'Remote verification reason is invalid');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.lifecycleStatus !== 'active' || (Number.isInteger(expectedVersion) && queue.version !== expectedVersion)) return false;
        const updated = await tx.queue.update({ where: { id: queueId }, data: { remoteSyncStatus: 'unknown', version: { increment: 1 } } });
        await tx.auditLog.create({ data: { queueId, event: 'queue.remote_verification_unknown', origin: 'reconciliation', previousState: queue.remoteSyncStatus, nextState: 'unknown', reason, safeDetail: { observedVersion: queue.version } } });
        return updated;
      });
    },

    async retireQueueForConfirmedRewardAbsence({ queueId, expectedVersion, rewardId }) {
      if (!Number.isInteger(expectedVersion) || typeof rewardId !== 'string' || !rewardId) return false;
      return withQueueTransaction(transact, queueId, async (tx) => {
        await tx.$queryRaw`SELECT id FROM outbox WHERE entity_id = ${queueId} AND operation_type LIKE 'reward.%' ORDER BY id FOR UPDATE`;
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.rewardId !== rewardId) return false;
        if (queue.lifecycleStatus === 'deleted' && queue.remoteSyncStatus === 'deleted') return queue;
        if (queue.version !== expectedVersion) return false;
        const processingRewardTasks = await tx.outbox.findMany({ where: { entityId: queueId, operationType: { in: rewardOperationTypes }, status: 'processing' }, select: { id: true } });
        if (processingRewardTasks.length) return false;
        const updated = await tx.queue.update({ where: { id: queueId }, data: {
          lifecycleStatus: 'deleted', deletedAt: clock(), isArchived: true, isOpen: false, remoteSyncStatus: 'deleted', version: { increment: 1 },
        } });
        const rewardTasks = await tx.outbox.findMany({ where: { entityId: queueId, operationType: { in: rewardOperationTypes }, status: { in: ['pending', 'retry'] } } });
        for (const task of rewardTasks) {
          const possiblySent = task.payload?.requestMayHaveReachedTwitch === true;
          await tx.outbox.update({ where: { id: task.id }, data: {
            status: possiblySent ? 'unknown' : 'cancelled',
            lastError: possiblySent ? 'reward_absence_operation_outcome_unknown' : 'reward_confirmed_absent',
            leaseToken: null, leaseUntil: null,
          } });
        }
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.reward_absence_confirmed', origin: 'reconciliation',
          previousState: queue.lifecycleStatus, nextState: 'deleted', reason: 'twitch_reward_exact_id_absent',
          safeDetail: { rewardId, observedVersion: queue.version },
        } });
        return updated;
      });
    },

    /** @param {string} queueId @param {{expectedVersion?: number}} [options] */
    async confirmQueueRemoteState(queueId, { expectedVersion } = {}) {
      if (!Number.isInteger(expectedVersion)) return false;
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.remoteSyncStatus !== 'diverged' || !queue.rewardId
          || queue.version !== expectedVersion
          || queue.lifecycleStatus !== 'active' || queue.queueMode === 'manual_only'
          || queue.modeTransitionStatus !== 'none') return false;
        const updated = await tx.queue.updateMany({
          where: { id: queue.id, version: expectedVersion, remoteSyncStatus: 'diverged' },
          data: { remoteSyncStatus: 'synced', version: { increment: 1 } },
        });
        if (updated.count !== 1) return false;
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.remote_state_confirmed', origin: 'reconciliation',
          previousState: 'diverged', nextState: 'synced', reason: 'twitch_reward_state_verified',
          safeDetail: { rewardId: queue.rewardId },
        } });
        return true;
      });
    },

    /** @param {string} queueId @param {{expectedVersion?: number, reward?: Record<string, any>}} [options] */
    async confirmConvertedQueueRemoteState(queueId, { expectedVersion, reward } = {}) {
      if (!Number.isInteger(expectedVersion) || !reward || typeof reward !== 'object') return false;
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.version !== expectedVersion || queue.queueMode !== 'manual_only'
          || !queue.rewardId || queue.rewardId !== reward.id
          || !['deleting', 'deleted'].includes(queue.lifecycleStatus)
          || queue.modeTransitionStatus !== 'confirmed' || queue.isOpen
          || reward.autoFulfill !== false || reward.shouldRedemptionsSkipRequestQueue !== false
          || reward.userInputRequired !== (queue.uidMode === 'visible')
          || reward.isEnabled !== true || reward.isPaused !== true) return false;
        if (queue.remoteSyncStatus === 'local_only') return true;
        const updated = await tx.queue.updateMany({
          where: { id: queue.id, version: expectedVersion, remoteSyncStatus: 'diverged', lifecycleStatus: queue.lifecycleStatus },
          data: { remoteSyncStatus: 'local_only', version: { increment: 1 } },
        });
        if (updated.count !== 1) return false;
        await tx.auditLog.create({ data: {
          queueId, event: 'queue.remote_state_confirmed', origin: 'reconciliation',
          previousState: 'diverged', nextState: 'local_only', reason: 'converted_reward_pause_verified',
          safeDetail: { rewardId: queue.rewardId },
        } });
        return true;
      });
    },

    async markRedemptionUnknown(redemptionId, reason) {
      if (!isSafeReason(reason)) throw repositoryError('INVALID_AUDIT_REASON', 'Unknown redemption reason is invalid');
      return transact(async (tx) => {
        // OPS-22 FT-25 (known gap 1, DATA C4): reconciliation marks the redemption and audits; it never moves outbox
        // rows, so it cannot steal a live lease or spend the worker's attempt budget.
        const redemption = await tx.redemption.update({ where: { redemptionId }, data: { syncStatus: 'unknown' } });
        await tx.auditLog.create({ data: { queueId: redemption.queueId, redemptionId, event: 'redemption.state_unknown', origin: 'reconciliation', reason, safeDetail: {} } });
        return { status: 'unknown', redemptionId };
      });
    },

    async clearActiveEntries({ queueId, snapshot, actorId = null, origin = 'panel', decideTransition }) {
      if (typeof decideTransition !== 'function') throw repositoryError('DOMAIN_TRANSITION_REQUIRED', 'Queue transitions must use the domain service');
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
        const active = await tx.entry.findMany({ where: { queueId, status: { in: activeStatuses } }, orderBy: { id: 'asc' } });
        const actualSnapshot = active.map(({ id, version, status, source, redemptionId }) => ({ id, version, status, source, redemptionId }));
        const expectedSnapshot = [...snapshot].sort((left, right) => left.id.localeCompare(right.id));
        if (JSON.stringify(actualSnapshot) !== JSON.stringify(expectedSnapshot)) return { status: 'stale' };
        let refundsRequested = 0;
        const now = clock();
        for (const entry of active) {
          const decision = decideTransition({ entry, queue, input: { to: 'removed', origin, actorId, trigger: 'queue_cleared', reason: 'queue_cleared' } });
          await tx.entry.update({ where: { id: entry.id }, data: { status: 'removed', position: null, finishedAt: now, terminalReason: 'queue_cleared', callDeadlineAt: null, version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId, entryId: entry.id, redemptionId: entry.redemptionId, event: 'entry.transitioned', actorId, origin, previousState: entry.status, nextState: 'removed', reason: 'queue_cleared', safeDetail: { policySnapshot: decision.policySnapshot, financialDecision: decision.financialDecision } } });
          if (decision.financialDecision === 'request_cancel' && entry.redemptionId) {
            if (await requestCancellation(tx, entry.redemptionId, entry.id, { cause: 'queue_cleared', origin, actorId })) refundsRequested += 1;
          }
        }
        await renumberWaitingEntries(tx, queueId);
        if (active.length) await enqueueChatNotice(tx, { kind: 'cleared', queue, now, count: active.length });
        return { status: 'cleared', count: active.length, refundsRequested };
      });
    },

    async createQueue({ slug, aliases = [], title, cost, ...settings }) {
      const normalizedKeys = normalizeQueueKeys({ slug, aliases });
      try {
        return await transact(async (tx) => {
          const queue = await tx.queue.create({ data: { ...NEW_QUEUE_NOTICE_DEFAULTS, ...settings, slug: normalizedKeys.slug, title, cost } });
          await tx.queueKey.createMany({
            data: normalizedKeys.keys.map(({ key, keyType }) => ({ key, keyType, queueId: queue.id })),
          });
          return {
            ...queue,
            aliases: normalizedKeys.keys.filter(({ keyType }) => keyType === 'alias').map(({ key }) => key),
          };
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw repositoryError('DUPLICATE_QUEUE_KEY', 'Queue slug or alias is already in use');
        }
        throw error;
      }
    },

    async createManualQueue({ slug, aliases = [], title, actorId = null, keys: _normalizedKeyEntries, ...settings }) {
      const normalizedKeys = normalizeQueueKeys({ slug, aliases });
      try {
        return await transact(async (tx) => {
          const queue = await tx.queue.create({ data: {
            ...NEW_QUEUE_NOTICE_DEFAULTS,
            ...settings,
            slug: normalizedKeys.slug,
            title,
            cost: null,
            queueMode: 'manual_only',
            rewardOrigin: 'none',
            modeTransitionStatus: 'none',
            remoteSyncStatus: 'local_only',
            isOpen: false,
          } });
          await tx.queueKey.createMany({
            data: normalizedKeys.keys.map(({ key, keyType }) => ({ key, keyType, queueId: queue.id })),
          });
          await tx.auditLog.create({ data: {
            queueId: queue.id,
            event: 'queue.manual_created',
            actorId,
            origin: 'panel',
            nextState: 'manual_only',
            reason: 'local_queue_created',
            safeDetail: { rewardLinked: false },
          } });
          return {
            ...queue,
            aliases: normalizedKeys.keys.filter(({ keyType }) => keyType === 'alias').map(({ key }) => key),
          };
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw repositoryError('DUPLICATE_QUEUE_KEY', 'Queue slug or alias is already in use');
        }
        throw error;
      }
    },

    async createQueueWithRewardIntent({ slug, aliases = [], title, cost, actorId = null, keys: _normalizedKeyEntries, ...settings }) {
      const normalizedKeys = normalizeQueueKeys({ slug, aliases });
      try {
        return await transact(async (tx) => {
          const queue = await tx.queue.create({
            data: {
              ...NEW_QUEUE_NOTICE_DEFAULTS,
              ...settings,
              slug: normalizedKeys.slug,
              title,
              cost,
              queueMode: 'channel_points',
              rewardOrigin: 'bot_created',
              modeTransitionStatus: 'none',
              remoteSyncStatus: 'pending_create',
            },
          });
          await tx.queueKey.createMany({
            data: normalizedKeys.keys.map(({ key, keyType }) => ({ key, keyType, queueId: queue.id })),
          });
          await tx.outbox.create({
            data: {
              operationType: 'reward.create',
              entityType: 'queue',
              entityId: queue.id,
              idempotencyKey: `queue:${queue.id}:reward.create`,
              payload: {
                title: queue.title,
                cost: queue.cost,
                prompt: queue.rewardPrompt,
                uidMode: queue.uidMode,
                maxRedemptionsPerStream: queue.maxRedemptionsPerStream,
                maxRedemptionsPerUserPerStream: queue.maxRedemptionsPerUserPerStream,
                globalCooldownSeconds: queue.globalCooldownSeconds,
              },
            },
          });
          await tx.auditLog.create({
            data: {
              queueId: queue.id,
              event: 'queue.reward_creation_requested',
              actorId,
              origin: 'panel',
              safeDetail: { remoteSyncStatus: 'pending_create' },
            },
          });
          return {
            queue: {
              ...queue,
              aliases: normalizedKeys.keys.filter(({ keyType }) => keyType === 'alias').map(({ key }) => key),
            },
            status: 'pending',
          };
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw repositoryError('DUPLICATE_QUEUE_KEY', 'Queue slug or alias is already in use');
        }
        throw error;
      }
    },

    async claimNextRewardOperation({ now = clock(), leaseMs = 30_000 } = {}) {
      const due = { OR: [
        { status: { in: ['pending', 'retry'] }, nextAttemptAt: { lte: now } },
        { status: 'processing', leaseUntil: { lte: now } },
      ] };
      const candidates = await prisma.outbox.findMany({
        where: { operationType: { in: rewardOperationTypes }, ...due },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 50,
        select: { id: true, entityId: true },
      });
      for (const candidate of candidates) {
        const initialQueue = await prisma.queue.findUnique({ where: { id: candidate.entityId } });
        if (!initialQueue) continue;
        const claimed = await withQueueTransaction(transact, initialQueue.id, async (tx) => {
          await tx.$queryRaw`SELECT id FROM outbox WHERE id = ${candidate.id}::uuid FOR UPDATE`;
          const task = await tx.outbox.findFirst({ where: { id: candidate.id, operationType: { in: rewardOperationTypes }, ...due } });
          if (!task) return null;
          const queue = await tx.queue.findUnique({ where: { id: candidate.entityId } });
          if (!queue) return null;
          const tombstone = queue.lifecycleStatus === 'deleted' && Boolean(queue.rewardId);
          if (tombstone) {
            if (['pending', 'retry'].includes(task.status)) {
              const possiblySent = task.payload?.requestMayHaveReachedTwitch === true;
              await tx.outbox.update({ where: { id: task.id }, data: {
                status: possiblySent ? 'unknown' : 'cancelled',
                lastError: possiblySent ? 'tombstone_mutation_outcome_unknown' : 'tombstone_mutation_suppressed',
                leaseToken: null, leaseUntil: null,
              } });
            } else if (task.status === 'processing') {
              await tx.outbox.update({ where: { id: task.id }, data: { status: 'unknown', lastError: 'tombstone_mutation_outcome_unknown', leaseToken: null, leaseUntil: null } });
            }
            return null;
          }
          const allowed = task.operationType === 'reward.create'
            ? ['pending_create', 'create_unknown'].includes(queue.remoteSyncStatus)
            : task.operationType === 'reward.update'
              ? ['pending_update', 'update_unknown'].includes(queue.remoteSyncStatus)
              : task.operationType === 'reward.set_open'
                ? ['pending_open', 'pending_close'].includes(queue.remoteSyncStatus)
                  || ['pending_pause', 'unknown', 'failed'].includes(queue.modeTransitionStatus)
                : queue.lifecycleStatus === 'deleting' && queue.remoteSyncStatus === 'delete_pending';
          if (!allowed) return null;
          const updated = await tx.outbox.update({ where: { id: task.id }, data: {
            status: 'processing', attempts: { increment: 1 }, leaseUntil: new Date(now.getTime() + leaseMs), leaseToken: randomUUID(),
          } });
          return { ...updated, queue };
        });
        if (claimed) return claimed;
      }
      return null;
    },

    async prepareRewardCreate(outboxId, payload, leaseToken) {
      return transact(async (tx) => {
        const current = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.create' });
        if (!current) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { payload: { ...current.payload, ...payload } } });
        return true;
      });
    },

    async prepareRewardUpdate(outboxId, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.update' });
        if (!task) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { payload: { ...task.payload, requestMayHaveReachedTwitch: true } } });
        return true;
      });
    },

    async confirmRewardUpdated(outboxId, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.update' });
        if (!task?.entityId) return false;
        const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
        if (!queue || !queue.rewardId || !['pending_update', 'update_unknown'].includes(queue.remoteSyncStatus)) return false;
        const updated = await tx.queue.updateMany({ where: { id: queue.id, remoteSyncStatus: { in: ['pending_update', 'update_unknown'] } }, data: { remoteSyncStatus: 'synced', version: { increment: 1 } } });
        if (updated.count !== 1) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { status: 'confirmed', lastError: null, leaseToken: null, leaseUntil: null } });
        await tx.auditLog.create({ data: { queueId: queue.id, event: 'queue.reward_settings_confirmed', origin: 'system', previousState: queue.remoteSyncStatus, nextState: 'synced', reason: 'twitch_reward_settings_confirmed', safeDetail: { rewardId: queue.rewardId } } });
        return true;
      });
    },

    async prepareRewardOpen(outboxId, leaseToken) {
      return transact(async (tx) => {
        const current = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.set_open' });
        if (!current) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { payload: { ...current.payload, requestMayHaveReachedTwitch: true } } });
        return true;
      });
    },

    async confirmRewardOpen(outboxId, { isOpen }, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.set_open' });
        if (!task || !task.entityId || typeof task.payload?.isOpen !== 'boolean' || task.payload.isOpen !== isOpen) return false;
        const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
        if (!queue || queue.version !== task.payload.queueVersion || queue.isOpen !== isOpen) return false;
        const deleting = task.payload?.deleteAfterConfirm === true && !isOpen;
        const converting = task.payload?.convertToManualAfterConfirm === true && !isOpen;
        const updated = await tx.queue.updateMany({ where: { id: queue.id, version: task.payload.queueVersion, isOpen, remoteSyncStatus: isOpen ? 'pending_open' : 'pending_close', ...(converting ? { modeTransitionStatus: { in: ['pending_pause', 'unknown', 'failed'] } } : {}) }, data: {
          remoteSyncStatus: deleting ? 'delete_pending' : converting ? 'local_only' : 'synced',
          ...(converting ? { queueMode: 'manual_only', modeTransitionStatus: 'confirmed' } : {}),
          version: { increment: 1 },
        } });
        if (updated.count !== 1) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { status: 'confirmed', lastError: null, leaseToken: null, leaseUntil: null } });
        await tx.auditLog.create({ data: { queueId: queue.id, event: deleting ? 'queue.deletion_pause_confirmed' : converting ? 'queue.manual_mode_confirmed' : 'queue.open_state_confirmed', origin: 'system', previousState: converting ? 'channel_points_pending_pause' : 'pending', nextState: deleting ? 'delete_pending' : converting ? 'manual_only' : String(isOpen), reason: deleting ? 'reward_paused_for_queue_deletion' : converting ? 'twitch_reward_pause_confirmed' : isOpen ? 'queue_open_confirmed' : 'queue_close_confirmed', safeDetail: { rewardId: queue.rewardId, remoteSyncStatus: deleting ? 'delete_pending' : converting ? 'local_only' : 'synced' } } });
        // OPS-22 F18: reuse the single `reward.delete` row (a cancelled one from an earlier cycle); fail closed otherwise.
        if (deleting) await enqueueRewardDeleteIntent(tx, queue.id, clock());
        else if (!converting) await enqueueChatNotice(tx, { kind: isOpen ? 'queue_reopened' : 'queue_closed', queue, now: clock() });
        return true;
      });
    },

    async recordQueueDeletionRedemptions({ queueId, redemptions }) {
      let recorded = 0;
      for (let offset = 0; offset < redemptions.length; offset += 50) {
        const batch = redemptions.slice(offset, offset + 50);
        const result = await withQueueTransaction(transact, queueId, async (tx) => {
          const queue = await tx.queue.findUnique({ where: { id: queueId } });
          if (!queue || queue.lifecycleStatus !== 'deleting' || !queue.rewardId) throw repositoryError('QUEUE_DELETION_NOT_PENDING', 'Queue deletion is not pending');
          let batchRecorded = 0;
          for (const item of batch) {
            if (item.rewardId !== queue.rewardId || typeof item.id !== 'string' || !item.id || typeof item.userId !== 'string' || !item.userId || !(item.redeemedAt instanceof Date)) continue;
            const redemption = await tx.redemption.findUnique({ where: { redemptionId: item.id } });
            if (!redemption) {
              await tx.redemption.create({ data: {
                redemptionId: item.id, broadcasterId: item.broadcasterId, rewardId: item.rewardId, userId: item.userId,
                queueId, redeemedAt: item.redeemedAt, remoteStatus: 'UNFULFILLED',
              } });
              const created = await recordFinancialIntent(tx, { redemptionId: item.id, operation: 'cancel', cause: 'queue_deleting_relist', origin: 'system', redemptionPatch: { rejectionReason: 'queue_deleting' } });
              if (created.status === 'created') batchRecorded += 1;
              continue;
            }
            const existingTask = await findFinancialTask(tx, item.id);
            if (existingTask?.status === 'resolved_manual' && redemption.remoteStatus === 'UNFULFILLED') {
              await rearmContradictedResolution(tx, existingTask.id, clock());
              continue;
            }
            // A completed service owns the durable intent (fulfill): a stale UNFULFILLED Twitch read must not turn it into a
            // cancellation. The gate answers `contradictory` for it and writes nothing; a non-UNFULFILLED remote is skipped too.
            if (redemption.remoteStatus !== 'UNFULFILLED') continue;
            const outcome = await recordFinancialIntent(tx, {
              redemptionId: item.id, operation: 'cancel', cause: 'queue_deleting_relist', origin: 'system',
              redemptionPatch: { queueId, rejectionReason: 'queue_deleting' }, reassertExisting: true,
            });
            if (outcome.status === 'created') batchRecorded += 1;
          }
          return { recorded: batchRecorded };
        });
        recorded += result.recorded;
      }
      return { status: 'recorded', recorded, conflicts: 0 };
    },

    async getQueueDeletionBlockers(queueId) {
      const redemptions = await prisma.redemption.findMany({ where: { queueId }, include: { outbox: true } });
      let pending = 0;
      let blocked = 0;
      for (const redemption of redemptions) {
        const task = redemption.outbox.find(({ operationType }) => financialOperationTypes.includes(operationType));
        if (!task) {
          if (redemption.remoteStatus === 'UNFULFILLED') pending += 1;
          continue;
        }
        // OPS-22 FT-26 (DATA C6): a manual resolution is locally settled; the re-list after it is the guard.
        if (task.status === 'confirmed' || task.status === 'resolved_manual') continue;
        if (['pending', 'retry', 'processing'].includes(task.status)) pending += 1;
        else blocked += 1;
      }
      return { pending, blocked };
    },

    /** OPS-22 FT-26 (AC 14 b): manual resolutions recorded so far; the worker reads them BEFORE its final re-list. */
    async listManuallySettledDeletionTasks(queueId) {
      if (!isUuid(queueId)) return [];
      const tasks = await prisma.outbox.findMany({
        where: { operationType: { in: financialOperationTypes }, status: 'resolved_manual', redemption: { queueId } },
        select: { id: true }, orderBy: { id: 'asc' },
      });
      return tasks.map(({ id }) => id);
    },

    async prepareRewardDelete(outboxId, leaseToken, { settledManualTaskIds = [] } = {}) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.delete' });
        if (!task?.entityId) return false;
        const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
        if (!queue || queue.lifecycleStatus !== 'deleting' || queue.remoteSyncStatus !== 'delete_pending' || !queue.rewardId) return false;
        const unresolved = await tx.redemption.findFirst({ where: unresolvedDeletionRedemptionWhere(queue), select: { redemptionId: true } });
        if (unresolved) return false;
        // AC 14 (b): every manual resolution must predate the worker's final re-list, which found nothing UNFULFILLED.
        const settled = new Set(Array.isArray(settledManualTaskIds) ? settledManualTaskIds : []);
        const manual = await tx.outbox.findMany({
          where: { operationType: { in: financialOperationTypes }, status: 'resolved_manual', redemption: { queueId: queue.id, rewardId: queue.rewardId } },
          select: { id: true },
        });
        if (manual.some(({ id }) => !settled.has(id))) return false;
        const payload = { ...task.payload, safeToDelete: true, requestMayHaveReachedTwitch: true };
        const updated = await tx.outbox.updateMany({ where: { id: outboxId, status: 'processing', leaseToken }, data: { payload } });
        return updated.count === 1;
      });
    },

    async completeQueueDeletion(outboxId, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.delete' });
        if (!task?.entityId || task.payload?.safeToDelete !== true) return false;
        const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
        if (!queue || queue.lifecycleStatus !== 'deleting' || queue.remoteSyncStatus !== 'delete_pending') return false;
        // `safeToDelete` is written only by `prepareRewardDelete`, which already applied the post-resolution re-list guard.
        const unresolved = await tx.redemption.findFirst({ where: unresolvedDeletionRedemptionWhere(queue), select: { redemptionId: true } });
        if (unresolved) return false;
        const tombstoneSlug = `deleted-${queue.id}`;
        await tx.queue.update({ where: { id: queue.id }, data: { slug: tombstoneSlug, lifecycleStatus: 'deleted', isArchived: true, isOpen: false, remoteSyncStatus: 'deleted', deletedAt: clock(), version: { increment: 1 } } });
        await tx.queueKey.deleteMany({ where: { queueId: queue.id } });
        await tx.outbox.update({ where: { id: outboxId }, data: { status: 'confirmed', lastError: null, leaseToken: null, leaseUntil: null } });
        await tx.auditLog.create({ data: { queueId: queue.id, event: 'queue.deletion_confirmed', origin: 'system', previousState: 'deleting', nextState: 'deleted', reason: 'reward_deleted_after_refunds_confirmed', safeDetail: { rewardId: queue.rewardId, slugReleased: queue.slug } } });
        return true;
      });
    },

    async confirmRewardCreated(outboxId, { rewardId }, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: 'reward.create' });
        if (!task || !task.entityId || typeof rewardId !== 'string' || rewardId.length === 0) return false;
        const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
        if (!queue || queue.rewardId) return false;
        const updated = await tx.queue.updateMany({ where: { id: queue.id, rewardId: null, remoteSyncStatus: { in: ['pending_create', 'create_unknown'] } }, data: { rewardId, rewardOrigin: 'bot_created', remoteSyncStatus: 'synced', version: { increment: 1 } } });
        if (updated.count !== 1) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { status: 'confirmed', lastError: null, leaseToken: null, leaseUntil: null } });
        await tx.auditLog.create({ data: { queueId: queue.id, event: 'queue.reward_creation_confirmed', origin: 'system', safeDetail: { remoteSyncStatus: 'synced' } } });
        return true;
      });
    },

    async retryRewardOperation(outboxId, { nextAttemptAt, errorCode, payloadUpdates = null, blockers = null }, leaseToken) {
      return transact(async (tx) => {
        const current = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: rewardOperationTypes });
        if (!current) return false;
        // OPS-22 FT-26 (DATA §3): a deletion held by review is audited only when its blocked count changes.
        const blockedCount = Number.isSafeInteger(blockers?.blockedCount) && blockers.blockedCount >= 0 ? blockers.blockedCount : null;
        const pendingCount = Number.isSafeInteger(blockers?.pendingCount) && blockers.pendingCount >= 0 ? blockers.pendingCount : 0;
        const blockedByReview = current.operationType === 'reward.delete' && errorCode === QUEUE_DELETION_BLOCKED_BY_REVIEW && blockedCount !== null;
        const updates = { ...(payloadUpdates ?? {}), ...(blockedByReview ? { blockedCount } : {}) };
        const updated = await tx.outbox.updateMany({ where: { id: outboxId, status: 'processing', leaseToken, entityId: current.entityId }, data: {
          status: 'retry', nextAttemptAt, lastError: errorCode,
          ...(Object.keys(updates).length ? { payload: { ...payloadObject(current.payload), ...updates } } : {}),
          leaseToken: null, leaseUntil: null,
        } });
        if (updated.count !== 1) return false;
        if (blockedByReview && payloadObject(current.payload).blockedCount !== blockedCount && isUuid(current.entityId)) {
          await tx.auditLog.create({ data: {
            queueId: current.entityId, event: 'queue.deletion_blocked', origin: 'system', previousState: 'deleting', nextState: 'deleting',
            reason: 'financial_operations_need_review', safeDetail: { blockedCount, pendingCount },
          } });
        }
        return true;
      });
    },

    /**
     * OPS-22 FT-26 (AC 16, DATA §2.1): after the operator re-authorizes Twitch, work held by a 401 resumes in the same
     * cycle: financial `unknown('authorization_required')` (its attempt was already refunded) goes to `retry` now, and a
     * deletion task held by `twitch_authorization_required` is due now. Other `unknown` reasons are never touched.
     */
    async rearmAuthorizationBlockedOperations() {
      const now = clock();
      let financial = 0;
      let reward = 0;
      const financialCandidates = await prisma.outbox.findMany({
        where: { operationType: { in: financialOperationTypes }, status: 'unknown', lastError: 'authorization_required' },
        select: { id: true, redemption: { select: { queueId: true } } }, orderBy: { id: 'asc' },
      });
      for (const candidate of financialCandidates) {
        const rearmed = await transact(async (tx) => {
          if (candidate.redemption?.queueId) await lockQueue(tx, candidate.redemption.queueId);
          await tx.$queryRaw`SELECT id FROM outbox WHERE id = ${candidate.id}::uuid FOR UPDATE`;
          const task = await tx.outbox.findFirst({ where: { id: candidate.id, status: 'unknown', lastError: 'authorization_required' } });
          if (!task) return false;
          const updated = await tx.outbox.updateMany({ where: { id: task.id, status: 'unknown', lastError: 'authorization_required' }, data: {
            status: 'retry', nextAttemptAt: now, lastError: null, leaseToken: null, leaseUntil: null,
          } });
          if (updated.count !== 1) return false;
          await tx.auditLog.create({ data: {
            queueId: candidate.redemption?.queueId ?? null, redemptionId: task.redemptionId ?? null,
            event: 'financial.operation_rearmed_after_reauthorization', origin: 'system', previousState: 'unknown', nextState: 'retry',
            reason: 'twitch_reauthorized', safeDetail: { operationType: task.operationType, attempts: task.attempts, cycleStartAttempts: cycleStartAttemptsOf(task) },
          } });
          return true;
        });
        if (rearmed) financial += 1;
      }
      const deletingQueues = await prisma.queue.findMany({ where: { lifecycleStatus: 'deleting' }, select: { id: true } });
      const rewardCandidates = deletingQueues.length ? await prisma.outbox.findMany({
        where: { entityId: { in: deletingQueues.map(({ id }) => id) }, operationType: { in: ['reward.delete', 'reward.set_open'] }, status: 'retry', lastError: REWARD_AUTHORIZATION_REQUIRED },
        select: { id: true, entityId: true, operationType: true, payload: true }, orderBy: { id: 'asc' },
      }) : [];
      for (const candidate of rewardCandidates) {
        if (candidate.operationType === 'reward.set_open' && payloadObject(candidate.payload).deleteAfterConfirm !== true) continue;
        const rearmed = await withQueueTransaction(transact, candidate.entityId, async (tx) => {
          const queue = await tx.queue.findUnique({ where: { id: candidate.entityId }, select: { lifecycleStatus: true } });
          if (queue?.lifecycleStatus !== 'deleting') return false;
          const updated = await tx.outbox.updateMany({ where: { id: candidate.id, status: 'retry', lastError: REWARD_AUTHORIZATION_REQUIRED }, data: { nextAttemptAt: now, lastError: null } });
          if (updated.count !== 1) return false;
          if (candidate.operationType === 'reward.delete') {
            await tx.auditLog.create({ data: {
              queueId: candidate.entityId, event: 'queue.deletion_resumed', origin: 'system', previousState: 'deleting', nextState: 'deleting',
              reason: 'blockers_cleared', safeDetail: { resolvedBy: 'reauthorization' },
            } });
          }
          return true;
        });
        if (rearmed) reward += 1;
      }
      return { financial, reward };
    },

    async failedRewardOperation(outboxId, errorCode, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: rewardOperationTypes });
        if (!task) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { status: 'failed', lastError: errorCode, leaseToken: null, leaseUntil: null } });
        if (task.entityId && task.operationType === 'reward.create') await tx.queue.updateMany({ where: { id: task.entityId, rewardId: null }, data: { remoteSyncStatus: 'create_failed', version: { increment: 1 } } });
        if (task.entityId && task.operationType === 'reward.update') {
          const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
          await tx.queue.updateMany({ where: { id: task.entityId, remoteSyncStatus: { in: ['pending_update', 'update_unknown'] } }, data: { remoteSyncStatus: 'update_failed', version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId: task.entityId, event: 'queue.reward_settings_failed', origin: 'system', previousState: queue?.remoteSyncStatus ?? 'unknown', nextState: 'update_failed', reason: errorCode, safeDetail: { rewardId: queue?.rewardId ?? null } } });
        }
        if (task.entityId && task.operationType === 'reward.set_open') {
          const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
          const state = task.payload?.isOpen === true ? 'open' : 'close';
          await tx.queue.updateMany({ where: { id: task.entityId, version: task.payload?.queueVersion }, data: { remoteSyncStatus: `${state}_failed`, ...(task.payload?.convertToManualAfterConfirm ? { modeTransitionStatus: 'failed' } : {}), version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId: task.entityId, event: 'queue.open_state_failed', origin: 'system', previousState: queue?.remoteSyncStatus ?? 'unknown', nextState: `${state}_failed`, reason: errorCode, safeDetail: { rewardId: queue?.rewardId ?? null } } });
        }
        return true;
      });
    },

    async unknownRewardOperation(outboxId, errorCode, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingRewardTask(tx, { outboxId, leaseToken, operationType: rewardOperationTypes });
        if (!task) return false;
        await tx.outbox.update({ where: { id: outboxId }, data: { status: 'unknown', lastError: errorCode, leaseToken: null, leaseUntil: null } });
        if (task.entityId && task.operationType === 'reward.create') await tx.queue.updateMany({ where: { id: task.entityId, rewardId: null }, data: { remoteSyncStatus: 'create_unknown', version: { increment: 1 } } });
        if (task.entityId && task.operationType === 'reward.update') {
          const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
          await tx.queue.updateMany({ where: { id: task.entityId, remoteSyncStatus: { in: ['pending_update', 'update_unknown'] } }, data: { remoteSyncStatus: 'update_unknown', version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId: task.entityId, event: 'queue.reward_settings_unknown', origin: 'system', previousState: queue?.remoteSyncStatus ?? 'unknown', nextState: 'update_unknown', reason: errorCode, safeDetail: { rewardId: queue?.rewardId ?? null } } });
        }
        if (task.entityId && task.operationType === 'reward.set_open') {
          const queue = await tx.queue.findUnique({ where: { id: task.entityId } });
          const state = task.payload?.isOpen === true ? 'open' : 'close';
          const status = `${state}_unknown`;
          await tx.queue.updateMany({ where: { id: task.entityId, version: task.payload?.queueVersion }, data: { remoteSyncStatus: status, ...(task.payload?.convertToManualAfterConfirm ? { modeTransitionStatus: 'unknown' } : {}), version: { increment: 1 } } });
          await tx.auditLog.create({ data: { queueId: task.entityId, event: 'queue.open_state_unknown', origin: 'system', previousState: queue?.remoteSyncStatus ?? 'unknown', nextState: status, reason: errorCode, safeDetail: { rewardId: queue?.rewardId ?? null } } });
        }
        return true;
      });
    },

    async resolveUnknownRewardCreation({ queueId, rewardId, actorId }) {
      if (typeof actorId !== 'string' || !actorId || typeof rewardId !== 'string' || !rewardId) {
        throw repositoryError('REWARD_ASSOCIATION_ACTOR_REQUIRED', 'Reward association requires an operator and a Twitch reward ID');
      }
      return withQueueTransaction(transact, queueId, async (tx) => {
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        if (!queue || queue.rewardId || queue.remoteSyncStatus !== 'create_unknown') {
          throw repositoryError('REWARD_ASSOCIATION_NOT_PENDING', 'Queue has no unresolved reward creation');
        }
        const task = await tx.outbox.findFirst({ where: { operationType: 'reward.create', entityType: 'queue', entityId: queueId, status: 'unknown' } });
        if (!task) throw repositoryError('REWARD_ASSOCIATION_NOT_PENDING', 'Queue has no unresolved reward creation');
        const updated = await tx.queue.updateMany({ where: { id: queueId, rewardId: null, remoteSyncStatus: queue.remoteSyncStatus }, data: { rewardId, remoteSyncStatus: 'synced_manual', version: { increment: 1 } } });
        if (updated.count !== 1) throw repositoryError('REWARD_ASSOCIATION_NOT_PENDING', 'Queue reward association changed concurrently');
        await tx.outbox.update({ where: { id: task.id }, data: { status: 'resolved_manual', lastError: null, leaseToken: null, leaseUntil: null } });
        const resolvedQueue = await tx.queue.findUnique({ where: { id: queueId } });
        await tx.auditLog.create({ data: {
          queueId, actorId, origin: 'panel', event: 'queue.reward_creation_resolved_manually',
          previousState: 'create_unknown', nextState: 'synced_manual', reason: 'operator_selected_managed_reward',
          safeDetail: { rewardId, remoteConfirmed: false },
        } });
        return { status: 'resolved', queue: resolvedQueue };
      });
    },

    async replaceQueueKeys({ queueId, slug, aliases = [] }) {
      const normalizedKeys = normalizeQueueKeys({ slug, aliases });
      try {
        return await withQueueTransaction(transact, queueId, async (tx) => {
          const queue = await tx.queue.findUnique({ where: { id: queueId } });
          if (!queue) throw repositoryError('QUEUE_NOT_FOUND', 'Queue was not found');
          await tx.queue.update({
            where: { id: queueId },
            data: { slug: normalizedKeys.slug, version: { increment: 1 } },
          });
          await tx.queueKey.deleteMany({ where: { queueId } });
          await tx.queueKey.createMany({
            data: normalizedKeys.keys.map(({ key, keyType }) => ({ key, keyType, queueId })),
          });
          return normalizedKeys;
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw repositoryError('DUPLICATE_QUEUE_KEY', 'Queue slug or alias is already in use');
        }
        throw error;
      }
    },

    async addManualEntry({ queueId, twitchUserId, userLogin, displayName, uid, actorId = null, origin = 'system', priorityReason = null }) {
      try {
        if (priorityReason !== null && !['subscription', 'bits', 'external_payment', 'operator_override'].includes(priorityReason)) {
          throw repositoryError('INVALID_PRIORITY', 'Priority verification data is invalid');
        }
        return await withQueueTransaction(transact, queueId, async (tx) => {
          const queue = await tx.queue.findUnique({ where: { id: queueId } });
          if (!queue || queue.lifecycleStatus !== 'active' || queue.isArchived) {
            throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue does not accept new manual entries');
          }
          const validatedUid = validateUidInput({ value: uid, mode: queue.uidMode, required: false });
          const existing = await tx.entry.findFirst({
            where: { queueId, twitchUserId, status: { in: activeStatuses } },
            select: { id: true },
          });
          if (existing) return { status: 'duplicate_active_entry', entryId: existing.id };

          const tail = await tx.entry.findFirst({
            where: { queueId, status: 'waiting', priorityClass: priorityReason ? 'priority' : 'standard' },
            orderBy: [{ position: 'desc' }, { createdAt: 'desc' }],
            select: { position: true },
          });
          const entry = await tx.entry.create({
            data: {
              queueId,
              twitchUserId,
              userLogin: userLogin.toLowerCase(),
              displayName,
              uid: validatedUid.uid,
              source: 'manual',
              status: 'waiting',
              priorityClass: priorityReason ? 'priority' : 'standard',
              priorityReason,
              position: (tail?.position ?? 0) + 1,
            },
          });
          await tx.auditLog.create({ data: {
            queueId, entryId: entry.id, actorId, origin, event: 'entry.manual_added',
            previousState: null, nextState: 'waiting', reason: 'manual_admission', safeDetail: { source: 'manual', priorityClass: entry.priorityClass, verification: priorityReason ? 'operator' : null, benefitCategory: priorityReason },
          } });
          if (priorityReason) await tx.auditLog.create({ data: {
            queueId, entryId: entry.id, actorId, origin, event: 'entry.priority_changed', previousState: 'standard', nextState: 'priority',
            reason: priorityReason, safeDetail: { priorityClass: 'priority', verification: 'operator', benefitCategory: priorityReason },
          } });
          await renumberWaitingEntries(tx, queueId);
          const persistedEntry = await tx.entry.findUnique({ where: { id: entry.id } });
          return { status: 'created', entry: persistedEntry };
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) return { status: 'duplicate_active_entry' };
        throw error;
      }
    },

    async listWaiting(queueId) {
      return prisma.entry.findMany({
        where: { queueId, status: 'waiting' },
        orderBy: [{ priorityClass: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      });
    },

    async setEntryPriority({ queueId, entryId, priority, reason, actorId = null, origin = 'panel' }) {
      if (typeof priority !== 'boolean' || !['subscription', 'bits', 'external_payment', 'operator_override'].includes(reason)) {
        throw repositoryError('INVALID_PRIORITY', 'Priority verification data is invalid');
      }
      return withQueueTransaction(transact, queueId, async (tx) => {
        const entry = await tx.entry.findFirst({ where: { id: entryId, queueId, status: 'waiting' } });
        if (!entry) throw repositoryError('ENTRY_NOT_WAITING', 'Entry is not waiting in this queue');
        const nextClass = priority ? 'priority' : 'standard';
        if (entry.priorityClass === nextClass && entry.priorityReason === reason) return { status: 'unchanged', entry };
        await tx.entry.update({ where: { id: entryId }, data: {
          priorityClass: nextClass, priorityReason: priority ? reason : null, version: { increment: 1 },
        } });
        const laneTail = await tx.entry.findFirst({ where: { queueId, status: 'waiting', priorityClass: nextClass, id: { not: entryId } }, orderBy: [{ position: 'desc' }, { createdAt: 'desc' }], select: { position: true } });
        await tx.entry.update({ where: { id: entryId }, data: { position: (laneTail?.position ?? 0) + 1 } });
        await renumberWaitingEntries(tx, queueId);
        await tx.auditLog.create({ data: {
          queueId, entryId, redemptionId: entry.redemptionId, event: 'entry.priority_changed', actorId, origin,
          previousState: entry.priorityClass, nextState: nextClass,
          reason: priority ? reason : 'priority_removed',
          safeDetail: { priorityClass: nextClass, verification: 'operator', benefitCategory: priority ? reason : null },
        } });
        const updated = await tx.entry.findUnique({ where: { id: entryId } });
        return { status: 'updated', priorityClass: nextClass, position: updated.position, entry: updated };
      });
    },

    async moveWaitingEntry({ queueId, entryId, position, expectedVersion }) {
      return withQueueTransaction(transact, queueId, async (tx) => {
        const waiting = await tx.entry.findMany({
          where: { queueId, status: 'waiting' },
          orderBy: CANONICAL_WAITING_ORDER,
          select: { id: true, priorityClass: true, version: true, userLogin: true },
        });
        const current = waiting.find(({ id }) => id === entryId);
        if (!current) throw repositoryError('ENTRY_NOT_WAITING', 'Entry is not waiting in this queue');
        // OPS-31 P3 (G-8): the panel move sends the version of the entry it moved; compared after the queue lock.
        if (Number.isInteger(expectedVersion) && current.version !== expectedVersion) throw staleEntryVersionError(current.version);
        const lane = waiting.filter(({ priorityClass }) => priorityClass === current.priorityClass);
        if (!Number.isInteger(position) || position < 1 || position > lane.length) {
          throw repositoryError('INVALID_QUEUE_POSITION', 'Requested queue position is invalid');
        }
        const laneIndex = lane.findIndex(({ id }) => id === entryId);
        if (laneIndex + 1 === position) return { status: 'unchanged' };

        const [moved] = lane.splice(laneIndex, 1);
        lane.splice(position - 1, 0, moved);
        const priorityLane = current.priorityClass === 'priority' ? lane : waiting.filter(({ priorityClass }) => priorityClass === 'priority');
        const standardLane = current.priorityClass === 'standard' ? lane : waiting.filter(({ priorityClass }) => priorityClass === 'standard');
        const reordered = [...priorityLane, ...standardLane];
        await Promise.all(reordered.map(({ id }, index) => tx.entry.update({
          where: { id },
          data: { position: index + 1, version: { increment: 1 } },
        })));
        // AC 7: one aggregated notice (a burst of moves in one window leaves one row); it lists the people whose place changed.
        const before = new Map(waiting.map(({ id }, index) => [id, index]));
        const affected = reordered.filter(({ id }, index) => before.get(id) !== index).map(({ userLogin }) => userLogin);
        const queue = await tx.queue.findUnique({ where: { id: queueId } });
        await enqueueChatNotice(tx, { kind: 'reordered', queue, now: clock(), names: affected });
        return { status: 'moved', entryId, position };
      });
    },

    async applyEntryTransition({ input, decideTransition }) {
      if (typeof decideTransition !== 'function') throw repositoryError('DOMAIN_TRANSITION_REQUIRED', 'Queue transitions must use the domain service');
      const { entryId, to, origin = 'system', actorId = null, reason } = input;
      if (!isSafeReason(reason)) throw repositoryError('INVALID_AUDIT_REASON', 'Transition reason is invalid');
      const initial = await prisma.entry.findUnique({ where: { id: entryId }, select: { queueId: true } });
      if (!initial) throw repositoryError('ENTRY_NOT_FOUND', 'Entry was not found');

      try {
      return await withQueueTransaction(transact, initial.queueId, async (tx) => {
        const entry = await tx.entry.findUnique({ where: { id: entryId } });
        const queue = await tx.queue.findUnique({ where: { id: initial.queueId } });
        if (!entry || !queue) throw repositoryError('ENTRY_NOT_FOUND', 'Entry was not found');
        // OPS-31 P3 (G-8): a panel action sends the version it saw; the comparison happens after the queue lock. Chat and timer paths send none.
        if (Number.isInteger(input.expectedVersion) && entry.version !== input.expectedVersion) throw staleEntryVersionError(entry.version);
        if (origin === 'timer' && reason === 'call_timeout') {
          const cutoff = input.deadlineCutoff;
          if (to !== 'no_show' || entry.status !== 'called' || entry.callAcknowledgedAt || !(entry.callDeadlineAt instanceof Date)
            || !(cutoff instanceof Date) || entry.callDeadlineAt > cutoff) return null;
        }
        let decision = decideTransition({ entry, queue, input });

        const now = clock();
        if (to === 'waiting') {
          // Skip (`called`) or restore (`no_show`): no financial effect (the decision above is `no_operation`).
          if (queue.lifecycleStatus !== 'active') throw repositoryError('QUEUE_NOT_AVAILABLE', 'Queue does not take entries back');
          if (entry.status === 'no_show') await assertEntryRestorable(tx, entry);
          const position = await placeReturningEntry(tx, entry.queueId, entry, {
            status: 'waiting', version: { increment: 1 }, calledAt: null, callNotifiedAt: null, callDeadlineAt: null, callAcknowledgedAt: null,
            startedAt: null, finishedAt: null, terminalReason: null,
          });
          const returned = await tx.entry.findUnique({ where: { id: entryId } });
          await tx.outbox.updateMany({ where: { operationType: 'chat.call', entryId, status: { in: ['pending', 'retry'] } }, data: { status: 'cancelled', lastError: 'entry_returned_to_waiting' } });
          await tx.auditLog.create({ data: {
            queueId: entry.queueId, entryId, redemptionId: entry.redemptionId, event: 'entry.transitioned', actorId, origin,
            previousState: entry.status, nextState: 'waiting', reason, safeDetail: { financialDecision: 'no_operation', position },
          } });
          await enqueueChatNotice(tx, { kind: entry.status === 'called' ? 'skipped' : 'restored', queue, now, entryId, entryVersion: returned.version, user: entry.userLogin, position });
          return { ...returned, financialDecision: 'no_operation', policySnapshot: decision.policySnapshot };
        }
        const data = {
          status: to,
          position: null,
          version: { increment: 1 },
        };
        if (to === 'called') data.calledAt = now;
        if (to === 'in_progress') {
          data.startedAt = now;
          data.callDeadlineAt = null;
        }
        if (['completed', 'removed', 'no_show'].includes(to)) {
          data.finishedAt = now;
          data.terminalReason = reason;
          data.callDeadlineAt = null;
        }
        const updated = await tx.entry.update({ where: { id: entryId }, data });
        if (entry.status === 'waiting') await renumberWaitingEntries(tx, entry.queueId);
        if (decision.financialDecision !== 'no_operation' && entry.source === 'redemption' && entry.redemptionId) {
          // The gate decides; an intent that already exists (or a contradictory one) is not written again, so the audit
          // and the result report `no_operation`, exactly as before the gate.
          const outcome = await recordFinancialIntent(tx, {
            redemptionId: entry.redemptionId,
            operation: decision.financialDecision === 'request_cancel' ? 'cancel' : 'fulfill',
            cause: input.trigger ? `trigger_${input.trigger}` : `transition_${to}`,
            entryId: entry.id, origin, actorId,
          });
          if (outcome.status !== 'created') decision = { ...decision, financialDecision: 'no_operation' };
        }
        await tx.auditLog.create({
          data: {
            queueId: entry.queueId,
            entryId,
            redemptionId: entry.redemptionId,
            event: 'entry.transitioned',
            actorId,
            origin,
            previousState: entry.status,
            nextState: to,
            reason,
            safeDetail: {
              policySnapshot: decision.policySnapshot,
              financialDecision: decision.financialDecision,
            },
          },
        });
        if (origin === 'external' && entry.redemptionId && input.remoteStatus) {
          const remoteStatus = normalizeRedemptionStatus(input.remoteStatus);
          if (!['FULFILLED', 'CANCELED'].includes(remoteStatus)) {
            throw repositoryError('INVALID_EXTERNAL_REDEMPTION_STATUS', 'External redemption state is invalid');
          }
          if ((to === 'completed' && remoteStatus !== 'FULFILLED') || (to === 'removed' && remoteStatus !== 'CANCELED')) {
            throw repositoryError('CONFLICTING_EXTERNAL_REDEMPTION_STATUS', 'External redemption state conflicts with the requested transition');
          }
          // OPS-31 P5: a recorded intent is absorbing and its `CHECK` needs `expected_status`; the external observation only
          // updates the remote status (the worker read-verify confirms the task) and never clears the expectation.
          const stored = await tx.redemption.findUnique({ where: { redemptionId: entry.redemptionId }, select: { settlementState: true } });
          await tx.redemption.update({
            where: { redemptionId: entry.redemptionId },
            data: { remoteStatus, ...(stored?.settlementState === 'intent_recorded' ? {} : { expectedStatus: null }), syncStatus: 'confirmed' },
          });
        }
        if (['completed', 'removed', 'no_show'].includes(to)) {
          await lockCurrentAccount(tx);
          const accountSetting = await tx.setting.findUnique({ where: { key: 'account_state' } });
          const currentAccount = accountSetting?.value;
          if (currentAccount?.ownerEntryId === entry.id) {
            const nextAccount = { ...currentAccount, label: currentAccount.defaultLabel || 'Streamer', source: 'default', ownerEntryId: null, updatedBy: actorId };
            await tx.setting.update({ where: { key: 'account_state' }, data: { value: nextAccount } });
            await tx.auditLog.create({ data: { queueId: entry.queueId, entryId: entry.id, event: 'account.auto_reset', actorId, origin, previousState: currentAccount.label, nextState: nextAccount.label, reason: 'owner_entry_ended', safeDetail: { ownerEntryId: entry.id } } });
          }
        }
        // OPS-14 (AC 3, 4): one announcement per service start, written with the transition (panel, API and chat).
        if (to === 'in_progress') await enqueueChatNotice(tx, { kind: 'service_started', queue, now, entryId: entry.id, entryVersion: updated.version, user: entry.userLogin });
        if (to === 'completed') await enqueueChatNotice(tx, { kind: 'service_ended', queue, now, entryId: entry.id, entryVersion: updated.version, user: entry.userLogin });
        if (to === 'no_show') await enqueueChatNotice(tx, { kind: 'no_show', queue, now, entryId: entry.id, entryVersion: updated.version, user: entry.userLogin });
        return { ...updated, financialDecision: decision.financialDecision, policySnapshot: decision.policySnapshot };
      });
      } catch (error) {
        // The active-entry unique index is the last guard when another path wrote an active entry for the same person.
        if (to === 'waiting' && isUniqueConstraintError(error)) throw restoreNotAllowedError('other_active_entry');
        throw error;
      }
    },

    async claimNext({ now = clock(), leaseMs = 30_000 } = {}) {
      const leaseUntil = new Date(now.getTime() + leaseMs);
      const rows = await prisma.$queryRaw`
        WITH candidate AS (
          SELECT id FROM outbox
          WHERE operation_type IN ('redemption.cancel', 'redemption.fulfill')
            AND ((outbox.status IN ('pending', 'retry') AND outbox.next_attempt_at <= ${now})
              OR (outbox.status = 'processing' AND outbox.lease_until <= ${now}))
          ORDER BY next_attempt_at ASC, created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 1
        )
        UPDATE outbox AS task
        SET status = 'processing', attempts = task.attempts + 1,
            lease_until = ${leaseUntil}, lease_token = gen_random_uuid(), updated_at = ${now}
        FROM candidate, redemptions AS redemption
        WHERE task.id = candidate.id AND redemption.redemption_id = task.redemption_id
        RETURNING task.id, task.redemption_id AS "redemptionId", task.operation_type AS "operationType",
          task.attempts, task.status, task.lease_token AS "leaseToken", redemption.reward_id AS "rewardId", task.payload
      `;
      return rows[0] ?? null;
    },

    async confirm(outboxId, remoteStatus, leaseToken) {
      return transact(async (tx) => {
        const task = await tx.outbox.findFirst({ where: { id: outboxId, status: 'processing', leaseToken } });
        if (!task) return false;
        // OPS-22 FT-26 (AC 14 a): the confirmation may resume a deletion, so take the queue lock before any row lock.
        const owner = task.redemptionId ? await tx.redemption.findUnique({ where: { redemptionId: task.redemptionId }, select: { queueId: true } }) : null;
        if (owner?.queueId) await lockQueue(tx, owner.queueId);
        const updated = await tx.outbox.updateMany({
          where: { id: outboxId, status: 'processing', leaseToken },
          data: { status: 'confirmed', leaseUntil: null, leaseToken: null, lastError: null },
        });
        if (!updated.count) return false;
        let redemption = null;
        if (task.redemptionId) {
          redemption = await tx.redemption.update({
            where: { redemptionId: task.redemptionId },
            data: { remoteStatus, syncStatus: 'confirmed' },
          });
        }
        // OPS-22 FT-25 (AC 7, DATA §3): a confirmation after a non-conclusive attempt is audited in the same transaction.
        if (financialOperationTypes.includes(task.operationType) && payloadObject(task.payload).firstNonConclusiveAt) {
          await tx.auditLog.create({ data: {
            queueId: redemption?.queueId ?? null, redemptionId: task.redemptionId ?? null,
            event: 'financial.operation_confirmed_by_reverification', origin: 'system',
            previousState: 'processing', nextState: 'confirmed', reason: 'remote_read_positive',
            safeDetail: { operationType: task.operationType, attempts: task.attempts, remoteConfirmed: true, remoteStatus },
          } });
        }
        if (financialOperationTypes.includes(task.operationType) && redemption?.queueId) {
          await resumeQueueDeletion(tx, redemption.queueId, { now: clock(), resolvedBy: 'remote_read', origin: 'system' });
        }
        return true;
      });
    },

    /** OPS-22 FT-25: non-conclusive or transient attempt inside the cycle budget (one guarded transaction, DATA C2). */
    async retry(outboxId, { nextAttemptAt, errorCode, reasonClass = null, attempt = null, cycleAttempt = null, httpStatus = null }, leaseToken) {
      return transact(async (tx) => {
        const task = await lockProcessingFinancialTask(tx, outboxId, leaseToken);
        if (!task) return { count: 0 };
        const current = payloadObject(task.payload);
        const payload = reasonClass
          ? { ...current, reasonClass, firstNonConclusiveAt: current.firstNonConclusiveAt ?? clock().toISOString() }
          : current;
        const updated = await tx.outbox.updateMany({
          where: { id: outboxId, status: 'processing', leaseToken },
          data: { status: 'retry', nextAttemptAt, leaseUntil: null, leaseToken: null, lastError: errorCode, payload },
        });
        if (updated.count !== 1) return { count: 0 };
        if (task.redemptionId) await tx.redemption.updateMany({ where: { redemptionId: task.redemptionId }, data: { syncStatus: 'pending' } });
        await tx.auditLog.create({ data: {
          queueId: task.redemption?.queueId ?? null, redemptionId: task.redemptionId ?? null,
          event: 'financial.operation_retry_scheduled', origin: 'system', previousState: 'processing', nextState: 'retry',
          reason: safeAuditCode(errorCode),
          safeDetail: {
            operationType: task.operationType, attempt: Number.isSafeInteger(attempt) ? attempt : task.attempts,
            cycleAttempt: Number.isSafeInteger(cycleAttempt) ? cycleAttempt : null, maxAttempts: FINANCIAL_MAX_ATTEMPTS,
            nextAttemptAt: nextAttemptAt instanceof Date ? nextAttemptAt.toISOString() : null,
            httpStatus: Number.isInteger(httpStatus) ? httpStatus : null,
            reasonClass: FINANCIAL_REASON_CLASSES.includes(reasonClass) ? reasonClass : null,
          },
        } });
        return { count: 1 };
      });
    },

    async conflict(outboxId, errorCode, leaseToken) {
      return prisma.outbox.updateMany({
        where: { id: outboxId, status: 'processing', leaseToken },
        data: { status: 'conflict', leaseUntil: null, leaseToken: null, lastError: errorCode },
      });
    },

    async unknown(outboxId, errorCode, leaseToken, { reasonClass = null } = {}) {
      if (errorCode === 'authorization_required') {
        // OPS-22 FT-25 (DATA C3): a 401 gives back the claimed attempt in the SAME statement that moves the task,
        // keeping 0 <= cycleStartAttempts <= attempts; every other payload key is preserved.
        if (!isUuid(outboxId) || !isUuid(leaseToken)) return { count: 0 };
        const count = await prisma.$executeRaw`
          UPDATE outbox SET status = 'unknown', last_error = 'authorization_required', lease_until = NULL, lease_token = NULL,
            updated_at = now(),
            payload = (CASE WHEN jsonb_typeof(payload) = 'object' THEN payload ELSE '{}'::jsonb END) || jsonb_build_object(
              'cycleStartAttempts', LEAST(
                (CASE WHEN jsonb_typeof(payload -> 'cycleStartAttempts') = 'number' THEN GREATEST((payload ->> 'cycleStartAttempts')::numeric::int, 0) ELSE 0 END) + 1,
                attempts))
          WHERE id = ${outboxId}::uuid AND status = 'processing' AND lease_token = ${leaseToken}::uuid
            AND operation_type IN ('redemption.cancel', 'redemption.fulfill')`;
        return { count };
      }
      if (errorCode === FINANCIAL_TERMINAL_REASON) {
        // OPS-22 FT-25 (AC 8, DATA C2): exhaustion is terminal `unknown`, audited, with the redemption marked unknown.
        return transact(async (tx) => {
          const task = await lockProcessingFinancialTask(tx, outboxId, leaseToken);
          if (!task) return { count: 0 };
          const current = payloadObject(task.payload);
          const safeReasonClass = FINANCIAL_REASON_CLASSES.includes(reasonClass) ? reasonClass : (current.reasonClass ?? null);
          const payload = { ...current, ...(safeReasonClass ? { reasonClass: safeReasonClass } : {}), firstNonConclusiveAt: current.firstNonConclusiveAt ?? clock().toISOString() };
          const updated = await tx.outbox.updateMany({
            where: { id: outboxId, status: 'processing', leaseToken },
            data: { status: 'unknown', leaseUntil: null, leaseToken: null, lastError: FINANCIAL_TERMINAL_REASON, payload },
          });
          if (updated.count !== 1) return { count: 0 };
          if (task.redemptionId) await tx.redemption.updateMany({ where: { redemptionId: task.redemptionId }, data: { syncStatus: 'unknown' } });
          await tx.auditLog.create({ data: {
            queueId: task.redemption?.queueId ?? null, redemptionId: task.redemptionId ?? null,
            event: 'financial.operation_attempts_exhausted', origin: 'system', previousState: 'processing', nextState: 'unknown',
            reason: FINANCIAL_TERMINAL_REASON,
            safeDetail: { operationType: task.operationType, attempts: task.attempts, firstNonConclusiveAt: payload.firstNonConclusiveAt, reasonClass: safeReasonClass },
          } });
          return { count: 1 };
        });
      }
      return prisma.outbox.updateMany({
        where: { id: outboxId, status: 'processing', leaseToken },
        data: { status: 'unknown', leaseUntil: null, leaseToken: null, lastError: errorCode },
      });
    },

    async failed(outboxId, errorCode, leaseToken) {
      return prisma.outbox.updateMany({
        where: { id: outboxId, status: 'processing', leaseToken },
        data: { status: 'failed', leaseUntil: null, leaseToken: null, lastError: errorCode },
      });
    },

    async recordRejectedRedemption({ redemptionId, broadcasterId, rewardId, userId, redeemedAt, reason }) {
      if (!isSafeReason(reason)) throw repositoryError('INVALID_REJECTION_REASON', 'Rejection reason is invalid');
      try {
        await transact(async (tx) => {
          await tx.redemption.create({ data: {
            redemptionId,
            broadcasterId,
            rewardId,
            userId,
            redeemedAt,
            remoteStatus: 'UNFULFILLED',
            rejectionReason: reason,
          } });
          await recordFinancialIntent(tx, { redemptionId, operation: 'cancel', cause: `refusal_${reason}`, origin: 'system' });
        });
        return { status: 'cancellation_pending', redemptionId };
      } catch (error) {
        if (isUniqueConstraintError(error)) return { status: 'already_recorded', redemptionId };
        throw error;
      }
    },

    /** OPS-22 FT-25 (AC 20, DATA C3): audited "retry now"; a financial task gets a fresh cycle of 6, `attempts` stays monotonic. */
    async retryOutboxManually(outboxId, { actorId = null } = {}) {
      if (typeof actorId !== 'string' || !actorId) throw repositoryError('ACTOR_REQUIRED', 'Manual retry requires the operator');
      if (!isUuid(outboxId)) return { count: 0 };
      return transact(async (tx) => {
        // OPS-31 P0 (W3-5, TS-20): lock order is queue advisory lock FIRST, outbox row second, like every settlement path.
        // The queue is found with a plain read; the status is checked again under the row lock below.
        const candidate = await tx.outbox.findFirst({ where: { id: outboxId, status: { in: manualRetryStatuses } }, select: { operationType: true, entityId: true, redemptionId: true } });
        if (!candidate) return { count: 0 };
        const candidateQueueId = financialOperationTypes.includes(candidate.operationType)
          ? (candidate.redemptionId ? (await tx.redemption.findUnique({ where: { redemptionId: candidate.redemptionId }, select: { queueId: true } }))?.queueId ?? null : null)
          : (isUuid(candidate.entityId) ? candidate.entityId : null);
        if (candidateQueueId) await lockQueue(tx, candidateQueueId);
        const locked = await tx.$queryRaw`
          SELECT id FROM outbox WHERE id = ${outboxId}::uuid AND status IN ('unknown', 'conflict', 'failed') FOR UPDATE`;
        if (!locked.length) return { count: 0 };
        const task = await tx.outbox.findFirst({ where: { id: outboxId, status: { in: manualRetryStatuses } } });
        if (!task) return { count: 0 };
        const financial = financialOperationTypes.includes(task.operationType);
        const cycleStartAttempts = financial ? freshCycleStart(task) : null;
        const updated = await tx.outbox.updateMany({
          where: { id: outboxId, status: task.status },
          data: {
            status: 'pending', nextAttemptAt: clock(), lastError: null, leaseUntil: null, leaseToken: null,
            ...(financial ? { payload: { ...payloadObject(task.payload), cycleStartAttempts } } : {}),
          },
        });
        if (updated.count !== 1) return { count: 0 };
        const redemption = financial && task.redemptionId
          ? await tx.redemption.findUnique({ where: { redemptionId: task.redemptionId }, select: { queueId: true } })
          : null;
        const auditQueueId = financial ? redemption?.queueId ?? null : (task.entityId && isUuid(task.entityId) ? task.entityId : null);
        await tx.auditLog.create({ data: {
          queueId: auditQueueId, redemptionId: financial ? task.redemptionId ?? null : null,
          event: 'financial.operation_retry_requested', actorId, origin: 'panel',
          previousState: task.status, nextState: 'pending', reason: 'operator_retry_now',
          safeDetail: financial
            ? { operationType: task.operationType, previousAttempts: task.attempts, cycleStartAttempts }
            : { operationType: task.operationType, previousAttempts: task.attempts },
        } });
        if (!task.entityId) return updated;
        const queue = ['reward.delete', 'reward.set_open', 'reward.update'].includes(task.operationType)
          ? await tx.queue.findUnique({ where: { id: task.entityId } })
          : null;
        if (task.operationType === 'reward.update' && queue?.lifecycleStatus === 'active') {
          await tx.queue.updateMany({ where: { id: queue.id, remoteSyncStatus: { in: ['update_failed', 'update_unknown'] } }, data: { remoteSyncStatus: 'pending_update', version: { increment: 1 } } });
        } else if (task.operationType === 'reward.delete' && queue?.lifecycleStatus === 'deleting') {
          await tx.queue.updateMany({ where: { id: queue.id, lifecycleStatus: 'deleting' }, data: { remoteSyncStatus: 'delete_pending', version: { increment: 1 } } });
        } else if (task.operationType === 'reward.set_open' && task.payload?.deleteAfterConfirm === true && queue?.lifecycleStatus === 'deleting') {
          await tx.queue.updateMany({ where: { id: queue.id, lifecycleStatus: 'deleting' }, data: { remoteSyncStatus: 'pending_close', version: { increment: 1 } } });
        }
        return updated;
      });
    },

    /**
     * OPS-22 FT-26 + OPS-31 P0 (O-1 DECIDED A, W3-2): audited manual exit of a financial task in `unknown`, `conflict` or
     * `failed`. It never confirms the result with Twitch (`remoteConfirmed:false`); for `conflict` the audit keeps the remote
     * status stored by the worker's last read. `conflict` and `failed` need a person (no automatic path), so an actor is required.
     */
    async resolveUnknownFinancialOperation(outboxId, actorId) {
      return transact(async (tx) => {
        const task = await tx.outbox.findFirst({
          where: { id: outboxId, operationType: { in: ['redemption.cancel', 'redemption.fulfill'] }, status: { in: manualRetryStatuses } },
        });
        if (!task) return { status: 'not_unknown' };
        if (task.status !== 'unknown' && (typeof actorId !== 'string' || !actorId)) throw repositoryError('ACTOR_REQUIRED', 'Manual resolution requires the operator');
        const redemption = task.redemptionId
          ? await tx.redemption.findUnique({ where: { redemptionId: task.redemptionId } })
          : null;
        if (!redemption) return { status: 'redemption_missing' };
        // OPS-22 FT-26 (AC 14 b): the resolution resumes the deletion; queue lock first (no lock-order inversion).
        if (redemption.queueId) await lockQueue(tx, redemption.queueId);
        const updated = await tx.outbox.updateMany({
          where: { id: outboxId, operationType: { in: ['redemption.cancel', 'redemption.fulfill'] }, status: task.status },
          data: { status: 'resolved_manual', leaseToken: null, leaseUntil: null },
        });
        if (!updated.count) return { status: 'not_unknown' };
        await tx.redemption.update({ where: { redemptionId: redemption.redemptionId }, data: { syncStatus: 'operator_resolved' } });
        await tx.auditLog.create({ data: {
          queueId: redemption.queueId,
          redemptionId: redemption.redemptionId,
          event: 'financial.operation_resolved_manually',
          actorId,
          origin: 'panel',
          previousState: task.status,
          nextState: 'resolved_manual',
          reason: `operator_acknowledged_${task.status}`,
          safeDetail: {
            remoteConfirmed: false, expectedStatus: redemption.expectedStatus,
            ...(task.status === 'conflict' ? { remoteStatus: normalizeRedemptionStatus(redemption.remoteStatus) } : {}),
          },
        } });
        // Locally settled only: the deletion resumes into the post-resolution re-list, never into a DELETE by itself.
        await resumeQueueDeletion(tx, redemption.queueId, { now: clock(), resolvedBy: 'operator', origin: 'panel', actorId });
        return { status: 'resolved_manual', redemptionId: redemption.redemptionId };
      });
    },

    async recordTerminalRedemption(event) {
      const status = normalizeRedemptionStatus(event.status);
      if (!['FULFILLED', 'CANCELED'].includes(status)) {
        throw repositoryError('INVALID_TERMINAL_REDEMPTION', 'Redemption is not in a terminal state');
      }
      const queue = await prisma.queue.findUnique({ where: { rewardId: event.rewardId } });
      if (!queue || !queue.rewardId) return { status: 'unmanaged_reward' };
      return withQueueTransaction(transact, queue.id, async (tx) => {
        const existing = await tx.redemption.findUnique({ where: { redemptionId: event.id } });
        if (existing) {
          if (existing.remoteStatus === status) return { status: 'already_recorded', redemptionId: event.id };
          return { status: 'already_recorded', redemptionId: event.id };
        }
        await tx.redemption.create({ data: {
          redemptionId: event.id,
          broadcasterId: event.broadcasterId,
          rewardId: event.rewardId,
          userId: event.userId,
          queueId: queue.id,
          redeemedAt: event.redeemedAt,
          remoteStatus: status,
          syncStatus: 'confirmed',
        } });
        await tx.auditLog.create({ data: {
          queueId: queue.id,
          redemptionId: event.id,
          event: 'redemption.external_terminal_observed',
          origin: 'eventsub',
          previousState: 'UNFULFILLED',
          nextState: status,
          reason: status === 'CANCELED' ? 'external_cancellation' : 'external_fulfillment',
          safeDetail: { remoteStatus: status },
        } });
        return { status: 'terminal_observed', redemptionId: event.id };
      });
    },

    async findEntryByRedemption(redemptionId) {
      return prisma.entry.findUnique({ where: { redemptionId } });
    },

    async recordExternalRedemptionState(event) {
      const status = normalizeRedemptionStatus(event.status);
      if (!['FULFILLED', 'CANCELED'].includes(status)) return { status: 'ignored_nonterminal' };
      let existing = await prisma.redemption.findUnique({ where: { redemptionId: event.id } });
      if (!existing) return this.recordTerminalRedemption(event);
      if (existing.remoteStatus !== 'UNFULFILLED' && existing.remoteStatus !== status) {
        return { status: 'conflict', redemptionId: event.id };
      }
      const updated = await transact(async (tx) => {
        if (existing.queueId) await lockQueue(tx, existing.queueId);
        const current = await tx.redemption.findUnique({ where: { redemptionId: event.id } });
        if (!current) return { status: 'unknown_redemption', redemptionId: event.id };
        if (current.remoteStatus !== 'UNFULFILLED' && current.remoteStatus !== status) {
          return { status: 'conflict', redemptionId: event.id };
        }
        const syncStatus = current.expectedStatus && current.expectedStatus !== status ? 'conflict' : 'confirmed';
        await tx.redemption.update({
          where: { redemptionId: event.id },
          data: { remoteStatus: status, syncStatus },
        });
        const task = await findFinancialTask(tx, event.id);
        let outboxStatus = null;
        if (task && ['pending', 'retry', 'processing', 'unknown', 'resolved_manual'].includes(task.status)) {
          const expected = task.operationType === 'redemption.cancel' ? 'CANCELED' : 'FULFILLED';
          outboxStatus = expected === status ? 'confirmed' : 'conflict';
          await tx.outbox.update({ where: { id: task.id }, data: {
            status: outboxStatus,
            lastError: outboxStatus === 'conflict' ? `remote_${status.toLowerCase()}_opposes_${expected.toLowerCase()}` : null,
            leaseUntil: null,
            leaseToken: null,
          } });
        }
        if (outboxStatus === 'confirmed') await resumeQueueDeletion(tx, current.queueId, { now: clock(), resolvedBy: 'remote_read', origin: 'eventsub' });
        await tx.auditLog.create({ data: {
          queueId: current.queueId,
          redemptionId: event.id,
          event: 'redemption.external_state_observed',
          origin: 'eventsub',
          previousState: current.remoteStatus,
          nextState: status,
          reason: status === 'CANCELED' ? 'external_cancellation' : 'external_fulfillment',
          safeDetail: { outboxStatus },
        } });
        return { status: outboxStatus === 'conflict' || syncStatus === 'conflict' ? 'conflict' : 'external_state_recorded', redemptionId: event.id };
      });
      return updated;
    },

    async importRedemption(event) {
      const status = normalizeRedemptionStatus(event.status);
      if (status === 'FULFILLED' || status === 'CANCELED') return this.recordTerminalRedemption(event);
      if (status !== 'UNFULFILLED') return { status: 'unknown_remote_state', redemptionId: event.id };
      const queue = await prisma.queue.findUnique({ where: { rewardId: event.rewardId } });
      if (!queue || !queue.rewardId) return { status: 'unmanaged_reward' };

      try {
        return await withQueueTransaction(transact, queue.id, async (tx) => {
          const existing = await tx.redemption.findUnique({ where: { redemptionId: event.id } });
          if (existing) return { status: 'already_recorded', redemptionId: event.id };
          const currentQueue = await tx.queue.findUnique({ where: { id: queue.id } });
          let rejectionReason = null;
          if (currentQueue.modeTransitionStatus === 'pending_pause' || currentQueue.modeTransitionStatus === 'unknown' || currentQueue.modeTransitionStatus === 'failed') rejectionReason = 'queue_mode_transition';
          else if (currentQueue.queueMode !== 'channel_points') rejectionReason = 'channel_points_disabled';
          else if (currentQueue.lifecycleStatus !== 'active' || currentQueue.isArchived) rejectionReason = 'queue_unavailable';
          else if (!currentQueue.isOpen) rejectionReason = 'queue_closed';
          let uid = null;
          if (!rejectionReason) {
            try {
              uid = validateUidInput({ value: event.userInput, mode: currentQueue.uidMode, required: currentQueue.uidMode === 'visible' }).uid;
            } catch {
              rejectionReason = 'invalid_uid';
            }
          }
          if (!rejectionReason) {
            const duplicate = await tx.entry.findFirst({
              where: { queueId: queue.id, twitchUserId: event.userId, status: { in: activeStatuses } },
              select: { id: true },
            });
            if (duplicate) rejectionReason = 'duplicate_active_entry';
          }

          await tx.redemption.create({ data: {
            redemptionId: event.id,
            broadcasterId: event.broadcasterId,
            rewardId: event.rewardId,
            userId: event.userId,
            queueId: queue.id,
            redeemedAt: event.redeemedAt,
            remoteStatus: 'UNFULFILLED',
            syncStatus: rejectionReason ? 'pending' : 'observed',
            rejectionReason,
          } });

          if (rejectionReason) {
            await recordFinancialIntent(tx, { redemptionId: event.id, operation: 'cancel', cause: `refusal_${rejectionReason}`, origin: 'eventsub' });
            await tx.auditLog.create({ data: {
              queueId: queue.id,
              redemptionId: event.id,
              event: 'redemption.rejected',
              origin: 'eventsub',
              reason: rejectionReason,
              safeDetail: { cancellationStatus: 'pending' },
            } });
            const refusalKind = REFUSAL_NOTICE_KIND_BY_REASON[rejectionReason];
            const refusedLogin = typeof event.userLogin === 'string' ? event.userLogin.replace(/^@/, '').toLowerCase() : '';
            if (refusalKind && refusedLogin) await enqueueChatNotice(tx, { kind: refusalKind, queue: currentQueue, now: clock(), redemptionId: event.id, user: refusedLogin });
            return { status: 'cancellation_pending', reason: rejectionReason, redemptionId: event.id };
          }

          const tail = await tx.entry.findFirst({
            where: { queueId: queue.id, status: 'waiting', priorityClass: 'standard' },
            orderBy: [{ position: 'desc' }, { createdAt: 'desc' }],
            select: { position: true },
          });
          const position = (tail?.position ?? 0) + 1;
          const entry = await tx.entry.create({ data: {
            queueId: queue.id,
            twitchUserId: event.userId,
            userLogin: event.userLogin.toLowerCase(),
            displayName: event.displayName,
            uid,
            source: 'redemption',
            redemptionId: event.id,
            status: 'waiting',
            priorityClass: 'standard',
            priorityReason: null,
            position,
          } });
          await tx.auditLog.create({ data: {
            queueId: queue.id,
            entryId: entry.id,
            redemptionId: event.id,
            event: 'redemption.imported',
            origin: 'eventsub',
            nextState: 'waiting',
            safeDetail: { position },
          } });
          await enqueueChatNotice(tx, { kind: 'joined', queue: currentQueue, now: clock(), entryId: entry.id, entryVersion: entry.version, user: entry.userLogin, position });
          return { status: 'added', position, entryId: entry.id, redemptionId: event.id };
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) return { status: 'already_recorded', redemptionId: event.id };
        throw error;
      }
    },
  };
}
