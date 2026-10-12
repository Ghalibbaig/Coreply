# ============================================================
# Coreply - Deploy backend + voice server to the root VPS
# Run on your Windows PC. Requires OpenSSH + tar (built into Windows 10/11).
# Usage: .\deploy\upload-to-vps.ps1
# The static website goes to the Hostinger website account instead:
#   .\deploy\upload-website.ps1
# ============================================================

$ErrorActionPreference = "Stop"

$VPS_HOST = if ($env:VPS_HOST) { $env:VPS_HOST } else { "179.197.241.174" }
$VPS_PORT = if ($env:VPS_PORT) { $env:VPS_PORT } else { "22" }
$VPS_USER = if ($env:VPS_USER) { $env:VPS_USER } else { "root" }
$REMOTE_DIR = if ($env:REMOTE_DIR) { $env:REMOTE_DIR } else { "/var/www/coreply" }
$APP_DIR = Split-Path -Parent $PSScriptRoot
$KEY = if ($env:SSH_KEY) { $env:SSH_KEY } else { Join-Path $HOME ".ssh\id_ed25519" }
$SSH_OPTS = @("-i", $KEY, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes",
    "-o", "ConnectTimeout=20", "-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=20")
$TARGET = "${VPS_USER}@${VPS_HOST}"
$ARCHIVE = Join-Path $env:TEMP "coreply-src.tar.gz"

Write-Host "Deploying Coreply to $TARGET"

ssh @SSH_OPTS -p $VPS_PORT $TARGET "echo ok" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "SSH key login to $TARGET failed. Install your public key first." }

Write-Host "[1/3] Packaging source (secrets, node_modules and dist excluded)..."
if (Test-Path $ARCHIVE) { Remove-Item -Force $ARCHIVE }
Push-Location $APP_DIR
try {
    tar -czf $ARCHIVE --exclude=node_modules --exclude=dist --exclude=.git --exclude=.env `
        --exclude=".env.*" --exclude=*.log --exclude="v 11" .
    if ($LASTEXITCODE -ne 0) { throw "tar failed" }
} finally {
    Pop-Location
}

Write-Host "[2/3] Uploading..."
scp @SSH_OPTS -P $VPS_PORT $ARCHIVE "${TARGET}:/tmp/coreply-src.tar.gz"
if ($LASTEXITCODE -ne 0) { throw "scp failed" }
Remove-Item -Force $ARCHIVE

Write-Host "[3/3] Backing up, extracting, building and restarting on the VPS..."
$remote = @"
set -e
mkdir -p $REMOTE_DIR && cd $REMOTE_DIR
tar -czf /root/coreply-backup-`$(date +%s).tgz --exclude=node_modules --exclude=dist . || true
tar -xzf /tmp/coreply-src.tar.gz -C $REMOTE_DIR
cd server && npm install --no-audit --no-fund && npx tsc && cp .env dist/.env
cd ../realtime-voice-server && npm install --no-audit --no-fund
cd .. && npm install --no-audit --no-fund && npm run build
cp deploy/ecosystem.config.cjs server/ecosystem.config.cjs
pm2 restart all --update-env && pm2 save
sleep 5
curl -fsS -m 8 localhost:3001/health && echo && curl -fsS -m 8 localhost:3002/health && echo
"@
$remote = $remote -replace "`r", ""
ssh @SSH_OPTS -p $VPS_PORT $TARGET $remote
if ($LASTEXITCODE -ne 0) { throw "Remote build/restart failed" }

Write-Host ""
Write-Host "Done. Backend and voice server are healthy on $VPS_HOST."
Write-Host "First deploy only: run deploy/server-setup.sh and create server/.env on the VPS."
Write-Host "HTTPS for the API host: certbot --nginx -d api.coreply.my"
