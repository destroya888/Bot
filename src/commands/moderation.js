import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { action, fail } from '../utils/embeds.js';
import { guard } from '../utils/perms.js';
import { log } from '../systems/logger.js';

const target = (ctx, args) => {
  const user = ctx.mentions?.users?.first() || (args[0] ? { id: args[0].replace(/\D/g, '') } : null);
  if (!user) return null;
  return ctx.guild.members.cache.get(user.id) || user;
};

const ban = {
  name: 'ban',
  aliases: ['banear', 'prohibido', 'prohibir', 'banearlo', 'bna', 'bn'],
  kind: 'ban',
  async run(ctx, args) {
    if (!(await guard(ctx, 'ban', m => ctx.reply(m)))) return;
    const t = target(ctx, args);
    if (!t) return ctx.reply({ embeds: [fail('Menciona a alguien o pasa una ID.')] });
    const reason = args.slice(1).join(' ') || 'Sin motivo';
    await ctx.guild.bans.create(t.id, { reason: `por ${ctx.author?.tag ?? ctx.user.tag}: ${reason}` });
    log(ctx.guild.id, 'ban', { actor: ctx.author ?? ctx.user, target: { id: t.id, tag: t.tag ?? t.user?.tag }, detail: reason });
    await ctx.reply({ embeds: [action('ban', { t: `<@${t.id}>` }, `Motivo: ${reason}`)] });
  },
  data: new SlashCommandBuilder().setName('ban').setDescription('Banea a un usuario')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo'))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
};

const tempban = {
  name: 'tempban',
  aliases: ['bantemp', 'bantemporal'],
  kind: 'ban',
  async run(ctx, args) {
    if (!(await guard(ctx, 'ban', m => ctx.reply(m)))) return;
    const t = target(ctx, args);
    const mins = Number(args[1]) || 60;
    if (!t) return ctx.reply({ embeds: [fail('Falta el usuario.')] });
    await ctx.guild.bans.create(t.id, { reason: `tempban ${mins}m` });
    setTimeout(() => ctx.guild.bans.remove(t.id).catch(() => {}), mins * 60000);
    log(ctx.guild.id, 'ban.temp', { actor: ctx.author ?? ctx.user, target: { id: t.id, tag: t.tag }, detail: `${mins}m` });
    await ctx.reply({ embeds: [action('ban', { t: `<@${t.id}>` }, `Duración: ${mins} min`)] });
  },
  data: new SlashCommandBuilder().setName('tempban').setDescription('Ban temporal')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Minutos').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
};

const unban = {
  name: 'unban',
  aliases: ['desbanear', 'desban', 'unbanear'],
  kind: 'ban',
  async run(ctx, args) {
    if (!(await guard(ctx, 'ban', m => ctx.reply(m)))) return;
    const id = (args[0] || '').replace(/\D/g, '');
    if (!id) return ctx.reply({ embeds: [fail('Pasa una ID.')] });
    await ctx.guild.bans.remove(id).catch(() => {});
    log(ctx.guild.id, 'unban', { actor: ctx.author ?? ctx.user, target: { id } });
    await ctx.reply({ embeds: [action('unlock', {}, `Desbaneado <@${id}>`)] });
  },
  data: new SlashCommandBuilder().setName('unban').setDescription('Desbanea por ID')
    .addStringOption(o => o.setName('id').setDescription('ID').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
};

const kick = {
  name: 'kick',
  aliases: ['expulsar', 'patada', 'hechar', 'echar'],
  kind: 'kick',
  async run(ctx, args) {
    if (!(await guard(ctx, 'kick', m => ctx.reply(m)))) return;
    const t = target(ctx, args);
    if (!t) return ctx.reply({ embeds: [fail('Menciona a alguien.')] });
    const reason = args.slice(1).join(' ') || 'Sin motivo';
    await t.kick(reason);
    log(ctx.guild.id, 'kick', { actor: ctx.author ?? ctx.user, target: { id: t.id, tag: t.user?.tag }, detail: reason });
    await ctx.reply({ embeds: [action('kick', { t: `<@${t.id}>` }, reason)] });
  },
  data: new SlashCommandBuilder().setName('kick').setDescription('Expulsa a un usuario')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
};

const mute = {
  name: 'mute',
  aliases: ['silenciar', 'timeout', 'mutear', 'callar'],
  kind: 'mute',
  async run(ctx, args) {
    if (!(await guard(ctx, 'mute', m => ctx.reply(m)))) return;
    const t = target(ctx, args);
    const mins = Math.min(Math.max(Number(args[1]) || 10, 1), 10080);
    if (!t) return ctx.reply({ embeds: [fail('Menciona a alguien.')] });
    await t.timeout(mins * 60000, args.slice(2).join(' ') || 'Mute');
    log(ctx.guild.id, 'mute', { actor: ctx.author ?? ctx.user, target: { id: t.id, tag: t.user?.tag }, detail: `${mins}m` });
    await ctx.reply({ embeds: [action('mute', { t: `<@${t.id}>` }, `Duración: ${mins} min`)] });
  },
  data: new SlashCommandBuilder().setName('mute').setDescription('Silencia temporalmente')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Minutos').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),
};

const purge = {
  name: 'purge',
  aliases: ['limpiar', 'clear', 'purgar', 'borrar'],
  kind: 'purge',
  async run(ctx, args) {
    if (!(await guard(ctx, 'purge', m => ctx.reply(m)))) return;
    const n = Math.min(Math.max(Number(args[0]) || 10, 1), 100);
    const deleted = await ctx.channel.bulkDelete(n, true);
    log(ctx.guild.id, 'purge', { actor: ctx.author ?? ctx.user, detail: `${deleted.size} en #${ctx.channel.name}` });
    const msg = await ctx.reply({ embeds: [action('purge', { n: deleted.size })] });
    setTimeout(() => msg.delete().catch(() => {}), 4000);
  },
  data: new SlashCommandBuilder().setName('purge').setDescription('Borra mensajes')
    .addIntegerOption(o => o.setName('cantidad').setDescription('1-100').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
};

const lock = {
  name: 'lock',
  aliases: ['cerrar', 'bloquear', 'lockchannel'],
  kind: 'lock',
  async run(ctx) {
    if (!(await guard(ctx, 'lock', m => ctx.reply(m)))) return;
    await ctx.channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: false });
    log(ctx.guild.id, 'channel.lock', { actor: ctx.author ?? ctx.user, detail: ctx.channel.name });
    await ctx.reply({ embeds: [action('lock')] });
  },
  data: new SlashCommandBuilder().setName('lock').setDescription('Cierra el canal')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
};

const unlock = {
  name: 'unlock',
  aliases: ['abrir', 'desbloquear', 'unlockchannel'],
  kind: 'lock',
  async run(ctx) {
    if (!(await guard(ctx, 'lock', m => ctx.reply(m)))) return;
    await ctx.channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: null });
    log(ctx.guild.id, 'channel.unlock', { actor: ctx.author ?? ctx.user, detail: ctx.channel.name });
    await ctx.reply({ embeds: [action('unlock')] });
  },
  data: new SlashCommandBuilder().setName('unlock').setDescription('Abre el canal')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
};

const slowmode = {
  name: 'slowmode',
  aliases: ['slow', 'lento', 'modolento'],
  kind: 'lock',
  async run(ctx, args) {
    if (!(await guard(ctx, 'lock', m => ctx.reply(m)))) return;
    const s = Math.min(Math.max(Number(args[0]) || 0, 0), 21600);
    await ctx.channel.setRateLimitPerUser(s);
    await ctx.reply({ embeds: [action('ok', {}, `Slowmode: ${s}s`)] });
  },
  data: new SlashCommandBuilder().setName('slowmode').setDescription('Modo lento')
    .addIntegerOption(o => o.setName('segundos').setDescription('0 para quitar').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
};

export default [ban, tempban, unban, kick, mute, purge, lock, unlock, slowmode];