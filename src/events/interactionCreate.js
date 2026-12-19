import { open, close } from '../systems/tickets.js';
import { E } from '../utils/emojis.js';

export default {
  interactionCreate: async (client, interaction) => {
    try {
      if (interaction.isButton()) {
        if (interaction.customId.startsWith('ticket:')) {
          return open(interaction, Number(interaction.customId.split(':')[1]));
        }
        if (interaction.customId === 'ticket_close') return close(interaction);
        if (interaction.customId === 'ticket_claim') {
          return interaction.reply({ content: `${E.pepeking} <@${interaction.user.id}> tomó este ticket.` });
        }
        return;
      }

      if (!interaction.isChatInputCommand()) return;
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd) return;

      const ctx = {
        client, guild: interaction.guild, channel: interaction.channel,
        user: interaction.user, member: interaction.member, mentions: interaction.mentions,
        createdTimestamp: interaction.createdTimestamp,
        reply: (payload) => interaction.replied || interaction.deferred
          ? interaction.editReply(payload)
          : interaction.reply(typeof payload === 'string' ? { content: payload } : payload),
      };
      await cmd.run(ctx, []);
    } catch (err) {
      console.error('[interaction]', err);
      const msg = { content: `${E.sad} Error ejecutando eso.`, ephemeral: true };
      if (interaction.replied || interaction.deferred) interaction.followUp(msg).catch(() => {});
      else interaction.reply(msg).catch(() => {});
    }
  },
};