-- Seed data for Profiles table
-- Creates profiles for all users

INSERT INTO "Profiles" ("Id", "UserId", "DisplayName", "Bio", "Created", "Changed")
VALUES
    -- EndUser profiles
    ('aaaaaaaa-aaaa-aaaa-aaaa-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'John Doe', 'Data privacy enthusiast and early adopter of decentralized data platforms.', CURRENT_TIMESTAMP, NULL),
    ('bbbbbbbb-bbbb-bbbb-bbbb-cccccccccccc', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Jane Smith', 'Tech professional interested in controlling my personal data.', CURRENT_TIMESTAMP, NULL),
    ('cccccccc-cccc-cccc-cccc-dddddddddddd', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Bob Wilson', 'Regular user exploring data monetization opportunities.', CURRENT_TIMESTAMP, NULL),

    -- Consumer profiles
    ('dddddddd-dddd-dddd-dddd-eeeeeeeeeeee', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'DataCorp Analytics', 'Enterprise data analytics company seeking quality consumer insights.', CURRENT_TIMESTAMP, NULL),
    ('eeeeeeee-eeee-eeee-eeee-ffffffffffff', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'Analytics Pro', 'Professional data analyst and researcher.', CURRENT_TIMESTAMP, NULL),

    -- Operator profiles
    ('ffffffff-ffff-ffff-ffff-111111111111', 'ffffffff-ffff-ffff-ffff-ffffffffffff', 'Platform Administrator', 'Managing the Redatium platform operations and user support.', CURRENT_TIMESTAMP, NULL),
    ('11111111-2222-3333-4444-666666666666', '11111111-2222-3333-4444-555555555555', 'Support Team', 'Helping users get the most out of their data marketplace experience.', CURRENT_TIMESTAMP, NULL),

    -- Regulator profile
    ('22222222-3333-4444-5555-777777777777', '22222222-3333-4444-5555-666666666666', 'Compliance Officer', 'Ensuring regulatory compliance and data protection standards.', CURRENT_TIMESTAMP, NULL),

    -- Inactive user profile
    ('33333333-4444-5555-6666-888888888888', '33333333-4444-5555-6666-777777777777', 'Inactive User', NULL, CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("Id") DO NOTHING;
