# Internal boundaries
[Português brasileiro](../pt-BR/architecture/internal-boundaries.md)


```text
apps/api/src/
  commands/        pure command parser, catalog, authorization and chat handler
  domain/          queue, entry transitions, chat notices, overlay, live session, settlement
  http/            Fastify routes, projections and local security
  observability/   structured logs and safe error diagnostics
  outbox/          durable financial, chat and reward workers, chat limiter, timeout loop
  persistence/     Prisma repositories, financial gate and short transactions
  twitch/          OAuth, Helix adapters, EventSub runtime, reconciliation, live session
```

These are module locations within one process, not separate deployable services. Keep domain decisions in domain services. Routes, EventSub callbacks, chat handlers, workers and timers call those services instead of editing status directly.
