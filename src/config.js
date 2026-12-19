import 'dotenv/config';
import path from 'node:path';

const dataDir = process.env.DATA_DIR || './data';

export const config = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  clientSecret: process.env.CLIENT_SECRET,
  publicUrl: (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, ''),
  sessionSecret: process.env.SESSION_SECRET || 'darkknes-dev-secret',
  port: Number(process.env.PORT || 3000),
  dataDir,
  uploadDir: path.join(dataDir, 'uploads'),
  dbFile: path.join(dataDir, 'darkknes.sqlite'),
  owners: (process.env.OWNER_IDS || '').split(',').map(s => s.trim()).filter(Boolean),
  devGuild: process.env.GUILD_ID || null,
  defaultPrefix: 'd.',
  colors: { ok: 0x57f287, err: 0xed4245, warn: 0xfee75c, rgb: 0xa855f7 },
};

export const isOwner = id => config.owners.includes(id);