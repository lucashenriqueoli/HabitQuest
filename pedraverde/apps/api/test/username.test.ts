import { describe, expect, it } from 'vitest';
import { createApp } from './helpers';

describe('username de conta', () => {
  it('deixa escolher username no primeiro acesso Google sem consumir a alteração única', async () => {
    const app = createApp();
    const cookie = await app.signIn('google-user');
    const before = await app.send(cookie, 'GET', '/state');
    expect(before.user.username).toBe('');
    expect(before.user.usernameChangeUsed).toBe(false);

    const firstChoice = await app.send(cookie, 'PUT', '/profile/username', { username: 'guardia_01' });
    expect(firstChoice.user.username).toBe('guardia_01');
    expect(firstChoice.user.usernameChangeUsed).toBe(false);

    const oneAllowedChange = await app.send(cookie, 'PUT', '/profile/username', { username: 'guardia_02' });
    expect(oneAllowedChange.user.username).toBe('guardia_02');
    expect(oneAllowedChange.user.usernameChangeUsed).toBe(true);

    const denied = await app.request('/profile/username', { method: 'PUT', cookie, body: { username: 'guardia_03' } });
    expect(denied.status).toBe(409);
    expect((await app.send(cookie, 'GET', '/state')).user.username).toBe('guardia_02');
  });

  it('não consome a alteração se a pessoa salvar o mesmo username', async () => {
    const app = createApp();
    const created = await app.request('/auth/register', {
      method: 'POST', body: { username: 'trilha_01', password: 'uma senha bem longa!' },
    });
    const cookie = created.headers.getSetCookie().find((value) => value.startsWith('session='))!.split(';')[0]!;
    const noChange = await app.send(cookie, 'PUT', '/profile/username', { username: 'trilha_01' });
    expect(noChange.user.usernameChangeUsed).toBe(false);
    const changed = await app.send(cookie, 'PUT', '/profile/username', { username: 'trilha_02' });
    expect(changed.user.usernameChangeUsed).toBe(true);
  });

  it('gera username guest com oito dígitos, único e imutável', async () => {
    const app = createApp();
    const first = await app.request('/auth/guest', { method: 'POST' });
    const firstCookie = first.headers.getSetCookie().find((value) => value.startsWith('session='))!.split(';')[0]!;
    const firstState = await app.send(firstCookie, 'GET', '/state');
    expect(firstState.user.username).toMatch(/^guest\d{8}$/);
    expect(firstState.user.authKind).toBe('guest');

    const second = await app.request('/auth/guest', { method: 'POST' });
    const secondCookie = second.headers.getSetCookie().find((value) => value.startsWith('session='))!.split(';')[0]!;
    const secondState = await app.send(secondCookie, 'GET', '/state');
    expect(secondState.user.username).toMatch(/^guest\d{8}$/);
    expect(secondState.user.username).not.toBe(firstState.user.username);

    const edit = await app.request('/profile/username', {
      method: 'PUT', cookie: firstCookie, body: { username: 'minha_conta' },
    });
    expect(edit.status).toBe(403);
  });

  it('atribui username a uma conta guest antiga sem mudar sua identidade', async () => {
    const app = createApp();
    const guest = await app.request('/auth/guest', { method: 'POST' });
    const cookie = guest.headers.getSetCookie().find((value) => value.startsWith('session='))!.split(';')[0]!;
    const before = await app.send(cookie, 'GET', '/state');
    app.sql.prepare('UPDATE users SET username = NULL WHERE username = ?').run(before.user.username);

    const after = await app.send(cookie, 'GET', '/state');
    expect(after.user.username).toMatch(/^guest\d{8}$/);
    expect(after.user.authKind).toBe('guest');
    expect(after.user.usernameChangeUsed).toBe(false);
  });
});
