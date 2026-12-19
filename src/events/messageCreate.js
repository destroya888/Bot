import { findCommand } from '../utils/fuzzy.js';
import { settings } from '../db.js';
import { E } from '../utils/emojis.js';

export default {
  messageCreate: async (client, message) => {
    if (message.author.bot || !message.guild) return;
    const prefix = settings.get(message.guild.id).prefix || 'd.';
    if (!message.content.toLowerCase().startsWith(prefix.toLowerCase())) return;

    const [raw, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmd = findCommand(client.commands, raw);
    if (!cmd) return;

    const ctx = {
      client, message, guild: message.guild, channel: message.channel,
      author: message.author, member: message.member, mentions: message.mentions,
      createdTimestamp: message.createdTimestamp,
      reply: (payload) => message.reply(typeof payload === 'string' ? { content: payload } : payload),
    };
    try {
      await cmd.run(ctx, args);
    } catch (err) {
      console.error(`[cmd:${cmd.name}]`, err);
      message.reply(`${E.sad} Algo se rompió ejecutando \`${cmd.name}\`.`).catch(() => {});
    }
  },
};