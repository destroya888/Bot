import 'dotenv/config';
import path from 'node:path';

const requerido = (nombre) => {
  const valor = process.env[nombre]?.trim();
  if (!valor) {
    throw new Error(
      `[darkknes] Falta la variable de entorno ${nombre}. ` +
      `Revisa el .env local o los secrets del despliegue.`
    );
  }
  return valor;
};

const numero = (valor, porDefecto) => {
  const n = Number.parseInt(valor ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
};

const produccion = process.env.NODE_ENV === 'production';
const dataDir = path.resolve(process.env.DATA_DIR?.trim() || './data');

export const config = {
  produccion,
  token: requerido('DISCORD_TOKEN'),
  clientId: requerido('CLIENT_ID'),
  clientSecret: process.env.CLIENT_SECRET?.trim() || null,
  publicUrl: (process.env.PUBLIC_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, ''),
  sessionSecret:
    process.env.SESSION_SECRET?.trim() ||
    (produccion ? requerido('SESSION_SECRET') : 'darkknes-dev-secret'),
  port: numero(process.env.PORT, 3000),
  dataDir,
  uploadDir: path.join(dataDir, 'uploads'),
  dbFile: path.join(dataDir, 'darkknes.sqlite'),
  owners: (process.env.OWNER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
  devGuild: process.env.GUILD_ID?.trim() || null,
  defaultPrefix: 'd.',
  colors: { ok: 0x57f287, err: 0xed4245, warn: 0xfee75c, rgb: 0xa855f7 },
};

export const isOwner = (id) => config.owners.includes(id);