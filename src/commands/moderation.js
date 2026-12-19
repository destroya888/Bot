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
    log(ctx.guild.id, 'ban.temp', { actor: ctx.author ?? ctx.u