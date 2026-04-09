-- Create Roles table
CREATE TABLE IF NOT EXISTS "Roles" (
    "Id" UUID PRIMARY KEY,
    "Name" VARCHAR(50) NOT NULL UNIQUE,
    "Description" VARCHAR(200) NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_roles_name ON "Roles"("Name");
