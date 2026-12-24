-- Guardamos apenas hashes de códigos de recuperação; o código em claro só é mostrado uma vez.
CREATE TABLE recovery_codes (
  code_hash TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL,
  used_at   TEXT,
  use_token TEXT UNIQUE
);
CREATE INDEX recovery_codes_user ON recovery_codes (user_id, used_at);
