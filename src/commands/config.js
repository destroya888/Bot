import { SlashCommandBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import { settings } from '../db.js';
import { ok, fail, serious } from '../utils/embeds.js';
import { guard } from '../utils/perms.js';
import { gban, sweep } from '../systems/gban.js';
import { snapshot, restore } from '../systems/backup.js';
import { E } from '../utils/emojis.js';

const setwelcome = {
  name: 'setwelcome',
  aliases: ['bienvenida', 'setbienvenida'],
  async run(ctx, args) {
    if (!(await guard(ctx, 'config', m => ctx.reply(m)))) return;
    const ch = ctx.mentions?.channels?.first() || ctx.guild.channels.cache.get(args[0]?.replace(/\D/g, ''));
    if (!ch) return ctx.reply({ embeds: [fail('Menciona un canal.')] });
    settings.set(ctx.guild.id, { welcome_channel: ch.id });
    await ctx.reply({ embeds: [ok(`Canal de bienvenidas: ${ch}`)] });
  },
  data: new SlashCommandBuilder().setName('setwelcome').setDescription('Canal de bienvenidas')
    .addChannelOption(o => o.setName('canal').setDescription('Canal').addChannelTypes(ChannelType.GuildText).setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
};

const setleave = {
  name: 'setleave',
  aliases: ['salida', 'setsalida'],
  async run(ctx, args) {
    if (!(await guard(ctx, 'config', m => ctx.reply(m)))) return;
    const ch = ctx.mentions?.channels?.first() || ctx.guild.channels.cache.get(args[0]?.replace(/\D/g, ''));
    if (!ch) return ctx.reply({ embeds: [fail('Menciona un canal.')] });
    settings.set(ctx.guild.id, { leave_channel: ch.id });
    await ctx.reply({ embeds: [ok(`Canal de salidas: ${ch}`)] });
  },
  data: new SlashCommandBuilder().setName('setleave').setDescription('Canal de salidas')
    .addChannelOption(o => o.setName('canal').setDescription('Canal').addChannelTypes(ChannelType.GuildText).setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
};

const prefix = {
  name: 'prefix',
  aliases: ['prefijo'],
  async run(ctx, args) {
    if (!(await guard(ctx, 'config', m => ctx.reply(m)))) return;
    const p = (args[0] || '').slice(0, 4);
    if (!p) return ctx.reply({ embeds: [fail('Pasa un prefijo.')] });
    settings.set(ctx.guild.id, { prefix: p });
    await ctx.reply({ embeds: [ok(`Prefijo ahora es \`${p}\``)] });
  },
  data: new SlashCommandBuilder().setName('prefix').setDescription('Cambia el prefijo')
    .addStringOption(o => o.setName('prefijo').setDescription('Nuevo prefijo').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
};

const antiraid = {
  name: 'antiraid',
  aliases: ['raid', 'antiraideo'],
  async run(ctx, args) {
    if (!(await guard(ctx, 'config', m => ctx.reply(m)))) return;
    const on = (args[0] || 'on').toLowerCase() !== 'off';
    settings.set(ctx.guild.id, { antiraid_enabled: on ? 1 : 0 });
    await ctx.reply({ embeds: [on ? serious('Antiraid activado.') : ok('Antiraid desactivado.')] });
  },
  data: new SlashCommandBuilder().setName('antiraid').setDescription('Activa/desactiva antiraid')
    .addStringOption(o => o.setName('estado').setDescription('on/off').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
};

const gbanCmd = {
  name: 'gban',
  aliases: ['banGlobal', 'globalban', 'banglobal'],
  async run(ctx, args) {
    if (!(await guard(ctx, 'ban', m => ctx.reply(m)))) return;
    const id = (args[0] || '').replace(/\D/g, '');
    if (!id) return ctx.reply({ embeds: [fail('Pasa una ID.')] });
    const reason = args.slice(1).join(' ') || 'Sin motivo';
    gban.add(id, reason, (ctx.author ?? ctx.user).id);
    const n = await sweep(id, reason, (ctx.author ?? ctx.user).tag);
    await ctx.reply({ embeds: [serious(`Gban aplicado a <@${id}> en ${n} servidores. ${E.alarm}`)] });
  },
  data: new SlashCommandBuilder().setName('gban').setDescription('Baneo global')
    .addStringOption(o => o.setName('id').setDescription('ID').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo'))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
};

const backupCmd = {
  name: 'backup',
  aliases: ['respaldo', 'copia'],
  async run(ctx, args) {
    if (!(await guard(ctx, 'config', m => ctx.reply(m)))) return;
    if ((args[0] || '').toLowerCase() === 'restore') {
      const r = await restore(ctx.guild, ctx.author ?? ctx.user);
      return ctx.reply({ embeds: [ok(`Restaurados ${r.created}, omitidos ${r.skipped}`)] });
    }
    const snap = snapshot(ctx.guild);
    await ctx.reply({ embeds: [ok(`Backup guardado: ${snap.channels.length} canales`)] });
  },
  data: new SlashCommandBuilder().setName('backup').setDescription('Backup o restore')
    .addStringOption(o => o.setName('accion').setDescription('save/restore'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
};

export default [setwelcome, setleave, prefix, antiraid, gbanCmd, backupCmd];