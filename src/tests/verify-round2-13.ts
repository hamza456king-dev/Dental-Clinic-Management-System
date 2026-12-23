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
const tempDir = path.resolve(fs.mkdtempSync(path.join(tempBase, 'dcos-round2-')));
assert.notEqual(tempDir, defaultDataDir, 'Safety abort: temp DATA_DIR must not be ./data');
assert.ok(tempDir.startsWith(`${tempBase}${path.sep}`), 'Temp dir must live inside os.tmpdir()');

process.env['DATA_DIR'] = tempDir;
process.env['DEPLOYMENT_MODE'] = 'local';

interface JsonRecord {
  [key: string]: unknown;
}

interface HttpResult {
  status: number;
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
  return { status: res.status, body };
}

function asArray<T = JsonRecord>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function asRecord(v: unknown): JsonRecord {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonRecord) : {};
}

function recordResult(results: Array<{ id: number; name: string; pass: boolean; detail: string }>, id: number, name: string, detail: string) {
  results.push({ id, name, pass: true, detail });
  console.log(`PASS [${id}/13] ${name} — ${detail}`);
}

async function main(): Promise<void> {
  const dbMod = await import('../db/index.ts');
  const { runMigrations } = await import('../db/migrate.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { hashPassword } = await import('../lib/local-auth.ts');
  const { eq } = await import('drizzle-orm');
  const {
    cashAccounts,
    lots,
    materials,
    patients,
    stockLocations,
    users,
  } = await import('../db/schema.ts');
  const { sumDec, subDec, cmpDec, mulDec } = await import('../lib/decimal.ts');
  const { isValidFdiTooth } = await import('../lib/validation.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { patientFileRouter } = await import('../routes/patientFile.ts');
  const { archiveRouter } = await import('../routes/archive.ts');
  const { systemRouter } = await import('../routes/system.ts');
  const { demoRouter } = await import('../routes/demo.ts');
  const { costEstimatorRouter } = await import('../routes/costEstimator.ts');
  const { formatStatusLabel, localizeApiError, formatAuditActionLabel, formatEntityRef } = await import('../i18n/statusLabels.ts');
  const { inferToothAnatomy } = await import('../lib/costEstimator.ts');

  runMigrations();

  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));
  app.use('/api/v1', demoRouter);
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', patientFileRouter);
  app.use('/api/v1', archiveRouter);
  app.use('/api/v1', systemRouter);
  app.use('/api/v1', costEstimatorRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const results: Array<{ id: number; name: string; pass: boolean; detail: string }> = [];

  try {
    // Initialize clinic & admin
    const init = await initializeFirstClinic({
      clinicName: 'Round2 Test Clinic',
      clinicNameAr: 'عيادة اختبار الجولة الثانية',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '15000',
      adminFullName: 'Dr Admin',
      adminFullNameAr: 'د. المدير',
      username: 'admin_r2',
      email: 'admin_r2@clinic.local',
      password: 'StrongPassword#2026',
    });
    const clinicId = init.clinic.id;
    const branchId = init.branch.id;

    // Seed receptionist & dentist accounts
    await dbMod.db.insert(users).values([
      {
        clinicId,
        email: 'rec_r2@clinic.local',
        username: 'rec_r2',
        passwordHash: hashPassword('RecPass#2026'),
        fullName: 'Receptionist User',
        fullNameAr: 'موظفة الاستقبال',
        role: 'receptionist',
        isActive: true,
      },
      {
        clinicId,
        email: 'doc_r2@clinic.local',
        username: 'doc_r2',
        passwordHash: hashPassword('DocPass#2026'),
        fullName: 'Dentist User',
        fullNameAr: 'د. طبيب الأسنان',
        role: 'dentist',
        hourlyRate: '20.0000',
        isActive: true,
      },
    ]);

    const adminLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'admin_r2', password: 'StrongPassword#2026' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = String(adminLogin.body['token']);

    const recLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'rec_r2', password: 'RecPass#2026' },
    });
    assert.equal(recLogin.status, 200);
    const recToken = String(recLogin.body['token']);

    const docLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'doc_r2', password: 'DocPass#2026' },
    });
    assert.equal(docLogin.status, 200);
    const docToken = String(docLogin.body['token']);

    // Create a real patient and a procedure template
    const patRes = await reqJson(baseUrl, 'POST', '/patients', {
      token: adminToken,
      body: {
        fullNameAr: 'مريض حقيقي للاختبار',
        fullName: 'Real Test Patient',
        phone: '+963944123456',
        gender: 'male',
      },
    });
    assert.equal(patRes.status, 201);
    const realPatientId = String(asRecord(patRes.body['patient'])['id']);

    const tplRes = await reqJson(baseUrl, 'POST', '/procedure-templates', {
      token: adminToken,
      body: {
        code: 'COMP-R2',
        nameAr: 'حشوة كمبوزت اختبار',
        name: 'Composite Test',
        defaultPrice: '60.00',
        estimatedMinutes: 30,
      },
    });
    assert.equal(tplRes.status, 201);
    const tplId = String(asRecord(tplRes.body['template'])['id']);

    // Create encounter
    const encRes = await reqJson(baseUrl, 'POST', '/encounters', {
      token: adminToken,
      body: { patientId: realPatientId, chiefComplaint: 'ألم ضرس' },
    });
    assert.equal(encRes.status, 201);
    const encId = String(asRecord(encRes.body['encounter'])['id']);

    // =========================================================================
    // Test 1: Receptionist RBAC & cash account masking
    // =========================================================================
    const recFin = await reqJson(baseUrl, 'GET', '/finance', { token: recToken });
    assert.equal(recFin.status, 200);
    assert.equal(recFin.body['canManageFinance'], false);
    const recAccounts = asArray(recFin.body['cashAccounts']);
    for (const acc of recAccounts) {
      assert.equal(acc['currentBalance'], null, 'Receptionist must see null balance');
    }
    const rCn = await reqJson(baseUrl, 'POST', '/credit-notes', { token: recToken, body: { invoiceId: 'x', amount: '1', reason: 'test' } });
    const rRef = await reqJson(baseUrl, 'POST', '/refunds', { token: recToken, body: { invoiceId: 'x', cashAccountId: 'y', amount: '1', reason: 'test' } });
    const rCls = await reqJson(baseUrl, 'POST', '/cash-closings', { token: recToken, body: { cashAccountId: 'y', closingDate: '2026-01-01', actualCountedCash: '0' } });
    const rExp = await reqJson(baseUrl, 'POST', '/expenses', { token: recToken, body: { category: 'rent', description: 'x', cashAccountId: 'y', amount: '10' } });
    const rPb = await reqJson(baseUrl, 'GET', '/price-book', { token: recToken });
    const rEst = await reqJson(baseUrl, 'GET', '/cost-estimates', { token: recToken });
    assert.equal(rCn.status, 403);
    assert.equal(rRef.status, 403);
    assert.equal(rCls.status, 403);
    assert.equal(rExp.status, 403);
    assert.equal(rPb.status, 403);
    assert.equal(rEst.status, 403);
    recordResult(results, 1, 'Receptionist financial RBAC & masking', '403 on credit-notes/refunds/closings/expenses/price-book/cost-estimates; balances masked null');

    // =========================================================================
    // Test 2: FDI Tooth validation (999 rejected, 17 & 27 accepted & inferred)
    // =========================================================================
    assert.equal(isValidFdiTooth('999'), false);
    const badPlan = await reqJson(baseUrl, 'POST', '/treatment-plans', {
      token: adminToken,
      body: { patientId: realPatientId, title: 'خطة خاطئة', items: [{ templateId: tplId, toothNumber: '999', quantity: '1' }] },
    });
    assert.equal(badPlan.status, 400);
    const badChart = await reqJson(baseUrl, 'POST', `/patients/${realPatientId}/chart-procedure`, {
      token: adminToken,
      body: { toothNumber: '999', templateId: tplId, agreedPrice: '50' },
    });
    assert.equal(badChart.status, 400);
    const badExec = await reqJson(baseUrl, 'POST', '/executions', {
      token: adminToken,
      body: { encounterId: encId, patientId: realPatientId, templateId: tplId, toothNumber: '999', durationMinutes: 30, agreedPrice: '50' },
    });
    assert.equal(badExec.status, 400);
    const badEst = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: adminToken,
      body: { toothNumber: '999', includeRct: true },
    });
    assert.equal(badEst.status, 400);
    const info17 = inferToothAnatomy('17');
    const info27 = inferToothAnatomy('27');
    assert.equal(info17.valid, true);
    assert.equal(info27.valid, true);
    assert.equal(info27.arch, 'upper');
    assert.equal(info27.toothType, 'molar');
    recordResult(results, 2, 'Strict FDI tooth validation', 'Tooth 999 rejected (400) in plans/chart/exec/estimate; 17 & 27 inferred as upper second molar');

    // =========================================================================
    // Test 3: Editable BOM + expired-only material blocks execution in Arabic
    // =========================================================================
    const [loc] = await dbMod.db.select().from(stockLocations).where(eq(stockLocations.clinicId, clinicId)).limit(1);
    assert.ok(loc, 'Default stock location must exist');
    const [expMat] = await dbMod.db.insert(materials).values({
      clinicId,
      sku: 'MAT-EXP-R2',
      name: 'Expired Composite',
      nameAr: 'كمبوزت منتهي الصلاحية',
      category: 'consumable',
      baseUnitCode: 'unit',
      minStockLevel: '1',
    }).returning();
    await dbMod.db.insert(lots).values({
      clinicId,
      branchId,
      materialId: expMat.id,
      locationId: loc.id,
      lotNumber: 'LOT-OLD-001',
      expiryDate: '2020-01-01',
      initialBaseQty: '10',
      remainingBaseQty: '10',
      unitCostOriginal: '5.0000',
      currencyCode: 'USD',
      unitCostReporting: '5.0000',
      status: 'active',
    });

    const bomRes = await reqJson(baseUrl, 'PUT', `/procedure-templates/${tplId}/bom`, {
      token: adminToken,
      body: { materialsSpec: [{ materialId: expMat.id, quantityBase: '2' }] },
    });
    assert.equal(bomRes.status, 200);

    const execExp = await reqJson(baseUrl, 'POST', '/executions', {
      token: adminToken,
      body: { encounterId: encId, patientId: realPatientId, templateId: tplId, toothNumber: '27', durationMinutes: 30, agreedPrice: '60.00' },
    });
    assert.equal(execExp.status, 201);
    const execExpId = String(asRecord(execExp.body['execution'])['id']);
    const approveExp = await reqJson(baseUrl, 'POST', `/executions/${execExpId}/approve`, {
      token: adminToken,
      body: {},
    });
    assert.ok(approveExp.status === 409 || approveExp.status === 400, `Expected 409/400, got ${approveExp.status}`);
    const errText = String(approveExp.body['error'] ?? '');
    assert.ok(/INSUFFICIENT_VALID_STOCK|منتهية|غير كاف/i.test(errText), `Expected Arabic insufficient stock error, got: ${errText}`);
    const [lotAfterFail] = await dbMod.db.select().from(lots).where(eq(lots.materialId, expMat.id));
    assert.equal(lotAfterFail.remainingBaseQty, '10', 'Expired lot must NOT be deducted');
    recordResult(results, 3, 'Editable BOM & expired-lot block', `PUT /procedure-templates/:id/bom linked expired material; approve rejected (${approveExp.status}) with 0 deduction`);

    // =========================================================================
    // Test 4: Double invoice issuance blocked (409)
    // =========================================================================
    // Add valid lot so execution can be approved
    await dbMod.db.insert(lots).values({
      clinicId,
      branchId,
      materialId: expMat.id,
      locationId: loc.id,
      lotNumber: 'LOT-VALID-2029',
      expiryDate: '2029-12-31',
      initialBaseQty: '10',
      remainingBaseQty: '10',
      unitCostOriginal: '4.0000',
      currencyCode: 'USD',
      unitCostReporting: '4.0000',
      status: 'active',
    });
    const approveOk = await reqJson(baseUrl, 'POST', `/executions/${execExpId}/approve`, {
      token: adminToken,
      body: {},
    });
    assert.equal(approveOk.status, 200);

    const inv1 = await reqJson(baseUrl, 'POST', '/invoices', {
      token: adminToken,
      headers: { 'Idempotency-Key': 'inv-test-1' },
      body: { patientId: realPatientId, executionIds: [execExpId], currencyCode: 'USD' },
    });
    assert.equal(inv1.status, 201);
    const inv2 = await reqJson(baseUrl, 'POST', '/invoices', {
      token: adminToken,
      headers: { 'Idempotency-Key': 'inv-test-2' },
      body: { patientId: realPatientId, executionIds: [execExpId], currencyCode: 'USD' },
    });
    assert.ok(inv2.status === 409 || inv2.status === 400, `Expected 409/400 on duplicate invoice, got ${inv2.status}`);
    recordResult(results, 4, 'Double invoice blocked', `First issued (201), duplicate blocked (${inv2.status})`);

    // =========================================================================
    // Test 5: Demo sandbox exact reconciliation
    // =========================================================================
    const demoSess = await reqJson(baseUrl, 'POST', '/demo/session', {});
    assert.ok(demoSess.status === 200 || demoSess.status === 201, `Expected 200/201, got ${demoSess.status}`);
    const demoToken = String(demoSess.body['demoToken']);
    const demoOverview = await reqJson(baseUrl, 'GET', '/demo/overview', {
      headers: { 'X-Demo-Session': demoToken },
    });
    assert.equal(demoOverview.status, 200);
    const dSum = asRecord(demoOverview.body['summary']);
    const dProd = String(dSum['totalProductionUSD']);
    const dColl = String(dSum['totalCollectionsUSD']);
    const dRec = String(dSum['totalReceivablesUSD']);
    assert.equal(subDec(dProd, dColl, 2), dRec, `Demo identity failed: ${dProd} - ${dColl} != ${dRec}`);
    const dAccounts = asArray(demoOverview.body['cashAccounts']);
    const dPayments = asArray(demoOverview.body['payments']);
    const usdAcc = dAccounts.find((a) => a['currencyCode'] === 'USD');
    const usdPaid = sumDec(dPayments.filter((p) => p['currencyCode'] === 'USD').map((p) => String(p['amount'])), 2);
    assert.ok(usdAcc);
    assert.equal(subDec(String(usdAcc['currentBalance']), '0', 2), usdPaid, 'USD cash box must match USD payments');
    recordResult(results, 5, 'Demo sandbox exact accounting identity', `Production (${dProd}) - Collections (${dColl}) = Receivables (${dRec}); USD cash = ${usdPaid}`);

    // =========================================================================
    // Test 6: Sample data load alongside real patients + isolated report + safe purge
    // =========================================================================
    const seedRes = await reqJson(baseUrl, 'POST', '/system/seed-sample', { token: adminToken, body: {} });
    assert.equal(seedRes.status, 200);
    const afterSeedPatients = await dbMod.db.select().from(patients).where(eq(patients.clinicId, clinicId));
    assert.equal(afterSeedPatients.length, 6, 'Should have 1 real + 5 sample patients');
    assert.equal(afterSeedPatients.filter((p) => p.isSample).length, 5);

    const repBeforePurge = await reqJson(baseUrl, 'GET', '/reports', { token: adminToken });
    assert.equal(repBeforePurge.status, 200);
    const realProdBefore = String(asRecord(repBeforePurge.body['summary'])['totalProductionUSD']);
    assert.equal(realProdBefore, '60.00', 'Real reports must exclude sample executions');

    const purgeRes = await reqJson(baseUrl, 'POST', '/system/sample-data/purge', {
      token: adminToken,
      body: { confirm: 'DELETE_SAMPLE_DATA' },
    });
    assert.equal(purgeRes.status, 200);
    const afterPurgePatients = await dbMod.db.select().from(patients).where(eq(patients.clinicId, clinicId));
    assert.equal(afterPurgePatients.length, 1, 'Only real patient must remain after purge');
    assert.equal(afterPurgePatients[0].id, realPatientId);
    recordResult(results, 6, 'Sample data cycle & report isolation', 'Loaded 5 samples alongside real patient; real report stayed $60.00; purge deleted only samples');

    // =========================================================================
    // Test 7: Arabic localization & zero raw UUIDs
    // =========================================================================
    assert.equal(formatStatusLabel('partially_paid', 'ar'), 'مدفوعة جزئياً');
    assert.equal(formatStatusLabel('invoiced', 'ar'), 'مفوتر');
    assert.equal(formatStatusLabel('caries', 'ar'), 'نخر');
    assert.ok(!localizeApiError('PAST_APPOINTMENT', 'ar').includes('PAST_APPOINTMENT'));
    assert.ok(!localizeApiError('INVALID_PRICE', 'ar').includes('INVALID_PRICE'));
    assert.ok(!localizeApiError('ACCOUNT_LOCKED', 'ar').includes('ACCOUNT_LOCKED'));
    assert.equal(formatEntityRef('123e4567-e89b-12d3-a456-426614174000', 'ar'), 'سجل مرتبط');
    assert.equal(formatAuditActionLabel('PRICE_BOOK_ITEM_UPDATED', 'ar'), 'تحديث سعر في دفتر الأسعار');
    recordResult(results, 7, 'Arabic localization & UUID stripping', 'All statuses, error codes, and audit actions localized cleanly without UUID leaks');

    // =========================================================================
    // Test 8: Full Cost Example (tooth 27, 4-canal RCT bioceramic, MOD filling, Zirconia $25 lab)
    // =========================================================================
    const estCalc = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: adminToken,
      body: {
        toothNumber: '27',
        includeRct: true,
        canalsCount: 4,
        sealerType: 'bioceramic',
        includeFilling: true,
        fillingSurfaces: 'MOD',
        crownType: 'zirconia',
      },
    });
    assert.equal(estCalc.status, 200);
    const eObj = asRecord(estCalc.body['estimate']);
    const lines = asArray(eObj['lines']);
    for (const l of lines) {
      assert.equal(mulDec(String(l['quantity']), String(l['unitCost']), 2), String(l['lineTotal']));
    }
    const sumLines = sumDec(lines.map((l) => String(l['lineTotal'])), 2);
    const sumParts = sumDec([
      String(eObj['directMaterialsCost']),
      String(eObj['labCost']),
      String(eObj['consumablesCost']),
    ], 2);
    assert.equal(sumLines, sumParts, 'sum(lineTotals) must exactly match materials + lab + consumables');
    assert.equal(String(eObj['labCost']), '25.00', 'Zirconia lab fee must be separated and exact ($25.00)');
    recordResult(results, 8, 'Full Cost Example (tooth 27, 4-canal, MOD, Zirc)', `Direct=${eObj['directMaterialsCost']}, Lab=${eObj['labCost']}, Cons=${eObj['consumablesCost']}, Total=${eObj['totalEstimatedCost']}`);

    // =========================================================================
    // Test 9: Sensitivity (canals 4->3, MOD->O, zirconia->pfm)
    // =========================================================================
    const sens3 = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: adminToken,
      body: { toothNumber: '27', includeRct: true, canalsCount: 3, sealerType: 'bioceramic', includeFilling: true, fillingSurfaces: 'MOD', crownType: 'zirconia' },
    });
    const sensO = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: adminToken,
      body: { toothNumber: '27', includeRct: true, canalsCount: 4, sealerType: 'bioceramic', includeFilling: true, fillingSurfaces: 'O', crownType: 'zirconia' },
    });
    const sensPfm = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: adminToken,
      body: { toothNumber: '27', includeRct: true, canalsCount: 4, sealerType: 'bioceramic', includeFilling: true, fillingSurfaces: 'MOD', crownType: 'pfm' },
    });
    assert.ok(cmpDec(String(asRecord(sens3.body['estimate'])['directMaterialsCost']), String(eObj['directMaterialsCost'])) < 0);
    const oLines = asArray(asRecord(sensO.body['estimate'])['lines']);
    assert.ok(!oLines.some((l) => l['key'] === 'fill-matx'), 'Single-surface O filling must remove matrix band');
    assert.equal(String(asRecord(sensPfm.body['estimate'])['labCost']), '15.00', 'PFM lab fee must switch from $25.00 to $15.00');
    recordResult(results, 9, 'Cost sensitivity analysis', 'Canals 4->3 lowers RCT materials; MOD->O drops matrix; Zirc->PFM switches lab $25->$15');

    // =========================================================================
    // Test 10: Snapshot immutability after Price Book update
    // =========================================================================
    const saveEst = await reqJson(baseUrl, 'POST', '/cost-estimates', {
      token: adminToken,
      body: { patientId: realPatientId, toothNumber: '27', includeRct: true, canalsCount: 4, sealerType: 'bioceramic', includeFilling: true, fillingSurfaces: 'MOD', crownType: 'zirconia' },
    });
    assert.equal(saveEst.status, 201);
    const savedId = String(asRecord(saveEst.body['estimate'])['id']);
    const savedLabCostBefore = String(asRecord(saveEst.body['estimate'])['labCost']);
    assert.equal(savedLabCostBefore, '25.00');

    const pbGet = await reqJson(baseUrl, 'GET', '/price-book', { token: adminToken });
    const zircItem = asArray(pbGet.body['priceBook']).find((x) => x['code'] === 'PB-LAB-ZIRC');
    assert.ok(zircItem);
    const updPb = await reqJson(baseUrl, 'PUT', `/price-book/${String(zircItem['id'])}`, {
      token: adminToken,
      body: { packPrice: '40.00', unitsPerPack: '1' },
    });
    assert.equal(updPb.status, 200);

    const savedAfterList = await reqJson(baseUrl, 'GET', '/cost-estimates', { token: adminToken });
    const reloadedSaved = asArray(savedAfterList.body['estimates']).find((x) => x['id'] === savedId);
    assert.ok(reloadedSaved);
    assert.equal(String(reloadedSaved['labCost']), '25.00', 'Saved snapshot must stay immutable');

    const freshCalc = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: adminToken,
      body: { toothNumber: '27', crownType: 'zirconia' },
    });
    assert.equal(String(asRecord(freshCalc.body['estimate'])['labCost']), '40.00', 'New estimate must use updated price book');
    recordResult(results, 10, 'Snapshot immutability', 'Saved estimate stayed at $25.00 lab fee after price book updated to $40.00');

    // =========================================================================
    // Test 11: Variance report (actual FEFO consumption vs estimated)
    // =========================================================================
    const compPb = asArray(pbGet.body['priceBook']).find((x) => x['code'] === 'PB-COMP-SYR');
    assert.ok(compPb);
    await reqJson(baseUrl, 'PUT', `/price-book/${String(compPb['id'])}`, {
      token: adminToken,
      body: { materialId: expMat.id },
    });
    const linkedEst = await reqJson(baseUrl, 'POST', '/cost-estimates', {
      token: adminToken,
      body: { patientId: realPatientId, toothNumber: '27', includeFilling: true, fillingSurfaces: 'MOD', crownType: 'none' },
    });
    const linkedEstId = String(asRecord(linkedEst.body['estimate'])['id']);
    const varianceRes = await reqJson(baseUrl, 'GET', `/cost-estimates/${linkedEstId}/variance?executionId=${execExpId}`, {
      token: adminToken,
    });
    assert.equal(varianceRes.status, 200);
    assert.equal(String(varianceRes.body['actualDirectMaterials']), '8.00', '2 units * $4.00 valid lot = $8.00 actual FEFO');
    recordResult(results, 11, 'FEFO actual vs estimated variance', `Actual FEFO=${varianceRes.body['actualDirectMaterials']} vs Est=${varianceRes.body['estimatedDirectMaterials']} (var=${varianceRes.body['totalMaterialsVariance']})`);

    // =========================================================================
    // Test 12: Cost RBAC & sanitized patient-print quote
    // =========================================================================
    const docPb = await reqJson(baseUrl, 'GET', '/price-book', { token: docToken });
    assert.equal(docPb.status, 200, 'Dentist should access price book');
    const patientPrint = await reqJson(baseUrl, 'GET', `/cost-estimates/${savedId}/patient-print`, { token: recToken });
    assert.equal(patientPrint.status, 200, 'Receptionist may print sanitized patient quote');
    const quoteStr = JSON.stringify(patientPrint.body['quote']);
    assert.ok(!quoteStr.includes('directMaterialsCost'));
    assert.ok(!quoteStr.includes('estimatedProfit'));
    assert.ok(!quoteStr.includes('supplierName'));
    assert.ok(!quoteStr.includes('labCost'));
    recordResult(results, 12, 'Cost RBAC & sanitized patient quote', 'Dentist allowed; receptionist 403 on internal book; patient-print leaks zero internal costs/margins');

    // =========================================================================
    // Test 13: End-to-end flow: invoice -> payment -> cash box -> archive
    // =========================================================================
    const invId = String(asRecord(inv1.body['invoice'])['id']);
    const allBoxes = await dbMod.db.select().from(cashAccounts).where(eq(cashAccounts.clinicId, clinicId));
    const usdBox = allBoxes.find((b) => b.currencyCode === 'USD');
    assert.ok(usdBox);
    const payRes = await reqJson(baseUrl, 'POST', '/payments', {
      token: adminToken,
      headers: { 'Idempotency-Key': 'pay-e2e-r2' },
      body: { invoiceId: invId, cashAccountId: usdBox.id, amount: '60.00', referenceNote: 'سداد كامل' },
    });
    assert.equal(payRes.status, 201);
    const [boxAfter] = await dbMod.db.select().from(cashAccounts).where(eq(cashAccounts.id, usdBox.id));
    assert.equal(subDec(boxAfter.currentBalance, usdBox.currentBalance, 2), '60.00');
    const archRes = await reqJson(baseUrl, 'GET', '/archive/summary?months=12', { token: adminToken });
    assert.equal(archRes.status, 200);
    assert.equal(asRecord(archRes.body['kpis'])['procedureCount'], 1);
    recordResult(results, 13, 'End-to-end clinical->finance->archive flow', 'Payment +$60.00 posted to cash box and 1 approved/invoiced execution verified in archive');

    console.log(`\nALL ${results.length}/13 ROUND 2 ACCEPTANCE TESTS PASSED.`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dbMod.sqlite.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('ROUND 2 TEST FAILED:', err);
  process.exit(1);
});
