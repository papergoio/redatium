-- Migration: Add Type column to Datasets table
-- Date: 2025-10-25
-- Description: Adds a Type field to categorize datasets (e.g., Health Data, Financial Data)

-- Add Type column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'Datasets'
        AND column_name = 'Type'
    ) THEN
        ALTER TABLE "Datasets" ADD COLUMN "Type" VARCHAR(50) NULL;
        RAISE NOTICE 'Column Type added to Datasets table';
    ELSE
        RAISE NOTICE 'Column Type already exists in Datasets table';
    END IF;
END $$;
