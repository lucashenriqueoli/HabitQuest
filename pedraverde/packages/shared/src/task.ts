import type { Difficulty } from './xp';

export interface Task {
  id: string;
  name: string;
  description: string;
  difficulty: Difficulty;
  /** AAAA-MM-DD; vazio = sem dia limite. */
  dueDate: string;
  done: boolean;
  /** XP já ganho; não volta a zero ao desmarcar ou editar a tarefa. */
  xp: number;
}

export type NewTask = Omit<Task, 'id' | 'done' | 'xp'>;

export interface TaskList {
  id: string;
  name: string;
  tasks: Task[];
}
