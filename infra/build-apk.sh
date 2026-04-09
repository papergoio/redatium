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

# ── Get backend URL ──────────────────────────────────────────────────────────
if [[ -n "${1:-}" ]]; then
  BACKEND_URL="$1"
else
  echo ">> Fetching backend URL from Azure..."
  BACKEND_FQDN=$(az containerapp show \
    --resource-group "$AZURE_RESOURCE_GROUP" \
    --name "redatium-api" \
    --query "properties.configuration.ingress.fqdn" -o tsv)
  BACKEND_URL="https://${BACKEND_FQDN}"
fi
echo "   Backend URL: ${BACKEND_URL}"

# ── Write mobile .env ────────────────────────────────────────────────────────
MOBILE_DIR="${REPO_ROOT}/mobile"
MOBILE_ENV="${MOBILE_DIR}/.env"

echo ">> Writing ${MOBILE_ENV}..."
cat > "$MOBILE_ENV" <<EOF
ALCHEMY_API_KEY=${ALCHEMY_API_KEY}
WALLETCONNECT_PROJECT_ID=${WALLETCONNECT_PROJECT_ID:-}
REACT_APP_API_BASE_URL=${BACKEND_URL}
REACT_APP_CURRENCY_SYMBOL=¢
REACT_APP_MOCK_USER_ID=0x0000000000000000000000000000000000000000
REACT_APP_MOCK_APPLICATION_ID=00000000-0000-0000-0000-000000000000
REGISTRATION_CONTRACT_ADDRESS=${REGISTRATION_CONTRACT_ADDRESS}
REDATIUM_CONTRACT_ADDRESS=${REDATIUM_CONTRACT_ADDRESS}
REQUIRED_CHAIN_ID=0xaa36a7
NBG_PSD2_CLIENT_ID=${PSD2_CLIENT_ID:-}
NBG_PSD2_SANDBOX_ID=${PSD2_CLIENT_SECRET:-}
EOF

# ── Build APK ────────────────────────────────────────────────────────────────
echo ">> Installing mobile dependencies..."
cd "$MOBILE_DIR"
npm install

echo ">> Building release APK..."
cd android
./gradlew assembleRelease

# ── Copy output ──────────────────────────────────────────────────────────────
OUTPUT_DIR="${SCRIPT_DIR}/output"
mkdir -p "$OUTPUT_DIR"
APK_PATH="app/build/outputs/apk/release/app-release.apk"

if [[ -f "$APK_PATH" ]]; then
  cp "$APK_PATH" "$OUTPUT_DIR/redatium.apk"
  echo ""
  echo "============================================"
  echo "  APK built successfully!"
  echo "============================================"
  echo "  Output: ${OUTPUT_DIR}/redatium.apk"
  echo "  Backend: ${BACKEND_URL}"
  echo "============================================"
else
  echo "ERROR: APK not found at ${APK_PATH}"
  echo "Check the Gradle build output above for errors."
  exit 1
fi
