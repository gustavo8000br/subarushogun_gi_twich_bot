# TS-07: um PostgreSQL descartável por execução do Vitest (RAI-110, decisão D-13 = A)

[English](../../process/ts-07-shared-postgres.md)

Medido em 2026-12-23. **Decisão: adotado.**

## Condições

Um host Linux (4 CPUs, 11 GiB), `postgres:18.7-bookworm` já em cache, Node 24.24.0, Vitest 5.1.2, `npm ci` feito. Cada execução: `npx vitest run [arquivos] --reporter=default --reporter=json`; containers contados com `docker events` (eventos de criação com o label `queuebot.test=disposable`). "Arquivos PG" são os 22 arquivos de `tests/integration` que usavam a imagem PostgreSQL isolada. A TS-11 é esta medição.

## Resultados

| Cenário | Antes (tempo de parede) | Depois (tempo de parede) |
|---|---|---|
| Suíte completa (`vitest run`) | 322 s (primeira, fria), 229 s, 237 s | 214 s, 208 s, 204 s |
| Só os 22 arquivos PG | 125,8 s, 125,7 s | 96,4 s, 99,6 s |
| Containers descartáveis por execução | 22 | 3 |

- Suíte completa: cerca de 24 s (10%) mais rápida que as execuções base aquecidas. Arquivos PG: cerca de 28 s (22%) mais rápidos.
- Mesmos testes antes e depois: 248 arquivos, 3496 testes (3484 aprovados, 12 pulados); arquivos PG com 405 testes. A primeira execução base, fria, teve uma falha em um teste de UI sem relação (`next-refund-list-section`), que não se repetiu.
- A soma das durações por arquivo dos arquivos PG mudou pouco (230 a 242 s antes, 220 a 236 s depois): o ganho é de tempo de parede, principalmente por não subir e migrar 22 servidores em paralelo.
- Os testes novos desta mudança (11) não entram nestes números.

## Como funciona

- `tests/helpers/shared-postgres-global-setup.mjs` (`globalSetup` do Vitest) dá nome ao container da execução e o remove no fim.
- `tests/helpers/shared-postgres.mjs`: o primeiro arquivo que pede um banco sobe o container; um arquivo roda o `prisma migrate deploy` real em um banco modelo; cada arquivo recebe `CREATE DATABASE ... TEMPLATE` e o apaga no `afterAll`. Uma execução sem testes de PostgreSQL não sobe container.
- `postgres-foundation` e `queue-repository` pedem um banco vazio (`migrated: false`) e continuam aplicando as migrations por conta própria.
- `pg_locks` vale para o cluster inteiro: os dois testes que contam esperas por lock agora filtram pelo banco atual.
- `pool-database-restart` e `overlay-widget-repository` reiniciam o servidor e mantêm containers próprios (o terceiro container é o compartilhado).

## Limites

- Teste que reinicia, para ou muda configuração do servidor inteiro precisa manter container próprio.
- Consultas novas em visões do cluster (`pg_locks`, `pg_stat_activity`) precisam filtrar por `current_database()`.
- `SIGKILL` no Vitest deixa o container para trás (`docker ps -a --filter label=queuebot.test`); falha e `SIGINT` foram testados e não deixaram sobras.
- No modo watch o modelo é construído uma vez por sessão: depois de mudar uma migration, reinicie o Vitest.
- Se o worker que constrói o modelo for morto no meio, os demais arquivos PG daquela execução falham depois de esperar cerca de dois minutos.
- Os tempos locais vêm de uma única máquina. No CI (PR #184) o passo de testes levou 168 s e, reexecutado no mesmo commit, 123 s, contra 125-126 s na `main` (outros PRs variam de 126 a 188 s): **o ganho não se confirmou no CI**. `isolate: false` (TS-08) fica fora do escopo.
