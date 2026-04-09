-- Create UserRoles table
CREATE TABLE IF NOT EXISTS "UserRoles" (
    "Id" UUID PRIMARY KEY,
    "UserId" UUID NOT NULL,
    "RoleId" UUID NOT NULL,
    "Created" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Changed" TIMESTAMP NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_userroles_userid ON "UserRoles"("UserId");
CREATE INDEX IF NOT EXISTS idx_userroles_roleid ON "UserRoles"("RoleId");
CREATE UNIQUE INDEX IF NOT EXISTS idx_userroles_userid_roleid ON "UserRoles"("UserId", "RoleId");
