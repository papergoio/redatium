-- Create InterfacePreferences table
CREATE TABLE IF NOT EXISTS "InterfacePreferences" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "Preferences" VARCHAR(1000) NOT NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_interfacepreferences_userid ON "InterfacePreferences"("UserId");
