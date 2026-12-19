import { Client, Collection, GatewayIntentBits, Partials } from 'discord.js';
import { config } from './config.js';
import { loadCommands, loadEvents } from './bot/loader.js';
import { startServer } from './web/server.js';
import { snapshot } from './systems/backup.js';
import { settings } from './db.js';

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
});

client.commands = new Collection();

await loadCommands(client);
await loadEvents(client);
await startServer(client);

client.once('ready', () => {
  console.log(`[darkknes] conectado como ${client.user.tag}`);
  setInterval(() => {
    for (const guild of client.guilds.cache.values()) {
      if (settings.get(guild.id).backup_enabled) snapshot(guild);
    }
  }, 15 * 60 * 1000);
});

client.login(config.token);