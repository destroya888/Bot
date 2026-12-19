import { Router } from 'express';
import { requireAuth, requireGuild } from '../middleware.js';
import { snapshot, restore, latest } from '../../systems/backup.js';

export function backupRoute(client) {
  const r = Router();
  r.use(requireAuth);

  r.get('/:guildId', (req, res) => {
    const snap = latest(req.params.guildId);
    res.json(snap ? {
      savedAt: snap.savedAt, name: snap.name,
      channels: snap.channels.length, roles: snap.roles.length,
      sample: snap.channels.slice(0, 40).map(c => ({ name: c.name, type: c.type })),
    } : null);
  });

  r.post('/:guildId', requireGuild(client), async (req, res) => {
    const snap = snapshot(req.guild);
    res.json({ ok: true, channels: snap.channels.length });
  });

  r.post('/:guildId/restore', requireGuild(client), async (req, res) => {
    const actor = { id: req.session.user.id, tag: req.session.user.username };
    const result = await restore(req.guild, actor);
    res.json(result);
  });

  return r;
}