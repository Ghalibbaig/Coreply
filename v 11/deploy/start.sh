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
echo "[1/4] Building backend..."
cd "$APP_DIR/server"
# Force clean install so devDependencies (@types/*) are always present
rm -rf node_modules
npm install
npx tsc
# CRITICAL: dotenv loads from __dirname = server/dist/ in production
cp .env dist/.env
echo "  [✓] .env copied to dist/"

# ----------------------------
# Build Frontend
# ----------------------------
echo "[2/4] Building frontend..."
cd "$APP_DIR"
npm install --omit=dev
npm run build

# ----------------------------
# Start/Restart Backend with PM2
# ----------------------------
echo "[3/4] Starting backend with PM2..."
cd "$APP_DIR"
# Copy PM2 config to server folder
cp deploy/ecosystem.config.cjs server/ecosystem.config.cjs

pm2 delete coreply-backend 2>/dev/null || true
pm2 start server/ecosystem.config.cjs
pm2 save

# ----------------------------
# Reload Nginx
# ----------------------------
echo "[4/4] Reloading Nginx..."
nginx -t && systemctl reload nginx

echo ""
echo "========================================"
echo "  Coreply is running!"
echo "  http://153.92.4.249"
echo "  Backend API: http://153.92.4.249/api/"
echo "========================================"
echo ""
echo "  Useful commands:"
echo "  pm2 status           - check backend status"
echo "  pm2 logs             - view live logs"
echo "  pm2 restart coreply-backend  - restart backend"
