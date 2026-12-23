// Vitest globalSetup (TS-07): names the run's shared PostgreSQL container and removes it when the run ends,
// also when tests fail. The container itself is created lazily by `shared-postgres.mjs`.
import { randomUUID } from 'node:crypto';
import { ISOLATED_POSTGRES_CLEANUP_CALL_TIMEOUT_MS, cleanupIsolatedPostgres } from './isolated-postgres-cleanup.mjs';
import { runDockerCommand } from './isolated-postgres-image.mjs';
import { SHARED_POSTGRES_RUN_ENV, sharedPostgresContainerName } from './shared-postgres.mjs';

export default function setupSharedPostgres({ runDocker = runDockerCommand } = {}) {
  const runId = `${process.pid}-${randomUUID().slice(0, 8)}`;
  const containerName = sharedPostgresContainerName(runId);
  process.env[SHARED_POSTGRES_RUN_ENV] = runId;

  const run = (args) => runDocker(args, { timeout: ISOLATED_POSTGRES_CLEANUP_CALL_TIMEOUT_MS });
  // Last resort when the process exits without reaching the teardown (interrupted run).
  const removeOnExit = () => { run(['rm', '--force', containerName]); };
  process.once('exit', removeOnExit);

  return async () => {
    process.removeListener('exit', removeOnExit);
    delete process.env[SHARED_POSTGRES_RUN_ENV];
    // No Docker (or no PostgreSQL test in this run): there is nothing to remove.
    if (run(['inspect', '--format', '{{.Id}}', containerName]).status !== 0) return;
    await cleanupIsolatedPostgres({ containerName, runDocker: run });
  };
}
