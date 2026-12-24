import { USERNAME_PATTERN } from '@pedraverde/shared';
import { appUrl } from './auth';
import { guestUsername } from './identity';
import { fail, type Env } from './env';

const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;
const PBKDF2_ITERATIONS = 600_000;
const SESSION_DAYS = 30;
const GUEST_DEVICE_DAYS = 3650;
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
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, google_sub, email, name, created_at, username, auth_kind)
         VALUES (?, ?, '', ?, ?, ?, 'password')`,
      ).bind(id, `local:${id}`, data.username, now, data.username),
      env.DB.prepare(
        'INSERT INTO local_credentials (user_id, username, password_hash, password_salt, iterations) VALUES (?, ?, ?, ?, ?)',
      ).bind(id, data.username, hash, salt, PBKDF2_ITERATIONS),
    ]);
  } catch (error) {
    if (String(error).includes('UNIQUE')) return fail(409, 'Esse username já está em uso');
    throw error;
  }

  const response = Response.json({ ok: true }, { status: 201 });
  return setCookies(response, [await sessionCookie(request, env, id)]);
}

export async function loginWithPassword(request: Request, env: Env, body: unknown): Promise<Response> {
  const value = body as { username?: unknown; password?: unknown } | null;
  if (!value || typeof value.username !== 'string' || typeof value.password !== 'string' ||
      value.username.length > 20 || value.password.length > PASSWORD_MAX || encoder.encode(value.password).length > 256) {
    return fail(400, 'Informe o username e a senha');
  }

  const row = await env.DB.prepare(
    `SELECT c.user_id AS userId, c.password_hash AS passwordHash,
            c.password_salt AS passwordSalt, c.iterations
       FROM local_credentials c WHERE c.username = ? COLLATE NOCASE`,
  ).bind(value.username.trim()).first<{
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
