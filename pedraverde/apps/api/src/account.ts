/** Apaga por completo os dados próprios antes de remover a conta, em uma única transação D1. */
export async function deleteUserData(db: D1Database, userId: string): Promise<boolean> {
  const results = await db.batch([
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM guest_devices WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM avatars WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM local_credentials WHERE user_id = ?').bind(userId),
    // A tabela legada recovery_codes não é usada pelo Worker e pode ter schema divergente em produção.
    db.prepare('DELETE FROM recovery_code_entries WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id = ?)').bind(userId),
    db.prepare('DELETE FROM habit_schedules WHERE habit_id IN (SELECT id FROM habits WHERE user_id = ?)').bind(userId),
    db.prepare('DELETE FROM habits WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM tasks WHERE list_id IN (SELECT id FROM task_lists WHERE user_id = ?)').bind(userId),
    db.prepare('DELETE FROM task_lists WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ]);
  return (results.at(-1)?.meta.changes ?? 0) > 0;
}
