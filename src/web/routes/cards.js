import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { requireAuth, requireGuild } from '../middleware.js';
import { db } from '../../db.js';
import { config } from '../../config.js';

const MIME = /^image\/(png|jpe?g|webp|gif)$/;
const MAX_BYTES = 12 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: config.uploadDir,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.bin';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 2, fields: 20 },
  fileFilter: (_req, file, cb) => {
    if (MIME.test(file.mimetype)) return cb(null, true);
    const err = new Error('mime');
    err.name = 'MulterError';
    err.code = 'BAD_MIME';
    cb(err);
  },
});

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const cleanName = (value) => String(value ?? 'Tarjeta').trim().slice(0, 40) || 'Tarjeta';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function cardsRoute(client) {
  const r = Router();
  r.use(requireAuth);

  r.get('/:guildId', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM cards WHERE guild_id=? ORDER BY created_at DESC')
      .all(req.params.guildId);
    res.json(rows.map(c => ({ ...c, config: JSON.parse(c.config || '{}') })));
  });

  r.post(
    '/:guildId',
    requireGuild(client),
    upload.fields([{ name: 'png', maxCount: 1 }, { name: 'gif', maxCount: 1 }]),
    (req, res) => {
      const png = req.files?.png?.[0];
      if (!png) return res.status(400).json({ error: 'png_required' });

      const type = req.body.type === 'leave' ? 'leave' : 'welcome';
      const cfg = {
        text: String(req.body.text ?? 'bienvenido {nickname}').slice(0, 120),
        font: String(req.body.font ?? 'Inter').slice(0, 40),
        size: clamp(num(req.body.size, 52), 12, 160),
        color: /^#[0-9a-f]{6}$/i.test(req.body.color ?? '') ? req.body.color : '#ffffff',
        x: clamp(num(req.body.x, 0.5), 0, 1),
        y: clamp(num(req.body.y, 0.5), 0, 1),
        align: ['left', 'center', 'right'].includes(req.body.align) ? req.body.align : 'center',
        overlay: clamp(num(req.body.overlay, 0.35), 0, 1),
      };

      const info = db
        .prepare(`INSERT INTO cards (guild_id, name, png_path, gif_path, config, created_at)
                  VALUES (?,?,?,?,?,?)`)
        .run(
          req.guild.id,
          cleanName(req.body.name),
          png.filename,
          req.files?.gif?.[0]?.filename ?? null,
          JSON.stringify(cfg),
          Date.now(),
        );

      const key = type === 'leave' ? 'leave_card' : 'welcome_card';
      db.prepare(`UPDATE guild_settings SET ${key}=?, updated_at=? WHERE guild_id=?`)
        .run(info.lastInsertRowid, Date.now(), req.guild.id);

      res.json({ ok: true, id: info.lastInsertRowid, type });
    },
  );

  r.post('/:guildId/:cardId/assign', requireGuild(client), (req, res) => {
    const card = db
      .prepare('SELECT id FROM cards WHERE id=? AND guild_id=?')
      .get(req.params.cardId, req.params.guildId);
    if (!card) return res.status(404).json({ error: 'card' });

    const key = req.body.type === 'leave' ? 'leave_card' : 'welcome_card';
    db.prepare(`UPDATE guild_settings SET ${key}=?, updated_at=? WHERE guild_id=?`)
      .run(card.id, Date.now(), req.guild.id);
    res.json({ ok: true });
  });

  r.delete('/:guildId/:cardId', requireGuild(client), (req, res) => {
    const card = db
      .prepare('SELECT * FROM cards WHERE id=? AND guild_id=?')
      .get(req.params.cardId, req.params.guildId);
    if (!card) return res.status(404).json({ error: 'card' });

    db.prepare('DELETE FROM cards WHERE id=?').run(card.id);
    res.json({ ok: true });
  });

  r.post('/:guildId/:cardId/test', requireGuild(client), async (req, res, next) => {
    try {
      const card = db
        .prepare('SELECT * FROM cards WHERE id=? AND guild_id=?')
        .get(req.params.cardId, req.params.guildId);
      if (!card) return res.status(404).json({ error: 'card' });

      const channel = req.guild.channels.cache.get(req.body.channelId);
      if (!channel?.isTextBased()) return res.status(400).json({ error: 'channel' });

      const member = await req.guild.members.fetch(req.session.user.id);
      const { renderStatic } = await import('../../utils/cardRenderer.js');
      const buffer = await renderStatic(member, card);

      await channel.send({ files: [{ attachment: buffer, name: 'preview.png' }] });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  r.use((err, _req, res, _next) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'too_large', max: MAX_BYTES });
    }
    if (err?.code === 'LIMIT_FILE_COUNT') return res.status(400).json({ error: 'too_many_files' });
    if (err?.code === 'BAD_MIME') return res.status(415).json({ error: 'bad_mime' });
    if (err?.name === 'MulterError') return res.status(400).json({ error: err.code });
    console.error('[cards]', err);
    res.status(500).json({ error: 'upload' });
  });

  return r;
}