import { snapshot } from '../systems/backup.js';

export default {
  ready: async (client) => {
    client.user.setPresence({
      activities: [{ name: 'd.ayuda · Darkknes', type: 0 }],
      status: 'online',
    });
    for (const guild of client.guilds.cache.values()) snapshot(guild);
  },
};