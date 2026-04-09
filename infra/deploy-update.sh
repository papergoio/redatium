#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# ── Load environment ──────────────────────────────────────────────────────────
ENV_FILE="${SCRIPT_DIR}/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: $ENV_FILE not found."
  exit 1
fi
set -a; source "$ENV_FILE"; set +a

ACR_NAME="redatiumcr"
CONTAINER_APP="redatium-api"
STATIC_APP="redatium-webapp"
IMAGE="${ACR_NAME}.azurecr.io/redatium-api:latest"

echo "=== Redatium Update Deployment ==="

# ── 1. Build + push Docker image ─────────────────────────────────────────────
echo ">> Building and pushing Docker image via ACR..."
az acr build \
  --registry "$ACR_NAME" \
  --image "redatium-api:latest" \
  "${REPO_ROOT}/backend/"

# ── 2. Update Container App ──────────────────────────────────────────────────
echo ">> Updating Container App to new image revision..."
az containerapp update \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --image "$IMAGE"

# ── 3. Get backend URL ───────────────────────────────────────────────────────
BACKEND_FQDN=$(az containerapp show \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --query "properties.configuration.ingress.fqdn" -o tsv)
BACKEND_URL="https://${BACKEND_FQDN}"

# ── 4. Build webapp ──────────────────────────────────────────────────────────
echo ">> Building webapp..."
cd "${REPO_ROOT}/webapp"
npm install
VITE_API_BASE_URL="$BACKEND_URL" npm run build
cd "$SCRIPT_DIR"

# ── 5. Redeploy Static Web App ───────────────────────────────────────────────
echo ">> Redeploying Static Web App..."
SWA_TOKEN=$(az staticwebapp secrets list \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$STATIC_APP" \
  --query "properties.apiKey" -o tsv)

swa deploy "${REPO_ROOT}/webapp/dist" \
  --deployment-token "$SWA_TOKEN" \
  --env production

echo ""
echo "============================================"
echo "  Update deployment complete!"
echo "============================================"
echo "  Backend URL: ${BACKEND_URL}"
echo "============================================"
