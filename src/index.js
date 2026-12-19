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

const cliente = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.GuildMember, Partials.Message, Partials.Reaction],
});

cliente.commands = new Collection();

const nombreEvento = (archivo, mod) =>
  mod.name ?? mod.default?.name ?? path.basename(archivo, '.js');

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
      const nombre = nombreEvento(archivo, mod);
      const ejecutar = mod.execute ?? mod.default?.execute ?? mod.run ?? mod.default;
      const unaVez = mod.once ?? mod.default?.once ?? false;

      if (typeof ejecutar !== 'function') {
        console.warn(`[darkknes] ${archivo} sin funcion execute, se omite`);
        continue;
      }

      const envoltorio = (...args) => {
        Promise.resolve(ejecutar(...args, cliente)).catch((error) =>
          console.error(`[darkknes] error en el evento ${nombre}:`, error)
        );
      };

      if (unaVez) cliente.once(nombre, envoltorio);
      else cliente.on(nombre, envoltorio);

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
      const lista = mod.default ?? mod.commands ?? mod.command;
      if (!lista) continue;

      for (const cmd of Array.isArray(lista) ? lista : [lista]) {
        const nombre = cmd?.data?.name;
        if (!nombre || typeof cmd.execute !== 'function') {
          console.warn(`[darkknes] ${archivo} comando incompleto, se omite`);
          continue;
        }
        cliente.commands.set(nombre, cmd);
      }
    } catch (error) {
      console.warn(`[darkknes] no se pudo cargar el comando ${archivo}: ${error.message}`);
    }
  }

  console.log(`[darkknes] ${cliente.commands.size} comandos en memoria`);
};

cliente.on('error', (error) => console.error('[darkknes] error del cliente:', error));
cliente.on('warn', (aviso) => console.warn('[darkknes] aviso:', aviso));

process.on('unhandledRejection', (error) => {
  console.error('[darkknes] promesa rechazada sin capturar:', error);
});

process.on('uncaughtException', (error) => {
  console.error('[darkknes] excepcion no capturada:', error);
});

const cerrar = async (senal) => {
  console.log(`[darkknes] cerrando por ${senal}`);
  await cliente.destroy().catch(() => {});
  process.exit(0);
};

process.on('SIGTERM', () => cerrar('SIGTERM'));
process.on('SIGINT', () => cerrar('SIGINT'));

await cargarEventos();
await cargarComandos();

try {
  await startServer(cliente);
} catch (error) {
  console.error('[darkknes] no se pudo levantar la web:', error.message);
  process.exit(1);
}

try {
  await cliente.login(config.token);
  console.log(`[darkknes] conectado como ${cliente.user?.tag}`);
} catch (error) {
  console.error('[darkknes] fallo el login de Discord:', error.message);
  process.exit(1);
}