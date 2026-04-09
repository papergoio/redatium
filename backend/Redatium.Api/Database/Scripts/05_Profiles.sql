-- Create Profiles table
CREATE TABLE IF NOT EXISTS "Profiles" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "DisplayName" VARCHAR(200) NULL,
    "Bio" VARCHAR(500) NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_profiles_userid ON "Profiles"("UserId");
