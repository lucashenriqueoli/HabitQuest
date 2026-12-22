import type { AppState } from '@pedraverde/shared';
import type { SessionUser } from './auth';
import { weekdayOf } from './date';
import { getHabits } from './habits';
import { getLists } from './tasks';

export async function getState(db: D1Database, user: SessionUser, today: string): Promise<AppState> {
  // O XP total é a soma dos registros, inclusive do que já foi excluído.
  const xp = await db
    .prepare(
      `SELECT
         (SELECT COALESCE(SUM(l.xp), 0) FROM habit_logs l
            JOIN habits h ON h.id = l.habit_id WHERE h.user_id = ?1) +
         (SELECT COALESCE(SUM(t.xp), 0) FROM tasks t
            JOIN task_lists tl ON tl.id = t.list_id WHERE tl.user_id = ?1) AS total`,
    )
    .bind(user.id)
    .first<{ total: number }>();

  return {
    user: { name: user.name, email: user.email },
    today,
    weekday: weekdayOf(today),
    totalXp: xp?.total ?? 0,
    habits: await getHabits(db, user.id, today),
    lists: await getLists(db, user.id),
  };
}
