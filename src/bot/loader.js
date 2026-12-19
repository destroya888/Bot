import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

export async function loadCommands(client) {
  const root = path.join(dir, '..', 'commands');
  for (const file of await readdir(root)) {
    const mod = await import(pathToFileURL(path.join(root, file)).href);
    for (const cmd of mod.default || []) client.commands.set(cmd.name, cmd);
  }
  console.log(`[darkknes] ${client.commands.size} comandos cargados`);
}

export async function loadEvents(client) {
  const root = path.join(dir, '..', 'events');
  for (const file of await readdir(root)) {
    const mod = await import(pathToFileURL(path.join(root, file)).href);
    for (const [event, handler] of Object.entries(mod.default || {})) {
      const fn = (...args) => handler(client, ...args);
      if (event === 'ready') client.once(event, fn);
      else client.on(event, fn);
    }
  }
}