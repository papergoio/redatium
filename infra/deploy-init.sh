#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# ── Resolve psql path (macOS Homebrew installs libpq outside PATH) ────────────
if command -v psql &>/dev/null; then
  PSQL="psql"
elif [[ -x "/opt/homebrew/opt/libpq/bin/psql" ]]; then
  PSQL="/opt/homebrew/opt/libpq/bin/psql"
else
  echo "ERROR: psql not found. Install with: brew install libpq"
  exit 1
fi

# ── Load environment ──────────────────────────────────────────────────────────
ENV_FILE="${SCRIPT_DIR}/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: $ENV_FILE not found. Copy .env.example to .env and fill in values."
  exit 1
fi
set -a; source "$ENV_FILE"; set +a

# ── Validate required variables ───────────────────────────────────────────────
REQUIRED_VARS=(
  AZURE_RESOURCE_GROUP AZURE_LOCATION
  DB_ADMIN_USER DB_ADMIN_PASSWORD DB_NAME
  JWT_SECRET_KEY JWT_ISSUER JWT_AUDIENCE
  ALCHEMY_API_KEY HUB_WALLET_PRIVATE_KEY
  REDATIUM_CONTRACT_ADDRESS REGISTRATION_CONTRACT_ADDRESS
  TRANSACTION_CONTRACT_ADDRESS ADJUDICATOR_ADDRESS
)
MISSING=()
for var in "${REQUIRED_VARS[@]}"; do
  if [[ -z "${!var:-}" ]]; then
    MISSING+=("$var")
  fi
done
if [[ ${#MISSING[@]} -gt 0 ]]; then
  echo "ERROR: Missing required variables in .env: ${MISSING[*]}"
  exit 1
fi

ACR_NAME="redatiumcr"
CONTAINER_ENV="redatium-env"
CONTAINER_APP="redatium-api"
STATIC_APP="redatium-webapp"
IMAGE="${ACR_NAME}.azurecr.io/redatium-api:latest"

echo "=== Redatium Azure Deployment ==="

# ── 1. Container Registry ────────────────────────────────────────────────────
echo ">> Creating Container Registry..."
az acr create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$ACR_NAME" \
  --sku Basic \
  --location "$AZURE_LOCATION" \
  --admin-enabled true \
  2>/dev/null || echo "   (already exists)"

# ── 2. PostgreSQL Flexible Server ─────────────────────────────────────────────
PG_SERVER="redatium-pg"
echo ">> Creating PostgreSQL Flexible Server..."
az postgres flexible-server create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --location "$AZURE_LOCATION" \
  --admin-user "$DB_ADMIN_USER" \
  --admin-password "$DB_ADMIN_PASSWORD" \
  --sku-name Standard_B1ms \
  --tier Burstable \
  --version 16 \
  --storage-size 32 \
  --yes \
  2>/dev/null || echo "   (already exists)"

echo ">> Allowing Azure services to access PostgreSQL..."
az postgres flexible-server firewall-rule create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --rule-name AllowAzureServices \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0 \
  2>/dev/null || echo "   (rule already exists)"

# Add temporary firewall rule for current IP (for psql schema setup)
MY_IP=$(curl -s https://ifconfig.me)
echo ">> Adding temporary firewall rule for $MY_IP..."
az postgres flexible-server firewall-rule create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --rule-name DeployClient \
  --start-ip-address "$MY_IP" \
  --end-ip-address "$MY_IP" \
  2>/dev/null || echo "   (rule already exists)"

# ── 3. Database schema + seed ─────────────────────────────────────────────────
PG_HOST="${PG_SERVER}.postgres.database.azure.com"
export PGPASSWORD="$DB_ADMIN_PASSWORD"

PSQL_CONN="sslmode=require host=${PG_HOST} port=5432 user=${DB_ADMIN_USER}"

echo ">> Creating database ${DB_NAME} (if not exists)..."
$PSQL "${PSQL_CONN} dbname=postgres" \
  -c "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'" | grep -q 1 \
  || $PSQL "${PSQL_CONN} dbname=postgres" \
    -c "CREATE DATABASE \"${DB_NAME}\""

DB_DIR="${REPO_ROOT}/backend/Redatium.Api/Database"

# Run psql from the Database dir so \i relative paths in recreate_database.sql work
pushd "$DB_DIR" > /dev/null

echo ">> Running recreate_database.sql (tables 01-21)..."
$PSQL "${PSQL_CONN} dbname=${DB_NAME}" \
  -f "recreate_database.sql"

echo ">> Running migration scripts (22-32)..."
for script in Scripts/{22,23,24,25,26,27,28,29,30,31,32}*.sql; do
  if [[ -f "$script" ]]; then
    echo "   $(basename "$script")"
    $PSQL "${PSQL_CONN} dbname=${DB_NAME}" \
      -f "$script"
  fi
done

echo ">> Running add_new_tables.sql (additional schema migrations)..."
$PSQL "${PSQL_CONN} dbname=${DB_NAME}" \
  -f "add_new_tables.sql"

echo ">> Running seed_database.sql..."
$PSQL "${PSQL_CONN} dbname=${DB_NAME}" \
  -f "seed_database.sql"

echo ">> Running additional seed scripts..."
$PSQL "${PSQL_CONN} dbname=${DB_NAME}" \
  -f "add_consumer_datasets_and_requests.sql"
$PSQL "${PSQL_CONN} dbname=${DB_NAME}" \
  -f "add_sharing_requests_all_users.sql"

popd > /dev/null

unset PGPASSWORD

# Remove temporary firewall rule
echo ">> Removing temporary firewall rule..."
az postgres flexible-server firewall-rule delete \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$PG_SERVER" \
  --rule-name DeployClient \
  --yes 2>/dev/null || true

# ── 4. Build + push Docker image ─────────────────────────────────────────────
echo ">> Building and pushing Docker image via ACR..."
az acr build \
  --registry "$ACR_NAME" \
  --image "redatium-api:latest" \
  "${REPO_ROOT}/backend/"

# ── 5. Container Apps Environment ─────────────────────────────────────────────
echo ">> Creating Container Apps environment..."
az containerapp env create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$CONTAINER_ENV" \
  --location "$AZURE_LOCATION" \
  2>/dev/null || echo "   (already exists)"

# ── 6. Container App ─────────────────────────────────────────────────────────
PG_CONN="Host=${PG_HOST};Port=5432;Database=${DB_NAME};Username=${DB_ADMIN_USER};Password=${DB_ADMIN_PASSWORD};SSL Mode=Require;Trust Server Certificate=true"
RPC_URL="https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}"
WS_URL="wss://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}"

ACR_PASSWORD=$(az acr credential show --name "$ACR_NAME" --query "passwords[0].value" -o tsv)

echo ">> Creating Container App..."
az containerapp create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --environment "$CONTAINER_ENV" \
  --image "$IMAGE" \
  --registry-server "${ACR_NAME}.azurecr.io" \
  --registry-username "$ACR_NAME" \
  --registry-password "$ACR_PASSWORD" \
  --target-port 8080 \
  --ingress external \
  --min-replicas 1 \
  --max-replicas 3 \
  --env-vars \
    "ConnectionStrings__DefaultConnection=${PG_CONN}" \
    "JwtSettings__SecretKey=${JWT_SECRET_KEY}" \
    "JwtSettings__Issuer=${JWT_ISSUER}" \
    "JwtSettings__Audience=${JWT_AUDIENCE}" \
    "Blockchain__RpcUrl=${RPC_URL}" \
    "Blockchain__WebSocketRpcUrl=${WS_URL}" \
    "Blockchain__ContractAddress=${REDATIUM_CONTRACT_ADDRESS}" \
    "Blockchain__RegistryContractAddress=${REGISTRATION_CONTRACT_ADDRESS}" \
    "Blockchain__TransactionContractAddress=${TRANSACTION_CONTRACT_ADDRESS}" \
    "Blockchain__DataTransferAdjudicatorAddress=${ADJUDICATOR_ADDRESS}" \
    "HubWallet__PrivateKey=${HUB_WALLET_PRIVATE_KEY}" \
    "Cors__AllowCredentials=true" \
  2>/dev/null || echo "   (already exists — will update after webapp deploy)"

# ── 7. Capture backend URL ────────────────────────────────────────────────────
echo ">> Getting backend URL..."
BACKEND_FQDN=$(az containerapp show \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --query "properties.configuration.ingress.fqdn" -o tsv)
BACKEND_URL="https://${BACKEND_FQDN}"
echo "   Backend URL: ${BACKEND_URL}"

# ── 8. Build webapp ──────────────────────────────────────────────────────────
echo ">> Building webapp..."
cd "${REPO_ROOT}/webapp"
npm install
VITE_API_BASE_URL="$BACKEND_URL" npm run build
cd "$SCRIPT_DIR"

# ── 9. Static Web App ────────────────────────────────────────────────────────
echo ">> Creating Static Web App..."
az staticwebapp create \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$STATIC_APP" \
  --location "$AZURE_LOCATION" \
  --source "${REPO_ROOT}" \
  --branch main \
  --app-location "/webapp/dist" \
  --output-location "" \
  --login-with-github false \
  2>/dev/null || echo "   (already exists)"

# Deploy built files
SWA_TOKEN=$(az staticwebapp secrets list \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$STATIC_APP" \
  --query "properties.apiKey" -o tsv)

if command -v swa &>/dev/null; then
  swa deploy "${REPO_ROOT}/webapp/dist" \
    --deployment-token "$SWA_TOKEN" \
    --env production
else
  echo "   Installing @azure/static-web-apps-cli..."
  npm install -g @azure/static-web-apps-cli
  swa deploy "${REPO_ROOT}/webapp/dist" \
    --deployment-token "$SWA_TOKEN" \
    --env production
fi

WEBAPP_URL=$(az staticwebapp show \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$STATIC_APP" \
  --query "defaultHostname" -o tsv)
WEBAPP_URL="https://${WEBAPP_URL}"
echo "   Webapp URL: ${WEBAPP_URL}"

# ── 10. Update Container App CORS ─────────────────────────────────────────────
echo ">> Updating backend CORS with webapp URL..."
az containerapp update \
  --resource-group "$AZURE_RESOURCE_GROUP" \
  --name "$CONTAINER_APP" \
  --set-env-vars "Cors__AllowedOrigins__0=${WEBAPP_URL}"

echo ""
echo "============================================"
echo "  Deployment complete!"
echo "============================================"
echo "  Backend URL:  ${BACKEND_URL}"
echo "  Webapp URL:   ${WEBAPP_URL}"
echo ""
echo "  To build the mobile APK, update mobile/.env:"
echo "    REACT_APP_API_BASE_URL=${BACKEND_URL}"
echo "  Then run: ./infra/build-apk.sh"
echo "============================================"
