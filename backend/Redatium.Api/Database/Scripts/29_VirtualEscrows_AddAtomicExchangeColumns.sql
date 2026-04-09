-- 29_VirtualEscrows_AddAtomicExchangeColumns.sql
-- Add MagnetUri and TimeoutAt columns for atomic data-for-payment exchange

ALTER TABLE "VirtualEscrows" ADD COLUMN IF NOT EXISTS "MagnetUri" TEXT NULL;
ALTER TABLE "VirtualEscrows" ADD COLUMN IF NOT EXISTS "TimeoutAt" TIMESTAMP NULL;
