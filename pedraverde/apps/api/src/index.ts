import { todayIn } from './date';
import { archiveHabit, createHabit, getState, setDone } from './habits';
import { parseNewHabit } from './validate';

interface Env {
  DB: D1Database;
  TIMEZONE: string;
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const { method } = request;
  const db = env.DB;
  const today = todayIn(env.TIMEZONE);
  // Toda operação devolve o estado atualizado, para o front não precisar adivinhar nada.
  const state = async (status = 200) => Response.json(await getState(db, today), { status });

  if (method === 'GET' && pathname === '/api/health') return Response.json({ ok: true });
  if (method === 'GET' && pathname === '/api/state') return state();

  if (method === 'POST' && pathname === '/api/habits') {
    const habit = parseNewHabit(await request.json().catch(() => null));
    if (!habit) return fail(400, 'Dados do hábito inválidos');
    await createHabit(db, habit, today);
    return state(201);
  }

  const match = /^\/api\/habits\/([\w-]+)(\/today)?$/.exec(pathname);
  const id = match?.[1];
  if (id) {
    if (method === 'DELETE' && !match[2]) {
      return (await archiveHabit(db, id)) ? state() : fail(404, 'Hábito não encontrado');
    }
    if (method === 'PUT' && match[2]) {
      const body = (await request.json().catch(() => null)) as { done?: unknown } | null;
      if (typeof body?.done !== 'boolean') return fail(400, 'Informe done: true ou false');
      return (await setDone(db, id, body.done, today)) ? state() : fail(404, 'Hábito fora da lista de hoje');
    }
  }

  return fail(404, 'Não encontrado');
}

export default {
  async fetch(request, env): Promise<Response> {
    try {
      return await handle(request, env);
    } catch (error) {
      console.error(error);
      return fail(500, 'Erro no servidor');
    }
  },
} satisfies ExportedHandler<Env>;
