import { Router } from 'express';
import { db } from '../../db.js';
import { requireAuth } from '../middleware.js';

export function logsRoute() {
  const r = Router();
  r.use(requireAuth);

  r.get('/:guildId', (req, res) => {
    const { type, actor, q, before } = req.query;
    const where = ['guild_id = ?'];
    const params = [req.params.guildId];

    if (type) { where.push('type = ?'); params.push(type); }
    if (actor) { where.push('(actor_id = ? OR actor_tag LIKE ?)'); params.push(actor, `%${actor}%`); }
    if (q) {
      where.push('(detail LIKE ? OR target_tag LIKE ? OR actor_tag LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (before) { where.push('created_at < ?'); params.push(Number(before)); }

    const rows = db.prepare(`SELECT * FROM logs WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 100`).all(...params);
    const types = db.prepare('SELECT DISTINCT type FROM logs WHERE guild_id=? ORDER BY type').all(req.params.guildId);
    res.json({ rows, types: types.map(t => t.type) });
  });

  return r;
}