import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });

export const db = new Database(config.dbFile);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, username TEXT, avatar TEXT,
  access_token TEXT, refresh_token TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS guild_settings (
  guild_id TEXT PRIMARY KEY, prefix TEXT DEFAULT 'd.',
  welcome_channel TEXT, leave_channel TEXT,
  welcome_text TEXT, leave_text TEXT,
  welcome_card INTEGER, leave_card INTEGER,
  log_channel TEXT, alert_channel TEXT,
  tickets_enabled INTEGER DEFAULT 1, antiraid_enabled INTEGER DEFAULT 1,
  backup_enabled INTEGER DEFAULT 1, updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, name TEXT,
  png_path TEXT, gif_path TEXT, config TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, type TEXT,
  actor_id TEXT, actor_tag TEXT, target_id TEXT, target_tag TEXT,
  detail TEXT, created_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_logs_guild ON logs(guild_id, created_at DESC);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT,
  number INTEGER, name TEXT, opener_id TEXT, button TEXT,
  status TEXT DEFAULT 'open', created_at INTEGER, closed_at INTEGER, closed_by TEXT
);
CREATE TABLE IF NOT EXISTS ticket_panels (
  guild_id TEXT PRIMARY KEY, channel_id TEXT, message_id TEXT,
  title TEXT, description TEXT, color TEXT DEFAULT '#a855f7', image TEXT,
  buttons TEXT, updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, data TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS global_bans (
  user_id TEXT PRIMARY KEY, reason TEXT, actor_id TEXT, created_at INTEGER
);
`);

export const settings = {
  get: id => {
    let row = db.prepare('SELECT * FROM guild_settings WHERE guild_id=?').get(id);
    if (!row) {
      db.prepare('INSERT INTO guild_settings (guild_id, updated_at) VALUES (?,?)').run(id, Date.now());
      row = db.prepare('SELECT * FROM guild_settings WHERE guild_id=?').get(id);
    }
    return row;
  },
  set: (id, patch) => {
    settings.get(id);
    const keys = Object.keys(patch);
    if (!keys.length) return;
    const sql = `UPDATE guild_settings SET ${keys.map(k => `${k}=?`).join(',')}, updated_at=? WHERE guild_id=?`;
    db.prepare(sql).run(...keys.map(k => patch[k]), Date.now(), id);
  },
};