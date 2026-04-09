-- Seed data for Roles table
-- Insert default roles: EndUser, Consumer, Operator, Regulator

INSERT INTO "Roles" ("Id", "Name", "Description", "Created", "Changed")
VALUES
    ('11111111-1111-1111-1111-111111111111', 'EndUser', 'Standard end user role with basic permissions', CURRENT_TIMESTAMP, NULL),
    ('22222222-2222-2222-2222-222222222222', 'Consumer', 'Consumer role for accessing and purchasing data', CURRENT_TIMESTAMP, NULL),
    ('33333333-3333-3333-3333-333333333333', 'Operator', 'Operator role for managing platform operations', CURRENT_TIMESTAMP, NULL),
    ('44444444-4444-4444-4444-444444444444', 'Regulator', 'Regulator role for oversight and compliance', CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("Name") DO NOTHING;
