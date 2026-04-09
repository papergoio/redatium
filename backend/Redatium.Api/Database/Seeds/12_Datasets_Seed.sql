-- Datasets Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Data Owners (Mobile Users):
-- Alice: aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa
-- Bob:   bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb
-- Carol: cccccccc-cccc-cccc-cccc-cccccccccccc
-- David: dddddddd-dddd-dddd-dddd-dddddddddddd
-- Emma:  eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee

-- Insert Sample Datasets
-- DatasetTypeIds: financial_data=d1111111..., health_data=d2222222..., behavioral_data=d3333333..., social_data=d5555555...
INSERT INTO "Datasets" ("Id", "OwnerId", "Name", "Description", "DatasetTypeId", "SourceInfo", "QualityScore", "Created", "Changed")
VALUES
    -- Alice's datasets
    ('d1111111-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Financial Transactions 2024', 'Complete financial transaction history for 2024', 'd1111111-1111-1111-1111-111111111111', '{"source": "PSD2", "bank": "NBG", "accounts": 3}', 95.5, '2024-01-15 10:00:00', NULL),
    ('d2222222-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Credit Card Spending', 'Detailed credit card transaction data', 'd1111111-1111-1111-1111-111111111111', '{"source": "PSD2", "bank": "Alpha Bank", "cards": 2}', 92.0, '2024-02-01 12:00:00', NULL),

    -- Bob's datasets
    ('d3333333-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Healthcare Records', 'Anonymized healthcare and fitness data', 'd2222222-2222-2222-2222-222222222222', '{"source": "Health App", "dataTypes": ["heart_rate", "steps", "sleep"]}', 91.5, '2024-03-10 09:15:00', NULL),
    ('d4444444-0000-0000-0000-000000000004', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Fitness Tracker Data', 'Daily activity and workout metrics', 'd2222222-2222-2222-2222-222222222222', '{"source": "Fitbit", "duration": "6 months"}', 88.0, '2024-03-15 14:00:00', NULL),

    -- Carol's datasets
    ('d5555555-0000-0000-0000-000000000005', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'E-commerce Behavior', 'Shopping patterns and preferences', 'd3333333-3333-3333-3333-333333333333', '{"source": "Web Analytics", "platforms": ["amazon", "ebay"]}', 85.7, '2024-04-05 16:45:00', NULL),
    ('d6666666-0000-0000-0000-000000000006', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'Mobile App Usage', 'Behavioral data from mobile apps', 'd3333333-3333-3333-3333-333333333333', '{"source": "Mobile Sensor", "device": "Android", "duration": "3 months"}', 87.2, '2024-04-20 10:30:00', NULL),

    -- David's datasets
    ('d7777777-0000-0000-0000-000000000007', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'Social Media Interactions', 'Social media engagement metrics', 'd5555555-5555-5555-5555-555555555555', '{"source": "Social APIs", "platforms": ["twitter", "facebook"]}', 78.9, '2024-05-12 11:20:00', NULL),
    ('d8888888-0000-0000-0000-000000000008', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'Investment Portfolio', 'Stock trading and investment history', 'd1111111-1111-1111-1111-111111111111', '{"source": "Trading Platform", "broker": "Interactive Brokers"}', 94.0, '2024-05-20 15:00:00', NULL),

    -- Emma's datasets
    ('d9999999-0000-0000-0000-000000000009', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'Travel History', 'Location and travel patterns', 'd3333333-3333-3333-3333-333333333333', '{"source": "GPS", "duration": "1 year"}', 82.5, '2024-06-01 08:00:00', NULL),
    ('daaaaaaa-0000-0000-0000-00000000000a', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'Loan Applications', 'Personal loan and credit history', 'd1111111-1111-1111-1111-111111111111', '{"source": "PSD2", "bank": "Eurobank", "type": "consumer_loans"}', 90.0, '2024-06-15 13:45:00', NULL)
ON CONFLICT ("Id") DO NOTHING;
