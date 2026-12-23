ALTER TABLE users ADD COLUMN username TEXT;
-- Nome de usuário único, sem diferenciar maiúsculas de minúsculas.
CREATE UNIQUE INDEX users_username ON users (username COLLATE NOCASE);

-- Foto em tabela separada, para não ser carregada junto com o usuário a cada consulta.
CREATE TABLE avatars (
  user_id    TEXT PRIMARY KEY REFERENCES users (id),
  data       TEXT NOT NULL, -- JPEG em base64, já reduzido pelo navegador
  updated_at TEXT NOT NULL
);
