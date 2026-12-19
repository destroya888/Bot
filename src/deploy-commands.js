import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config } from './config.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const commandsDir = path.join(dir, 'commands');
const cuerpo = [];

const archivos = (await readdir(commandsDir))
  .filter((f) => f.endsWith('.js'))
  .sort();

for (const archivo of archivos) {
  const ruta = path.join(commandsDir, archivo);
  try {
    const mod = await import(pathToFileURL(ruta).href);
    const lista = mod.default ?? mod.commands ?? mod.command;
    if (!lista) {
      console.warn(`[darkknes] ${archivo} no exporta comandos, se omite`);
      continue;
    }
    for (const cmd of Array.isArray(lista) ? lista : [lista]) {
      if (!cmd?.data?.toJSON) {
        console.warn(`[darkknes] ${archivo} tiene un comando sin .data, se omite`);
        continue;
      }
      cuerpo.push(cmd.data.toJSON());
    }
  } catch (error) {
    console.error(`[darkknes] Error importando ${archivo}:`, error);
    process.exit(1);
  }
}

if (cuerpo.length === 0) {
  console.error('[darkknes] No hay comandos que registrar');
  process.exit(1);
}

const duplicados = cuerpo.map((c) => c.name).filter((n, i, a) => a.indexOf(n) !== i);
if (duplicados.length) {
  console.error(`[darkknes] Nombres de comando duplicados: ${[...new Set(duplicados)].join(', ')}`);
  process.exit(1);
}

const rest = new REST({ timeout: 30_000 }).setToken(config.token);
const ruta = config.devGuild
  ? Routes.applicationGuildCommands(config.clientId, config.devGuild)
  : Routes.applicationCommands(config.clientId);

try {
  const datos = await rest.put(ruta, { body: cuerpo });
  console.log(
    `[darkknes] ${datos.length} comandos registrados en ${config.devGuild ? `el guild ${config.devGuild}` : 'global'}`
  );
} catch (error) {
  console.error('[darkknes] Fallo al registrar comandos:', error);
  process.exit(1);
}