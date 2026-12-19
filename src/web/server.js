import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import session from 'express-session';

import { config } from '../config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, '../../public');

const cargarRouter = async (archivo, etiqueta) => {
  try {
    const mod = await import(archivo);
    const router =
      mod.default ??
      mod.router ??
      Object.values(mod).find((v) => typeof v === 'function' && v.length >= 2);
    if (!router) {
      console.warn(`[darkknes] ${etiqueta}: no exporta router, se omite`);
      return null;
    }
    return router;
  } catch (error) {
    console.warn(`[darkknes] ${etiqueta}: no se pudo cargar (${error.message})`);
    return null;
  }
};

const cargarGuard = async () => {
  try {
    const mod = await import('./middleware.js');
    const guard =
      mod.requiereSesion ??
      mod.requerirSesion ??
      mod.requireSession ??
      mod.estaAutenticado ??
      mod.sesionRequerida ??
      mod.default;
    if (typeof guard === 'function') return guard;
    console.warn(
      `[darkknes] middleware.js sin guard, /api queda abierto. Exporta: ${Object.keys(mod).join(', ')}`
    );
  } catch (error) {
    console.warn(`[darkknes] middleware.js no se pudo cargar: ${error.message}`);
  }
  return (req, res, next) => next();
};

export async function startServer(client) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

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

  const guard = await cargarGuard();

  const routerOauth = await cargarRouter('./oauth.js', 'oauth');
  if (routerOauth) app.use('/auth', routerOauth);

  const rutas = [
    ['/api/guilds', './routes/guilds.js', 'guilds'],
    ['/api/cards', './routes/cards.js', 'cards'],
    ['/api/tickets', './routes/tickets.js', 'tickets'],
    ['/api/moderation', './routes/moderation.js', 'moderation'],
    ['/api/logs', './routes/logs.js', 'logs'],
    ['/api/backup', './routes/backup.js', 'backup'],
  ];

  for (const [base, archivo, etiqueta] of rutas) {
    const router = await cargarRouter(archivo, etiqueta);
    if (router) app.use(base, guard, router);
  }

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

    const mensaje = estado >= 500 ? 'Error interno' : err.message || 'Peticion invalida';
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