ALTER TABLE users ADD COLUMN auth_kind TEXT NOT NULL DEFAULT 'google'
  CHECK (auth_kind IN ('google', 'password', 'guest'));

-- Senhas nunca são guardadas em texto puro; o hash usa salt e PBKDF2.
CREATE TABLE local_credentials (
  user_id       TEXT PRIMARY KEY REFERENCES users (id),
  username      TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  iterations    INTEGER NOT NULL
);

-- O token persistente do aparelho só é guardado como hash no banco.
CREATE TABLE guest_devices (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL UNIQUE REFERENCES users (id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX guest_devices_expiry ON guest_devices (expires_at);
