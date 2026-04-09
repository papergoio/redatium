-- DataTransactions Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "DataTransactions";

-- Create DataTransactions table
CREATE TABLE "DataTransactions" (
    "Id" UUID PRIMARY KEY,
    "BuyerId" UUID NOT NULL,
    "SellerId" UUID NOT NULL,
    "DatasetId" UUID NOT NULL,
    "Amount" DECIMAL(38,8) NOT NULL,
    "Status" VARCHAR(20) NOT NULL,
    "BlockchainTx" VARCHAR(200) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_DataTransactions_BuyerId" ON "DataTransactions"("BuyerId");
CREATE INDEX "IX_DataTransactions_SellerId" ON "DataTransactions"("SellerId");
CREATE INDEX "IX_DataTransactions_DatasetId" ON "DataTransactions"("DatasetId");
CREATE INDEX "IX_DataTransactions_Status" ON "DataTransactions"("Status");
