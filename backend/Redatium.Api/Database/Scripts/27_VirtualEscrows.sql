-- 27_VirtualEscrows.sql
-- Create VirtualEscrows table for off-chain purchase tracking

CREATE TABLE IF NOT EXISTS "VirtualEscrows" (
    "Id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "PurchaseId" VARCHAR(66) NOT NULL UNIQUE,
    "BuyerChannelId" VARCHAR(66) NOT NULL,
    "SellerChannelId" VARCHAR(66) NOT NULL DEFAULT '',
    "DatasetId" UUID NULL,
    "BuyerAddress" VARCHAR(42) NOT NULL,
    "SellerAddress" VARCHAR(42) NOT NULL,
    "Price" NUMERIC(38, 0) NOT NULL,
    "HashLock" VARCHAR(66) NOT NULL,
    "SecretPreimage" VARCHAR(66) NULL,
    "Status" VARCHAR(20) NOT NULL DEFAULT 'Proposed',
    "TurnNumProposed" BIGINT NULL,
    "TurnNumClaimed" BIGINT NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT NOW(),
    "Changed" TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS "IX_VirtualEscrows_BuyerChannelId"
    ON "VirtualEscrows" ("BuyerChannelId");

CREATE INDEX IF NOT EXISTS "IX_VirtualEscrows_SellerChannelId"
    ON "VirtualEscrows" ("SellerChannelId");

CREATE INDEX IF NOT EXISTS "IX_VirtualEscrows_Status"
    ON "VirtualEscrows" ("Status");
