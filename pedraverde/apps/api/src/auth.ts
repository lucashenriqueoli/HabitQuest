import { deleteUserData } from './account';
import { fail, type Env } from './env';

// Login com Google (OAuth 2.0 / OpenID Connect, fluxo "authorization code"), sem bibliotecas.

const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
}

export const appUrl = (request: Request, env: Env): string => env.APP_URL || new URL(request.url).origin;

const cookie = (request: Request, env: Env, name: string, value: string, maxAge: number): string =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` +
  (appUrl(request, env).startsWith('https:') ? '; Secure' : '');

const readCookie = (request: Request, name: string): string | undefined =>
  request.headers
    .get('Cookie')
    ?.split(';')
    .map((part) => part.trim().split('='))
    .find(([key]) => key === name)?.[1];

async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const redirect = (location: string, cookies: string[]) => {
  const headers = new Headers({ Location: location });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 302, headers });
};

/** Passo 1: manda a pessoa para o Google com um "state" aleatório, conferido na volta. */
export function login(request: Request, env: Env): Response {
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${appUrl(request, env)}/api/auth/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, [
    cookie(request, env, 'oauth_state', state, 600),
  ]);
}

interface Claims {
  iss: string;
  aud: string;
  exp: number;
  sub: string;
  email: string;
  name?: string;
  auth_time?: number;
}

/** Lê o conteúdo (base64url) do ID token. */
function decodeClaims(token: string): Claims {
  const base64 = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Claims;
}

/** Inicia a etapa externa exigida antes de remover uma conta Google. */
export async function beginGoogleAccountDeletion(
  request: Request,
  env: Env,
  userId: string,
  body: unknown,
): Promise<Response> {
  if ((body as { confirmation?: unknown } | null)?.confirmation !== 'APAGAR') {
    return fail(400, 'Digite APAGAR para continuar');
  }
  const account = await env.DB.prepare(
    `SELECT google_sub AS googleSub FROM users WHERE id = ? AND auth_kind = 'google'`,
  ).bind(userId).first<{ googleSub: string }>();
  if (!account) return fail(403, 'Esta confirmação é apenas para contas Google');

  // O state carrega o dono da sessão: um fluxo iniciado por outra conta não pode concluir aqui.
  const state = `${userId}.${crypto.randomUUID()}`;
  const base = appUrl(request, env);
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${base}/api/auth/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    claims: JSON.stringify({ id_token: { auth_time: { essential: true } } }),
  });
  const response = Response.json({ authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
  response.headers.append('Set-Cookie', cookie(request, env, 'account_delete_state', state, 600));
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

async function completeGoogleAccountDeletion(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const base = appUrl(request, env);
  const clearState = cookie(request, env, 'account_delete_state', '', 0);
  const failed = (reason: string) => redirect(`${base}/?tab=settings&erro=${reason}`, [clearState]);
  if (url.searchParams.has('error')) return failed('delete-cancelled');

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state || state !== readCookie(request, 'account_delete_state')) return failed('delete-google-reauth');

  const session = await currentUser(request, env);
  if (!session) return redirect(`${base}/?erro=login`, [clearState]);
  if (!state.startsWith(`${session.id}.`)) return failed('delete-google-reauth');
  const account = await env.DB.prepare(
    `SELECT google_sub AS googleSub FROM users WHERE id = ? AND auth_kind = 'google'`,
  ).bind(session.id).first<{ googleSub: string }>();
  if (!account) return failed('delete-google-reauth');

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${base}/api/auth/callback`,
      grant_type: 'authorization_code',
    }),
  });
  if (!response.ok) {
    console.error('Google recusou a confirmação de exclusão:', response.status);
    return failed('delete-google-reauth');
  }
  const { id_token } = (await response.json()) as { id_token?: string };
  if (typeof id_token !== 'string') return failed('delete-google-reauth');
  const claims = decodeClaims(id_token);
  const issuerOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
  const nowSeconds = Math.floor(Date.now() / 1000);
  const authTimeIsFresh = typeof claims.auth_time === 'number' &&
    claims.auth_time <= nowSeconds + 60 && nowSeconds - claims.auth_time <= 300;
  if (!issuerOk || claims.aud !== env.GOOGLE_CLIENT_ID || claims.exp * 1000 < Date.now() ||
      claims.sub !== account.googleSub || !authTimeIsFresh) {
    return failed('delete-google-reauth');
  }

  if (!(await deleteUserData(env.DB, session.id))) return failed('delete-google-reauth');
  return redirect(`${base}/?conta=excluida`, [clearState, cookie(request, env, 'session', '', 0)]);
}

/** Passo 2: o Google volta com um código, que o servidor troca pela identidade da pessoa. */
export async function callback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const deletionState = readCookie(request, 'account_delete_state');
  if (deletionState && url.searchParams.get('state') === deletionState) {
    return completeGoogleAccountDeletion(request, env);
  }
  const base = appUrl(request, env);
  const clearState = cookie(request, env, 'oauth_state', '', 0);
  const failed = () => redirect(`${base}/?erro=login`, [clearState]);

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state || state !== readCookie(request, 'oauth_state')) return failed();

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${base}/api/auth/callback`,
      grant_type: 'authorization_code',
    }),
  });
  if (!response.ok) {
    console.error('Google recusou o código:', await response.text());
    return failed();
  }
  const { id_token } = (await response.json()) as { id_token: string };

  // O token veio direto do Google, por HTTPS e com o nosso segredo, então não conferimos a assinatura.
  // Um token recebido do navegador exigiria essa conferência.
  const claims = decodeClaims(id_token);
  const issuerOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
  if (!issuerOk || claims.aud !== env.GOOGLE_CLIENT_ID || claims.exp * 1000 < Date.now()) return failed();

  const user = await env.DB.prepare(
    `INSERT INTO users (id, google_sub, email, name, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (google_sub) DO UPDATE SET email = excluded.email, name = excluded.name
     RETURNING id`,
  )
    .bind(crypto.randomUUID(), claims.sub, claims.email, claims.name ?? claims.email, new Date().toISOString())
    .first<{ id: string }>();
  if (!user) return failed();

  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(new Date().toISOString()),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(
      await sha256(token),
      user.id,
      expires,
    ),
  ]);

  return redirect(`${base}/`, [clearState, cookie(request, env, 'session', token, SESSION_DAYS * 86_400)]);
}

/** Quem está fazendo o pedido? null = ninguém logado. */
export async function currentUser(request: Request, env: Env): Promise<SessionUser | null> {
  const token = readCookie(request, 'session');
  if (!token) return null;
  return env.DB.prepare('SELECT user_id AS id FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await sha256(token), new Date().toISOString())
    .first<SessionUser>();
}

export async function logout(request: Request, env: Env): Promise<Response> {
  const token = readCookie(request, 'session');
  if (token) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  } else {
    return fail(401, 'Sem sessão');
  }
  return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie(request, env, 'session', '', 0) } });
}

/** Mantém a sessão atual e revoga todas as outras sessões desta conta. */
export async function logoutOtherSessions(request: Request, env: Env, userId: string): Promise<Response> {
  const token = readCookie(request, 'session');
  if (!token) return fail(401, 'Sem sessão');
  const result = await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?')
    .bind(userId, await sha256(token)).run();
  return Response.json({ ok: true, endedSessions: result.meta.changes });
}
