-- Create DatasetTypes table
CREATE TABLE IF NOT EXISTS "DatasetTypes" (
    "Id" UUID PRIMARY KEY,
    "Name" VARCHAR(50) NOT NULL UNIQUE,
    "MachineName" VARCHAR(50) NOT NULL UNIQUE,
    "Description" VARCHAR(200) NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_datasettypes_name ON "DatasetTypes"("Name");
CREATE INDEX IF NOT EXISTS idx_datasettypes_machinename ON "DatasetTypes"("MachineName");
