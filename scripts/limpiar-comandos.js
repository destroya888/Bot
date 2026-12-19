import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { config } from '../src/config.js';

const rest = new REST({ timeout: 30_000 }).setToken(config.token);

await rest.put(Routes.applicationCommands(config.clientId), { body: [] });
if (config.devGuild) {
  await rest.put(Routes.applicationGuildCommands(config.clientId, config.devGuild), { body: [] });
}
console.log('Comandos borrados');