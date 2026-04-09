-- DatasetQualityScores Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "DatasetQualityScores";

-- Create DatasetQualityScores table
CREATE TABLE "DatasetQualityScores" (
    "Id" UUID PRIMARY KEY,
    "DatasetId" UUID NOT NULL,
    "Score" DECIMAL(5,2) NOT NULL,
    "Details" VARCHAR(500) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_DatasetQualityScores_DatasetId" ON "DatasetQualityScores"("DatasetId");
