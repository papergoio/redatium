-- TokenTransactions Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "TokenTransactions";

-- Create TokenTransactions table
CREATE TABLE "TokenTransactions" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "Amount" DECIMAL(38,8) NOT NULL,
    "Type" VARCHAR(50) NOT NULL,
    "RelatedTxId" UUID NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_TokenTransactions_UserId" ON "TokenTransactions"("UserId");
CREATE INDEX "IX_TokenTransactions_Type" ON "TokenTransactions"("Type");
CREATE INDEX "IX_TokenTransactions_RelatedTxId" ON "TokenTransactions"("RelatedTxId");
