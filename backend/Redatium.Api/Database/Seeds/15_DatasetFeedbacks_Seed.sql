-- DatasetFeedbacks Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Sample GUIDs for testing (reusing from previous seeds)
-- Users:
--   AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA (Consumer 1)
--   BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB (Consumer 2)
--
-- Datasets:
--   d1111111-0000-0000-0000-000000000001 (Financial Transactions - Owner 1)
--   d2222222-0000-0000-0000-000000000002 (Mobile Activity - Owner 1)
--   d3333333-0000-0000-0000-000000000003 (Healthcare Records - Owner 2)
--   d4444444-0000-0000-0000-000000000004 (E-commerce Behavior - Owner 2)
--   d5555555-0000-0000-0000-000000000005 (Social Media - Owner 3)

-- Insert Sample Feedback
INSERT INTO "DatasetFeedbacks" ("Id", "DatasetId", "UserId", "Rating", "Feedback", "Created", "Changed")
VALUES
    -- Feedback for Financial Transactions 2024
    ('b1111111-0000-0000-0000-000000000001', 'd1111111-0000-0000-0000-000000000001', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 5, 'Excellent dataset with comprehensive transaction history. Very useful for financial analysis.', '2024-01-20 10:00:00', NULL),
    ('b1111111-0000-0000-0000-000000000002', 'd1111111-0000-0000-0000-000000000001', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 4, 'High quality data, well-structured. Missing some merchant metadata.', '2024-01-25 15:30:00', NULL),

    -- Feedback for Mobile Activity Data
    ('b2222222-0000-0000-0000-000000000001', 'd2222222-0000-0000-0000-000000000002', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 4, 'Good behavioral data. Some gaps in location tracking.', '2024-02-25 11:00:00', NULL),
    ('b2222222-0000-0000-0000-000000000002', 'd2222222-0000-0000-0000-000000000002', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 5, 'Perfect for our fitness app research. Highly accurate sensor data.', '2024-03-01 09:15:00', NULL),

    -- Feedback for Healthcare Records
    ('b3333333-0000-0000-0000-000000000001', 'd3333333-0000-0000-0000-000000000003', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 5, 'Outstanding health metrics dataset. Very comprehensive and accurate.', '2024-03-15 14:20:00', NULL),
    ('b3333333-0000-0000-0000-000000000002', 'd3333333-0000-0000-0000-000000000003', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 4, 'Great quality data for health analytics. Could use more detailed sleep stage information.', '2024-03-20 16:45:00', NULL),

    -- Feedback for E-commerce Behavior
    ('b4444444-0000-0000-0000-000000000001', 'd4444444-0000-0000-0000-000000000004', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 3, 'Decent dataset but missing some key product attributes. Useful for basic analysis.', '2024-04-10 10:30:00', NULL),
    ('b4444444-0000-0000-0000-000000000002', 'd4444444-0000-0000-0000-000000000004', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 4, 'Good shopping behavior data. Helps understand consumer patterns.', '2024-04-15 13:00:00', NULL),

    -- Feedback for Social Media Interactions
    ('b5555555-0000-0000-0000-000000000001', 'd5555555-0000-0000-0000-000000000005', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 3, 'Interesting engagement metrics but needs more context about post content.', '2024-05-17 11:00:00', NULL),
    ('b5555555-0000-0000-0000-000000000002', 'd5555555-0000-0000-0000-000000000005', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 2, 'Limited value without sentiment analysis or content categorization.', '2024-05-20 15:30:00', NULL);
