import { onChannelDelete } from '../systems/antiRaid.js';

export default {
  channelDelete: async (_client, channel) => {
    if (!channel.guild) return;
    await onChannelDelete(channel, channel.guild);
  },
};