import type { Habit } from './habit';
import type { TaskList } from './task';

export interface HabitToday extends Habit {
  done: boolean;
}

export interface User {
  name: string;
  email: string;
}

/** O que a API devolve: o retrato completo do app, calculado no servidor. */
export interface AppState {
  user: User;
  /** AAAA-MM-DD no fuso do usuário. */
  today: string;
  /** 0 = domingo ... 6 = sábado. */
  weekday: number;
  totalXp: number;
  habits: HabitToday[];
  lists: TaskList[];
}
