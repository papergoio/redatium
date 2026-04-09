-- Add BuyerConfirmedAt field to DataSharingRequests for escrow receipt confirmation
ALTER TABLE "DataSharingRequests" ADD COLUMN IF NOT EXISTS "BuyerConfirmedAt" TIMESTAMP;
