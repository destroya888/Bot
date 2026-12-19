import { Router } from 'express';
import { requireAuth, requireGuild } from '../middleware.js';
import { db } from '../../db.js';
import { panel, buildPanel } from '../../systems/tickets.js';

export function ticketsRoute(client) {
  const r = Router();
  r.use(requireAuth);

  r.get('/:guildId', async (req, res) => {
    const rows = db.prepare('SELECT * FROM tickets WHERE guild_id=? ORDER BY created_at DESC LIMIT 100').all(req.params.guildId);
    res.json({ tickets: rows, panel: panel.get(req.params.guildId) ?? null });
  });

  r.patch('/:guildId/panel', requireGuild(client), async (req, res) => {
    const { channelId, title, description, color, image, buttons } = req.body;
    const cfg = {
      channel_id: channelId, message_id: null, title, description,
      color: color || '#a855f7', image: image || null,
      buttons: JSON.stringify(buttons || []),
    };
    const channel = req.guild.channels.cache.get(channelId);
    if (!channel) return res.status(400).json({ error: 'channel' });

    const { embed, row } = buildPanel(cfg);
    const msg = await channel.send({ embeds: [embed], components: [row] });
    cfg.message_id = msg.id;
    panel.save(req.guild.id, cfg);
    res.json({ ok: true, messageId: msg.id });
  });

  r.post('/:guildId/:channelId/close', requireGuild(client), async (req, res) => {
    const channel = req.guild.channels.cache.get(req.params.channelId);
    if (!channel) return res.status(400).json({ error: 'channel' });
    db.prepare('UPDATE tickets SET status=?, closed_at=?, closed_by=? WHERE channel_id=?')
      .run('closed', Date.now(), req.session.user.id, channel.id);
    await channel.delete().catch(() => {});
    res.json({ ok: true });
  });

  return r;
}