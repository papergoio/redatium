-- ============================================================================
-- ADD NEW TABLES SCRIPT (MIGRATION)
-- ============================================================================
-- This script is for adding new tables to the existing database.
-- It uses CREATE TABLE IF NOT EXISTS to avoid errors if tables already exist.
-- Usage: psql -U postgres -d SOLIDUS -f add_new_tables.sql
-- ============================================================================

\echo '========================================';
\echo 'Running database migration...';
\echo '========================================';

-- Instructions:
-- 1. Add your new table creation scripts below
-- 2. Use CREATE TABLE IF NOT EXISTS to prevent errors
-- 3. Include indexes and constraints
-- 4. Follow the existing naming conventions (quoted table/column names)
-- 5. Add corresponding seed scripts to the Seeds folder if needed

-- Example: Uncomment and modify the template below for your new table
/*
-- Create NewTable
CREATE TABLE IF NOT EXISTS "NewTable" (
    "Id" UUID PRIMARY KEY,
    "Name" VARCHAR(200) NOT NULL,
    "Description" TEXT,
    "Status" BOOLEAN NOT NULL DEFAULT true,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_newtable_name ON "NewTable"("Name");
CREATE INDEX IF NOT EXISTS idx_newtable_status ON "NewTable"("Status");

\echo 'Table NewTable created';
*/

-- Add your new table scripts here:
-- ============================================================================

-- BlockchainSyncState table for persistent blockchain event tracking
CREATE TABLE IF NOT EXISTS "BlockchainSyncState" (
    "Id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "ContractType" VARCHAR(50) NOT NULL UNIQUE,
    "LastProcessedBlock" BIGINT NOT NULL DEFAULT 0,
    "LastConfirmedBlock" BIGINT NOT NULL DEFAULT 0,
    "RequiredConfirmations" INT NOT NULL DEFAULT 12,
    "Created" TIMESTAMP NOT NULL DEFAULT NOW(),
    "Changed" TIMESTAMP NULL,
    CONSTRAINT "CK_BlockchainSyncState_Blocks" CHECK ("LastConfirmedBlock" <= "LastProcessedBlock"),
    CONSTRAINT "CK_BlockchainSyncState_Confirmations" CHECK ("RequiredConfirmations" >= 0)
);

CREATE INDEX IF NOT EXISTS "IX_BlockchainSyncState_ContractType" ON "BlockchainSyncState"("ContractType");

-- Insert initial sync state records
-- Note: data_transactions covers both DataTransactionRecorded and RedatiumStored events
INSERT INTO "BlockchainSyncState" ("ContractType", "LastProcessedBlock", "LastConfirmedBlock", "RequiredConfirmations", "Created")
VALUES
    ('data_transactions', 0, 0, 12, NOW()),
    ('registrations', 0, 0, 12, NOW()),
    ('transactions_started', 0, 0, 12, NOW())
ON CONFLICT ("ContractType") DO NOTHING;

\echo 'BlockchainSyncState table created';

-- ============================================================================

-- Add P2P Transfer fields to DataSharingRequest table
DO $$
BEGIN
    -- Add MagnetUri column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'DataSharingRequests' AND column_name = 'MagnetUri') THEN
        ALTER TABLE "DataSharingRequests" ADD COLUMN "MagnetUri" TEXT NULL;
    END IF;

    -- Add TransferStatus column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'DataSharingRequests' AND column_name = 'TransferStatus') THEN
        ALTER TABLE "DataSharingRequests" ADD COLUMN "TransferStatus" VARCHAR(50) NULL;
    END IF;

    -- Add SeedingStartedAt column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'DataSharingRequests' AND column_name = 'SeedingStartedAt') THEN
        ALTER TABLE "DataSharingRequests" ADD COLUMN "SeedingStartedAt" TIMESTAMP NULL;
    END IF;

    -- Add DownloadCompletedAt column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'DataSharingRequests' AND column_name = 'DownloadCompletedAt') THEN
        ALTER TABLE "DataSharingRequests" ADD COLUMN "DownloadCompletedAt" TIMESTAMP NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "IX_DataSharingRequests_TransferStatus" ON "DataSharingRequests"("TransferStatus");

\echo 'DataSharingRequest table updated with P2P transfer fields';

-- ============================================================================

-- Add BuyerConfirmedAt field to DataSharingRequests for escrow receipt confirmation
ALTER TABLE "DataSharingRequests" ADD COLUMN IF NOT EXISTS "BuyerConfirmedAt" TIMESTAMP;

\echo 'DataSharingRequest table updated with BuyerConfirmedAt field';

-- ============================================================================

\echo '========================================';
\echo 'Migration completed successfully';
\echo '========================================';