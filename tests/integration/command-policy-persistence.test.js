import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-image.mjs';
import { createTestDatabase } from '../helpers/shared-postgres.mjs';
import { createQueueRepository } from '../../apps/api/src/persistence/queue-repository.mjs';

/** @type {Awaited<ReturnType<typeof createTestDatabase>> | undefined} */
let testDatabase;
let prisma;
let repository;

describe('command policy PostgreSQL persistence', () => {
  beforeAll(async () => {
    testDatabase = await createTestDatabase({ label: 'policy' });
    const connectionString = testDatabase.connectionString;
    const pool = new pg.Pool({ connectionString });
    await pool.query('SELECT 1');
    await pool.end();
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
    repository = createQueueRepository(prisma);
  }, ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS);

  beforeEach(async () => {
    await prisma.setting.deleteMany({ where: { key: 'chat_command_policies' } });
    await prisma.auditLog.deleteMany({ where: { event: 'command.policies_updated' } });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    testDatabase?.drop();
  }, ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS);

  it('persists a schema v3 threshold and audit atomically across repository reconstruction', async () => {
    await expect(repository.getCommandPolicyState()).resolves.toEqual({ schemaVersion: 3, version: 1, policies: {} });
    const actorId = `local-session-${randomUUID()}`;
    await expect(repository.updateCommandPolicies({ expectedVersion: 1, policies: { 'queue:lista': { minimumRole: 'subscriber' } }, actorId }))
      .resolves.toEqual({ schemaVersion: 3, version: 2, policies: { 'queue:lista': { minimumRole: 'subscriber' } } });
    await expect(createQueueRepository(prisma).getCommandPolicyState()).resolves.toEqual({ schemaVersion: 3, version: 2, policies: { 'queue:lista': { minimumRole: 'subscriber' } } });
    await expect(prisma.auditLog.findFirst({ where: { event: 'command.policies_updated', actorId } }))
      .resolves.toMatchObject({ origin: 'panel', reason: 'command_role_policy_changed', safeDetail: { commandIds: ['queue:lista'], version: 2 } });
  });

  it('rejects edits to fixed floors and malformed policy properties', async () => {
    await expect(repository.updateCommandPolicies({ expectedVersion: 1, policies: { 'queue:add': { minimumRole: 'everyone' } }, actorId: 'operator' }))
      .rejects.toMatchObject({ code: 'INVALID_COMMAND_POLICY' });
    await expect(repository.updateCommandPolicies({ expectedVersion: 1, policies: { 'queue:lista': { minimumRole: 'subscriber', extra: true } }, actorId: 'operator' }))
      .rejects.toMatchObject({ code: 'INVALID_COMMAND_POLICY' });
    await expect(repository.getCommandPolicyState()).resolves.toEqual({ schemaVersion: 3, version: 1, policies: {} });
  });

  it('serializes concurrent edits and rejects the stale revision', async () => {
    const attempts = await Promise.allSettled([
      repository.updateCommandPolicies({ expectedVersion: 1, policies: { 'queue:lista': { minimumRole: 'moderator' } }, actorId: 'operator-a' }),
      repository.updateCommandPolicies({ expectedVersion: 1, policies: { 'queue:posicao': { minimumRole: 'subscriber' } }, actorId: 'operator-b' }),
    ]);
    expect(attempts.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(attempts.filter(({ status, reason }) => status === 'rejected' && reason?.code === 'COMMAND_POLICY_VERSION_CONFLICT')).toHaveLength(1);
  });

  it('commits OAuth-staged follower thresholds in the caller transaction', async () => {
    await expect(prisma.$transaction((tx) => repository.updateCommandPoliciesInTransaction(tx, {
      expectedVersion: 1, policies: { 'queue:lista': { minimumRole: 'follower' } }, actorId: 'oauth-session-actor', origin: 'oauth_follower_consent',
    }))).resolves.toEqual({ schemaVersion: 3, version: 2, policies: { 'queue:lista': { minimumRole: 'follower' } } });
    await expect(prisma.auditLog.findFirst({ where: { actorId: 'oauth-session-actor' } }))
      .resolves.toMatchObject({ origin: 'oauth_follower_consent' });
  });
});
