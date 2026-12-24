import { USERNAME_PATTERN } from '@pedraverde/shared';
import { fail } from './env';

const MAX_AVATAR_CHARS = 140_000; // cerca de 100 KB de imagem

/** Devolve uma resposta de erro, ou null se deu certo. */
export async function setUsername(db: D1Database, userId: string, body: unknown): Promise<Response | null> {
  const username = (body as { username?: unknown } | null)?.username;
  if (typeof username !== 'string' || !new RegExp(`^${USERNAME_PATTERN}$`).test(username)) {
    return fail(400, 'Use de 3 a 20 letras sem acento, números ou _');
  }

  const current = await db.prepare(
    `SELECT COALESCE(username, '') AS username, auth_kind AS authKind,
            username_change_used AS usernameChangeUsed
       FROM users WHERE id = ?`,
  ).bind(userId).first<{ username: string; authKind: string; usernameChangeUsed: number }>();
  if (!current) return fail(404, 'Conta não encontrada');
  if (current.authKind === 'guest') return fail(403, 'O username de convidado é automático e não pode ser alterado');
  if (current.username === username) return null;

  // A primeira escolha de uma conta Google faz parte do cadastro e não usa a alteração única.
  if (!current.username && current.authKind === 'google') {
    try {
      const result = await db.prepare(
        `UPDATE users SET username = ?
          WHERE id = ? AND auth_kind = 'google' AND (username IS NULL OR username = '')
            AND username_change_used = 0`,
      ).bind(username, userId).run();
      if (result.meta.changes > 0) return null;
    } catch (error) {
      if (String(error).includes('UNIQUE')) return fail(409, 'Esse username já está em uso');
      throw error;
    }
    const latest = await db.prepare('SELECT COALESCE(username, \'\') AS username FROM users WHERE id = ?')
      .bind(userId).first<{ username: string }>();
    return latest?.username === username ? null : fail(409, 'O username foi alterado em outra solicitação; recarregue a página');
  }

  if (current.usernameChangeUsed) return fail(409, 'A única alteração de username desta conta já foi usada');

  try {
    const [changed] = await db.batch([
      db.prepare(
        `UPDATE users SET username = ?, username_change_used = 1
          WHERE id = ? AND auth_kind IN ('google', 'password')
            AND username_change_used = 0 AND username = ?`,
      ).bind(username, userId, current.username),
      // Para contas locais, o identificador usado no login acompanha o username do app.
      db.prepare(
        `UPDATE local_credentials SET username = ?
          WHERE user_id = ? AND EXISTS (
            SELECT 1 FROM users WHERE id = ? AND username = ? AND username_change_used = 1
          )`,
      ).bind(username, userId, userId, username),
    ]);
    if ((changed?.meta.changes ?? 0) > 0) return null;
  } catch (error) {
    // A unicidade é garantida pelos índices de users e local_credentials, inclusive em concorrência.
    if (String(error).includes('UNIQUE')) return fail(409, 'Esse username já está em uso');
    throw error;
  }

  const latest = await db.prepare(
    'SELECT COALESCE(username, \'\') AS username, username_change_used AS usernameChangeUsed FROM users WHERE id = ?',
  ).bind(userId).first<{ username: string; usernameChangeUsed: number }>();
  if (latest?.username === username) return null;
  if (latest?.usernameChangeUsed) return fail(409, 'A única alteração de username desta conta já foi usada');
  return fail(409, 'O username mudou; recarregue a página e tente novamente');
}

export async function setAvatar(db: D1Database, userId: string, body: unknown): Promise<Response | null> {
  const data = (body as { data?: unknown } | null)?.data;
  // "/9j/" é o começo de todo JPEG em base64.
  if (typeof data !== 'string' || data.length > MAX_AVATAR_CHARS || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    return fail(400, 'Imagem inválida ou grande demais');
  }
  await db
    .prepare(
      `INSERT INTO avatars (user_id, data, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
    .bind(userId, data, new Date().toISOString())
    .run();
  return null;
}

export async function removeAvatar(db: D1Database, userId: string) {
  await db.prepare('DELETE FROM avatars WHERE user_id = ?').bind(userId).run();
}

/** Entrega só a foto de quem está logado. */
export async function getAvatar(db: D1Database, userId: string): Promise<Response> {
  const row = await db.prepare('SELECT data FROM avatars WHERE user_id = ?').bind(userId).first<{ data: string }>();
  if (!row) return fail(404, 'Sem foto');
  const bytes = Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    headers: {
      'Content-Type': 'image/jpeg',
      // Não guardar em cache: outra conta no mesmo navegador não pode ver esta foto.
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
