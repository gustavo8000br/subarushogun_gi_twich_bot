# Sonda ao vivo do `!fila ping` (TS-24, AC-D8-9)

[English](../../process/ping-probe.md)

Card [RAI-131](https://linear.app/raijin-lab/issue/RAI-131). Prova que o número que o bot responde ao `!fila ping` é igual ao `twitch_api_ping_ms` do `/health` dentro da janela de 30 s da medição compartilhada. **A execução ao vivo está pendente**: depende do proprietário e de uma mensagem real no chat.

## Execução

Com o produto em execução e conectado à Twitch, na raiz do repositório:

```bash
mkdir -p .local
NODE_EXTRA_CA_CERTS=.local/dev-tls/localhost-ca.crt \
  node apps/infra/scripts/probe-ping-health.mjs | tee .local/ping-probe.jsonl
```

Na instalação com Compose, use `NODE_EXTRA_CA_CERTS=.local/localhost-ca.crt` e, se preciso, `--url`.

1. Espere pelo menos 30 s.
2. Envie `!fila ping` no canal de testes.
3. Digite só o número respondido (por exemplo `222`) no terminal da sonda e pressione Enter, assim que a resposta aparecer.

Opções: `--interval-s` (1 a 10, padrão 5) e `--max-s` (tempo de espera pelo número, padrão 600).

## Resultado

A saída é uma linha JSON por amostra (`at`, `httpStatus`, `twitchApi`, `pingMs`) e uma linha final `result`. Nenhum token, UID ou texto de chat é registrado.

| `verdict` | Código de saída | Significado |
| --- | --- | --- |
| `match` | 0 | Uma amostra a até 30 s do número digitado tem o mesmo valor |
| `mismatch` | 1 | As amostras com medição cobrem 30 s antes e depois (as falhas não contam), e nenhuma tem o valor |
| `inconclusive` | 2 | `no_reply`, `no_sample` ou `window_not_covered`: rode de novo |

## Limites

- O horário da resposta é o momento em que o número é digitado, não o da chegada da mensagem no chat. Digitar tarde desloca a janela.
- Um `match` compara valores: duas medições diferentes podem, por coincidência, ter os mesmos milissegundos.
