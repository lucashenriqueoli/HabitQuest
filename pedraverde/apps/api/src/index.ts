import { appUrl, callback, currentUser, login, logout } from './auth';
import { todayIn } from './date';
import { fail, type Env } from './env';
import { archiveHabit, createHabit, setDone } from './habits';
import { getAvatar, removeAvatar, setAvatar, setUsername } from './profile';
import { getState } from './state';
import { archiveList, archiveTask, createList, createTask, setTaskDone } from './tasks';
import { parseListName, parseNewHabit, parseNewTask } from './validate';

const readJson = (request: Request): Promise<unknown> => request.json().catch(() => null);

async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const { method } = request;
  const route = `${method} ${pathname}`;

  // Rotas abertas: servem justamente para quem ainda não entrou.
  if (route === 'GET /api/health') return Response.json({ ok: true });
  if (route === 'GET /api/auth/login') return login(request, env);
  if (route === 'GET /api/auth/callback') return callback(request, env);

  // Proteção contra CSRF: outro site não pode fazer alterações usando o cookie da pessoa.
  if (method !== 'GET' && request.headers.get('Origin') !== appUrl(request, env)) {
    return fail(403, 'Origem não permitida');
  }
  if (route === 'POST /api/auth/logout') return logout(request, env);

  // Daqui para baixo, só com sessão válida.
  const user = await currentUser(request, env);
  if (!user) return fail(401, 'Faça login');

  const db = env.DB;
  const today = todayIn(env.TIMEZONE);
  // Toda operação devolve o estado atualizado, para o front não precisar adivinhar nada.
  const state = async (status = 200) => Response.json(await getState(db, user, today, env.TIMEZONE), { status });
  const stateIf = async (ok: boolean) => (ok ? state() : fail(404, 'Não encontrado'));

  if (route === 'GET /api/state') return state();

  if (route === 'PUT /api/profile/username') {
    return (await setUsername(db, user.id, await readJson(request))) ?? state();
  }
  if (route === 'GET /api/profile/avatar') return getAvatar(db, user.id);
  if (route === 'PUT /api/profile/avatar') return (await setAvatar(db, user.id, await readJson(request))) ?? state();
  if (route === 'DELETE /api/profile/avatar') {
    await removeAvatar(db, user.id);
    return state();
  }

  if (route === 'POST /api/habits') {
    const habit = parseNewHabit(await readJson(request));
    if (!habit) return fail(400, 'Dados do hábito inválidos');
    await createHabit(db, user.id, habit, today);
    return state(201);
  }

  if (route === 'POST /api/lists') {
    const name = parseListName(await readJson(request));
    if (!name) return fail(400, 'Nome de lista inválido');
    await createList(db, user.id, name);
    return state(201);
  }

  // /api/<recurso>/<id>/<ação opcional>
  const [, resource, id, action = ''] = /^\/api\/(habits|lists|tasks)\/([\w-]+)(?:\/(\w+))?$/.exec(pathname) ?? [];
  if (!id) return fail(404, 'Não encontrado');
  const target = `${method} ${resource}/${action}`;

  if (target === 'DELETE habits/') return stateIf(await archiveHabit(db, user.id, id));
  if (target === 'DELETE lists/') return stateIf(await archiveList(db, user.id, id));
  if (target === 'DELETE tasks/') return stateIf(await archiveTask(db, user.id, id));

  if (target === 'POST lists/tasks') {
    const task = parseNewTask(await readJson(request));
    if (!task) return fail(400, 'Dados da tarefa inválidos');
    return stateIf(await createTask(db, user.id, id, task));
  }

  if (target === 'PUT habits/today' || target === 'PUT tasks/done') {
    const done = ((await readJson(request)) as { done?: unknown } | null)?.done;
    if (typeof done !== 'boolean') return fail(400, 'Informe done: true ou false');
    return stateIf(
      resource === 'habits'
        ? await setDone(db, user.id, id, done, today)
        : await setTaskDone(db, user.id, id, done),
    );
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
