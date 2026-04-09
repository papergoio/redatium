-- DatasetQualityScores Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Sample GUIDs for testing (reusing from previous seeds)
-- Datasets:
--   d1111111-0000-0000-0000-000000000001 (Financial Transactions - Owner 1)
--   d2222222-0000-0000-0000-000000000002 (Mobile Activity - Owner 1)
--   d3333333-0000-0000-0000-000000000003 (Healthcare Records - Owner 2)
--   d4444444-0000-0000-0000-000000000004 (E-commerce Behavior - Owner 2)
--   d5555555-0000-0000-0000-000000000005 (Social Media - Owner 3)

-- Insert Sample Quality Scores
INSERT INTO "DatasetQualityScores" ("Id", "DatasetId", "Score", "Details", "Created", "Changed")
VALUES
    ('e1111111-0000-0000-0000-000000000001', 'd1111111-0000-0000-0000-000000000001', 95.5, '{"completeness": 98, "accuracy": 97, "consistency": 92, "timeliness": 95}', '2024-01-15 10:05:00', NULL),
    ('e2222222-0000-0000-0000-000000000002', 'd2222222-0000-0000-0000-000000000002', 88.3, '{"completeness": 90, "accuracy": 88, "consistency": 87, "timeliness": 88}', '2024-02-20 14:35:00', NULL),
    ('e3333333-0000-0000-0000-000000000003', 'd3333333-0000-0000-0000-000000000003', 92.0, '{"completeness": 95, "accuracy": 93, "consistency": 90, "timeliness": 90}', '2024-03-10 09:20:00', NULL),
    ('e4444444-0000-0000-0000-000000000004', 'd4444444-0000-0000-0000-000000000004', 85.7, '{"completeness": 87, "accuracy": 86, "consistency": 84, "timeliness": 86}', '2024-04-05 16:50:00', NULL),
    ('e5555555-0000-0000-0000-000000000005', 'd5555555-0000-0000-0000-000000000005', 78.9, '{"completeness": 80, "accuracy": 79, "consistency": 77, "timeliness": 80}', '2024-05-12 11:25:00', NULL);
