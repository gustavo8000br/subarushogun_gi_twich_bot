// TS-07 on the real server: each test file gets its own database, migrated by the real Prisma migrations.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-image.mjs';
import { createTestDatabase } from '../helpers/shared-postgres.mjs';

const migrations = readdirSync(fileURLToPath(new URL('../../apps/api/prisma/migrations/', import.meta.url)), { withFileTypes: true })
  .filter((entry) => entry.isDirectory());

describe('shared PostgreSQL databases', () => {
  let first;
  let second;
  let firstPool;
  let secondPool;

  beforeAll(async () => {
    first = await createTestDatabase({ label: 'shared-a' });
    second = await createTestDatabase({ label: 'shared-b' });
    firstPool = new pg.Pool({ connectionString: first.connectionString });
    secondPool = new pg.Pool({ connectionString: second.connectionString });
  }, ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS);

  afterAll(async () => {
    await firstPool?.end();
    await secondPool?.end();
    first?.drop();
    second?.drop();
  }, ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS);

  it('applies every versioned migration to each database', async () => {
    for (const pool of [firstPool, secondPool]) {
      const { rows } = await pool.query('SELECT count(*)::int AS applied FROM _prisma_migrations WHERE finished_at IS NOT NULL');
      expect(rows[0].applied).toBe(migrations.length);
    }
  });

  it('keeps the data of one database out of the other, on the same server', async () => {
    await firstPool.query("INSERT INTO settings (key, value, updated_at) VALUES ('ts07', '1', now())");

    const { rows } = await secondPool.query("SELECT count(*)::int AS found FROM settings WHERE key = 'ts07'");

    expect(rows[0].found).toBe(0);
    expect(second.containerName).toBe(first.containerName);
    expect(second.database).not.toBe(first.database);
  });
});
