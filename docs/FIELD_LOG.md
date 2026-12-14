# Companion Field Log

The Field Log is the "Ask Your Companion" feature on the Olympus Companions
preview. It renders sealed lore for any of the 2,222 tokens and answers
questions about that token.

## Why there is no server

The public build is a **static site** (GitHub Pages). A static host cannot reach
a home Ollama instance, so the deployed site never calls one:

| Layer | Runs where | Purpose |
| --- | --- | --- |
| Ollama (`qwen2.5:7b-instruct`) | build time / your PC | Writes canon once |
| Sealed canon (JSON shards) | static host | Source of truth shown in the log |
| Canon oracle (`src/game/fieldLogOracle.js`) | the visitor's browser | Answers questions from canon |
| Optional live uplink | any server you control | Streams free-form model replies |

The game, the lore, and the Q&A all work with **no model running anywhere**.

## Canon pipeline

```
data/companion traits
  → scripts/generate-companion-lore.mjs   (Ollama 7b, batch, once)
  → artifacts/companion-lore/             (source manifest + tokens)
  → scripts/normalize-companion-lore.mjs  (snap enums to canon)
  → scripts/export-companion-lore.mjs     (public shards + manifest)
  → public/data/companion-lore/
```

- `artifacts/companion-lore/manifest.json` — source manifest and hash.
- `public/data/companion-lore/shards/NN.json` — 23 shards of 100 tokens.
- `public/data/companion-lore/manifest.json` — supply, domains, species,
  shard size, and `manifestHash` (shown as **Canon seal** in the UI).

The Field Log fetches only the shard that contains the selected token, so the
first open is ~90 KB instead of 2 MB.

Scripts:

```bash
npm run lore:generate   # Ollama, 7b, writes artifacts
npm run lore:normalize  # repair off-schema enum values
npm run lore:export     # publish shards into public/data
npm run lore:server     # optional local uplink for development only
```

## The oracle

`oracleReply(canon, question, turn)` classifies the question into an intent
(identity, origin, motto, domain, pack, appearance, day, money) and composes an
answer **only** from `origin`, `fieldLog`, `motto`, `domain`, `temperament`, and
verified traits.

- It cannot change traits, rarity, prices, ownership, or rewards.
- Money questions always get a fixed refusal.
- Output is deterministic for a given token + intent + turn, which makes it
  testable.
- The UI announces it as **Canon oracle**, so nobody thinks a model is running.

## Optional live uplink

If you later want free-form replies, point the client at any endpoint that
implements the same contract:

```bash
VITE_LORE_API_URL=https://lore.example.com/api/lore npm run build
```

`scripts/lore-server.mjs` is a reference implementation:

- `GET  /api/lore/health`
- `POST /api/lore/:tokenId/chat` → NDJSON stream of `{ "delta": "..." }`

It uses Ollama on `127.0.0.1:5175`, caps history at 12 messages / 600 chars,
`num_predict` at 220, temperature 0.7, and returns `503 ollama_offline` when no
model is available. When the health check or stream fails, the UI silently
falls back to the canon oracle and says so — there is never a dead chat bubble.

A hosted implementation only needs to (a) verify the token id, (b) build the
same grounded system prompt from the sealed canon, and (c) stream deltas. Never
let the model see or emit prices, ownership, or rarity changes.

## Tests

`tests/fieldlog.spec.js` forces every uplink request to fail and asserts:

- canon renders from the static shard,
- prompts are answered on-device,
- money questions stay inside the rules,
- Escape/Close dismisses the dialog and restores focus.
