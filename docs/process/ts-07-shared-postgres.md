# TS-07: one disposable PostgreSQL per Vitest run (RAI-110, decision D-13 = A)

[Português brasileiro](../pt-BR/process/ts-07-shared-postgres.md)

Measured on 2026-12-23. **Decision: adopted.**

## Conditions

One Linux host (4 CPUs, 11 GiB), `postgres:18.7-bookworm` already cached, Node 24.24.0, Vitest 5.1.2, `npm ci` done. Each run: `npx vitest run [files] --reporter=default --reporter=json`; containers counted with `docker events` (create events labelled `queuebot.test=disposable`). "PG files" are the 22 files under `tests/integration` that used the isolated PostgreSQL image. TS-11 is this measurement.

## Results

| Scenario | Before (wall time) | After (wall time) |
|---|---|---|
| Full suite (`vitest run`) | 322 s (first, cold run), 229 s, 237 s | 214 s, 208 s, 204 s |
| 22 PG files only | 125.8 s, 125.7 s | 96.4 s, 99.6 s |
| Disposable containers per run | 22 | 3 |

- Full suite: about 24 s (10%) faster than the warm baseline runs. PG files: about 28 s (22%) faster.
- Same tests before and after: 248 files, 3496 tests (3484 passed, 12 skipped); PG files 405 tests. The cold first baseline run had one unrelated UI test failure (`next-refund-list-section`), not repeated.
- The sum of the per-file durations of the PG files did not change much (230 to 242 s before, 220 to 236 s after): the gain is wall time, mainly from not starting and migrating 22 servers in parallel.
- The new tests of this change (11) are not part of these numbers.

## How it works

- `tests/helpers/shared-postgres-global-setup.mjs` (Vitest `globalSetup`) names the run's container and removes it at the end.
- `tests/helpers/shared-postgres.mjs`: the first file that asks for a database starts the container; one file runs the real `prisma migrate deploy` into a template database; each file gets `CREATE DATABASE ... TEMPLATE` and drops it in `afterAll`. A run without PostgreSQL tests starts no container.
- `postgres-foundation` and `queue-repository` ask for an empty database (`migrated: false`) and keep running the migrations themselves.
- `pg_locks` is cluster-wide: the two tests that count lock waiters now filter by the current database.
- `pool-database-restart` and `overlay-widget-repository` restart the server and keep their own containers (the third container is the shared one).

## Limits

- A test that restarts, stops or changes server-wide settings must keep its own container.
- New queries over cluster-wide views (`pg_locks`, `pg_stat_activity`) must filter by `current_database()`.
- `SIGKILL` of Vitest leaves the container behind (`docker ps -a --filter label=queuebot.test`); failure and `SIGINT` were tested and left nothing.
- In watch mode the template is built once per session: after changing a migration, restart Vitest.
- If the worker building the template is killed midway, the other PG files of that run fail after waiting about two minutes.
- Local timings come from one machine. In CI (PR #184) the test step took 168 s and, re-run on the same commit, 123 s, against 125-126 s on `main` (other PRs range from 126 to 188 s): **no CI gain is confirmed**. `isolate: false` (TS-08) is out of scope.
