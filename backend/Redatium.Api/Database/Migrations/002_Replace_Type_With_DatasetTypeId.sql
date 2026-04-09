-- Migration: Replace Type column with DatasetTypeId foreign key
-- Date: 2025-10-25
-- Description: Replaces the Type VARCHAR column with DatasetTypeId UUID FK to DatasetTypes table

-- Step 1: Add DatasetTypeId column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'Datasets'
        AND column_name = 'DatasetTypeId'
    ) THEN
        ALTER TABLE "Datasets" ADD COLUMN "DatasetTypeId" UUID NULL;
        RAISE NOTICE 'Column DatasetTypeId added to Datasets table';
    END IF;
END $$;

-- Step 2: Migrate data from Type to DatasetTypeId
UPDATE "Datasets" d
SET "DatasetTypeId" = dt."Id"
FROM "DatasetTypes" dt
WHERE d."Type" = dt."Name";

-- Step 3: Drop the old Type column
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'Datasets'
        AND column_name = 'Type'
    ) THEN
        ALTER TABLE "Datasets" DROP COLUMN "Type";
        RAISE NOTICE 'Column Type dropped from Datasets table';
    END IF;
END $$;

-- Step 4: Add foreign key constraint
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE constraint_name = 'FK_Datasets_DatasetTypes'
    ) THEN
        ALTER TABLE "Datasets"
        ADD CONSTRAINT "FK_Datasets_DatasetTypes"
        FOREIGN KEY ("DatasetTypeId") REFERENCES "DatasetTypes"("Id");
        RAISE NOTICE 'Foreign key constraint added';
    END IF;
END $$;

-- Step 5: Create index
CREATE INDEX IF NOT EXISTS "IX_Datasets_DatasetTypeId" ON "Datasets"("DatasetTypeId");
