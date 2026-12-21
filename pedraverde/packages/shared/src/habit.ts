export type HabitDifficulty = 'easy' | 'medium' | 'hard';

export interface Habit {
  id: string;
  name: string;
  description: string;
  difficulty: HabitDifficulty;
  /** Cor de fundo em hexadecimal; vazio = padrão. */
  color: string;
  /** Dias da semana em que repete (0 = domingo ... 6 = sábado). */
  days: number[];
}
