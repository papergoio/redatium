-- Create UserWallets table
CREATE TABLE IF NOT EXISTS "UserWallets" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "WalletAddress" VARCHAR(200) NOT NULL UNIQUE,
    "Balance" DECIMAL(38, 8) NOT NULL DEFAULT 0,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_userwallets_userid ON "UserWallets"("UserId");
CREATE INDEX IF NOT EXISTS idx_userwallets_walletaddress ON "UserWallets"("WalletAddress");
