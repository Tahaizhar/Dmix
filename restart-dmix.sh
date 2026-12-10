#!/bin/bash
# D·MIX: stop EVERY old copy that is still using port 3000, then build and start the newest version.
# Run it with:  bash "$HOME/git hub iu/dmix/restart-dmix.sh"

cd "$(dirname "$0")" || exit 1
echo "D·MIX: newest code is in $(pwd)"
echo "Stopping old copies…"

# 1. Docker must be running
if ! docker info >/dev/null 2>&1; then
  echo "Docker Desktop is not running. Open Docker Desktop, wait until it says it is running, then run this again."
  exit 1
fi

# 2. ANY Docker container that uses port 3000 (old D·MIX from another folder or an older build)
for c in $(docker ps -aq --filter "publish=3000") $(docker ps -aq --filter "name=dmix"); do
  docker rm -f "$c" >/dev/null 2>&1 && echo "  removed old container $c"
done
docker compose down --remove-orphans >/dev/null 2>&1

# 3. ANY non-Docker program still listening on port 3000 (an old "npm start" in some terminal)
for pid in $(lsof -ti tcp:3000 -sTCP:LISTEN 2>/dev/null); do
  name=$(ps -p "$pid" -o comm= 2>/dev/null)
  case "$name" in
    *docker*|*vpnkit*) ;;
    *) kill -9 "$pid" 2>/dev/null && echo "  stopped old program $name (process $pid)";;
  esac
done
sleep 1

# 4. Build the newest version from THIS folder and start it
echo "Building the newest D·MIX (about 1 minute)…"
docker compose build --no-cache dmix || { echo "The build failed. Copy the text above and send it to Claude."; exit 1; }
docker compose up -d --force-recreate dmix || { echo "D·MIX could not start. Copy the text above and send it to Claude."; exit 1; }

# 5. Wait until it answers and check it is the new version
echo "Waiting for D·MIX to start…"
for i in $(seq 1 30); do
  health=$(curl -s http://localhost:3000/api/health)
  [ -n "$health" ] && break
  sleep 1
done
echo ""
echo "Running: $health"
if echo "$health" | grep -q '"version"'; then
  echo ""
  echo "✅ New D·MIX is running. Opening it… (if the page still looks old: Cmd + Shift + R)"
  open "http://localhost:3000/studio"
else
  echo ""
  echo "❌ Something old is still answering on port 3000. This is what uses the port:"
  lsof -nP -iTCP:3000 -sTCP:LISTEN
  docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Ports}}"
  echo "Copy everything above and send it to Claude."
fi
