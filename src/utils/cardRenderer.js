import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';
import { config } from '../config.js';

const FONT_DIR = path.join(config.dataDir, 'fonts');
GlobalFonts.registerFromPath(path.join(FONT_DIR, 'Inter-Bold.ttf'), 'Inter Bold');

const DEFAULTS = {
  width: 900, height: 320,
  text: 'bienvenido {user}',
  font: 'Inter Bold', size: 52, color: '#ffffff',
  x: 0.5, y: 0.5, align: 'center', shadow: true, overlay: 0.35,
};

export function substitute(tpl, member) {
  return tpl
    .replace(/\{user\}/gi, member.user.username)
    .replace(/\{nickname\}/gi, member.displayName)
    .replace(/\{mention\}/gi, `<@${member.id}>`)
    .replace(/\{count\}/gi, String(member.guild.memberCount));
}

function layout(cfg) {
  const c = { ...DEFAULTS, ...cfg };
  return {
    ...c,
    width: Math.min(Math.max(Number(c.width) || 900, 200), 1920),
    height: Math.min(Math.max(Number(c.height) || 320, 80), 1080),
    size: Math.min(Math.max(Number(c.size) || 52, 12), 160),
  };
}

function drawText(ctx, cfg, text) {
  const { width, height, size, color, align, shadow, overlay } = cfg;
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${overlay})`;
  ctx.fillRect(0, 0, width, height);
  ctx.font = `${size}px "${cfg.font}"`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 14; }
  const x = align === 'center' ? width * cfg.x : align === 'right' ? width * 0.94 : width * 0.06;
  const lines = String(text).split('\n');
  const startY = height * cfg.y - ((lines.length - 1) * size * 1.2) / 2;
  lines.forEach((line, i) => ctx.fillText(line.slice(0, 60), x, startY + i * size * 1.2, width * 0.9));
  ctx.restore();
}

export async function renderStatic(member, card) {
  const cfg = layout({ ...JSON.parse(card.config || '{}'), ...(card.override || {}) });
  const canvas = createCanvas(cfg.width, cfg.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cfg.width, cfg.height);
  if (card.png_path) {
    try {
      const img = await loadImage(path.join(config.uploadDir, card.png_path));
      ctx.drawImage(img, 0, 0, cfg.width, cfg.height);
    } catch { /* fondo negro por defecto */ }
  }
  drawText(ctx, cfg, substitute(cfg.text, member));
  return canvas.toBuffer('image/png');
}

export async function renderAnimated(member, card) {
  const cfg = layout(JSON.parse(card.config || '{}'));
  const gifPath = path.join(config.uploadDir, card.gif_path);
  const overlay = createCanvas(cfg.width, cfg.height);
  drawText(overlay.getContext('2d'), cfg, substitute(cfg.text, member));
  const gif = await sharp(await fs.readFile(gifPath), { animated: true })
    .resize(cfg.width, cfg.height, { fit: 'cover' })
    .composite([{ input: overlay.toBuffer('image/png'), tile: true }])
    .gif()
    .toBuffer();
  return gif;
}