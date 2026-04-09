#!/bin/bash

# Database setup script for SOLIDUS/Redatium
# This script runs the database setup scripts in the correct order

set -e  # Exit immediately if a command exits with a non-zero status

# Parse command line arguments
AUTO_CONFIRM=false
if [[ "$1" == "-y" ]] || [[ "$1" == "--yes" ]]; then
    AUTO_CONFIRM=true
fi

# Database connection parameters
DB_USER="postgres"
DB_NAME="SOLIDUS"
DB_PASSWORD="postgres"
CONTAINER_NAME="redatium-postgres"

# Set password for psql (read from environment or use default)
export PGPASSWORD="${POSTGRES_PASSWORD:-$DB_PASSWORD}"

# Color codes for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}========================================${NC}"
echo -e "${YELLOW}SOLIDUS Database Setup${NC}"
echo -e "${YELLOW}========================================${NC}"
echo ""

# Get the directory where the script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Check if Docker container is running
echo -e "${YELLOW}Checking PostgreSQL container...${NC}"
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo -e "${RED}Error: PostgreSQL container '${CONTAINER_NAME}' is not running.${NC}"
    echo -e "${YELLOW}You can start it with: cd backend && docker-compose up -d${NC}"
    exit 1
fi
echo -e "${GREEN}✓ PostgreSQL container is running${NC}"

# Check if psql is available or use docker exec
if command -v psql &> /dev/null; then
    PSQL_CMD="psql -h localhost -p 5432"
    echo -e "${GREEN}✓ Using local psql client${NC}"
else
    echo -e "${YELLOW}⚠ psql not found locally, using Docker container...${NC}"
    PSQL_CMD="docker run --rm -i --network host -e PGPASSWORD=$PGPASSWORD -v $SCRIPT_DIR:/scripts -w /scripts postgres:16-alpine psql -h localhost -p 5432"
fi
echo ""

# Warning message
echo -e "${RED}WARNING: This will delete all existing data in the database!${NC}"
if [[ "$AUTO_CONFIRM" == false ]]; then
    read -p "Do you want to continue? (yes/no): " -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
        echo -e "${YELLOW}Database setup cancelled.${NC}"
        exit 0
    fi
else
    echo -e "${YELLOW}Auto-confirmed with -y flag${NC}"
    echo ""
fi

# Step 1: Recreate database (drops all tables and recreates schema)
echo -e "${YELLOW}Step 1: Recreating database schema...${NC}"
cd "$SCRIPT_DIR"
if $PSQL_CMD -U "$DB_USER" -d "$DB_NAME" -f recreate_database.sql; then
    echo -e "${GREEN}✓ Database schema recreated successfully${NC}"
else
    echo -e "${RED}✗ Failed to recreate database schema${NC}"
    exit 1
fi
echo ""

# Step 2: Add new tables
echo -e "${YELLOW}Step 2: Adding new tables...${NC}"
if $PSQL_CMD -U "$DB_USER" -d "$DB_NAME" -f add_new_tables.sql; then
    echo -e "${GREEN}✓ New tables added successfully${NC}"
else
    echo -e "${RED}✗ Failed to add new tables${NC}"
    exit 1
fi
echo ""

# Step 3: Seed database with initial data
echo -e "${YELLOW}Step 3: Seeding database with initial data...${NC}"
if $PSQL_CMD -U "$DB_USER" -d "$DB_NAME" -f seed_database.sql; then
    echo -e "${GREEN}✓ Database seeded successfully${NC}"
else
    echo -e "${RED}✗ Failed to seed database${NC}"
    exit 1
fi
echo ""

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Database setup completed successfully!${NC}"
echo -e "${GREEN}========================================${NC}"