-- 28_Challenges.sql
-- Create Challenges table for on-chain dispute tracking

CREATE TABLE IF NOT EXISTS "Challenges" (
    "Id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "ChannelId" VARCHAR(66) NOT NULL,
    "ChallengerAddress" VARCHAR(42) NOT NULL,
    "TurnNum" BIGINT NOT NULL,
    "StateHash" VARCHAR(66) NOT NULL,
    "ChallengeExpiry" TIMESTAMP NOT NULL,
    "GriefingDeposit" DECIMAL(38, 18) NOT NULL DEFAULT 0,
    "Resolved" BOOLEAN NOT NULL DEFAULT FALSE,
    "ResolutionType" VARCHAR(20) NULL,
    "ResolutionTxHash" VARCHAR(66) NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT NOW(),
    "Changed" TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS "IX_Challenges_ChannelId"
    ON "Challenges" ("ChannelId");

CREATE INDEX IF NOT EXISTS "IX_Challenges_Resolved"
    ON "Challenges" ("Resolved");
