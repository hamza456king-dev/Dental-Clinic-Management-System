import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import * as dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { runMigrations } from './src/db/migrate.ts';
import { startDailyBackupScheduler } from './src/db/backup.ts';
import { isSqliteIntegrityOk, DATA_DIR } from './src/db/index.ts';
import { assertDeploymentConfig, acquireInstanceLock } from './src/db/deploymentConfig.ts';
import { resolveJwtSecret } from './src/lib/local-auth.ts';
import { logger } from './src/lib/logger.ts';
import { setupRouter } from './src/routes/setup.ts';
import { clinicalRouter } from './src/routes/clinical.ts';
import { financeInventoryRouter } from './src/routes/financeInventory.ts';
import { notificationsRouter } from './src/routes/notifications.ts';
import { archiveRouter } from './src/routes/archive.ts';
import { patientFileRouter } from './src/routes/patientFile.ts';
import { systemRouter } from './src/routes/system.ts';
import { costEstimatorRouter } from './src/routes/costEstimator.ts';

dotenv.config();

let releaseInstanceLock: (() => void) | null = null;

async function startServer() {
  const deploymentConfig = assertDeploymentConfig();
  resolveJwtSecret();
  for (const warning of deploymentConfig.warnings) {
    logger.warn('deployment_warning', { message: warning });
  }

  if (process.env['DISABLE_INSTANCE_LOCK'] !== 'true') {
    releaseInstanceLock = acquireInstanceLock(DATA_DIR, { mode: deploymentConfig.mode });
    const cleanupLock = () => {
      if (releaseInstanceLock) {
        releaseInstanceLock();
        releaseInstanceLock = null;
      }
    };
    process.once('exit', cleanupLock);
    process.once('SIGINT', () => {
      cleanupLock();
      process.exit(0);
    });
    process.once('SIGTERM', () => {
      cleanupLock();
      process.exit(0);
    });
  }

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

  const isProd = process.env['NODE_ENV'] === 'production';
  const scriptSrc = isProd ? "script-src 'self'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  const styleSrc = isProd ? "style-src 'self' 'unsafe-inline'" : "style-src 'self' 'unsafe-inline'";
  const connectSrc = isProd ? "connect-src 'self'" : "connect-src 'self' ws: wss:";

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
      `default-src 'self'; ${scriptSrc}; ${styleSrc}; img-src 'self' data: blob:; font-src 'self' data:; ${connectSrc}; object-src 'none'; base-uri 'self'`,
    );
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'dental-clinic-os',
      mode: 'offline-local-sqlite',
      deploymentMode: deploymentConfig.mode,
      persistenceBackend: deploymentConfig.persistenceBackend,
      horizontalScalingSupported: deploymentConfig.horizontalScalingSupported,
      integrityOk: isSqliteIntegrityOk(),
    });
  });

  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', notificationsRouter);
  app.use('/api/v1', archiveRouter);
  app.use('/api/v1', patientFileRouter);
  app.use('/api/v1', systemRouter);
  app.use('/api/v1', costEstimatorRouter);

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
    logger.info('server_started', {
      host: HOST,
      port: PORT,
      deploymentMode: deploymentConfig.mode,
      persistenceBackend: deploymentConfig.persistenceBackend,
    });
  });
}

startServer().catch((err) => {
  if (releaseInstanceLock) {
    releaseInstanceLock();
    releaseInstanceLock = null;
  }
  logger.error('server_startup_error', err);
  process.exit(1);
});
