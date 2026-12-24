import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.{js,jsx}'],
    // One disposable PostgreSQL per run, one database per test file (TS-07).
    globalSetup: ['tests/helpers/shared-postgres-global-setup.mjs'],
    exclude: ['.aiox-core/**', 'node_modules/**'],
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
