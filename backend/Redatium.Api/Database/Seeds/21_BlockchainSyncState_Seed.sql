-- ============================================================================
-- SEED: BlockchainSyncState
-- ============================================================================
-- Description: Initialize blockchain sync state for all contract types
-- ============================================================================

-- Insert default sync state records for each contract type
-- Uses ON CONFLICT DO NOTHING to prevent duplicate entries on re-run
-- Note: data_transactions covers both DataTransactionRecorded and RedatiumStored events
--       from the same contract address (ContractAddress in config)

INSERT INTO "BlockchainSyncState"
    ("Id", "ContractType", "LastProcessedBlock", "LastConfirmedBlock", "RequiredConfirmations", "Created")
VALUES
    -- Data transactions/requests contract (same ContractAddress)
    -- Handles both DataTransactionRecorded and RedatiumStored (data-request-ask) events
    (gen_random_uuid(), 'data_transactions', 0, 0, 12, NOW()),

    -- User registration contract (RegistryContractAddress)
    (gen_random_uuid(), 'registrations', 0, 0, 12, NOW()),

    -- Transaction-started events contract (TransactionContractAddress)
    (gen_random_uuid(), 'transactions_started', 0, 0, 12, NOW())

ON CONFLICT ("ContractType") DO NOTHING;
