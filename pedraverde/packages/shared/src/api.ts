import type { Habit } from './habit';
import type { TaskList } from './task';

export interface HabitToday extends Habit {
  done: boolean;
}

/** Regra do nome de usuário, usada pelo formulário e conferida de novo pela API. */
export const USERNAME_PATTERN = '[A-Za-z0-9_]{3,20}';

export interface User {
  /** Nome vindo do Google; aparece enquanto não houver username. */
  name: string;
  email: string;
  /** Vazio = ainda não escolhido. */
  username: string;
  /** Muda a cada troca de foto; vazio = sem foto. */
  avatarVersion: string;
  /** AAAA-MM-DD */
  memberSince: string;
}

export interface Stats {
  activeHabits: number;
  habitsDone: number;
  tasksDone: number;
  streak: number;
}

/** O que a API devolve: o retrato completo do app, calculado no servidor. */
export interface AppState {
  user: User;
  stats: Stats;
  /** AAAA-MM-DD no fuso do usuário. */
  today: string;
  /** 0 = domingo ... 6 = sábado. */
  weekday: number;
  totalXp: number;
  habits: HabitToday[];
  lists: TaskList[];
}
