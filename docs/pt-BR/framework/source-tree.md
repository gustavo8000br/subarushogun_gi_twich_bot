# Árvore de Código do Produto

[English](../../framework/source-tree.md)

```text
apps/
  api/
    prisma/            schema Prisma e migrations SQL
    src/
      commands/ domain/ http/ observability/ outbox/ persistence/ twitch/
      server.mjs runtime.mjs
  frontend/            painel e overlay OBS em Next.js App Router (app/, features/, components/, lib/, scripts/, styles/)
  shared/              catálogos de localização, módulos de apresentação do painel, utilitários de navegador
  infra/
    installer/         fontes do instalador do usuário final
    scripts/           bootstrap, migrations, saúde, versão, empacotamento e ferramentas do repositório
    src/               utilitários de infraestrutura
tests/
  unit/
  integration/         contratos com PostgreSQL isolado e Compose
  e2e/                 scripts de navegador (veja e2e/browser-only-manifest.json)
  platform/            smoke nativo do instalador
docs/
  framework/           convenções de tecnologia, código e testes
  stories/             specs, stories de implementação e evidências do AIOX
  pt-BR/               documentação equivalente em português
Dockerfile
compose.yaml  compose.build.yaml  compose.dev.yaml
package.json
package-lock.json
```

`apps/*` é a convenção do código da aplicação. `.env.example` pertence ao scaffolding do framework e não é carregado pelo runtime do produto. Compose na raiz é ponto de entrada de implantação, não módulo da aplicação.
