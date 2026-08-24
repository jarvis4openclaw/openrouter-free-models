#!/usr/bin/env bash
# install.sh — one-shot setup for the OpenRouter Free Models tracker.
# Idempotent: safe to re-run. Installs deps, builds, seeds state, registers cron.
set -euo pipefail

cd "$(dirname "$0")"

STATE_FILE="${FREE_MODELS_STATE:-$HOME/.hermes/openrouter-free-models.json}"
SCRIPT_SRC="$(pwd)/scripts/detect-new-free-models.py"

echo "==> 1/5 Installing npm dependencies"
npm install

echo "==> 2/5 Building frontend (dist/)"
npm run build

echo "==> 3/5 Seeding tracker state at $STATE_FILE"
if [ ! -f "$STATE_FILE" ]; then
  mkdir -p "$(dirname "$STATE_FILE")"
  cp data/state.example.json "$STATE_FILE"
  echo "    created (empty). First cron run will populate it."
else
  echo "    already exists — keeping your tracked history."
fi

echo "==> 4/5 Installing detector to $HOME/.hermes/scripts/"
mkdir -p "$HOME/.hermes/scripts"
cp "$SCRIPT_SRC" "$HOME/.hermes/scripts/detect-new-free-models.py"
chmod +x "$HOME/.hermes/scripts/detect-new-free-models.py"

echo "==> 5/5 Registering Hermes cron job (daily 10:00, silent unless models change)"
if hermes cron list 2>/dev/null | grep -q detect-new-free-models; then
  echo "    cron job already registered — skipping."
else
  hermes cron create \
    --name detect-new-free-models \
    --script "scripts/detect-new-free-models.py" \
    --schedule "0 10 * * *" \
    --no-agent
fi

cat <<'EOF'

Done. Next steps:
  1. Start the server:      PORT=3999 npm run start   (or: pm2 start server.mjs)
  2. Open http://localhost:3999/
  3. Optional: run the detector once now:
       python3 ~/.hermes/scripts/detect-new-free-models.py
     (needs OPENROUTER_API_KEY in env or ~/.hermes/.env for latency pings)

To serve on a different port: PORT=8080 npm run start
EOF
