-- DatasetFields Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Sample GUIDs for testing (reusing from previous seeds)
-- Datasets:
--   d1111111-0000-0000-0000-000000000001 (Financial Transactions - Owner 1)
--   d2222222-0000-0000-0000-000000000002 (Mobile Activity - Owner 1)
--   d3333333-0000-0000-0000-000000000003 (Healthcare Records - Owner 2)
--   d4444444-0000-0000-0000-000000000004 (E-commerce Behavior - Owner 2)
--   d5555555-0000-0000-0000-000000000005 (Social Media - Owner 3)

-- Insert Sample Dataset Fields
INSERT INTO "DatasetFields" ("Id", "DatasetId", "Name", "DataType", "Description", "Created", "Changed")
VALUES
    -- Fields for Financial Transactions 2024
    ('f1111111-0000-0000-0000-000000000001', 'd1111111-0000-0000-0000-000000000001', 'TransactionId', 'string', 'Unique transaction identifier', '2024-01-15 10:01:00', NULL),
    ('f1111111-0000-0000-0000-000000000002', 'd1111111-0000-0000-0000-000000000001', 'Amount', 'decimal', 'Transaction amount', '2024-01-15 10:01:00', NULL),
    ('f1111111-0000-0000-0000-000000000003', 'd1111111-0000-0000-0000-000000000001', 'Currency', 'string', 'Currency code (EUR, USD)', '2024-01-15 10:01:00', NULL),
    ('f1111111-0000-0000-0000-000000000004', 'd1111111-0000-0000-0000-000000000001', 'Merchant', 'string', 'Merchant name', '2024-01-15 10:01:00', NULL),
    ('f1111111-0000-0000-0000-000000000005', 'd1111111-0000-0000-0000-000000000001', 'Category', 'string', 'Transaction category', '2024-01-15 10:01:00', NULL),
    ('f1111111-0000-0000-0000-000000000006', 'd1111111-0000-0000-0000-000000000001', 'Timestamp', 'datetime', 'Transaction timestamp', '2024-01-15 10:01:00', NULL),

    -- Fields for Mobile Activity Data
    ('f2222222-0000-0000-0000-000000000001', 'd2222222-0000-0000-0000-000000000002', 'ActivityType', 'string', 'Type of activity (walking, running, etc.)', '2024-02-20 14:31:00', NULL),
    ('f2222222-0000-0000-0000-000000000002', 'd2222222-0000-0000-0000-000000000002', 'Duration', 'int', 'Duration in seconds', '2024-02-20 14:31:00', NULL),
    ('f2222222-0000-0000-0000-000000000003', 'd2222222-0000-0000-0000-000000000002', 'Distance', 'decimal', 'Distance in meters', '2024-02-20 14:31:00', NULL),
    ('f2222222-0000-0000-0000-000000000004', 'd2222222-0000-0000-0000-000000000002', 'Location', 'string', 'GPS coordinates', '2024-02-20 14:31:00', NULL),
    ('f2222222-0000-0000-0000-000000000005', 'd2222222-0000-0000-0000-000000000002', 'Timestamp', 'datetime', 'Activity timestamp', '2024-02-20 14:31:00', NULL),

    -- Fields for Healthcare Records
    ('f3333333-0000-0000-0000-000000000001', 'd3333333-0000-0000-0000-000000000003', 'HeartRate', 'int', 'Heart rate in BPM', '2024-03-10 09:16:00', NULL),
    ('f3333333-0000-0000-0000-000000000002', 'd3333333-0000-0000-0000-000000000003', 'Steps', 'int', 'Daily step count', '2024-03-10 09:16:00', NULL),
    ('f3333333-0000-0000-0000-000000000003', 'd3333333-0000-0000-0000-000000000003', 'SleepHours', 'decimal', 'Sleep duration in hours', '2024-03-10 09:16:00', NULL),
    ('f3333333-0000-0000-0000-000000000004', 'd3333333-0000-0000-0000-000000000003', 'CaloriesBurned', 'int', 'Calories burned', '2024-03-10 09:16:00', NULL),
    ('f3333333-0000-0000-0000-000000000005', 'd3333333-0000-0000-0000-000000000003', 'Date', 'datetime', 'Record date', '2024-03-10 09:16:00', NULL),

    -- Fields for E-commerce Behavior
    ('f4444444-0000-0000-0000-000000000001', 'd4444444-0000-0000-0000-000000000004', 'ProductId', 'string', 'Product identifier', '2024-04-05 16:46:00', NULL),
    ('f4444444-0000-0000-0000-000000000002', 'd4444444-0000-0000-0000-000000000004', 'ProductCategory', 'string', 'Product category', '2024-04-05 16:46:00', NULL),
    ('f4444444-0000-0000-0000-000000000003', 'd4444444-0000-0000-0000-000000000004', 'ViewDuration', 'int', 'View duration in seconds', '2024-04-05 16:46:00', NULL),
    ('f4444444-0000-0000-0000-000000000004', 'd4444444-0000-0000-0000-000000000004', 'Purchased', 'bool', 'Whether item was purchased', '2024-04-05 16:46:00', NULL),
    ('f4444444-0000-0000-0000-000000000005', 'd4444444-0000-0000-0000-000000000004', 'Price', 'decimal', 'Product price', '2024-04-05 16:46:00', NULL),

    -- Fields for Social Media Interactions
    ('f5555555-0000-0000-0000-000000000001', 'd5555555-0000-0000-0000-000000000005', 'PostId', 'string', 'Post identifier', '2024-05-12 11:21:00', NULL),
    ('f5555555-0000-0000-0000-000000000002', 'd5555555-0000-0000-0000-000000000005', 'Platform', 'string', 'Social media platform', '2024-05-12 11:21:00', NULL),
    ('f5555555-0000-0000-0000-000000000003', 'd5555555-0000-0000-0000-000000000005', 'Likes', 'int', 'Number of likes', '2024-05-12 11:21:00', NULL),
    ('f5555555-0000-0000-0000-000000000004', 'd5555555-0000-0000-0000-000000000005', 'Shares', 'int', 'Number of shares', '2024-05-12 11:21:00', NULL),
    ('f5555555-0000-0000-0000-000000000005', 'd5555555-0000-0000-0000-000000000005', 'Comments', 'int', 'Number of comments', '2024-05-12 11:21:00', NULL);
