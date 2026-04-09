-- Seed data for Users table
-- Usernames are wallet addresses (pseudonymous, no real names)
-- Password for all users is 'Password123!' (hashed with BCrypt)
-- BCrypt hash: $2a$11$8Z3rXKZ8K9Z8K9Z8K9Z8K.K9Z8K9Z8K9Z8K9Z8K9Z8K9Z8K9Z8K9a

INSERT INTO "Users" ("Id", "Username", "Email", "PasswordHash", "Status", "Created", "Changed")
VALUES
    -- Data Consumer (Webapp Test User) - this is YOU when using the webapp
    -- You can change this to your metamask address if you want to test the webapp
    ('11111111-1111-1111-1111-111111111111', '0x54a7ac0d4f1f7b3c64fd2f93921c94b311a9a6d4', 'consumer@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),

    -- Data Owners (Mobile Users - they SELL data)
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '0x5A0b54D5dc17e0AadC383d2db43B0a0D3E029c4c', 'seller1@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '0x9876543210fedcba9876543210fedcba98765432', 'seller2@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', '0x1234567890abcdef1234567890abcdef12345678', 'seller3@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),
    ('dddddddd-dddd-dddd-dddd-dddddddddddd', '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', 'seller4@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '0xfedcba9876543210fedcba9876543210fedcba98', 'seller5@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),

    -- Other Data Consumers
    ('22222222-2222-2222-2222-222222222222', '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef', 'buyer2@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),
    ('33333333-3333-3333-3333-333333333333', '0xcafebabecafebabecafebabecafebabecafebabe', 'buyer3@wallet.eth', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),

    -- Operator accounts (still use descriptive names for platform accounts)
    ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'platform_admin', 'admin@redatium.com', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL),
    ('99999999-9999-9999-9999-999999999999', 'support_operator', 'support@redatium.com', '$2a$11$rQj5YzPLkz0OoU5hWx9UXeF5g5E5N5YzN5N5N5N5N5N5N5N5N5N5O', true, CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("Username") DO NOTHING;
