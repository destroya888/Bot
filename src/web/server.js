import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import session from 'express-session';

import { config } from '../config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, '../../public');

const cargarModulo = async (archivo, etiqueta) => {
  try {
    return await import(archivo);
  } catch (error) {
    console.warn(`[darkknes] ${etiqueta}: no se pudo cargar (${error.message})`);
    return null;
  }
};

const cargarRouter = async (archivo, etiqueta, client) => {
  const mod = await cargarModulo(archivo, etiqueta);
  if (!mod) return null;

  const fabrica =
    Object.entries(mod).find(([k]) => /route$/i.test(k))?.[1] ??
    mod.auth ??
    mod.default ??
    mod.router;

  if (typeof fabrica !== 'function') {
    console.warn(
      `[darkknes] ${etiqueta}: no exporta router. Exporta: ${Object.keys(mod).join(', ')}`
    );
    return null;
  }

  if (typeof fabrica.use === 'function' && Array.isArray(fabrica.stack)) {
    return fabrica;
  }

  try {
    const router = fabrica.length > 0 ? await fabrica(client) : await fabrica();
    if (router && typeof router.use === 'function') return router;
    console.warn(`[darkknes] ${etiqueta}: la fabrica no devolvio un router`);
  } catch (error) {
    console.warn(`[darkknes] ${etiqueta}: fallo al construir (${error.message})`);
  }
  return null;
};

const cargarGuard = async () => {
  const mod = await cargarModulo('./middleware.js', 'middleware');
  const sinGuard = (req, res, next) => next();

  if (!mod) return { auth: sinGuard, limitar: sinGuard };

  const auth =
    mod.requireAuth ??
    mod.requiereSesion ??
    mod.requerirSesion ??
    mod.requireSession ??
    mod.estaAutenticado ??
    mod.sesionRequerida ??
    mod.default;

  const limitar = typeof mod.rateLimit === 'function' ? mod.rateLimit() : sinGuard;

  if (typeof auth !== 'function') {
    console.warn(
      `[darkknes] middleware.js sin guard, /api queda abierto. Exporta: ${Object.keys(mod).join(', ')}`
    );
    return { auth: sinGuard, limitar };
  }

  return { auth, limitar };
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

  const { auth, limitar } = await cargarGuard();

  const routerOauth = await cargarRouter('./oauth.js', 'oauth', client);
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
    const router = await cargarRouter(archivo, etiqueta, client);
    if (router) app.use(base, limitar, auth, router);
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