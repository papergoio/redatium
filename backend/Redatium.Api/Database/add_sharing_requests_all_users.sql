-- ============================================================================
-- ADD SHARING REQUESTS FOR ALL USERS
-- ============================================================================
-- This script creates data sharing requests between various users
-- Each user acts as both a requestor and data owner in different scenarios
-- ============================================================================

\echo '========================================';
\echo 'Adding sharing requests for all users...';
\echo '========================================';

-- Generate additional sharing requests to ensure all users have both incoming and outgoing requests
-- Pattern: Each user requests data from multiple other users, and receives requests from others

INSERT INTO "DataSharingRequests" ("Id", "RequestorId", "OwnerId", "DatasetId", "Status", "Purpose", "Created", "Changed")
VALUES
    -- Seller1 (aaaa...) as requestor requesting from other sellers
    ('2a000001-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 'pending', 'Comparative healthcare data analysis', NOW() - INTERVAL '5 days', NULL),
    ('2a000002-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 'pending', 'Shopping behavior pattern research', NOW() - INTERVAL '4 days', NULL),
    ('2a000003-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 'approved', 'Social media trend analysis', NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days'),

    -- Seller2 (bbbb...) as requestor requesting from other sellers
    ('2a000004-0000-0000-0000-000000000004', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 'pending', 'Financial data benchmarking', NOW() - INTERVAL '3 days', NULL),
    ('2a000005-0000-0000-0000-000000000005', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd6666666-0000-0000-0000-000000000006', 'approved', 'Mobile app usage comparison', NOW() - INTERVAL '8 days', NOW() - INTERVAL '7 days'),
    ('2a000006-0000-0000-0000-000000000006', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'd9999999-0000-0000-0000-000000000009', 'denied', 'Travel pattern study', NOW() - INTERVAL '12 days', NOW() - INTERVAL '11 days'),

    -- Seller3 (cccc...) as requestor requesting from other sellers
    ('2a000007-0000-0000-0000-000000000007', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 'pending', 'Credit spending analysis for market research', NOW() - INTERVAL '2 days', NULL),
    ('2a000008-0000-0000-0000-000000000008', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 'pending', 'Fitness data for wellness program', NOW() - INTERVAL '6 days', NULL),
    ('2a000009-0000-0000-0000-000000000009', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd8888888-0000-0000-0000-000000000008', 'approved', 'Investment strategy research', NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days'),

    -- Seller4 (dddd...) as requestor requesting from other sellers
    ('2a00000a-0000-0000-0000-00000000000a', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 'approved', 'Banking transaction analysis', NOW() - INTERVAL '20 days', NOW() - INTERVAL '19 days'),
    ('2a00000b-0000-0000-0000-00000000000b', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'daaaaaaa-0000-0000-0000-00000000000a', 'pending', 'Loan application risk modeling', NOW() - INTERVAL '1 days', NULL),
    ('2a00000c-0000-0000-0000-00000000000c', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 'cancelled', 'E-commerce project cancelled', NOW() - INTERVAL '25 days', NOW() - INTERVAL '24 days'),

    -- Seller5 (eeee...) as requestor requesting from other sellers
    ('2a00000d-0000-0000-0000-00000000000d', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 'pending', 'Credit card data for risk assessment', NOW() - INTERVAL '7 days', NULL),
    ('2a00000e-0000-0000-0000-00000000000e', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 'approved', 'Healthcare data for insurance analysis', NOW() - INTERVAL '18 days', NOW() - INTERVAL '17 days'),
    ('2a00000f-0000-0000-0000-00000000000f', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 'denied', 'Insufficient purpose description', NOW() - INTERVAL '22 days', NOW() - INTERVAL '21 days'),

    -- Buyer2 (2222...) as requestor requesting from sellers
    ('2a000010-0000-0000-0000-000000000010', '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 'pending', 'Fitness data for health app development', NOW() - INTERVAL '3 days', NULL),
    ('2a000011-0000-0000-0000-000000000011', '22222222-2222-2222-2222-222222222222', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'd9999999-0000-0000-0000-000000000009', 'approved', 'Travel recommendation engine training', NOW() - INTERVAL '16 days', NOW() - INTERVAL '15 days'),
    ('2a000012-0000-0000-0000-000000000012', '22222222-2222-2222-2222-222222222222', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd6666666-0000-0000-0000-000000000006', 'pending', 'Mobile behavior analytics project', NOW() - INTERVAL '2 days', NULL),

    -- Buyer3 (3333...) as requestor requesting from sellers
    ('2a000013-0000-0000-0000-000000000013', '33333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 'pending', 'Financial services research', NOW() - INTERVAL '5 days', NULL),
    ('2a000014-0000-0000-0000-000000000014', '33333333-3333-3333-3333-333333333333', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd8888888-0000-0000-0000-000000000008', 'approved', 'Investment portfolio analysis', NOW() - INTERVAL '13 days', NOW() - INTERVAL '12 days'),
    ('2a000015-0000-0000-0000-000000000015', '33333333-3333-3333-3333-333333333333', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'daaaaaaa-0000-0000-0000-00000000000a', 'denied', 'Privacy concerns cited by owner', NOW() - INTERVAL '30 days', NOW() - INTERVAL '29 days'),

    -- Platform admin (ffff...) making verification requests
    ('2a000016-0000-0000-0000-000000000016', 'ffffffff-ffff-ffff-ffff-ffffffffffff', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 'approved', 'Platform quality verification', NOW() - INTERVAL '45 days', NOW() - INTERVAL '44 days'),
    ('2a000017-0000-0000-0000-000000000017', 'ffffffff-ffff-ffff-ffff-ffffffffffff', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 'approved', 'Dataset validation check', NOW() - INTERVAL '40 days', NOW() - INTERVAL '39 days'),

    -- Support operator (9999...) making support-related requests
    ('2a000018-0000-0000-0000-000000000018', '99999999-9999-9999-9999-999999999999', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 'approved', 'Support ticket investigation', NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days'),
    ('2a000019-0000-0000-0000-000000000019', '99999999-9999-9999-9999-999999999999', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 'approved', 'User support data verification', NOW() - INTERVAL '5 days', NOW() - INTERVAL '4 days')

ON CONFLICT ("Id") DO NOTHING;

\echo '========================================';
\echo 'Sharing requests added successfully!';
\echo '========================================';
