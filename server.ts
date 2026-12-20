import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { initializeDatabase, getStorageEngine } from './server/store/repository.ts';
import { resolveSafeUploadPath } from './server/middleware/upload.ts';
import authRoutes from './server/routes/auth.ts';
import complaintRoutes from './server/routes/complaints.ts';
import departmentRoutes from './server/routes/departments.ts';
import analyticsRoutes from './server/routes/analytics.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  await initializeDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers & restricted CORS (same-origin by default)
  const allowedOrigins = new Set(
    [process.env.APP_URL, 'http://localhost:3000', 'http://127.0.0.1:3000']
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.replace(/\/$/, ''))
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin.replace(/\/$/, ''))) return callback(null, true);
        return callback(null, false);
      },
      credentials: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Safe uploaded image serving with strict path traversal protection
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const requested = String(req.params.filename || '');
    const safePath = resolveSafeUploadPath(requested);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(safePath);
  });

  // Health & engine endpoint (internal verification only)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', storage: getStorageEngine() });
  });

  // Explicit download route for packaged source archive
  app.get('/fixmycity-source.zip', (_req: Request, res: Response) => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const zipPath = path.resolve(publicDir, 'fixmycity-source.zip');
    if (!zipPath.startsWith(publicDir + path.sep) || !fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Source archive not found.' });
      return;
    }
    res.download(zipPath, 'fixmycity-source.zip');
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/analytics', analyticsRoutes);

  // Explicit 404 handler for unknown API routes
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[FixMyCity API Error]', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[FixMyCity] Server running on http://0.0.0.0:${PORT} (storage: ${getStorageEngine()})`);
  });
}

startServer().catch((err) => {
  console.error('[FixMyCity] Fatal startup error:', err);
  process.exit(1);
});
