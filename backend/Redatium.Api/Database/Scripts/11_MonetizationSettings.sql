-- MonetizationSettings Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "MonetizationSettings";

-- Create MonetizationSettings table
CREATE TABLE "MonetizationSettings" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "DatasetId" UUID NOT NULL,
    "Price" DECIMAL(38,8) NOT NULL,
    "Preferences" VARCHAR(500) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_MonetizationSettings_UserId" ON "MonetizationSettings"("UserId");
CREATE INDEX "IX_MonetizationSettings_DatasetId" ON "MonetizationSettings"("DatasetId");
