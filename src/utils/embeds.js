import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import { E, lines, pick } from './emojis.js';

const fill = (tpl, vars = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export const ok = (text, vars) => new EmbedBuilder()
  .setColor(config.colors.ok)
  .setDescription(`${fill(pick(lines.ok), vars)}\n${text ?? ''}`.trim());

export const fail = (text) => new EmbedBuilder()
  .setColor(config.colors.err)
  .setDescription(`${E.bored} ${text}`);

export const info = (text) => new EmbedBuilder().setColor(config.colors.rgb).setDescription(text);

export const action = (kind, vars = {}, extra) => new EmbedBuilder()
  .setColor(kind === 'ban' ? config.colors.err : config.colors.rgb)
  .setDescription([fill(pick(lines[kind] || lines.ok), vars), extra].filter(Boolean).join('\n'));

export const serious = (text) => new EmbedBuilder().setColor(config.colors.warn).setDescription(`${E.alarm} ${text}`);