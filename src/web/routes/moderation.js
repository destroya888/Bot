import { Router } from 'express';
import { requireAuth, requireGuild } from '../middleware.js';
import { log } from '../../systems/logger.js';

export function moderationRoute(client) {
  const r = Router();
  r.use(requireAuth);

  const act = (kind) => async (req, res) => {
    const { guildId } = req.params;
    const guild = req.guild;
    const actor = { id: req.session.user.id, tag: req.session.user.username };
    const userId = req.body.userId;
    try {
      const member = await guild.members.fetch(userId).catch(() => null);
      if (kind === 'ban') await guild.bans.create(userId, { reason: `Panel: ${req.body.reason || ''}` });
      if (kind === 'unban') await guild.bans.remove(userId).catch(() => {});
      if (kind === 'kick') await member?.kick(req.body.reason);
      if (kind === 'mute') await member?.timeout((Number(req.body.minutes) || 10) * 60000, req.body.reason);
      if (kind === 'unmute') await member?.timeout(null);
      log(guildId, kind, { actor, target: { id: userId, tag: member?.user.tag }, detail: req.body.reason });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  };

  for (const kind of ['ban', 'unban', 'kick', 'mute', 'unmute']) {
    r.post(`/:guildId/${kind}`, requireGuild(client), act(kind));
  }

  r.post('/:guildId/purge', requireGuild(client), async (req, res) => {
    const channel = req.guild.channels.cache.get(req.body.channelId);
    if (!channel?.isTextBased()) return res.status(400).json({ error: 'channel' });
    const n = Math.min(Math.max(Number(req.body.amount) || 10, 1), 100);
    const deleted = await channel.bulkDelete(n, true);
    log(req.guild.id, 'purge', {
      actor: { id: req.session.user.id, tag: req.session.user.username },
      detail: `${deleted.size} en #${channel.name} (panel)`,
    });
    res.json({ ok: true, deleted: deleted.size });
  });

  const lock = (state) => async (req, res) => {
    const channel = req.guild.channels.cache.get(req.body.channelId);
    if (!channel) return res.status(400).json({ error: 'channel' });
    await channel.permissionOverwrites.edit(req.guild.roles.everyone, {
      SendMessages: state ? false : null,
    });
    log(req.guild.id, state ? 'channel.lock' : 'channel.unlock', {
      actor: { id: req.session.user.id, tag: req.session.user.username }, detail: channel.name,
    });
    res.json({ ok: true });
  };
  r.post('/:guildId/lock', requireGuild(client), lock(true));
  r.post('/:guildId/unlock', requireGuild(client), lock(false));

  return r;
}