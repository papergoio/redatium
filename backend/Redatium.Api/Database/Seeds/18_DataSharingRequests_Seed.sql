-- DataSharingRequests Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Data Consumer (Webapp user - YOU making requests):
--   11111111-1111-1111-1111-111111111111 (0x742d35Cc...)
--
-- Data Owners (Mobile users - they receive YOUR requests):
--   aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa (0x5A0b54D...)
--   bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb (0x9876543...)
--   cccccccc-cccc-cccc-cccc-cccccccccccc (0x1234567...)
--   dddddddd-dddd-dddd-dddd-dddddddddddd (0xabcdef...)
--   eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee (0xfedcba...)

-- Insert Sample DataSharingRequests
-- YOU (webapp_consumer) request data from various owners
INSERT INTO "DataSharingRequests" ("Id", "RequestorId", "OwnerId", "DatasetId", "Status", "Purpose", "Created", "Changed")
VALUES
    -- YOUR pending requests (awaiting owner response)
    ('1a111111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 'pending', 'Market research analysis for financial product development', '2024-10-15 09:30:00', NULL),
    ('1a222222-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 'pending', 'Credit card spending pattern analysis', '2024-10-16 14:20:00', NULL),
    ('1a333333-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 'pending', 'Health insurance risk assessment study', '2024-10-17 11:45:00', NULL),
    ('1a444444-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 'pending', 'Fitness tracker data analysis', '2024-10-18 10:00:00', NULL),
    ('1a555555-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 'pending', 'E-commerce recommendation system training', '2024-10-19 08:15:00', NULL),
    ('1a666666-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd6666666-0000-0000-0000-000000000006', 'pending', 'Mobile app behavioral pattern analysis', '2024-10-19 09:30:00', NULL),
    ('1a777777-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 'pending', 'Social media sentiment analysis', '2024-10-20 10:00:00', NULL),
    ('1a888888-0000-0000-0000-000000000008', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd8888888-0000-0000-0000-000000000008', 'pending', 'Investment portfolio optimization', '2024-10-20 11:15:00', NULL),
    ('1a999999-0000-0000-0000-000000000009', '11111111-1111-1111-1111-111111111111', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'd9999999-0000-0000-0000-000000000009', 'pending', 'Travel pattern analysis for location services', '2024-10-21 12:30:00', NULL),
    ('1aaaaaaa-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'daaaaaaa-0000-0000-0000-00000000000a', 'pending', 'Personal loan risk scoring model', '2024-10-21 14:45:00', NULL),

    -- YOUR approved requests (owner accepted)
    ('1abbbbbb-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 'approved', 'Banking app feature development', '2024-10-10 08:00:00', '2024-10-11 09:00:00'),
    ('1acccccc-0000-0000-0000-00000000000c', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 'approved', 'Healthcare analytics research', '2024-10-12 10:00:00', '2024-10-13 11:30:00'),
    ('1adddddd-0000-0000-0000-00000000000d', '11111111-1111-1111-1111-111111111111', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 'approved', 'Shopping behavior insights', '2024-10-14 12:00:00', '2024-10-15 10:00:00'),

    -- YOUR denied requests (owner rejected)
    ('1aeeeeee-0000-0000-0000-00000000000e', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 'denied', 'Third-party advertising targeting', '2024-10-08 14:00:00', '2024-10-09 09:00:00'),
    ('1affffff-0000-0000-0000-00000000000f', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd8888888-0000-0000-0000-000000000008', 'denied', 'Unspecified commercial use', '2024-10-06 11:00:00', '2024-10-07 10:00:00'),

    -- YOUR cancelled requests (you cancelled before owner responded)
    ('1a000010-0000-0000-0000-000000000010', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 'cancelled', 'Project requirements changed', '2024-10-05 09:00:00', '2024-10-06 08:00:00'),

    -- Requests from other consumers (for marketplace diversity - YOU won't see these)
    ('1a000011-0000-0000-0000-000000000011', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 'pending', 'Research study on consumer behavior', '2024-10-22 10:00:00', NULL),
    ('1a000012-0000-0000-0000-000000000012', '33333333-3333-3333-3333-333333333333', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd6666666-0000-0000-0000-000000000006', 'pending', 'Mobile usage pattern analysis', '2024-10-22 11:00:00', NULL),
    ('1a000013-0000-0000-0000-000000000013', '22222222-2222-2222-2222-222222222222', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 'approved', 'Social network analysis project', '2024-10-18 09:00:00', '2024-10-19 10:00:00')
ON CONFLICT ("Id") DO NOTHING;
