-- ============================================================================
-- Table: BlockchainSyncState
-- ============================================================================
-- Description: Stores persistent blockchain sync state to prevent missing
--              events during server downtime. Tracks the last processed block
--              for each contract type with confirmation depth.
-- ============================================================================

CREATE TABLE "BlockchainSyncState" (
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
CREATE INDEX "IX_BlockchainSyncState_ContractType"
    ON "BlockchainSyncState" ("ContractType");

-- Add comments for documentation
COMMENT ON TABLE "BlockchainSyncState" IS 'Tracks blockchain sync state for event listeners to prevent missing events during downtime';
COMMENT ON COLUMN "BlockchainSyncState"."ContractType" IS 'Type of contract: data_transactions, data_requests, registrations, transactions_started';
COMMENT ON COLUMN "BlockchainSyncState"."LastProcessedBlock" IS 'Latest block number that was fully processed and persisted';
COMMENT ON COLUMN "BlockchainSyncState"."LastConfirmedBlock" IS 'Latest block with required confirmations (N-12 for safety)';
COMMENT ON COLUMN "BlockchainSyncState"."RequiredConfirmations" IS 'Number of block confirmations required before processing (default: 12)';
