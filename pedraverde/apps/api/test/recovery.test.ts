import { describe, expect, it } from 'vitest';
import { createApp } from './helpers';

const setCookie = (response: Response, name: string) =>
  response.headers.getSetCookie().find((value) => value.startsWith(`${name}=`))?.split(';')[0] ?? '';
const signup = (app: ReturnType<typeof createApp>, username = 'guardia_01') =>
  app.request('/auth/register', { method: 'POST', body: { username, password: 'uma senha bem longa!' } });
const login = (app: ReturnType<typeof createApp>, username: string, password: string) =>
  app.request('/auth/login', { method: 'POST', body: { username, password } });

describe('códigos de recuperação', () => {
  it('gera dez códigos de uso único no cadastro e guarda somente seus hashes', async () => {
    const app = createApp();
    const response = await signup(app);
    expect(response.status).toBe(201);
    const result = await response.json() as { recoveryCodes: string[] };
    expect(result.recoveryCodes).toHaveLength(10);
    expect(new Set(result.recoveryCodes).size).toBe(10);
    expect(result.recoveryCodes[0]).toMatch(/^[A-F0-9]{4}(-[A-F0-9]{4}){7}$/);
    const passwordIterations = app.sql.prepare(
      'SELECT iterations FROM local_credentials WHERE username = ?',
    ).get('guardia_01') as { iterations: number };
    expect(passwordIterations.iterations).toBe(100_000);

    const stored = app.sql.prepare('SELECT code_hash AS hash FROM recovery_code_entries').all() as Array<{ hash: string }>;
    expect(stored).toHaveLength(10);
    expect(stored.every(({ hash }) => /^[a-f0-9]{64}$/.test(hash))).toBe(true);
    expect(result.recoveryCodes.some((code) => stored.some(({ hash }) => hash === code))).toBe(false);
  });

  it('redefine a senha, consome o código e encerra todas as sessões antigas', async () => {
    const app = createApp();
    const created = await signup(app, 'recuperavel');
    const { recoveryCodes } = await created.json() as { recoveryCodes: string[] };
    const firstSession = setCookie(created, 'session');

    const recovered = await app.request('/auth/recover', {
      method: 'POST', body: { code: recoveryCodes[0], newPassword: 'uma senha nova e segura!' },
    });
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toEqual({ ok: true, username: 'recuperavel' });
    expect((await app.request('/state', { cookie: firstSession })).status).toBe(401);
    expect((await login(app, 'recuperavel', 'uma senha bem longa!')).status).toBe(401);
    expect((await login(app, 'recuperavel', 'uma senha nova e segura!')).status).toBe(200);

    const reused = await app.request('/auth/recover', {
      method: 'POST', body: { code: recoveryCodes[0], newPassword: 'outra senha ainda segura!' },
    });
    expect(reused.status).toBe(401);
  }, 15000);

  it('não altera a senha nem encerra sessões quando o código é inválido', async () => {
    const app = createApp();
    const created = await signup(app, 'naoalterar');
    const session = setCookie(created, 'session');
    const response = await app.request('/auth/recover', {
      method: 'POST', body: { code: '0000-0000-0000-0000-0000-0000-0000-0000', newPassword: 'uma senha nova e segura!' },
    });
    expect(response.status).toBe(401);
    expect((await app.request('/state', { cookie: session })).status).toBe(200);
    expect((await login(app, 'naoalterar', 'uma senha bem longa!')).status).toBe(200);
    expect((await login(app, 'naoalterar', 'uma senha nova e segura!')).status).toBe(401);
  });

  it('exige a senha atual para gerar outro conjunto e invalida os códigos antigos', async () => {
    const app = createApp();
    const created = await signup(app, 'rotacionar');
    const { recoveryCodes: oldCodes } = await created.json() as { recoveryCodes: string[] };
    const cookie = setCookie(created, 'session');
    expect((await app.request('/security/recovery-codes', { method: 'POST', cookie, body: { password: 'senha errada e longa!' } })).status).toBe(401);

    const rotated = await app.request('/security/recovery-codes', {
      method: 'POST', cookie, body: { password: 'uma senha bem longa!' },
    });
    expect(rotated.status).toBe(200);
    const { recoveryCodes: newCodes } = await rotated.json() as { recoveryCodes: string[] };
    expect(newCodes).toHaveLength(10);
    expect((await app.request('/auth/recover', { method: 'POST', body: { code: oldCodes[0], newPassword: 'outra senha nova e longa!' } })).status).toBe(401);
    expect((await app.request('/auth/recover', { method: 'POST', body: { code: newCodes[0], newPassword: 'outra senha nova e longa!' } })).status).toBe(200);
  });

  it('não oferece códigos a contas Google nem sem sessão e protege a origem', async () => {
    const app = createApp();
    const google = await app.signIn('google');
    expect((await app.request('/security/recovery-codes', { method: 'POST', cookie: google, body: { password: 'senha qualquer' } })).status).toBe(403);
    expect((await app.request('/security/recovery-codes', { method: 'POST', body: { password: 'senha qualquer' } })).status).toBe(401);
    expect((await app.request('/security/recovery-codes', { method: 'POST', cookie: google, origin: 'https://outro.test', body: { password: 'senha qualquer' } })).status).toBe(403);
  });

  it('aplica limite adicional pelo username sem expor o username na chave', async () => {
    const app = createApp();
    await signup(app, 'limite_01');
    const keys: string[] = [];
    app.env.LOGIN_LIMIT = { limit: async ({ key }) => {
      keys.push(key);
      return { success: !key.startsWith('username:') };
    } };
    const response = await login(app, 'limite_01', 'uma senha bem longa!');
    expect(response.status).toBe(429);
    const accountKey = keys.find((key) => key.startsWith('username:'));
    expect(accountKey).toBeDefined();
    expect(accountKey).not.toContain('limite_01');
  });
});
