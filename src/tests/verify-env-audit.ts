import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';

const SENTINELS = ['', '   ', 'disabled', 'DISABLED', ' disabled ', 'false', 'FALSE', 'off', 'OFF', 'none', 'NONE'];

async function reqJson(
  baseUrl: string,
  method: string,
  urlPath: string,
  opts: { token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; body: Record<string, unknown>; text: string }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.headers ?? {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed, text };
}

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dental-env-audit-'));
  process.env['DATA_DIR'] = tempDir;
  process.env['NODE_ENV'] = 'test';
  delete process.env['ALLOW_QA_TEST_CLINIC'];

  let server: Server | null = null;
  try {
    const { readOptionalEnvValue, isEnvConfigured } = await import('../lib/env.ts');
    const { assertDeploymentConfig, resolveDeploymentConfig } = await import('../db/deploymentConfig.ts');
    const { resolveJwtSecret } = await import('../lib/local-auth.ts');
    const { resolveServerClinicTimezone } = await import('../services/archiveAnalytics.ts');
    const { isQaTestClinicEnabled } = await import('../services/qaTestClinic.ts');
    const { runMigrations } = await import('../db/migrate.ts');
    const { initializeFirstClinic } = await import('../db/bootstrap.ts');
    const { db, sqlite, isSqliteIntegrityOk } = await import('../db/index.ts');
    const { appointments, notificationJobs, notificationTemplates, patients } = await import('../db/schema.ts');
    const { setupRouter } = await import('../routes/setup.ts');
    const { notificationsRouter } = await import('../routes/notifications.ts');

    // (a.1) Sentinel normalization helper
    for (const s of SENTINELS) {
      assert.equal(readOptionalEnvValue(s), null, `Expected sentinel "${s}" to normalize to null`);
      assert.equal(isEnvConfigured(s), false);
    }
    assert.equal(readOptionalEnvValue(undefined), null);
    assert.equal(readOptionalEnvValue('  https://example.invalid/hook  '), 'https://example.invalid/hook');

    // (a.2) JWT_SECRET sentinels are NEVER used as signing keys
    for (const s of SENTINELS) {
      const secret = resolveJwtSecret({ NODE_ENV: 'development', JWT_SECRET: s });
      assert.notEqual(secret, s.trim(), `Sentinel JWT_SECRET "${s}" must never be used as signing key`);
      assert.ok(secret.length >= 32, 'Fallback CSPRNG secret must be strong');
      assert.throws(
        () => resolveJwtSecret({ NODE_ENV: 'production', REQUIRE_ENV_JWT_SECRET: 'true', JWT_SECRET: s }),
        /MISSING_JWT_SECRET/,
      );
    }
    const persistedSecretDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dental-jwt-sentinel-'));
    try {
      const pSecret = resolveJwtSecret({
        NODE_ENV: 'production',
        DATA_DIR: persistedSecretDir,
        JWT_SECRET: 'disabled',
      });
      assert.ok(pSecret.length >= 64 && pSecret !== 'disabled');
      const pSecret2 = resolveJwtSecret({
        NODE_ENV: 'production',
        DATA_DIR: persistedSecretDir,
        JWT_SECRET: 'none',
      });
      assert.equal(pSecret, pSecret2, 'Sentinel JWT_SECRET must reuse persisted DATA_DIR CSPRNG secret');
    } finally {
      fs.rmSync(persistedSecretDir, { recursive: true, force: true });
    }

    // (a.3) DEFAULT_CLINIC_TIMEZONE sentinel falls back cleanly to Asia/Kuwait
    process.env['DEFAULT_CLINIC_TIMEZONE'] = 'disabled';
    assert.equal(resolveServerClinicTimezone(), 'Asia/Kuwait');
    delete process.env['DEFAULT_CLINIC_TIMEZONE'];
    assert.equal(resolveServerClinicTimezone(), 'Asia/Kuwait');

    // (b) DEPLOYMENT_MODE=cloud fails fast when DATABASE_URL / OBJECT_STORAGE_BUCKET are sentinels,
    // and LOCAL_PERSISTENT_VOLUME_CONFIRMED=false still blocks local-mode production on Cloud Run
    for (const s of ['disabled', 'false', 'off', 'none', '', '  DISABLED  ']) {
      const cfg = resolveDeploymentConfig({
        DEPLOYMENT_MODE: 'local',
        DATABASE_URL: s,
        OBJECT_STORAGE_BUCKET: s,
      });
      assert.equal(cfg.hasDatabaseUrl, false, `DATABASE_URL="${s}" must be treated as missing`);
      assert.equal(cfg.hasObjectStorageBucket, false, `OBJECT_STORAGE_BUCKET="${s}" must be treated as missing`);

      assert.throws(
        () =>
          assertDeploymentConfig({
            DEPLOYMENT_MODE: 'cloud',
            NODE_ENV: 'production',
            DATABASE_URL: s,
            OBJECT_STORAGE_BUCKET: s,
          }),
        /CLOUD_CONFIG_MISSING.*DATABASE_URL.*OBJECT_STORAGE_BUCKET/,
      );
      assert.throws(
        () =>
          assertDeploymentConfig({
            DEPLOYMENT_MODE: 'cloud',
            NODE_ENV: 'production',
            DATABASE_URL: 'postgres://placeholder.invalid/test',
            OBJECT_STORAGE_BUCKET: s,
          }),
        /CLOUD_CONFIG_MISSING.*OBJECT_STORAGE_BUCKET/,
      );
    }
    assert.throws(
      () =>
        assertDeploymentConfig({
          DEPLOYMENT_MODE: 'local',
          NODE_ENV: 'production',
          K_SERVICE: 'test-service',
          STRICT_PERSISTENCE_GUARD: 'true',
          LOCAL_PERSISTENT_VOLUME_CONFIRMED: 'false',
        }),
      /EPHEMERAL_STORAGE_RISK/,
    );
    console.log('PASS (b) Cloud mode fails fast on sentinel DATABASE_URL/bucket & local prod Cloud Run guard holds');

    // (c) QA production guard stays absolute even with ALLOW_QA_TEST_CLINIC=true
    const prevNodeEnv = process.env['NODE_ENV'];
    process.env['NODE_ENV'] = 'production';
    process.env['ALLOW_QA_TEST_CLINIC'] = 'true';
    assert.equal(isQaTestClinicEnabled(), false);
    delete process.env['ALLOW_QA_TEST_CLINIC'];
    process.env['NODE_ENV'] = prevNodeEnv;
    console.log('PASS (c) QA production guard stays absolute even with ALLOW_QA_TEST_CLINIC=true');

    // Set up isolated Express server with notifications, setup, and health routes (TEST data only)
    runMigrations();
    const init = await initializeFirstClinic({
      clinicName: 'Env Audit Test Clinic',
      clinicNameAr: 'عيادة فحص المتغيرات',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '15000',
      adminFullName: 'Audit Admin',
      adminFullNameAr: 'مدير الفحص',
      username: 'env_audit_admin',
      email: 'env-audit@example.local',
      password: 'EnvAuditPassword#2026',
    });

    const [testPatient] = await db
      .insert(patients)
      .values({
        clinicId: init.clinic.id,
        branchId: init.branch.id,
        fileNumber: 'TEST-ENV-1',
        fullName: 'TEST Env Patient',
        fullNameAr: 'مريض اختبار المتغيرات',
        phone: '+965 5000 9999',
        gender: 'male',
      })
      .returning();

    const [testAppt] = await db
      .insert(appointments)
      .values({
        clinicId: init.clinic.id,
        branchId: init.branch.id,
        patientId: testPatient.id,
        dentistId: init.user.id,
        chairId: init.chair.id,
        startTime: new Date(Date.now() + 24 * 3600_000).toISOString(),
        endTime: new Date(Date.now() + 24.5 * 3600_000).toISOString(),
        status: 'scheduled',
        reason: 'TEST Env Audit Check',
      })
      .returning();

    const [testTpl] = await db
      .insert(notificationTemplates)
      .values({
        clinicId: init.clinic.id,
        channel: 'whatsapp',
        code: 'TEST_REMINDER_24H',
        bodyAr: 'تذكير اختبار',
        bodyEn: 'TEST reminder',
      })
      .returning();

    const [testJob] = await db
      .insert(notificationJobs)
      .values({
        clinicId: init.clinic.id,
        appointmentId: testAppt.id,
        patientId: testPatient.id,
        channel: 'whatsapp',
        templateId: testTpl.id,
        windowLabel: '24h',
        scheduledFor: new Date().toISOString(),
        idempotencyKey: 'test-env-audit-job-1',
        status: 'FAILED',
        attemptCount: 0,
        maxAttempts: 3,
      })
      .returning();

    const sentinelJwtCanary = 'FAKE_SECRET_CANARY_DO_NOT_LEAK_98765';
    const sentinelWebhookCanary = 'FAKE_WEBHOOK_CANARY_DO_NOT_LEAK_54321';

    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.get('/api/health', (_req, res) => {
      const cfg = resolveDeploymentConfig();
      res.json({
        status: 'ok',
        service: 'dental-clinic-os',
        mode: 'offline-local-sqlite',
        deploymentMode: cfg.mode,
        persistenceBackend: cfg.persistenceBackend,
        horizontalScalingSupported: cfg.horizontalScalingSupported,
        integrityOk: isSqliteIntegrityOk(),
      });
    });
    app.use('/api/v1', setupRouter);
    app.use('/api/v1', notificationsRouter);

    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // (a.4) Sentinel-disabled WhatsApp & webhook secret do not send or authenticate
    const loginRes = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
      body: { identifier: 'env_audit_admin', password: 'EnvAuditPassword#2026' },
    });
    assert.equal(loginRes.status, 200);
    const token = String(loginRes.body['token']);

    for (const s of ['disabled', 'false', 'off', 'none', '']) {
      process.env['WHATSAPP_PROVIDER_URL'] = s;
      process.env['NOTIFICATION_WEBHOOK_SECRET'] = s;

      const whRes = await reqJson(baseUrl, 'POST', '/api/v1/webhooks/notifications/whatsapp', {
        body: { jobId: testJob.id, status: 'SENT' },
        headers: { 'x-webhook-signature': 'anything' },
      });
      assert.equal(whRes.status, 503, `Webhook must return 503 for sentinel "${s}"`);

      const retryRes = await reqJson(baseUrl, 'POST', `/api/v1/notifications/jobs/${testJob.id}/retry`, {
        token,
        body: {},
      });
      assert.equal(retryRes.status, 200);
      const updatedJob = retryRes.body['job'] as { status: string };
      assert.equal(updatedJob.status, 'QUEUED', `WhatsApp retry must stay QUEUED for sentinel "${s}"`);

      // Reset attemptCount in temp DB for next sentinel iteration
      sqlite.prepare('UPDATE notification_jobs SET attempt_count = 0, status = ? WHERE id = ?').run('FAILED', testJob.id);
    }
    console.log('PASS (a) Sentinel-disabled WhatsApp, webhook, JWT_SECRET, timezone, DATABASE_URL & bucket behave as unconfigured');

    // (d) No secret values appear in /api/health or error responses
    process.env['JWT_SECRET'] = sentinelJwtCanary;
    process.env['NOTIFICATION_WEBHOOK_SECRET'] = sentinelWebhookCanary;

    const healthRes = await reqJson(baseUrl, 'GET', '/api/health');
    assert.equal(healthRes.status, 200);
    assert.ok(!healthRes.text.includes(sentinelJwtCanary));
    assert.ok(!healthRes.text.includes(sentinelWebhookCanary));

    const badWhRes = await reqJson(baseUrl, 'POST', '/api/v1/webhooks/notifications/whatsapp', {
      body: { jobId: testJob.id, status: 'SENT' },
      headers: { 'x-webhook-signature': 'wrong' },
    });
    assert.equal(badWhRes.status, 401);
    assert.ok(!badWhRes.text.includes(sentinelJwtCanary));
    assert.ok(!badWhRes.text.includes(sentinelWebhookCanary));

    const badLoginRes = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
      body: { identifier: 'env_audit_admin', password: 'wrong' },
    });
    assert.equal(badLoginRes.status, 401);
    assert.ok(!badLoginRes.text.includes(sentinelJwtCanary));
    assert.ok(!badLoginRes.text.includes(sentinelWebhookCanary));
    console.log('PASS (d) No secret values appear in /api/health or error responses');

    sqlite.close();
    console.log('ALL ENV AUDIT & SAFE NORMALIZATION CHECKS PASSED (4/4).');
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    delete process.env['WHATSAPP_PROVIDER_URL'];
    delete process.env['NOTIFICATION_WEBHOOK_SECRET'];
    delete process.env['JWT_SECRET'];
    delete process.env['ALLOW_QA_TEST_CLINIC'];
    delete process.env['DEFAULT_CLINIC_TIMEZONE'];
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('ENV AUDIT TEST FAILED:', err);
  process.exit(1);
});
