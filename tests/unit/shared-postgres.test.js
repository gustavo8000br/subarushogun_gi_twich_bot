// TS-07: orchestration of the per-run shared PostgreSQL (fake Docker; the real server is proven in
// tests/integration/shared-postgres.test.js).
import { afterEach, describe, expect, it, vi } from 'vitest';
import setupSharedPostgres from '../helpers/shared-postgres-global-setup.mjs';
import { SHARED_POSTGRES_RUN_ENV, SHARED_POSTGRES_TEMPLATE, createTestDatabase } from '../helpers/shared-postgres.mjs';

const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
const fail = (stderr) => ({ status: 1, stdout: '', stderr });
const previousRunId = process.env[SHARED_POSTGRES_RUN_ENV];

/** In-memory stand-in for `docker`: one container name and a set of database names, as unique as the real ones. */
function fakeDocker({ containerExists = false, databases = [] } = {}) {
  const state = { containerExists, databases: new Set(databases), statements: [], calls: [] };
  const runDocker = (args) => {
    state.calls.push(args);
    if (args[0] === 'image') return ok('sha256:abc');
    if (args[0] === 'run') {
      if (state.containerExists) return fail('Conflict. The container name "/x" is already in use by container "y"');
      state.containerExists = true;
      return ok();
    }
    if (args[0] === 'port') return ok('127.0.0.1:49999\n');
    if (args[0] === 'inspect') return state.containerExists ? ok('sha256:def') : fail('Error: No such object: x');
    if (args[0] === 'rm') { state.containerExists = false; return ok(); }
    if (args.includes('pg_isready')) return ok();
    const sql = args.at(-1);
    state.statements.push(sql);
    const name = /(?:DATABASE(?: IF EXISTS)?|datname =) '?([a-z0-9_]+)/.exec(sql)?.[1];
    if (sql.startsWith('SELECT')) return ok(state.databases.has(name) ? '1\n' : '');
    if (sql.startsWith('CREATE')) {
      if (state.databases.has(name)) return fail(`ERROR:  database "${name}" already exists`);
      state.databases.add(name);
    }
    if (sql.startsWith('DROP')) state.databases.delete(name);
    if (sql.startsWith('ALTER')) { state.databases.delete(name); state.databases.add(sql.split(' ').at(-1)); }
    return ok();
  };
  return { state, runDocker };
}

const create = (docker, extra = {}) => createTestDatabase({
  label: 'ops31-p0', runId: 'run', runDocker: docker.runDocker, migrate: () => ok(), sleep: async () => {}, ...extra,
});

afterEach(() => {
  if (previousRunId === undefined) delete process.env[SHARED_POSTGRES_RUN_ENV];
  else process.env[SHARED_POSTGRES_RUN_ENV] = previousRunId;
});

describe('shared PostgreSQL of a Vitest run', () => {
  it('starts one labelled container, migrates the template once and clones it for each file', async () => {
    const docker = fakeDocker();
    const migrate = vi.fn(() => ok());

    const first = await create(docker, { migrate });
    const second = await create(docker, { migrate });

    expect(migrate).toHaveBeenCalledTimes(1);
    expect(first.database).toMatch(/^ops31_p0_[0-9a-f]{8}$/);
    expect(second.database).not.toBe(first.database);
    expect(second.containerName).toBe('queuebot-shared-run');
    expect(second.connectionString).toBe(`postgresql://queuebot:isolated-test-password@127.0.0.1:49999/${second.database}?schema=public`);
    expect(docker.state.statements).toContain(`CREATE DATABASE ${second.database} TEMPLATE ${SHARED_POSTGRES_TEMPLATE}`);
    expect(docker.state.calls.find((args) => args[0] === 'run')).toContain('queuebot.test=disposable');
  });

  it('creates an empty database for a file that applies the migrations itself', async () => {
    const docker = fakeDocker();
    const migrate = vi.fn(() => ok());

    const { database } = await create(docker, { migrate, migrated: false });

    expect(migrate).not.toHaveBeenCalled();
    expect(docker.state.statements).toEqual([`CREATE DATABASE ${database}`]);
  });

  it('waits while another file builds the template, without migrating twice', async () => {
    const docker = fakeDocker({ containerExists: true, databases: ['queuebot_template_build'] });
    const migrate = vi.fn(() => ok());
    const sleep = vi.fn(async () => {
      docker.state.databases.delete('queuebot_template_build');
      docker.state.databases.add(SHARED_POSTGRES_TEMPLATE);
    });

    await create(docker, { migrate, sleep });

    expect(sleep).toHaveBeenCalled();
    expect(migrate).not.toHaveBeenCalled();
  });

  it('releases the template lock and fails when the migrations fail', async () => {
    const docker = fakeDocker();

    await expect(create(docker, { migrate: () => fail('P3018 broken') })).rejects.toThrow('P3018 broken');

    expect([...docker.state.databases]).toEqual([]);
  });

  it('fails with the docker error when the container cannot start', async () => {
    const docker = fakeDocker();
    const runDocker = (args) => (args[0] === 'run' ? fail('no space left on device') : docker.runDocker(args));

    await expect(create({ runDocker })).rejects.toThrow('no space left on device');
  });

  it('refuses to run without the global setup', async () => {
    await expect(createTestDatabase({ label: 'x', runId: '' })).rejects.toThrow(SHARED_POSTGRES_RUN_ENV);
  });

  it('drops only its own database', async () => {
    const docker = fakeDocker();
    const testDatabase = await create(docker);

    testDatabase.drop();

    expect([...docker.state.databases]).toEqual([SHARED_POSTGRES_TEMPLATE]);
  });
});

describe('shared PostgreSQL global setup', () => {
  it('removes the run container on teardown', async () => {
    const docker = fakeDocker();
    const teardown = setupSharedPostgres({ runDocker: docker.runDocker });
    const runId = process.env[SHARED_POSTGRES_RUN_ENV];
    docker.state.containerExists = true;

    await teardown();

    expect(docker.state.calls).toContainEqual(['rm', '--force', `queuebot-shared-${runId}`]);
    expect(docker.state.containerExists).toBe(false);
  });

  it('removes nothing when no file asked for a database', async () => {
    const docker = fakeDocker();

    await setupSharedPostgres({ runDocker: docker.runDocker })();

    expect(docker.state.calls.map((args) => args[0])).toEqual(['inspect']);
  });
});
