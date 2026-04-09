-- AuditLogs Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "AuditLogs";

-- Create AuditLogs table
CREATE TABLE "AuditLogs" (
    "Id" UUID PRIMARY KEY,
    "ActionType" VARCHAR(50) NOT NULL,
    "UserId" UUID NOT NULL,
    "DatasetId" UUID NULL,
    "TransactionId" UUID NULL,
    "Details" VARCHAR(1000) NULL,
    "BlockchainTx" VARCHAR(200) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_AuditLogs_ActionType" ON "AuditLogs"("ActionType");
CREATE INDEX "IX_AuditLogs_UserId" ON "AuditLogs"("UserId");
CREATE INDEX "IX_AuditLogs_DatasetId" ON "AuditLogs"("DatasetId");
CREATE INDEX "IX_AuditLogs_TransactionId" ON "AuditLogs"("TransactionId");
CREATE INDEX "IX_AuditLogs_Created" ON "AuditLogs"("Created" DESC);
