import { Router } from 'express';
import { requireAuth } from '../middleware.js';
import { settings } from '../../db.js';

export function guildsRoute(client) {
  const r = Router();
  r.use(requireAuth);

  r.get('/', async (req, res) => {
    const guilds = client.guilds.cache
      .filter(g => g.members.cache.has(req.session.user.id) || g.ownerId === req.session.user.id)
      .map(g => ({
        id: g.id, name: g.name, icon: g.iconURL({ size: 128 }),
        members: g.memberCount,
        botAdmin: g.members.me?.permissions.has(8n) ?? false,
      }));
    res.json(guilds);
  });

  r.get('/:guildId/settings', async (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId);
    if (!guild) return res.status(404).json({ error: 'guild' });
    const cfg = settings.get(guild.id);
    res.json({
      ...cfg,
      channels: guild.channels.cache
        .filter(c => c.isTextBased())
        .map(c => ({ id: c.id, name: c.name }))
        .slice(0, 200),
    });
  });

  r.patch('/:guildId/settings', async (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId);
    if (!guild) return res.status(404).json({ error: 'guild' });
    const allowed = ['prefix', 'welcome_channel', 'leave_channel', 'welcome_text',
      'leave_text', 'welcome_card', 'leave_card', 'log_channel', 'alert_channel',
      'antiraid_enabled', 'backup_enabled'];
    const patch = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
    settings.set(guild.id, patch);
    res.json({ ok: true, settings: settings.get(guild.id) });
  });

  return r;
}