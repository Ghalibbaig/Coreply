#!/bin/bash
# Coreply SSL/TLS repair script
# Usage:
#   sudo bash deploy/fix-ssl.sh coreply.my admin@coreply.my

set -euo pipefail

DOMAIN="${1:-coreply.my}"
EMAIL="${2:-}"
APP_DIR="/var/www/coreply"
SRC_NGINX="$APP_DIR/deploy/nginx.conf"
TARGET_NGINX="/etc/nginx/sites-available/coreply"

if [[ -z "$EMAIL" ]]; then
  echo "Usage: sudo bash deploy/fix-ssl.sh <domain> <email>"
  exit 1
fi

echo "========================================"
echo "Coreply SSL/TLS Repair"
echo "Domain: $DOMAIN"
echo "Email : $EMAIL"
echo "========================================"

echo "[1/8] Install certbot + nginx plugin"
apt-get update -y
apt-get install -y certbot python3-certbot-nginx

echo "[2/8] Ensure nginx config source exists"
if [[ ! -f "$SRC_NGINX" ]]; then
  echo "Missing nginx template: $SRC_NGINX"
  exit 1
fi

echo "[3/8] Install nginx site config"
cp "$SRC_NGINX" "$TARGET_NGINX"
ln -sf "$TARGET_NGINX" /etc/nginx/sites-enabled/coreply
rm -f /etc/nginx/sites-enabled/default || true

echo "[4/8] Test + reload nginx"
nginx -t
systemctl reload nginx

echo "[5/8] Request/renew certificate"
certbot --nginx \
  -d "$DOMAIN" \
  -d "www.$DOMAIN" \
  --non-interactive \
  --agree-tos \
  --email "$EMAIL" \
  --redirect

echo "[6/8] Final nginx test + reload"
nginx -t
systemctl reload nginx

echo "[7/8] Verify cert auto-renew"
certbot renew --dry-run

echo "[8/8] Verify API health"
if curl -fsS "https://$DOMAIN/api/health" >/dev/null; then
  echo "Health check OK: https://$DOMAIN/api/health"
else
  echo "Health check failed for https://$DOMAIN/api/health"
  exit 1
fi

echo "Done. TLS should now be valid for HTTPS and WSS."
