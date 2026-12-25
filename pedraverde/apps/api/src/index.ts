import { appUrl, beginGoogleAccountDeletion, callback, currentUser, login, logout, logoutOtherSessions } from './auth';
import { deleteLocalOrGuestAccount, loginAsGuest, loginWithPassword, recoverWithCode, registerWithPassword, rotateRecoveryCodes } from './local-auth';
import { getProgress } from './progress';
import { todayIn } from './date';
import { fail, type Env } from './env';
import { archiveHabit, createHabit, setDone, updateHabit } from './habits';
import { getAvatar, removeAvatar, setAvatar, setUsername } from './profile';
import { getState } from './state';
import { archiveList, archiveTask, createList, createTask, renameList, setTaskDone, updateTask } from './tasks';
import { parseListName, parseNewHabit, parseNewTask } from './validate';

const readJson = (request: Request): Promise<unknown> => request.json().catch(() => null);

async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const { method } = request;
  const route = `${method} ${pathname}`;

  // Limite por endereço IP, antes de qualquer acesso ao banco.
  const securitySensitive = pathname.startsWith('/api/auth/') ||
    pathname === '/api/security/recovery-codes' ||
    pathname === '/api/account/sessions/revoke' ||
    pathname === '/api/account/delete' ||
    pathname === '/api/account/delete/google';
  const limiter = securitySensitive ? env.LOGIN_LIMIT : env.API_LIMIT;
  const { success } = await limiter.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
  if (!success) return fail(429, 'Muitos pedidos. Espere um minuto e tente de novo.');

  // Rotas abertas: servem justamente para quem ainda não entrou.
  if (route === 'GET /api/health') return Response.json({ ok: true });
  if (route === 'GET /api/auth/login') return login(request, env);
  if (route === 'GET /api/auth/callback') return callback(request, env);

  // Proteção contra CSRF: outro site não pode fazer alterações usando o cookie da pessoa.
  if (method !== 'GET' && request.headers.get('Origin') !== appUrl(request, env)) {
    return fail(403, 'Origem não permitida');
  }
  if (route === 'POST /api/auth/register') return registerWithPassword(request, env, await readJson(request));
  if (route === 'POST /api/auth/login') return loginWithPassword(request, env, await readJson(request));
  if (route === 'POST /api/auth/recover') return recoverWithCode(env, await readJson(request));
  if (route === 'POST /api/auth/guest') return loginAsGuest(request, env);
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
  if (route === 'POST /api/account/sessions/revoke') return logoutOtherSessions(request, env, user.id);
  if (route === 'POST /api/account/delete') {
    return deleteLocalOrGuestAccount(request, env, user.id, await readJson(request));
  }
  if (route === 'POST /api/account/delete/google') {
    return beginGoogleAccountDeletion(request, env, user.id, await readJson(request));
  }
  if (route === 'POST /api/security/recovery-codes') {
    return rotateRecoveryCodes(env, user.id, await readJson(request));
  }
  if (route === 'GET /api/progress') {
    const url = new URL(request.url);
    return getProgress(db, user.id, env.TIMEZONE, url.searchParams.get('from'), url.searchParams.get('to'));
  }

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
    const result = await createHabit(db, user.id, habit, today);
    if (result === 'duplicate') return fail(409, 'Você já tem um hábito ativo com esse nome');
    if (result === 'full') return fail(409, 'Você atingiu o limite de hábitos');
    return state(201);
  }

  if (route === 'POST /api/lists') {
    const name = parseListName(await readJson(request));
    if (!name) return fail(400, 'Nome de lista inválido');
    if (!(await createList(db, user.id, name))) return fail(409, 'Você atingiu o limite de listas');
    return state(201);
  }

  // /api/<recurso>/<id>/<ação opcional>
  const [, resource, id, action = ''] = /^\/api\/(habits|lists|tasks)\/([\w-]+)(?:\/(\w+))?$/.exec(pathname) ?? [];
  if (!id) return fail(404, 'Não encontrado');
  const target = `${method} ${resource}/${action}`;

  if (target === 'DELETE habits/') return stateIf(await archiveHabit(db, user.id, id));
  if (target === 'DELETE lists/') return stateIf(await archiveList(db, user.id, id));
  if (target === 'DELETE tasks/') return stateIf(await archiveTask(db, user.id, id));

  if (target === 'PUT habits/') {
    const habit = parseNewHabit(await readJson(request));
    if (!habit) return fail(400, 'Dados do hábito inválidos');
    const result = await updateHabit(db, user.id, id, habit, today);
    if (result === 'duplicate') return fail(409, 'Você já tem um hábito ativo com esse nome');
    return stateIf(result === 'updated');
  }

  if (target === 'PUT lists/') {
    const name = parseListName(await readJson(request));
    if (!name) return fail(400, 'Nome de lista inválido');
    return stateIf(await renameList(db, user.id, id, name));
  }

  if (target === 'PUT tasks/') {
    const task = parseNewTask(await readJson(request));
    if (!task) return fail(400, 'Dados da tarefa inválidos');
    return stateIf(await updateTask(db, user.id, id, task));
  }

  if (target === 'POST lists/tasks') {
    const task = parseNewTask(await readJson(request));
    if (!task) return fail(400, 'Dados da tarefa inválidos');
    const result = await createTask(db, user.id, id, task);
    if (result === 'full') return fail(409, 'Você atingiu o limite de tarefas');
    return stateIf(result === 'ok');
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
    let response: Response;
    try {
      response = await handle(request, env);
    } catch (error) {
      console.error(error);
      response = fail(500, 'Erro no servidor');
    }
    // Respostas da API são pessoais: nada de cache nem de adivinhar o tipo.
    const secured = new Response(response.body, response);
    secured.headers.set('X-Content-Type-Options', 'nosniff');
    secured.headers.set('Cache-Control', 'private, no-store');
    return secured;
  },
} satisfies ExportedHandler<Env>;
