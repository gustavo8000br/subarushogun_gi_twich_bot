# Engenharia

[English](../../process/engineering.md)

Detalhe do [`AGENTS.md`](../../../AGENTS.md). Leia antes de pesquisar, desenhar UX, mexer no banco ou tratar erros.

## 1. Pesquisa

- Antes de implementar, diagnosticar, escolher uma solução, preencher uma lacuna ou responder a uma dúvida técnica, pesquise na internet; a memória do modelo não basta quando há fonte atual.
- Documentação oficial, especificações e notas de versão primeiro; GitHub, fóruns, Reddit e DevDocs como evidência complementar. Explicite divergências, inferências e o que fica incerto. Cite links diretos e registre conclusões e limites; confira versões e datas. Pesquisa não substitui teste neste projeto.
- Regra de ouro: não pesquise de novo o que o `@analyst` já julgou suficiente. Leia `docs/research-index.md` primeiro e pesquise só uma LACUNA ou um gatilho que ocorreu. Agentes sem internet leem as notas existentes.
- Datas, renovação, profundidade, salvamento incremental, memória do agente e `npm run research:stale` (coluna `Revisar depois de`): [`research-learning-flow.md`](research-learning-flow.md).
- O `@analyst` (ou o `@architect`) pesquisa como etapa explícita de pesquisa → planejamento → desenvolvimento e entrega a nota aos agentes sem internet.

## 2. UX

- Antes de qualquer mudança que afete a experiência da pessoa usuária (painel, overlay, acessibilidade, fluxo, conteúdo ou mensagens a streamers e viewers), planeje e revise com a skill `aiox-ux-design-expert`.
- Registre na story o problema e as necessidades, o fluxo e conteúdo propostos, acessibilidade e estados, e o score UX (0 a 10) com o escopo dele.
- O mínimo de **9,0/10** é exigido antes de implementar; abaixo disso, itere. O score vale só para o que foi revisado; revisão estática não é validação visual, de browser, de tecnologia assistiva nem pesquisa com pessoas.

## 3. Banco de dados

- O `@data-engineer` coordena todo trabalho de banco: modelagem, schema Prisma, migrations SQL, constraints, índices, persistência, transações, concorrência, recuperação, testes de banco, operações e documentação. O `@dev` implementa pelo plano de dados aprovado; o `@architect` pode revisar.
- Garantias de PostgreSQL exigem integração em PostgreSQL isolado com migrations reais; nunca SQLite nem mocks de Prisma.
- Antes de mudar schema em banco persistente, verifique o alvo e defina snapshot e rollback compatíveis. Testes usam instância e dados descartáveis, sem tocar nos volumes ativos do produto.

## 4. Erros e diagnóstico

- Falhas inesperadas da API retornam texto genérico localizado e um `referenceId`; nunca mensagem, stack nem dados internos da exceção.
- Registre eventos JSON com `referenceId`, horário UTC, origem, tipo da exceção e código sanitizado. Sem mensagem ou stack brutos, corpo de chat ou resgate, UID, token, header, segredo, senha nem connection string.
- Cada worker e rota tem identificador de origem estável; o painel mostra a referência, para correlacionar com `docker compose logs bot`.
- Erros de operação Twitch ficam na outbox com estado e código seguros e recuperação apropriada; resposta ausente nunca vira confirmação.

## 5. Stack e dependências

- A versão do Node é o pin do `package.json` (padrão do projeto, não regra imutável). Atualizar Node ou dependências segue: pesquisa do `@analyst` → plano do `@architect` (`@data-engineer` se houver banco ou Prisma) → `@dev` em branch própria → PR do `@devops` → CI verde; mantenha o pin consistente em `package.json`, Dockerfiles, CI e docs, e avise o proprietário em bumps de Node ou major.
- JavaScript ESM com JSDoc, PostgreSQL com Prisma; stories em `docs/stories/<ID>/story.md` e `docs/pt-BR/stories/<ID>/story.md`. Exemplos genéricos do framework (Node 18+, Supabase, `{epic}.{story}.story.md`) não se aplicam.

## 6. Método

- Siga as convenções de cada tecnologia e **meça antes de otimizar**; sem otimização especulativa.
- Diagnóstico, pesquisa, plano, implementação com TDD, validação no CI e operações do `@devops`.
- Não reescreva nem troque de tecnologia, não mude contratos públicos, não remova testes, não reinicie serviços em execução nem toque volumes ativos sem decisão.
- Relate separadamente o que é comprovado, o que é oportunidade, o que foi implementado e o que foi medido.
