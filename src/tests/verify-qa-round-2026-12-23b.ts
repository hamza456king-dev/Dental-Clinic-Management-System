import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { eq } from 'drizzle-orm';
import {
  AUDIT_ACTION_LABELS,
  ENTITY_TYPE_LABELS,
  STATUS_LABELS,
  formatAuditActionLabel,
  formatAuditActor,
  formatAuditId,
  formatClinicDateTime,
  formatClinicMoney,
  formatEntityTypeLabel,
  formatStatusLabel,
  localizeApiError,
} from '../i18n/statusLabels.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { subDec } from '../lib/decimal.ts';
import { inferToothAnatomy } from '../lib/costEstimator.ts';

const HAS_ARABIC = /[\u0600-\u06FF]/;
const RAW_CODE = /\b[A-Z0-9]+_[A-Z0-9_]+\b|\b[a-z]+_[a-z_]+\b/;

async function reqJson(
  baseUrl: string,
  method: string,
  route: string,
  opts: { token?: string; headers?: Record<string, string>; body?: unknown } = {},
) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, body: json };
}

function asRec(v: unknown): Record<string, unknown> {
  assert.ok(v && typeof v === 'object' && !Array.isArray(v), 'Expected object');
  return v as Record<string, unknown>;
}

function asArr(v: unknown): Array<Record<string, unknown>> {
  assert.ok(Array.isArray(v), 'Expected array');
  return v as Array<Record<string, unknown>>;
}

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-qa-20261223b-'));
  process.env['DATA_DIR'] = tempDir;
  process.env['NODE_ENV'] = 'test';

  // 1) Label / Error / Copy Regression Scan
  const requiredStatuses = [
    'confirmed',
    'arrived',
    'in_chair',
    'completed',
    'draft',
    'invoiced',
    'approved',
    'active',
    'expired',
    'paid',
    'partially_paid',
  ];
  for (const s of requiredStatuses) {
    assert.ok(STATUS_LABELS[s], `Missing STATUS_LABELS entry: ${s}`);
    const ar = formatStatusLabel(s, 'ar');
    assert.ok(HAS_ARABIC.test(ar), `Status "${s}" Arabic label lacks Arabic chars: ${ar}`);
    assert.ok(!RAW_CODE.test(ar), `Status "${s}" Arabic label leaks raw code: ${ar}`);
  }
  assert.ok(ENTITY_TYPE_LABELS['procedure_execution']);
  assert.ok(HAS_ARABIC.test(formatEntityTypeLabel('ProcedureExecution', 'ar')));
  assert.ok(!formatEntityTypeLabel('ProcedureExecution', 'ar').includes('ProcedureExecution'));

  const requiredActions = [
    'DEMO_PATIENT_CREATED',
    'DEMO_EXECUTION_APPROVED',
    'DEMO_SANDBOX_INITIALIZED',
    'QA_TEST_CLINIC_RESET',
    'PROCEDURE_EXECUTION_APPROVED',
    'PROCEDURE_EXECUTION_REVERSED',
    'INVOICE_ISSUED',
    'PAYMENT_RECORDED',
  ];
  for (const a of requiredActions) {
    assert.ok(AUDIT_ACTION_LABELS[a], `Missing AUDIT_ACTION_LABELS entry: ${a}`);
    const ar = formatAuditActionLabel(a, 'ar');
    assert.ok(HAS_ARABIC.test(ar), `Action "${a}" Arabic label lacks Arabic chars: ${ar}`);
    assert.ok(!RAW_CODE.test(ar), `Action "${a}" Arabic label leaks raw code: ${ar}`);
  }

  for (const [key, entry] of Object.entries(STATUS_LABELS)) {
    assert.ok(HAS_ARABIC.test(entry.ar), `STATUS_LABELS[${key}].ar missing Arabic`);
  }
  for (const [key, entry] of Object.entries(AUDIT_ACTION_LABELS)) {
    assert.ok(HAS_ARABIC.test(entry.ar), `AUDIT_ACTION_LABELS[${key}].ar missing Arabic`);
  }

  const toothErrAr = localizeApiError('INVALID_TOOTH_NUMBER:bad tooth', 'ar');
  assert.ok(HAS_ARABIC.test(toothErrAr) && !toothErrAr.includes('INVALID_TOOTH_NUMBER'));
  assert.ok(!t('ar', 'planNotice').includes('ProcedureExecution'));

  // Scan key UI files for raw status/action/4-decimal money regressions
  const uiChecks: Array<[string, RegExp[]]> = [
    [
      'src/components/PatientFileView.tsx',
      [/\{ex\.status\}/, /\{plan\.status\}/, /\{inv\.status\}/],
    ],
    [
      'src/components/InventoryPurchasingView.tsx',
      [/\{l\.status\}/, /formatDecimalString\(l\.unitCostReporting,\s*4\)/],
    ],
    [
      'src/components/CostEstimatorView.tsx',
      [/\(\{ex\.status\}\)/],
    ],
  ];
  for (const [relPath, patterns] of uiChecks) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    for (const pat of patterns) {
      assert.ok(!pat.test(content), `Regression in ${relPath}: matched ${pat}`);
    }
  }
  console.log('PASS [1] Arabic label maps, errors, copy & UI leak regression scan');

  // 2) Audit ID, Actor & Asia/Kuwait Timezone
  const kuwaitStamp = formatClinicDateTime('2026-12-23T08:55:00.000Z', 'ar');
  assert.ok(kuwaitStamp.includes('2026-12-23 11:55'), `Expected 11:55 Asia/Kuwait, got ${kuwaitStamp}`);
  assert.ok(kuwaitStamp.includes('توقيت الكويت'), `Expected explicit timezone label, got ${kuwaitStamp}`);
  assert.equal(formatAuditId('demo-aud-0001', 1, true), 'DEMO-AUD-0001');
  const uuidAud = formatAuditId('123e4567-e89b-12d3-a456-426614174000', null, false);
  assert.ok(/^AUD-[0-9A-F]{8}$/.test(uuidAud), `Expected stable AUD-XXXXXXXX, got ${uuidAud}`);
  assert.equal(uuidAud, formatAuditId('123e4567-e89b-12d3-a456-426614174000', null, false));
  const actorLabel = formatAuditActor(
    {
      actorEmail: 'admin.demo@sandbox.local',
      actorName: 'Dr. Tareq',
      actorNameAr: 'د. طارق الشامي',
      actorRole: 'clinic_admin',
      isDemo: true,
    },
    'ar',
  );
  assert.ok(actorLabel.includes('د. طارق الشامي') && actorLabel.includes('مدير العيادة') && actorLabel.includes('تجريبي'));
  console.log(`PASS [2] Audit ID/actor/timezone — 08:55Z -> ${kuwaitStamp}, actor=${actorLabel}`);

  // 3) Money Formatting Consistency (2 decimals)
  assert.equal(formatMoney('55.0000', 'USD'), '$55.00');
  assert.equal(formatMoney('1234.5678', 'USD'), '$1,234.57');
  assert.equal(formatMoney('15000', 'SYP'), '15,000 SYP');
  assert.equal(formatClinicMoney('55.0000', 'USD'), '$55.00');
  console.log('PASS [3] Money formatting strictly 2 decimals for USD ($55.00)');

  // Boot isolated Express app with SQLite in tempDir
  const { runMigrations } = await import('../db/migrate.ts');
  const dbMod = await import('../db/index.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { clinics, lots, procedureTemplates } = await import('../db/schema.ts');
  const { isQaTestClinicEnabled, QA_TEST_CLINIC_ID } = await import('../services/qaTestClinic.ts');
  const { demoRouter } = await import('../routes/demo.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { costEstimatorRouter } = await import('../routes/costEstimator.ts');

  await runMigrations();

  const app = express();
  app.use(express.json());
  app.use('/api/v1', demoRouter);
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', costEstimatorRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    // 4) Seed a REAL clinic first to prove QA TEST clinic NEVER touches real clinic rows
    const realInit = await initializeFirstClinic({
      clinicName: 'Real Protected Clinic',
      clinicNameAr: 'عيادة حقيقية محمية',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '15000',
      adminFullName: 'Real Admin',
      adminFullNameAr: 'مدير حقيقي',
      username: 'real_admin',
      email: 'real@clinic.local',
      password: 'RealPassword#2026',
    });

    // Test production guard disables QA TEST clinic
    process.env['NODE_ENV'] = 'production';
    delete process.env['ALLOW_QA_TEST_CLINIC'];
    assert.equal(isQaTestClinicEnabled(), false);
    const prodBlocked = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(prodBlocked.status, 403);
    process.env['NODE_ENV'] = 'test';

    // Provision QA TEST clinic twice (create + reset) and verify real clinic is untouched
    const qa1 = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(qa1.status, 201);
    const qaPass = String(qa1.body['ephemeralPassword']);
    assert.ok(qaPass.length >= 10);
    const qa2 = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(qa2.status, 201);
    const qaPass2 = String(qa2.body['ephemeralPassword']);
    assert.notEqual(qaPass, qaPass2, 'Each reset must rotate ephemeral password');

    const [realStillExists] = await dbMod.db
      .select()
      .from(clinics)
      .where(eq(clinics.id, realInit.clinic.id))
      .limit(1);
    assert.ok(realStillExists && realStillExists.name === 'Real Protected Clinic');

    // Login as QA manager + QA receptionist
    const mgrLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPass2, rememberMe: true },
    });
    assert.equal(mgrLogin.status, 200);
    const mgrToken = String(mgrLogin.body['token']);

    const recLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_reception', password: qaPass2, rememberMe: false },
    });
    assert.equal(recLogin.status, 200);
    const recToken = String(recLogin.body['token']);

    // Verify reception RBAC denial inside QA TEST clinic
    const recFin = await reqJson(baseUrl, 'GET', '/finance', { token: recToken });
    assert.equal(recFin.status, 200);
    assert.equal(recFin.body['canManageFinance'], false);
    for (const acc of asArr(recFin.body['cashAccounts'])) {
      assert.equal(acc['currentBalance'], null);
    }
    assert.equal((await reqJson(baseUrl, 'GET', '/price-book', { token: recToken })).status, 403);
    assert.equal((await reqJson(baseUrl, 'GET', '/cost-estimates', { token: recToken })).status, 403);
    assert.equal(
      (await reqJson(baseUrl, 'POST', '/cash-closings', { token: recToken, body: { cashAccountId: 'x', closingDate: '2026-12-23', actualCountedCash: '0' } })).status,
      403,
    );
    assert.equal(
      (await reqJson(baseUrl, 'POST', '/refunds', { token: recToken, body: { invoiceId: 'x', cashAccountId: 'y', amount: '1', reason: 't' } })).status,
      403,
    );

    // Verify QA TEST expired-only lot refuses FEFO deduction with zero deduction
    const qaPatList = await reqJson(baseUrl, 'GET', '/patients', { token: mgrToken });
    const qaPatId = String(asArr(qaPatList.body['patients'])[0]['id']);
    const [qaTpl] = await dbMod.db
      .select()
      .from(procedureTemplates)
      .where(eq(procedureTemplates.clinicId, QA_TEST_CLINIC_ID))
      .limit(1);
    const qaEnc = await reqJson(baseUrl, 'POST', '/encounters', {
      token: mgrToken,
      body: { patientId: qaPatId, chiefComplaint: 'اختبار FEFO' },
    });
    const qaEncId = String(asRec(qaEnc.body['encounter'])['id']);
    const qaExec = await reqJson(baseUrl, 'POST', '/executions', {
      token: mgrToken,
      body: {
        encounterId: qaEncId,
        patientId: qaPatId,
        templateId: qaTpl.id,
        toothNumber: '27',
        durationMinutes: 30,
        agreedPrice: '55.00',
      },
    });
    assert.equal(qaExec.status, 201);
    const qaExecId = String(asRec(qaExec.body['execution'])['id']);
    const qaApproveExp = await reqJson(baseUrl, 'POST', `/executions/${qaExecId}/approve`, {
      token: mgrToken,
      body: {},
    });
    assert.equal(qaApproveExp.status, 409);
    const [qaLot] = await dbMod.db
      .select()
      .from(lots)
      .where(eq(lots.clinicId, QA_TEST_CLINIC_ID))
      .limit(1);
    assert.equal(qaLot.remainingBaseQty, '10.0000', 'Expired batch must NOT be deducted');
    console.log('PASS [4] Isolated preview-only QA TEST clinic, prod guard (403), real clinic untouched, RBAC & FEFO expired block verified');

    // 5) Re-verify Sandbox arithmetic, unique sequential audit IDs, double-click patient, tooth 999
    const sess = await reqJson(baseUrl, 'POST', '/demo/session', {});
    assert.equal(sess.status, 201);
    const demoToken = String(sess.body['demoToken']);
    const ov = await reqJson(baseUrl, 'GET', '/demo/overview', {
      headers: { 'X-Demo-Session': demoToken },
    });
    const sum = asRec(ov.body['summary']);
    assert.equal(String(sum['totalProductionUSD']), '14845.00');
    assert.equal(String(sum['totalCollectionsUSD']), '13497.50');
    assert.equal(String(sum['totalReceivablesUSD']), '1347.50');
    assert.equal(subDec(String(sum['totalProductionUSD']), String(sum['totalCollectionsUSD']), 2), '1347.50');

    // Double-click demo patient -> exactly one created, second returns 409
    const dp1 = await reqJson(baseUrl, 'POST', '/demo/actions/patient', {
      headers: { 'X-Demo-Session': demoToken },
      body: { fullNameAr: 'مريض تكرار اختبار', phone: '+96550009999' },
    });
    const dp2 = await reqJson(baseUrl, 'POST', '/demo/actions/patient', {
      headers: { 'X-Demo-Session': demoToken },
      body: { fullNameAr: 'مريض تكرار اختبار', phone: '+96550009999' },
    });
    assert.equal(dp1.status, 201);
    assert.equal(dp2.status, 409);

    // Tooth 999 rejected in sandbox, 27 inferred as upper second molar
    const badDemoTooth = await reqJson(baseUrl, 'POST', '/demo/actions/execution', {
      headers: { 'X-Demo-Session': demoToken },
      body: { toothNumber: '999' },
    });
    assert.equal(badDemoTooth.status, 400);
    assert.ok(String(badDemoTooth.body['error']).includes('INVALID_TOOTH_NUMBER'));
    const t27 = inferToothAnatomy('27');
    assert.equal(t27.valid, true);
    assert.equal(t27.arch, 'upper');
    assert.equal(t27.toothType, 'molar');

    // Audit IDs are unique & carry demo actor
    const ov2 = await reqJson(baseUrl, 'GET', '/demo/overview', {
      headers: { 'X-Demo-Session': demoToken },
    });
    const dLogs = asArr(ov2.body['auditLogs']);
    assert.equal(dLogs.length, 2);
    assert.notEqual(dLogs[0]['id'], dLogs[1]['id']);
    assert.equal(dLogs[0]['isDemo'], true);
    assert.ok(Boolean(dLogs[0]['actorNameAr']));
    console.log('PASS [5] Sandbox 14845.00 - 13497.50 = 1347.50, duplicate patient 409, tooth 999 400, unique demo audit IDs');

    // 6) Exact Cost Example check (41.90 + 25.00 + 2.90 + 27.00 + 9.68 = 106.48, suggested 177.47, profit 70.99, 40%)
    const setRes = await reqJson(baseUrl, 'PUT', '/cost-estimator/settings', {
      token: mgrToken,
      body: { defaultTargetMarginPct: '40', roundingStep: '0.01' },
    });
    assert.equal(setRes.status, 200);
    const estRes = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: mgrToken,
      body: {
        toothNumber: '27',
        includeRct: true,
        canalsCount: 4,
        sealerType: 'bioceramic',
        includeFilling: true,
        fillingSurfaces: 'MOD',
        crownType: 'zirconia',
        targetMarginPct: '40',
      },
    });
    assert.equal(estRes.status, 200);
    const e = asRec(estRes.body['estimate']);
    assert.equal(String(e['directMaterialsCost']), '41.90');
    assert.equal(String(e['labCost']), '25.00');
    assert.equal(String(e['consumablesCost']), '2.90');
    assert.equal(String(e['chairStaffCost']), '27.00');
    assert.equal(String(e['overheadCost']), '9.68');
    assert.equal(String(e['totalEstimatedCost']), '106.48');
    assert.equal(String(e['suggestedPatientPrice']), '177.47');
    assert.equal(String(e['estimatedProfit']), '70.99');
    assert.equal(String(e['estimatedMarginPct']), '40.0');
    console.log(
      `PASS [6] Cost example exact: ${e['directMaterialsCost']}+${e['labCost']}+${e['consumablesCost']}+${e['chairStaffCost']}+${e['overheadCost']}=${e['totalEstimatedCost']}, suggested=${e['suggestedPatientPrice']}, profit=${e['estimatedProfit']}, margin=${e['estimatedMarginPct']}%`,
    );

    // 7) Double-click real invoice creates exactly one (409 on duplicate)
    const qaLotValid = await dbMod.db.insert(lots).values({
      clinicId: QA_TEST_CLINIC_ID,
      branchId: 'qa-test-branch-main',
      locationId: 'qa-test-loc-main',
      materialId: qaLot.materialId,
      lotNumber: 'TEST-LOT-VALID-2029',
      expiryDate: '2029-12-31',
      initialBaseQty: '10.0000',
      remainingBaseQty: '10.0000',
      unitCostOriginal: '5.0000',
      currencyCode: 'USD',
      unitCostReporting: '5.0000',
      status: 'active',
    });
    assert.ok(qaLotValid);
    const qaApproveOk = await reqJson(baseUrl, 'POST', `/executions/${qaExecId}/approve`, {
      token: mgrToken,
      body: {},
    });
    assert.equal(qaApproveOk.status, 200);
    const inv1 = await reqJson(baseUrl, 'POST', '/invoices', {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'qa-inv-dup-1' },
      body: { patientId: qaPatId, executionIds: [qaExecId], currencyCode: 'USD' },
    });
    const inv2 = await reqJson(baseUrl, 'POST', '/invoices', {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'qa-inv-dup-2' },
      body: { patientId: qaPatId, executionIds: [qaExecId], currencyCode: 'USD' },
    });
    assert.equal(inv1.status, 201);
    assert.equal(inv2.status, 409);
    console.log('PASS [7] Double-click invoice creates exactly one (201 then 409)');

    console.log('\nALL QA FIX ROUND 2026-12-23B REGRESSION CHECKS PASSED (7/7).');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dbMod.sqlite.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('QA ROUND 2026-12-23B TEST FAILED:', err);
  process.exit(1);
});
