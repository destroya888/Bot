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