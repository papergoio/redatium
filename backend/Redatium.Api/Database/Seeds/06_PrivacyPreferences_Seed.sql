-- Seed data for PrivacyPreferences table
-- Creates privacy preferences for all users (stored as JSON)

INSERT INTO "PrivacyPreferences" ("Id", "UserId", "Preferences", "Created", "Changed")
VALUES
    -- EndUser privacy preferences (varying levels of privacy)
    ('aaaaaaaa-aaaa-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
     '{"dataSharing": true, "anonymizeData": true, "allowThirdParty": false, "marketingConsent": false, "analyticsConsent": true}',
     CURRENT_TIMESTAMP, NULL),

    ('bbbbbbbb-bbbb-cccc-cccc-cccccccccccc', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     '{"dataSharing": true, "anonymizeData": false, "allowThirdParty": true, "marketingConsent": true, "analyticsConsent": true}',
     CURRENT_TIMESTAMP, NULL),

    ('cccccccc-cccc-dddd-dddd-dddddddddddd', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
     '{"dataSharing": false, "anonymizeData": true, "allowThirdParty": false, "marketingConsent": false, "analyticsConsent": false}',
     CURRENT_TIMESTAMP, NULL),

    -- Consumer privacy preferences
    ('dddddddd-dddd-eeee-eeee-eeeeeeeeeeee', 'dddddddd-dddd-dddd-dddd-dddddddddddd',
     '{"dataSharing": true, "anonymizeData": false, "allowThirdParty": true, "marketingConsent": true, "analyticsConsent": true, "dataRetention": "unlimited"}',
     CURRENT_TIMESTAMP, NULL),

    ('eeeeeeee-eeee-ffff-ffff-ffffffffffff', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
     '{"dataSharing": true, "anonymizeData": false, "allowThirdParty": true, "marketingConsent": false, "analyticsConsent": true, "dataRetention": "5years"}',
     CURRENT_TIMESTAMP, NULL),

    -- Operator privacy preferences
    ('ffffffff-ffff-1111-1111-111111111111', 'ffffffff-ffff-ffff-ffff-ffffffffffff',
     '{"dataSharing": false, "anonymizeData": true, "allowThirdParty": false, "marketingConsent": false, "analyticsConsent": true, "adminAccess": true}',
     CURRENT_TIMESTAMP, NULL),

    ('11111111-2222-4444-4444-555555555555', '11111111-2222-3333-4444-555555555555',
     '{"dataSharing": false, "anonymizeData": true, "allowThirdParty": false, "marketingConsent": false, "analyticsConsent": true, "adminAccess": true}',
     CURRENT_TIMESTAMP, NULL),

    -- Regulator privacy preferences
    ('22222222-3333-5555-5555-666666666666', '22222222-3333-4444-5555-666666666666',
     '{"dataSharing": false, "anonymizeData": true, "allowThirdParty": false, "marketingConsent": false, "analyticsConsent": false, "regulatoryAccess": true}',
     CURRENT_TIMESTAMP, NULL),

    -- Inactive user privacy preferences
    ('33333333-4444-6666-6666-777777777777', '33333333-4444-5555-6666-777777777777',
     '{"dataSharing": false, "anonymizeData": true, "allowThirdParty": false, "marketingConsent": false, "analyticsConsent": false}',
     CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("Id") DO NOTHING;
