import { XP_BY_DIFFICULTY, type Habit, type HabitToday, type HabitDifficulty } from '@pedraverde/shared';
import { weekdayOf } from './date';
import { MAX_HABITS } from './limits';

interface HabitRecord {
  id: string;
  name: string;
  description: string;
  difficulty: HabitDifficulty;
  color: string;
  days: string;
  done: number;
  xp: number;
}

const normalizeName = (name: string): string =>
  name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

export async function hasDuplicateHabitName(
  db: D1Database,
  userId: string,
  name: string,
  excludeId?: string,
): Promise<boolean> {
  const records = await db.prepare(
    `SELECT id, name FROM habits
      WHERE user_id = ? AND archived_at IS NULL AND (? IS NULL OR id <> ?)`,
  ).bind(userId, excludeId ?? null, excludeId ?? null).all<{ id: string; name: string }>();
  const key = normalizeName(name);
  return records.results.some((habit) => normalizeName(habit.name) === key);
}

export async function getHabits(db: D1Database, userId: string, today: string): Promise<HabitToday[]> {
  // Para cada hábito, pega a agenda mais recente que já vale hoje.
  const habits = await db
    .prepare(
      `SELECT h.id, h.name, h.description, h.difficulty, h.color, s.days,
              COALESCE(l.done, 0) AS done, COALESCE(l.xp, 0) AS xp
         FROM habits h
         JOIN habit_schedules s ON s.habit_id = h.id AND s.valid_from = (
                SELECT MAX(valid_from) FROM habit_schedules
                 WHERE habit_id = h.id AND valid_from <= ?1)
         LEFT JOIN habit_logs l ON l.habit_id = h.id AND l.date = ?1
        WHERE h.user_id = ?2 AND h.archived_at IS NULL
        ORDER BY h.created_at`,
    )
    .bind(today, userId)
    .all<HabitRecord>();

  return habits.results.map((h) => ({ ...h, days: JSON.parse(h.days) as number[], done: h.done === 1 }));
}

export async function createHabit(
  db: D1Database,
  userId: string,
  habit: Omit<Habit, 'id'>,
  today: string,
): Promise<'created' | 'full' | 'duplicate'> {
  if (await hasDuplicateHabitName(db, userId, habit.name)) return 'duplicate';
  const id = crypto.randomUUID();
  // A checagem no INSERT também fecha a janela de corrida para nomes iguais.
  const [inserted] = await db.batch([
    db.prepare(
      `INSERT INTO habits (id, user_id, name, description, difficulty, color, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
        WHERE (SELECT COUNT(*) FROM habits WHERE user_id = ?2) < ?8
          AND NOT EXISTS (
            SELECT 1 FROM habits h WHERE h.user_id = ?2 AND h.archived_at IS NULL
              AND lower(trim(h.name)) = lower(trim(?3))
          )`,
    ).bind(id, userId, habit.name, habit.description, habit.difficulty, habit.color, new Date().toISOString(), MAX_HABITS),
    db.prepare('INSERT INTO habit_schedules (habit_id, valid_from, days) SELECT id, ?, ? FROM habits WHERE id = ?')
      .bind(today, JSON.stringify(habit.days), id),
  ]);
  if ((inserted?.meta.changes ?? 0) > 0) return 'created';
  if (await hasDuplicateHabitName(db, userId, habit.name)) return 'duplicate';
  return 'full';
}

/** Atualiza dados do hábito sem alterar logs/XP; a agenda nova vale a partir de hoje. */
export async function updateHabit(
  db: D1Database,
  userId: string,
  id: string,
  habit: Omit<Habit, 'id'>,
  today: string,
): Promise<'updated' | 'not-found' | 'duplicate'> {
  const current = await db.prepare(
    `SELECT s.days FROM habits h
       JOIN habit_schedules s ON s.habit_id = h.id AND s.valid_from = (
         SELECT MAX(valid_from) FROM habit_schedules WHERE habit_id = h.id AND valid_from <= ?
       )
      WHERE h.id = ? AND h.user_id = ? AND h.archived_at IS NULL`,
  ).bind(today, id, userId).first<{ days: string }>();
  if (!current) return 'not-found';
  if (await hasDuplicateHabitName(db, userId, habit.name, id)) return 'duplicate';

  const existingDays = JSON.parse(current.days) as number[];
  const scheduleChanged = JSON.stringify(existingDays) !== JSON.stringify(habit.days);
  const updateSql = `UPDATE habits
        SET name = ?1, description = ?2, difficulty = ?3, color = ?4
      WHERE id = ?5 AND user_id = ?6 AND archived_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM habits other WHERE other.user_id = ?6 AND other.archived_at IS NULL
            AND other.id <> ?5 AND lower(trim(other.name)) = lower(trim(?1))
        )`;
  const statements = [db.prepare(updateSql).bind(habit.name, habit.description, habit.difficulty, habit.color, id, userId)];

  if (scheduleChanged) {
    statements.push(db.prepare(
      `INSERT INTO habit_schedules (habit_id, valid_from, days)
       SELECT h.id, ?1, ?2 FROM habits h
        WHERE h.id = ?3 AND h.user_id = ?4 AND h.archived_at IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM habits other WHERE other.user_id = ?4 AND other.archived_at IS NULL
              AND other.id <> ?3 AND lower(trim(other.name)) = lower(trim(?5))
          )
       ON CONFLICT (habit_id, valid_from) DO UPDATE SET days = excluded.days`,
    ).bind(today, JSON.stringify(habit.days), id, userId, habit.name));
  }

  const [updated] = await db.batch(statements);
  if ((updated?.meta.changes ?? 0) > 0) return 'updated';
  if (await hasDuplicateHabitName(db, userId, habit.name, id)) return 'duplicate';
  return 'not-found';
}

/** Devolve false se o hábito não existe. */
export async function archiveHabit(db: D1Database, userId: string, id: string): Promise<boolean> {
  const result = await db
    .prepare('UPDATE habits SET archived_at = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL')
    .bind(new Date().toISOString(), id, userId)
    .run();
  return result.meta.changes > 0;
}

/** Marca ou desmarca o hábito no dia. Devolve false se ele não está na lista de hoje. */
export async function setDone(db: D1Database, userId: string, id: string, done: boolean, today: string): Promise<boolean> {
  const habit = (await getHabits(db, userId, today)).find((h) => h.id === id);
  if (!habit || !habit.days.includes(weekdayOf(today))) return false;

  if (done) {
    // A linha só é criada na primeira marcação do dia; depois o xp dela não muda.
    await db
      .prepare(
        `INSERT INTO habit_logs (habit_id, date, done, xp) VALUES (?, ?, 1, ?)
         ON CONFLICT (habit_id, date) DO UPDATE SET done = 1`,
      )
      .bind(id, today, XP_BY_DIFFICULTY[habit.difficulty])
      .run();
  } else {
    await db.prepare('UPDATE habit_logs SET done = 0 WHERE habit_id = ? AND date = ?').bind(id, today).run();
  }
  return true;
}
