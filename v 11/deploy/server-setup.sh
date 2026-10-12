#!/bin/bash
# ============================================================
# Coreply - One-time VPS Server Setup Script
# Run this ONCE on a fresh Ubuntu 22.04 VPS
# Usage: bash server-setup.sh
# ============================================================

set -e  # Exit on any error

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "========================================"
echo "  Coreply VPS Setup - Ubuntu 22.04"
echo "========================================"

# ----------------------------
# 1. System update
# ----------------------------
echo "[1/8] Updating system packages..."
apt-get update -y && apt-get upgrade -y
apt-get install -y curl wget git unzip ufw

# ----------------------------
# 2. Install Node.js 20 LTS
# ----------------------------
echo "[2/8] Installing Node.js 20 LTS..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
node -v
npm -v

# ----------------------------
# 3. Install PM2
# ----------------------------
echo "[3/8] Installing PM2..."
npm install -g pm2
pm2 startup systemd -u root --hp /root

# ----------------------------
# 4. Install Nginx
# ----------------------------
echo "[4/8] Installing Nginx..."
apt-get install -y nginx
systemctl enable nginx
systemctl start nginx

echo "[4.5/8] Installing Certbot for Let's Encrypt SSL..."
apt-get install -y certbot python3-certbot-nginx

# ----------------------------
# 5. Create app directory
# ----------------------------
echo "[5/8] Creating app directory..."
mkdir -p /var/www/coreply
mkdir -p /var/log/coreply

# ----------------------------
# 6. Configure Firewall
# ----------------------------
echo "[6/8] Configuring UFW firewall..."
ufw --force enable
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw status

# ----------------------------
# 7. Configure Nginx
# ----------------------------
echo "[7/8] Configuring Nginx..."
# Remove default site
rm -f /etc/nginx/sites-enabled/default
# Copy our config
cp "$SCRIPT_DIR/nginx.conf" /etc/nginx/sites-available/coreply
ln -sf /etc/nginx/sites-available/coreply /etc/nginx/sites-enabled/coreply
nginx -t && systemctl reload nginx

# Optional: auto-provision certificate when domain/email are provided
# Usage example:
# COREPLY_DOMAIN=coreply.my LETSENCRYPT_EMAIL=admin@coreply.my bash server-setup.sh
if [ -n "$COREPLY_DOMAIN" ] && [ -n "$LETSENCRYPT_EMAIL" ]; then
	echo "[7.5/8] Requesting Let's Encrypt certificate for $COREPLY_DOMAIN..."
	certbot --nginx \
		-d "$COREPLY_DOMAIN" \
		-d "www.$COREPLY_DOMAIN" \
		--non-interactive \
		--agree-tos \
		--email "$LETSENCRYPT_EMAIL" \
		--redirect || true
	nginx -t && systemctl reload nginx
fi

# ----------------------------
# 8. Done
# ----------------------------
echo "[8/8] Server setup complete!"
echo ""
echo "========================================"
echo " NEXT STEPS:"
echo " 1. Upload your app: run deploy.sh from your PC"
echo " 2. Fill in /var/www/coreply/server/.env"
echo " 3. Fill in /var/www/coreply/.env"
echo " 5. Run: cd /var/www/coreply && bash deploy/start.sh"
echo " 6. (If not done) issue SSL cert: certbot --nginx -d coreply.my -d www.coreply.my"
echo "========================================"
