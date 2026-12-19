import { db } from '../db.js';
import { settings } from '../db.js';
import { client } from '../index.js';

export function log(guildId, type, { actor, target, detail } = {}) {
  db.prepare(`INSERT INTO logs (guild_id, type, actor_id, actor_tag, target_id, target_tag, detail, created_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(guildId, type, actor?.id ?? null, actor?.tag ?? null, target?.id ?? null, target?.tag ?? null, detail ?? null, Date.now());

  const cfg = settings.get(guildId);
  if (!cfg.log_channel) return;
  const ch = client.channels.cache.get(cfg.log_channel);
  if (!ch) return;
  ch.send({
    embeds: [{
      color: type.startsWith('antiraid') || type === 'ban' ? 0xed4245 : 0xa855f7,
      title: type,
      fields: [
        { name: 'Quién', value: actor ? `${actor.tag} (${actor.id})` : 'sistema', inline: true },
        { name: 'Objetivo', value: target ? `${target.tag} (${target.id})` : '—', inline: true },
        { name: 'Detalle', value: detail?.slice(0, 900) || '—' },
      ],
      timestamp: new Date().toISOString(),
    }],
  }).catch(() => {});
}