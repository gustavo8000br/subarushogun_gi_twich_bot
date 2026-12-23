import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-image.mjs';
import { fileURLToPath } from 'node:url';
import { createTestDatabase } from '../helpers/shared-postgres.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
/** @type {Awaited<ReturnType<typeof createTestDatabase>> | undefined} */
let testDatabase;
let pool;

describe('PostgreSQL migration and constraint contract', () => {
  beforeAll(async () => {
    testDatabase = await createTestDatabase({ label: 'test', migrated: false });
    const connectionString = testDatabase.connectionString;
    const migration = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 60_000,
      env: { ...process.env, DATABASE_URL: connectionString },
    });
    expect(migration.status, migration.stderr || migration.stdout).toBe(0);
    pool = new pg.Pool({ connectionString });
    await pool.query('SELECT 1');
  }, ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS);

  afterAll(async () => {
    await pool?.end();
    testDatabase?.drop();
  }, ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS);

  it('applies versioned migrations and creates the product persistence tables', async () => {
    const { rows } = await pool.query(`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
      AND tablename IN ('queues', 'queue_keys', 'entries', 'redemptions', 'outbox', 'audit_logs', 'settings', 'oauth_credentials', 'processed_operations')
    `);
    expect(rows.map(({ tablename }) => tablename).sort()).toEqual([
      'audit_logs', 'entries', 'oauth_credentials', 'outbox', 'processed_operations',
      'queue_keys', 'queues', 'redemptions', 'settings',
    ]);
    const migrationCount = await pool.query('SELECT count(*)::int AS count FROM "_prisma_migrations" WHERE finished_at IS NOT NULL');
    expect(migrationCount.rows[0].count).toBeGreaterThan(0);
  });

  it('does not persist Twitch reward stock state that Helix cannot update', async () => {
    const { rows } = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'queues'
        AND column_name = 'reward_stock_before_close'
    `);
    expect(rows).toEqual([]);
  });

  it('enforces queue key namespace, redemption, active-entry and outbox intent uniqueness in PostgreSQL', async () => {
    const { rows: queues } = await pool.query(`
      INSERT INTO queues (slug, title, cost) VALUES ('queue-one', 'Queue One', 1)
      RETURNING id
    `);
    const queueId = queues[0].id;
    await pool.query(`INSERT INTO queue_keys (key, queue_id, key_type) VALUES ('queue-one', $1, 'slug')`, [queueId]);
    await expect(pool.query(`INSERT INTO queue_keys (key, queue_id, key_type) VALUES ('queue-one', $1, 'alias')`, [queueId]))
      .rejects.toMatchObject({ code: '23505' });

    const redemptionId = `redemption-${randomUUID()}`;
    await pool.query(`INSERT INTO redemptions (redemption_id, broadcaster_id, reward_id, user_id) VALUES ($1, 'broadcaster', 'reward', 'viewer')`, [redemptionId]);
    await expect(pool.query(`INSERT INTO redemptions (redemption_id, broadcaster_id, reward_id, user_id) VALUES ($1, 'broadcaster', 'reward', 'viewer')`, [redemptionId]))
      .rejects.toMatchObject({ code: '23505' });

    const entryValues = [queueId, `user-${randomUUID()}`, redemptionId];
    await pool.query(`INSERT INTO entries (queue_id, twitch_user_id, user_login, display_name, source, redemption_id) VALUES ($1, $2, 'viewer', 'Viewer', 'redemption', $3)`, entryValues);
    await expect(pool.query(`INSERT INTO entries (queue_id, twitch_user_id, user_login, display_name, source, redemption_id) VALUES ($1, $2, 'viewer', 'Viewer', 'redemption', $3)`, entryValues))
      .rejects.toMatchObject({ code: '23505' });

    const manualUser = `manual-${randomUUID()}`;
    await expect(pool.query(`INSERT INTO entries (queue_id, twitch_user_id, user_login, display_name, source, redemption_id) VALUES ($1, $2, 'manual', 'Manual', 'manual', $3)`, [queueId, manualUser, redemptionId]))
      .rejects.toMatchObject({ code: '23514' });
    await pool.query(`INSERT INTO entries (queue_id, twitch_user_id, user_login, display_name, source, status) VALUES ($1, $2, 'manual', 'Manual', 'manual', 'completed')`, [queueId, manualUser]);
    await pool.query(`INSERT INTO entries (queue_id, twitch_user_id, user_login, display_name, source, status) VALUES ($1, $2, 'manual', 'Manual', 'manual', 'waiting')`, [queueId, manualUser]);
    await expect(pool.query(`INSERT INTO entries (queue_id, twitch_user_id, user_login, display_name, source, status) VALUES ($1, $2, 'manual', 'Manual', 'manual', 'waiting')`, [queueId, manualUser]))
      .rejects.toMatchObject({ code: '23505' });

    const idempotencyKey = `financial-${randomUUID()}`;
    await pool.query(`INSERT INTO outbox (operation_type, entity_type, idempotency_key) VALUES ('redemption.cancel', 'redemption', $1)`, [idempotencyKey]);
    await expect(pool.query(`INSERT INTO outbox (operation_type, entity_type, idempotency_key) VALUES ('redemption.cancel', 'redemption', $1)`, [idempotencyKey]))
      .rejects.toMatchObject({ code: '23505' });
  });
});
