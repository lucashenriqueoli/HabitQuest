import type { Habit } from './habit';

export interface HabitToday extends Habit {
  done: boolean;
}

/** O que a API devolve: o retrato completo da tela Hoje, calculado no servidor. */
export interface AppState {
  /** AAAA-MM-DD no fuso do usuário. */
  today: string;
  /** 0 = domingo ... 6 = sábado. */
  weekday: number;
  totalXp: number;
  habits: HabitToday[];
}
