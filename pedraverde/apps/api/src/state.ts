import type { AppState } from '@pedraverde/shared';
import type { SessionUser } from './auth';
import { streak, todayIn, weekdayOf } from './date';
import { getHabits } from './habits';
import { getLists } from './tasks';
import { ensureGuestUsername } from './identity';

export async function getState(db: D1Database, user: SessionUser, today: string, timeZone: string): Promise<AppState> {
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

  const profile = await db
    .prepare(
      `SELECT u.name, u.email, COALESCE(u.username, '') AS username, u.auth_kind AS authKind,
              u.username_change_used AS usernameChangeUsed,
              COALESCE(a.updated_at, '') AS avatarVersion, u.created_at AS createdAt
         FROM users u LEFT JOIN avatars a ON a.user_id = u.id
        WHERE u.id = ?`,
    )
    .bind(user.id)
    .first<{ name: string; email: string; username: string; authKind: 'google' | 'password' | 'guest'; usernameChangeUsed: number; avatarVersion: string; createdAt: string }>();
  if (!profile) throw new Error('Usuário da sessão não existe');
  if (profile.authKind === 'guest' && !profile.username) {
    profile.username = await ensureGuestUsername(db, user.id);
  }
  const { createdAt, usernameChangeUsed, ...account } = profile;

  // O histórico conta mesmo o que já foi excluído.
  const habitDays = await db
    .prepare(
      `SELECT l.date FROM habit_logs l JOIN habits h ON h.id = l.habit_id
        WHERE h.user_id = ? AND l.done = 1`,
    )
    .bind(user.id)
    .all<{ date: string }>();
  const tasks = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM tasks t JOIN task_lists tl ON tl.id = t.list_id
        WHERE tl.user_id = ? AND t.done = 1`,
    )
    .bind(user.id)
    .first<{ total: number }>();
  const habits = await getHabits(db, user.id, today);

  return {
    user: { ...account, usernameChangeUsed: usernameChangeUsed === 1, memberSince: todayIn(timeZone, new Date(createdAt)) },
    stats: {
      activeHabits: habits.length,
      habitsDone: habitDays.results.length,
      tasksDone: tasks?.total ?? 0,
      streak: streak(habitDays.results.map((r) => r.date), today),
    },
    today,
    weekday: weekdayOf(today),
    totalXp: xp?.total ?? 0,
    habits,
    lists: await getLists(db, user.id),
  };
}
