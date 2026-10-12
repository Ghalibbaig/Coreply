#!/bin/bash
# ============================================================
# Coreply - App Start/Restart Script
# Run this ON THE VPS after git pull
# Usage: cd /var/www/coreply && bash "v 11/deploy/start.sh"
# ============================================================

set -e

# This script lives inside "v 11/" (the git-tracked source dir).
# We rsync source → app root first, then build from the root
# (where PM2 and nginx are configured to serve from).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$(dirname "$SCRIPT_DIR")"   # /var/www/coreply/v 11
APP_DIR="/var/www/coreply"

echo "========================================"
echo "  Building & Starting Coreply"
echo "========================================"

mkdir -p /var/log/coreply

# ----------------------------
# Sync source files to app root
# ----------------------------
echo "[0/4] Syncing source from v 11/ to app root..."
rsync -a --exclude 'node_modules/' --exclude 'dist/' --exclude '.env' \
  "${SRC_DIR}/" "${APP_DIR}/"
echo "  [✓] Source synced"

# ----------------------------
# Build Backend
# ----------------------------
echo "[1/5] Building backend..."
cd "$APP_DIR/server"
# Force clean install so devDependencies (@types/*) are always present
rm -rf node_modules
npm install
npx tsc
# CRITICAL: dotenv loads from __dirname = server/dist/ in production
cp .env dist/.env
echo "  [✓] .env copied to dist/"

# Sync voice server env from backend env, forcing dedicated voice port.
cp .env "$APP_DIR/realtime-voice-server/.env"
if grep -q '^PORT=' "$APP_DIR/realtime-voice-server/.env"; then
  sed -i 's/^PORT=.*/PORT=3002/' "$APP_DIR/realtime-voice-server/.env"
else
  echo 'PORT=3002' >> "$APP_DIR/realtime-voice-server/.env"
fi
echo "  [✓] voice env synced (.env, PORT=3002)"

# ----------------------------
# Install Voice Server Dependencies
# ----------------------------
echo "[2/5] Installing voice server dependencies..."
cd "$APP_DIR/realtime-voice-server"
rm -rf node_modules
npm install

# ----------------------------
# Build Frontend
# ----------------------------
echo "[3/5] Building frontend..."
cd "$APP_DIR"
npm install
npm run build

# ----------------------------
# Start/Restart Backend with PM2
# ----------------------------
echo "[4/5] Starting PM2 services..."
cd "$APP_DIR"
# Copy PM2 config to server folder
cp deploy/ecosystem.config.cjs server/ecosystem.config.cjs

pm2 delete coreply-backend 2>/dev/null || true
pm2 delete coreply-voice 2>/dev/null || true
pm2 start server/ecosystem.config.cjs
pm2 save

# ----------------------------
# Reload Nginx
# ----------------------------
echo "[5/5] Reloading Nginx..."
nginx -t && systemctl reload nginx

echo ""
echo "========================================"
echo "  Coreply is running!"
echo "  https://coreply.my"
echo "  Backend API: https://coreply.my/api/"
echo "  Fallback (IP): http://179.197.241.174"
echo "========================================"
echo ""
echo "  Useful commands:"
echo "  pm2 status           - check backend status"
echo "  pm2 logs             - view live logs"
echo "  pm2 restart coreply-backend  - restart backend"
echo "  DOMAIN=coreply.my bash deploy/vps-build-deploy-check.sh  - full build/restart/check flow"
echo "  bash deploy/post-deploy-check.sh  - run production health checks only"
