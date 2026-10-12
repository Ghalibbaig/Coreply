# ============================================================
# Coreply - Upload App to VPS (run this on YOUR WINDOWS PC)
# Requires: OpenSSH (built into Windows 10/11)
# Usage: .\deploy\upload-to-vps.ps1
# ============================================================

$VPS_IP = if ($env:VPS_HOST) { $env:VPS_HOST } else { "145.79.25.140" }
$VPS_PORT = if ($env:VPS_PORT) { $env:VPS_PORT } else { "65002" }
$VPS_USER = if ($env:VPS_USER) { $env:VPS_USER } else { "u913596589" }
$APP_DIR = "c:\Users\user\Downloads\GOOGLE APP\v 11"
$REMOTE_DIR = "/var/www/coreply"

Write-Host "========================================"
Write-Host "  Uploading Coreply to VPS $VPS_IP"
Write-Host "========================================"

# Create remote directory
Write-Host "`n[1/3] Creating remote directory..."
ssh -p $VPS_PORT "${VPS_USER}@${VPS_IP}" "mkdir -p $REMOTE_DIR"

# Upload files using scp (excludes node_modules and dist)
Write-Host "`n[2/3] Uploading app files (this may take a minute)..."

# Create a temp exclude list
$excludeFile = "$env:TEMP\rsync-exclude.txt"

# Use robocopy to copy to a temp staging folder first (excluding node_modules/dist)
$staging = "$env:TEMP\coreply-staging"
if (Test-Path $staging) { Remove-Item -Recurse -Force $staging }
New-Item -ItemType Directory -Path $staging | Out-Null

# Copy files excluding node_modules and dist folders
Write-Host "   Copying files to staging area..."
robocopy "$APP_DIR" "$staging" /E /XD "node_modules" "dist" ".git" /XF "*.log" /NFL /NDL /NJH /NJS | Out-Null

Write-Host "   Uploading to VPS..."
scp -P $VPS_PORT -r "${staging}\*" "${VPS_USER}@${VPS_IP}:${REMOTE_DIR}/"

# Cleanup staging
Remove-Item -Recurse -Force $staging

Write-Host "`n[3/3] Upload complete!"
Write-Host ""
Write-Host "========================================"
Write-Host "  NEXT STEPS (run on VPS via SSH):"
Write-Host ""
Write-Host "  1. SSH into VPS:"
Write-Host "     ssh -p $VPS_PORT $VPS_USER@$VPS_IP"
Write-Host ""
Write-Host "  2. One-time server setup (first deploy only):"
Write-Host "     bash /var/www/coreply/deploy/server-setup.sh"
Write-Host ""
Write-Host "  3. Set environment variables:"
Write-Host "     nano /var/www/coreply/server/.env"
Write-Host "     nano /var/www/coreply/.env"
Write-Host ""
Write-Host "  4. Build and start the app:"
Write-Host "     DOMAIN=coreply.my bash /var/www/coreply/deploy/vps-build-deploy-check.sh"
Write-Host ""
Write-Host "  5. (Optional) Build/restart only without checks:"
Write-Host "     bash /var/www/coreply/deploy/start.sh"
Write-Host ""
Write-Host "  6. Repair/issue SSL certificate (recommended):"
Write-Host "     sudo bash /var/www/coreply/deploy/fix-ssl.sh coreply.my admin@coreply.my"
Write-Host ""
Write-Host "  Your app will be live at: http://$VPS_IP"
Write-Host "========================================"
