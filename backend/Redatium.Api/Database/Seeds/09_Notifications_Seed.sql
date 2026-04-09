-- Notifications Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Sample GUIDs for testing (reusing from previous seeds)
-- Users:
--   11111111-1111-1111-1111-111111111111 (Owner 1)
--   22222222-2222-2222-2222-222222222222 (Owner 2)
--   33333333-3333-3333-3333-333333333333 (Owner 3)
--   AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA (Consumer 1)
--   BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB (Consumer 2)

-- Insert Sample Notifications
INSERT INTO "Notifications" ("Id", "UserId", "Type", "Message", "Status", "Created", "Changed")
VALUES
    -- Data Request Notifications
    ('b1111111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'DataRequest', 'New data sharing request received for your dataset. Purpose: Market research analysis', 'read', '2024-10-15 09:31:00', '2024-10-15 10:00:00'),
    ('b2222222-0000-0000-0000-000000000002', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'DataRequest', 'Your data sharing request has been approved.', 'read', '2024-10-16 10:21:00', '2024-10-16 11:00:00'),
    ('b3333333-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'DataRequest', 'New data sharing request received for your dataset. Purpose: Banking app testing', 'unread', '2024-10-18 16:01:00', NULL),

    -- Transaction Notifications
    ('b4444444-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Transaction', 'You have received 100.50 EUR for dataset Financial Transactions 2024', 'read', '2024-01-16 10:06:00', '2024-01-17 09:00:00'),
    ('b5555555-0000-0000-0000-000000000005', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'Transaction', 'Payment of 100.50 EUR processed successfully for dataset purchase', 'read', '2024-01-16 10:07:00', '2024-01-17 08:30:00'),
    ('b6666666-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222', 'Transaction', 'You have received 150.00 EUR for dataset Healthcare Records', 'read', '2024-03-11 09:22:00', '2024-03-12 10:00:00'),

    -- System Notifications
    ('b7777777-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'System', 'Your data source National Bank of Greece Account has been successfully synced', 'read', '2024-10-18 08:01:00', '2024-10-18 09:00:00'),
    ('b8888888-0000-0000-0000-000000000008', '22222222-2222-2222-2222-222222222222', 'System', 'Your dataset Healthcare Records quality score has been updated to 92.0', 'unread', '2024-06-15 14:21:00', NULL),
    ('b9999999-0000-0000-0000-000000000009', '33333333-3333-3333-3333-333333333333', 'System', 'Your data source Piraeus Bank Account has been disconnected. Please reconnect.', 'unread', '2024-09-15 12:01:00', NULL),
    ('baaaaaaa-0000-0000-0000-00000000000a', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 'System', 'Welcome to SOLIDUS! Complete your profile to start monetizing your data.', 'read', '2024-06-10 15:21:00', '2024-06-10 16:00:00'),

    -- Consent Notifications
    ('bbbbbbb0-0000-0000-0000-00000000000b', '11111111-1111-1111-1111-111111111111', 'Consent', 'Consent recorded for sharing Financial Transactions 2024', 'read', '2024-01-16 09:01:00', '2024-01-16 10:00:00'),
    ('bcccccc0-0000-0000-0000-00000000000c', '22222222-2222-2222-2222-222222222222', 'Consent', 'Consent recorded for selling Healthcare Records data', 'read', '2024-03-11 08:01:00', '2024-03-11 09:00:00'),

    -- Recent Unread Notifications
    ('bdddddd0-0000-0000-0000-00000000000d', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 'DataRequest', 'New data sharing request for your dataset. Purpose: Personalized shopping research', 'unread', '2024-10-18 17:31:00', NULL),
    ('beeeeee0-0000-0000-0000-00000000000e', '33333333-3333-3333-3333-333333333333', 'System', 'Your monetization settings have been updated successfully', 'unread', '2024-10-18 11:01:00', NULL),
    ('bffffff0-0000-0000-0000-00000000000f', '11111111-1111-1111-1111-111111111111', 'Transaction', 'New transaction initiated for your dataset Mobile Activity Data', 'unread', '2024-10-18 12:00:00', NULL);
