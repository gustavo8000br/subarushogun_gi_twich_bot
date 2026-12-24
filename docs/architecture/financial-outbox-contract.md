# Financial outbox contract
[Português brasileiro](../pt-BR/architecture/financial-outbox-contract.md)


One stable financial intent per redemption ID and operation key. Domain transaction persists terminal state, audit, policy snapshot, ordering/account effects and outbox row. A worker leases rows, calls Twitch outside the transaction, and persists expected-status confirmation, retry schedule, conflict, or unknown result. Lost responses trigger remote lookup. A missing redemption or 404 does not prove cancellation. Credentials/scopes invalidated by 401 halt automated attempts pending valid reconnection. Retry uses bounded exponential backoff/jitter and rate-limit headers.

`apps/api/src/persistence/financial-gate.mjs` records the financial intent. A per-queue settlement policy can already be stored through `/api/queues/:queueId/settlement-policy`, but it does not yet change what a closing does: the gate's decision provider is still a constant until the later OPS-31 packages. Informational chat notices are sent by `apps/api/src/outbox/chat-notice-worker.mjs` and are never part of a queue or money transition.
