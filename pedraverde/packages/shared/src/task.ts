import type { Difficulty } from './xp';

export interface Task {
  id: string;
  name: string;
  description: string;
  difficulty: Difficulty;
  /** AAAA-MM-DD; vazio = sem dia limite. */
  dueDate: string;
  done: boolean;
}

export type NewTask = Omit<Task, 'id' | 'done'>;

export interface TaskList {
  id: string;
  name: string;
  tasks: Task[];
}
