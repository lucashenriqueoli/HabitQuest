-- Hábitos. Excluir apenas preenche archived_at, para preservar histórico e XP.
CREATE TABLE habits (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  difficulty  TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  color       TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  archived_at TEXT
);

-- Dias de repetição e a partir de quando valem. Mudar os dias = nova linha.
CREATE TABLE habit_schedules (
  habit_id   TEXT NOT NULL REFERENCES habits (id),
  valid_from TEXT NOT NULL,
  days       TEXT NOT NULL, -- JSON, ex.: [1,2,3,4,5] (0 = domingo)
  PRIMARY KEY (habit_id, valid_from)
);

-- Uma linha por hábito por dia. xp é gravado só na primeira marcação.
CREATE TABLE habit_logs (
  habit_id TEXT NOT NULL REFERENCES habits (id),
  date     TEXT NOT NULL,
  done     INTEGER NOT NULL,
  xp       INTEGER NOT NULL,
  PRIMARY KEY (habit_id, date)
);
