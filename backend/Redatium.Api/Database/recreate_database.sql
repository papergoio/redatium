-- ============================================================================
-- RECREATE DATABASE SCRIPT
-- ============================================================================
-- This script drops all existing tables and recreates them in the correct order.
-- WARNING: This will delete all data in the database!
-- Usage: psql -U postgres -d SOLIDUS -f recreate_database.sql
-- ============================================================================

-- Disable foreign key checks temporarily
SET session_replication_role = replica;

-- Drop all tables in reverse order (to handle foreign key dependencies)
DROP TABLE IF EXISTS "AuditLogs" CASCADE;
DROP TABLE IF EXISTS "DataSharingRequests" CASCADE;
DROP TABLE IF EXISTS "TokenTransactions" CASCADE;
DROP TABLE IF EXISTS "DataTransactions" CASCADE;
DROP TABLE IF EXISTS "DatasetFeedbacks" CASCADE;
DROP TABLE IF EXISTS "DatasetQualityScores" CASCADE;
DROP TABLE IF EXISTS "DatasetFields" CASCADE;
DROP TABLE IF EXISTS "Datasets" CASCADE;
DROP TABLE IF EXISTS "DatasetTypes" CASCADE;
DROP TABLE IF EXISTS "MonetizationSettings" CASCADE;
DROP TABLE IF EXISTS "Consents" CASCADE;
DROP TABLE IF EXISTS "Notifications" CASCADE;
DROP TABLE IF EXISTS "DataSources" CASCADE;
DROP TABLE IF EXISTS "InterfacePreferences" CASCADE;
DROP TABLE IF EXISTS "PrivacyPreferences" CASCADE;
DROP TABLE IF EXISTS "Profiles" CASCADE;
DROP TABLE IF EXISTS "UserWallets" CASCADE;
DROP TABLE IF EXISTS "UserRoles" CASCADE;
DROP TABLE IF EXISTS "Roles" CASCADE;
DROP TABLE IF EXISTS "Users" CASCADE;
DROP TABLE IF EXISTS "BlockchainSyncState" CASCADE;

-- Re-enable foreign key checks
SET session_replication_role = DEFAULT;

\echo '========================================';
\echo 'All tables dropped successfully';
\echo '========================================';

-- Recreate all tables in correct order
\echo 'Creating tables...';

\i Scripts/01_Users.sql
\i Scripts/02_Roles.sql
\i Scripts/03_UserRoles.sql
\i Scripts/04_UserWallets.sql
\i Scripts/05_Profiles.sql
\i Scripts/06_PrivacyPreferences.sql
\i Scripts/07_InterfacePreferences.sql
\i Scripts/08_DataSources.sql
\i Scripts/09_Notifications.sql
\i Scripts/10_Consents.sql
\i Scripts/11_MonetizationSettings.sql
\i Scripts/20_DatasetTypes.sql
\i Scripts/12_Datasets.sql
\i Scripts/13_DatasetFields.sql
\i Scripts/14_DatasetQualityScores.sql
\i Scripts/15_DatasetFeedbacks.sql
\i Scripts/16_DataTransactions.sql
\i Scripts/17_TokenTransactions.sql
\i Scripts/18_DataSharingRequests.sql
\i Scripts/19_AuditLogs.sql
\i Scripts/21_BlockchainSyncState.sql

\echo '========================================';
\echo 'All tables created successfully';
\echo '========================================';
\echo 'Database recreated successfully!';
\echo 'To seed the database, run: psql -U postgres -d SOLIDUS -f seed_database.sql';