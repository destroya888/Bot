import { db } from '../db.js';
import { client } from '../index.js';

export const gban = {
  add: (userId, reason, actorId) => db.prepare(
    'INSERT INTO global_bans (user_id, reason, actor_id, created_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET reason=excluded.reason'
  ).run(userId, reason ?? null, actorId ?? null, Date.now()),
  remove: userId => db.prepare('DELETE FROM global_bans WHERE user_id=?').run(userId),
  get: userId => db.prepare('SELECT * FROM global_bans WHERE user_id=?').get(userId),
  list: (limit = 100) => db.prepare('SELECT * FROM global_bans ORDER BY created_at DESC LIMIT ?').all(limit),
};

export async function enforce(member) {
  const row = gban.get(member.id);
  if (!row) return false;
  await member.ban({ reason: `Darkknes gban · ${row.reason ?? 'sin motivo'}` }).catch(() => {});
  return true;
}

export async function sweep(userId, reason, actorTag) {
  let n = 0;
  for (const guild of client.guilds.cache.values()) {
    if (!guild.members.cache.has(userId)) continue;
    const okBan = await guild.bans.create(userId, { reason: `gban por ${actorTag}: ${reason}` }).catch(() => null);
    if (okBan) n++;
  }
  return n;
}