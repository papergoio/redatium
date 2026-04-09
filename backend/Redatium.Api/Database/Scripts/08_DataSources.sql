-- DataSources Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "DataSources";

-- Create DataSources table
CREATE TABLE "DataSources" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "Name" VARCHAR(100) NOT NULL,
    "Type" VARCHAR(50) NOT NULL,
    "Status" VARCHAR(20) NOT NULL,
    "LastSync" TIMESTAMP NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_DataSources_UserId" ON "DataSources"("UserId");
CREATE INDEX "IX_DataSources_Type" ON "DataSources"("Type");
CREATE INDEX "IX_DataSources_Status" ON "DataSources"("Status");
