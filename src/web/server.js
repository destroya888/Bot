import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { auth } from './oauth.js';
import { csrf, rateLimit } from './middleware.js';
import { cardsRoute } from './routes/cards.js';
import { moderationRoute } from './routes/moderation.js';
import { logsRoute } from './routes/logs.js';
import { ticketsRoute } from './routes/tickets.js';
import { backupRoute } from './routes/backup.js';
import { guildsRoute } from './routes/guilds.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export async function startServer(client) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(session({
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.publicUrl.startsWith('https'),
      maxAge: 7 * 24 * 3600 * 1000,
    },
  }));

  app.use((req, res, next) => {
    if (!req.session.csrf) req.session.csrf = Math.random().toString(36).slice(2) + Date.now();
    res.cookie('csrf', req.session.csrf, { sameSite: 'lax' });
    next();
  });

  app.use('/api', rateLimit());
  app.use('/auth', auth);
  app.use('/uploads', express.static(config.uploadDir, { maxAge: '30d' }));
  app.use(express.static(path.join(here, '..', '..', 'public')));

  const guard = [csrf];
  app.use('/api/cards', guard, cardsRoute(client));
  app.use('/api/mod', guard, moderationRoute(client));
  app.use('/api/logs', logsRoute());
  app.use('/api/tickets', guard, ticketsRoute(client));
  app.use('/api/backup', guard, backupRoute(client));
  app.use('/api/guilds', guard, guildsRoute(client));

  app.get('/api/me', (req, res) => res.json({ user: req.session.user ?? null, csrf: req.session.csrf }));

  app.use((err, _req, res, _next) => {
    console.error('[web]', err);
    res.status(500).json({ error: 'internal' });
  });

  app.listen(config.port, () => console.log(`[web] escuchando en ${config.port}`));
  return app;
}