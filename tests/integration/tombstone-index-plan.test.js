import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS } from '../helpers/isolated-postgres-image.mjs';
import { createTestDatabase } from '../helpers/shared-postgres.mjs';

/** @type {Awaited<ReturnType<typeof createTestDatabase>> | undefined} */
let testDatabase;
let prisma;

describe('PostgreSQL converted tombstone index plan', () => {
  beforeAll(async () => {
    testDatabase = await createTestDatabase({ label: 'plan' });
    const connectionString = testDatabase.connectionString;
    const adapter = new PrismaPg({ connectionString });
    prisma = new PrismaClient({ adapter });
  }, ISOLATED_POSTGRES_BEFORE_ALL_TIMEOUT_MS);

  afterAll(async () => {
    await prisma?.$disconnect();
    testDatabase?.drop();
  }, ISOLATED_POSTGRES_AFTER_ALL_TIMEOUT_MS);

  it('naturally selects the partial index for a bounded page in a representative mixed queue table', async () => {
    await prisma.$executeRaw`INSERT INTO queues (
      id, slug, title, cost, queue_mode, reward_id, reward_origin, mode_transition_status,
      lifecycle_status, remote_sync_status, deleted_at, is_archived, is_open, created_at, updated_at
    )
    SELECT gen_random_uuid(), 'active-' || row_number, 'Active queue', 1,
      'channel_points', 'active-reward-' || row_number, 'legacy_unknown', 'none',
      'active', 'synced', NULL, false, false, now(), now()
    FROM generate_series(1, 40000) AS row_number`;

    await prisma.$executeRaw`INSERT INTO queues (
      id, slug, title, cost, queue_mode, reward_id, reward_origin, mode_transition_status,
      lifecycle_status, remote_sync_status, deleted_at, is_archived, is_open, created_at, updated_at
    )
    SELECT gen_random_uuid(), 'tombstone-' || row_number, 'Converted tombstone', 1,
      'manual_only', 'converted-reward-' || row_number, 'bot_created', 'confirmed',
      'deleted', 'local_only', now(), true, false, now(), now()
    FROM generate_series(1, 5000) AS row_number`;
    await prisma.$executeRaw`ANALYZE queues`;

    const planRows = await prisma.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT "id" FROM "queues"
      WHERE "reward_id" IS NOT NULL AND "queue_mode" = 'manual_only' AND "lifecycle_status" = 'deleted'
        AND "id" > '00000000-0000-4000-8000-000000000000'::uuid
      ORDER BY "id" ASC LIMIT 10`;
    const plan = planRows[0]['QUERY PLAN'][0];
    const nodeTypes = [];
    const indexNames = [];
    function visit(node) {
      nodeTypes.push(node['Node Type']);
      if (node['Index Name']) indexNames.push(node['Index Name']);
      for (const child of node.Plans ?? []) visit(child);
    }
    visit(plan.Plan);

    expect(plan.Plan['Actual Rows']).toBe(10);
    expect(nodeTypes.some((nodeType) => ['Index Scan', 'Index Only Scan'].includes(nodeType))).toBe(true);
    expect(indexNames).toContain('queues_converted_tombstone_reconcile_idx');
  }, 120_000);
});
