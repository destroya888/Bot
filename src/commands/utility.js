import { SlashCommandBuilder } from 'discord.js';
import { E, pick, lines } from '../utils/emojis.js';
import { info } from '../utils/embeds.js';

const hola = {
  name: 'hola',
  aliases: ['hi', 'hello', 'buenas', 'saludos', 'hey', 'holaa'],
  async run(ctx) {
    await ctx.reply(pick(lines.hola));
  },
  data: new SlashCommandBuilder().setName('hola').setDescription('Saluda al bot'),
};

const ping = {
  name: 'ping',
  aliases: ['pong', 'latencia', 'ms'],
  async run(ctx) {
    const sent = await ctx.reply(`${E.boom} midiendo...`);
    const ms = sent.createdTimestamp - ctx.createdTimestamp;
    await sent.edit(`${pick(lines.ping)} \`${ms}ms\` · ws \`${ctx.client.ws.ping}ms\``);
  },
  data: new SlashCommandBuilder().setName('ping').setDescription('Latencia del bot'),
};

const ayuda = {
  name: 'ayuda',
  aliases: ['help', 'comandos', 'commands', 'aiuda'],
  async run(ctx) {
    const groups = {
      'Moderación': ['ban', 'tempban', 'unban', 'kick', 'mute', 'purge', 'lock', 'unlock', 'slowmode', 'warn'],
      'Tickets': ['panel', 'close', 'add', 'remove'],
      'Config': ['setwelcome', 'setleave', 'prefix', 'antiraid', 'gban', 'backup'],
      'Utilidad': ['hola', 'ping', 'avatar', 'serverinfo', 'userinfo'],
    };
    const body = Object.entries(groups)
      .map(([k, v]) => `**${k}**\n${v.map(c => `\`d.${c}\` / \`/${c}\``).join(' · ')}`)
      .join('\n\n');
    await ctx.reply({ embeds: [info(`${E.cute} Prefijo \`d.\` o slash. También acepto errores de tipeo.\n\n${body}`)] });
  },
  data: new SlashCommandBuilder().setName('ayuda').setDescription('Lista de comandos'),
};

const avatar = {
  name: 'avatar',
  aliases: ['pfp', 'foto'],
  async run(ctx, args) {
    const user = ctx.mentions?.users?.first() || (args[0] ? await ctx.client.users.fetch(args[0]).catch(() => null) : ctx.author || ctx.user);
    if (!user) return ctx.reply(`${E.bored} No encontré a ese usuario.`);
    await ctx.reply(user.displayAvatarURL({ size: 1024, extension: 'png' }));
  },
  data: new SlashCommandBuilder().setName('avatar').setDescription('Avatar de un usuario')
    .addUserOption(o => o.setName('usuario').setDescription('Usuario')),
};

const serverinfo = {
  name: 'serverinfo',
  aliases: ['server', 'info'],
  async run(ctx) {
    const g = ctx.guild;
    await ctx.reply({ embeds: [info(
      `${E.pepeking} **${g.name}**\nMiembros: ${g.memberCount}\nCanales: ${g.channels.cache.size}\nCreado: <t:${Math.floor(g.createdTimestamp / 1000)}:R>`
    )] });
  },
  data: new SlashCommandBuilder().setName('serverinfo').setDescription('Info del servidor'),
};

export default [hola, ping, ayuda, avatar, serverinfo];