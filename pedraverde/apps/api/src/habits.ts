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
}

export async function getHabits(db: D1Database, userId: string, today: string): Promise<HabitToday[]> {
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
        WHERE h.user_id = ?2 AND h.archived_at IS NULL
        ORDER BY h.created_at`,
    )
    .bind(today, userId)
    .all<HabitRecord>();

  return habits.results.map((h) => ({ ...h, days: JSON.parse(h.days) as number[], done: h.done === 1 }));
}

export async function createHabit(db: D1Database, userId: string, habit: Omit<Habit, 'id'>, today: string) {
  const id = crypto.randomUUID();
  // batch = transação: ou grava as duas linhas, ou nenhuma.
  // A contagem e a inserção são um comando só: dois pedidos juntos não furam o teto.
  const [inserted] = await db.batch([
    db
      .prepare(
        `INSERT INTO habits (id, user_id, name, description, difficulty, color, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM habits WHERE user_id = ?2) < ?8`,
      )
      .bind(id, userId, habit.name, habit.description, habit.difficulty, habit.color, new Date().toISOString(), MAX_HABITS),
    db
      .prepare('INSERT INTO habit_schedules (habit_id, valid_from, days) SELECT id, ?, ? FROM habits WHERE id = ?')
      .bind(today, JSON.stringify(habit.days), id),
  ]);
  return (inserted?.meta.changes ?? 0) > 0;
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
