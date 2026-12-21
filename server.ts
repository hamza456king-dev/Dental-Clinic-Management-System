import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import * as dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { runMigrations } from './src/db/migrate.ts';
import { startDailyBackupScheduler } from './src/db/backup.ts';
import { isSqliteIntegrityOk, DB_PATH } from './src/db/index.ts';
import { setupRouter } from './src/routes/setup.ts';
import { clinicalRouter } from './src/routes/clinical.ts';
import { financeInventoryRouter } from './src/routes/financeInventory.ts';
import { notificationsRouter } from './src/routes/notifications.ts';
import { archiveRouter } from './src/routes/archive.ts';
import { patientFileRouter } from './src/routes/patientFile.ts';
import { systemRouter } from './src/routes/system.ts';
import { demoRouter } from './src/routes/demo.ts';

dotenv.config();

async function startServer() {
  // Run idempotent offline SQLite schema migrations & FTS5 triggers before accepting requests
  runMigrations();
  startDailyBackupScheduler();

  const app = express();
  const PORT = Number(process.env['PORT'] || 3000);
  const HOST = process.env['BIND_HOST'] || '0.0.0.0';

  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(cookieParser());

  // Large JSON limit strictly scoped to file upload & CSV import routes
  const largeJsonParser = express.json({ limit: '16mb' });
  app.use('/api/v1/patients/:id/attachments', largeJsonParser);
  app.use('/api/v1/patients/import-csv', largeJsonParser);

  // Capture raw bytes for webhook HMAC verification; keep default API limit tight at 1mb
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if ((req as express.Request).originalUrl?.startsWith('/api/v1/webhooks/')) {
          (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
        }
      },
    }),
  );

  // Security headers compatible with local Electron desktop, Three.js WebGL, local fonts, and preview iframe
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'",
    );
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'dental-clinic-os',
      mode: 'offline-local-sqlite',
      dbPath: DB_PATH,
      integrityOk: isSqliteIntegrityOk(),
    });
  });

  app.use('/api/v1', demoRouter);
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', notificationsRouter);
  app.use('/api/v1', archiveRouter);
  app.use('/api/v1', patientFileRouter);
  app.use('/api/v1', systemRouter);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Dental Clinic OS offline server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
