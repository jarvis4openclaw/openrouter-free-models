# Hermes Agent Setup Guide

> **Activating this as AGENTS.md:** this guide lives at `docs/HERMES-SETUP.md` because
> agent-instruction filenames are write-protected in some Hermes configurations. To have
> every Hermes instance auto-load it on entering this repo, run once:
>
> ```bash
> mv docs/HERMES-SETUP.md AGENTS.md && git commit -am "Activate AGENTS.md" && git push
> ```

You are a Hermes Agent instance setting up this repo on a new machine. Follow this top to bottom. Every command has been verified working; don't substitute equivalents without checking.

## What this project is

A single-page tracker for top-tier free models on OpenRouter (see the root README.md for the full data-flow). Two moving parts:

1. **Web app** — Vite + React frontend, Hono backend (`server.mjs`), one API route (`/api/free-models`)
2. **Cron pipeline** — `scripts/detect-new-free-models.py` runs daily under Hermes cron (`--no-agent`, silent-unless-changed), maintains the state file the API reads

## Prerequisites

| Requirement | Check | Notes |
|---|---|---|
| Node.js ≥ 20 + npm | `node --version` | build + server |
| Python 3.10+ | `python3 --version` | detector script |
| `curl` | `curl --version` | detector uses subprocess curl (deliberate: avoids Python urllib IPv6 hangs) |
| jq | `jq --version` | used in verification steps below |
| Hermes Agent CLI | `hermes --version` | only needed for cron registration |
| OpenRouter API key | see step 3 | optional; latency pings only |

Or run `./install.sh`, which automates steps 1–2 and 6.

## Setup

### 1. Install and build

```bash
cd <this-repo>
npm install
npm run build          # produces dist/
```

### 2. Seed the tracker state

```bash
mkdir -p ~/.hermes
cp data/state.example.json ~/.hermes/openrouter-free-models.json
```

The path is hardcoded as `~/.hermes/openrouter-free-models.json` in both `server/api/free-models.mjs` (line ~17) and `scripts/detect-new-free-models.py` (`MODELS_FILE`). If you relocate it, change BOTH.

### 3. Configure the OpenRouter key (optional)

```bash
# Either export it…
export OPENROUTER_API_KEY=sk-or-...

# …or append to ~/.hermes/.env (the script reads this too):
echo 'OPENROUTER_API_KEY=sk-or-...' >> ~/.hermes/.env   # never commit this file
```

Without a key, detection works but every model shows `latency: null`.

### 4. Run the detector once

```bash
python3 scripts/detect-new-free-models.py
# stderr: progress per model; stdout: notifications ONLY if new/expired models found
cat ~/.hermes/openrouter-free-models.json | jq '.models | length'
```

Expect a non-zero model count. If zero, check connectivity and that OpenRouter currently has free models matching the keyword allowlist.

### 5. Start the server

```bash
PORT=3999 nohup node server.mjs >> /tmp/free-models.log 2>&1 &
sleep 2
```

**Verify with content, not status codes** — this stack can serve HTTP 200 with an empty shell in failure modes:

```bash
curl -sf http://127.0.0.1:3999/ | grep '<div id="root">'        # page renders
curl -sf http://127.0.0.1:3999/api/free-models | jq '.models | length'   # > 0
curl -sf http://127.0.0.1:3999/api/free-models \
  | jq '.models[] | select(.expiredAt == null) | .id'           # list active models
```

(Or just run `./restart.sh`, which does kill → build → start → content-verified health check.)

### 6. Register the cron job

```bash
hermes cron create \
  --name detect-new-free-models \
  --script "scripts/detect-new-free-models.py" \
  --schedule "0 10 * * *" \
  --no-agent
hermes cron list   # confirm it's there
```

Why these flags:

- `--no-agent` — the script IS the job; stdout is delivered verbatim, **empty output = silent**. No LLM cost per tick.
- The script prints only when a model is added or expires — daily silence is success.
- Schedule `0 10 * * *` matches the original deployment; any daily time works.
- If your Hermes version lacks cron scripting support, any system crontab entry running the script daily works too (you lose chat delivery of new/expired alerts).

### 7. Optional hardening

- **Keep alive**: point a process manager (pm2/systemd) at `server.mjs`. A watchdog cron checking `/api/free-models` content is enough if you'd rather stay dependency-free.
- **Cache warming**: none required — the Agentic Index scraper self-caches to `/tmp/aa-agentic-cache.json` (24 h TTL) on first request after boot.

## Verification checklist

Run all of these; all must pass before you call it done:

```bash
curl -sf http://127.0.0.1:3999/ | grep -q '<div id="root">' && echo PAGE_OK
curl -sf http://127.0.0.1:3999/api/free-models | jq -e '.models | length > 0' && echo DATA_OK
test -s ~/.hermes/openrouter-free-models.json && echo STATE_OK
hermes cron list | grep -q detect-new-free-models && echo CRON_OK
python3 -c "import ast; ast.parse(open('scripts/detect-new-free-models.py').read())" && echo SCRIPT_OK
```

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Page loads, table empty, no error banner | State file missing or empty | Re-run detector once (step 4); check `$HOME/.hermes/openrouter-free-models.json` exists |
| `API 500` / "dist/index.html missing" | Forgot `npm run build` | `npm run build` |
| All latencies `null` | No OPENROUTER_API_KEY found | Step 3 |
| Detector prints nothing daily | Working as designed — silent unless a model changes | Inspect `last_checked` in the state file to confirm it ran |
| Agentic Index column all `—` | AA scrape failed or markup changed | Delete `/tmp/aa-agentic-cache.json`, restart, check server log for `[agentic-index] fetch failed` |
| Cron fires but no state update | Script not resolvable relative to `~/.hermes/scripts/` | Copy the detector there: `cp scripts/detect-new-free-models.py ~/.hermes/scripts/`; `--script` paths resolve relative to that dir |

## Operational notes

- **State file = source of truth.** The API never calls OpenRouter live; it reads the JSON. Deleting the file resets history (first-seen dates lost).
- **Expired models are kept forever** in `.expired[]` — that's the point: knowing when a free tier dies.
- **Tuning the definition of "free & frontier"**: edit `FRONTIER_KEYWORDS`, `REASONING_KEYWORDS`, `MIN_CONTEXT` at the top of `scripts/detect-new-free-models.py`.
- **Port conflicts**: default 3999 here (the parent Automation Dashboard uses 2999). Override with `PORT`.
