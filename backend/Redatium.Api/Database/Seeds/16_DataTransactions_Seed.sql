-- DataTransactions Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Buyer (Data Consumer - webapp user):
--   11111111-1111-1111-1111-111111111111 (webapp_consumer) - this is YOU
--
-- Sellers (Data Owners - mobile users):
--   aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa (alice_data)
--   bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb (bob_provider)
--   cccccccc-cccc-cccc-cccc-cccccccccccc (carol_owner)
--   dddddddd-dddd-dddd-dddd-dddddddddddd (david_seller)
--   eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee (emma_provider)

-- Insert Sample DataTransactions
-- YOU (webapp_consumer) buy data from various sellers
INSERT INTO "DataTransactions" ("Id", "BuyerId", "SellerId", "DatasetId", "Amount", "Status", "BlockchainTx", "Created", "Changed")
VALUES
    -- Completed transactions with blockchain hash
    ('c1111111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 100.50000000, 'completed', '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', '2024-01-16 10:00:00', '2024-01-16 10:05:00'),
    ('c2222222-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 75.25000000, 'completed', '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', '2024-02-05 14:30:00', '2024-02-05 14:35:00'),
    ('c3333333-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 150.00000000, 'completed', '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321', '2024-03-11 09:15:00', '2024-03-11 09:20:00'),
    ('c4444444-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 120.00000000, 'completed', '0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba', '2024-03-20 11:00:00', '2024-03-20 11:05:00'),
    ('c5555555-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 80.75000000, 'completed', '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', '2024-04-10 16:45:00', '2024-04-10 16:50:00'),
    ('c6666666-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd6666666-0000-0000-0000-000000000006', 95.00000000, 'completed', '0xabcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234abcd1234', '2024-04-25 10:30:00', '2024-04-25 10:35:00'),
    ('c7777777-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 65.50000000, 'completed', '0x4321dcba4321dcba4321dcba4321dcba4321dcba4321dcba4321dcba4321dcba', '2024-05-15 11:20:00', '2024-05-15 11:25:00'),
    ('c8888888-0000-0000-0000-000000000008', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd8888888-0000-0000-0000-000000000008', 200.00000000, 'completed', '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef', '2024-05-25 15:00:00', '2024-05-25 15:05:00'),
    ('c9999999-0000-0000-0000-000000000009', '11111111-1111-1111-1111-111111111111', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'd9999999-0000-0000-0000-000000000009', 70.25000000, 'completed', '0xcafebabecafebabecafebabecafebabecafebabecafebabecafebabecafebabe', '2024-06-05 08:00:00', '2024-06-05 08:05:00'),
    ('caaaaaaa-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'daaaaaaa-0000-0000-0000-00000000000a', 180.00000000, 'completed', '0x1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff', '2024-06-20 13:45:00', '2024-06-20 13:50:00'),

    -- Pending transactions
    ('cbbbbbbb-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 105.00000000, 'pending', NULL, '2024-10-20 10:00:00', NULL),
    ('cccccccc-0000-0000-0000-00000000000c', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 125.00000000, 'pending', NULL, '2024-10-21 14:00:00', NULL),

    -- Processing transaction
    ('cddddddd-0000-0000-0000-00000000000d', '11111111-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 85.00000000, 'processing', NULL, '2024-10-22 16:00:00', '2024-10-22 16:01:00'),

    -- Failed transaction
    ('ceeeeeee-0000-0000-0000-00000000000e', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 72.00000000, 'failed', NULL, '2024-10-23 12:00:00', '2024-10-23 12:05:00'),

    -- Transactions from other buyers (for marketplace diversity)
    ('cfffffff-0000-0000-0000-00000000000f', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 80.00000000, 'completed', '0xaaa111bbb222ccc333ddd444eee555fff666000111222333444555666777888', '2024-09-01 10:00:00', '2024-09-01 10:05:00'),
    ('c0000000-0000-0000-0000-000000000010', '33333333-3333-3333-3333-333333333333', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 115.00000000, 'completed', '0xbbb222ccc333ddd444eee555fff666000111222333444555666777888999aaa', '2024-09-10 14:00:00', '2024-09-10 14:05:00')
ON CONFLICT ("Id") DO NOTHING;
