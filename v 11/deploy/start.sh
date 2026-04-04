#!/bin/bash
# ============================================================
# Coreply - App Start/Restart Script
# Run this ON THE VPS after uploading files
# Usage: bash /var/www/coreply/deploy/start.sh
# ============================================================

set -e

APP_DIR="/var/www/coreply"
cd "$APP_DIR"

echo "========================================"
echo "  Building & Starting Coreply"
echo "========================================"

# ----------------------------
# Build Backend
# ----------------------------
echo "[1/4] Building backend..."
cd "$APP_DIR/server"
# Install ALL deps including devDependencies (needed for @types/* during tsc)
NODE_ENV=development npm install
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
