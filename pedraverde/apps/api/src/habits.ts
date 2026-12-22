import { XP_BY_DIFFICULTY, type AppState, type Habit, type HabitDifficulty } from '@pedraverde/shared';
import { weekdayOf } from './date';

interface HabitRecord {
  id: string;
  name: string;
  description: string;
  difficulty: HabitDifficulty;
  color: string;
  days: string;
  done: number;
}

export async function getState(db: D1Database, today: string): Promise<AppState> {
  // Para cada hábito, pega a agenda mais recente que já vale hoje.
  const habits = await db
    .prepare(
      `SELECT h.id, h.name, h.description, h.difficulty, h.color, s.days,
              COALESCE(l.done, 0) AS done
         FROM habits h
         JOIN habit_schedules s ON s.habit_id = h.id AND s.valid_from = (
                SELECT MAX(valid_from) FROM habit_schedules
                 WHERE habit_id = h.id AND valid_from <= ?1)
         LEFT JOIN habit_logs l ON l.habit_id = h.id AND l.date = ?1
        WHERE h.archived_at IS NULL
        ORDER BY h.created_at`,
    )
    .bind(today)
    .all<HabitRecord>();

  // O XP total é a soma do registro, inclusive de hábitos já excluídos.
  const xp = await db.prepare('SELECT COALESCE(SUM(xp), 0) AS total FROM habit_logs').first<{ total: number }>();

  return {
    today,
    weekday: weekdayOf(today),
    totalXp: xp?.total ?? 0,
    habits: habits.results.map((h) => ({ ...h, days: JSON.parse(h.days) as number[], done: h.done === 1 })),
  };
}

export async function createHabit(db: D1Database, habit: Omit<Habit, 'id'>, today: string) {
  const id = crypto.randomUUID();
  // batch = transação: ou grava as duas linhas, ou nenhuma.
  await db.batch([
    db
      .prepare('INSERT INTO habits (id, name, description, difficulty, color, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, habit.name, habit.description, habit.difficulty, habit.color, new Date().toISOString()),
    db
      .prepare('INSERT INTO habit_schedules (habit_id, valid_from, days) VALUES (?, ?, ?)')
      .bind(id, today, JSON.stringify(habit.days)),
  ]);
}

/** Devolve false se o hábito não existe. */
export async function archiveHabit(db: D1Database, id: string): Promise<boolean> {
  const result = await db
    .prepare('UPDATE habits SET archived_at = ? WHERE id = ? AND archived_at IS NULL')
    .bind(new Date().toISOString(), id)
    .run();
  return result.meta.changes > 0;
}

/** Marca ou desmarca o hábito no dia. Devolve false se ele não está na lista de hoje. */
export async function setDone(db: D1Database, id: string, done: boolean, today: string): Promise<boolean> {
  const state = await getState(db, today);
  const habit = state.habits.find((h) => h.id === id);
  if (!habit || !habit.days.includes(state.weekday)) return false;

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
