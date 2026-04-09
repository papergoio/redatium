-- DataSharingRequests Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "DataSharingRequests";

-- Create DataSharingRequests table
CREATE TABLE "DataSharingRequests" (
    "Id" UUID PRIMARY KEY,
    "RequestorId" UUID NOT NULL,
    "OwnerId" UUID NOT NULL,
    "DatasetId" UUID NOT NULL,
    "Status" VARCHAR(20) NOT NULL,
    "Purpose" VARCHAR(200) NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_DataSharingRequests_RequestorId" ON "DataSharingRequests"("RequestorId");
CREATE INDEX "IX_DataSharingRequests_OwnerId" ON "DataSharingRequests"("OwnerId");
CREATE INDEX "IX_DataSharingRequests_DatasetId" ON "DataSharingRequests"("DatasetId");
CREATE INDEX "IX_DataSharingRequests_Status" ON "DataSharingRequests"("Status");
CREATE INDEX "IX_DataSharingRequests_Created" ON "DataSharingRequests"("Created" DESC);
