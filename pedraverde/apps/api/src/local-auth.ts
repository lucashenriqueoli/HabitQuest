import { USERNAME_PATTERN } from '@pedraverde/shared';
import { appUrl } from './auth';
import { deleteUserData } from './account';
import { guestUsername } from './identity';
import { fail, type Env } from './env';

const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;
// Cloudflare Workers Web Crypto rejects PBKDF2 requests above 100,000 iterations.
const PBKDF2_ITERATIONS = 100_000;
const SESSION_DAYS = 30;
const GUEST_DEVICE_DAYS = 3650;
const RECOVERY_CODE_COUNT = 10;
const encoder = new TextEncoder();

const readCookie = (request: Request, name: string): string | undefined =>
  request.headers.get('Cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const randomToken = (): string => `${crypto.randomUUID().replaceAll('-', '')}${crypto.randomUUID().replaceAll('-', '')}`;
const hex = (bytes: Uint8Array): string => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const formatRecoveryCode = (raw: string): string => raw.match(/.{1,4}/g)!.join('-').toUpperCase();
const normalizeRecoveryCode = (value: string): string => value.replace(/[\s-]/g, '').toLowerCase();
const validPassword = (value: string): boolean =>
  value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX && encoder.encode(value).length <= 256;

async function usernameRateLimit(env: Env, username: string): Promise<boolean> {
  const normalized = username.normalize('NFKC').trim().toLocaleLowerCase('en-US');
  return (await env.LOGIN_LIMIT.limit({ key: `username:${await sha256(normalized)}` })).success;
}

async function makeRecoveryCodes(): Promise<Array<{ code: string; hash: string }>> {
  return Promise.all(Array.from({ length: RECOVERY_CODE_COUNT }, async () => {
    const raw = hex(crypto.getRandomValues(new Uint8Array(16)));
    return { code: formatRecoveryCode(raw), hash: await sha256(raw) };
  }));
}

async function passwordHash(password: string, saltHex: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const salt = Uint8Array.from(saltHex.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return hex(new Uint8Array(bits));
}

function sameHash(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

const cookie = (request: Request, env: Env, name: string, value: string, maxAge: number): string =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` +
  (appUrl(request, env).startsWith('https:') ? '; Secure' : '');

const setCookies = (response: Response, values: string[]): Response => {
  for (const value of values) response.headers.append('Set-Cookie', value);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
};

async function sessionCookie(request: Request, env: Env, userId: string): Promise<string> {
  const token = randomToken();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now.toISOString()),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(token), userId, expires),
  ]);
  return cookie(request, env, 'session', token, SESSION_DAYS * 86_400);
}

function credentials(body: unknown): { username: string; password: string } | null {
  const value = body as { username?: unknown; password?: unknown } | null;
  if (!value || typeof value.username !== 'string' || typeof value.password !== 'string') return null;
  const username = value.username.trim();
  if (!new RegExp(`^${USERNAME_PATTERN}$`).test(username)) return null;
  if (value.password.length < PASSWORD_MIN || value.password.length > PASSWORD_MAX || encoder.encode(value.password).length > 256) return null;
  return { username, password: value.password };
}

export async function registerWithPassword(request: Request, env: Env, body: unknown): Promise<Response> {
  const data = credentials(body);
  if (!data) return fail(400, `Username de 3 a 20 caracteres e senha de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres`);
  const existing = await env.DB.prepare('SELECT user_id AS id FROM local_credentials WHERE username = ? COLLATE NOCASE')
    .bind(data.username).first<{ id: string }>();
  if (existing) return fail(409, 'Esse username já está em uso');

  const id = crypto.randomUUID();
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await passwordHash(data.password, salt);
  const now = new Date().toISOString();
  const recoveryCodes = await makeRecoveryCodes();
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, google_sub, email, name, created_at, username, auth_kind)
         VALUES (?, ?, '', ?, ?, ?, 'password')`,
      ).bind(id, `local:${id}`, data.username, now, data.username),
      env.DB.prepare(
        'INSERT INTO local_credentials (user_id, username, password_hash, password_salt, iterations) VALUES (?, ?, ?, ?, ?)',
      ).bind(id, data.username, hash, salt, PBKDF2_ITERATIONS),
      ...recoveryCodes.map(({ hash: codeHash }) => env.DB.prepare(
        'INSERT INTO recovery_code_entries (code_hash, user_id, created_at) VALUES (?, ?, ?)',
      ).bind(codeHash, id, now)),
    ]);
  } catch (error) {
    if (String(error).includes('UNIQUE')) return fail(409, 'Esse username já está em uso');
    throw error;
  }

  const response = Response.json({ ok: true, recoveryCodes: recoveryCodes.map((entry) => entry.code) }, { status: 201 });
  return setCookies(response, [await sessionCookie(request, env, id)]);
}

export async function loginWithPassword(request: Request, env: Env, body: unknown): Promise<Response> {
  const value = body as { username?: unknown; password?: unknown } | null;
  if (!value || typeof value.username !== 'string' || typeof value.password !== 'string' ||
      value.username.length > 20 || value.password.length > PASSWORD_MAX || encoder.encode(value.password).length > 256) {
    return fail(400, 'Informe o username e a senha');
  }
  const username = value.username.trim();
  if (!(await usernameRateLimit(env, username))) return fail(429, 'Muitas tentativas para esse username. Aguarde e tente novamente.');

  const row = await env.DB.prepare(
    `SELECT c.user_id AS userId, c.password_hash AS passwordHash,
            c.password_salt AS passwordSalt, c.iterations
       FROM local_credentials c WHERE c.username = ? COLLATE NOCASE`,
  ).bind(username).first<{
    userId: string;
    passwordHash: string;
    passwordSalt: string;
    iterations: number;
  }>();

  // O mesmo trabalho criptográfico é feito para usuário inexistente para dificultar enumeração.
  const salt = row?.passwordSalt ?? '00000000000000000000000000000000';
  const expected = row?.passwordHash ?? '0000000000000000000000000000000000000000000000000000000000000000';
  const actual = await passwordHash(value.password, salt, row?.iterations ?? PBKDF2_ITERATIONS);
  if (!row || !sameHash(actual, expected)) return fail(401, 'Username ou senha incorretos');

  const response = Response.json({ ok: true });
  return setCookies(response, [await sessionCookie(request, env, row.userId)]);
}

export async function rotateRecoveryCodes(env: Env, userId: string, body: unknown): Promise<Response> {
  const password = (body as { password?: unknown } | null)?.password;
  if (typeof password !== 'string' || password.length > PASSWORD_MAX || encoder.encode(password).length > 256) {
    return fail(400, 'Informe sua senha atual');
  }
  const account = await env.DB.prepare(
    `SELECT c.username, c.password_hash AS passwordHash, c.password_salt AS passwordSalt, c.iterations
       FROM local_credentials c JOIN users u ON u.id = c.user_id
      WHERE c.user_id = ? AND u.auth_kind = 'password'`,
  ).bind(userId).first<{ username: string; passwordHash: string; passwordSalt: string; iterations: number }>();
  if (!account) return fail(403, 'Códigos de recuperação estão disponíveis para contas com senha');
  if (!(await usernameRateLimit(env, account.username))) return fail(429, 'Muitas tentativas para essa conta. Aguarde e tente novamente.');
  const actual = await passwordHash(password, account.passwordSalt, account.iterations);
  if (!sameHash(actual, account.passwordHash)) return fail(401, 'Senha atual incorreta');

  const recoveryCodes = await makeRecoveryCodes();
  const statements = [env.DB.prepare('DELETE FROM recovery_code_entries WHERE user_id = ?').bind(userId)];
  const createdAt = new Date().toISOString();
  for (const code of recoveryCodes) {
    statements.push(env.DB.prepare('INSERT INTO recovery_code_entries (code_hash, user_id, created_at) VALUES (?, ?, ?)')
      .bind(code.hash, userId, createdAt));
  }
  await env.DB.batch(statements);
  return Response.json({ ok: true, recoveryCodes: recoveryCodes.map((entry) => entry.code) });
}

export async function recoverWithCode(env: Env, body: unknown): Promise<Response> {
  const value = body as { code?: unknown; newPassword?: unknown } | null;
  if (!value || typeof value.code !== 'string' || typeof value.newPassword !== 'string' || !validPassword(value.newPassword)) {
    return fail(400, `Informe um código de recuperação e uma nova senha de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres`);
  }
  const normalizedCode = normalizeRecoveryCode(value.code);
  if (!/^[a-f0-9]{32}$/.test(normalizedCode)) return fail(401, 'Código inválido ou já utilizado');
  const codeHash = await sha256(normalizedCode);
  if (!(await env.LOGIN_LIMIT.limit({ key: `recovery:${codeHash}` })).success) {
    return fail(429, 'Muitas tentativas com esse código. Aguarde e tente novamente.');
  }
  const code = await env.DB.prepare(
    `SELECT rc.user_id AS userId, c.username
       FROM recovery_code_entries rc JOIN local_credentials c ON c.user_id = rc.user_id
      WHERE rc.code_hash = ? AND rc.used_at IS NULL`,
  ).bind(codeHash).first<{ userId: string; username: string }>();
  if (!code) return fail(401, 'Código inválido ou já utilizado');
  if (!(await usernameRateLimit(env, code.username))) return fail(429, 'Muitas tentativas para essa conta. Aguarde e tente novamente.');

  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHashValue = await passwordHash(value.newPassword, salt);
  const usedAt = new Date().toISOString();
  const useToken = crypto.randomUUID();
  const results = await env.DB.batch([
    env.DB.prepare('UPDATE recovery_code_entries SET used_at = ?, use_token = ? WHERE user_id = ? AND code_hash = ? AND used_at IS NULL')
      .bind(usedAt, useToken, code.userId, codeHash),
    env.DB.prepare(
      `UPDATE local_credentials SET password_hash = ?, password_salt = ?, iterations = ?
        WHERE user_id = ? AND EXISTS (
          SELECT 1 FROM recovery_code_entries WHERE user_id = ? AND code_hash = ? AND use_token = ?
        )`,
    ).bind(passwordHashValue, salt, PBKDF2_ITERATIONS, code.userId, code.userId, codeHash, useToken),
    env.DB.prepare(
      `DELETE FROM sessions WHERE user_id = ? AND EXISTS (
        SELECT 1 FROM recovery_code_entries WHERE user_id = ? AND code_hash = ? AND use_token = ?
      )`,
    ).bind(code.userId, code.userId, codeHash, useToken),
  ]);
  if ((results[0]?.meta.changes ?? 0) === 0) return fail(401, 'Código inválido ou já utilizado');
  return Response.json({ ok: true, username: code.username });
}

export async function deleteLocalOrGuestAccount(
  request: Request,
  env: Env,
  userId: string,
  body: unknown,
): Promise<Response> {
  const value = body as { confirmation?: unknown; password?: unknown } | null;
  if (value?.confirmation !== 'APAGAR') return fail(400, 'Digite APAGAR para confirmar a exclusão permanente');
  const account = await env.DB.prepare(
    `SELECT auth_kind AS authKind, COALESCE(username, '') AS username FROM users WHERE id = ?`,
  ).bind(userId).first<{ authKind: string; username: string }>();
  if (!account) return fail(404, 'Conta não encontrada');

  if (account.authKind === 'google') return fail(409, 'Use a confirmação do Google para excluir esta conta');
  if (account.authKind === 'password') {
    if (typeof value.password !== 'string' || value.password.length > PASSWORD_MAX || encoder.encode(value.password).length > 256) {
      return fail(400, 'Informe sua senha atual para confirmar a exclusão');
    }
    if (!(await usernameRateLimit(env, account.username))) return fail(429, 'Muitas tentativas para essa conta. Aguarde e tente novamente.');
    const credential = await env.DB.prepare(
      'SELECT password_hash AS passwordHash, password_salt AS passwordSalt, iterations FROM local_credentials WHERE user_id = ?',
    ).bind(userId).first<{ passwordHash: string; passwordSalt: string; iterations: number }>();
    if (!credential) return fail(403, 'Não foi possível confirmar a identidade desta conta');
    const actual = await passwordHash(value.password, credential.passwordSalt, credential.iterations);
    if (!sameHash(actual, credential.passwordHash)) return fail(401, 'Senha atual incorreta');
  } else if (account.authKind !== 'guest') {
    return fail(403, 'Tipo de conta não reconhecido');
  }

  if (!(await deleteUserData(env.DB, userId))) return fail(404, 'Conta não encontrada');
  const cleared = [cookie(request, env, 'session', '', 0)];
  if (account.authKind === 'guest') cleared.push(cookie(request, env, 'guest_device', '', 0));
  return setCookies(new Response(null, { status: 204 }), cleared);
}

export async function loginAsGuest(request: Request, env: Env): Promise<Response> {
  const existingToken = readCookie(request, 'guest_device');
  const now = new Date();
  if (existingToken) {
    const deviceHash = await sha256(existingToken);
    const existing = await env.DB.prepare(
      'SELECT user_id AS userId, expires_at AS expiresAt FROM guest_devices WHERE token_hash = ?',
    ).bind(deviceHash).first<{ userId: string; expiresAt: string }>();
    if (existing && existing.expiresAt > now.toISOString()) {
      const newExpiry = new Date(now.getTime() + GUEST_DEVICE_DAYS * 86_400_000).toISOString();
      await env.DB.prepare('UPDATE guest_devices SET expires_at = ? WHERE token_hash = ?').bind(newExpiry, deviceHash).run();
      const response = Response.json({ ok: true, returningGuest: true });
      return setCookies(response, [
        await sessionCookie(request, env, existing.userId),
        cookie(request, env, 'guest_device', existingToken, GUEST_DEVICE_DAYS * 86_400),
      ]);
    }
  }

  const userId = crypto.randomUUID();
  const deviceToken = randomToken();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + GUEST_DEVICE_DAYS * 86_400_000).toISOString();
  const sessionToken = randomToken();
  const sessionExpires = new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString();
  let created = false;
  for (let attempt = 0; attempt < 20 && !created; attempt++) {
    try {
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO users (id, google_sub, email, name, created_at, username, auth_kind)
           VALUES (?, ?, '', 'Convidado', ?, ?, 'guest')`,
        ).bind(userId, `guest:${userId}`, createdAt, guestUsername()),
        env.DB.prepare('INSERT INTO guest_devices (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
          .bind(await sha256(deviceToken), userId, createdAt, expiresAt),
        env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
          .bind(await sha256(sessionToken), userId, sessionExpires),
      ]);
      created = true;
    } catch (error) {
      if (!String(error).includes('UNIQUE') || attempt === 19) throw error;
      // Uma colisão rara do sufixo guest gera outro username, sem gravar dados parciais.
    }
  }

  const response = Response.json({ ok: true, returningGuest: false }, { status: 201 });
  return setCookies(response, [
    cookie(request, env, 'session', sessionToken, SESSION_DAYS * 86_400),
    cookie(request, env, 'guest_device', deviceToken, GUEST_DEVICE_DAYS * 86_400),
  ]);
}
