CREATE TABLE IF NOT EXISTS chain_events (
    id              BIGSERIAL PRIMARY KEY,
    channel_id      CHAR(66) NOT NULL REFERENCES channels(channel_id),
    event_type      VARCHAR(30) NOT NULL,
    block_number    BIGINT NOT NULL,
    tx_hash         CHAR(66) NOT NULL,
    payload         JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chain_events_channel_block ON chain_events(channel_id, block_number);
