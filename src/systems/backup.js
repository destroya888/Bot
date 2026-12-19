import { db } from '../db.js';
import { ChannelType } from 'discord.js';
import { log } from './logger.js';

const SERIALIZABLE = new Set([
  ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildCategory,
  ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildStageVoice,
]);

export function snapshot(guild) {
  const data = {
    name: guild.name,
    icon: guild.iconURL(),
    roles: guild.roles.cache.filter(r => !r.managed && r.id !== guild.id).map(r => ({
      name: r.name, color: r.color, hoist: r.hoist, position: r.position,
      permissions: r.permissions.bitfield.toString(), mentionable: r.mentionable,
    })),
    everyonePermissions: guild.roles.everyone.permissions.bitfield.toString(),
    channels: guild.channels.cache.filter(c => SERIALIZABLE.has(c.type)).map(c => ({
      id: c.id, name: c.name, type: c.type, parent: c.parentId,
      position: c.rawPosition, topic: c.topic ?? null, nsfw: c.nsfw ?? false,
      rateLimit: c.rateLimitPerUser ?? 0,
      overwrites: c.permissionOverwrites.cache.map(o => ({
        id: o.id, type: o.type,
        allow: o.allow.bitfield.toString(), deny: o.deny.bitfield.toString(),
      })),
    })),
    savedAt: Date.now(),
  };
  db.prepare('INSERT INTO backups (guild_id, data, created_at) VALUES (?,?,?)')
    .run(guild.id, JSON.stringify(data), Date.now());
  db.prepare(`DELETE FROM backups WHERE guild_id=? AND id NOT IN
    (SELECT id FROM backups WHERE guild_id=? ORDER BY created_at DESC LIMIT 10)`)
    .run(guild.id, guild.id);
  return data;
}

export function latest(guildId) {
  const row = db.prepare('SELECT * FROM backups WHERE guild_id=? ORDER BY created_at DESC LIMIT 1').get(guildId);
  return row ? JSON.parse(row.data) : null;
}

export async function restore(guild, actor, onlyMissing = true) {
  const data = latest(guild.id);
  if (!data) return { created: 0, skipped: 0 };

  const byId = new Map();
  const byName = new Map();
  for (const c of guild.channels.cache.values()) {
    byId.set(c.id, c);
    byName.set(`${c.type}:${c.name}`, c);
  }

  const created = [];
  let skipped = 0;
  for (const snap of data.channels.sort((a, b) => a.position - b.position)) {
    const exists = byId.has(snap.id) || (onlyMissing && byName.has(`${snap.type}:${snap.name}`));
    if (exists) { skipped++; continue; }
    try {
      const parent = snap.parent ? (guild.channels.cache.get(snap.parent)?.id) : undefined;
      const ch = await guild.channels.create({
        name: snap.name,
        type: snap.type,
        parent,
        topic: snap.topic ?? undefined,
        nsfw: snap.nsfw,
        rateLimitPerUser: snap.rateLimit,
        permissionOverwrites: snap.overwrites.map(o => ({
          id: o.id, type: o.type,
          allow: BigInt(o.allow), deny: BigInt(o.deny),
        })),
        reason: `Darkknes restore · ${actor?.tag ?? 'sistema'}`,
      });
      created.push(ch.id);
    } catch { skipped++; }
  }
  log(guild.id, 'antiraid.restore', { actor, detail: `Recreados ${created.length} canales, ${skipped} omitidos` });
  return { created: created.length, skipped };
}

export async function detectMassDelete(guild, windowMs = 15000, threshold = 3) {
  const data = latest(guild.id);
  if (!data) return false;
  const since = Date.now() - windowMs;
  const missing = data.channels.filter(c => !guild.channels.cache.has(c.id)).length;
  return { missing, threshold, hit: missing >= threshold, since };
}