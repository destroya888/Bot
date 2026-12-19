import { AuditLogEvent } from 'discord.js';
import { db, settings } from '../db.js';
import { log } from './logger.js';
import { client } from '../index.js';
import { restore } from './backup.js';

const joins = new Map();
const WINDOW = 12000;
const JOIN_LIMIT = 8;
const MIN_AGE_MS = 7 * 24 * 3600 * 1000;

const hits = new Map();

export async function onJoin(member) {
  const cfg = settings.get(member.guild.id);
  if (!cfg.antiraid_enabled) return;

  const key = member.guild.id;
  const now = Date.now();
  const list = (joins.get(key) || []).filter(t => now - t < WINDOW);
  list.push(now);
  joins.set(key, list);

  const young = now - member.user.createdTimestamp < MIN_AGE_MS;
  if (list.length >= JOIN_LIMIT) {
    const count = (hits.get(key) || 0) + 1;
    hits.set(key, count);
    if (count <= 3) await alert(member.guild, `${list.length} entradas en ${Math.round(WINDOW / 1000)}s`, member);
  }

  if (young && list.length >= JOIN_LIMIT) {
    await member.ban({ reason: 'Darkknes antiraid · cuenta nueva en oleada' }).catch(() => {});
    log(member.guild.id, 'antiraid.joinban', {
      target: { id: member.id, tag: member.user.tag },
      detail: 'Cuenta nueva durante oleada',
    });
  }
}

export async function onChannelDelete(channel, guild) {
  const cfg = settings.get(guild.id);
  if (!cfg.antiraid_enabled || !channel.deletable) return;

  const deletedAt = Date.now();
  await new Promise(r => setTimeout(r, 1200));

  const removed = guild.channels.cache.filter(c => c.deleted);
  if (removed.size < 2) return;

  let culprit = null;
  try {
    const audit = await guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete, limit: 5 });
    const entry = audit.entries.find(e => deletedAt - e.createdTimestamp < 20000);
    if (entry?.executor) culprit = entry.executor;
  } catch { /* sin permiso de audit log */ }

  const trusted = culprit && (culprit.id === guild.ownerId || culprit.bot === false && settings.get(guild.id).antiraid_enabled === 0);
  if (culprit && !trusted) {
    await guild.bans.create(culprit.id, { reason: 'Darkknes antiraid · borrado masivo de canales' }).catch(() => {});
  }

  const result = await restore(guild, culprit ?? null);
  await alert(guild, `Borrado masivo: ${removed.size} canales. Restaurados ${result.created}.`, null, culprit);
  log(guild.id, 'antiraid.channeldelete', {
    actor: culprit ? { id: culprit.id, tag: culprit.tag } : null,
    detail: `Borrados ${removed.size} · restaurados ${result.created}`,
  });
}

export async function alert(guild, text, member, culprit) {
  const cfg = settings.get(guild.id);
  const channel = client.channels.cache.get(cfg.alert_channel || cfg.log_channel);
  if (!channel) return;
  const lines = [
    '## ALERTA ANTI-RAID',
    text,
    member ? `Sujeto: ${member.user.tag} (${member.id}) · cuenta ${Math.round((Date.now() - member.user.createdTimestamp) / 86400000)}d` : null,
    culprit ? `Ejecutor: ${culprit.tag} (${culprit.id})` : null,
  ].filter(Boolean);
  channel.send({ content: '<a:Alarm:1571278014275387492> ' + lines.join('\n') }).catch(() => {});
}

export function reset() { joins.clear(); hits.clear(); }
export { db };