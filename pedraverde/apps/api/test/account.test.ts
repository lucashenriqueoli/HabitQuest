import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createApp, HABIT, ORIGIN, TASK } from './helpers';

const PASSWORD = 'uma senha bem longa!';
const cookieFrom = (response: Response, name: string) =>
  response.headers.getSetCookie().find((value) => value.startsWith(`${name}=`))?.split(';')[0] ?? '';
const signup = (app: ReturnType<typeof createApp>, username: string) =>
  app.request('/auth/register', { method: 'POST', body: { username, password: PASSWORD } });
const login = (app: ReturnType<typeof createApp>, username: string, password = PASSWORD) =>
  app.request('/auth/login', { method: 'POST', body: { username, password } });
const tokenWith = (claims: Record<string, unknown>) => `a.${btoa(JSON.stringify(claims))}.c`;

function stubGoogleToken(claims: Record<string, unknown>) {
  vi.stubGlobal('fetch', async () => Response.json({ id_token: tokenWith(claims) }));
}

async function startGoogleDeletion(app: ReturnType<typeof createApp>, cookie: string) {
  const response = await app.request('/account/delete/google', {
    method: 'POST',
    cookie,
    body: { confirmation: 'APAGAR' },
  });
  expect(response.status).toBe(200);
  const result = await response.json() as { authorizationUrl: string };
  const url = new URL(result.authorizationUrl);
  const state = url.searchParams.get('state')!;
  const stateCookie = response.headers.getSetCookie()
    .find((value) => value.startsWith('account_delete_state='))!.split(';')[0]!;
  return { url, state, stateCookie };
}

const googleClaims = (sub: string, overrides: Record<string, unknown> = {}) => ({
  iss: 'https://accounts.google.com',
  aud: 'cid',
  exp: Math.floor(Date.now() / 1000) + 3600,
  sub,
  email: `${sub}@x.com`,
  auth_time: Math.floor(Date.now() / 1000),
  ...overrides,
});

afterEach(() => vi.unstubAllGlobals());

describe('encerrar outras sessões', () => {
  it('mantém a sessão atual e as contas de outras pessoas', async () => {
    const app = createApp();
    const first = await app.signIn('ana');
    const current = await app.signIn('ana');
    const bia = await app.signIn('bia');

    const response = await app.request('/account/sessions/revoke', { method: 'POST', cookie: current });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, endedSessions: 1 });

    expect((await app.request('/state', { cookie: first })).status).toBe(401);
    expect((await app.request('/state', { cookie: current })).status).toBe(200);
    expect((await app.request('/state', { cookie: bia })).status).toBe(200);
  });

  it('exige sessão e origem do app', async () => {
    const app = createApp();
    const cookie = await app.signIn('ana');
    expect((await app.request('/account/sessions/revoke', { method: 'POST' })).status).toBe(401);
    expect((await app.request('/account/sessions/revoke', {
      method: 'POST',
      cookie,
      origin: 'https://outro.test',
    })).status).toBe(403);
    expect((await app.request('/state', { cookie })).status).toBe(200);
  });
});

describe('excluir conta local', () => {
  it('exige confirmação e senha atual, apaga todos os dados e encerra as sessões', async () => {
    const app = createApp();
    const created = await signup(app, 'apagar_local');
    expect(created.status).toBe(201);
    const { recoveryCodes } = await created.json() as { recoveryCodes: string[] };
    const cookie = cookieFrom(created, 'session');
    const secondSession = cookieFrom(await login(app, 'apagar_local'), 'session');

    const habitId: string = (await app.send(cookie, 'POST', '/habits', HABIT)).habits[0].id;
    await app.send(cookie, 'PUT', `/habits/${habitId}/today`, { done: true });
    const listId: string = (await app.send(cookie, 'POST', '/lists', { name: 'Casa' })).lists[0].id;
    await app.send(cookie, 'POST', `/lists/${listId}/tasks`, TASK);
    await app.send(cookie, 'PUT', '/profile/avatar', { data: '/9j/AAAA' });

    const bia = await createAccount(app, 'bia');
    const userId = (app.sql.prepare('SELECT id FROM users WHERE username = ?').get('apagar_local') as { id: string }).id;

    for (const body of [
      { confirmation: 'apagar', password: PASSWORD },
      { confirmation: 'APAGAR', password: 'senha errada e longa!' },
      { confirmation: 'APAGAR' },
    ]) {
      const attempt = await app.request('/account/delete', { method: 'POST', body, cookie });
      expect([400, 401]).toContain(attempt.status);
    }
    expect((await app.request('/state', { cookie })).status).toBe(200);

    const deleted = await app.request('/account/delete', {
      method: 'POST',
      body: { confirmation: 'APAGAR', password: PASSWORD },
      cookie,
    });
    expect(deleted.status).toBe(204);
    expect(deleted.headers.getSetCookie().some((value) => value.startsWith('session=;'))).toBe(true);

    expect((await app.request('/state', { cookie })).status).toBe(401);
    expect((await app.request('/state', { cookie: secondSession })).status).toBe(401);
    expect((await login(app, 'apagar_local')).status).toBe(401);
    expect((await app.request('/auth/recover', {
      method: 'POST',
      body: { code: recoveryCodes[0], newPassword: 'uma senha nova e longa!' },
    })).status).toBe(401);

    const countForUser = (table: string) => Number((
      app.sql.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE user_id = ?`).get(userId) as { total: number }
    ).total);
    const countChildren = (table: string, parent: string, parentTable: string) => Number((
      app.sql.prepare(
        `SELECT COUNT(*) AS total FROM ${table} WHERE ${parent} IN (SELECT id FROM ${parentTable} WHERE user_id = ?)`,
      ).get(userId) as { total: number }
    ).total);
    expect((app.sql.prepare('SELECT COUNT(*) AS total FROM users WHERE id = ?').get(userId) as { total: number }).total).toBe(0);
    expect(countForUser('local_credentials')).toBe(0);
    expect(countForUser('recovery_code_entries')).toBe(0);
    expect(countForUser('sessions')).toBe(0);
    expect(countForUser('guest_devices')).toBe(0);
    expect(countForUser('avatars')).toBe(0);
    expect(countForUser('habits')).toBe(0);
    expect(countChildren('habit_schedules', 'habit_id', 'habits')).toBe(0);
    expect(countChildren('habit_logs', 'habit_id', 'habits')).toBe(0);
    expect(countForUser('task_lists')).toBe(0);
    expect(countChildren('tasks', 'list_id', 'task_lists')).toBe(0);

    const biaState = await app.send(bia.cookie, 'GET', '/state');
    expect(biaState.habits).toHaveLength(1);
    expect(biaState.lists[0].tasks).toHaveLength(1);
  });

  it('exige sessão e origem do app', async () => {
    const app = createApp();
    const created = await signup(app, 'protegida');
    const cookie = cookieFrom(created, 'session');
    const body = { confirmation: 'APAGAR', password: PASSWORD };
    expect((await app.request('/account/delete', { method: 'POST', body })).status).toBe(401);
    expect((await app.request('/account/delete', {
      method: 'POST',
      body,
      cookie,
      origin: 'https://outro.test',
    })).status).toBe(403);
    expect((await app.request('/state', { cookie })).status).toBe(200);
  });
});

describe('excluir conta convidada', () => {
  it('apaga a conta e o aparelho convidado sem exigir senha', async () => {
    const app = createApp();
    const created = await app.request('/auth/guest', { method: 'POST' });
    expect(created.status).toBe(201);
    const cookie = cookieFrom(created, 'session');
    const deviceCookie = cookieFrom(created, 'guest_device');
    await app.send(cookie, 'POST', '/habits', HABIT);

    const deleted = await app.request('/account/delete', {
      method: 'POST',
      cookie,
      body: { confirmation: 'APAGAR' },
    });
    expect(deleted.status).toBe(204);
    const cleared = deleted.headers.getSetCookie();
    expect(cleared.some((value) => value.startsWith('session=;'))).toBe(true);
    expect(cleared.some((value) => value.startsWith('guest_device=;'))).toBe(true);
    expect(deviceCookie).not.toBe('');

    expect((await app.request('/state', { cookie })).status).toBe(401);
    expect((app.sql.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number }).total).toBe(0);
    expect((app.sql.prepare('SELECT COUNT(*) AS total FROM guest_devices').get() as { total: number }).total).toBe(0);
    expect((app.sql.prepare('SELECT COUNT(*) AS total FROM habits').get() as { total: number }).total).toBe(0);
  });
});

describe('excluir conta Google', () => {
  it('não aceita o endpoint de senha/convite e exige confirmação no início do fluxo Google', async () => {
    const app = createApp();
    const cookie = await app.signIn('google');
    expect((await app.request('/account/delete', {
      method: 'POST',
      cookie,
      body: { confirmation: 'APAGAR' },
    })).status).toBe(409);
    expect((await app.request('/account/delete/google', {
      method: 'POST',
      body: { confirmation: 'APAGAR' },
    })).status).toBe(401);
    expect((await app.request('/account/delete/google', {
      method: 'POST',
      cookie,
      body: {},
    })).status).toBe(400);
    expect((await app.request('/account/delete/google', {
      method: 'POST',
      cookie,
      body: { confirmation: 'APAGAR' },
      origin: 'https://outro.test',
    })).status).toBe(403);
  });

  it('pede ao Google uma autenticação recente antes de apagar os dados', async () => {
    const app = createApp();
    const cookie = await app.signIn('google');
    const userId = (app.sql.prepare("SELECT id FROM users WHERE google_sub = 'google'").get() as { id: string }).id;
    const { url, state, stateCookie } = await startGoogleDeletion(app, cookie);

    expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('state')).toBe(state);
    expect(state.startsWith(`${userId}.`)).toBe(true);
    expect(url.searchParams.get('prompt')).toBe('select_account');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/callback`);
    expect(JSON.parse(url.searchParams.get('claims')!)).toEqual({
      id_token: { auth_time: { essential: true } },
    });
    expect(stateCookie).toBe(`account_delete_state=${state}`);

    const bia = await app.signIn('bia');
    stubGoogleToken(googleClaims('google'));
    const completed = await app.request(
      `/auth/callback?code=ok&state=${encodeURIComponent(state)}`,
      { cookie: `${cookie}; ${stateCookie}` },
    );
    expect(completed.status).toBe(302);
    expect(completed.headers.get('Location')).toBe(`${ORIGIN}/?conta=excluida`);
    const cleared = completed.headers.getSetCookie();
    expect(cleared.some((value) => value.startsWith('session=;'))).toBe(true);
    expect(cleared.some((value) => value.startsWith('account_delete_state=;'))).toBe(true);
    expect((await app.request('/state', { cookie })).status).toBe(401);
    expect((app.sql.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number }).total).toBe(1);
    expect((await app.request('/state', { cookie: bia })).status).toBe(200);
  });

  it('falha fechado se o Google não comprovar autenticação recente da mesma conta', async () => {
    const cases: Array<[string, (claims: Record<string, unknown>) => Record<string, unknown>]> = [
      ['sem auth_time', (claims) => {
        delete claims.auth_time;
        return claims;
      }],
      ['auth_time antigo', (claims) => ({ ...claims, auth_time: Math.floor(Date.now() / 1000) - 600 })],
      ['outra conta Google', (claims) => ({ ...claims, sub: 'outra' })],
      ['audiência errada', (claims) => ({ ...claims, aud: 'outro' })],
      ['token vencido', (claims) => ({ ...claims, exp: Math.floor(Date.now() / 1000) - 10 })],
    ];

    for (const [name, change] of cases) {
      const app = createApp();
      const cookie = await app.signIn('google');
      const { state, stateCookie } = await startGoogleDeletion(app, cookie);
      stubGoogleToken(change(googleClaims('google')));
      const response = await app.request(
        `/auth/callback?code=ok&state=${encodeURIComponent(state)}`,
        { cookie: `${cookie}; ${stateCookie}` },
      );
      expect(response.headers.get('Location'), name).toBe(`${ORIGIN}/?tab=settings&erro=delete-google-reauth`);
      expect((await app.request('/state', { cookie })).status, name).toBe(200);
      expect((app.sql.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number }).total, name).toBe(1);
    }
  });

  it('mantém a conta ao cancelar, ao errar o state ou ao usar a sessão de outra pessoa', async () => {
    const app = createApp();
    const cookie = await app.signIn('google');

    const first = await startGoogleDeletion(app, cookie);
    const cancelled = await app.request(
      `/auth/callback?error=access_denied&state=${encodeURIComponent(first.state)}`,
      { cookie: `${cookie}; ${first.stateCookie}` },
    );
    expect(cancelled.headers.get('Location')).toBe(`${ORIGIN}/?tab=settings&erro=delete-cancelled`);
    expect((await app.request('/state', { cookie })).status).toBe(200);

    const second = await startGoogleDeletion(app, cookie);
    stubGoogleToken(googleClaims('google'));
    const wrongState = await app.request('/auth/callback?code=ok&state=inventado', {
      cookie: `${cookie}; ${second.stateCookie}`,
    });
    expect(wrongState.headers.get('Location')).toBe(`${ORIGIN}/?erro=login`);
    expect((await app.request('/state', { cookie })).status).toBe(200);

    const third = await startGoogleDeletion(app, cookie);
    const bia = await app.signIn('bia');
    stubGoogleToken(googleClaims('google'));
    const otherSession = await app.request(
      `/auth/callback?code=ok&state=${encodeURIComponent(third.state)}`,
      { cookie: `${bia}; ${third.stateCookie}` },
    );
    expect(otherSession.headers.get('Location')).toBe(`${ORIGIN}/?tab=settings&erro=delete-google-reauth`);
    expect((await app.request('/state', { cookie })).status).toBe(200);
    expect((await app.request('/state', { cookie: bia })).status).toBe(200);
  });
});
