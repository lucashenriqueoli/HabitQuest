import { XP_BY_DIFFICULTY, type Difficulty, type NewTask, type TaskList } from '@pedraverde/shared';
import { MAX_LISTS, MAX_TASKS } from './limits';

// Toda consulta filtra pelo dono: saber o id de algo alheio não pode dar acesso a ele.
const OWN_LISTS = 'SELECT id FROM task_lists WHERE user_id = ? AND archived_at IS NULL';

interface TaskRecord {
  id: string;
  list_id: string;
  name: string;
  description: string;
  difficulty: Difficulty;
  due_date: string;
  done: number;
  xp: number;
}

export async function getLists(db: D1Database, userId: string): Promise<TaskList[]> {
  const lists = await db
    .prepare('SELECT id, name FROM task_lists WHERE user_id = ? AND archived_at IS NULL ORDER BY created_at')
    .bind(userId)
    .all<{ id: string; name: string }>();
  const tasks = await db
    .prepare(`SELECT * FROM tasks WHERE archived_at IS NULL AND list_id IN (${OWN_LISTS}) ORDER BY created_at`)
    .bind(userId)
    .all<TaskRecord>();

  return lists.results.map((list) => ({
    ...list,
    tasks: tasks.results
      .filter((t) => t.list_id === list.id)
      .map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        difficulty: t.difficulty,
        dueDate: t.due_date,
        done: t.done === 1,
        xp: t.xp,
      })),
  }));
}

export async function createList(db: D1Database, userId: string, name: string) {
  const result = await db
    .prepare(
      `INSERT INTO task_lists (id, user_id, name, created_at)
       SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM task_lists WHERE user_id = ?2) < ?5`,
    )
    .bind(crypto.randomUUID(), userId, name, new Date().toISOString(), MAX_LISTS)
    .run();
  return result.meta.changes > 0;
}

export async function renameList(db: D1Database, userId: string, id: string, name: string): Promise<boolean> {
  const result = await db
    .prepare('UPDATE task_lists SET name = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL')
    .bind(name, id, userId)
    .run();
  return result.meta.changes > 0;
}

export async function archiveList(db: D1Database, userId: string, id: string): Promise<boolean> {
  const result = await db
    .prepare('UPDATE task_lists SET archived_at = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL')
    .bind(new Date().toISOString(), id, userId)
    .run();
  return result.meta.changes > 0;
}

export async function createTask(
  db: D1Database,
  userId: string,
  listId: string,
  task: NewTask,
): Promise<'ok' | 'not-found' | 'full'> {
  // INSERT ... SELECT: só insere se a lista for da pessoa.
  const result = await db
    .prepare(
      `INSERT INTO tasks (id, list_id, name, description, difficulty, due_date, created_at)
       SELECT ?, id, ?, ?, ?, ?, ? FROM task_lists WHERE id = ? AND user_id = ? AND archived_at IS NULL
          AND (SELECT COUNT(*) FROM tasks t JOIN task_lists tl ON tl.id = t.list_id WHERE tl.user_id = ?) < ?`,
    )
    .bind(
      crypto.randomUUID(),
      task.name,
      task.description,
      task.difficulty,
      task.dueDate,
      new Date().toISOString(),
      listId,
      userId,
      userId,
      MAX_TASKS,
    )
    .run();
  if (result.meta.changes > 0) return 'ok';
  const list = await db.prepare(`${OWN_LISTS} AND id = ?`).bind(userId, listId).first();
  return list ? 'full' : 'not-found';
}

/** Atualiza apenas os campos editáveis: done e xp ficam intocados. */
export async function updateTask(db: D1Database, userId: string, id: string, task: NewTask): Promise<boolean> {
  const result = await db.prepare(
    `UPDATE tasks SET name = ?, description = ?, difficulty = ?, due_date = ?
      WHERE id = ? AND archived_at IS NULL AND list_id IN (${OWN_LISTS})`,
  ).bind(task.name, task.description, task.difficulty, task.dueDate, id, userId).run();
  return result.meta.changes > 0;
}

export async function archiveTask(db: D1Database, userId: string, id: string): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE tasks SET archived_at = ? WHERE id = ? AND archived_at IS NULL AND list_id IN (${OWN_LISTS})`)
    .bind(new Date().toISOString(), id, userId)
    .run();
  return result.meta.changes > 0;
}

export async function setTaskDone(db: D1Database, userId: string, id: string, done: boolean): Promise<boolean> {
  const task = await db
    .prepare(`SELECT difficulty FROM tasks WHERE id = ? AND archived_at IS NULL AND list_id IN (${OWN_LISTS})`)
    .bind(id, userId)
    .first<{ difficulty: Difficulty }>();
  if (!task) return false;

  // O XP só é gravado enquanto ainda vale 0, ou seja, na primeira conclusão.
  await db
    .prepare('UPDATE tasks SET done = ?1, xp = CASE WHEN ?1 = 1 AND xp = 0 THEN ?2 ELSE xp END WHERE id = ?3')
    .bind(done ? 1 : 0, XP_BY_DIFFICULTY[task.difficulty], id)
    .run();
  return true;
}
