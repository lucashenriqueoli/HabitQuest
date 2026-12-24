-- A migration 0006 já estava registrada em produção sem code_hash; manter essa tabela intacta.
-- Esta tabela corrigida passa a guardar hashes de códigos, nunca os códigos em claro.
CREATE TABLE recovery_code_entries (
  code_hash TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL,
  used_at   TEXT,
  use_token TEXT UNIQUE
);
CREATE INDEX recovery_code_entries_user ON recovery_code_entries (user_id, used_at);
