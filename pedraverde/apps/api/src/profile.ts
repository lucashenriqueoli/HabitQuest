import { USERNAME_PATTERN } from '@pedraverde/shared';
import { fail } from './env';

const MAX_AVATAR_CHARS = 140_000; // cerca de 100 KB de imagem

/** Devolve uma resposta de erro, ou null se deu certo. */
export async function setUsername(db: D1Database, userId: string, body: unknown): Promise<Response | null> {
  const username = (body as { username?: unknown } | null)?.username;
  if (typeof username !== 'string' || !new RegExp(`^${USERNAME_PATTERN}$`).test(username)) {
    return fail(400, 'Use de 3 a 20 letras sem acento, números ou _');
  }
  try {
    // Em contas com senha, o username do perfil também é o identificador de login.
    await db.batch([
      db.prepare('UPDATE users SET username = ? WHERE id = ?').bind(username, userId),
      db.prepare('UPDATE local_credentials SET username = ? WHERE user_id = ?').bind(username, userId),
    ]);
  } catch (error) {
    // Quem garante a unicidade é o índice do banco, mesmo com dois pedidos ao mesmo tempo.
    if (String(error).includes('UNIQUE')) return fail(409, 'Esse nome de usuário já está em uso');
    throw error;
  }
  return null;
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
