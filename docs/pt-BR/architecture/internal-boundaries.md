# Fronteiras internas
[English](../../architecture/internal-boundaries.md)


```text
apps/api/src/
  commands/        parser puro, catálogo, autorização e handler de chat
  domain/          filas, transições de entrada, avisos de chat, overlay, sessão de live, acerto
  http/            rotas Fastify, projeções e segurança local
  observability/   logs estruturados e diagnóstico seguro de erros
  outbox/          workers duráveis financeiros, de chat e de recompensa, limitador de chat, laço de prazos
  persistence/     repositórios Prisma, portão financeiro e transações curtas
  twitch/          OAuth, adaptadores Helix, runtime EventSub, reconciliação, sessão de live
```

São módulos dentro de um processo, não serviços implantáveis separados. Decisões do domínio ficam em serviços de domínio. Rotas, callbacks EventSub, handlers de chat, workers e timers chamam esses serviços, sem alterar status diretamente.
