-- Datasets Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "Datasets";

-- Create Datasets table
CREATE TABLE "Datasets" (
    "Id" UUID PRIMARY KEY,
    "OwnerId" UUID NOT NULL,
    "Name" VARCHAR(100) NOT NULL,
    "Description" VARCHAR(500) NULL,
    "DatasetTypeId" UUID NULL,
    "SourceInfo" VARCHAR(500) NULL,
    "QualityScore" DECIMAL(5,2) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL,
    CONSTRAINT "FK_Datasets_DatasetTypes" FOREIGN KEY ("DatasetTypeId") REFERENCES "DatasetTypes"("Id")
);

-- Create indexes for better query performance
CREATE INDEX "IX_Datasets_OwnerId" ON "Datasets"("OwnerId");
CREATE INDEX "IX_Datasets_DatasetTypeId" ON "Datasets"("DatasetTypeId");
