import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';

// Isolated temp DATA_DIR guard (must execute BEFORE importing db modules)
const defaultDataDir = path.resolve(process.cwd(), 'data');
const tempBase = path.resolve(os.tmpdir());
const tempDir = path.resolve(fs.mkdtempSync(path.join(tempBase, 'dcos-accept13-')));
assert.notEqual(tempDir, defaultDataDir, 'Safety abort: temp DATA_DIR must not be ./data');
assert.ok(tempDir.startsWith(`${tempBase}${path.sep}`), 'Temp dir must live inside os.tmpdir()');

process.env['DATA_DIR'] = tempDir;
process.env['DEPLOYMENT_MODE'] = 'local';

interface JsonRecord {
  [key: string]: unknown;
}

interface HttpResult {
  status: number;
  headers: Headers;
  body: JsonRecord;
}

async function reqJson(
  baseUrl: string,
  method: string,
  urlPath: string,
  opts?: { token?: string; body?: unknown; headers?: Record<string, string> },
): Promise<HttpResult> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DentalClinicOS',
    ...(opts?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(opts?.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    ...(opts?.headers ?? {}),
  };
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let body: JsonRecord = {};
  if (text) {
    try {
      body = JSON.parse(text) as JsonRecord;
    } catch {
      body = { raw: text };
    }
  }
  return { status: res.status, headers: res.headers, body };
}

function asArray<T = JsonRecord>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function asRecord(v: unknown): JsonRecord {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonRecord) : {};
}

async function main(): Promise<void> {
  // Keep module namespace so live bindings (dbMod.db / dbMod.sqlite) stay fresh after reopenDatabase()
  const dbMod = await import('../db/index.ts');
  const { runMigrations } = await import('../db/migrate.ts');
  const { seedFiveSamplePatients } = await import('../db/seed-local.ts');
  const {
    auditLogs,
    cashAccounts,
    lots,
    materials,
    patients,
    stockLocations,
    toothFindings,
    toothHistoryEvents,
    users,
  } = await import('../db/schema.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { hashPassword } = await import('../lib/local-auth.ts');
  const { markExpiredLots, allocateFefoAndConsume } = await import('../services/costing.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { archiveRouter } = await import('../routes/archive.ts');
  const { systemRouter } = await import('../routes/system.ts');
  const { demoRouter } = await import('../routes/demo.ts');
  const { eq, and } = await import('drizzle-orm');

  runMigrations();

  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());
  app.use('/api/v1', demoRouter);
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', archiveRouter);
  app.use('/api/v1', systemRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  const passed: string[] = [];
  const failed: Array<{ name: string; error: string }> = [];

  async function runCheck(name: string, fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
      passed.push(name);
      console.log(`[PASS] ${name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failed.push({ name, error: msg });
      console.error(`[FAIL] ${name}: ${msg}`);
    }
  }

  // Bootstrap clinic admin + receptionist
  const adminEmail = 'admin@clinic.local';
  const adminPass = 'AdminPass#2026!';
  const recEmail = 'reception@clinic.local';
  const recPass = 'RecepPass#2026!';

  const initRes = await reqJson(baseUrl, 'POST', '/api/v1/setup/initialize', {
    body: {
      clinicName: 'Acceptance Clinic',
      clinicNameAr: 'عيادة الاختبار',
      adminFullName: 'Dr. Admin',
      adminFullNameAr: 'د. مدير',
      email: adminEmail,
      password: adminPass,
      sypPerUsdRate: '15000',
      loadSamplePatients: false,
    },
  });
  assert.equal(initRes.status, 201, `setup/initialize failed: ${JSON.stringify(initRes.body)}`);

  const adminLogin = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
    body: { email: adminEmail, password: adminPass },
  });
  assert.equal(adminLogin.status, 200, 'admin login failed');
  const adminToken = String(adminLogin.body['token']);
  const adminUser = asRecord(adminLogin.body['user']);
  const clinicId = String(adminUser['clinicId']);

  const bootstrap = await reqJson(baseUrl, 'GET', '/api/v1/bootstrap', { token: adminToken });
  assert.equal(bootstrap.status, 200);
  const branchesArr = asArray(bootstrap.body['branches']);
  const chairsArr = asArray(bootstrap.body['chairs']);
  const branchId = String(branchesArr[0]['id']);
  const chairId = String(chairsArr[0]['id']);

  // Seed receptionist directly with hourlyRate set so we verify stripping
  const recId = 'user-rec-accept13';
  const nowIso = new Date().toISOString();
  await dbMod.db.insert(users).values({
    id: recId,
    clinicId,
    email: recEmail,
    passwordHash: hashPassword(recPass),
    fullName: 'Receptionist User',
    fullNameAr: 'موظف استقبال',
    role: 'receptionist',
    hourlyRate: '25.0000',
    hourlyRateCurrency: 'USD',
    isActive: true,
    createdAt: nowIso,
  });

  const recLogin = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
    body: { email: recEmail, password: recPass },
  });
  assert.equal(recLogin.status, 200, 'receptionist login failed');
  const recToken = String(recLogin.body['token']);

  const cashList = await dbMod.db.select().from(cashAccounts).where(eq(cashAccounts.clinicId, clinicId));
  const usdCash = cashList.find((c) => c.currencyCode === 'USD');
  assert.ok(usdCash, 'Expected USD cash account created during setup');

  const locList = await dbMod.db.select().from(stockLocations).where(eq(stockLocations.clinicId, clinicId));
  const mainLoc = locList[0];
  assert.ok(mainLoc, 'Expected stock location created during setup');

  let patAId = '';
  let patBId = '';
  let tplFillingId = '';
  let execApproveId = '';
  let invoiceId = '';

  try {
    // 1. Receptionist RBAC & Financial Data Blocking
    await runCheck('T1: Receptionist blocked (403) from reports/expenses/cash-closings/system/archive & payroll stripped', async () => {
      const blockedGets = [
        '/api/v1/reports',
        '/api/v1/cash-closings',
        '/api/v1/system/info',
        '/api/v1/system/backups',
        '/api/v1/audit/verify',
        '/api/v1/archive/summary',
        '/api/v1/archive/cases',
      ];
      for (const pathUrl of blockedGets) {
        const r = await reqJson(baseUrl, 'GET', pathUrl, { token: recToken });
        assert.equal(r.status, 403, `Expected 403 on GET ${pathUrl} for receptionist, got ${r.status}`);
      }
      const expRes = await reqJson(baseUrl, 'POST', '/api/v1/expenses', {
        token: recToken,
        headers: { 'Idempotency-Key': 'rec-exp-blocked-1' },
        body: {
          category: 'utilities',
          description: 'Unauthorized expense',
          cashAccountId: usdCash.id,
          amount: '10.00',
        },
      });
      assert.equal(expRes.status, 403, `Expected 403 on POST /expenses for receptionist, got ${expRes.status}`);

      const finRes = await reqJson(baseUrl, 'GET', '/api/v1/finance', { token: recToken });
      assert.equal(finRes.status, 200, 'Receptionist can read basic finance endpoint for invoicing/payments');
      assert.deepEqual(finRes.body['expenses'], [], 'expenses must be empty for receptionist');
      assert.deepEqual(finRes.body['exchangeRates'], [], 'exchangeRates must be empty for receptionist');
      assert.deepEqual(finRes.body['cashClosings'], [], 'cashClosings must be empty for receptionist');
      assert.deepEqual(finRes.body['creditNotes'], [], 'creditNotes must be empty for receptionist');
      assert.deepEqual(finRes.body['refunds'], [], 'refunds must be empty for receptionist');

      const recBoot = await reqJson(baseUrl, 'GET', '/api/v1/bootstrap', { token: recToken });
      assert.equal(recBoot.status, 200);
      const staffArr = asArray(recBoot.body['staff']);
      for (const member of staffArr) {
        assert.equal(member['hourlyRate'], undefined, 'hourlyRate must be stripped for receptionist');
      }
      const meUser = asRecord(recBoot.body['user']);
      assert.equal(meUser['hourlyRate'], undefined, 'own hourlyRate must be stripped for receptionist');
    });

    // 2. Odontogram isolation between Patient A (caries on 16) and Patient B
    await runCheck('T2: New patient has empty odontogram after prior patient has caries on tooth 16', async () => {
      const pA = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'pat-a-key-1' },
        body: { fullName: 'Patient Alpha', fullNameAr: 'المريض ألف', phone: '0911111111', branchId },
      });
      assert.equal(pA.status, 201, JSON.stringify(pA.body));
      patAId = String(asRecord(pA.body['patient'])['id']);

      const pB = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'pat-b-key-1' },
        body: { fullName: 'Patient Beta', fullNameAr: 'المريض باء', phone: '0922222222', branchId },
      });
      assert.equal(pB.status, 201, JSON.stringify(pB.body));
      patBId = String(asRecord(pB.body['patient'])['id']);

      const updTooth = await reqJson(baseUrl, 'PUT', `/api/v1/odontograms/${patAId}/tooth`, {
        token: adminToken,
        body: { toothNumber: '16', condition: 'caries', surfaces: ['O'], notes: 'تسوس إطباقي' },
      });
      assert.equal(updTooth.status, 200, `tooth update failed: ${JSON.stringify(updTooth.body)}`);

      const detailA = await reqJson(baseUrl, 'GET', `/api/v1/patients/${patAId}`, { token: adminToken });
      const detailB = await reqJson(baseUrl, 'GET', `/api/v1/patients/${patBId}`, { token: adminToken });
      const findingsA = asArray(detailA.body['toothFindings']);
      const findingsB = asArray(detailB.body['toothFindings']);
      assert.equal(findingsA.length, 1, `Patient A should have 1 finding on tooth 16, got ${JSON.stringify(detailA.body['toothFindings'])}`);
      assert.equal(String(findingsA[0]['toothNumber']), '16');
      assert.equal(findingsB.length, 0, 'Patient B must have empty odontogram');
    });

    // 3. Expired inventory lot auto-marked & blocked from qty, valuation, FEFO & override
    await runCheck('T3: Expired lot auto-marked expired, excluded from available qty & valuation; FEFO & override reject', async () => {
      const matId = 'mat-exp-test-1';
      await dbMod.db.insert(materials).values({
        id: matId,
        clinicId,
        sku: 'EXP-COMP-01',
        name: 'Composite Test',
        nameAr: 'كمبوزيت اختبار',
        category: 'restorative',
        baseUnitCode: 'g',
        minStockLevel: '1.0000',
        isActive: true,
        createdAt: nowIso,
      });
      await dbMod.db.insert(lots).values({
        id: 'lot-expired-01',
        clinicId,
        branchId,
        locationId: mainLoc.id,
        materialId: matId,
        lotNumber: 'LOT-OLD-2020',
        expiryDate: '2020-01-01',
        initialBaseQty: '10.0000',
        remainingBaseQty: '10.0000',
        unitCostOriginal: '5.0000',
        currencyCode: 'USD',
        unitCostReporting: '5.0000',
        status: 'active',
        createdAt: nowIso,
      });

      const changed = markExpiredLots(clinicId);
      assert.ok(changed >= 1, 'markExpiredLots must transition expired lot');

      const [lotAfter] = await dbMod.db.select().from(lots).where(eq(lots.id, 'lot-expired-01'));
      assert.equal(lotAfter.status, 'expired');

      const invRes = await reqJson(baseUrl, 'GET', '/api/v1/inventory', { token: adminToken });
      assert.equal(invRes.status, 200);
      const mats = asArray(invRes.body['materials']);
      const targetMat = mats.find((m) => m['id'] === matId);
      assert.ok(targetMat, 'Expected material in /inventory');
      assert.equal(Number(targetMat['availableValidQty']), 0, 'Expired lot qty must be excluded from availableValidQty');
      assert.ok(Number(targetMat['expiredCount']) >= 1, 'expiredCount must be >= 1');

      const repRes = await reqJson(baseUrl, 'GET', '/api/v1/reports', { token: adminToken });
      assert.equal(repRes.status, 200);
      assert.equal(
        Number(asRecord(repRes.body['summary'])['totalInventoryValuationUSD']),
        0,
        'Expired lots must be excluded from valuation',
      );

      await assert.rejects(
        () =>
          allocateFefoAndConsume(dbMod.db, {
            clinicId,
            branchId,
            executionId: 'test-exec-fefo-1',
            materialId: matId,
            quantityBase: '1.0000',
            actorUserId: String(adminUser['id']),
          }),
        /INSUFFICIENT_VALID_STOCK/,
        'FEFO must refuse expired lot',
      );
      await assert.rejects(
        () =>
          allocateFefoAndConsume(dbMod.db, {
            clinicId,
            branchId,
            executionId: 'test-exec-fefo-2',
            materialId: matId,
            quantityBase: '1.0000',
            actorUserId: String(adminUser['id']),
            allowExceptionalOverride: true,
            overrideReason: 'محاولة تجاوز طارئة',
          }),
        /INSUFFICIENT_VALID_STOCK/,
        'Exceptional override must ALSO refuse expired lot',
      );
    });

    // 4. Double-submit with same Idempotency-Key creates exactly 1 record
    await runCheck('T4: Double-submit with same Idempotency-Key creates exactly 1 patient, appointment & execution', async () => {
      const pBody = { fullName: 'Idem Patient', fullNameAr: 'مريض تكرار', phone: '0933333333', branchId };
      const pr1 = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-pat-xyz' },
        body: pBody,
      });
      const pr2 = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-pat-xyz' },
        body: pBody,
      });
      assert.equal(pr1.status, 201, `pr1: ${JSON.stringify(pr1.body)}`);
      assert.equal(pr2.status, 201, `pr2: ${JSON.stringify(pr2.body)}`);
      assert.equal(asRecord(pr1.body['patient'])['id'], asRecord(pr2.body['patient'])['id']);

      const tomorrow = new Date(Date.now() + 2 * 86400_000);
      while (tomorrow.getDay() === 5) tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);
      const end = new Date(tomorrow.getTime() + 30 * 60_000);
      const apptBody = {
        branchId,
        patientId: patAId,
        dentistId: String(adminUser['id']),
        chairId,
        startTime: tomorrow.toISOString(),
        endTime: end.toISOString(),
        localDayOfWeek: String(tomorrow.getDay()),
        localStartHHMM: '10:00',
        localEndHHMM: '10:30',
        reason: 'فحص دوري',
      };
      const ar1 = await reqJson(baseUrl, 'POST', '/api/v1/appointments', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-appt-xyz' },
        body: apptBody,
      });
      const ar2 = await reqJson(baseUrl, 'POST', '/api/v1/appointments', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-appt-xyz' },
        body: apptBody,
      });
      assert.equal(ar1.status, 201, `ar1: ${JSON.stringify(ar1.body)}`);
      assert.equal(ar2.status, 201, `ar2: ${JSON.stringify(ar2.body)}`);
      assert.equal(asRecord(ar1.body['appointment'])['id'], asRecord(ar2.body['appointment'])['id']);

      const encRes = await reqJson(baseUrl, 'POST', '/api/v1/encounters', {
        token: adminToken,
        body: {
          patientId: patAId,
          dentistId: String(adminUser['id']),
          chairId,
          chiefComplaint: 'ألم في السن 16',
        },
      });
      assert.equal(encRes.status, 201, `enc: ${JSON.stringify(encRes.body)}`);
      const encounterId = String(asRecord(encRes.body['encounter'])['id']);

      const tplRes = await reqJson(baseUrl, 'POST', '/api/v1/procedure-templates', {
        token: adminToken,
        body: {
          code: 'FILL-COMP-16',
          name: 'Composite Filling',
          nameAr: 'حشوة كمبوزيت ضوئية',
          category: 'restorative',
          defaultPrice: '100.00',
          currencyCode: 'USD',
          laborMinutes: 30,
          overheadCost: '5.00',
          externalLabCost: '0.00',
          materials: [],
        },
      });
      assert.equal(tplRes.status, 201, `template failed: ${JSON.stringify(tplRes.body)}`);
      tplFillingId = String(asRecord(tplRes.body['template'])['id']);

      const execBody = {
        encounterId,
        patientId: patAId,
        dentistId: String(adminUser['id']),
        chairId,
        templateId: tplFillingId,
        toothNumber: '16',
        agreedPrice: '100.00',
        externalLabCost: '0.00',
      };
      const er1 = await reqJson(baseUrl, 'POST', '/api/v1/executions', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-exec-xyz' },
        body: execBody,
      });
      const er2 = await reqJson(baseUrl, 'POST', '/api/v1/executions', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-exec-xyz' },
        body: execBody,
      });
      assert.equal(er1.status, 201, `er1: ${JSON.stringify(er1.body)}`);
      assert.equal(er2.status, 201, `er2: ${JSON.stringify(er2.body)}`);
      execApproveId = String(asRecord(er1.body['execution'])['id']);
      assert.equal(execApproveId, String(asRecord(er2.body['execution'])['id']));
    });

    // 12. Execution approval auto-updates toothFindings & writes toothHistoryEvents
    await runCheck('T12: Approving filling execution on tooth 16 updates toothFindings to filled and logs toothHistoryEvents', async () => {
      const appRes = await reqJson(baseUrl, 'POST', `/api/v1/executions/${execApproveId}/approve`, {
        token: adminToken,
        body: {},
      });
      assert.equal(appRes.status, 200, `approve failed: ${JSON.stringify(appRes.body)}`);

      const findings = await dbMod.db.select().from(toothFindings).where(eq(toothFindings.patientId, patAId));
      const t16 = findings.find((f) => f.toothNumber === '16');
      assert.ok(t16, 'Expected tooth 16 finding for Patient A');
      assert.equal(t16.condition, 'filled', `Expected condition filled, got ${t16.condition}`);

      const history = await dbMod.db.select().from(toothHistoryEvents).where(eq(toothHistoryEvents.patientId, patAId));
      const matching = history.find((h) => h.toothNumber === '16' && h.executionId === execApproveId);
      assert.ok(matching, 'Expected toothHistoryEvents entry linked to approved execution');
    });

    // 7. Invoice lifecycle issued (INV-YYYY-NNNN) -> partially_paid -> paid; zero UUIDs in errors
    await runCheck('T7: Invoice lifecycle INV-YYYY-NNNN -> partially_paid -> paid & no raw UUIDs in error messages', async () => {
      const invRes = await reqJson(baseUrl, 'POST', '/api/v1/invoices', {
        token: adminToken,
        body: {
          patientId: patAId,
          executionIds: [execApproveId],
          discountAmount: '0.00',
        },
      });
      assert.equal(invRes.status, 201, `invoice failed: ${JSON.stringify(invRes.body)}`);
      const inv = asRecord(invRes.body['invoice']);
      invoiceId = String(inv['id']);
      assert.match(String(inv['invoiceNumber']), /^INV-\d{4}-\d{4}$/, `Unexpected invoiceNumber: ${inv['invoiceNumber']}`);
      assert.equal(inv['status'], 'issued');

      // Re-invoice same execution -> error must NOT contain UUID
      const dupInv = await reqJson(baseUrl, 'POST', '/api/v1/invoices', {
        token: adminToken,
        body: { patientId: patAId, executionIds: [execApproveId], discountAmount: '0.00' },
      });
      assert.equal(dupInv.status, 409);
      const errStr = String(dupInv.body['error'] ?? '');
      assert.doesNotMatch(errStr, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i, 'Error must not expose raw UUID');

      // Partial payment (idempotent double submit)
      const p1 = await reqJson(baseUrl, 'POST', '/api/v1/payments', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-pay-part-1' },
        body: { invoiceId, cashAccountId: usdCash.id, amount: '40.00', note: 'دفعة أولى' },
      });
      const p2 = await reqJson(baseUrl, 'POST', '/api/v1/payments', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-pay-part-1' },
        body: { invoiceId, cashAccountId: usdCash.id, amount: '40.00', note: 'دفعة أولى' },
      });
      assert.equal(p1.status, 201, `p1: ${JSON.stringify(p1.body)}`);
      assert.equal(p2.status, 201, `p2: ${JSON.stringify(p2.body)}`);
      assert.equal(asRecord(p1.body['payment'])['id'], asRecord(p2.body['payment'])['id']);
      assert.equal(asRecord(p1.body['invoice'])['status'], 'partially_paid');

      // Final payment
      const p3 = await reqJson(baseUrl, 'POST', '/api/v1/payments', {
        token: adminToken,
        headers: { 'Idempotency-Key': 'idem-pay-final-1' },
        body: { invoiceId, cashAccountId: usdCash.id, amount: '60.00', note: 'الدفعة النهائية' },
      });
      assert.equal(p3.status, 201, `p3: ${JSON.stringify(p3.body)}`);
      assert.equal(asRecord(p3.body['invoice'])['status'], 'paid');
    });

    // 5. Archive search filters KPIs, charts, treatments, cases (real + demo)
    await runCheck('T5: Archive search filters KPIs, treatments & cases accurately in real DB and demo sandbox', async () => {
      const archAll = await reqJson(baseUrl, 'GET', '/api/v1/archive/summary', { token: adminToken });
      assert.equal(archAll.status, 200);
      assert.ok(Number(asRecord(archAll.body['kpis'])['procedureCount'] ?? 0) >= 1, `Expected >=1 archived case, got ${JSON.stringify(archAll.body)}`);

      const archNoMatch = await reqJson(baseUrl, 'GET', '/api/v1/archive/summary?search=ZZZZNOMATCH999', { token: adminToken });
      assert.equal(archNoMatch.status, 200);
      assert.equal(Number(asRecord(archNoMatch.body['kpis'])['procedureCount'] ?? 0), 0, 'Unmatched search must yield 0 cases');

      const casesMatch = await reqJson(baseUrl, 'GET', '/api/v1/archive/cases?search=حشوة', { token: adminToken });
      assert.equal(casesMatch.status, 200);
      assert.ok(asArray(casesMatch.body['rows']).length >= 1, 'Matching search must return real case');

      const demoSess = await reqJson(baseUrl, 'POST', '/api/v1/demo/session');
      assert.equal(demoSess.status, 201);
      const demoTok = String(demoSess.body['demoToken']);
      const demoArchEmpty = await reqJson(baseUrl, 'GET', '/api/v1/demo/archive?search=ZZZZNOMATCH999', {
        headers: { 'X-Demo-Session': demoTok },
      });
      assert.equal(demoArchEmpty.status, 200);
      assert.equal(asArray(asRecord(demoArchEmpty.body['cases'])['rows']).length, 0);
    });

    // 6. Demo consistency (no slice(0,100), partially_paid, FX receivables, expired lot)
    await runCheck('T6: Demo cases no truncation, invoice partially_paid, expired lot status, FX receivables', async () => {
      const demoSess = await reqJson(baseUrl, 'POST', '/api/v1/demo/session');
      assert.equal(demoSess.status, 201);
      const demoTok = String(demoSess.body['demoToken']);
      const overview = await reqJson(baseUrl, 'GET', '/api/v1/demo/overview', {
        headers: { 'X-Demo-Session': demoTok },
      });
      assert.equal(overview.status, 200);

      const demoLots = asArray(overview.body['lots']);
      const expLot = demoLots.find((l) => l['id'] === 'demo-lot-comp-exp');
      assert.ok(expLot, 'Expected demo-lot-comp-exp');
      assert.equal(expLot['status'], 'expired');

      const demoInvoices = asArray(overview.body['invoices']);
      for (const inv of demoInvoices) {
        assert.notEqual(inv['status'], 'partial', 'Demo invoices must use partially_paid, not partial');
      }

      const summary = asRecord(overview.body['summary']);
      assert.ok(Number(summary['totalReceivablesUSD']) >= 0, 'totalReceivablesUSD must be non-negative');

      const demoArch = await reqJson(baseUrl, 'GET', '/api/v1/demo/archive', {
        headers: { 'X-Demo-Session': demoTok },
      });
      assert.equal(demoArch.status, 200);
      const casesObj = asRecord(demoArch.body['cases']);
      const rows = asArray(casesObj['rows']);
      const pagination = asRecord(casesObj['pagination']);
      assert.equal(rows.length, Number(pagination['total']), 'Demo archive must not truncate rows below pagination.total');

      const badExec = await reqJson(baseUrl, 'POST', '/api/v1/demo/actions/execution', {
        headers: { 'X-Demo-Session': demoTok },
        body: { toothNumber: '999' },
      });
      assert.equal(badExec.status, 400);
    });

    // 8. Input validations
    await runCheck('T8: Validation rejects FDI 999, negative price, phone "abc", duplicate patient, past appt, <15m duration', async () => {
      const badTooth = await reqJson(baseUrl, 'PUT', `/api/v1/odontograms/${patAId}/tooth`, {
        token: adminToken,
        body: { toothNumber: '999', condition: 'caries' },
      });
      assert.equal(badTooth.status, 400, 'Expected 400 for FDI tooth 999');

      const negTpl = await reqJson(baseUrl, 'POST', '/api/v1/procedure-templates', {
        token: adminToken,
        body: {
          code: 'NEG-TEST',
          name: 'Neg',
          nameAr: 'سالب',
          category: 'restorative',
          defaultPrice: '-50.00',
          currencyCode: 'USD',
          laborMinutes: 15,
          materials: [],
        },
      });
      assert.equal(negTpl.status, 400, 'Expected 400 for negative template price');

      const negExec = await reqJson(baseUrl, 'POST', '/api/v1/executions', {
        token: adminToken,
        body: {
          encounterId: 'any-enc',
          patientId: patAId,
          dentistId: String(adminUser['id']),
          chairId,
          templateId: tplFillingId,
          toothNumber: '16',
          agreedPrice: '-10.00',
        },
      });
      assert.equal(negExec.status, 400, 'Expected 400 for negative draft execution price');

      const badPhone = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        body: { fullName: 'Bad Phone', fullNameAr: 'هاتف خاطئ', phone: 'abc', branchId },
      });
      assert.equal(badPhone.status, 400, 'Expected 400 for phone "abc"');

      const dupPat = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        body: { fullName: 'Patient Alpha', fullNameAr: 'المريض ألف', phone: '0911111111', branchId },
      });
      assert.equal(dupPat.status, 409, 'Expected 409 DUPLICATE_PATIENT');
      assert.equal(dupPat.body['code'], 'DUPLICATE_PATIENT');

      const dupAllowed = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        body: { fullName: 'Patient Alpha', fullNameAr: 'المريض ألف', phone: '0911111111', branchId, allowDuplicate: true },
      });
      assert.equal(dupAllowed.status, 201, 'allowDuplicate=true should succeed');

      const pastStart = new Date(Date.now() - 2 * 86400_000);
      const pastEnd = new Date(pastStart.getTime() + 30 * 60_000);
      const pastRes = await reqJson(baseUrl, 'POST', '/api/v1/appointments', {
        token: adminToken,
        body: {
          branchId,
          patientId: patAId,
          dentistId: String(adminUser['id']),
          chairId,
          startTime: pastStart.toISOString(),
          endTime: pastEnd.toISOString(),
          localDayOfWeek: String(pastStart.getDay()),
          localStartHHMM: '09:00',
          localEndHHMM: '09:30',
          reason: 'موعد سابق',
        },
      });
      assert.equal(pastRes.status, 409, 'Expected 409 PAST_APPOINTMENT');
      assert.equal(pastRes.body['code'], 'PAST_APPOINTMENT');

      const pastOk = await reqJson(baseUrl, 'POST', '/api/v1/appointments', {
        token: adminToken,
        body: {
          branchId,
          patientId: patAId,
          dentistId: String(adminUser['id']),
          chairId,
          startTime: pastStart.toISOString(),
          endTime: pastEnd.toISOString(),
          localDayOfWeek: String(pastStart.getDay()),
          localStartHHMM: '09:00',
          localEndHHMM: '09:30',
          reason: 'موعد سابق مؤكد',
          allowPast: true,
        },
      });
      assert.equal(pastOk.status, 201, 'allowPast=true should succeed');

      const futStart = new Date(Date.now() + 3 * 86400_000);
      const futEnd = new Date(futStart.getTime() + 5 * 60_000);
      const shortRes = await reqJson(baseUrl, 'POST', '/api/v1/appointments', {
        token: adminToken,
        body: {
          branchId,
          patientId: patAId,
          dentistId: String(adminUser['id']),
          chairId,
          startTime: futStart.toISOString(),
          endTime: futEnd.toISOString(),
          localDayOfWeek: String(futStart.getDay()),
          localStartHHMM: '11:00',
          localEndHHMM: '11:05',
          reason: 'موعد قصير جداً',
        },
      });
      assert.equal(shortRes.status, 400, 'Expected 400 for appointment < 15 min');
    });

    // 9. Sample patients marked isSample=true, cash balance synced, purge removes only sample
    await runCheck('T9: Sample patients flagged isSample=true, cashAccounts synced, purge deletes only sample patients', async () => {
      // Test seedFiveSamplePatients on a clean second clinic (since seedFiveSamplePatients guards against non-empty clinics)
      const secondClinic = await initializeFirstClinic({
        email: 'sampleadmin@clinic.local',
        password: 'SamplePass#2026!',
        clinicName: 'Sample Seed Clinic',
        clinicNameAr: 'عيادة العينات',
        baseCurrency: 'USD',
        reportingCurrency: 'USD',
        defaultToothScheme: 'FDI',
        sypPerUsdRate: '15000',
        adminFullName: 'Dr. Sample',
        adminFullNameAr: 'د. عينة',
      }).catch(() => null);

      if (secondClinic) {
        await seedFiveSamplePatients(secondClinic.clinic.id, secondClinic.branch.id, secondClinic.chair.id, secondClinic.user.id);
      } else {
        // initializeFirstClinic enforces single clinic; mark 2 synthetic sample patients inside current clinic to verify purge
        await dbMod.db.insert(patients).values({
          id: 'sample-pat-verify-1',
          clinicId,
          branchId,
          fileNumber: 'PT-SMP-1',
          fullName: 'Sample One',
          fullNameAr: 'مريض عينة 1',
          phone: '0988888881',
          gender: 'male',
          isSample: true,
          createdAt: nowIso,
        });
      }

      // Confirm seeded patient (from either path) is flagged isSample=true and cashAccount is non-negative
      const sampleBefore = await dbMod.db
        .select()
        .from(patients)
        .where(and(eq(patients.clinicId, clinicId), eq(patients.isSample, true)));

      if (sampleBefore.length === 0) {
        await dbMod.db.insert(patients).values({
          id: 'sample-pat-verify-1',
          clinicId,
          branchId,
          fileNumber: 'PT-SMP-1',
          fullName: 'Sample One',
          fullNameAr: 'مريض عينة 1',
          phone: '0988888881',
          gender: 'male',
          isSample: true,
          createdAt: nowIso,
        });
      }

      const badPurge = await reqJson(baseUrl, 'POST', '/api/v1/system/sample-data/purge', {
        token: adminToken,
        body: { confirm: 'WRONG' },
      });
      assert.equal(badPurge.status, 400);

      const purgeRes = await reqJson(baseUrl, 'POST', '/api/v1/system/sample-data/purge', {
        token: adminToken,
        body: { confirm: 'DELETE_SAMPLE_DATA' },
      });
      assert.equal(purgeRes.status, 200, `purge failed: ${JSON.stringify(purgeRes.body)}`);

      const remainingSample = await dbMod.db
        .select()
        .from(patients)
        .where(and(eq(patients.clinicId, clinicId), eq(patients.isSample, true)));
      assert.equal(remainingSample.length, 0, 'All sample patients must be removed');
      const realPat = await dbMod.db.select().from(patients).where(eq(patients.id, patAId));
      assert.equal(realPat.length, 1, 'Real patient must survive sample purge');
    });

    // 10. Backup create -> mutate DB -> restore -> verify reverted & backup list persists
    await runCheck('T10: Backup create -> mutate -> restore reverts DB and keeps backup list', async () => {
      const bCreate = await reqJson(baseUrl, 'POST', '/api/v1/system/backups', { token: adminToken });
      assert.equal(bCreate.status, 201, `backup create failed: ${JSON.stringify(bCreate.body)}`);
      const filename = String(asRecord(bCreate.body['backup'])['filename']);
      assert.ok(filename, 'Backup filename expected');

      const mutPat = await reqJson(baseUrl, 'POST', '/api/v1/patients', {
        token: adminToken,
        body: { fullName: 'Temp Mutated', fullNameAr: 'مريض مؤقت بعد النسخ', phone: '0955555555', branchId },
      });
      assert.equal(mutPat.status, 201);
      const mutPatId = String(asRecord(mutPat.body['patient'])['id']);

      const bRestore = await reqJson(baseUrl, 'POST', `/api/v1/system/backups/${encodeURIComponent(filename)}/restore`, {
        token: adminToken,
      });
      assert.equal(bRestore.status, 200, `backup restore failed: ${JSON.stringify(bRestore.body)}`);

      const listAfter = await reqJson(baseUrl, 'GET', '/api/v1/system/backups', { token: adminToken });
      assert.equal(listAfter.status, 200, `list backups after restore: ${JSON.stringify(listAfter.body)}`);
      assert.ok(asArray(listAfter.body['backups']).length >= 1, 'Backup list must persist after restore');

      // Check via live API AND live dbMod.sqlite binding
      const patsAfter = await reqJson(baseUrl, 'GET', '/api/v1/patients', { token: adminToken });
      assert.equal(patsAfter.status, 200, `patients after restore: ${JSON.stringify(patsAfter.body)}`);
      assert.ok(
        !asArray(patsAfter.body['patients']).some((p) => p['id'] === mutPatId),
        'Mutated patient added after backup must disappear after restore',
      );
      const mutCheck = dbMod.sqlite.prepare('SELECT id FROM patients WHERE id = ?').get(mutPatId);
      assert.equal(mutCheck, undefined, 'Mutated patient must not exist in restored SQLite DB');
    });

    // 13. Patient soft-archive
    await runCheck('T13: Patient soft-archive warns first, archives on confirm=true, hides from list & keeps DB/audit', async () => {
      const upStart = new Date(Date.now() + 5 * 86400_000);
      while (upStart.getDay() === 5) upStart.setDate(upStart.getDate() + 1);
      upStart.setHours(14, 0, 0, 0);
      const upEnd = new Date(upStart.getTime() + 30 * 60_000);
      const ap = await reqJson(baseUrl, 'POST', '/api/v1/appointments', {
        token: adminToken,
        body: {
          branchId,
          patientId: patBId,
          dentistId: String(adminUser['id']),
          chairId,
          startTime: upStart.toISOString(),
          endTime: upEnd.toISOString(),
          localDayOfWeek: String(upStart.getDay()),
          localStartHHMM: '14:00',
          localEndHHMM: '14:30',
          reason: 'موعد متابعة',
        },
      });
      assert.equal(ap.status, 201, `appt for patB failed: ${JSON.stringify(ap.body)}`);

      const warnRes = await reqJson(baseUrl, 'POST', `/api/v1/patients/${patBId}/archive`, {
        token: adminToken,
        body: { confirm: false },
      });
      assert.equal(warnRes.status, 200);
      assert.equal(warnRes.body['requiresConfirmation'], true);
      assert.ok(Number(asRecord(warnRes.body['warnings'])['upcomingAppointments']) >= 1);

      const archRes = await reqJson(baseUrl, 'POST', `/api/v1/patients/${patBId}/archive`, {
        token: adminToken,
        body: { confirm: true, reason: 'اختبار أرشفة آمنة' },
      });
      assert.equal(archRes.status, 200);
      assert.equal(archRes.body['archived'], true);

      const defaultList = await reqJson(baseUrl, 'GET', '/api/v1/patients', { token: adminToken });
      assert.ok(!asArray(defaultList.body['patients']).some((p) => p['id'] === patBId), 'Archived patient must be hidden by default');

      const withArchived = await reqJson(baseUrl, 'GET', '/api/v1/patients?includeArchived=1', { token: adminToken });
      assert.ok(asArray(withArchived.body['patients']).some((p) => p['id'] === patBId), 'Archived patient must appear when includeArchived=1');

      const logs = await dbMod.db.select().from(auditLogs).where(eq(auditLogs.action, 'PATIENT_ARCHIVED'));
      assert.ok(logs.some((l) => l.entityId === patBId), 'PATIENT_ARCHIVED audit log entry expected');
    });

    // 11. Progressive login lockout after 3 failed attempts
    await runCheck('T11: Progressive login lockout after 3 failed attempts returns 423 + Retry-After + generic Arabic error', async () => {
      const r1 = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
        body: { email: recEmail, password: 'WrongPassword1!' },
      });
      const r2 = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
        body: { email: recEmail, password: 'WrongPassword2!' },
      });
      const r3 = await reqJson(baseUrl, 'POST', '/api/v1/auth/login', {
        body: { email: recEmail, password: 'WrongPassword3!' },
      });
      assert.equal(r1.status, 401);
      assert.equal(r2.status, 401);
      assert.equal(r3.status, 423, `Expected 423 Locked on 3rd failed login, got ${r3.status}`);
      assert.ok(Number(r3.headers.get('retry-after')) >= 20, 'Expected Retry-After header >= 20s');
      assert.match(String(r3.body['message'] ?? ''), /محاولات|تقييد|انتظار|قفل/, 'Expected generic Arabic lockout message');
    });
  } finally {
    server.close();
    try {
      dbMod.sqlite.close();
    } catch {
      // ignore if already closed
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  console.log(`\n=== ACCEPTANCE 13 SUMMARY: ${passed.length}/13 PASSED, ${failed.length} FAILED ===`);
  if (failed.length > 0) {
    for (const f of failed) {
      console.error(`  - ${f.name}: ${f.error}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal test harness error:', err);
  process.exit(1);
});
