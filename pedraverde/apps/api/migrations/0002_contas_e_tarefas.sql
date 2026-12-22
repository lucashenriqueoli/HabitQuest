CREATE TABLE users (
  id         TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE, -- identificador fixo da pessoa no Google
  email      TEXT NOT NULL,
  name       TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Guardamos só o hash do token: vazar o banco não entrega as sessões.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id),
  expires_at TEXT NOT NULL
);

ALTER TABLE habits ADD COLUMN user_id TEXT REFERENCES users (id);
CREATE INDEX habits_user ON habits (user_id);

CREATE TABLE task_lists (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id),
  name        TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX task_lists_user ON task_lists (user_id);

-- xp = 0 até a primeira conclusão; depois não muda mais.
CREATE TABLE tasks (
  id          TEXT PRIMARY KEY,
  list_id     TEXT NOT NULL REFERENCES task_lists (id),
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  difficulty  TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard', 'veryHard')),
  due_date    TEXT NOT NULL DEFAULT '',
  done        INTEGER NOT NULL DEFAULT 0,
  xp          INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX tasks_list ON tasks (list_id);
