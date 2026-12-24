# Gate de QA — Regra de declaração de documentação (2026-12-24)

**Veredito:** CONCERNS
**Escopo:** Política de documentação sem commit, orientações bilíngues e referências à release, revisadas estaticamente. O CI não foi repetido.

## Achados

- A release está publicada como `v0.4.0-916b385-beta`, marcada como pré-release, com instaladores Windows/macOS/Linux. O GitHub informa o digest do BAT Windows como `sha256:61bf0cd076cb8f153a5bcd29f6dd3fe4390878e8441cfbf46cfb92caa087b062`; `.command` de macOS e `.sh` de Linux compartilham `sha256:58731b65e7cd8f8d142f82d220265980defa22866bfd462e172b05b121aa767b`. O corpo da release declara as áreas não validadas e as palavras incompatíveis para nome de conta.
- README, orientações de instalação/versionamento e kit Windows apontam para a release publicada; os pares atuais em inglês/pt-BR estão alinhados nas mudanças inspecionadas. O inventário novo cobre materiais de uso, desenvolvimento, planejamento, agentes e estado, e as instruções dos agentes refletem o fluxo de declaração.
- Referências históricas a `v0.3.0-0d0b595-beta` permanecem em registros datados de decisões, backlog e aceite e são contexto histórico correto. `docs/integrations.md` ainda descreve a verificação GHCR de 2026-12-23 contra `main` e v0.3; é evidência datada, não uma afirmação sobre v0.4.
- Os digests dos assets na página da release foram verificados, mas esta revisão não baixou/hashou independentemente os instaladores nem inspecionou as tags de imagem embutidas. Assim, a prova pedida de concordância entre digest/tag/comandos é parcial.
- Esta worktree não contém o corpo do PR; portanto, ainda não é possível conferir a declaração exigida contra seu texto final.

## Limites da evidência

Somente diff estático e metadados da release no GitHub. O CI não foi repetido; não houve validação de runtime, instaladores, Windows, Twitch ou visual.
