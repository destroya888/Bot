import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import session from 'express-session';

import { config } from '../config.js';

import routerOauth from './oauth.js';
import { requiereSesion } from './middleware.js';
import rutasGuilds from './routes/guilds.js';
import rutasCards from './routes/cards.js';
import rutasTickets from './routes/tickets.js';
import rutasModeracion from './routes/moderation.js';
import rutasLogs from './routes/logs.js';
import rutasBackup from './routes/backup.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, '../../public');

export async function startServer(client) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('view engine', 'html');

  app.use(helmet({ contentSecurityPolicy: false }));

  app.get('/health', (req, res) => {
    res.type('text/plain').send('ok');
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  fs.mkdirSync(config.uploadDir, { recursive: true });

  app.use(
    session({
      name: 'darkknes.sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      proxy: true,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.produccion,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    })
  );

  app.use((req, res, next) => {
    req.client = client;
    next();
  });

  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', immutable: true }));
  app.use(express.static(publicDir, { maxAge: '1h' }));

  app.use('/auth', routerOauth);

  app.use('/api', requiereSesion, (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.use('/api/guilds', requiereSesion, rutasGuilds);
  app.use('/api/cards', requiereSesion, rutasCards);
  app.use('/api/tickets', requiereSesion, rutasTickets);
  app.use('/api/moderation', requiereSesion, rutasModeracion);
  app.use('/api/logs', requiereSesion, rutasLogs);
  app.use('/api/backup', requiereSesion, rutasBackup);

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Ruta no encontrada' });
    }
    res.status(404).sendFile(path.join(publicDir, 'index.html'));
  });

  app.use((err, req, res, next) => {
    console.error('[darkknes] error web:', err);
    if (res.headersSent) return next(err);

    let estado = err.status || 500;
    if (err.name === 'MulterError') {
      estado = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    }

    const mensaje =
      estado >= 500 ? 'Error interno' : err.message || 'Peticion invalida';

    res.status(estado).json({ error: mensaje });
  });

  return new Promise((resolve, reject) => {
    const servidor = app.listen(config.port, '0.0.0.0', () => {
      console.log(`[darkknes] web escuchando en el puerto ${config.port}`);
      resolve(servidor);
    });

    servidor.on('error', (error) => {
      console.error('[darkknes] no se pudo abrir el puerto:', error);
      reject(error);
    });
  });
}

export default startServer;