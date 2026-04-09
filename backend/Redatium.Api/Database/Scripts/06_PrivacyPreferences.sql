-- Create PrivacyPreferences table
CREATE TABLE IF NOT EXISTS "PrivacyPreferences" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "Preferences" VARCHAR(1000) NOT NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_privacypreferences_userid ON "PrivacyPreferences"("UserId");
