-- Seed data for DatasetTypes table
-- Insert default dataset types

INSERT INTO "DatasetTypes" ("Id", "Name", "MachineName", "Description", "Created", "Changed")
VALUES
    ('d1111111-1111-1111-1111-111111111111', 'Financial Data', 'financial_data', 'Financial transactions, banking, and payment data', CURRENT_TIMESTAMP, NULL),
    ('d2222222-2222-2222-2222-222222222222', 'Health Data', 'health_data', 'Health records, fitness, and medical data', CURRENT_TIMESTAMP, NULL),
    ('d3333333-3333-3333-3333-333333333333', 'Behavioral Data', 'behavioral_data', 'User behavior, preferences, and interaction patterns', CURRENT_TIMESTAMP, NULL),
    ('d4444444-4444-4444-4444-444444444444', 'Location Data', 'location_data', 'GPS, geolocation, and movement data', CURRENT_TIMESTAMP, NULL),
    ('d5555555-5555-5555-5555-555555555555', 'Social Data', 'social_data', 'Social media interactions and engagement metrics', CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("MachineName") DO NOTHING;
