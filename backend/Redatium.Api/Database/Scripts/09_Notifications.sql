-- Notifications Table Creation Script
-- Database: SOLIDUS
-- Environment: Development

-- Drop table if it exists
DROP TABLE IF EXISTS "Notifications";

-- Create Notifications table
CREATE TABLE "Notifications" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "Type" VARCHAR(50) NOT NULL,
    "Message" VARCHAR(500) NOT NULL,
    "Status" VARCHAR(20) NOT NULL,
    "Created" TIMESTAMP NOT NULL,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX "IX_Notifications_UserId" ON "Notifications"("UserId");
CREATE INDEX "IX_Notifications_Type" ON "Notifications"("Type");
CREATE INDEX "IX_Notifications_Status" ON "Notifications"("Status");
CREATE INDEX "IX_Notifications_Created" ON "Notifications"("Created" DESC);
