import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import cookieParser from 'cookie-parser';

// ---------------------------------------------------------------------------
// 1. STRICT ISOLATED TEMPORARY DATA_DIR GUARD (MUST RUN BEFORE ANY DB IMPORT)
// ---------------------------------------------------------------------------
const cwdDataDir = path.resolve(process.cwd(), 'data');
if (process.env['DATA_DIR']) {
  const preExisting = path.resolve(process.env['DATA_DIR']);
  if (
    preExisting === cwdDataDir ||
    preExisting.startsWith(`${cwdDataDir}${path.sep}`) ||
    fs.existsSync(preExisting)
  ) {
    console.error(`ABORT: Refusing to run tests against ./data or existing folder: ${preExisting}`);
    process.exit(2);
  }
}

const tmpBase = path.resolve(os.tmpdir());
const createdTempDir = path.resolve(fs.mkdtempSync(path.join(tmpBase, 'dcos-phase1-test-')));
if (
  createdTempDir === cwdDataDir ||
  createdTempDir.startsWith(`${cwdDataDir}${path.sep}`) ||
  !createdTempDir.startsWith(`${tmpBase}${path.sep}`)
) {
  console.error(`ABORT: Temporary DATA_DIR failed safety check: ${createdTempDir}`);
  process.exit(2);
}

process.env['DATA_DIR'] = createdTempDir;

function safeCleanup(): void {
  if (
    createdTempDir.startsWith(`${tmpBase}${path.sep}dcos-phase1-test-`) &&
    createdTempDir !== cwdDataDir &&
    !createdTempDir.startsWith(`${cwdDataDir}${path.sep}`)
  ) {
    try {
      fs.rmSync(createdTempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}

interface TestResult {
  id: string;
  group: 'BEHAVIOR' | 'EXPOSURE';
  name: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

const results: TestResult[] = [];

async function runCase(
  id: string,
  group: 'BEHAVIOR' | 'EXPOSURE',
  name: string,
  fn: () => Promise<void>,
): Promise<void> {
  try {
    await fn();
    results.push({ id, group, name, status: 'PASS', detail: 'OK' });
    console.log(`[PASS] ${id} (${group}) ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, group, name, status: 'FAIL', detail: msg });
    console.log(`[FAIL] ${id} (${group}) ${name} -> ${msg}`);
  }
}

async function apiReq(
  baseUrl: string,
  method: string,
  urlPath: string,
  options: { token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; data: Record<string, any> }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DentalClinicOS',
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: Record<string, any> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, any>) : {};
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

function nextWeekdayIso(hour: number, minute: number, addDays = 1): { start: string; end: string; day: string; sHHMM: string; eHHMM: string } {
  // Pick a non-Friday weekday (workingHours marks Friday=5 closed in bootstrap)
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + addDays);
  if (d.getUTCDay() === 5) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(hour, minute, 0, 0);
  const end = new Date(d.getTime() + 30 * 60_000);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return {
    start: d.toISOString(),
    end: end.toISOString(),
    day: String(d.getUTCDay()),
    sHHMM: `${pad2(hour)}:${pad2(minute)}`,
    eHHMM: `${pad2(end.getUTCHours())}:${pad2(end.getUTCMinutes())}`,
  };
}

async function main(): Promise<void> {
  console.log(`Phase 1 isolated DATA_DIR: ${createdTempDir}`);

  // Dynamic imports AFTER DATA_DIR is set
  const { runMigrations } = await import('../db/migrate.ts');
  const { db, sqlite } = await import('../db/index.ts');
  const {
    clinics,
    branches,
    chairs,
    users,
    patients,
    encounters,
    cashAccounts,
    patientInvoices,
    clinicalNotes,
    procedureTemplates,
    procedureTemplateVersions,
    treatmentPlans,
    treatmentPlanItems,
    procedureExecutions,
    materials,
    stockLocations,
    suppliers,
    purchaseInvoices,
    goodsReceipts,
    lots,
    cashShiftClosings,
    fxRateSnapshots,
  } = await import('../db/schema.ts');
  const { eq } = await import('drizzle-orm');
  const { hashPassword } = await import('../lib/local-auth.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { patientFileRouter } = await import('../routes/patientFile.ts');
  const { notificationsRouter } = await import('../routes/notifications.ts');

  runMigrations();

  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', patientFileRouter);
  app.use('/api/v1', notificationsRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Shared fixtures populated sequentially
  let clinicAId = '';
  let branchAId = '';
  let chairAId = '';
  let dentistAId = '';
  let tokenA = '';
  let usdCashAccountAId = '';
  let patientA1Id = '';
  let patientA2Id = '';
  let encounterA1Id = '';
  let encounterA2Id = '';
  let templateAId = '';
  let execA1Id = '';
  let invoiceA1Id = '';
  let cancelledInvoiceAId = '';

  // Clinic B fixtures (inserted directly into isolated test DB for cross-clinic tests)
  let clinicBId = '';
  let branchBId = '';
  let chairBId = '';
  let userBId = '';
  let patientBId = '';
  let encounterBId = '';
  let noteBId = '';
  let templateBId = '';
  let execBId = '';
  let materialBId = '';
  let supplierBId = '';
  let poBId = '';
  let grBId = '';
  let lotBId = '';
  let cashAccountBId = '';
  let invoiceBId = '';
  let cashClosingBId = '';
  let sypCashAccountAId = '';

  try {
    // -----------------------------------------------------------------------
    // PART A: CURRENT BEHAVIOUR TESTS (EXPECTED PASS)
    // -----------------------------------------------------------------------
    await runCase('B1', 'BEHAVIOR', 'First clinic setup & local login', async () => {
      const init = await apiReq(baseUrl, 'POST', '/api/v1/setup/initialize', {
        body: {
          clinicName: 'Clinic Alpha',
          clinicNameAr: 'عيادة ألفا',
          branchNameAr: 'الفرع الرئيسي',
          baseCurrency: 'USD',
          reportingCurrency: 'USD',
          defaultToothScheme: 'FDI',
          sypPerUsdRate: '15000',
          adminFullName: 'Dr. Alpha',
          adminFullNameAr: 'د. ألفا',
          adminHourlyRate: '20',
          username: 'alpha_admin',
          email: 'alpha@clinic.local',
          password: 'StrongP@ss123',
        },
      });
      assert.equal(init.status, 201, `Expected 201 from setup/initialize, got ${init.status}: ${JSON.stringify(init.data)}`);
      clinicAId = init.data.clinic.id;
      branchAId = init.data.branch.id;
      chairAId = init.data.chair.id;
      dentistAId = init.data.user.id;

      const badLogin = await apiReq(baseUrl, 'POST', '/api/v1/auth/login', {
        body: { identifier: 'alpha@clinic.local', password: 'WrongPassword!' },
      });
      assert.equal(badLogin.status, 401, `Expected 401 on wrong password, got ${badLogin.status}`);

      const goodLogin = await apiReq(baseUrl, 'POST', '/api/v1/auth/login', {
        body: { identifier: 'alpha@clinic.local', password: 'StrongP@ss123' },
      });
      assert.equal(goodLogin.status, 200, `Expected 200 on login, got ${goodLogin.status}`);
      assert.ok(typeof goodLogin.data.token === 'string' && goodLogin.data.token.length > 20, 'Login must return JWT token');
      tokenA = goodLogin.data.token;

      const accounts = await db.select().from(cashAccounts).where(eq(cashAccounts.clinicId, clinicAId));
      const usdAcc = accounts.find((a) => a.currencyCode === 'USD');
      const sypAcc = accounts.find((a) => a.currencyCode === 'SYP');
      assert.ok(usdAcc, 'USD cash account must exist after setup');
      assert.ok(sypAcc, 'SYP cash account must exist after setup');
      usdCashAccountAId = usdAcc.id;
      sypCashAccountAId = sypAcc.id;
    });

    await runCase('B2', 'BEHAVIOR', 'Patient creation (2 patients in Clinic A)', async () => {
      const p1 = await apiReq(baseUrl, 'POST', '/api/v1/patients', {
        token: tokenA,
        body: { fullNameAr: 'أحمد العلي', fullName: 'Ahmad Ali', phone: '+963944111222', gender: 'male' },
      });
      assert.equal(p1.status, 201, `Expected 201 creating patient 1, got ${p1.status}: ${JSON.stringify(p1.data)}`);
      patientA1Id = p1.data.patient.id;

      const p2 = await apiReq(baseUrl, 'POST', '/api/v1/patients', {
        token: tokenA,
        body: { fullNameAr: 'سارة حسن', fullName: 'Sara Hasan', phone: '+963944333444', gender: 'female' },
      });
      assert.equal(p2.status, 201, `Expected 201 creating patient 2, got ${p2.status}: ${JSON.stringify(p2.data)}`);
      patientA2Id = p2.data.patient.id;

      const list = await apiReq(baseUrl, 'GET', '/api/v1/patients', { token: tokenA });
      assert.equal(list.status, 200);
      assert.equal(list.data.patients.length, 2, 'Expected 2 patients in Clinic A');
    });

    await runCase('B3', 'BEHAVIOR', 'Appointment booking & overlap conflict (409)', async () => {
      const slot = nextWeekdayIso(10, 0, 2);
      const book = await apiReq(baseUrl, 'POST', '/api/v1/appointments', {
        token: tokenA,
        body: {
          branchId: branchAId,
          patientId: patientA1Id,
          dentistId: dentistAId,
          chairId: chairAId,
          startTime: slot.start,
          endTime: slot.end,
          localDayOfWeek: slot.day,
          localStartHHMM: slot.sHHMM,
          localEndHHMM: slot.eHHMM,
          reason: 'فحص أولي',
        },
      });
      assert.equal(book.status, 201, `Expected 201 booking appointment, got ${book.status}: ${JSON.stringify(book.data)}`);

      const overlap = await apiReq(baseUrl, 'POST', '/api/v1/appointments', {
        token: tokenA,
        body: {
          branchId: branchAId,
          patientId: patientA2Id,
          dentistId: dentistAId,
          chairId: chairAId,
          startTime: slot.start,
          endTime: slot.end,
          localDayOfWeek: slot.day,
          localStartHHMM: slot.sHHMM,
          localEndHHMM: slot.eHHMM,
          reason: 'حجز متعارض',
        },
      });
      assert.equal(overlap.status, 409, `Expected 409 on overlapping booking, got ${overlap.status}`);
    });

    await runCase('B4', 'BEHAVIOR', 'Execution creation & doctor approval with CostSnapshot', async () => {
      const tpl = await apiReq(baseUrl, 'POST', '/api/v1/procedure-templates', {
        token: tokenA,
        body: {
          code: 'COMP-101',
          name: 'Composite Filling',
          nameAr: 'حشوة كومبوزيت',
          category: 'restorative',
          defaultPrice: '100.0000',
          currencyCode: 'USD',
          estimatedMinutes: 30,
          materialsSpec: [],
        },
      });
      assert.equal(tpl.status, 201, `Expected 201 creating template, got ${tpl.status}: ${JSON.stringify(tpl.data)}`);
      templateAId = tpl.data.template.id;

      const enc = await apiReq(baseUrl, 'POST', '/api/v1/encounters', {
        token: tokenA,
        body: { patientId: patientA1Id, chiefComplaint: 'ألم ضرس' },
      });
      assert.equal(enc.status, 201, `Expected 201 creating encounter, got ${enc.status}`);
      encounterA1Id = enc.data.encounter.id;

      const enc2 = await apiReq(baseUrl, 'POST', '/api/v1/encounters', {
        token: tokenA,
        body: { patientId: patientA2Id, chiefComplaint: 'فحص' },
      });
      assert.equal(enc2.status, 201);
      encounterA2Id = enc2.data.encounter.id;

      const exec = await apiReq(baseUrl, 'POST', '/api/v1/executions', {
        token: tokenA,
        body: {
          encounterId: encounterA1Id,
          patientId: patientA1Id,
          templateId: templateAId,
          toothNumber: '16',
          durationMinutes: 30,
          agreedPrice: '100.0000',
          currencyCode: 'USD',
        },
      });
      assert.equal(exec.status, 201, `Expected 201 creating execution, got ${exec.status}: ${JSON.stringify(exec.data)}`);
      execA1Id = exec.data.execution.id;

      const approve = await apiReq(baseUrl, 'POST', `/api/v1/executions/${execA1Id}/approve`, {
        token: tokenA,
        headers: { 'Idempotency-Key': 'test-approve-exec-a1' },
        body: {},
      });
      assert.equal(approve.status, 200, `Expected 200 approving execution, got ${approve.status}: ${JSON.stringify(approve.data)}`);
      assert.equal(approve.data.execution.status, 'approved');
      assert.ok(approve.data.costSnapshot, 'Approval must generate CostSnapshot');
    });

    await runCase('B5', 'BEHAVIOR', 'Invoicing an approved execution', async () => {
      const inv = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: {
          patientId: patientA1Id,
          executionIds: [execA1Id],
          currencyCode: 'USD',
          discountAmount: '0.0000',
        },
      });
      assert.equal(inv.status, 201, `Expected 201 creating invoice, got ${inv.status}: ${JSON.stringify(inv.data)}`);
      assert.equal(inv.data.invoice.totalAmount, '100.0000');
      assert.equal(inv.data.invoice.balanceDue, '100.0000');
      assert.equal(inv.data.invoice.status, 'issued');
      invoiceA1Id = inv.data.invoice.id;
    });

    await runCase('B6', 'BEHAVIOR', 'Partial payment & idempotent retry', async () => {
      const key = 'test-pay-a1-40';
      const p1 = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': key },
        body: { invoiceId: invoiceA1Id, cashAccountId: usdCashAccountAId, amount: '40.0000', paymentMethod: 'cash' },
      });
      assert.equal(p1.status, 201, `Expected 201 recording payment, got ${p1.status}: ${JSON.stringify(p1.data)}`);
      assert.equal(p1.data.invoice.paidAmount, '40.0000');
      assert.equal(p1.data.invoice.balanceDue, '60.0000');
      assert.equal(p1.data.invoice.status, 'partially_paid');

      const retry = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': key },
        body: { invoiceId: invoiceA1Id, cashAccountId: usdCashAccountAId, amount: '40.0000', paymentMethod: 'cash' },
      });
      assert.equal(retry.status, 201, 'Retry with same Idempotency-Key must replay cached 201');
      assert.equal(retry.data.payment.id, p1.data.payment.id, 'Retry must return same payment id');
    });

    await runCase('B7', 'BEHAVIOR', 'Partial cash refund within paid amount', async () => {
      const ref = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'b7-refund-a1-10' },
        body: {
          invoiceId: invoiceA1Id,
          cashAccountId: usdCashAccountAId,
          amount: '10.0000',
          reason: 'استرداد جزئي تجريبي',
        },
      });
      assert.equal(ref.status, 201, `Expected 201 on valid refund, got ${ref.status}: ${JSON.stringify(ref.data)}`);

      const [acc] = await db.select().from(cashAccounts).where(eq(cashAccounts.id, usdCashAccountAId));
      assert.equal(acc.currentBalance, '30.0000', `Cash account should be 30.0000 (40 - 10), got ${acc.currentBalance}`);
    });

    // Helper: seed Clinic B + approved executions for exposure tests
    const [clinicB] = await db
      .insert(clinics)
      .values({ name: 'Clinic Beta', nameAr: 'عيادة بيتا' })
      .returning();
    clinicBId = clinicB.id;
    const [branchB] = await db
      .insert(branches)
      .values({ clinicId: clinicBId, name: 'Main B', nameAr: 'فرع بيتا' })
      .returning();
    branchBId = branchB.id;
    const [chairB] = await db
      .insert(chairs)
      .values({ clinicId: clinicBId, branchId: branchB.id, code: 'CH-B1', name: 'Chair B1', nameAr: 'كرسي ب1' })
      .returning();
    chairBId = chairB.id;
    const [userB] = await db
      .insert(users)
      .values({
        clinicId: clinicBId,
        branchId: branchB.id,
        username: 'beta_admin',
        email: 'beta@clinic.local',
        passwordHash: hashPassword('StrongP@ss123'),
        fullName: 'Dr. Beta',
        fullNameAr: 'د. بيتا',
        role: 'clinic_admin',
      })
      .returning();
    userBId = userB.id;
    const [patientB] = await db
      .insert(patients)
      .values({
        clinicId: clinicBId,
        branchId: branchB.id,
        fileNumber: 'PT-B1',
        fullName: 'Beta Patient',
        fullNameAr: 'مريض بيتا',
        phone: '+963999000111',
      })
      .returning();
    patientBId = patientB.id;
    const [encB] = await db
      .insert(encounters)
      .values({
        clinicId: clinicBId,
        branchId: branchB.id,
        patientId: patientBId,
        dentistId: userB.id,
        status: 'open',
      })
      .returning();
    encounterBId = encB.id;
    const [noteB] = await db
      .insert(clinicalNotes)
      .values({
        clinicId: clinicBId,
        encounterId: encounterBId,
        patientId: patientBId,
        authorId: userBId,
        status: 'draft',
        currentVersion: 1,
        content: 'Clinic B private note',
      })
      .returning();
    noteBId = noteB.id;
    const [tplB] = await db
      .insert(procedureTemplates)
      .values({
        clinicId: clinicBId,
        code: 'BETA-101',
        name: 'Beta Proc',
        nameAr: 'إجراء بيتا',
        category: 'restorative',
        defaultPrice: '80.0000',
        currencyCode: 'USD',
      })
      .returning();
    templateBId = tplB.id;
    const [tplVerB] = await db
      .insert(procedureTemplateVersions)
      .values({
        clinicId: clinicBId,
        templateId: tplB.id,
        versionNumber: 1,
        name: 'Beta Proc',
        nameAr: 'إجراء بيتا',
        defaultPrice: '80.0000',
        currencyCode: 'USD',
        materialsSpec: [],
      })
      .returning();
    const [execB] = await db
      .insert(procedureExecutions)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        encounterId: encounterBId,
        patientId: patientBId,
        templateId: tplB.id,
        templateVersionId: tplVerB.id,
        dentistId: userBId,
        status: 'approved',
        agreedPrice: '80.0000',
        currencyCode: 'USD',
        reportingPrice: '80.0000',
      })
      .returning();
    execBId = execB.id;
    const [matB] = await db
      .insert(materials)
      .values({
        clinicId: clinicBId,
        sku: 'MAT-B1',
        name: 'Beta Composite',
        nameAr: 'مادة بيتا',
        category: 'restorative',
        baseUnitCode: 'g',
      })
      .returning();
    materialBId = matB.id;
    const [locB] = await db
      .insert(stockLocations)
      .values({ clinicId: clinicBId, branchId: branchBId, name: 'Store B', nameAr: 'مخزن بيتا' })
      .returning();
    const [supB] = await db
      .insert(suppliers)
      .values({ clinicId: clinicBId, name: 'Supplier B', nameAr: 'مورد بيتا' })
      .returning();
    supplierBId = supB.id;
    const [poB] = await db
      .insert(purchaseInvoices)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        supplierId: supB.id,
        invoiceNumber: 'PO-B-1',
        invoiceDate: '2026-01-01',
        currencyCode: 'USD',
        subtotal: '100.0000',
        totalAmount: '100.0000',
        reportingTotal: '100.0000',
        status: 'posted',
      })
      .returning();
    poBId = poB.id;
    const [grB] = await db
      .insert(goodsReceipts)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        purchaseInvoiceId: poB.id,
        locationId: locB.id,
        receiptNumber: 'GR-B-1',
        status: 'draft',
      })
      .returning();
    grBId = grB.id;
    const [lotB] = await db
      .insert(lots)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        locationId: locB.id,
        materialId: matB.id,
        goodsReceiptId: grB.id,
        lotNumber: 'LOT-B1',
        expiryDate: '2030-01-01',
        initialBaseQty: '10.0000',
        remainingBaseQty: '10.0000',
        unitCostOriginal: '5.0000',
        currencyCode: 'USD',
        unitCostReporting: '5.0000',
        status: 'active',
      })
      .returning();
    lotBId = lotB.id;
    const [accB] = await db
      .insert(cashAccounts)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        name: 'Cash B',
        nameAr: 'صندوق بيتا',
        currencyCode: 'USD',
        currentBalance: '500.0000',
      })
      .returning();
    cashAccountBId = accB.id;
    const [fxB] = await db
      .insert(fxRateSnapshots)
      .values({
        clinicId: clinicBId,
        fromCurrency: 'USD',
        toCurrency: 'USD',
        rate: '1.0000',
        source: 'test_fixture',
      })
      .returning();
    const [invB] = await db
      .insert(patientInvoices)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        patientId: patientBId,
        invoiceNumber: 'INV-B-1',
        currencyCode: 'USD',
        fxSnapshotId: fxB.id,
        subtotal: '80.0000',
        discountAmount: '0.0000',
        creditNoteTotal: '0.0000',
        totalAmount: '80.0000',
        paidAmount: '20.0000',
        balanceDue: '60.0000',
        reportingTotal: '80.0000',
        status: 'partially_paid',
        issuedBy: userBId,
      })
      .returning();
    invoiceBId = invB.id;
    const [closingB] = await db
      .insert(cashShiftClosings)
      .values({
        clinicId: clinicBId,
        branchId: branchBId,
        cashAccountId: accB.id,
        currencyCode: 'USD',
        closingDate: '2026-01-01',
        openingBalance: '500.0000',
        expectedCash: '500.0000',
        actualCountedCash: '500.0000',
        variance: '0.0000',
        status: 'submitted',
        submittedBy: userBId,
      })
      .returning();
    cashClosingBId = closingB.id;

    // Seed a cancelled invoice in Clinic A for V5
    const [cancelledInv] = await db
      .insert(patientInvoices)
      .values({
        clinicId: clinicAId,
        branchId: branchAId,
        patientId: patientA1Id,
        invoiceNumber: 'INV-TEST-CANCELLED',
        currencyCode: 'USD',
        fxSnapshotId: (sqlite.prepare(`SELECT id FROM fx_rate_snapshots WHERE clinic_id = ? LIMIT 1`).get(clinicAId) as { id: string }).id,
        subtotal: '100.0000',
        discountAmount: '0.0000',
        creditNoteTotal: '0.0000',
        totalAmount: '100.0000',
        paidAmount: '0.0000',
        balanceDue: '100.0000',
        reportingTotal: '100.0000',
        status: 'cancelled',
        issuedBy: dentistAId,
      })
      .returning();
    cancelledInvoiceAId = cancelledInv.id;

    // Helper to create & approve a fresh execution in Clinic A
    async function createApprovedExec(patientId: string, encounterId: string, price: string): Promise<string> {
      const ex = await apiReq(baseUrl, 'POST', '/api/v1/executions', {
        token: tokenA,
        body: { encounterId, patientId, templateId: templateAId, agreedPrice: price, currencyCode: 'USD', durationMinutes: 30 },
      });
      assert.equal(ex.status, 201);
      const ap = await apiReq(baseUrl, 'POST', `/api/v1/executions/${ex.data.execution.id}/approve`, {
        token: tokenA,
        headers: { 'Idempotency-Key': `approve-${ex.data.execution.id}` },
        body: {},
      });
      assert.equal(ap.status, 200);
      return ex.data.execution.id as string;
    }

    // -----------------------------------------------------------------------
    // PART B: BUG-EXPOSURE TESTS (EXPECTED FAIL UNTIL PHASE 3 & 4 FIXES!)
    // -----------------------------------------------------------------------
    await runCase('V1', 'EXPOSURE', 'Reject duplicate executionIds on invoice (F-02)', async () => {
      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '50.0000');
      const res = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId, execId], currencyCode: 'USD' },
      });
      assert.equal(
        res.status,
        400,
        `VULNERABILITY EXPOSED: duplicate executionIds returned HTTP ${res.status} (totalAmount=${res.data.invoice?.totalAmount ?? 'n/a'})`,
      );
    });

    await runCase('V2', 'EXPOSURE', 'Reject negative discountAmount on invoice (F-02)', async () => {
      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '50.0000');
      const res = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD', discountAmount: '-25.0000' },
      });
      assert.equal(
        res.status,
        400,
        `VULNERABILITY EXPOSED: negative discount returned HTTP ${res.status} (totalAmount=${res.data.invoice?.totalAmount ?? 'n/a'})`,
      );
    });

    await runCase('V3', 'EXPOSURE', "Reject another patient's execution on invoice (F-02/F-06)", async () => {
      const execP2 = await createApprovedExec(patientA2Id, encounterA2Id, '75.0000');
      const res = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execP2], currencyCode: 'USD' },
      });
      assert.ok(
        res.status === 400 || res.status === 404,
        `VULNERABILITY EXPOSED: cross-patient execution billed on Patient A1 returned HTTP ${res.status}`,
      );
    });

    await runCase('V4', 'EXPOSURE', 'Reject refund above paid amount (F-03)', async () => {
      // Top up USD cash box directly in temp DB so cash balance doesn't mask missing paidAmount check
      await db.update(cashAccounts).set({ currentBalance: '1000.0000' }).where(eq(cashAccounts.id, usdCashAccountAId));
      const res = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'v4-refund-excess' },
        body: {
          invoiceId: invoiceA1Id,
          cashAccountId: usdCashAccountAId,
          amount: '500.0000', // invoice only has 40.0000 paid!
          reason: 'استرداد أعلى من المدفوع',
        },
      });
      assert.equal(
        res.status,
        400,
        `VULNERABILITY EXPOSED: refund of 500 on invoice with 40 paid returned HTTP ${res.status}`,
      );
    });

    await runCase('V5', 'EXPOSURE', 'Reject payment on cancelled invoice (F-04)', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'pay-cancelled-inv-test' },
        body: { invoiceId: cancelledInvoiceAId, cashAccountId: usdCashAccountAId, amount: '10.0000' },
      });
      assert.ok(
        res.status === 400 || res.status === 409,
        `VULNERABILITY EXPOSED: payment on cancelled invoice returned HTTP ${res.status} (newStatus=${res.data.invoice?.status ?? 'n/a'})`,
      );
    });

    await runCase('V6a', 'EXPOSURE', 'Block cross-clinic patientId in POST /appointments (F-06)', async () => {
      const slot = nextWeekdayIso(12, 0, 3);
      const res = await apiReq(baseUrl, 'POST', '/api/v1/appointments', {
        token: tokenA,
        body: {
          branchId: branchAId,
          patientId: patientBId,
          dentistId: dentistAId,
          chairId: chairAId,
          startTime: slot.start,
          endTime: slot.end,
          localDayOfWeek: slot.day,
          localStartHHMM: slot.sHHMM,
          localEndHHMM: slot.eHHMM,
          reason: 'حجز عابر للعيادات',
        },
      });
      assert.ok(
        res.status === 403 || res.status === 404,
        `VULNERABILITY EXPOSED: Clinic A booked Clinic B patient returned HTTP ${res.status}`,
      );
    });

    await runCase('V6b', 'EXPOSURE', 'Block cross-clinic patientId/encounterId in POST /executions (F-06)', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/executions', {
        token: tokenA,
        body: {
          patientId: patientBId,
          encounterId: encounterBId,
          templateId: templateAId,
          agreedPrice: '60.0000',
          currencyCode: 'USD',
        },
      });
      assert.ok(
        res.status === 403 || res.status === 404,
        `VULNERABILITY EXPOSED: Clinic A created execution on Clinic B patient returned HTTP ${res.status}`,
      );
    });

    await runCase('V6c', 'EXPOSURE', 'Block cross-clinic patientId in POST /patients/:id/prescriptions (F-06)', async () => {
      const res = await apiReq(baseUrl, 'POST', `/api/v1/patients/${patientBId}/prescriptions`, {
        token: tokenA,
        body: {
          medications: [{ name: 'Amoxicillin', dosage: '500mg', frequency: 'TID', duration: '7d' }],
        },
      });
      assert.ok(
        res.status === 403 || res.status === 404,
        `VULNERABILITY EXPOSED: Clinic A wrote prescription for Clinic B patient returned HTTP ${res.status}`,
      );
    });

    await runCase('V6d', 'BEHAVIOR', 'Block cross-clinic GET /patients/:id (existing guard)', async () => {
      const res = await apiReq(baseUrl, 'GET', `/api/v1/patients/${patientBId}`, { token: tokenA });
      assert.equal(res.status, 404, `Expected 404 reading Clinic B patient from Clinic A, got ${res.status}`);
    });

    // -----------------------------------------------------------------------
    // PART C: FINANCIAL INTEGRITY TESTS (V1-V5 EXTENDED)
    // -----------------------------------------------------------------------
    await runCase('F1', 'BEHAVIOR', 'Invoice balance, paidAmount, and status update after refund', async () => {
      const [inv] = await db.select().from(patientInvoices).where(eq(patientInvoices.id, invoiceA1Id));
      assert.equal(inv.paidAmount, '30.0000', `Expected paidAmount 30.0000 after 40 paid - 10 refunded, got ${inv.paidAmount}`);
      assert.equal(inv.balanceDue, '70.0000', `Expected balanceDue 70.0000 after 10 refunded, got ${inv.balanceDue}`);
      assert.equal(inv.status, 'partially_paid', `Expected status partially_paid, got ${inv.status}`);
    });

    await runCase('F2', 'BEHAVIOR', 'Two refunds that together exceed paid amount are rejected', async () => {
      await db.update(cashAccounts).set({ currentBalance: '2000.0000' }).where(eq(cashAccounts.id, usdCashAccountAId));
      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '100.0000');
      const invRes = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD' },
      });
      assert.equal(invRes.status, 201);
      const invId = invRes.data.invoice.id as string;

      const payRes = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f2-pay-${invId}` },
        body: { invoiceId: invId, cashAccountId: usdCashAccountAId, amount: '40.0000' },
      });
      assert.equal(payRes.status, 201);

      const r1 = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f2-r1-${invId}` },
        body: { invoiceId: invId, cashAccountId: usdCashAccountAId, amount: '25.0000', reason: 'استرداد أول' },
      });
      assert.equal(r1.status, 201, `First refund of 25 on 40 paid must succeed, got ${r1.status}`);
      assert.equal(r1.data.invoice.paidAmount, '15.0000');
      assert.equal(r1.data.invoice.balanceDue, '85.0000');
      assert.equal(r1.data.invoice.status, 'partially_paid');

      const r2 = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f2-r2-${invId}` },
        body: { invoiceId: invId, cashAccountId: usdCashAccountAId, amount: '20.0000', reason: 'استرداد ثانٍ يتجاوز المدفوع' },
      });
      assert.equal(r2.status, 400, `Second refund (25+20=45 > 40) must be rejected with 400, got ${r2.status}`);

      const r3 = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f2-r3-${invId}` },
        body: { invoiceId: invId, cashAccountId: usdCashAccountAId, amount: '15.0000', reason: 'استرداد المتبقي بالكامل' },
      });
      assert.equal(r3.status, 201, `Exact remaining refund of 15 must succeed, got ${r3.status}`);
      assert.equal(r3.data.invoice.paidAmount, '0.0000');
      assert.equal(r3.data.invoice.balanceDue, '100.0000');
      assert.equal(r3.data.invoice.status, 'issued');
    });

    await runCase('F3', 'BEHAVIOR', 'Same execution invoiced twice in separate requests returns 409', async () => {
      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '55.0000');
      const first = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD' },
      });
      assert.equal(first.status, 201);
      const second = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD' },
      });
      assert.equal(second.status, 409, `Expected 409 re-invoicing same execution, got ${second.status}`);
    });

    await runCase('F4', 'BEHAVIOR', 'Reject mixed-currency executions in a single invoice', async () => {
      const execUsd = await createApprovedExec(patientA1Id, encounterA1Id, '30.0000');
      const exSyp = await apiReq(baseUrl, 'POST', '/api/v1/executions', {
        token: tokenA,
        body: {
          encounterId: encounterA1Id,
          patientId: patientA1Id,
          templateId: templateAId,
          agreedPrice: '450000.0000',
          currencyCode: 'SYP',
          durationMinutes: 30,
        },
      });
      assert.equal(exSyp.status, 201);
      const apSyp = await apiReq(baseUrl, 'POST', `/api/v1/executions/${exSyp.data.execution.id}/approve`, {
        token: tokenA,
        headers: { 'Idempotency-Key': `approve-${exSyp.data.execution.id}` },
        body: {},
      });
      assert.equal(apSyp.status, 200);

      const mixInv = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execUsd, exSyp.data.execution.id], currencyCode: 'USD' },
      });
      assert.equal(mixInv.status, 400, `Expected 400 for mixed currencies, got ${mixInv.status}`);
    });

    await runCase('F5', 'BEHAVIOR', 'Reject discountAmount greater than invoice subtotal', async () => {
      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '50.0000');
      const res = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD', discountAmount: '60.0000' },
      });
      assert.equal(res.status, 400, `Expected 400 when discount > subtotal, got ${res.status}`);
    });

    await runCase('F6', 'BEHAVIOR', 'Reject refund currency mismatch between cash account and invoice', async () => {
      await db.update(cashAccounts).set({ currentBalance: '1000000.0000' }).where(eq(cashAccounts.id, sypCashAccountAId));
      const res = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'f6-refund-currency-mismatch' },
        body: { invoiceId: invoiceA1Id, cashAccountId: sypCashAccountAId, amount: '5.0000', reason: 'عدم تطابق عملة' },
      });
      assert.equal(res.status, 400, `Expected 400 on refund currency mismatch, got ${res.status}`);
    });

    await runCase('F7', 'BEHAVIOR', 'Reject credit note exceeding invoice balanceDue', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/credit-notes', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'f7-cn-excess' },
        body: { invoiceId: invoiceA1Id, amount: '999.0000', reason: 'تجاوز الرصيد المتبقي' },
      });
      assert.equal(res.status, 400, `Expected 400 on excessive credit note, got ${res.status}`);
    });

    await runCase('F8', 'BEHAVIOR', 'Reject POST /payments/multi on cancelled and already paid invoices', async () => {
      const onCancelled = await apiReq(baseUrl, 'POST', '/api/v1/payments/multi', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'f8-multi-cancelled' },
        body: { invoiceId: cancelledInvoiceAId, legs: [{ cashAccountId: usdCashAccountAId, amount: '10.0000' }] },
      });
      assert.equal(onCancelled.status, 409, `Expected 409 split payment on cancelled invoice, got ${onCancelled.status}`);

      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '25.0000');
      const invRes = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD' },
      });
      assert.equal(invRes.status, 201);
      const paidInvId = invRes.data.invoice.id as string;

      const fullPay = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f8-full-pay-${paidInvId}` },
        body: { invoiceId: paidInvId, cashAccountId: usdCashAccountAId, amount: '25.0000' },
      });
      assert.equal(fullPay.status, 201);
      assert.equal(fullPay.data.invoice.status, 'paid');

      const retrySingle = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f8-after-paid-${paidInvId}` },
        body: { invoiceId: paidInvId, cashAccountId: usdCashAccountAId, amount: '1.0000' },
      });
      assert.equal(retrySingle.status, 409, `Expected 409 paying already-paid invoice, got ${retrySingle.status}`);

      const retryMulti = await apiReq(baseUrl, 'POST', '/api/v1/payments/multi', {
        token: tokenA,
        headers: { 'Idempotency-Key': `f8-multi-paid-${paidInvId}` },
        body: { invoiceId: paidInvId, legs: [{ cashAccountId: usdCashAccountAId, amount: '1.0000' }] },
      });
      assert.equal(retryMulti.status, 409, `Expected 409 split-paying already-paid invoice, got ${retryMulti.status}`);
    });

    // -----------------------------------------------------------------------
    // PART D: CROSS-CLINIC & CROSS-PATIENT 404 ISOLATION TESTS (F-06)
    // -----------------------------------------------------------------------
    await runCase('C1', 'BEHAVIOR', 'POST /chairs rejects foreign branchId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/chairs', {
        token: tokenA,
        body: { branchId: branchBId, code: 'CH-X1', name: 'Rejected Chair', nameAr: 'كرسي مرفوض' },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C2', 'BEHAVIOR', 'POST /patients rejects foreign branchId and primaryDentistId (404)', async () => {
      const r1 = await apiReq(baseUrl, 'POST', '/api/v1/patients', {
        token: tokenA,
        body: { fullNameAr: 'مريض مرفوض', phone: '+963900000001', branchId: branchBId },
      });
      assert.equal(r1.status, 404);
      const r2 = await apiReq(baseUrl, 'POST', '/api/v1/patients', {
        token: tokenA,
        body: { fullNameAr: 'مريض مرفوض 2', phone: '+963900000002', primaryDentistId: userBId },
      });
      assert.equal(r2.status, 404);
    });

    await runCase('C3', 'BEHAVIOR', 'POST /patients/:id/allergies rejects foreign patientId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', `/api/v1/patients/${patientBId}/allergies`, {
        token: tokenA,
        body: { allergen: 'Penicillin', severity: 'severe' },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C4', 'BEHAVIOR', 'PATCH /patients/:id/medical rejects foreign patientId (404)', async () => {
      const res = await apiReq(baseUrl, 'PATCH', `/api/v1/patients/${patientBId}/medical`, {
        token: tokenA,
        body: { chronicConditions: ['Diabetes'] },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C5', 'BEHAVIOR', 'PUT /odontograms/:patientId/tooth rejects foreign patientId (404)', async () => {
      const res = await apiReq(baseUrl, 'PUT', `/api/v1/odontograms/${patientBId}/tooth`, {
        token: tokenA,
        body: { toothNumber: '11', condition: 'caries' },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C6', 'BEHAVIOR', 'POST /appointments rejects foreign branchId/dentistId/chairId (404)', async () => {
      const slot = nextWeekdayIso(14, 0, 4);
      for (const override of [{ branchId: branchBId }, { dentistId: userBId }, { chairId: chairBId }]) {
        const res = await apiReq(baseUrl, 'POST', '/api/v1/appointments', {
          token: tokenA,
          body: {
            branchId: branchAId,
            patientId: patientA1Id,
            dentistId: dentistAId,
            chairId: chairAId,
            startTime: slot.start,
            endTime: slot.end,
            localDayOfWeek: slot.day,
            localStartHHMM: slot.sHHMM,
            localEndHHMM: slot.eHHMM,
            reason: 'اختبار عزل العيادات',
            ...override,
          },
        });
        assert.equal(res.status, 404, `Expected 404 for ${JSON.stringify(override)}, got ${res.status}`);
      }
    });

    await runCase('C7', 'BEHAVIOR', 'POST /encounters rejects foreign patientId/branchId/dentistId/chairId (404)', async () => {
      for (const body of [
        { patientId: patientBId },
        { patientId: patientA1Id, branchId: branchBId },
        { patientId: patientA1Id, dentistId: userBId },
        { patientId: patientA1Id, chairId: chairBId },
      ]) {
        const res = await apiReq(baseUrl, 'POST', '/api/v1/encounters', { token: tokenA, body });
        assert.equal(res.status, 404, `Expected 404 for ${JSON.stringify(body)}, got ${res.status}`);
      }
    });

    await runCase('C8', 'BEHAVIOR', 'POST /encounters/:id/notes rejects cross-encounter & foreign existingNoteId (404)', async () => {
      const nA2 = await apiReq(baseUrl, 'POST', `/api/v1/encounters/${encounterA2Id}/notes`, {
        token: tokenA,
        body: { content: 'ملاحظة الزيارة 2' },
      });
      assert.equal(nA2.status, 201);
      const rCrossEnc = await apiReq(baseUrl, 'POST', `/api/v1/encounters/${encounterA1Id}/notes`, {
        token: tokenA,
        body: { content: 'تعديل خاطئ', existingNoteId: nA2.data.note.id },
      });
      assert.equal(rCrossEnc.status, 404);
      const rForeign = await apiReq(baseUrl, 'POST', `/api/v1/encounters/${encounterA1Id}/notes`, {
        token: tokenA,
        body: { content: 'تعديل عابر للعيادات', existingNoteId: noteBId },
      });
      assert.equal(rForeign.status, 404);
    });

    await runCase('C9', 'BEHAVIOR', 'POST /procedure-templates rejects foreign materialId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/procedure-templates', {
        token: tokenA,
        body: {
          code: 'BAD-MAT-1',
          nameAr: 'قالب مرفوض',
          defaultPrice: '50.0000',
          materialsSpec: [{ materialId: materialBId, quantityBase: '1.0000', unitCode: 'g' }],
        },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C10', 'BEHAVIOR', 'POST /procedure-templates/:id/versions rejects foreign materialId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', `/api/v1/procedure-templates/${templateAId}/versions`, {
        token: tokenA,
        body: {
          defaultPrice: '120.0000',
          estimatedMinutes: 30,
          materialsSpec: [{ materialId: materialBId, quantityBase: '1.0000', unitCode: 'g' }],
        },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C11', 'BEHAVIOR', 'POST /treatment-plans rejects foreign patientId/dentistId/templateId (404)', async () => {
      for (const body of [
        { patientId: patientBId, title: 'خطة مرفوضة' },
        { patientId: patientA1Id, dentistId: userBId, title: 'خطة مرفوضة' },
        { patientId: patientA1Id, title: 'خطة مرفوضة', items: [{ templateId: templateBId }] },
      ]) {
        const res = await apiReq(baseUrl, 'POST', '/api/v1/treatment-plans', { token: tokenA, body });
        assert.equal(res.status, 404, `Expected 404 for ${JSON.stringify(body)}, got ${res.status}`);
      }
    });

    await runCase('C12', 'BEHAVIOR', 'POST /executions rejects cross-patient encounter/planItem and foreign dentist/chair (404)', async () => {
      const planP2 = await apiReq(baseUrl, 'POST', '/api/v1/treatment-plans', {
        token: tokenA,
        body: { patientId: patientA2Id, title: 'خطة المريضة 2', items: [{ templateId: templateAId }] },
      });
      assert.equal(planP2.status, 201);
      const [planItemP2] = await db
        .select()
        .from(treatmentPlanItems)
        .where(eq(treatmentPlanItems.planId, planP2.data.plan.id));
      assert.ok(planItemP2);

      for (const body of [
        { patientId: patientA1Id, encounterId: encounterA2Id, templateId: templateAId },
        { patientId: patientA1Id, encounterId: encounterA1Id, planItemId: planItemP2.id, templateId: templateAId },
        { patientId: patientA1Id, encounterId: encounterA1Id, dentistId: userBId, templateId: templateAId },
        { patientId: patientA1Id, encounterId: encounterA1Id, chairId: chairBId, templateId: templateAId },
      ]) {
        const res = await apiReq(baseUrl, 'POST', '/api/v1/executions', { token: tokenA, body });
        assert.equal(res.status, 404, `Expected 404 for ${JSON.stringify(body)}, got ${res.status}`);
      }
    });

    await runCase('C13', 'BEHAVIOR', 'POST /executions/:id/approve rejects foreign execution & foreign materialId (404)', async () => {
      const rExec = await apiReq(baseUrl, 'POST', `/api/v1/executions/${execBId}/approve`, {
        token: tokenA,
        headers: { 'Idempotency-Key': `c13-foreign-exec-${execBId}` },
        body: {},
      });
      assert.equal(rExec.status, 404);

      const exA = await apiReq(baseUrl, 'POST', '/api/v1/executions', {
        token: tokenA,
        body: { encounterId: encounterA1Id, patientId: patientA1Id, templateId: templateAId, agreedPrice: '40.0000', currencyCode: 'USD' },
      });
      assert.equal(exA.status, 201);
      const rMat = await apiReq(baseUrl, 'POST', `/api/v1/executions/${exA.data.execution.id}/approve`, {
        token: tokenA,
        headers: { 'Idempotency-Key': `c13-foreign-mat-${exA.data.execution.id}` },
        body: { materialsUsed: [{ materialId: materialBId, quantityBase: '1.0000' }] },
      });
      assert.equal(rMat.status, 404);
    });

    await runCase('C14', 'BEHAVIOR', 'POST /executions/:id/reserve rejects foreign materialId (404)', async () => {
      const exA = await apiReq(baseUrl, 'POST', '/api/v1/executions', {
        token: tokenA,
        body: { encounterId: encounterA1Id, patientId: patientA1Id, templateId: templateAId, agreedPrice: '40.0000', currencyCode: 'USD' },
      });
      assert.equal(exA.status, 201);
      const res = await apiReq(baseUrl, 'POST', `/api/v1/executions/${exA.data.execution.id}/reserve`, {
        token: tokenA,
        body: { materialsPlanned: [{ materialId: materialBId, quantityBase: '1.0000' }] },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C15', 'BEHAVIOR', 'POST /patients/:id/medical-history rejects foreign patientId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', `/api/v1/patients/${patientBId}/medical-history`, {
        token: tokenA,
        body: { summary: 'محاولة عابرة للعيادات' },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C16', 'BEHAVIOR', 'POST /patients/:id/medications rejects foreign patientId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', `/api/v1/patients/${patientBId}/medications`, {
        token: tokenA,
        body: { medicationName: 'Ibuprofen' },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C17', 'BEHAVIOR', 'POST /patients/:id/chart-procedure rejects foreign patientId & foreign templateId (404)', async () => {
      const rPat = await apiReq(baseUrl, 'POST', `/api/v1/patients/${patientBId}/chart-procedure`, {
        token: tokenA,
        body: { toothNumbers: ['16'], condition: 'filled', templateId: templateAId },
      });
      assert.equal(rPat.status, 404);
      const rTpl = await apiReq(baseUrl, 'POST', `/api/v1/patients/${patientA1Id}/chart-procedure`, {
        token: tokenA,
        body: { toothNumbers: ['16'], condition: 'filled', templateId: templateBId },
      });
      assert.equal(rTpl.status, 404);
    });

    await runCase('C18', 'BEHAVIOR', 'PATCH /patients/:id/notification-preferences rejects foreign patientId (404)', async () => {
      const res = await apiReq(baseUrl, 'PATCH', `/api/v1/patients/${patientBId}/notification-preferences`, {
        token: tokenA,
        body: { whatsappOptIn: true },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C19', 'BEHAVIOR', 'POST /purchase-invoices rejects foreign supplierId & materialId (404)', async () => {
      const rSup = await apiReq(baseUrl, 'POST', '/api/v1/purchase-invoices', {
        token: tokenA,
        body: {
          supplierId: supplierBId,
          invoiceNumber: 'PO-X-1',
          invoiceDate: '2026-01-01',
          currencyCode: 'USD',
          lines: [{ materialId: materialBId, packDescription: 'box', quantityPacks: '1', baseUnitsPerPack: '10', unitPricePerPack: '50', lotNumber: 'L1', expiryDate: '2030-01-01' }],
        },
      });
      assert.equal(rSup.status, 404);

      const supA = await apiReq(baseUrl, 'POST', '/api/v1/suppliers', {
        token: tokenA,
        body: { nameAr: 'مورد ألفا' },
      });
      assert.equal(supA.status, 201);
      const rMat = await apiReq(baseUrl, 'POST', '/api/v1/purchase-invoices', {
        token: tokenA,
        body: {
          supplierId: supA.data.supplier.id,
          invoiceNumber: 'PO-X-2',
          invoiceDate: '2026-01-01',
          currencyCode: 'USD',
          lines: [{ materialId: materialBId, packDescription: 'box', quantityPacks: '1', baseUnitsPerPack: '10', unitPricePerPack: '50', lotNumber: 'L1', expiryDate: '2030-01-01' }],
        },
      });
      assert.equal(rMat.status, 404);
    });

    await runCase('C20', 'BEHAVIOR', 'POST /goods-receipts/:id/approve rejects foreign goodsReceiptId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', `/api/v1/goods-receipts/${grBId}/approve`, { token: tokenA, body: {} });
      assert.equal(res.status, 404);
    });

    await runCase('C21', 'BEHAVIOR', 'POST /stock-movements/adjust & /return reject foreign lotId (404)', async () => {
      const rAdj = await apiReq(baseUrl, 'POST', '/api/v1/stock-movements/adjust', {
        token: tokenA,
        body: { lotId: lotBId, movementType: 'waste', quantityBase: '1', reason: 'test' },
      });
      assert.equal(rAdj.status, 404);
      const rRet = await apiReq(baseUrl, 'POST', '/api/v1/stock-movements/return', {
        token: tokenA,
        body: { lotId: lotBId, quantityBase: '1', reason: 'test' },
      });
      assert.equal(rRet.status, 404);
    });

    await runCase('C22', 'BEHAVIOR', 'POST /invoices rejects foreign patientId & foreign executionId (404)', async () => {
      const rPat = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientBId, executionIds: [execBId], currencyCode: 'USD' },
      });
      assert.equal(rPat.status, 404);
      const rExec = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execBId], currencyCode: 'USD' },
      });
      assert.equal(rExec.status, 404);
    });

    await runCase('C23', 'BEHAVIOR', 'POST /payments rejects foreign invoiceId & cashAccountId (404)', async () => {
      const rInv = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c23-foreign-inv' },
        body: { invoiceId: invoiceBId, cashAccountId: usdCashAccountAId, amount: '5.0000' },
      });
      assert.equal(rInv.status, 404);
      const rAcc = await apiReq(baseUrl, 'POST', '/api/v1/payments', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c23-foreign-acc' },
        body: { invoiceId: invoiceA1Id, cashAccountId: cashAccountBId, amount: '5.0000' },
      });
      assert.equal(rAcc.status, 404);
    });

    await runCase('C24', 'BEHAVIOR', 'POST /payments/multi rejects foreign invoiceId & cashAccountId (404)', async () => {
      const rInv = await apiReq(baseUrl, 'POST', '/api/v1/payments/multi', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c24-foreign-inv' },
        body: { invoiceId: invoiceBId, legs: [{ cashAccountId: usdCashAccountAId, amount: '5.0000' }] },
      });
      assert.equal(rInv.status, 404);
      const rAcc = await apiReq(baseUrl, 'POST', '/api/v1/payments/multi', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c24-foreign-acc' },
        body: { invoiceId: invoiceA1Id, legs: [{ cashAccountId: cashAccountBId, amount: '5.0000' }] },
      });
      assert.equal(rAcc.status, 404);
    });

    await runCase('C25', 'BEHAVIOR', 'POST /credit-notes rejects foreign invoiceId (404)', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/credit-notes', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c25-foreign-cn' },
        body: { invoiceId: invoiceBId, amount: '5.0000', reason: 'test' },
      });
      assert.equal(res.status, 404);
    });

    await runCase('C26', 'BEHAVIOR', 'POST /refunds rejects foreign invoiceId & cashAccountId (404)', async () => {
      const rInv = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c26-foreign-inv' },
        body: { invoiceId: invoiceBId, cashAccountId: usdCashAccountAId, amount: '5.0000', reason: 'test' },
      });
      assert.equal(rInv.status, 404);
      const rAcc = await apiReq(baseUrl, 'POST', '/api/v1/refunds', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c26-foreign-acc' },
        body: { invoiceId: invoiceA1Id, cashAccountId: cashAccountBId, amount: '5.0000', reason: 'test' },
      });
      assert.equal(rAcc.status, 404);
    });

    await runCase('C27', 'BEHAVIOR', 'POST /expenses, /cash-closings, /cash-closings/:id/approve reject foreign IDs (404)', async () => {
      const rExp = await apiReq(baseUrl, 'POST', '/api/v1/expenses', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'c27-foreign-exp' },
        body: { category: 'ops', description: 'test', cashAccountId: cashAccountBId, amount: '5.0000' },
      });
      assert.equal(rExp.status, 404);
      const rClose = await apiReq(baseUrl, 'POST', '/api/v1/cash-closings', {
        token: tokenA,
        body: { cashAccountId: cashAccountBId, actualCountedCash: '500.0000' },
      });
      assert.equal(rClose.status, 404);
      const rApprove = await apiReq(baseUrl, 'POST', `/api/v1/cash-closings/${cashClosingBId}/approve`, {
        token: tokenA,
        body: {},
      });
      assert.equal(rApprove.status, 404);
    });

    // -----------------------------------------------------------------------
    // PART E: IDEMPOTENCY-KEY ENFORCEMENT TESTS (IK1-IK6)
    // -----------------------------------------------------------------------
    await runCase('IK1', 'BEHAVIOR', 'Missing or blank Idempotency-Key returns 400 on all 5 money POST endpoints', async () => {
      const cases: Array<{ path: string; body: Record<string, unknown> }> = [
        { path: '/api/v1/payments', body: { invoiceId: invoiceA1Id, cashAccountId: usdCashAccountAId, amount: '5.0000' } },
        { path: '/api/v1/payments/multi', body: { invoiceId: invoiceA1Id, legs: [{ cashAccountId: usdCashAccountAId, amount: '5.0000' }] } },
        { path: '/api/v1/refunds', body: { invoiceId: invoiceA1Id, cashAccountId: usdCashAccountAId, amount: '5.0000', reason: 'missing key' } },
        { path: '/api/v1/credit-notes', body: { invoiceId: invoiceA1Id, amount: '5.0000', reason: 'missing key' } },
        { path: '/api/v1/expenses', body: { category: 'ops', description: 'missing key', cashAccountId: usdCashAccountAId, amount: '5.0000' } },
      ];
      for (const c of cases) {
        const missing = await apiReq(baseUrl, 'POST', c.path, { token: tokenA, body: c.body });
        assert.equal(missing.status, 400, `Expected 400 without header on ${c.path}, got ${missing.status}`);
        const blank = await apiReq(baseUrl, 'POST', c.path, {
          token: tokenA,
          headers: { 'Idempotency-Key': '   ' },
          body: c.body,
        });
        assert.equal(blank.status, 400, `Expected 400 with blank header on ${c.path}, got ${blank.status}`);
      }
    });

    await runCase('IK2', 'BEHAVIOR', 'Same Idempotency-Key + same body replays cached 201 without double-posting', async () => {
      await db.update(cashAccounts).set({ currentBalance: '2000.0000' }).where(eq(cashAccounts.id, usdCashAccountAId));
      const execId = await createApprovedExec(patientA1Id, encounterA1Id, '120.0000');
      const invRes = await apiReq(baseUrl, 'POST', '/api/v1/invoices', {
        token: tokenA,
        body: { patientId: patientA1Id, executionIds: [execId], currencyCode: 'USD' },
      });
      assert.equal(invRes.status, 201);
      const invId = invRes.data.invoice.id as string;

      // 1) payments
      const payBody = { invoiceId: invId, cashAccountId: usdCashAccountAId, amount: '30.0000', referenceNote: 'idem-pay' };
      const p1 = await apiReq(baseUrl, 'POST', '/api/v1/payments', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-pay' }, body: payBody });
      const p2 = await apiReq(baseUrl, 'POST', '/api/v1/payments', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-pay' }, body: payBody });
      assert.equal(p1.status, 201);
      assert.equal(p2.status, 201);
      assert.equal(p2.data.payment.id, p1.data.payment.id);

      // 2) payments/multi
      const mpBody = { invoiceId: invId, legs: [{ cashAccountId: usdCashAccountAId, amount: '20.0000' }] };
      const m1 = await apiReq(baseUrl, 'POST', '/api/v1/payments/multi', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-mpay' }, body: mpBody });
      const m2 = await apiReq(baseUrl, 'POST', '/api/v1/payments/multi', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-mpay' }, body: mpBody });
      assert.equal(m1.status, 201);
      assert.equal(m2.status, 201);
      assert.equal(m2.data.payments[0].id, m1.data.payments[0].id);

      // 3) credit-notes
      const cnBody = { invoiceId: invId, amount: '10.0000', reason: 'خصم إشعار' };
      const c1 = await apiReq(baseUrl, 'POST', '/api/v1/credit-notes', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-cn' }, body: cnBody });
      const c2 = await apiReq(baseUrl, 'POST', '/api/v1/credit-notes', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-cn' }, body: cnBody });
      assert.equal(c1.status, 201);
      assert.equal(c2.status, 201);
      assert.equal(c2.data.creditNote.id, c1.data.creditNote.id);

      // 4) refunds
      const refBody = { invoiceId: invId, cashAccountId: usdCashAccountAId, amount: '15.0000', reason: 'استرداد متكرر' };
      const r1 = await apiReq(baseUrl, 'POST', '/api/v1/refunds', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-ref' }, body: refBody });
      const r2 = await apiReq(baseUrl, 'POST', '/api/v1/refunds', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-ref' }, body: refBody });
      assert.equal(r1.status, 201);
      assert.equal(r2.status, 201);
      assert.equal(r2.data.refund.id, r1.data.refund.id);

      // 5) expenses
      const expBody = { category: 'utilities', description: 'كهرباء', cashAccountId: usdCashAccountAId, amount: '12.0000' };
      const e1 = await apiReq(baseUrl, 'POST', '/api/v1/expenses', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-exp' }, body: expBody });
      const e2 = await apiReq(baseUrl, 'POST', '/api/v1/expenses', { token: tokenA, headers: { 'Idempotency-Key': 'ik2-exp' }, body: expBody });
      assert.equal(e1.status, 201);
      assert.equal(e2.status, 201);
      assert.equal(e2.data.expense.id, e1.data.expense.id);

      // Verify exact balance: 2000 + 30 + 20 - 15 - 12 = 2023.0000 (NO doubles!)
      const [acc] = await db.select().from(cashAccounts).where(eq(cashAccounts.id, usdCashAccountAId));
      assert.equal(acc.currentBalance, '2023.0000', `Expected 2023.0000 with zero duplicates, got ${acc.currentBalance}`);
    });

    await runCase('IK3', 'BEHAVIOR', 'Same Idempotency-Key + different body returns 409 on all 5 money POST endpoints', async () => {
      const checks: Array<{ path: string; key: string; body: Record<string, unknown> }> = [
        { path: '/api/v1/payments', key: 'ik2-pay', body: { invoiceId: invoiceA1Id, cashAccountId: usdCashAccountAId, amount: '31.0000' } },
        { path: '/api/v1/payments/multi', key: 'ik2-mpay', body: { invoiceId: invoiceA1Id, legs: [{ cashAccountId: usdCashAccountAId, amount: '21.0000' }] } },
        { path: '/api/v1/credit-notes', key: 'ik2-cn', body: { invoiceId: invoiceA1Id, amount: '11.0000', reason: 'مختلف' } },
        { path: '/api/v1/refunds', key: 'ik2-ref', body: { invoiceId: invoiceA1Id, cashAccountId: usdCashAccountAId, amount: '16.0000', reason: 'مختلف' } },
        { path: '/api/v1/expenses', key: 'ik2-exp', body: { category: 'utilities', description: 'كهرباء', cashAccountId: usdCashAccountAId, amount: '99.0000' } },
      ];
      for (const c of checks) {
        const res = await apiReq(baseUrl, 'POST', c.path, {
          token: tokenA,
          headers: { 'Idempotency-Key': c.key },
          body: c.body,
        });
        assert.equal(res.status, 409, `Expected 409 on payload mismatch for ${c.path}, got ${res.status}`);
      }
    });

    await runCase('IK4', 'BEHAVIOR', 'Reusing Idempotency-Key on a different endpoint returns 409', async () => {
      const res = await apiReq(baseUrl, 'POST', '/api/v1/expenses', {
        token: tokenA,
        headers: { 'Idempotency-Key': 'ik2-pay' },
        body: { category: 'ops', description: 'cross-endpoint', cashAccountId: usdCashAccountAId, amount: '5.0000' },
      });
      assert.equal(res.status, 409, `Expected 409 reusing key across endpoints, got ${res.status}`);
    });

    await runCase('IK5', 'BEHAVIOR', 'DB enforces unique (clinic_id, key) per clinic while allowing same key in another clinic', async () => {
      const now = new Date().toISOString();
      // Same key in Clinic B must succeed
      sqlite
        .prepare(
          `INSERT INTO idempotency_keys (id, clinic_id, key, endpoint, request_hash, status_code, response_body, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run('ik5-b-row', clinicBId, 'ik2-pay', '/api/v1/payments', 'hash-b', 201, '{}', now);

      // Duplicate (clinic_id, key) in Clinic A must throw UNIQUE constraint error
      let threwUnique = false;
      try {
        sqlite
          .prepare(
            `INSERT INTO idempotency_keys (id, clinic_id, key, endpoint, request_hash, status_code, response_body, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run('ik5-a-dup', clinicAId, 'ik2-pay', '/api/v1/payments', 'hash-a2', 201, '{}', now);
      } catch (err) {
        threwUnique = err instanceof Error && /UNIQUE constraint failed/i.test(err.message);
      }
      assert.equal(threwUnique, true, 'Expected SQLite UNIQUE constraint error for duplicate (clinic_id, key)');
    });

    await runCase('IK6', 'BEHAVIOR', 'Safe migration is idempotent and enforces request_hash column + unique index', async () => {
      runMigrations();
      const cols = sqlite.prepare(`PRAGMA table_info(idempotency_keys)`).all() as Array<{ name: string }>;
      assert.ok(cols.some((c) => c.name === 'request_hash'), 'idempotency_keys must contain request_hash column');
      const indexes = sqlite.prepare(`PRAGMA index_list(idempotency_keys)`).all() as Array<{ name: string; unique: number }>;
      const uniq = indexes.find((idx) => idx.name === 'idempotency_clinic_key_idx');
      assert.ok(uniq && uniq.unique === 1, 'idempotency_clinic_key_idx must exist as a UNIQUE index');
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    safeCleanup();
  }

  const behaviorPassed = results.filter((r) => r.group === 'BEHAVIOR' && r.status === 'PASS').length;
  const behaviorTotal = results.filter((r) => r.group === 'BEHAVIOR').length;
  const exposurePassed = results.filter((r) => r.group === 'EXPOSURE' && r.status === 'PASS').length;
  const exposureFailed = results.filter((r) => r.group === 'EXPOSURE' && r.status === 'FAIL').length;
  const exposureTotal = results.filter((r) => r.group === 'EXPOSURE').length;

  console.log('\n--- PHASE 1 / FIX VERIFICATION SUMMARY ---');
  console.log(`Behavior & isolation tests passed: ${behaviorPassed}/${behaviorTotal}`);
  console.log(`Exposure tests passed (V1-V6c): ${exposurePassed}/${exposureTotal} (failing: ${exposureFailed})`);

  if (results.some((r) => r.status === 'FAIL')) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Phase 1 test runner crashed:', err);
  safeCleanup();
  process.exit(2);
});
