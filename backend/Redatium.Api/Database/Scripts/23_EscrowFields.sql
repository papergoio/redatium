-- 23_EscrowFields.sql
-- Add escrow-related columns to DataSharingRequests

ALTER TABLE "DataSharingRequests"
    ADD COLUMN IF NOT EXISTS "HashLock" VARCHAR(66) NULL,
    ADD COLUMN IF NOT EXISTS "EscrowTxHash" VARCHAR(66) NULL,
    ADD COLUMN IF NOT EXISTS "Price" DECIMAL(38, 18) NULL,
    ADD COLUMN IF NOT EXISTS "SecretHash" VARCHAR(66) NULL,
    ADD COLUMN IF NOT EXISTS "EscrowSecret" VARCHAR(66) NULL,
    ADD COLUMN IF NOT EXISTS "EscrowState" VARCHAR(20) NULL,
    ADD COLUMN IF NOT EXISTS "ClaimTxHash" VARCHAR(66) NULL,
    ADD COLUMN IF NOT EXISTS "RefundTxHash" VARCHAR(66) NULL,
    ADD COLUMN IF NOT EXISTS "EscrowExpiry" TIMESTAMP NULL;

CREATE INDEX IF NOT EXISTS "IX_DataSharingRequests_EscrowState"
    ON "DataSharingRequests" ("EscrowState");
