const guestUsername = (): string => {
  const random = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return `guest${String(random % 100_000_000).padStart(8, '0')}`;
};

/** Backfill seguro para convidados antigos; o índice único é a última barreira contra colisões. */
export async function ensureGuestUsername(db: D1Database, userId: string): Promise<string> {
  const user = await db.prepare(
    `SELECT auth_kind AS authKind, COALESCE(username, '') AS username FROM users WHERE id = ?`,
  ).bind(userId).first<{ authKind: string; username: string }>();
  if (!user) throw new Error('Usuário da sessão não existe');
  if (user.authKind !== 'guest' || user.username) return user.username;

  for (let attempt = 0; attempt < 20; attempt++) {
    const username = guestUsername();
    try {
      const result = await db.prepare(
        `UPDATE users SET username = ?
          WHERE id = ? AND auth_kind = 'guest' AND (username IS NULL OR username = '')
            AND NOT EXISTS (
              SELECT 1 FROM users other
               WHERE other.id <> users.id AND other.username = ? COLLATE NOCASE
            )`,
      ).bind(username, userId, username).run();
      if (result.meta.changes > 0) return username;
    } catch (error) {
      if (!String(error).includes('UNIQUE')) throw error;
    }

    const latest = await db.prepare('SELECT COALESCE(username, \'\') AS username FROM users WHERE id = ?')
      .bind(userId).first<{ username: string }>();
    if (latest?.username) return latest.username;
  }
  throw new Error('Não foi possível criar um username guest único');
}

export { guestUsername };
