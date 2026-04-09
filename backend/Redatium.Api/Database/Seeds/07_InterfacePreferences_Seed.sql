-- Seed data for InterfacePreferences table
-- Creates interface preferences for all users (stored as JSON)

INSERT INTO "InterfacePreferences" ("Id", "UserId", "Preferences", "Created", "Changed")
VALUES
    -- EndUser interface preferences (different themes and settings)
    ('aaaaaaaa-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
     '{"theme": "dark", "language": "en", "notifications": true, "emailDigest": "daily", "compactView": false, "showBalance": true}',
     CURRENT_TIMESTAMP, NULL),

    ('bbbbbbbb-cccc-cccc-cccc-cccccccccccc', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     '{"theme": "light", "language": "en", "notifications": true, "emailDigest": "weekly", "compactView": true, "showBalance": true}',
     CURRENT_TIMESTAMP, NULL),

    ('cccccccc-dddd-dddd-dddd-dddddddddddd', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
     '{"theme": "auto", "language": "en", "notifications": false, "emailDigest": "never", "compactView": false, "showBalance": false}',
     CURRENT_TIMESTAMP, NULL),

    -- Consumer interface preferences (professional settings)
    ('dddddddd-eeee-eeee-eeee-eeeeeeeeeeee', 'dddddddd-dddd-dddd-dddd-dddddddddddd',
     '{"theme": "light", "language": "en", "notifications": true, "emailDigest": "daily", "compactView": false, "showBalance": true, "dashboardLayout": "analytics", "dataVisualization": "charts"}',
     CURRENT_TIMESTAMP, NULL),

    ('eeeeeeee-ffff-ffff-ffff-ffffffffffff', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
     '{"theme": "dark", "language": "en", "notifications": true, "emailDigest": "instant", "compactView": true, "showBalance": true, "dashboardLayout": "table", "dataVisualization": "graphs"}',
     CURRENT_TIMESTAMP, NULL),

    -- Operator interface preferences (admin-focused)
    ('ffffffff-1111-1111-1111-111111111111', 'ffffffff-ffff-ffff-ffff-ffffffffffff',
     '{"theme": "dark", "language": "en", "notifications": true, "emailDigest": "instant", "compactView": false, "showBalance": true, "adminPanel": true, "showMetrics": true, "advancedMode": true}',
     CURRENT_TIMESTAMP, NULL),

    ('11111111-3333-3333-4444-555555555555', '11111111-2222-3333-4444-555555555555',
     '{"theme": "light", "language": "en", "notifications": true, "emailDigest": "daily", "compactView": false, "showBalance": true, "adminPanel": true, "showMetrics": true, "advancedMode": false}',
     CURRENT_TIMESTAMP, NULL),

    -- Regulator interface preferences (compliance-focused)
    ('22222222-4444-4444-5555-666666666666', '22222222-3333-4444-5555-666666666666',
     '{"theme": "light", "language": "en", "notifications": true, "emailDigest": "weekly", "compactView": false, "showBalance": false, "auditMode": true, "complianceView": true, "reportGeneration": true}',
     CURRENT_TIMESTAMP, NULL),

    -- Inactive user interface preferences
    ('33333333-5555-5555-6666-777777777777', '33333333-4444-5555-6666-777777777777',
     '{"theme": "light", "language": "en", "notifications": false, "emailDigest": "never", "compactView": false, "showBalance": false}',
     CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("Id") DO NOTHING;
