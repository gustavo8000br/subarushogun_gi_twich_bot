# Product Source Tree

[Português brasileiro](../pt-BR/framework/source-tree.md)

```text
apps/
  api/
    prisma/            Prisma schema and SQL migrations
    src/
      commands/ domain/ http/ observability/ outbox/ persistence/ twitch/
      server.mjs runtime.mjs
  frontend/            Next.js App Router panel and OBS overlay (app/, features/, components/, lib/, scripts/, styles/)
  shared/              localization catalogs, panel presentation modules, browser helpers
  infra/
    installer/         end-user installer sources
    scripts/           bootstrap, migrations, health, version, packaging and repository tools
    src/               shared infra utilities
tests/
  unit/
  integration/         isolated PostgreSQL and Compose contracts
  e2e/                 browser scripts (see e2e/browser-only-manifest.json)
  platform/            native installer smoke
docs/
  framework/           project tech/source/testing conventions
  stories/             AIOX specs, implementation stories and evidence
  pt-BR/               equivalent Portuguese documentation
Dockerfile
compose.yaml  compose.build.yaml  compose.dev.yaml
package.json
package-lock.json
```

`apps/*` is the application-code convention. `.env.example` belongs to framework scaffolding and is not loaded by product runtime. Compose files at the repository root are deployment entrypoints, not application modules.
