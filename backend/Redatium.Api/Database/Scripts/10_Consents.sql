-- Consents Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "Consents";

-- Create Consents table
CREATE TABLE "Consents" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "DatasetId" UUID NOT NULL,
    "Action" VARCHAR(50) NOT NULL,
    "TransactionId" UUID NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_Consents_UserId" ON "Consents"("UserId");
CREATE INDEX "IX_Consents_DatasetId" ON "Consents"("DatasetId");
CREATE INDEX "IX_Consents_TransactionId" ON "Consents"("TransactionId");
CREATE INDEX "IX_Consents_Action" ON "Consents"("Action");
