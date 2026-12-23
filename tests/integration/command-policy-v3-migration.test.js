import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-image.mjs';
import { createTestDatabase } from '../helpers/shared-postgres.mjs';
import { createQueueRepository } from '../../apps/api/src/persistence/queue-repository.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const migrationDirectory = '20261007120000_unified_command_policy';
const migrationPath = `${root}/apps/api/prisma/migrations/${migrationDirectory}/migration.sql`;
/** @type {Awaited<ReturnType<typeof createTestDatabase>> | undefined} */
let testDatabase;
let prisma;
let repository;

describe('unified command policy PostgreSQL migration', () => {
  beforeAll(async () => {
    testDatabase = await createTestDatabase({ label: 'policy-v3' });
    const connectionString = testDatabase.connectionString;
    const pool = new pg.Pool({ connectionString });
    await pool.query('SELECT 1');
    await pool.end();
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
    repository = createQueueRepository(prisma);
  }, ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS);

  afterAll(async () => {
    await prisma?.$disconnect();
    testDatabase?.drop();
  }, ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS);

  it('uses the single current permission schema for an empty installation', async () => {
    await prisma.setting.deleteMany({ where: { key: 'chat_command_policies' } });
    await expect(repository.getCommandPolicyState()).resolves.toEqual({ schemaVersion: 3, version: 1, policies: {} });
  });

  it('resets only command policy preferences, advances revision, audits, and is idempotent', async () => {
    const previous = { schemaVersion: 2, revision: 8, policies: { 'queue:posicao': { minimumRole: 'subscriber' } } };
    const unrelated = { locale: 'en', revision: 4 };
    await prisma.setting.upsert({ where: { key: 'chat_command_policies' }, create: { key: 'chat_command_policies', value: previous }, update: { value: previous } });
    await prisma.setting.upsert({ where: { key: 'unrelated_test_setting' }, create: { key: 'unrelated_test_setting', value: unrelated }, update: { value: unrelated } });

    expect(existsSync(migrationPath), 'the policy reset must be a versioned PostgreSQL migration').toBe(true);
    const migrationSql = await readFile(migrationPath, 'utf8');
    await prisma.$executeRawUnsafe(migrationSql);

    await expect(repository.getCommandPolicyState()).resolves.toEqual({ schemaVersion: 3, version: 9, policies: {} });
    await expect(prisma.setting.findUnique({ where: { key: 'unrelated_test_setting' } })).resolves.toMatchObject({ value: unrelated });
    await expect(prisma.auditLog.count({ where: { event: 'command.permission_policy_migrated', reason: 'unified_access_rules' } })).resolves.toBe(1);

    await prisma.$executeRawUnsafe(migrationSql);
    await expect(repository.getCommandPolicyState()).resolves.toEqual({ schemaVersion: 3, version: 9, policies: {} });
    await expect(prisma.auditLog.count({ where: { event: 'command.permission_policy_migrated', reason: 'unified_access_rules' } })).resolves.toBe(1);
  });
});
