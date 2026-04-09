-- ============================================================================
-- MIGRATION: Create BlockchainSyncState Table
-- ============================================================================
-- Date: 2025-10-27
-- Description: Stores persistent blockchain sync state to prevent missing
--              events during server downtime
--
-- Purpose:
--   - Track last processed block per contract type
--   - Survive service restarts and crashes
--   - Enable catch-up on missed events
--   - Support 12-block confirmation depth for chain reorg safety
-- ============================================================================

-- Create BlockchainSyncState table if it doesn't exist
CREATE TABLE IF NOT EXISTS "BlockchainSyncState" (
    "Id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "ContractType" VARCHAR(50) NOT NULL UNIQUE,
    "LastProcessedBlock" BIGINT NOT NULL DEFAULT 0,
    "LastConfirmedBlock" BIGINT NOT NULL DEFAULT 0,
    "RequiredConfirmations" INT NOT NULL DEFAULT 12,
    "Created" TIMESTAMP NOT NULL DEFAULT NOW(),
    "Changed" TIMESTAMP NULL,

    CONSTRAINT "CK_BlockchainSyncState_Blocks"
        CHECK ("LastConfirmedBlock" <= "LastProcessedBlock"),
    CONSTRAINT "CK_BlockchainSyncState_Confirmations"
        CHECK ("RequiredConfirmations" >= 0)
);

-- Create index on ContractType for fast lookups
CREATE INDEX IF NOT EXISTS "IX_BlockchainSyncState_ContractType"
    ON "BlockchainSyncState" ("ContractType");

-- Insert default sync state records for each contract type
-- Note: data_transactions covers both DataTransactionRecorded and RedatiumStored events
--       from the same contract address (ContractAddress in config)
INSERT INTO "BlockchainSyncState"
    ("ContractType", "LastProcessedBlock", "LastConfirmedBlock", "RequiredConfirmations", "Created")
VALUES
    ('data_transactions', 0, 0, 12, NOW()),
    ('registrations', 0, 0, 12, NOW()),
    ('transactions_started', 0, 0, 12, NOW())
ON CONFLICT ("ContractType") DO NOTHING;

\echo 'BlockchainSyncState table created successfully';
