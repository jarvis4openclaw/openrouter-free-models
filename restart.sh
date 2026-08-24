#!/usr/bin/env bash
# restart-free-models.sh — rebuild + restart the free-models server on $PORT (default 3999).
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-3999}"

echo "Restarting free-models server on port $PORT..."

# Kill anything already bound to the port
if command -v lsof >/dev/null 2>&1; then
  kill $(lsof -t -i:"$PORT") 2>/dev/null || true
fi

sleep 1

npm run build

nohup env PORT="$PORT" node server.mjs >> /tmp/free-models.log 2>&1 &
sleep 2

# Verify: a bare 200 proves nothing — check rendered content.
if curl -sf "http://127.0.0.1:$PORT/" | grep -q '<div id="root">'; then
  echo "OK: server is up on http://0.0.0.0:$PORT"
else
  echo "WARNING: port answers but content check failed — see /tmp/free-models.log" >&2
  exit 1
fi
