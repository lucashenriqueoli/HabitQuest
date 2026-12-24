import type { Habit } from './habit';
import type { TaskList } from './task';

export interface HabitToday extends Habit {
  done: boolean;
  /** XP já recebido por este hábito hoje; pode continuar positivo se foi desmarcado. */
  xp: number;
}

/** Regra do nome de usuário, usada pelo formulário e conferida de novo pela API. */
export const USERNAME_PATTERN = '[A-Za-z0-9_]{3,20}';

export interface User {
  /** Nome vindo do Google; aparece enquanto não houver username. */
  name: string;
  email: string;
  /** Vazio temporário apenas enquanto uma conta Google escolhe o username inicial. */
  username: string;
  /** Indica se a única alteração pós-cadastro já foi usada. */
  usernameChangeUsed: boolean;
  /** Método usado para entrar; guest é uma conta temporária vinculada ao aparelho/navegador. */
  authKind: 'google' | 'password' | 'guest';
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

/** Resumo dos hábitos previstos e concluídos em uma data local do usuário. */
export interface ProgressDay {
  /** AAAA-MM-DD no fuso do usuário. */
  date: string;
  scheduled: number;
  done: number;
  complete: boolean;
  percentage: number;
  habitNames: string[];
  doneHabitNames: string[];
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
