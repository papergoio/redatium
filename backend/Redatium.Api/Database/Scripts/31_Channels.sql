CREATE TABLE IF NOT EXISTS channels (
    channel_id         CHAR(66) PRIMARY KEY,    -- bytes32 hex with 0x prefix
    seller_address     CHAR(42) NOT NULL,
    buyer_address      CHAR(42) NOT NULL,
    dataset_id         CHAR(66) NOT NULL,
    total_chunks       INT NOT NULL,
    price_per_chunk    NUMERIC(78, 0) NOT NULL,  -- wei
    challenge_duration INT NOT NULL,             -- seconds
    status             VARCHAR(20) NOT NULL DEFAULT 'open',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
