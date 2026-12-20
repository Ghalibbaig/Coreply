# Upload the locally built Coreply frontend to Hostinger website hosting.
# The hosting account does not provide Node.js/npm, so the build happens locally.

$ErrorActionPreference = "Stop"

$VPS_HOST = if ($env:VPS_HOST) { $env:VPS_HOST } else { "145.79.25.140" }
$VPS_PORT = if ($env:VPS_PORT) { $env:VPS_PORT } else { "65002" }
$VPS_USER = if ($env:VPS_USER) { $env:VPS_USER } else { "u913596589" }
$REMOTE_DIR = if ($env:WEBSITE_DIR) {
    $env:WEBSITE_DIR
} else {
    "/home/u913596589/domains/coreply.my/public_html"
}
$APP_DIR = Split-Path -Parent $PSScriptRoot
$DIST_DIR = Join-Path $APP_DIR "dist"

Write-Host "Building Coreply frontend locally..."
Push-Location $APP_DIR
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Frontend build failed; upload aborted." }
} finally {
    Pop-Location
}

if (-not (Test-Path (Join-Path $DIST_DIR "index.html"))) {
    throw "Build completed without dist/index.html"
}

$TARGET = "${VPS_USER}@${VPS_HOST}"
$KEY = if ($env:SSH_KEY) { $env:SSH_KEY } else { Join-Path $HOME ".ssh\id_ed25519" }
$SSH_OPTS = @("-i", $KEY, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes",
    "-o", "ConnectTimeout=20", "-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=8")

ssh @SSH_OPTS -p $VPS_PORT $TARGET "echo ok" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "SSH key login to $TARGET failed. Install your public key first." }

Write-Host "Preparing website directory: $REMOTE_DIR"
ssh @SSH_OPTS -p $VPS_PORT $TARGET "mkdir -p '$REMOTE_DIR'"
if ($LASTEXITCODE -ne 0) { throw "Could not create $REMOTE_DIR" }

Write-Host "Uploading dist files to ${TARGET}:${REMOTE_DIR}"
scp @SSH_OPTS -P $VPS_PORT -r "$DIST_DIR\*" "${TARGET}:${REMOTE_DIR}/"
if ($LASTEXITCODE -ne 0) { throw "scp failed" }
# The wildcard above skips dotfiles, so ship .htaccess (SPA routing rules) explicitly.
scp @SSH_OPTS -P $VPS_PORT (Join-Path $DIST_DIR ".htaccess") "${TARGET}:${REMOTE_DIR}/.htaccess"
if ($LASTEXITCODE -ne 0) { throw "scp of .htaccess failed" }

$remoteIndex = ssh @SSH_OPTS -p $VPS_PORT $TARGET "cd '$REMOTE_DIR' && find . -type d -exec chmod 755 {} + && find . -type f -exec chmod 644 {} + && test -s index.html && echo present"
if ($remoteIndex -ne "present") { throw "Upload verification failed: index.html missing on server" }

Write-Host "Website upload complete: https://coreply.my"
