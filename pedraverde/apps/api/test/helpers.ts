// Ambiente de teste: a API de verdade, com SQLite em memória no lugar do D1 e um Google falso.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { vi } from 'vitest';
import worker from '../src/index';

export const ORIGIN = 'https://app.test';

function createDatabase() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  // Usa as mesmas migrations da produção, na ordem.
  const folder = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(folder).sort()) sql.exec(readFileSync(new URL(file, folder), 'utf8'));

  // Imita apenas os métodos do D1 que a API usa.
  const statement = (query: string, args: any[] = []): any => ({
    bind: (...values: any[]) => statement(query, values),
    all: async () => ({ results: sql.prepare(query).all(...args) }),
    first: async () => sql.prepare(query).get(...args) ?? null,
    run: async () => ({ meta: { changes: Number(sql.prepare(query).run(...args).changes) } }),
  });
  const db = {
    prepare: (query: string) => statement(query),
    batch: async (statements: any[]) => {
      sql.exec('BEGIN');
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sql };
}

interface Options {
  method?: string;
  body?: unknown;
  cookie?: string;
  origin?: string;
}

/** Cada chamada cria um app novo, com o banco vazio: um teste não interfere no outro. */
export function createApp() {
  const { db, sql } = createDatabase();
  const env = {
    DB: db, TIMEZONE: 'America/Sao_Paulo', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'secret',
    LOGIN_LIMIT: { limit: async () => ({ success: true }) },
    API_LIMIT: { limit: async () => ({ success: true }) },
  };

  const request = (path: string, { method = 'GET', body, cookie = '', origin = ORIGIN }: Options = {}): Promise<Response> =>
    (worker as any).fetch(
      new Request(`${ORIGIN}/api${path}`, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { Cookie: cookie, Origin: origin },
      }),
      env,
    );

  /** Faz o login completo com o Google falso e devolve o cookie da sessão. */
  async function signIn(person: string): Promise<string> {
    const claims = { iss: 'https://accounts.google.com', aud: 'cid', exp: 4e9, sub: person, email: `${person}@x.com` };
    vi.stubGlobal('fetch', async () => Response.json({ id_token: `a.${btoa(JSON.stringify(claims))}.c` }));
    const start = await request('/auth/login');
    const state = new URL(start.headers.get('Location')!).searchParams.get('state');
    const end = await request(`/auth/callback?code=ok&state=${state}`, { cookie: `oauth_state=${state}` });
    return end.headers.getSetCookie().find((c) => c.startsWith('session='))!.split(';')[0]!;
  }

  /** Para o caminho feliz: exige sucesso e devolve o JSON. */
  async function send(cookie: string, method: string, path: string, body?: unknown): Promise<any> {
    const response = await request(path, { method, body, cookie });
    if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}`);
    return response.json();
  }

  return { env, sql, request, signIn, send };
}

export const HABIT = { name: 'Ler', description: '', difficulty: 'easy', color: '', days: [0, 1, 2, 3, 4, 5, 6] };
export const TASK = { name: 'Arrumar', description: '', difficulty: 'veryHard', dueDate: '' };

/** Conta com um hábito, uma lista e uma tarefa. */
export async function createAccount(app: ReturnType<typeof createApp>, person: string) {
  const cookie = await app.signIn(person);
  const habit: string = (await app.send(cookie, 'POST', '/habits', HABIT)).habits[0].id;
  const list: string = (await app.send(cookie, 'POST', '/lists', { name: 'Casa' })).lists[0].id;
  const task: string = (await app.send(cookie, 'POST', `/lists/${list}/tasks`, TASK)).lists[0].tasks[0].id;
  return { cookie, habit, list, task };
}
