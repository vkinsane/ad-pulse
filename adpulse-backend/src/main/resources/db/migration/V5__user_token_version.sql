-- Bumped whenever a user's credentials change. Every JWT carries the version it was issued at,
-- so a reset refuses all older access and refresh tokens: "sign out everywhere" without a denylist.
ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0;
