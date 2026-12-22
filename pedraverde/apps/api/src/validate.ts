import type { Habit, HabitDifficulty } from '@pedraverde/shared';

const DIFFICULTIES: readonly string[] = ['easy', 'medium', 'hard'];

/** Nunca confie no que chega pela rede: confere tudo e devolve null se algo estiver errado. */
export function parseNewHabit(body: unknown): Omit<Habit, 'id'> | null {
  if (typeof body !== 'object' || body === null) return null;
  const { name, description, difficulty, color, days } = body as Record<string, unknown>;

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 50) return null;
  if (typeof description !== 'string' || description.length > 120) return null;
  if (typeof difficulty !== 'string' || !DIFFICULTIES.includes(difficulty)) return null;
  if (typeof color !== 'string' || !/^(#[0-9a-fA-F]{6})?$/.test(color)) return null;
  if (!Array.isArray(days) || days.length === 0) return null;
  if (!days.every((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)) return null;

  return {
    name: name.trim(),
    description: description.trim(),
    difficulty: difficulty as HabitDifficulty,
    color,
    days: [...new Set(days)].sort(),
  };
}
