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
} finally {
    Pop-Location
}

if (-not (Test-Path (Join-Path $DIST_DIR "index.html"))) {
    throw "Build completed without dist/index.html"
}

$TARGET = "${VPS_USER}@${VPS_HOST}"
Write-Host "Preparing website directory: $REMOTE_DIR"
ssh -p $VPS_PORT $TARGET "mkdir -p '$REMOTE_DIR'"

Write-Host "Uploading dist files to ${TARGET}:${REMOTE_DIR}"
scp -P $VPS_PORT -r "$DIST_DIR\*" "${TARGET}:${REMOTE_DIR}/"

Write-Host "Website upload complete: https://coreply.my"
