-- Seed data for UserWallets table
-- Creates wallets for all users - wallet addresses MUST match the Username field in Users table
-- This is critical for the API's CurrentUserService which looks up users by wallet address

INSERT INTO "UserWallets" ("Id", "UserId", "WalletAddress", "Balance", "Created", "Changed")
VALUES
    -- Data Sellers (wallet addresses match their usernames)
    ('aaaaaaaa-aaaa-aaaa-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '0x5A0b54D5dc17e0AadC383d2db43B0a0D3E029c4c', 125.50000000, CURRENT_TIMESTAMP, NULL),
    ('bbbbbbbb-bbbb-bbbb-cccc-cccccccccccc', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '0x9876543210fedcba9876543210fedcba98765432', 89.25000000, CURRENT_TIMESTAMP, NULL),
    ('cccccccc-cccc-cccc-dddd-dddddddddddd', 'cccccccc-cccc-cccc-cccc-cccccccccccc', '0x1234567890abcdef1234567890abcdef12345678', 42.75000000, CURRENT_TIMESTAMP, NULL),
    ('dddddddd-dddd-dddd-eeee-eeeeeeeeeeee', 'dddddddd-dddd-dddd-dddd-dddddddddddd', '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', 200.00000000, CURRENT_TIMESTAMP, NULL),
    ('eeeeeeee-eeee-eeee-ffff-ffffffffffff', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '0xfedcba9876543210fedcba9876543210fedcba98', 350.50000000, CURRENT_TIMESTAMP, NULL),

    -- Data Buyers (wallet addresses match their usernames)
    ('22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef', 5000.00000000, CURRENT_TIMESTAMP, NULL),
    ('33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '0xcafebabecafebabecafebabecafebabecafebabe', 3750.50000000, CURRENT_TIMESTAMP, NULL),

    -- Consumer (webapp user - wallet address matches username)
    ('11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '0x1eae3f1f630b27d2f7ef0ceeadabea41338b7fd3', 10000.00000000, CURRENT_TIMESTAMP, NULL),

    -- Platform Admin (no wallet address, uses username authentication)
    -- Support Operator (no wallet address, uses username authentication)
    -- Note: Admin and support users don't have wallet addresses as they don't participate in transactions

ON CONFLICT ("WalletAddress") DO NOTHING;
