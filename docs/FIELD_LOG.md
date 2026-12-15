# Companion Field Log

The Field Log is the "Ask Your Companion" feature on the Olympus Companions
preview. It renders sealed lore for any of the 2,222 tokens and answers
questions about that token.

## Where each layer runs

The same client ships to two hosts. Netlify builds call the **Netlify AI
Gateway** through a same-origin function. GitHub Pages builds have no server, so
they talk to an anonymous hosted model in the browser. Neither path uses Ollama
or a local machine at runtime, and neither exposes an API key:

| Layer | Runs where | Purpose |
| --- | --- | --- |
| Ollama (`qwen2.5:7b-instruct`) | build time only | Writes canon once |
| Sealed canon (JSON shards) | the static host | Source of truth shown in the log |
| `netlify/functions/lore-chat.mjs` | Netlify Function | Streams grounded model replies |
| Netlify AI Gateway | Netlify | Provides model credentials and billing |
| `src/game/fieldLogUplink.js` | the visitor's browser (GitHub Pages) | Keyless hosted fallback on OVHcloud AI Endpoints |
| Canon oracle (`src/game/fieldLogOracle.js`) | the visitor's browser | Final fallback if every uplink is unavailable |

The static canon and the oracle still work with **no model running anywhere**.
The live paths are enhancements, never dependencies.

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

## Longer origins and answers

The original `origin` stays intact. An optional `history` contains three first-person
memories: a beginning, a consequential choice, and its echo in today's patrol.
The client, Netlify handler, and optional development server use the same record.
Simple questions get a 240-token budget; complex or story questions get 950
tokens and a target of 180–320 words **when supported by the record**.

```powershell
npm run lore:expand -- 11 12 13  # draft selected IDs using Ollama
npm run lore:expand -- --all     # resume all missing drafts, one at a time
```

`qwen2.5:7b-instruct` writes structured drafts, followed by format checks and
a second Ollama continuity check. `OLLAMA_MODEL` overrides the model. Drafts
stay in ignored `artifacts/history-drafts/`. Failed IDs are reported and skipped.
Read drafts against the original entries before moving approved JSON files to
`artifacts/companion-histories/`. The automated checks are not proof of accuracy.
Run `npm run lore:export` to verify the base hashes, merge approved stories,
and reseal the shards. Commit approved files, changed shards and manifest together.
The existing trait hashes are independent of the new story seal.

## Personal journals

The active companion travels on dispatches and plays in the park. The campaign
save keeps each token's own rounds, on-time jobs, latest four results and
milestone events in `companionMastery`. Existing park rounds count. Games
1, 3, 6 and 10 unlock personal story pages. These are gameplay stories,
separate from the sealed origin, and never change collectible traits.

“Remember that…” saves up to three short notes per companion. “What did I
tell you?” recalls them. Forget removes a note from the current save. Notes
are included in campaign backups. The chat client excludes note exchanges
from subsequent requests and sends only structured game progress for the
selected pet. Chat history itself is not persisted.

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

## Hosted live uplink

`netlify.toml` sets `VITE_LORE_API_URL=/api/lore` for Netlify builds, so the
deployed client talks to the same-origin function:

- `GET  /api/lore/health` → `{ ok, live, provider, model }`
- `POST /api/lore/:tokenId/chat` → NDJSON stream of `{ "delta": "..." }`

The function (`netlify/functions/lore-chat.mjs`) bundles the sealed shards and:

- answers only from the selected token's canon,
- refuses money / ownership / reward questions **before** calling the model,
- keeps up to 12 recent messages within 9,000 characters (1,200 per question),
- limits each visitor to 12 requests per minute and 60 per hour,
- streams with `gpt-4.1-mini` (override with `LORE_MODEL`),
- returns `503 model_unavailable` if the gateway is not configured.

Netlify injects `OPENAI_BASE_URL` and `OPENAI_API_KEY` at runtime through the
AI Gateway. No secret is committed, and the browser never sees a key. When the
health check or stream fails, the UI falls back to the canon oracle and says
so — there is never a dead chat bubble.

`npm run test:lore` exercises the real handlers against a fake SSE server,
including the money firewall and rate limit.

## Static-host fallback

GitHub Pages builds do not set `VITE_LORE_API_URL`, so the client uses
`src/game/fieldLogUplink.js`. It calls the anonymous, CORS-enabled OVHcloud AI
Endpoints API directly from the visitor's browser:

- `GET  /v1/models` probes for a known open model,
- `POST /v1/chat/completions` streams the answer,
- it rotates across several open models (DeepSeek, Llama 3.3 70B, Mistral
  Small, GPT-OSS) because the free allowance is per IP **and per model**,
- if OVHcloud is busy it tries AI Horde, a volunteer inference network, then
  falls back to the canon oracle and says so.

No account, key, Ollama, or machine of ours is involved. The anonymous lane is
rate-limited by OVHcloud (roughly two requests per minute per model per IP), so
the rotation and the oracle fallback matter. It is a public, best-effort lane —
the Netlify function is the durable path when that site is connected.

For local development only, `npm run lore:server` still offers an Ollama-backed
reference endpoint on `127.0.0.1:5175`; the Vite dev proxy points at it. It is
not used by either deployed site.

## Tests

`tests/fieldlog.spec.js` forces every uplink request to fail and asserts:

- canon renders from the static shard,
- prompts are answered on-device,
- money questions stay inside the rules,
- Escape/Close dismisses the dialog and restores focus.
