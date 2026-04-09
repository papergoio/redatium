-- DatasetFeedbacks Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "DatasetFeedbacks";

-- Create DatasetFeedbacks table
CREATE TABLE "DatasetFeedbacks" (
    "Id" UUID PRIMARY KEY,
    "DatasetId" UUID NOT NULL,
    "UserId" UUID NOT NULL,
    "Rating" INTEGER NOT NULL CHECK ("Rating" >= 1 AND "Rating" <= 5),
    "Feedback" VARCHAR(1000) NOT NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_DatasetFeedbacks_DatasetId" ON "DatasetFeedbacks"("DatasetId");
CREATE INDEX "IX_DatasetFeedbacks_UserId" ON "DatasetFeedbacks"("UserId");
