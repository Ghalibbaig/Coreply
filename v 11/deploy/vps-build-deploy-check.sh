#!/bin/bash
# ============================================================
# Coreply - VPS Build, Deploy, and Health Check
# Usage:
#   bash deploy/vps-build-deploy-check.sh
#   DOMAIN=coreply.my bash deploy/vps-build-deploy-check.sh
# ============================================================

set -euo pipefail

DOMAIN="${DOMAIN:-coreply.my}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "========================================"
echo "  Coreply VPS Build + Deploy + Check"
echo "  Domain: ${DOMAIN}"
echo "========================================"

echo "[1/2] Build + restart services..."
bash "${SCRIPT_DIR}/start.sh"

echo "[2/2] Run post-deploy health checks..."
DOMAIN="${DOMAIN}" bash "${SCRIPT_DIR}/post-deploy-check.sh"

echo ""
echo "========================================"
echo "  Deployment completed and verified"
echo "========================================"
