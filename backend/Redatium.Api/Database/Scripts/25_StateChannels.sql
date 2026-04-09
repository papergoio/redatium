-- 25_StateChannels.sql
-- Create StateChannels table for ForceMove-style payment channels

CREATE TABLE IF NOT EXISTS "StateChannels" (
    "Id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "ChannelId" VARCHAR(66) NOT NULL UNIQUE,
    "Participant0" VARCHAR(42) NOT NULL,
    "Participant1" VARCHAR(42) NOT NULL,
    "ChannelNonce" BIGINT NOT NULL,
    "Allocation0" NUMERIC(38, 0) NOT NULL DEFAULT 0,
    "Allocation1" NUMERIC(38, 0) NOT NULL DEFAULT 0,
    "LatestTurnNum" BIGINT NOT NULL DEFAULT 0,
    "Status" VARCHAR(20) NOT NULL DEFAULT 'Open',
    "ChannelType" VARCHAR(20) NOT NULL,
    "UserId" UUID NULL,
    "OpenTxHash" VARCHAR(66) NULL,
    "CloseTxHash" VARCHAR(66) NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT NOW(),
    "Changed" TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS "IX_StateChannels_Participant0"
    ON "StateChannels" ("Participant0");

CREATE INDEX IF NOT EXISTS "IX_StateChannels_Participant1"
    ON "StateChannels" ("Participant1");

CREATE INDEX IF NOT EXISTS "IX_StateChannels_Status"
    ON "StateChannels" ("Status");

CREATE INDEX IF NOT EXISTS "IX_StateChannels_UserId"
    ON "StateChannels" ("UserId");
