import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { requireAuth, requireGuild } from '../middleware.js';
import { db } from '../../db.js';
import { config } from '../../config.js';

const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    filename: (_r, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_r, file, cb) => cb(null, /image\/(png|jpe?g|webp|gif)/.test(file.mimetype)),
});

export function cardsRoute(client) {
  const r = Router();
  r.use(requireAuth);

  r.get('/:guildId', async (req, res) => {
    const rows = db.prepare('SELECT * FROM cards WHERE guild_id=? ORDER BY created_at DESC').all(req.params.guildId);
    res.json(rows.map(c => ({ ...c, config: JSON.parse(c.config || '{}') })));
  });

  r.post('/:guildId', requireGuild(client), upload.fields([
    { name: 'png', maxCount: 1 }, { name: 'gif', maxCount: 1 },
  ]), async (req, res) => {
    const { name = 'Tarjeta', type = 'welcome', text, font, size, color, x, y, align, overlay } = req.body;
    const png = req.files?.png?.[0];
    if (!png) return res.status(400).json({ error: 'png_required' });

    const cfg = { text, font, size: Number(size), color, x: Number(x), y: Number(y), align, overlay: Number(overlay) };
    const info = db.prepare(`INSERT INTO cards (guild_id, name, png_path, gif_path, config, created_at)
      VALUES (?,?,?,?,?,?)`)
      .run(req.guild.id, name, png.filename, req.files?.gif?.[0]?.filename ?? null, JSON.stringify(cfg), Date.now());

    const key = type === 'leave' ? 'leave_card' : 'welcome_card';
    db.prepare(`UPDATE guild_settings SET ${key}=? WHERE guild_id=?`).run(info.lastInsertRowid, req.guild.id);

    res.json({ ok: true, id: info.lastInsertRowid });
  });

  r.post('/:guildId/:cardId/assign', requireGuild(client), async (req, res) => {
    const key = req.body.type === 'leave' ? 'leave_card' : 'welcome_card';
    db.prepare(`UPDATE guild_settings SET ${key}=? WHERE guild_id=?`).run(req.params.cardId, req.params.guildId);
    res.json({ ok: true });
  });

  r.delete('/:guildId/:cardId', requireGuild(client), async (req, res) => {
    db.prepare('DELETE FROM cards WHERE id=? AND guild_id=?').run(req.params.cardId, req.params.guildId);
    res.json({ ok: true });
  });

  r.post('/:guildId/:cardId/test', requireGuild(client), async (req, res) => {
    const guild = req.guild;
    const member = await guild.members.fetch(req.session.user.id);
    const { renderStatic } = await import('../../utils/cardRenderer.js');
    const card = db.prepare('SELECT * FROM cards WHERE id=?').get(req.params.cardId);
    if (!card) return res.status(404).json({ error: 'card' });
    const channelId = req.body.channelId;
    const channel = guild.channels.cache.get(channelId);
    if (!channel) return res.status(400).json({ error: 'channel' });
    const buf = await renderStatic(member, card);
    await channel.send({ files: [{ attachment: buf, name: 'preview.png' }] });
    res.json({ ok: true });
  });

  return r;
}