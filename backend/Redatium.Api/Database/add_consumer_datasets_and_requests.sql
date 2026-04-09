-- ============================================================================
-- ADD DATASETS AND INCOMING REQUESTS FOR CONSUMER USER
-- ============================================================================
-- This script creates datasets for the consumer user (0x1eae...7fd3)
-- and adds incoming data sharing requests from other users
-- ============================================================================

\echo '========================================';
\echo 'Adding datasets and requests for consumer user...';
\echo '========================================';

-- Create datasets for consumer user (11111111-1111-1111-1111-111111111111)
INSERT INTO "Datasets" ("Id", "OwnerId", "Name", "Description", "DatasetTypeId", "SourceInfo", "QualityScore", "Created", "Changed", "Status", "DeletedAt", "BlockchainDeletionTx")
VALUES
    -- Financial dataset
    ('dc000001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Consumer Banking History 2024', 'Comprehensive banking transaction history including deposits, withdrawals, and transfers', 'd1111111-1111-1111-1111-111111111111', 'Personal Bank Account API', 88.5, NOW() - INTERVAL '60 days', NULL, 'active', NULL, NULL),

    -- Behavioral dataset
    ('dc000002-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Online Shopping Behavior', 'E-commerce browsing and purchase patterns across multiple platforms', 'd3333333-3333-3333-3333-333333333333', 'Browser History + E-commerce APIs', 92.3, NOW() - INTERVAL '45 days', NULL, 'active', NULL, NULL),

    -- Health dataset
    ('dc000003-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Daily Activity & Health Metrics', 'Step counts, heart rate, sleep patterns from fitness tracker', 'd2222222-2222-2222-2222-222222222222', 'Wearable Device API', 85.7, NOW() - INTERVAL '30 days', NULL, 'active', NULL, NULL),

    -- Location dataset
    ('dc000004-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Location History & Travel Patterns', 'GPS location data and travel history over the past year', 'd4444444-4444-4444-4444-444444444444', 'Mobile Phone GPS', 90.1, NOW() - INTERVAL '90 days', NULL, 'active', NULL, NULL),

    -- Social dataset
    ('dc000005-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'Social Media Activity Data', 'Posts, likes, comments, and engagement metrics across social platforms', 'd5555555-5555-5555-5555-555555555555', 'Social Media APIs', 87.9, NOW() - INTERVAL '20 days', NULL, 'active', NULL, NULL)

ON CONFLICT ("Id") DO NOTHING;

\echo 'Consumer datasets created';

-- Add incoming data sharing requests from various users requesting consumer's data
INSERT INTO "DataSharingRequests" ("Id", "RequestorId", "OwnerId", "DatasetId", "Status", "Purpose", "Created", "Changed")
VALUES
    -- Seller1 requests consumer's financial data
    ('3c000001-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'dc000001-0000-0000-0000-000000000001', 'pending', 'Comparative banking analysis for product development', NOW() - INTERVAL '5 days', NULL),

    -- Seller2 requests consumer's health data
    ('3c000002-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'dc000003-0000-0000-0000-000000000003', 'pending', 'Health insurance product research', NOW() - INTERVAL '4 days', NULL),

    -- Seller3 requests consumer's shopping behavior
    ('3c000003-0000-0000-0000-000000000003', 'cccccccc-cccc-cccc-cccc-cccccccccccc', '11111111-1111-1111-1111-111111111111', 'dc000002-0000-0000-0000-000000000002', 'approved', 'E-commerce recommendation engine training', NOW() - INTERVAL '15 days', NOW() - INTERVAL '14 days'),

    -- Seller4 requests consumer's location data
    ('3c000004-0000-0000-0000-000000000004', 'dddddddd-dddd-dddd-dddd-dddddddddddd', '11111111-1111-1111-1111-111111111111', 'dc000004-0000-0000-0000-000000000004', 'pending', 'Location-based services optimization', NOW() - INTERVAL '3 days', NULL),

    -- Seller5 requests consumer's social media data
    ('3c000005-0000-0000-0000-000000000005', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '11111111-1111-1111-1111-111111111111', 'dc000005-0000-0000-0000-000000000005', 'pending', 'Social media marketing insights', NOW() - INTERVAL '2 days', NULL),

    -- Buyer2 requests consumer's financial data
    ('3c000006-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'dc000001-0000-0000-0000-000000000001', 'approved', 'Financial services market research', NOW() - INTERVAL '20 days', NOW() - INTERVAL '19 days'),

    -- Buyer3 requests consumer's shopping behavior
    ('3c000007-0000-0000-0000-000000000007', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'dc000002-0000-0000-0000-000000000002', 'pending', 'Consumer behavior analysis for retail', NOW() - INTERVAL '6 days', NULL),

    -- Seller1 requests consumer's location data
    ('3c000008-0000-0000-0000-000000000008', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'dc000004-0000-0000-0000-000000000004', 'approved', 'Travel and mobility pattern study', NOW() - INTERVAL '25 days', NOW() - INTERVAL '24 days'),

    -- Seller2 requests consumer's social media data
    ('3c000009-0000-0000-0000-000000000009', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'dc000005-0000-0000-0000-000000000005', 'denied', 'Privacy concerns about social data usage', NOW() - INTERVAL '30 days', NOW() - INTERVAL '29 days'),

    -- Seller3 requests consumer's health data
    ('3c00000a-0000-0000-0000-00000000000a', 'cccccccc-cccc-cccc-cccc-cccccccccccc', '11111111-1111-1111-1111-111111111111', 'dc000003-0000-0000-0000-000000000003', 'approved', 'Wellness app feature development', NOW() - INTERVAL '18 days', NOW() - INTERVAL '17 days'),

    -- Seller4 requests consumer's financial data
    ('3c00000b-0000-0000-0000-00000000000b', 'dddddddd-dddd-dddd-dddd-dddddddddddd', '11111111-1111-1111-1111-111111111111', 'dc000001-0000-0000-0000-000000000001', 'pending', 'Credit risk assessment model training', NOW() - INTERVAL '7 days', NULL),

    -- Seller5 requests consumer's location data
    ('3c00000c-0000-0000-0000-00000000000c', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '11111111-1111-1111-1111-111111111111', 'dc000004-0000-0000-0000-000000000004', 'denied', 'Insufficient data protection measures cited', NOW() - INTERVAL '35 days', NOW() - INTERVAL '34 days'),

    -- Buyer2 requests consumer's health data
    ('3c00000d-0000-0000-0000-00000000000d', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'dc000003-0000-0000-0000-000000000003', 'pending', 'Healthcare analytics platform development', NOW() - INTERVAL '8 days', NULL),

    -- Buyer3 requests consumer's social media data
    ('3c00000e-0000-0000-0000-00000000000e', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'dc000005-0000-0000-0000-000000000005', 'approved', 'Sentiment analysis research project', NOW() - INTERVAL '22 days', NOW() - INTERVAL '21 days'),

    -- Platform admin verification request
    ('3c00000f-0000-0000-0000-00000000000f', 'ffffffff-ffff-ffff-ffff-ffffffffffff', '11111111-1111-1111-1111-111111111111', 'dc000001-0000-0000-0000-000000000001', 'approved', 'Platform data quality verification', NOW() - INTERVAL '50 days', NOW() - INTERVAL '49 days'),

    -- Support operator check
    ('3c000010-0000-0000-0000-000000000010', '99999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111', 'dc000002-0000-0000-0000-000000000002', 'approved', 'Support ticket data verification', NOW() - INTERVAL '12 days', NOW() - INTERVAL '11 days')

ON CONFLICT ("Id") DO NOTHING;

\echo 'Incoming requests for consumer created';
\echo '========================================';
\echo 'Consumer user setup complete!';
\echo '========================================';
