import path from 'node:path';
import { readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Client, Collection, GatewayIntentBits, Partials } from 'discord.js';

const obligatorias = ['DISCORD_TOKEN', 'CLIENT_ID', 'SESSION_SECRET'];
const faltan = obligatorias.filter((k) => !process.env[k]?.trim());

if (faltan.length) {
  console.error(`[darkknes] Faltan variables de entorno: ${faltan.join(', ')}`);
  process.exit(1);
}

const { config } = await import('./config.js');
const { startServer } = await import('./web/server.js');

const here = path.dirname(fileURLToPath(import.meta.url));

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.GuildMember, Partials.Message, Partials.Reaction],
});

client.commands = new Collection();

const buscarFuncion = (mod, nombreSugerido) =>
  mod.execute ??
  mod.default?.execute ??
  mod.run ??
  mod.default?.run ??
  (nombreSugerido ? mod[nombreSugerido] : undefined) ??
  (typeof mod.default === 'function' ? mod.default : undefined) ??
  Object.values(mod).find((v) => typeof v === 'function');

const cargarEventos = async () => {
  const dir = path.join(here, 'events');
  let archivos = [];
  try {
    archivos = (await readdir(dir)).filter((f) => f.endsWith('.js'));
  } catch {
    console.warn('[darkknes] sin carpeta events');
    return;
  }

  for (const archivo of archivos) {
    try {
      const mod = await import(pathToFileURL(path.join(dir, archivo)).href);
      const nombre = mod.name ?? mod.default?.name ?? path.basename(archivo, '.js');
      const ejecutar = buscarFuncion(mod, nombre);
      const unaVez = mod.once ?? mod.default?.once ?? false;

      if (typeof ejecutar !== 'function') {
        console.warn(`[darkknes] ${archivo} sin funcion ejecutable, se omite`);
        continue;
      }

      const envoltorio = (...args) => {
        Promise.resolve(ejecutar(...args, client)).catch((error) =>
          console.error(`[darkknes] error en el evento ${nombre}:`, error)
        );
      };

      if (unaVez) client.once(nombre, envoltorio);
      else client.on(nombre, envoltorio);

      console.log(`[darkknes] evento cargado: ${nombre}`);
    } catch (error) {
      console.warn(`[darkknes] no se pudo cargar el evento ${archivo}: ${error.message}`);
    }
  }
};

const cargarComandos = async () => {
  const dir = path.join(here, 'commands');
  let archivos = [];
  try {
    archivos = (await readdir(dir)).filter((f) => f.endsWith('.js'));
  } catch {
    console.warn('[darkknes] sin carpeta commands');
    return;
  }

  for (const archivo of archivos) {
    try {
      const mod = await import(pathToFileURL(path.join(dir, archivo)).href);

      const candidatos = [];
      const empujar = (valor) => {
        if (!valor) return;
        if (Array.isArray(valor)) candidatos.push(...valor);
        else candidatos.push(valor);
      };

      empujar(mod.default);
      empujar(mod.commands);
      empujar(mod.command);
      for (const [clave, valor] of Object.entries(mod)) {
        if (['default', 'commands', 'command'].includes(clave)) continue;
        if (valor && typeof valor === 'object' && valor.data) candidatos.push(valor);
      }

      for (const cmd of candidatos) {
        const nombre = cmd?.data?.name;
        const ejecutar = cmd?.execute ?? cmd?.run;
        if (!nombre || typeof ejecutar !== 'function') {
          console.warn(`[darkknes] ${archivo} comando incompleto, se omite`);
          continue;
        }
        client.commands.set(nombre, { ...cmd, execute: ejecutar });
      }
    } catch (error) {
      console.warn(`[darkknes] no se pudo cargar el comando ${archivo}: ${error.message}`);
    }
  }

  console.log(`[darkknes] ${client.commands.size} comandos en memoria`);
};

client.on('error', (error) => console.error('[darkknes] error del cliente:', error));
client.on('warn', (aviso) => console.warn('[darkknes] aviso:', aviso));

process.on('unhandledRejection', (error) => {
  console.error('[darkknes] promesa rechazada sin capturar:', error);
});

process.on('uncaughtException', (error) => {
  console.error('[darkknes] excepcion no capturada:', error);
});

const cerrar = async (senal) => {
  console.log(`[darkknes] cerrando por ${senal}`);
  await client.destroy().catch(() => {});
  process.exit(0);
};

process.on('SIGTERM', () => cerrar('SIGTERM'));
process.on('SIGINT', () => cerrar('SIGINT'));

await cargarEventos();
await cargarComandos();

try {
  await startServer(client);
} catch (error) {
  console.error('[darkknes] no se pudo levantar la web:', error.message);
  process.exit(1);
}

try {
  await client.login(config.token);
  console.log(`[darkknes] conectado como ${client.user?.tag}`);
} catch (error) {
  console.error('[darkknes] fallo el login de Discord:', error.message);
  process.exit(1);
}