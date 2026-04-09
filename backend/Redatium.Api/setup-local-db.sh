#!/bin/bash

# ============================================================================
# Local PostgreSQL Database Setup Script
# ============================================================================
# This script sets up the SOLIDUS database on a local PostgreSQL server.
# It creates the database, tables, and seeds initial data.
# ============================================================================

# Configuration - Modify these if your PostgreSQL settings are different
PG_HOST="localhost"
PG_PORT="5432"
PG_USER="postgres"
PG_DB="SOLIDUS"

# Color codes for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "============================================"
echo "SOLIDUS Database Setup Script"
echo "============================================"
echo ""

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo -e "${RED}Error: psql command not found. Please install PostgreSQL client tools.${NC}"
    exit 1
fi

# Prompt for password
echo -e "${YELLOW}Please enter the password for PostgreSQL user '${PG_USER}':${NC}"
read -s PG_PASSWORD
echo ""
export PGPASSWORD=$PG_PASSWORD

# Test connection
echo "Testing connection to PostgreSQL..."
if ! psql -h $PG_HOST -p $PG_PORT -U $PG_USER -d postgres -c '\q' 2>/dev/null; then
    echo -e "${RED}Error: Could not connect to PostgreSQL server.${NC}"
    echo "Please verify:"
    echo "  - PostgreSQL is running on ${PG_HOST}:${PG_PORT}"
    echo "  - User '${PG_USER}' exists and password is correct"
    echo "  - PostgreSQL accepts connections from localhost"
    unset PGPASSWORD
    exit 1
fi

echo -e "${GREEN}✓ Connected to PostgreSQL successfully${NC}"
echo ""

# Check if database exists
DB_EXISTS=$(psql -h $PG_HOST -p $PG_PORT -U $PG_USER -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$PG_DB'")

if [ "$DB_EXISTS" = "1" ]; then
    echo -e "${YELLOW}Database '${PG_DB}' already exists.${NC}"
    echo -e "${YELLOW}WARNING: Running this script will DROP all existing tables and data!${NC}"
    echo -n "Do you want to continue? (yes/no): "
    read CONFIRM
    if [ "$CONFIRM" != "yes" ]; then
        echo "Operation cancelled."
        unset PGPASSWORD
        exit 0
    fi
else
    echo "Creating database '${PG_DB}'..."
    psql -h $PG_HOST -p $PG_PORT -U $PG_USER -d postgres -c "CREATE DATABASE \"$PG_DB\";" 2>&1
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Database created successfully${NC}"
    else
        echo -e "${RED}Error: Failed to create database${NC}"
        unset PGPASSWORD
        exit 1
    fi
fi

echo ""
echo "============================================"
echo "Step 1: Creating Tables"
echo "============================================"
echo ""

# Change to Database directory to ensure relative paths work
cd Database

# Run recreate_database.sql
if psql -h $PG_HOST -p $PG_PORT -U $PG_USER -d $PG_DB -f recreate_database.sql; then
    echo -e "${GREEN}✓ Tables created successfully${NC}"
else
    echo -e "${RED}Error: Failed to create tables${NC}"
    cd ..
    unset PGPASSWORD
    exit 1
fi

echo ""
echo "============================================"
echo "Step 2: Seeding Data"
echo "============================================"
echo ""

# Run seed_database.sql
if psql -h $PG_HOST -p $PG_PORT -U $PG_USER -d $PG_DB -f seed_database.sql; then
    echo -e "${GREEN}✓ Database seeded successfully${NC}"
else
    echo -e "${RED}Error: Failed to seed database${NC}"
    cd ..
    unset PGPASSWORD
    exit 1
fi

# Change back to original directory
cd ..

# Clear password from environment
unset PGPASSWORD

echo ""
echo "============================================"
echo -e "${GREEN}✓ Database setup completed successfully!${NC}"
echo "============================================"
echo ""
echo "Database: ${PG_DB}"
echo "Host: ${PG_HOST}:${PG_PORT}"
echo ""
echo "You can now run the API with: dotnet run"
echo ""
