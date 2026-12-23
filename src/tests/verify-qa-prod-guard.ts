import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';

async function reqJson(
  baseUrl: string,
  method: string,
  urlPath: string,
  body?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed };
}

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dental-qa-prod-guard-'));
  process.env['DATA_DIR'] = tempDir;
  process.env['NODE_ENV'] = 'development';
  delete process.env['ALLOW_QA_TEST_CLINIC'];

  let server: Server | null = null;
  try {
    const { runMigrations } = await import('../db/migrate.ts');
    const { setupRouter } = await import('../routes/setup.ts');
    const { isQaTestClinicEnabled, isQaTestAccount, QA_TEST_CLINIC_ID, QA_MANAGER_USERNAME } =
      await import('../services/qaTestClinic.ts');
    const { initializeFirstClinic } = await import('../db/bootstrap.ts');
    const { db, sqlite } = await import('../db/index.ts');
    const { users } = await import('../db/schema.ts');
    const { hashPassword } = await import('../lib/local-auth.ts');

    runMigrations();

    // Seed an isolated real clinic in the temp DB (no real data used)
    await initializeFirstClinic({
      clinicName: 'Guard Test Real Clinic',
      clinicNameAr: 'عيادة فحص الحارس',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '15000',
      adminFullName: 'Guard Admin',
      adminFullNameAr: 'مدير الفحص',
      username: 'guard_admin',
      email: 'guard-admin@example.local',
      password: 'GuardPassword#2026',
    });

    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1', setupRouter);

    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

    // (d) Preview/development mode: QA status enabled:true and provisioning works
    process.env['NODE_ENV'] = 'development';
    assert.equal(isQaTestClinicEnabled(), true);
    const devStatus = await reqJson(baseUrl, 'GET', '/qa/status');
    assert.equal(devStatus.status, 200);
    assert.equal(devStatus.body['enabled'], true);

    const prov = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(prov.status, 201);
    const qaPass = String(prov.body['ephemeralPassword']);
    assert.ok(qaPass.length >= 10);

    // Seed an extra user belonging to qa-test-clinic-isolated with a non-qa username
    await db.insert(users).values({
      clinicId: QA_TEST_CLINIC_ID,
      username: 'custom_qa_user',
      email: 'custom-qa@test.local',
      passwordHash: hashPassword('CustomQaPass#2026'),
      fullName: 'Custom QA User',
      fullNameAr: 'مستخدم اختبار مخصص',
      role: 'dentist',
      isActive: true,
    });

    // Confirm qa_manager login works in preview/development
    const devLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      identifier: QA_MANAGER_USERNAME,
      password: qaPass,
    });
    assert.equal(devLogin.status, 200);
    assert.equal(devLogin.body['ok'], true);
    console.log('PASS (d) Preview/dev QA status enabled:true, provisioning 201, qa_manager login 200');

    // (a) Unit test: production returns disabled even with ALLOW_QA_TEST_CLINIC=true
    process.env['NODE_ENV'] = 'production';
    process.env['ALLOW_QA_TEST_CLINIC'] = 'true';
    assert.equal(isQaTestClinicEnabled(), false, 'Production must disable QA TEST even with ALLOW_QA_TEST_CLINIC=true');
    delete process.env['ALLOW_QA_TEST_CLINIC'];
    assert.equal(isQaTestClinicEnabled(), false, 'Production must disable QA TEST without override');
    process.env['ALLOW_QA_TEST_CLINIC'] = '1';
    assert.equal(isQaTestClinicEnabled(), false, 'Production must disable QA TEST with ALLOW_QA_TEST_CLINIC=1');
    assert.equal(isQaTestAccount({ username: QA_MANAGER_USERNAME, clinicId: 'other' }), true);
    assert.equal(isQaTestAccount({ username: 'custom_qa_user', clinicId: QA_TEST_CLINIC_ID }), true);
    assert.equal(isQaTestAccount({ username: 'guard_admin', clinicId: 'real-clinic' }), false);
    const prodStatus = await reqJson(baseUrl, 'GET', '/qa/status');
    assert.equal(prodStatus.status, 200);
    assert.equal(prodStatus.body['enabled'], false);
    assert.equal(prodStatus.body['exists'], false);
    console.log('PASS (a) Production returns disabled even with ALLOW_QA_TEST_CLINIC=true/1');

    // (b) Provisioning route returns 403 QA_TEST_CLINIC_DISABLED in production (even with ALLOW_QA_TEST_CLINIC=true)
    process.env['ALLOW_QA_TEST_CLINIC'] = 'true';
    const prodProv = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(prodProv.status, 403);
    assert.ok(String(prodProv.body['error']).startsWith('QA_TEST_CLINIC_DISABLED'));
    console.log('PASS (b) Provisioning route returns 403 QA_TEST_CLINIC_DISABLED in production (even with override env)');

    // (c) qa_manager, qa_manager email, and any qa-test-clinic-isolated user login rejected in production
    // with the exact same generic Arabic invalid-credentials message
    const nonexistentLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      identifier: 'does_not_exist_user',
      password: 'WrongPassword#2026',
    });
    assert.equal(nonexistentLogin.status, 401);
    const genericMsg = String(nonexistentLogin.body['error']);
    assert.equal(genericMsg, 'بيانات الدخول غير صحيحة.');

    const prodMgrLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      identifier: QA_MANAGER_USERNAME,
      password: qaPass,
    });
    assert.equal(prodMgrLogin.status, 401);
    assert.equal(prodMgrLogin.body['error'], genericMsg);

    const prodMgrEmailLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      identifier: 'qa-test-manager@test.local',
      password: qaPass,
    });
    assert.equal(prodMgrEmailLogin.status, 401);
    assert.equal(prodMgrEmailLogin.body['error'], genericMsg);

    const prodCustomQaLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      identifier: 'custom_qa_user',
      password: 'CustomQaPass#2026',
    });
    assert.equal(prodCustomQaLogin.status, 401);
    assert.equal(prodCustomQaLogin.body['error'], genericMsg);

    // Non-QA clinic admin login still works in production
    const prodRealLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      identifier: 'guard_admin',
      password: 'GuardPassword#2026',
    });
    assert.equal(prodRealLogin.status, 200);
    assert.equal(prodRealLogin.body['ok'], true);
    console.log('PASS (c) Production rejects qa_manager / email / qa-test-clinic-isolated logins with generic Arabic 401; real login 200');

    // Verify package.json start script sets NODE_ENV=production while dev script does not
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    assert.equal(pkg.scripts['start'], 'NODE_ENV=production tsx server.ts');
    assert.equal(pkg.scripts['dev'], 'tsx server.ts');
    console.log('PASS (pkg) package.json start script sets NODE_ENV=production; dev script unchanged');

    sqlite.close();
    console.log('ALL QA TEST PRODUCTION GUARD HARDENING CHECKS PASSED (5/5).');
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    delete process.env['ALLOW_QA_TEST_CLINIC'];
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('QA PROD GUARD TEST FAILED:', err);
  process.exit(1);
});
