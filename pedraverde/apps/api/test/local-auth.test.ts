import { describe, expect, it } from 'vitest';
import { createApp } from './helpers';

const body = (username: string, password: string) => ({ username, password });
const setCookie = (response: Response, name: string) =>
  response.headers.getSetCookie().find((value) => value.startsWith(`${name}=`))?.split(';')[0] ?? '';

describe('autenticação com username e convidado', () => {
  it('cria uma conta com senha e permite entrar novamente', async () => {
    const app = createApp();
    const created = await app.request('/auth/register', { method: 'POST', body: body('Aventureira_1', 'uma senha bem longa!') });
    expect(created.status).toBe(201);
    const login = await app.request('/auth/login', { method: 'POST', body: body('aventureira_1', 'uma senha bem longa!') });
    expect(login.status).toBe(200);
    const cookie = setCookie(login, 'session');
    const state = await app.send(cookie, 'GET', '/state');
    expect(state.user.username).toBe('Aventureira_1');
    expect(state.user.authKind).toBe('password');
  });

  it('recusa username duplicado e senha incorreta sem revelar qual campo falhou', async () => {
    const app = createApp();
    await app.request('/auth/register', { method: 'POST', body: body('aventureira', 'uma senha bem longa!') });
    const duplicate = await app.request('/auth/register', { method: 'POST', body: body('AVENTUREIRA', 'outra senha bem longa!') });
    const wrongPassword = await app.request('/auth/login', { method: 'POST', body: body('aventureira', 'senha incorreta!') });
    expect(duplicate.status).toBe(409);
    expect(wrongPassword.status).toBe(401);
    expect(await wrongPassword.json()).toEqual({ error: 'Username ou senha incorretos' });
  });

  it('mantém o username de login sincronizado quando ele muda no perfil', async () => {
    const app = createApp();
    const created = await app.request('/auth/register', { method: 'POST', body: body('antes_123', 'uma senha bem longa!') });
    const cookie = setCookie(created, 'session');
    const renamed = await app.request('/profile/username', { method: 'PUT', cookie, body: { username: 'depois_123' } });
    expect(renamed.status).toBe(200);
    const secondRename = await app.request('/profile/username', { method: 'PUT', cookie, body: { username: 'final_123' } });
    expect(secondRename.status).toBe(409);
    const login = await app.request('/auth/login', { method: 'POST', body: body('depois_123', 'uma senha bem longa!') });
    expect(login.status).toBe(200);
    const oldLogin = await app.request('/auth/login', { method: 'POST', body: body('antes_123', 'uma senha bem longa!') });
    expect(oldLogin.status).toBe(401);
  });

  it('retorna à mesma conta convidada no mesmo navegador depois de sair', async () => {
    const app = createApp();
    const first = await app.request('/auth/guest', { method: 'POST' });
    const session = setCookie(first, 'session');
    const device = setCookie(first, 'guest_device');
    const created = await app.send(session, 'POST', '/habits', {
      name: 'Minha rotina', description: '', difficulty: 'easy', color: '', days: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(created.habits).toHaveLength(1);
    await app.request('/auth/logout', { method: 'POST', cookie: session });

    const returning = await app.request('/auth/guest', { method: 'POST', cookie: device });
    expect(returning.status).toBe(200);
    const restored = await app.send(setCookie(returning, 'session'), 'GET', '/state');
    expect(restored.user.authKind).toBe('guest');
    expect(restored.habits.map((habit: { name: string }) => habit.name)).toEqual(['Minha rotina']);
  });

  it('exige a origem correta em criação, login e sessão guest', async () => {
    const app = createApp();
    for (const path of ['/auth/register', '/auth/login', '/auth/guest']) {
      const response = await app.request(path, { method: 'POST', origin: 'https://other.test', body: body('usuario', 'uma senha bem longa!') });
      expect(response.status).toBe(403);
    }
  });
});
