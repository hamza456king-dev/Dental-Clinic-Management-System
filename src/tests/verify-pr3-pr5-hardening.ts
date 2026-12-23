import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';

// Strict isolated temporary DATA_DIR BEFORE importing any DB module
const defaultDataDir = path.resolve(process.cwd(), 'data');
const tempBase = path.resolve(os.tmpdir());
const tempDir = path.resolve(fs.mkdtempSync(path.join(tempBase, 'dcos-hardening-test-')));
assert.notEqual(tempDir, defaultDataDir, 'Safety abort: temp DATA_DIR resolved to ./data');
assert.ok(tempDir.startsWith(`${tempBase}${path.sep}`));
process.env['DATA_DIR'] = tempDir;
process.env['DEPLOYMENT_MODE'] = 'local';

async function apiReq(
  baseUrl: string,
  method: string,
  urlPath: string,
  token: string,
  body?: unknown,
): Promise<{ status: number; rawText: string }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'X-Requested-With': 'DentalClinicOS',
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, rawText: await res.text() };
}

async function runTests(): Promise<void> {
  const { db, FILES_DIR } = await import('../db/index.ts');
  const { runMigrations } = await import('../db/migrate.ts');
  const {
    appointments,
    attachments,
    auditLogs,
    branches,
    chairs,
    clinics,
    encounters,
    localSessions,
    patients,
    users,
  } = await import('../db/schema.ts');
  const { resolveJwtSecret, sha256Hex, signJwt } = await import('../lib/local-auth.ts');
  const { verifyAuditChain } = await import('../lib/audit.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { patientFileRouter, resolveSafeFilePath } = await import('../routes/patientFile.ts');
  const { logger } = await import('../lib/logger.ts');
  const { eq } = await import('drizzle-orm');

  runMigrations();

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 12 * 3600_000).toISOString();
  const clinicId = 'clinic-audit-test';
  const branchId = 'branch-audit-test';
  const chairId = 'chair-audit-test';
  const adminId = 'admin-audit-test';
  const patientId = 'patient-audit-test';
  const apptId = 'appt-audit-test';
  const encId = 'enc-audit-test';
  const attId = 'att-audit-test';
  const sessionId = 'sess-audit-test';

  await db.insert(clinics).values({
    id: clinicId,
    name: 'Audit Test Clinic',
    nameAr: 'عيادة اختبار التدقيق',
    baseCurrency: 'USD',
    reportingCurrency: 'USD',
    createdAt: now,
  });
  await db.insert(branches).values({
    id: branchId,
    clinicId,
    name: 'Main',
    nameAr: 'الرئيسي',
    createdAt: now,
  });
  await db.insert(chairs).values({
    id: chairId,
    clinicId,
    branchId,
    code: 'C1',
    name: 'Chair 1',
    nameAr: 'كرسي 1',
    createdAt: now,
  });
  await db.insert(users).values({
    id: adminId,
    clinicId,
    branchId,
    username: 'audit_admin',
    email: 'audit_admin@clinic.local',
    fullName: 'Dr Audit',
    fullNameAr: 'د. تدقيق',
    role: 'clinic_admin',
    isActive: true,
    createdAt: now,
  });
  const token = signJwt({ sub: adminId, sid: sessionId, cid: clinicId, role: 'clinic_admin' });
  await db.insert(localSessions).values({
    id: sessionId,
    userId: adminId,
    clinicId,
    tokenHash: sha256Hex(token),
    expiresAt,
    lastActivityAt: now,
    createdAt: now,
  });
  await db.insert(patients).values({
    id: patientId,
    clinicId,
    branchId,
    fileNumber: 'PT-AUD-1',
    fullName: 'Sara Patient',
    fullNameAr: 'سارة المريضة',
    phone: '555-9999',
    gender: 'female',
    createdAt: now,
  });
  await db.insert(appointments).values({
    id: apptId,
    clinicId,
    branchId,
    patientId,
    dentistId: adminId,
    chairId,
    startTime: now,
    endTime: new Date(Date.now() + 30 * 60_000).toISOString(),
    reason: 'Checkup',
    status: 'scheduled',
    createdAt: now,
  });
  await db.insert(encounters).values({
    id: encId,
    clinicId,
    branchId,
    patientId,
    dentistId: adminId,
    chairId,
    startedAt: now,
    status: 'open',
  });

  // Write a real local attachment file inside FILES_DIR
  const safeKey = path.join(clinicId, 'xray-sample.txt');
  const validAttPath = path.join(FILES_DIR, safeKey);
  fs.mkdirSync(path.dirname(validAttPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(validAttPath, 'synthetic-radiograph-payload', 'utf8');
  await db.insert(attachments).values({
    id: attId,
    clinicId,
    patientId,
    category: 'xray',
    fileName: 'xray-sample.txt',
    mimeType: 'text/plain',
    sizeBytes: 28,
    storageKey: safeKey,
    sha256: crypto.createHash('sha256').update('synthetic-radiograph-payload').digest('hex'),
    uploadedBy: adminId,
    createdAt: now,
  });

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', patientFileRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  };

  try {
    await check('H1 Clinical reads & writes record audit entries and preserve SHA-256 chain', async () => {
      // Trigger all 6 audited routes (including concurrent reads)
      const [p1, p2] = await Promise.all([
        apiReq(baseUrl, 'GET', `/patients/${patientId}`, token),
        apiReq(baseUrl, 'GET', `/patients/${patientId}/file`, token),
      ]);
      assert.equal(p1.status, 200);
      assert.equal(p2.status, 200);

      const medRes = await apiReq(baseUrl, 'PATCH', `/patients/${patientId}/medical`, token, {
        bloodType: 'O+',
        diabetes: true,
        chronicDiseases: 'SENSITIVE_PLAINTEXT_MUST_NOT_APPEAR_IN_AUDIT',
      });
      assert.equal(medRes.status, 200);

      const apptRes = await apiReq(baseUrl, 'PATCH', `/appointments/${apptId}/status`, token, {
        status: 'confirmed',
        reason: 'Patient confirmed by phone',
      });
      assert.equal(apptRes.status, 200);

      const noteRes = await apiReq(baseUrl, 'POST', `/encounters/${encId}/notes`, token, {
        content: 'PRIVATE_CLINICAL_NOTE_BODY_SHOULD_NOT_LEAK',
        approveNow: true,
      });
      assert.equal(noteRes.status, 201);

      const attRes = await apiReq(baseUrl, 'GET', `/attachments/${attId}/file`, token);
      assert.equal(attRes.status, 200);

      const rows = await db.select().from(auditLogs).where(eq(auditLogs.clinicId, clinicId));
      const actions = new Set(rows.map((r) => r.action));
      for (const expectedAction of [
        'PATIENT_VIEWED',
        'PATIENT_FILE_VIEWED',
        'MEDICAL_HISTORY_CREATED',
        'APPOINTMENT_STATUS_UPDATED',
        'CLINICAL_NOTE_CREATED',
        'ATTACHMENT_DOWNLOADED',
      ]) {
        assert.ok(actions.has(expectedAction), `Missing audit action: ${expectedAction}`);
      }

      // Ensure raw clinical note body and chronicDiseases text are NOT stored inside audit JSON
      const serialized = JSON.stringify(rows);
      assert.equal(serialized.includes('PRIVATE_CLINICAL_NOTE_BODY_SHOULD_NOT_LEAK'), false);
      assert.equal(serialized.includes('SENSITIVE_PLAINTEXT_MUST_NOT_APPEAR_IN_AUDIT'), false);

      // Verify SHA-256 hash chain remained strictly intact under concurrent reads + writes
      const chainResult = await verifyAuditChain(clinicId);
      assert.equal(chainResult.valid, true, `Audit chain broken: ${chainResult.reason}`);
      assert.ok(chainResult.totalChecked >= 6);
    });

    await check('H2 resolveSafeFilePath blocks traversal, prefix collision, and symlink escapes', () => {
      const storageRoot = path.join(tempDir, 'sec-files');
      const siblingRoot = path.join(tempDir, 'sec-files-evil');
      fs.mkdirSync(storageRoot, { recursive: true });
      fs.mkdirSync(siblingRoot, { recursive: true });
      const secretFile = path.join(siblingRoot, 'secret.txt');
      fs.writeFileSync(secretFile, 'top-secret', 'utf8');

      // Direct traversal
      assert.throws(() => resolveSafeFilePath('../sec-files-evil/secret.txt', storageRoot), /PATH_TRAVERSAL/);
      // Prefix collision
      assert.throws(
        () => resolveSafeFilePath(path.join('..', 'sec-files-evil', 'secret.txt'), storageRoot),
        /PATH_TRAVERSAL/,
      );

      // Symlink escape pointing outside root
      const linkPath = path.join(storageRoot, 'escape-link.txt');
      fs.symlinkSync(secretFile, linkPath);
      assert.throws(() => resolveSafeFilePath('escape-link.txt', storageRoot), /SYMLINK_ESCAPE/);

      // Valid file inside root passes
      const safeInside = path.join(storageRoot, 'ok.txt');
      fs.writeFileSync(safeInside, 'ok', 'utf8');
      assert.equal(resolveSafeFilePath('ok.txt', storageRoot), fs.realpathSync(safeInside));
    });

    await check('H3 resolveJwtSecret persists strong secret, rejects weak secret, and enforces REQUIRE_ENV_JWT_SECRET', () => {
      assert.throws(
        () => resolveJwtSecret({ NODE_ENV: 'production', REQUIRE_ENV_JWT_SECRET: 'true' }),
        /MISSING_JWT_SECRET/,
      );
      assert.throws(
        () => resolveJwtSecret({ NODE_ENV: 'production', JWT_SECRET: 'too-short' }),
        /WEAK_JWT_SECRET/,
      );
      const persistedDir = path.join(tempDir, 'jwt-secret-test');
      const s1 = resolveJwtSecret({ NODE_ENV: 'production', DATA_DIR: persistedDir });
      const s2 = resolveJwtSecret({ NODE_ENV: 'production', DATA_DIR: persistedDir });
      assert.ok(s1.length >= 32, 'Persisted JWT secret must be at least 32 chars');
      assert.equal(s1, s2, 'Persisted JWT secret must remain stable across reads');
      assert.ok(fs.existsSync(path.join(persistedDir, '.jwt_secret')));

      const valid = resolveJwtSecret({
        NODE_ENV: 'production',
        JWT_SECRET: 'a-strong-production-secret-at-least-32-chars',
      });
      assert.equal(valid, 'a-strong-production-secret-at-least-32-chars');
    });

    await check('H4 Structured logger redacts PII, tokens, emails, and secrets', () => {
      const captured: string[] = [];
      const origError = console.error;
      console.error = (...args: unknown[]) => {
        captured.push(args.map((a) => String(a)).join(' '));
      };
      try {
        logger.error('test_event', new Error('Bearer eyJhbGciOiJIUzI1NiJ9.abc from dr@clinic.com'), {
          email: 'patient@clinic.com',
          phone: '0551234567',
          password: 'SuperSecretPassword!',
          token: 'secret-token-xyz',
          content: 'private medical note',
          clinicId: 'clinic-1',
        });
      } finally {
        console.error = origError;
      }
      assert.equal(captured.length, 1);
      const parsed = JSON.parse(captured[0]) as Record<string, unknown>;
      assert.equal(parsed['email'], '[REDACTED]');
      assert.equal(parsed['phone'], '[REDACTED]');
      assert.equal(parsed['password'], '[REDACTED]');
      assert.equal(parsed['token'], '[REDACTED]');
      assert.equal(parsed['content'], '[REDACTED]');
      assert.equal(parsed['clinicId'], 'clinic-1');
      assert.equal(captured[0].includes('SuperSecretPassword!'), false);
      assert.equal(captured[0].includes('dr@clinic.com'), false);
      assert.equal(captured[0].includes('eyJhbGciOiJIUzI1NiJ9.abc'), false);
    });

    console.log(`\nHARDENING TESTS (PR-3 / PR-5 / PR-7) PASSED: ${passed}/4`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests()
  .catch((err) => {
    console.error('Hardening verification failed:', err);
    process.exitCode = 1;
  })
  .finally(() => {
    try {
      const resolved = path.resolve(tempDir);
      if (resolved.startsWith(`${tempBase}${path.sep}`) && resolved !== defaultDataDir) {
        fs.rmSync(resolved, { recursive: true, force: true });
      }
    } catch {
      // ignore cleanup errors
    }
  });
