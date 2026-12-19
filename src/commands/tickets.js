import { SlashCommandBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import { buildPanel, panel, close } from '../systems/tickets.js';
import { ok, fail } from '../utils/embeds.js';
import { guard } from '../utils/perms.js';
import { E } from '../utils/emojis.js';

const panelCmd = {
  name: 'panel',
  aliases: ['ticketpanel', 'panelticket', 'tickets'],
  async run(ctx) {
    if (!(await guard(ctx, 'config', m => ctx.reply(m)))) return;
    const cfg = panel.get(ctx.guild.id) || {
      channel_id: ctx.channel.id,
      title: 'Soporte Darkknes',
      description: 'Abre un ticket con el botón que corresponda. Abre a ticket with the button below.',
      color: '#a855f7',
      buttons: JSON.stringify([
        { label: 'Soporte', base: 'Soporte', style: 'Primary', emoji: '🎫' },
        { label: 'Reportar', base: 'Reporte', style: 'Secondary', emoji: '🚨' },
      ]),
    };
    const { embed, row } = buildPanel(cfg);
    const msg = await ctx.channel.send({ embeds: [embed], components: [row] });
    panel.save(ctx.guild.id, {
      channel_id: ctx.channel.id, message_id: msg.id, title: cfg.title,
      description: cfg.description, color: cfg.color, image: cfg.image || null,
      buttons: typeof cfg.buttons === 'string' ? cfg.buttons : JSON.stringify(cfg.buttons),
    });
    await ctx.reply({ embeds: [ok(`Panel publicado en ${ctx.channel}`)] });
  },
  data: new SlashCommandBuilder().setName('panel').setDescription('Publica el panel de tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
};

const closeCmd = {
  name: 'close',
  aliases: ['cerrar', 'cerrarticket'],
  async run(ctx) { return close(ctx); },
  data: new SlashCommandBuilder().setName('close').setDescription('Cierra el ticket actual'),
};

const addCmd = {
  name: 'add',
  aliases: ['agregar', 'añadir'],
  async run(ctx, args) {
    const t = ctx.mentions?.users?.first();
    if (!t) return ctx.reply({ embeds: [fail('Menciona a quien añadir.')] });
    await ctx.channel.permissionOverwrites.edit(t.id, { ViewChannel: true, SendMessages: true });
    await ctx.reply(`${E.cute} <@${t.id}> añadido al ticket.`);
  },
  data: new SlashCommandBuilder().setName('add').setDescription('Añade a alguien al ticket')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario').setRequired(true)),
};

const removeCmd = {
  name: 'remove',
  aliases: ['quitar', 'remover'],
  async run(ctx, args) {
    const t = ctx.mentions?.users?.first();
    if (!t) return ctx.reply({ embeds: [fail('Menciona a quien quitar.')] });
    await ctx.channel.permissionOverwrites.delete(t.id);
    await ctx.reply(`${E.saitama} <@${t.id}> fuera del ticket.`);
  },
  data: new SlashCommandBuilder().setName('remove').setDescription('Quita a alguien del ticket')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario').setRequired(true)),
};

export default [panelCmd, closeCmd, addCmd, removeCmd];