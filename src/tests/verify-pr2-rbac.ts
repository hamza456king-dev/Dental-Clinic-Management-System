import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';

// Isolated temp DATA_DIR guard (must run before any DB module import)
const defaultDataDir = path.resolve(process.cwd(), 'data');
const tempBase = path.resolve(os.tmpdir());
const tempDir = path.resolve(fs.mkdtempSync(path.join(tempBase, 'dcos-pr2-rbac-')));
assert.notEqual(tempDir, defaultDataDir, 'Safety abort: temp DATA_DIR resolved to ./data');
assert.ok(tempDir.startsWith(`${tmpBaseSafe(tempBase)}${path.sep}`), 'Temp dir must live inside os.tmpdir()');

function tmpBaseSafe(p: string): string {
  return path.resolve(p);
}

process.env['DATA_DIR'] = tempDir;
process.env['DEPLOYMENT_MODE'] = 'local';

interface SearchPayload {
  patients: Array<{ id: string; full_name_ar?: string }>;
  invoices: Array<{ id: string; invoice_number?: string }>;
  appointments: Array<{ id: string; reason?: string }>;
  materials: Array<{ id: string; sku?: string }>;
}

interface SystemInfoPayload {
  patientCount?: number;
  tableCount?: number;
  mode?: string;
}

interface ApiResult<T> {
  status: number;
  data: T;
}

async function apiGet<T>(
  baseUrl: string,
  urlPath: string,
  token?: string,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DentalClinicOS',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${baseUrl}${urlPath}`, { method: 'GET', headers });
  const text = await res.text();
  const parsed = text ? (JSON.parse(text) as T) : ({} as T);
  return { status: res.status, data: parsed };
}

async function runTests(): Promise<void> {
  const { db } = await import('../db/index.ts');
  const { runMigrations } = await import('../db/migrate.ts');
  const {
    appointments,
    branches,
    chairs,
    clinics,
    fxRateSnapshots,
    localSessions,
    materials,
    patientInvoices,
    patients,
    users,
  } = await import('../db/schema.ts');
  const { sha256Hex, signJwt } = await import('../lib/local-auth.ts');
  const { getPermissionsForRole } = await import('../middleware/auth.ts');
  const { systemRouter } = await import('../routes/system.ts');

  runMigrations();

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 12 * 3600_000).toISOString();

  async function seedClinic(tag: string) {
    const clinicId = `clinic-${tag}`;
    const branchId = `branch-${tag}`;
    const chairId = `chair-${tag}`;
    const fxId = `fx-${tag}`;
    const patientId = `patient-${tag}`;
    const materialId = `mat-${tag}`;
    const invoiceId = `inv-${tag}`;
    const apptId = `appt-${tag}`;
    const dentistId = `dentist-${tag}`;
    const keyword = `SCOPEKEY${tag.toUpperCase()}`;

    await db.insert(clinics).values({
      id: clinicId,
      name: `Clinic ${tag}`,
      nameAr: `عيادة ${tag}`,
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      createdAt: now,
    });
    await db.insert(branches).values({
      id: branchId,
      clinicId,
      name: `Main ${tag}`,
      nameAr: `الفرع ${tag}`,
      createdAt: now,
    });
    await db.insert(chairs).values({
      id: chairId,
      clinicId,
      branchId,
      code: `C-${tag}`,
      name: `Chair ${tag}`,
      nameAr: `كرسي ${tag}`,
      createdAt: now,
    });
    await db.insert(fxRateSnapshots).values({
      id: fxId,
      clinicId,
      fromCurrency: 'USD',
      toCurrency: 'USD',
      rate: '1.000000',
      source: 'test',
      capturedAt: now,
    });

    await db.insert(users).values({
      id: dentistId,
      clinicId,
      branchId,
      username: `doc_${tag}`,
      email: `doc_${tag}@clinic.local`,
      fullName: `Dr ${tag}`,
      fullNameAr: `د. ${tag}`,
      role: 'dentist',
      isActive: true,
      createdAt: now,
    });

    await db.insert(patients).values({
      id: patientId,
      clinicId,
      branchId,
      fileNumber: `PT-${tag}`,
      fullName: `${keyword} Patient`,
      fullNameAr: `${keyword} مريض`,
      phone: `555-${tag}`,
      gender: 'male',
      createdAt: now,
    });
    await db.insert(materials).values({
      id: materialId,
      clinicId,
      sku: `SKU-${keyword}`,
      name: `${keyword} Composite`,
      nameAr: `${keyword} كومبوزيت`,
      category: 'consumable',
      baseUnitCode: 'pcs',
      createdAt: now,
    });
    await db.insert(patientInvoices).values({
      id: invoiceId,
      clinicId,
      branchId,
      patientId,
      invoiceNumber: `INV-${keyword}`,
      currencyCode: 'USD',
      subtotal: '100.0000',
      discountAmount: '0.0000',
      totalAmount: '100.0000',
      paidAmount: '0.0000',
      balanceDue: '100.0000',
      reportingTotal: '100.0000',
      fxSnapshotId: fxId,
      status: 'issued',
      issuedAt: now,
    });
    await db.insert(appointments).values({
      id: apptId,
      clinicId,
      branchId,
      patientId,
      dentistId,
      chairId,
      startTime: now,
      endTime: new Date(Date.now() + 30 * 60_000).toISOString(),
      reason: `${keyword} Checkup`,
      status: 'scheduled',
      createdAt: now,
    });

    return { clinicId, branchId, dentistId, patientId, materialId, invoiceId, apptId, keyword };
  }

  async function issueRoleToken(
    clinicId: string,
    branchId: string,
    role: string,
    jwtClinicOverride?: string,
  ): Promise<string> {
    const userId = `u-${clinicId}-${role}-${crypto.randomUUID().slice(0, 8)}`;
    const sessionId = `s-${crypto.randomUUID()}`;
    await db.insert(users).values({
      id: userId,
      clinicId,
      branchId,
      username: userId,
      email: `${userId}@clinic.local`,
      fullName: `User ${role}`,
      fullNameAr: `مستخدم ${role}`,
      role,
      isActive: true,
      createdAt: now,
    });
    const token = signJwt({
      sub: userId,
      sid: sessionId,
      cid: jwtClinicOverride ?? clinicId,
      role,
    });
    await db.insert(localSessions).values({
      id: sessionId,
      userId,
      clinicId,
      tokenHash: sha256Hex(token),
      expiresAt,
      lastActivityAt: now,
      createdAt: now,
    });
    return token;
  }

  const clinicA = await seedClinic('alpha');
  const clinicB = await seedClinic('beta');

  const tokens = {
    adminA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'clinic_admin'),
    dentistA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'dentist'),
    assistantA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'assistant'),
    receptionistA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'receptionist'),
    inventoryA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'inventory_manager'),
    accountantA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'accountant'),
    unknownA: await issueRoleToken(clinicA.clinicId, clinicA.branchId, 'guest_unknown'),
    adminB: await issueRoleToken(clinicB.clinicId, clinicB.branchId, 'clinic_admin'),
    mismatchedCid: await issueRoleToken(
      clinicA.clinicId,
      clinicA.branchId,
      'clinic_admin',
      clinicB.clinicId,
    ),
  };

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1', systemRouter);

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
    await check('R1 GET /system/info allows clinic_admin and rejects all non-admin roles (403)', async () => {
      const ok = await apiGet<SystemInfoPayload>(baseUrl, '/system/info', tokens.adminA);
      assert.equal(ok.status, 200);
      assert.equal(ok.data.patientCount, 1);

      for (const [label, tok] of Object.entries({
        inventory_manager: tokens.inventoryA,
        dentist: tokens.dentistA,
        assistant: tokens.assistantA,
        receptionist: tokens.receptionistA,
        accountant: tokens.accountantA,
        guest_unknown: tokens.unknownA,
      })) {
        const res = await apiGet(baseUrl, '/system/info', tok);
        assert.equal(res.status, 403, `Expected 403 for ${label} on /system/info, got ${res.status}`);
      }
    });

    await check('R2 GET /search unfiltered restricts inventory_manager to materials only', async () => {
      const res = await apiGet<SearchPayload>(
        baseUrl,
        `/search?q=${encodeURIComponent(clinicA.keyword)}`,
        tokens.inventoryA,
      );
      assert.equal(res.status, 200);
      assert.equal(res.data.patients.length, 0);
      assert.equal(res.data.invoices.length, 0);
      assert.equal(res.data.appointments.length, 0);
      assert.equal(res.data.materials.length, 1);
      assert.equal(res.data.materials[0].id, clinicA.materialId);
    });

    await check('R3 GET /search empty query does not leak recent patients to inventory_manager', async () => {
      const invRes = await apiGet<SearchPayload>(baseUrl, '/search', tokens.inventoryA);
      assert.equal(invRes.status, 200);
      assert.equal(invRes.data.patients.length, 0);

      const adminRes = await apiGet<SearchPayload>(baseUrl, '/search', tokens.adminA);
      assert.equal(adminRes.status, 200);
      assert.equal(adminRes.data.patients.length, 1);
      assert.equal(adminRes.data.patients[0].id, clinicA.patientId);
    });

    await check('R4 GET /search?types=... returns 403 when inventory_manager requests patients/invoices/appointments', async () => {
      for (const forbiddenType of ['patients', 'invoices', 'appointments', 'patients,materials']) {
        const res = await apiGet(
          baseUrl,
          `/search?q=${encodeURIComponent(clinicA.keyword)}&types=${forbiddenType}`,
          tokens.inventoryA,
        );
        assert.equal(res.status, 403, `Expected 403 for inventory_manager types=${forbiddenType}`);
      }
      const allowed = await apiGet<SearchPayload>(
        baseUrl,
        `/search?q=${encodeURIComponent(clinicA.keyword)}&types=materials`,
        tokens.inventoryA,
      );
      assert.equal(allowed.status, 200);
      assert.equal(allowed.data.materials.length, 1);
      assert.equal(allowed.data.materials[0].id, clinicA.materialId);
    });

    await check('R5 GET /search respects per-role category matrix for all staff roles', async () => {
      const q = encodeURIComponent(clinicA.keyword);

      const admin = await apiGet<SearchPayload>(baseUrl, `/search?q=${q}`, tokens.adminA);
      assert.equal(admin.status, 200);
      assert.equal(admin.data.patients.length, 1);
      assert.equal(admin.data.invoices.length, 1);
      assert.equal(admin.data.appointments.length, 1);
      assert.equal(admin.data.materials.length, 1);

      for (const clinicalTok of [tokens.dentistA, tokens.assistantA]) {
        const res = await apiGet<SearchPayload>(baseUrl, `/search?q=${q}`, clinicalTok);
        assert.equal(res.status, 200);
        assert.equal(res.data.patients.length, 1);
        assert.equal(res.data.invoices.length, 0);
        assert.equal(res.data.appointments.length, 1);
        assert.equal(res.data.materials.length, 1);
        assert.equal((await apiGet(baseUrl, `/search?q=${q}&types=invoices`, clinicalTok)).status, 403);
      }

      const recep = await apiGet<SearchPayload>(baseUrl, `/search?q=${q}`, tokens.receptionistA);
      assert.equal(recep.status, 200);
      assert.equal(recep.data.patients.length, 1);
      assert.equal(recep.data.invoices.length, 1);
      assert.equal(recep.data.appointments.length, 1);
      assert.equal(recep.data.materials.length, 0);
      assert.equal((await apiGet(baseUrl, `/search?q=${q}&types=materials`, tokens.receptionistA)).status, 403);

      const acct = await apiGet<SearchPayload>(baseUrl, `/search?q=${q}`, tokens.accountantA);
      assert.equal(acct.status, 200);
      assert.equal(acct.data.patients.length, 1);
      assert.equal(acct.data.invoices.length, 1);
      assert.equal(acct.data.appointments.length, 0);
      assert.equal(acct.data.materials.length, 1);
      assert.equal((await apiGet(baseUrl, `/search?q=${q}&types=appointments`, tokens.accountantA)).status, 403);
    });

    await check('R6 Unknown/empty/prototype roles fail closed with [] permissions and 403 on /search', async () => {
      assert.deepEqual(getPermissionsForRole(''), []);
      assert.deepEqual(getPermissionsForRole('guest_unknown'), []);
      assert.deepEqual(getPermissionsForRole('toString'), []);
      assert.deepEqual(getPermissionsForRole('constructor'), []);

      const res = await apiGet(baseUrl, `/search?q=${encodeURIComponent(clinicA.keyword)}`, tokens.unknownA);
      assert.equal(res.status, 403);
    });

    await check('R7 Invalid search category filter returns 400', async () => {
      const res = await apiGet(baseUrl, `/search?q=test&types=secrets`, tokens.adminA);
      assert.equal(res.status, 400);
    });

    await check('R8 Cross-clinic isolation holds for /search and /system/info', async () => {
      const aSearchesB = await apiGet<SearchPayload>(
        baseUrl,
        `/search?q=${encodeURIComponent(clinicB.keyword)}`,
        tokens.adminA,
      );
      assert.equal(aSearchesB.status, 200);
      assert.equal(aSearchesB.data.patients.length, 0);
      assert.equal(aSearchesB.data.invoices.length, 0);
      assert.equal(aSearchesB.data.appointments.length, 0);
      assert.equal(aSearchesB.data.materials.length, 0);

      const bSearchesB = await apiGet<SearchPayload>(
        baseUrl,
        `/search?q=${encodeURIComponent(clinicB.keyword)}`,
        tokens.adminB,
      );
      assert.equal(bSearchesB.status, 200);
      assert.equal(bSearchesB.data.patients.length, 1);
      assert.equal(bSearchesB.data.patients[0].id, clinicB.patientId);
      assert.equal(bSearchesB.data.invoices.length, 1);
      assert.equal(bSearchesB.data.appointments.length, 1);
      assert.equal(bSearchesB.data.materials.length, 1);
    });

    await check('R9 JWT clinic claim mismatch is rejected (401)', async () => {
      const res = await apiGet(baseUrl, '/system/info', tokens.mismatchedCid);
      assert.equal(res.status, 401);
    });

    await check('R10 Unauthenticated requests are rejected (401)', async () => {
      assert.equal((await apiGet(baseUrl, '/system/info')).status, 401);
      assert.equal((await apiGet(baseUrl, '/search?q=test')).status, 401);
    });

    console.log(`\nPR-2 RBAC & ISOLATION TESTS PASSED: ${passed}/10`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests()
  .catch((err) => {
    console.error('PR-2 RBAC verification failed:', err);
    process.exitCode = 1;
  })
  .finally(() => {
    try {
      const resolved = path.resolve(tempDir);
      if (resolved.startsWith(`${tempBase}${path.sep}`) && resolved !== defaultDataDir) {
        fs.rmSync(resolved, { recursive: true, force: true });
      }
    } catch {
      // ignore cleanup error
    }
  });
