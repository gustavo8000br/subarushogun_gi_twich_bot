// One disposable PostgreSQL container per Vitest run (TS-07), one database per test file.
// The container is created lazily by the first file that asks for a database, so a run without PostgreSQL tests starts none.
// Docker's unique container name and PostgreSQL's unique database name are the cross-worker locks.
// Removal is done by `tests/helpers/shared-postgres-global-setup.mjs`. A test that restarts, stops or reconfigures
// the server must keep its own container: everything here is shared (also `pg_locks`, which is cluster-wide).
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describeDockerResult } from './isolated-postgres-cleanup.mjs';
import { ISOLATED_POSTGRES_IMAGE, ISOLATED_POSTGRES_LABEL, ensurePostgresImage, runDockerCommand } from './isolated-postgres-image.mjs';

export const SHARED_POSTGRES_RUN_ENV = 'QUEUEBOT_SHARED_PG_RUN';
export const SHARED_POSTGRES_TEMPLATE = 'queuebot_template';
const TEMPLATE_BUILD = 'queuebot_template_build';
const PASSWORD = 'isolated-test-password';
const root = fileURLToPath(new URL('../../', import.meta.url));

export function sharedPostgresContainerName(runId) {
  return `queuebot-shared-${runId}`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function migrateDatabase(connectionString) {
  return spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    cwd: root, encoding: 'utf8', timeout: 60_000, env: { ...process.env, DATABASE_URL: connectionString },
  });
}

/**
 * Create a database for one test file inside the run's shared container.
 * @param {{
 *   label: string,
 *   migrated?: boolean,
 *   runId?: string,
 *   runDocker?: typeof runDockerCommand,
 *   migrate?: (connectionString: string) => {status: number | null, stdout?: string, stderr?: string},
 *   sleep?: (ms: number) => Promise<void>,
 *   attempts?: number,
 * }} options
 * @returns {Promise<{containerName: string, database: string, connectionString: string, drop: () => void}>}
 */
export async function createTestDatabase({
  label,
  migrated = true,
  runId = process.env[SHARED_POSTGRES_RUN_ENV],
  runDocker = runDockerCommand,
  migrate = migrateDatabase,
  sleep = delay,
  attempts = 600,
}) {
  if (!runId) {
    throw new Error(`${SHARED_POSTGRES_RUN_ENV} is not set: run Vitest with vitest.config.js (globalSetup shared-postgres)`);
  }
  const containerName = sharedPostgresContainerName(runId);
  const psql = (sql) => runDocker(['exec', containerName, 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'queuebot', '-d', 'postgres', '-Atqc', sql]);
  const sql = (statement) => {
    const result = psql(statement);
    if (result.status !== 0) throw new Error(`Shared PostgreSQL: ${statement} failed (${describeDockerResult(result)})`);
    return result.stdout.trim();
  };
  const exists = (database) => sql(`SELECT 1 FROM pg_database WHERE datname = '${database}'`) === '1';

  ensurePostgresImage({ runDocker });
  const run = runDocker(['run', '--detach', '--rm', '--pull', 'never', '--label', ISOLATED_POSTGRES_LABEL, '--name', containerName,
    '--env', 'POSTGRES_USER=queuebot', '--env', `POSTGRES_PASSWORD=${PASSWORD}`, '--env', 'POSTGRES_DB=queuebot',
    '--publish', '127.0.0.1::5432', '--tmpfs', '/var/lib/postgresql:rw,noexec,nosuid,size=4g',
    ISOLATED_POSTGRES_IMAGE, '-c', 'max_connections=500', '-c', 'max_wal_size=512MB']);
  if (run.status !== 0 && !/is already in use/i.test(run.stderr || '')) {
    throw new Error(`Shared PostgreSQL: docker run failed (${describeDockerResult(run)})`);
  }

  // TCP on purpose: the image's init phase runs a temporary server that only listens on the Unix socket.
  let ready = false;
  for (let attempt = 0; attempt < attempts && !ready; attempt += 1) {
    ready = runDocker(['exec', containerName, 'pg_isready', '-h', '127.0.0.1', '-U', 'queuebot', '-d', 'queuebot']).status === 0;
    if (!ready) await sleep(200);
  }
  if (!ready) throw new Error(`Shared PostgreSQL ${containerName} did not become ready`);
  const port = runDocker(['port', containerName, '5432/tcp']).stdout.trim().split(':').at(-1);
  const urlFor = (database) => `postgresql://queuebot:${PASSWORD}@127.0.0.1:${port}/${database}?schema=public`;

  const database = `${label.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_${randomUUID().slice(0, 8)}`;
  if (migrated) {
    // Only one file builds the template; the rename publishes it complete, the others wait.
    let published = exists(SHARED_POSTGRES_TEMPLATE);
    for (let attempt = 0; attempt < attempts && !published; attempt += 1) {
      const lock = psql(`CREATE DATABASE ${TEMPLATE_BUILD}`);
      if (lock.status === 0) {
        if (exists(SHARED_POSTGRES_TEMPLATE)) {
          sql(`DROP DATABASE ${TEMPLATE_BUILD}`);
        } else {
          const migration = migrate(urlFor(TEMPLATE_BUILD));
          if (migration.status !== 0) {
            psql(`DROP DATABASE ${TEMPLATE_BUILD} WITH (FORCE)`);
            throw new Error(`Shared PostgreSQL: prisma migrate deploy failed: ${migration.stderr || migration.stdout}`);
          }
          sql(`ALTER DATABASE ${TEMPLATE_BUILD} RENAME TO ${SHARED_POSTGRES_TEMPLATE}`);
        }
      } else if (!/already exists|duplicate key/i.test(lock.stderr || '')) {
        throw new Error(`Shared PostgreSQL: template lock failed (${describeDockerResult(lock)})`);
      } else {
        await sleep(200);
      }
      published = exists(SHARED_POSTGRES_TEMPLATE);
    }
    if (!published) throw new Error('Shared PostgreSQL: the migrated template was not published in time');
    sql(`CREATE DATABASE ${database} TEMPLATE ${SHARED_POSTGRES_TEMPLATE}`);
  } else {
    sql(`CREATE DATABASE ${database}`);
  }

  return {
    containerName,
    database,
    connectionString: urlFor(database),
    drop: () => { sql(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`); },
  };
}
