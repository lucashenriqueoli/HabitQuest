ALTER TABLE users ADD COLUMN username_change_used INTEGER NOT NULL DEFAULT 0
  CHECK (username_change_used IN (0, 1));
