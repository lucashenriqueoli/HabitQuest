import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_HABITS, MAX_LISTS, MAX_TASKS } from '../src/limits';
import { createAccount, createApp, HABIT, TASK } from './helpers';

afterEach(() => vi.unstubAllGlobals());

/** Enche uma tabela direto no banco, até faltar nada para o teto. */
const fill = (sql: ReturnType<typeof createApp>['sql'], insert: string, total: number) =>
  sql.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${total}) ${insert}`);

describe('limites', () => {
  it('recusa acima do teto de hábitos, listas e tarefas', async () => {
    const app = createApp();
    const { cookie, list } = await createAccount(app, 'ana');
    fill(app.sql, `INSERT INTO habits (id, user_id, name, difficulty, created_at)
      SELECT 'h' || i, (SELECT id FROM users), 'x', 'easy', '' FROM n`, MAX_HABITS - 1);
    fill(app.sql, `INSERT INTO task_lists (id, user_id, name, created_at)
      SELECT 'l' || i, (SELECT id FROM users), 'x', '' FROM n`, MAX_LISTS - 1);
    fill(app.sql, `INSERT INTO tasks (id, list_id, name, difficulty, created_at)
      SELECT 't' || i, '${list}', 'x', 'easy', '' FROM n`, MAX_TASKS - 1);

    const post = async (path: string, body: unknown) => (await app.request(path, { method: 'POST', body, cookie })).status;
    expect(await post('/habits', HABIT)).toBe(409);
    expect(await post('/lists', { name: 'Mais uma' })).toBe(409);
    expect(await post(`/lists/${list}/tasks`, TASK)).toBe(409);
  });

  it('responde 429 quando o limite de requisições estoura', async () => {
    const app = createApp();
    app.env.API_LIMIT = { limit: async () => ({ success: false }) };
    expect((await app.request('/state')).status).toBe(429);
  });
});
