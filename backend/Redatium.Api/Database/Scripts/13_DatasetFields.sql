-- DatasetFields Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "DatasetFields";

-- Create DatasetFields table
CREATE TABLE "DatasetFields" (
    "Id" UUID PRIMARY KEY,
    "DatasetId" UUID NOT NULL,
    "Name" VARCHAR(100) NOT NULL,
    "DataType" VARCHAR(50) NOT NULL,
    "Description" VARCHAR(200) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_DatasetFields_DatasetId" ON "DatasetFields"("DatasetId");
