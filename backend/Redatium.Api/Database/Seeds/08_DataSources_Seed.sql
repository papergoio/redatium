-- DataSources Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Sample GUIDs for testing (reusing from previous seeds)
-- Users:
--   11111111-1111-1111-1111-111111111111 (Owner 1)
--   22222222-2222-2222-2222-222222222222 (Owner 2)
--   33333333-3333-3333-3333-333333333333 (Owner 3)
--   AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA (Consumer 1)
--   BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB (Consumer 2)

-- Insert Sample DataSources
INSERT INTO "DataSources" ("Id", "UserId", "Name", "Type", "Status", "LastSync", "Created", "Changed")
VALUES
    -- PSD2 Bank Connections
    ('a1111111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'National Bank of Greece Account', 'PSD2', 'connected', '2024-10-18 08:00:00', '2024-01-10 10:00:00', '2024-10-18 08:00:00'),
    ('a2222222-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Alpha Bank Savings', 'PSD2', 'connected', '2024-10-18 08:05:00', '2024-02-15 14:30:00', '2024-10-18 08:05:00'),
    ('a3333333-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'Eurobank Main Account', 'PSD2', 'connected', '2024-10-17 22:00:00', '2024-03-01 09:15:00', '2024-10-17 22:00:00'),

    -- Mobile Sensors
    ('a4444444-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'iPhone 14 Pro Sensors', 'Sensor', 'connected', '2024-10-18 09:30:00', '2024-02-20 14:00:00', '2024-10-18 09:30:00'),
    ('a5555555-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', 'Samsung Galaxy S24 Sensors', 'Sensor', 'connected', '2024-10-18 10:00:00', '2024-03-10 08:45:00', '2024-10-18 10:00:00'),

    -- Health Apps
    ('a6666666-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222', 'Apple Health Integration', 'Health', 'connected', '2024-10-18 07:00:00', '2024-03-10 09:00:00', '2024-10-18 07:00:00'),
    ('a7777777-0000-0000-0000-000000000007', '33333333-3333-3333-3333-333333333333', 'Google Fit Connection', 'Health', 'connected', '2024-10-18 06:30:00', '2024-05-12 11:00:00', '2024-10-18 06:30:00'),

    -- Disconnected/Inactive Sources
    ('a8888888-0000-0000-0000-000000000008', '33333333-3333-3333-3333-333333333333', 'Piraeus Bank Account', 'PSD2', 'disconnected', '2024-09-15 12:00:00', '2024-04-05 16:30:00', '2024-09-15 12:00:00'),
    ('a9999999-0000-0000-0000-000000000009', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'Old Fitness Tracker', 'Sensor', 'disconnected', NULL, '2024-01-20 10:00:00', '2024-08-01 14:00:00'),

    -- Syncing Status
    ('aaaaaaaa-0000-0000-0000-00000000000a', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 'Revolut Account', 'PSD2', 'syncing', '2024-10-18 11:45:00', '2024-06-10 15:20:00', '2024-10-18 11:45:00');
