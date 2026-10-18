#!/bin/bash
# Post-deploy verification for Coreply production
# Usage:
#   bash deploy/post-deploy-check.sh
#   DOMAIN=coreply.my bash deploy/post-deploy-check.sh

set -euo pipefail

DOMAIN="${DOMAIN:-coreply.my}"
ROOT_URL="https://${DOMAIN}"
API_DOMAIN="${API_DOMAIN:-api.${DOMAIN}}"
API_URL="https://${API_DOMAIN}"
HEALTH_URL="${API_URL}/api/health"
VOICE_WS_URL="wss://${API_DOMAIN}/ws/voice"
VOICE_ORIGIN="https://${DOMAIN}"

fail() {
  echo "[FAIL] $1"
  exit 1
}

pass() {
  echo "[PASS] $1"
}

retry_cmd() {
  local attempts="$1"
  local delay_s="$2"
  shift 2

  local n=1
  until "$@"; do
    if [[ "$n" -ge "$attempts" ]]; then
      return 1
    fi
    sleep "$delay_s"
    n=$((n + 1))
  done
}

echo "========================================"
echo "Coreply Post-Deploy Check"
echo "Domain: ${DOMAIN}"
echo "API host: ${API_DOMAIN}"
echo "========================================"

# 1) Root page check
ROOT_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${ROOT_URL}/")
[[ "$ROOT_STATUS" == "200" ]] || fail "Root URL returned HTTP ${ROOT_STATUS}"
pass "Root URL is reachable (${ROOT_STATUS})"

# 2) API health check
HEALTH_JSON=""
retry_cmd 10 2 bash -c "HEALTH_JSON=\$(curl -fsS '${HEALTH_URL}') && echo \"\$HEALTH_JSON\" >/tmp/coreply-health.json" \
  || fail "Health endpoint not reachable after retries"
HEALTH_JSON=$(cat /tmp/coreply-health.json)
echo "$HEALTH_JSON" | grep -q '"status":"ok"' || fail "Health payload missing status=ok"
pass "API health endpoint is OK"

# 3) PM2 process health
pm2 jlist | node -e '
const fs = require("fs");
const raw = fs.readFileSync(0, "utf8");
const list = JSON.parse(raw);
const get = (name) => list.find((p) => p && p.name === name);
const backend = get("coreply-backend");
const voice = get("coreply-voice");
if (!backend) { console.error("MISSING:coreply-backend"); process.exit(11); }
if (!voice) { console.error("MISSING:coreply-voice"); process.exit(12); }
if (backend.pm2_env?.status !== "online") { console.error("OFFLINE:coreply-backend"); process.exit(13); }
if (voice.pm2_env?.status !== "online") { console.error("OFFLINE:coreply-voice"); process.exit(14); }
' || fail "PM2 processes missing/offline"
pass "PM2 processes are online"

# 4) Port listeners
ss -ltnp | grep -q ':3001' || fail "Backend port 3001 is not listening"
ss -ltnp | grep -q ':3002' || fail "Voice port 3002 is not listening"
pass "Backend/voice ports are listening"

# 5) WebSocket handshake
(
  cd /var/www/coreply/realtime-voice-server
  node --input-type=module -e "
import WebSocket from 'ws';
const ws = new WebSocket('${VOICE_WS_URL}', { origin: '${VOICE_ORIGIN}' });
const done = (code, msg) => { console.log(msg); process.exit(code); };
ws.on('open', () => { ws.close(); done(0, 'WSS_OPEN'); });
ws.on('unexpected-response', (_req, res) => done(2, 'WSS_STATUS_' + res.statusCode));
ws.on('error', (err) => done(3, 'WSS_ERR_' + err.message));
setTimeout(() => done(4, 'WSS_TIMEOUT'), 5000);
"
) | grep -q '^WSS_OPEN$' || fail "Voice websocket handshake failed"
pass "Voice websocket handshake is OK"

echo "========================================"
echo "All checks passed. Deployment is healthy."
echo "========================================"
