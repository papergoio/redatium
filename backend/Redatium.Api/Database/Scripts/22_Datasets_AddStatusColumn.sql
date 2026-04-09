-- Migration: Add Status column and soft delete functionality to Datasets table
-- Date: 2025-11-02
-- Purpose: Support blockchain data-sharing-delete events with soft delete pattern

-- Add Status column with default value 'active'
ALTER TABLE "Datasets"
ADD COLUMN "Status" VARCHAR(20) NOT NULL DEFAULT 'active';

-- Add deletion metadata columns
ALTER TABLE "Datasets"
ADD COLUMN "DeletedAt" TIMESTAMP NULL;

ALTER TABLE "Datasets"
ADD COLUMN "BlockchainDeletionTx" VARCHAR(66) NULL;

-- Create index on Status column for query performance
CREATE INDEX "IX_Datasets_Status" ON "Datasets"("Status");

-- Set all existing datasets to 'active' status (for safety, though DEFAULT handles new rows)
UPDATE "Datasets"
SET "Status" = 'active'
WHERE "Status" IS NULL OR "Status" = '';

-- Add comment to table
COMMENT ON COLUMN "Datasets"."Status" IS 'Dataset status: active, deleted';
COMMENT ON COLUMN "Datasets"."DeletedAt" IS 'Timestamp when dataset was soft-deleted (from blockchain event)';
COMMENT ON COLUMN "Datasets"."BlockchainDeletionTx" IS 'Blockchain transaction hash that triggered the deletion';