import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createApp, HABIT, ORIGIN, TASK } from './helpers';

let app: ReturnType<typeof createApp>;
let ana: Awaited<ReturnType<typeof createAccount>>;

beforeEach(async () => {
  app = createApp();
  ana = await createAccount(app, 'ana');
});
afterEach(() => vi.unstubAllGlobals());

describe('acesso entre contas', () => {
  it('não mostra os dados de outra conta', async () => {
    const bia = await app.signIn('bia');
    const state = await app.send(bia, 'GET', '/state');
    expect(state.habits).toEqual([]);
    expect(state.lists).toEqual([]);
    expect(state.totalXp).toBe(0);
  });

  it('não deixa alterar nem excluir o que é de outra conta', async () => {
    const bia = await app.signIn('bia');
    const attempts: [string, string, unknown?][] = [
      ['PUT', `/habits/${ana.habit}/today`, { done: true }],
      ['DELETE', `/habits/${ana.habit}`],
      ['PUT', `/tasks/${ana.task}/done`, { done: true }],
      ['DELETE', `/tasks/${ana.task}`],
      ['POST', `/lists/${ana.list}/tasks`, TASK],
      ['DELETE', `/lists/${ana.list}`],
    ];
    for (const [method, path, body] of attempts) {
      const response = await app.request(path, { method, body, cookie: bia });
      expect(response.status).toBe(404);
    }
    const state = await app.send(ana.cookie, 'GET', '/state');
    expect(state.habits).toHaveLength(1);
    expect(state.lists[0].tasks).toHaveLength(1);
    expect(state.totalXp).toBe(0);
  });

  it('não entrega a foto para outra conta', async () => {
    await app.send(ana.cookie, 'PUT', '/profile/avatar', { data: '/9j/AAAA' });
    const bia = await app.signIn('bia');
    expect((await app.request('/profile/avatar', { cookie: bia })).status).toBe(404);
  });
});

describe('sessão', () => {
  it('recusa quem não entrou ou inventou um cookie', async () => {
    expect((await app.request('/state')).status).toBe(401);
    expect((await app.request('/state', { cookie: 'session=inventado' })).status).toBe(401);
  });

  it('recusa sessão vencida', async () => {
    app.sql.exec("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'");
    expect((await app.request('/state', { cookie: ana.cookie })).status).toBe(401);
  });

  it('recusa sessão encerrada no logout', async () => {
    await app.request('/auth/logout', { method: 'POST', cookie: ana.cookie });
    expect((await app.request('/state', { cookie: ana.cookie })).status).toBe(401);
  });

  it('recusa a volta do Google com state diferente', async () => {
    const response = await app.request('/auth/callback?code=ok&state=a', { cookie: 'oauth_state=b' });
    expect(response.headers.get('Location')).toBe(`${ORIGIN}/?erro=login`);
  });

  it('recusa alteração vinda de outro site', async () => {
    const response = await app.request('/lists', {
      method: 'POST',
      body: { name: 'x' },
      cookie: ana.cookie,
      origin: 'https://outro.test',
    });
    expect(response.status).toBe(403);
  });
});

describe('dados inválidos', () => {
  it('recusa e não grava nada', async () => {
    const attempts: [string, string, unknown][] = [
      ['POST', '/habits', { ...HABIT, name: 'a'.repeat(51) }],
      ['POST', '/habits', { ...HABIT, days: [7] }],
      ['POST', '/lists', { name: '   ' }],
      ['POST', `/lists/${ana.list}/tasks`, { ...TASK, dueDate: '2026-02-31' }],
      ['POST', `/lists/${ana.list}/tasks`, { ...TASK, difficulty: 'impossivel' }],
      ['PUT', `/tasks/${ana.task}/done`, { done: 'sim' }],
      ['PUT', '/profile/username', { username: 'com espaço' }],
      ['PUT', '/profile/avatar', { data: 'não é uma imagem' }],
      ['PUT', '/profile/avatar', { data: `/9j/${'A'.repeat(140_000)}` }],
    ];
    for (const [method, path, body] of attempts) {
      expect((await app.request(path, { method, body, cookie: ana.cookie })).status).toBe(400);
    }
    const state = await app.send(ana.cookie, 'GET', '/state');
    expect(state.habits).toHaveLength(1);
    expect(state.lists).toHaveLength(1);
    expect(state.lists[0].tasks).toHaveLength(1);
    expect(state.user.avatarVersion).toBe('');
  });

  it('não repete nome de usuário, nem mudando maiúsculas', async () => {
    await app.send(ana.cookie, 'PUT', '/profile/username', { username: 'Heroi' });
    const bia = await app.signIn('bia');
    const response = await app.request('/profile/username', { method: 'PUT', body: { username: 'heroi' }, cookie: bia });
    expect(response.status).toBe(409);
  });
});
