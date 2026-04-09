-- Seed data for UserRoles table
-- Assigns roles to users

INSERT INTO "UserRoles" ("Id", "UserId", "RoleId", "Created", "Changed")
VALUES
    -- EndUser role assignments
    ('aaaaaaaa-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', CURRENT_TIMESTAMP, NULL),
    ('bbbbbbbb-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', CURRENT_TIMESTAMP, NULL),
    ('cccccccc-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', '11111111-1111-1111-1111-111111111111', CURRENT_TIMESTAMP, NULL),

    -- Consumer role assignments
    ('dddddddd-2222-2222-2222-222222222222', 'dddddddd-dddd-dddd-dddd-dddddddddddd', '22222222-2222-2222-2222-222222222222', CURRENT_TIMESTAMP, NULL),
    ('eeeeeeee-2222-2222-2222-222222222222', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '22222222-2222-2222-2222-222222222222', CURRENT_TIMESTAMP, NULL),

    -- Operator role assignments
    ('ffffffff-3333-3333-3333-333333333333', 'ffffffff-ffff-ffff-ffff-ffffffffffff', '33333333-3333-3333-3333-333333333333', CURRENT_TIMESTAMP, NULL),
    ('11111111-3333-3333-3333-333333333333', '11111111-2222-3333-4444-555555555555', '33333333-3333-3333-3333-333333333333', CURRENT_TIMESTAMP, NULL),

    -- Regulator role assignment
    ('22222222-4444-4444-4444-444444444444', '22222222-3333-4444-5555-666666666666', '44444444-4444-4444-4444-444444444444', CURRENT_TIMESTAMP, NULL),

    -- Inactive user with EndUser role
    ('33333333-1111-1111-1111-111111111111', '33333333-4444-5555-6666-777777777777', '11111111-1111-1111-1111-111111111111', CURRENT_TIMESTAMP, NULL),

    -- Multi-role assignment: Consumer who is also an EndUser
    ('dddddddd-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', '11111111-1111-1111-1111-111111111111', CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("Id") DO NOTHING;
