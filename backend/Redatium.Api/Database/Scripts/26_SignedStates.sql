-- 26_SignedStates.sql
-- Create SignedStates table for off-chain state persistence

CREATE TABLE IF NOT EXISTS "SignedStates" (
    "Id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "ChannelId" VARCHAR(66) NOT NULL,
    "TurnNum" BIGINT NOT NULL,
    "Allocation0" NUMERIC(38, 0) NOT NULL,
    "Allocation1" NUMERIC(38, 0) NOT NULL,
    "IsFinal" BOOLEAN NOT NULL DEFAULT FALSE,
    "AppDataJson" TEXT NULL,
    "Signature0" TEXT NULL,
    "Signature1" TEXT NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT "UQ_SignedStates_ChannelId_TurnNum" UNIQUE ("ChannelId", "TurnNum")
);

CREATE INDEX IF NOT EXISTS "IX_SignedStates_ChannelId"
    ON "SignedStates" ("ChannelId");
