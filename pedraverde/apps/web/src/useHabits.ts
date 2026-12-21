import { useState } from 'react';
import { XP_BY_DIFFICULTY, levelFromTotalXp, type Habit } from '@pedraverde/shared';
import { SEED_HABITS } from './seed';
import { dateKey } from './lib/date';

interface LogEntry {
  done: boolean;
  /** Já rendeu XP hoje; desmarcar e marcar de novo não rende de novo. */
  xpGiven: boolean;
}
type Log = Record<string, Record<string, LogEntry>>;

export function useHabits() {
  const [habits, setHabits] = useState<Habit[]>(SEED_HABITS);
  const [log, setLog] = useState<Log>({});
  const [totalXp, setTotalXp] = useState(0);
  const today = dateKey(new Date());

  const toggle = (id: string) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit) return;
    const entry = log[today]?.[id] ?? { done: false, xpGiven: false };
    const firstTime = !entry.done && !entry.xpGiven;
    setLog({
      ...log,
      [today]: { ...log[today], [id]: { done: !entry.done, xpGiven: entry.xpGiven || firstTime } },
    });
    if (firstTime) setTotalXp(totalXp + XP_BY_DIFFICULTY[habit.difficulty]);
  };

  const addHabit = (data: Omit<Habit, 'id'>) =>
    setHabits([...habits, { ...data, id: crypto.randomUUID() }]);

  const removeHabit = (id: string) => setHabits(habits.filter((h) => h.id !== id));

  return {
    habits,
    todayLog: log[today] ?? {},
    level: levelFromTotalXp(totalXp),
    toggle,
    addHabit,
    removeHabit,
  };
}
