-- Hábitos de teste (opcional). Pode rodar mais de uma vez sem duplicar.
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s1', 'Dormir e acordar no horário', 'Horários iguais ou pouco variados', 'medium', '2026-01-01T00:00:00Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s1', '2026-01-01', '[0,1,2,3,4,5,6]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s2', 'Escovar os dentes', '3 vezes ao dia', 'easy', '2026-01-01T00:00:01Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s2', '2026-01-01', '[0,1,2,3,4,5,6]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s3', 'Passar fio dental', 'Ao menos uma vez ao dia', 'easy', '2026-01-01T00:00:02Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s3', '2026-01-01', '[0,1,2,3,4,5,6]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s4', 'Flexões', '15 de manhã e 15 antes do banho', 'medium', '2026-01-01T00:00:03Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s4', '2026-01-01', '[0,1,2,3,4,5,6]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s5', 'Pular corda', '15 minutos', 'medium', '2026-01-01T00:00:04Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s5', '2026-01-01', '[0,1,2,3,4,5,6]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s6', 'Ler', 'Nem que sejam 2 páginas', 'easy', '2026-01-01T00:00:05Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s6', '2026-01-01', '[0,1,2,3,4,5,6]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s7', 'Estudar Ensino Médio', '2h30', 'hard', '2026-01-01T00:00:06Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s7', '2026-01-01', '[1,2,3,4,5]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s8', 'Estudar técnico', '1h30', 'hard', '2026-01-01T00:00:07Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s8', '2026-01-01', '[1,2,3,4,5]');
INSERT OR IGNORE INTO habits (id, name, description, difficulty, created_at) VALUES ('s9', 'Revisar estudos', 'Ao menos 2 horas', 'hard', '2026-01-01T00:00:08Z');
INSERT OR IGNORE INTO habit_schedules (habit_id, valid_from, days) VALUES ('s9', '2026-01-01', '[0,6]');
