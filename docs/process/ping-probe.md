# Live probe for `!fila ping` (TS-24, AC-D8-9)

[Português brasileiro](../pt-BR/process/ping-probe.md)

Card [RAI-131](https://linear.app/raijin-lab/issue/RAI-131). Proves that the number the bot replies to `!fila ping` equals `/health` `twitch_api_ping_ms` inside the 30 s window of the shared measurement. **The live run is pending**: it needs the owner and a real chat message.

## Run

With the product running and connected to Twitch, from the repository root:

```bash
mkdir -p .local
NODE_EXTRA_CA_CERTS=.local/dev-tls/localhost-ca.crt \
  node apps/infra/scripts/probe-ping-health.mjs | tee .local/ping-probe.jsonl
```

For the Compose installation use `NODE_EXTRA_CA_CERTS=.local/localhost-ca.crt` and, if needed, `--url`.

1. Wait at least 30 s.
2. Send `!fila ping` on the test channel.
3. Type only the replied number (for example `222`) in the probe terminal and press Enter, as soon as the reply shows up.

Options: `--interval-s` (1 to 10, default 5) and `--max-s` (time waiting for the number, default 600).

## Result

The output is one JSON line per sample (`at`, `httpStatus`, `twitchApi`, `pingMs`) and a final `result` line. No token, UID or chat text is recorded.

| `verdict` | Exit code | Meaning |
| --- | --- | --- |
| `match` | 0 | A sample within 30 s of the typed number has the same value |
| `mismatch` | 1 | Measured samples cover 30 s before and after (failed ones do not count), and none has the value |
| `inconclusive` | 2 | `no_reply`, `no_sample` or `window_not_covered`: run again |

## Limits

- The reply time is the moment the number is typed, not the moment the chat message arrived. Typing late shifts the window.
- A `match` compares values: two different measurements could coincidentally have the same milliseconds.
