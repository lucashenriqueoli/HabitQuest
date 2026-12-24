import type { ProgressDay } from '@pedraverde/shared';
import { fail } from './env';
import { todayIn, weekdayOf } from './date';

interface HabitRow {
  id: string;
  name: string;
  created_at: string;
  archived_at: string | null;
}

interface ScheduleRow {
  habit_id: string;
  valid_from: string;
  days: string;
}

const nextDay = (date: string): string => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
};

function validDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/** Progresso é calculado no servidor usando a agenda que valia em cada data. */
export async function getProgress(
  db: D1Database,
  userId: string,
  timeZone: string,
  from: string | null,
  to: string | null,
): Promise<Response> {
  if (!validDate(from) || !validDate(to) || from > to) return fail(400, 'Intervalo de datas inválido');
  if (to > todayIn(timeZone)) return fail(400, 'Não há progresso para datas futuras');

  let totalDays = 0;
  for (let day = from; day <= to; day = nextDay(day)) {
    totalDays++;
    if (totalDays > 62) return fail(400, 'Consulte no máximo 62 dias por vez');
  }

  const [habitResult, scheduleResult, logResult] = await Promise.all([
    db.prepare('SELECT id, name, created_at, archived_at FROM habits WHERE user_id = ?').bind(userId).all<HabitRow>(),
    db.prepare(
      `SELECT s.habit_id, s.valid_from, s.days
         FROM habit_schedules s JOIN habits h ON h.id = s.habit_id
        WHERE h.user_id = ? AND s.valid_from <= ?
        ORDER BY s.valid_from`,
    ).bind(userId, to).all<ScheduleRow>(),
    db.prepare(
      `SELECT l.habit_id, l.date, l.done
         FROM habit_logs l JOIN habits h ON h.id = l.habit_id
        WHERE h.user_id = ? AND l.date BETWEEN ? AND ? AND l.done = 1`,
    ).bind(userId, from, to).all<{ habit_id: string; date: string; done: number }>(),
  ]);

  const habits = habitResult.results;
  const schedules = new Map<string, ScheduleRow[]>();
  for (const schedule of scheduleResult.results) {
    const rows = schedules.get(schedule.habit_id) ?? [];
    rows.push(schedule);
    schedules.set(schedule.habit_id, rows);
  }
  const completed = new Map<string, Set<string>>();
  for (const log of logResult.results) {
    const ids = completed.get(log.date) ?? new Set<string>();
    ids.add(log.habit_id);
    completed.set(log.date, ids);
  }

  const days: ProgressDay[] = [];
  for (let date = from; date <= to; date = nextDay(date)) {
    const weekday = weekdayOf(date);
    const planned: HabitRow[] = [];

    for (const habit of habits) {
      const createdOn = todayIn(timeZone, new Date(habit.created_at));
      const archivedOn = habit.archived_at ? todayIn(timeZone, new Date(habit.archived_at)) : null;
      if (date < createdOn || (archivedOn !== null && date > archivedOn)) continue;

      const validSchedule = (schedules.get(habit.id) ?? []).filter((row) => row.valid_from <= date).at(-1);
      if (!validSchedule) continue;
      let weekdays: unknown;
      try {
        weekdays = JSON.parse(validSchedule.days) as unknown;
      } catch {
        continue;
      }
      if (Array.isArray(weekdays) && weekdays.includes(weekday)) planned.push(habit);
    }

    const doneIds = completed.get(date) ?? new Set<string>();
    const doneHabits = planned.filter((habit) => doneIds.has(habit.id));
    const scheduled = planned.length;
    const done = doneHabits.length;
    days.push({
      date,
      scheduled,
      done,
      complete: scheduled > 0 && done === scheduled,
      percentage: scheduled === 0 ? 0 : Math.round((done / scheduled) * 100),
      habitNames: planned.map((habit) => habit.name),
      doneHabitNames: doneHabits.map((habit) => habit.name),
    });
  }

  return Response.json({ from, to, days });
}
