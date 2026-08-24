# OpenRouter Free Models Tracker

A single-page dashboard that tracks **top-tier free models on OpenRouter** — frontier-lab models that cost $0 with ≥200k context — plus a historical record of models that **used to be free and no longer are**.

This is the standalone, open-sourceable version of the `/free-models` page from the [Automation Dashboard](https://github.com/jarvis4openclaw) homelab project. It contains the free-models page only — no other dashboard code.

![Stack](https://img.shields.io/badge/stack-Vite_+_React_+_Hono-blue) ![License](https://img.shields.io/badge/license-MIT-green)

## What it shows

| Section | What it means |
|---|---|
| **Active table** | Currently-free top-tier models: Agentic Index score (from Artificial Analysis), model, provider, context window, reasoning ✓/✗, tool-calling ✓/✗, first-seen date |
| **Expired table** | Models that were previously tracked but became paid or were removed — kept so you notice when your config references a dead model |
| **FreeLLM.net banner** | Link out to a broader directory of free LLM providers |

Models rank by Agentic Index (best first), then context length. Unscored models sink to the bottom.

## How it works

```
┌──────────────────────────────────────────────────────────────┐
│  Hermes cron job (daily 10:00, --no-agent)                   │
│    scripts/detect-new-free-models.py                         │
│      1. GET openrouter.ai/api/v1/models                      │
│      2. Filter: price == $0 AND context ≥ 200k AND           │
│         id matches a frontier-lab keyword allowlist          │
│      3. Ping each model for live latency                     │
│      4. Diff against ~/.hermes/openrouter-free-models.json   │
│      5. Save; print ONLY if something changed                │
│         (new model 🆕 / expired ⚠️ → delivered to chat;       │
│          otherwise silent — no spam)                         │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
   ~/.hermes/openrouter-free-models.json   ← tracker state
                       ▼
┌──────────────────────────────────────────────────────────────┐
│  Hono server (server.mjs)                                    │
│    • /api/free-models — reads the tracker file, joins in     │
│      Agentic Index scores, returns JSON                      │
│    • serves the built React SPA with fallback routing        │
└──────────────────────┬───────────────────────────────────────┘
                       ▼
              React page (src/routes/free-models-page.tsx)
```

**What counts as "top-tier free"?** A model is tracked when all three hold:

1. `pricing.prompt` and `pricing.completion` are both `"0"` on OpenRouter
2. `context_length` ≥ 200,000 tokens
3. Its id contains one of the frontier keywords in `scripts/detect-new-free-models.py` (`deepseek`, `qwen`, `llama`, `gemma`, `nemotron`, `glm`, `minimax`, `stealth`, …). This allowlist keeps the list curated instead of every zero-cost fine-tune on the platform. Edit `FRONTIER_KEYWORDS` to taste.

**Agentic Index**: Artificial Analysis has no public API, so `server/api/agentic-index.mjs` scrapes their RSC flight payload once per day (24 h file cache, stale-serve on failure, never throws), and fuzzy-matches model ids by alphabetic tokens. Conservative by design — weak matches show `—` rather than lying.

## Quick start

```bash
git clone https://github.com/jarvis4openclaw/openrouter-free-models.git
cd openrouter-free-models
./install.sh            # deps + build + seed state + register Hermes cron
PORT=3999 npm run start # serve
```

Then open http://localhost:3999/

To populate the tracker immediately instead of waiting for the first cron tick:

```bash
OPENROUTER_API_KEY=sk-or-... python3 scripts/detect-new-free-models.py
```

(The API key is only needed for latency pings — detection itself works without it.)

## Repo layout

```
├── index.html                        # Vite entry
├── server.mjs                        # Hono server: API + static hosting
├── src/
│   ├── App.tsx                       # single route: /
│   ├── routes/free-models-page.tsx   # THE page
│   ├── components/DashboardHeader.tsx
│   └── lib/hooks.ts
├── server/
│   └── api/
│       ├── free-models.mjs           # GET /api/free-models
│       └── agentic-index.mjs         # Artificial Analysis scraper (cached)
├── scripts/
│   └── detect-new-free-models.py     # detector — installed to ~/.hermes/scripts/
├── data/state.example.json           # seed for ~/.hermes/openrouter-free-models.json
├── docs/HERMES-SETUP.md              # setup guide for Hermes Agent instances (rename to AGENTS.md to auto-load — see file header)
├── install.sh                        # one-shot setup (idempotent)
└── restart.sh                        # rebuild + restart + content-verified health check
```

## Configuration

| Env var | Default | Purpose |
|---|---|---|
| `PORT` | `3999` | HTTP port for `npm run start` |
| `FREE_MODELS_STATE` | `~/.hermes/openrouter-free-models.json` | Tracker state path used by `install.sh` seeding |
| `OPENROUTER_API_KEY` | reads `~/.hermes/.env` | Enables latency pings in the detector |

The state file is append-friendly history: `models[]` carries `first_seen`, `expired[]` records when a model stops being free. Back it up if you care about history.

## Credits & provenance

- Model data: [OpenRouter public API](https://openrouter.ai/docs) (`/api/v1/models`)
- Agentic Index: [Artificial Analysis](https://artificialanalysis.ai)
- Built as part of a homelab automation stack run by [Hermes Agent](https://github.com/NousResearch/hermes-agent)

## License

MIT
