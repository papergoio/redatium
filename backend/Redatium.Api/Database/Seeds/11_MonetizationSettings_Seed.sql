-- MonetizationSettings Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Data Owners (Mobile Users - they own and monetize datasets):
--   aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa (Alice - 0x5A0b54D...)
--   bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb (Bob - 0x9876543...)
--   cccccccc-cccc-cccc-cccc-cccccccccccc (Carol - 0x1234567...)
--   dddddddd-dddd-dddd-dddd-dddddddddddd (David - 0xabcdef...)
--   eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee (Emma - 0xfedcba...)
--
-- Datasets (owned by data owners above):
--   d1111111-0000-0000-0000-000000000001 (Financial Transactions 2024 - Alice)
--   d2222222-0000-0000-0000-000000000002 (Credit Card Spending - Alice)
--   d3333333-0000-0000-0000-000000000003 (Healthcare Records - Bob)
--   d4444444-0000-0000-0000-000000000004 (Fitness Tracker Data - Bob)
--   d5555555-0000-0000-0000-000000000005 (E-commerce Behavior - Carol)
--   d6666666-0000-0000-0000-000000000006 (Mobile App Usage - Carol)
--   d7777777-0000-0000-0000-000000000007 (Social Media Interactions - David)
--   d8888888-0000-0000-0000-000000000008 (Investment Portfolio - David)
--   d9999999-0000-0000-0000-000000000009 (Travel History - Emma)
--   daaaaaaa-0000-0000-0000-00000000000a (Loan Applications - Emma)

-- Insert MonetizationSettings for all datasets
INSERT INTO "MonetizationSettings" ("Id", "UserId", "DatasetId", "Price", "Preferences", "Created", "Changed")
VALUES
    -- Alice's datasets (Financial data)
    ('da111111-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd1111111-0000-0000-0000-000000000001', 100.50000000, '{"availability": "all", "data_freshness": "real-time", "min_purchase": 1}', '2024-01-15 10:05:00', '2024-10-01 11:00:00'),
    ('da222222-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd2222222-0000-0000-0000-000000000002', 75.25000000, '{"availability": "verified_buyers_only", "anonymized": true, "min_purchase": 5}', '2024-02-01 12:05:00', NULL),

    -- Bob's datasets (Health data)
    ('da333333-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd3333333-0000-0000-0000-000000000003', 150.00000000, '{"availability": "research_only", "anonymized": true, "data_freshness": "monthly"}', '2024-03-10 09:20:00', '2024-06-15 14:20:00'),
    ('da444444-0000-0000-0000-000000000004', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd4444444-0000-0000-0000-000000000004', 120.00000000, '{"availability": "all", "data_freshness": "weekly", "anonymized": true}', '2024-03-15 14:05:00', NULL),

    -- Carol's datasets (Behavioral data)
    ('da555555-0000-0000-0000-000000000005', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd5555555-0000-0000-0000-000000000005', 80.75000000, '{"availability": "all", "data_freshness": "weekly", "bulk_discount": true}', '2024-04-05 16:50:00', NULL),
    ('da666666-0000-0000-0000-000000000006', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'd6666666-0000-0000-0000-000000000006', 95.00000000, '{"availability": "all", "data_freshness": "daily", "min_purchase": 3}', '2024-04-20 10:35:00', NULL),

    -- David's datasets (Social + Financial data)
    ('da777777-0000-0000-0000-000000000007', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd7777777-0000-0000-0000-000000000007', 65.50000000, '{"availability": "all", "data_freshness": "daily", "min_purchase": 10}', '2024-05-12 11:25:00', NULL),
    ('da888888-0000-0000-0000-000000000008', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'd8888888-0000-0000-0000-000000000008', 200.00000000, '{"availability": "verified_buyers_only", "data_freshness": "real-time", "min_purchase": 1}', '2024-05-20 15:05:00', NULL),

    -- Emma's datasets (Behavioral + Financial data)
    ('da999999-0000-0000-0000-000000000009', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'd9999999-0000-0000-0000-000000000009', 70.25000000, '{"availability": "all", "data_freshness": "weekly", "anonymized": true}', '2024-06-01 08:05:00', NULL),
    ('daaaaaaa-0000-0000-0000-00000000000a', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'daaaaaaa-0000-0000-0000-00000000000a', 180.00000000, '{"availability": "research_only", "anonymized": true, "data_freshness": "monthly"}', '2024-06-15 13:50:00', NULL)
ON CONFLICT ("Id") DO NOTHING;
