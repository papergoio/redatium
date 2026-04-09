-- AuditLogs Seed Data Script
-- Database: SOLIDUS
-- Environment: Development

-- Sample GUIDs for testing (reusing from previous seeds)
-- Users:
--   11111111-1111-1111-1111-111111111111 (Owner 1)
--   22222222-2222-2222-2222-222222222222 (Owner 2)
--   33333333-3333-3333-3333-333333333333 (Owner 3)
--   AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA (Consumer 1)
--   BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB (Consumer 2)
--
-- Datasets:
--   d1111111-0000-0000-0000-000000000001 (Financial Transactions - Owner 1)
--   d2222222-0000-0000-0000-000000000002 (Mobile Activity - Owner 1)
--   d3333333-0000-0000-0000-000000000003 (Healthcare Records - Owner 2)
--   d5555555-0000-0000-0000-000000000005 (Social Media - Owner 3)
--
-- Transactions:
--   c1111111-0000-0000-0000-000000000001 (Completed)
--   c2222222-0000-0000-0000-000000000002 (Completed)
--   c3333333-0000-0000-0000-000000000003 (Completed)

-- Insert Sample AuditLogs
INSERT INTO "AuditLogs" ("Id", "ActionType", "UserId", "DatasetId", "TransactionId", "Details", "BlockchainTx", "Created", "Changed")
VALUES
    -- Dataset creation logs
    ('a0111111-0000-0000-0000-000000000001', 'dataset_created', '11111111-1111-1111-1111-111111111111', 'd1111111-0000-0000-0000-000000000001', NULL, '{"dataset_name": "Financial Transactions 2024", "source": "PSD2"}', NULL, '2024-01-15 10:00:00', NULL),
    ('a0222222-0000-0000-0000-000000000002', 'dataset_created', '11111111-1111-1111-1111-111111111111', 'd2222222-0000-0000-0000-000000000002', NULL, '{"dataset_name": "Mobile Activity Data", "source": "Mobile Sensor"}', NULL, '2024-02-20 14:30:00', NULL),
    ('a0333333-0000-0000-0000-000000000003', 'dataset_created', '22222222-2222-2222-2222-222222222222', 'd3333333-0000-0000-0000-000000000003', NULL, '{"dataset_name": "Healthcare Records", "source": "Health App"}', NULL, '2024-03-10 09:15:00', NULL),

    -- Consent given logs
    ('a0444444-0000-0000-0000-000000000004', 'consent_given', '11111111-1111-1111-1111-111111111111', 'd1111111-0000-0000-0000-000000000001', NULL, '{"purpose": "Data monetization", "scope": "all_fields"}', NULL, '2024-01-16 09:00:00', NULL),
    ('a0555555-0000-0000-0000-000000000005', 'consent_given', '11111111-1111-1111-1111-111111111111', 'd2222222-0000-0000-0000-000000000002', NULL, '{"purpose": "Data monetization", "scope": "behavioral_only"}', NULL, '2024-02-21 13:00:00', NULL),
    ('a0666666-0000-0000-0000-000000000006', 'consent_given', '22222222-2222-2222-2222-222222222222', 'd3333333-0000-0000-0000-000000000003', NULL, '{"purpose": "Research", "scope": "anonymized"}', NULL, '2024-03-11 08:00:00', NULL),

    -- Data sharing request logs
    ('a0777777-0000-0000-0000-000000000007', 'request_created', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'd1111111-0000-0000-0000-000000000001', NULL, '{"requestor": "Consumer 1", "owner": "Owner 1", "purpose": "Market research"}', NULL, '2024-10-15 09:30:00', NULL),
    ('a0888888-0000-0000-0000-000000000008', 'request_approved', '11111111-1111-1111-1111-111111111111', 'd1111111-0000-0000-0000-000000000001', NULL, '{"request_id": "1a777777-0000-0000-0000-000000000007", "approved_by": "Owner 1"}', NULL, '2024-10-16 10:20:00', NULL),
    ('a0999999-0000-0000-0000-000000000009', 'request_denied', '11111111-1111-1111-1111-111111111111', 'd2222222-0000-0000-0000-000000000002', NULL, '{"request_id": "1a999999-0000-0000-0000-000000000009", "reason": "Third-party advertising"}', NULL, '2024-10-15 08:00:00', NULL),

    -- Data shared logs
    ('a0aaaaaa-0000-0000-0000-00000000000a', 'data_shared', '11111111-1111-1111-1111-111111111111', 'd1111111-0000-0000-0000-000000000001', 'c1111111-0000-0000-0000-000000000001', '{"shared_with": "Consumer 1", "fields_shared": ["transactions", "amounts"]}', NULL, '2024-01-16 10:00:00', NULL),
    ('a0bbbbbb-0000-0000-0000-00000000000b', 'data_shared', '11111111-1111-1111-1111-111111111111', 'd2222222-0000-0000-0000-000000000002', 'c2222222-0000-0000-0000-000000000002', '{"shared_with": "Consumer 1", "fields_shared": ["activity_type", "duration"]}', NULL, '2024-02-21 14:30:00', NULL),
    ('a0cccccc-0000-0000-0000-00000000000c', 'data_shared', '22222222-2222-2222-2222-222222222222', 'd3333333-0000-0000-0000-000000000003', 'c3333333-0000-0000-0000-000000000003', '{"shared_with": "Consumer 2", "fields_shared": ["heart_rate", "steps"]}', NULL, '2024-03-11 09:15:00', NULL),

    -- Transaction logs
    ('a0dddddd-0000-0000-0000-00000000000d', 'transaction_initiated', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'd1111111-0000-0000-0000-000000000001', 'c1111111-0000-0000-0000-000000000001', '{"buyer": "Consumer 1", "seller": "Owner 1", "amount": 100.50}', NULL, '2024-01-16 09:55:00', NULL),
    ('a0eeeeee-0000-0000-0000-00000000000e', 'transaction_completed', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'd1111111-0000-0000-0000-000000000001', 'c1111111-0000-0000-0000-000000000001', '{"status": "completed", "blockchain_tx": "0xabcdef1234"}', '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', '2024-01-16 10:05:00', NULL),
    ('a0ffffff-0000-0000-0000-00000000000f', 'transaction_completed', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'd2222222-0000-0000-0000-000000000002', 'c2222222-0000-0000-0000-000000000002', '{"status": "completed", "blockchain_tx": "0x1234567890"}', '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', '2024-02-21 14:35:00', NULL),

    -- Dataset update logs
    ('a0000010-0000-0000-0000-000000000010', 'dataset_updated', '11111111-1111-1111-1111-111111111111', 'd1111111-0000-0000-0000-000000000001', NULL, '{"fields_modified": ["description"], "reason": "Improved dataset description"}', NULL, '2024-05-10 11:00:00', NULL),
    ('a0000011-0000-0000-0000-000000000011', 'dataset_updated', '22222222-2222-2222-2222-222222222222', 'd3333333-0000-0000-0000-000000000003', NULL, '{"fields_modified": ["quality_score"], "new_score": 92.0}', NULL, '2024-06-15 14:20:00', NULL),

    -- Access logs
    ('a0000012-0000-0000-0000-000000000012', 'data_accessed', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'd1111111-0000-0000-0000-000000000001', NULL, '{"access_type": "read", "records_accessed": 1500}', NULL, '2024-01-20 10:30:00', NULL),
    ('a0000013-0000-0000-0000-000000000013', 'data_accessed', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', 'd2222222-0000-0000-0000-000000000002', NULL, '{"access_type": "read", "records_accessed": 800}', NULL, '2024-03-05 15:45:00', NULL),
    ('a0000014-0000-0000-0000-000000000014', 'data_accessed', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 'd3333333-0000-0000-0000-000000000003', NULL, '{"access_type": "read", "records_accessed": 2000}', NULL, '2024-04-12 09:00:00', NULL),

    -- Consent revoked logs (for compliance)
    ('a0000015-0000-0000-0000-000000000015', 'consent_revoked', '22222222-2222-2222-2222-222222222222', 'd3333333-0000-0000-0000-000000000003', NULL, '{"reason": "User request", "effective_date": "2024-08-01"}', NULL, '2024-08-01 10:00:00', NULL),

    -- Payment/Settlement logs
    ('a0000016-0000-0000-0000-000000000016', 'payment_processed', '11111111-1111-1111-1111-111111111111', NULL, 'c1111111-0000-0000-0000-000000000001', '{"amount": 100.50, "currency": "EUR", "payment_method": "tokens"}', NULL, '2024-01-16 10:06:00', NULL),
    ('a0000017-0000-0000-0000-000000000017', 'payment_processed', '11111111-1111-1111-1111-111111111111', NULL, 'c2222222-0000-0000-0000-000000000002', '{"amount": 75.25, "currency": "EUR", "payment_method": "tokens"}', NULL, '2024-02-21 14:36:00', NULL),
    ('a0000018-0000-0000-0000-000000000018', 'payment_processed', '22222222-2222-2222-2222-222222222222', NULL, 'c3333333-0000-0000-0000-000000000003', '{"amount": 150.00, "currency": "EUR", "payment_method": "tokens"}', NULL, '2024-03-11 09:21:00', NULL),

    -- Recent audit logs
    ('a0000019-0000-0000-0000-000000000019', 'user_login', '11111111-1111-1111-1111-111111111111', NULL, NULL, '{"ip_address": "192.168.1.100", "device": "mobile"}', NULL, '2024-10-18 08:00:00', NULL),
    ('a000001a-0000-0000-0000-00000000001a', 'user_login', 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA', NULL, NULL, '{"ip_address": "192.168.1.101", "device": "web"}', NULL, '2024-10-18 09:15:00', NULL),
    ('a000001b-0000-0000-0000-00000000001b', 'dataset_viewed', 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB', 'd1111111-0000-0000-0000-000000000001', NULL, '{"view_duration": "5m", "sections": ["metadata", "quality"]}', NULL, '2024-10-18 10:30:00', NULL),
    ('a000001c-0000-0000-0000-00000000001c', 'consent_given', '33333333-3333-3333-3333-333333333333', 'd5555555-0000-0000-0000-000000000005', NULL, '{"purpose": "Social media research", "scope": "engagement_metrics"}', NULL, '2024-10-18 11:00:00', NULL);
