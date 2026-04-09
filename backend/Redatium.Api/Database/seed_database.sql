-- ============================================================================
-- SEED DATABASE SCRIPT
-- ============================================================================
-- This script populates the database with initial/test data.
-- It runs all seed scripts in the correct order.
-- Seed scripts use ON CONFLICT DO NOTHING to prevent duplicate data.
-- Usage: psql -U postgres -d SOLIDUS -f seed_database.sql
-- ============================================================================

\echo '========================================';
\echo 'Seeding database...';
\echo '========================================';

-- Run all seed scripts in order
\i Seeds/01_Roles_Seed.sql
\echo 'Roles seeded';

\i Seeds/02_Users_Seed.sql
\echo 'Users seeded';

\i Seeds/03_UserRoles_Seed.sql
\echo 'UserRoles seeded';

\i Seeds/04_Profiles_Seed.sql
\echo 'Profiles seeded';

\i Seeds/05_UserWallets_Seed.sql
\echo 'UserWallets seeded';

\i Seeds/06_PrivacyPreferences_Seed.sql
\echo 'PrivacyPreferences seeded';

\i Seeds/07_InterfacePreferences_Seed.sql
\echo 'InterfacePreferences seeded';

\i Seeds/08_DataSources_Seed.sql
\echo 'DataSources seeded';

\i Seeds/09_Notifications_Seed.sql
\echo 'Notifications seeded';

\i Seeds/10_Consents_Seed.sql
\echo 'Consents seeded';

\i Seeds/11_MonetizationSettings_Seed.sql
\echo 'MonetizationSettings seeded';

\i Seeds/20_DatasetTypes_Seed.sql
\echo 'DatasetTypes seeded';

\i Seeds/12_Datasets_Seed.sql
\echo 'Datasets seeded';

\i Seeds/13_DatasetFields_Seed.sql
\echo 'DatasetFields seeded';

\i Seeds/14_DatasetQualityScores_Seed.sql
\echo 'DatasetQualityScores seeded';

\i Seeds/15_DatasetFeedbacks_Seed.sql
\echo 'DatasetFeedbacks seeded';

\i Seeds/16_DataTransactions_Seed.sql
\echo 'DataTransactions seeded';

\i Seeds/17_TokenTransactions_Seed.sql
\echo 'TokenTransactions seeded';

\i Seeds/18_DataSharingRequests_Seed.sql
\echo 'DataSharingRequests seeded';

\i Seeds/19_AuditLogs_Seed.sql
\echo 'AuditLogs seeded';

\i Seeds/21_BlockchainSyncState_Seed.sql
\echo 'BlockchainSyncState seeded';

\echo '========================================';
\echo 'Database seeded successfully!';
\echo '========================================';