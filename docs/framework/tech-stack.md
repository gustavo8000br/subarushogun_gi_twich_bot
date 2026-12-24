# Technology Stack

[Português brasileiro](../pt-BR/framework/tech-stack.md)

## Application source

- JavaScript ESM, `type: module`, Node.js 24.24.0 LTS, and JSDoc; no application TypeScript. OPS-15 permits Next.js build/transpilation/bundling only to produce static browser assets.
- Fastify 5.12.10 is the local API server and serves no browser file (no `@fastify/static`, since OPS-15 cutover wave 6, FT-43); the panel and the overlay are served by the Next.js App Router production server (`apps/frontend`).
- `@twurple/auth`, `@twurple/api`, and `@twurple/eventsub-ws` 8.2.0, pinned together.
- Prisma CLI, `@prisma/client`, and `@prisma/adapter-pg` 6.19.3; `pg` 8.23.1; PostgreSQL 18.7.
- Vitest 5.1.2; Next.js 16.5.3 and React 19.3.1; `package-lock.json` is committed and Docker installs with `npm ci`.

## Runtime and layout

`apps/api` owns HTTP/domain/integrations/persistence, `apps/frontend` owns the Next.js panel and overlay, `apps/shared` owns shared modules and localization catalogs, `apps/infra` owns bootstrap/version/health utilities. Root Dockerfile and Compose are deployment entrypoints. The AIOX scaffold `.env.example` is not product configuration.

All dependency versions are exact, not ranges or `latest`. CLI/client/adapters that require compatibility stay on one release. Reconfirm package compatibility and official APIs before implementation.
