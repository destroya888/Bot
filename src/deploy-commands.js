import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config } from './config.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const body = [];

for (const file of await readdir(path.join(dir, 'commands'))) {
  const mod = await import(pathToFileURL(path.join(dir, 'commands', file)).href);
  for (const cmd of mod.default || []) body.push(cmd.data.toJSON());
}

const rest = new REST().setToken(config.token);
const route = config.devGuild
  ? Routes.applicationGuildCommands(config.clientId, config.devGuild)
  : Routes.applicationCommands(config.clientId);

const data = await rest.put(route, { body });
console.log(`[darkknes] ${data.length} comandos registrados`);