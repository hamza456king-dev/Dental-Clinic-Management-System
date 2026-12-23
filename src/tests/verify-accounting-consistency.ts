/**
 * Focused Accounting & Rounding Consistency Regression Suite:
 * Verifies against an isolated temp SQLite database (os.tmpdir()):
 *  1) SYP -> USD purchase conversion (150,000 SYP / 15,000 = $10.00 exactly,
 *     zero silent $0.05 fee/bias, $1.00/unit across 10 units, unified FX in
 *     PO, lot, valuation report, invoice, and payment).
 *  2) Half-up rounding consistency before totals/profit subtraction:
 *     $33.33 - $11.01 = $22.32 (NEVER $22.33), M+L+E+O+D === totalActualCost,
 *     report KPIs & varianceBreakdown components match totals exactly.
 *  3) No >2-decimal USD leaks (e.g. 33.3330) in overpayment / credit-note / refund
 *     rejections or localizeApiError(ar/en), even when legacy DB rows carry 3+ decimals.
 *  4) Cost estimator parity: default example ($106.48 / $177.47 / $70.99 / 40.0%)
 *     AND fractional cases ($33.33 - $11.01 = $22.32).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-acct-consistency-'));
process.env.DATA_DIR = tmpDir;
process.env.NODE_ENV = 'test';
process.env.ALLOW_QA_TEST_CLINIC = '';

interface ApiResponse {
  status: number;
  headers: Headers;
  body: Record<string, unknown>;
}

async function req(
  baseUrl: string,
  method: string,
  route: string,
  opts: { token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DentalClinicOS',
    ...(opts.headers || {}),
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, headers: res.headers, body };
}

async function main() {
  const { runMigrations } = await import('../db/migrate.ts');
  runMigrations();

  const express = (await import('express')).default;
  const cookieParser = (await import('cookie-parser')).default;
  const { db } = await import('../db/index.ts');
  const { overheadPolicies, patientInvoices, users } = await import('../db/schema.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { costEstimatorRouter } = await import('../routes/costEstimator.ts');
  const { localizeApiError } = await import('../i18n/statusLabels.ts');
  const {
    ACCOUNTING_ROUNDING_POLICY,
    divDec,
    formatPlainCurrency,
    mulDec,
    normalizeCurrencyDb,
    roundCurrency,
    subDec,
    sumDec,
  } = await import('../lib/decimal.ts');
  const { calculateCostEstimate } = await import('../lib/costEstimator.ts');

  // Unit assertions on decimal rounding policy
  assert.equal(ACCOUNTING_ROUNDING_POLICY, 'half_up_currency_precision');
  assert.equal(roundCurrency('33.3333', 'USD'), '33.33');
  assert.equal(roundCurrency('11.0055', 'USD'), '11.01');
  assert.equal(roundCurrency('15000.4', 'SYP'), '15000');
  assert.equal(roundCurrency('15000.5', 'SYP'), '15001');
  assert.equal(normalizeCurrencyDb('33.3333', 'USD'), '33.3300');
  assert.equal(normalizeCurrencyDb('11.0055', 'USD'), '11.0100');
  assert.equal(formatPlainCurrency('33.3330', 'USD'), '33.33 USD');
  assert.equal(formatPlainCurrency('15000.0000', 'SYP'), '15000 SYP');

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', costEstimatorRouter);

  const server = app.listen(0);
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    // Provision isolated QA TEST clinic (USD reporting, SYP FX 15,000 SYP/USD)
    const qaRes = await req(baseUrl, 'POST', '/qa/test-clinic', { body: {} });
    assert.equal(qaRes.status, 201);
    const qaPass = String(qaRes.body['ephemeralPassword']);
    const loginRes = await req(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPass },
    });
    assert.equal(loginRes.status, 200);
    const token = String(loginRes.body['token']);

    // Load finance bootstrap to inspect cash accounts & FX rates
    const finBefore = await req(baseUrl, 'GET', '/finance', { token });
    assert.equal(finBefore.status, 200);
    const accounts = finBefore.body['cashAccounts'] as Array<Record<string, string>>;
    const usdAccount = accounts.find((a) => a['currencyCode'] === 'USD');
    const sypAccount = accounts.find((a) => a['currencyCode'] === 'SYP');
    assert.ok(usdAccount && sypAccount, 'USD and SYP cash accounts must exist');

    // Ensure 1 USD = 15,000 SYP active FX rate via API
    const fxRes = await req(baseUrl, 'POST', '/exchange-rates', {
      token,
      body: { fromCurrency: 'USD', toCurrency: 'SYP', rate: '15000' },
    });
    assert.equal(fxRes.status, 201);

    // -----------------------------------------------------------------------
    // 1) SYP -> USD Purchase Invoice (150,000 SYP for 10 units @ 15,000 SYP/$)
    //    Must equal $10.00 total and $1.00/unit with unified FX rate.
    // -----------------------------------------------------------------------
    const supRes = await req(baseUrl, 'POST', '/suppliers', {
      token,
      body: { name: 'TEST FX Supplier', nameAr: 'مورد اختبار الصرف', currencyCode: 'SYP' },
    });
    assert.equal(supRes.status, 201);
    const supplier = supRes.body['supplier'] as Record<string, string>;

    const matRes = await req(baseUrl, 'POST', '/materials', {
      token,
      body: {
        sku: 'TEST-SYP-01',
        name: 'Test Bonding Composite',
        nameAr: 'مادة اختبار بالليرة السورية',
        category: 'Restorative',
        baseUnitCode: 'unit',
        minStockLevel: '1',
      },
    });
    assert.equal(matRes.status, 201);
    const material = matRes.body['material'] as Record<string, string>;

    const poRes = await req(baseUrl, 'POST', '/purchase-invoices', {
      token,
      body: {
        supplierId: supplier['id'],
        invoiceNumber: 'PO-TEST-SYP-150K',
        invoiceDate: '2026-12-23',
        currencyCode: 'SYP',
        lines: [
          {
            materialId: material['id'],
            packDescription: 'Pack x 10',
            quantityPacks: '1',
            baseUnitsPerPack: '10',
            unitPricePerPack: '150000',
            lotNumber: 'LOT-SYP-150K',
            expiryDate: '2028-12-31',
          },
        ],
      },
    });
    assert.equal(poRes.status, 201);
    const po = poRes.body['po'] as Record<string, string>;
    const receipt = poRes.body['receipt'] as Record<string, string>;
    assert.equal(po['totalAmount'], '150000.0000');
    assert.equal(po['reportingTotal'], '10.0000', '150,000 SYP / 15,000 must be exact $10.00, NOT $10.05');
    assert.match(String(po['fxRateLabel']), /15,000\s*SYP/);

    const approveGr = await req(baseUrl, 'POST', `/goods-receipts/${receipt['id']}/approve`, { token, body: {} });
    assert.equal(approveGr.status, 200);
    const createdLots = approveGr.body['lots'] as Array<Record<string, string>>;
    assert.equal(createdLots.length, 1);
    assert.equal(createdLots[0]['unitCostOriginal'], '15000.000000');
    assert.equal(createdLots[0]['unitCostReporting'], '1.000000', 'Unit reporting cost must be $1.00 (10 units * $1.00 = $10.00)');

    // GET /inventory must expose consistent fxRateLabel on PO
    const invGet = await req(baseUrl, 'GET', '/inventory', { token });
    assert.equal(invGet.status, 200);
    const poList = invGet.body['purchaseInvoices'] as Array<Record<string, unknown>>;
    const fetchedPo = poList.find((p) => p['id'] === po['id']);
    assert.ok(fetchedPo);
    assert.equal(fetchedPo['reportingTotal'], '10.0000');
    assert.match(String(fetchedPo['fxRateLabel']), /15,000\s*SYP/);

    // -----------------------------------------------------------------------
    // 2) Rounding & Profit Consistency: $33.33 - $11.01 = $22.32 (NOT $22.33)
    // -----------------------------------------------------------------------
    const patRes = await req(baseUrl, 'POST', '/patients', {
      token,
      body: {
        fullName: 'TEST Accounting Patient',
        fullNameAr: 'مريض اختبار المحاسبة',
        phone: '555990011',
        gender: 'male',
      },
    });
    assert.equal(patRes.status, 201);
    const patient = patRes.body['patient'] as Record<string, string>;

    const encRes = await req(baseUrl, 'POST', '/encounters', {
      token,
      body: { patientId: patient['id'], chiefComplaint: 'TEST Rounding & FX check' },
    });
    assert.equal(encRes.status, 201);
    const encounter = encRes.body['encounter'] as Record<string, string>;

    const tplRes = await req(baseUrl, 'POST', '/procedure-templates', {
      token,
      body: {
        code: 'TEST-ACCT-PROC',
        name: 'Test Precision Procedure',
        nameAr: 'إجراء اختبار الدقة المحاسبية',
        category: 'Restorative',
        defaultPrice: '33.3333',
        currencyCode: 'USD',
        estimatedMinutes: 30,
        estimatedLaborCost: '0',
        estimatedExternalCost: '11.0055',
        estimatedOverheadCost: '0',
      },
    });
    assert.equal(tplRes.status, 201);
    const tpl = tplRes.body['template'] as Record<string, string>;

    const execRes = await req(baseUrl, 'POST', '/executions', {
      token,
      body: {
        encounterId: encounter['id'],
        patientId: patient['id'],
        templateId: tpl['id'],
        toothNumber: '11',
        durationMinutes: 30,
        agreedPrice: '33.3333',
        currencyCode: 'USD',
        externalLabCost: '11.0055',
      },
    });
    assert.equal(execRes.status, 201);
    const execution = execRes.body['execution'] as Record<string, string>;
    assert.equal(execution['agreedPrice'], '33.3300', 'USD execution agreedPrice normalized half-up to 2 decimals');
    assert.equal(execution['externalLabCost'], '11.0100', 'USD externalLabCost normalized half-up to 2 decimals');

    const mgrUserId = String((loginRes.body['user'] as Record<string, string>)['id']);
    const clinicId = String((loginRes.body['user'] as Record<string, string>)['clinicId']);
    // Configure dentist rate = 22.0110/hr -> 30 min = 11.0055 raw -> rounds half-up to 11.0100,
    // and disable clinic overhead policy so totalActualCost is strictly 11.0100.
    await db.update(users).set({ hourlyRate: '22.0110' }).where(eq(users.id, mgrUserId));
    await db.update(overheadPolicies).set({ isActive: false }).where(eq(overheadPolicies.clinicId, clinicId));

    const approveExec = await req(baseUrl, 'POST', `/executions/${execution['id']}/approve`, {
      token,
      headers: { 'Idempotency-Key': `approve-${execution['id']}` },
      body: { durationMinutes: 30, externalLabCost: '0', materialsUsed: [] },
    });
    assert.equal(approveExec.status, 200);
    const snapshot = approveExec.body['costSnapshot'] as Record<string, string>;
    assert.ok(snapshot, 'costSnapshot must be returned on approval');

    // Verify exact rounded component identity: sum(M+L+E+O+D) === totalActualCost & Price - Cost === Profit
    const componentSum = sumDec(
      [
        snapshot['materialsCost'],
        snapshot['laborCost'],
        snapshot['externalLabCost'],
        snapshot['overheadCost'],
        snapshot['depreciationCost'],
      ],
      4,
    );
    assert.equal(snapshot['netRevenue'], '33.3300');
    assert.equal(snapshot['laborCost'], '11.0100');
    assert.equal(snapshot['totalActualCost'], '11.0100');
    assert.equal(snapshot['profit'], '22.3200', '$33.33 - $11.01 must equal $22.32 (NEVER $22.33)');
    assert.equal(snapshot['marginPercent'], '66.97');
    assert.equal(componentSum, snapshot['totalActualCost'], 'M+L+E+O+D must sum strictly to totalActualCost');

    const dispRev = roundCurrency(snapshot['netRevenue'], 'USD');
    const dispCost = roundCurrency(snapshot['totalActualCost'], 'USD');
    const dispProfit = roundCurrency(snapshot['profit'], 'USD');
    assert.equal(subDec(dispRev, dispCost, 2), dispProfit, 'Displayed Price - Cost must equal Profit');
    assert.equal(dispCost, '11.01');
    assert.equal(dispProfit, '22.32');

    // Verify GET /reports preserves full financial parity
    const reportsRes = await req(baseUrl, 'GET', '/reports', { token });
    assert.equal(reportsRes.status, 200);
    const summary = reportsRes.body['summary'] as Record<string, string>;
    assert.equal(summary['totalInventoryValuationUSD'], '10.00', '10 units * $1.00 must value inventory at $10.00');
    assert.equal(
      subDec(String(summary['totalProductionUSD']), String(summary['totalActualCostUSD']), 2),
      String(summary['totalProfitUSD']),
    );
    const vb = reportsRes.body['varianceBreakdown'] as {
      components: Array<Record<string, string>>;
      total: Record<string, string>;
    };
    const vbActualSum = sumDec(
      vb.components.map((c) => c['actualUSD']),
      2,
    );
    assert.equal(vbActualSum, vb.total['actualUSD'], 'varianceBreakdown components must equal total.actualUSD');

    // -----------------------------------------------------------------------
    // 3) Unified FX on Patient Invoice + Payment & Zero 33.3330 Leaks
    // -----------------------------------------------------------------------
    const invRes = await req(baseUrl, 'POST', '/invoices', {
      token,
      body: { patientId: patient['id'], executionIds: [execution['id']] },
    });
    assert.equal(invRes.status, 201);
    const inv = invRes.body['invoice'] as Record<string, string>;
    assert.equal(inv['totalAmount'], '33.3300');
    assert.equal(inv['balanceDue'], '33.3300');

    // Attempt $100 overpayment -> error must contain 33.33 and NEVER 33.3330 or 3+ decimals
    const overPay1 = await req(baseUrl, 'POST', '/payments', {
      token,
      headers: { 'Idempotency-Key': 'overpay-single-100' },
      body: { invoiceId: inv['id'], cashAccountId: usdAccount['id'], amount: '100' },
    });
    assert.equal(overPay1.status, 400);
    const err1 = String(overPay1.body['error']);
    assert.match(err1, /33\.33/);
    assert.doesNotMatch(err1, /\d+\.\d{3,}/, 'Overpayment error must never leak 3+ decimal precision');
    const localizedAr1 = localizeApiError(err1, 'ar');
    assert.match(localizedAr1, /33\.33/);
    assert.doesNotMatch(localizedAr1, /\d+\.\d{3,}/);

    // Split payment $100 overpayment -> also zero >2 decimal leaks
    const overPayMulti = await req(baseUrl, 'POST', '/payments/multi', {
      token,
      headers: { 'Idempotency-Key': 'overpay-multi-100' },
      body: {
        invoiceId: inv['id'],
        legs: [{ cashAccountId: usdAccount['id'], amount: '100' }],
      },
    });
    assert.equal(overPayMulti.status, 400);
    const errMulti = String(overPayMulti.body['error']);
    assert.match(errMulti, /33\.33/);
    assert.doesNotMatch(errMulti, /\d+\.\d{3,}/);

    // Simulate a legacy invoice row carrying 33.3330 in DB and verify error + localizeApiError strip >2 decimals
    await db
      .update(patientInvoices)
      .set({ balanceDue: '33.3330', totalAmount: '33.3330' })
      .where(eq(patientInvoices.id, inv['id']));

    const overPayLegacy = await req(baseUrl, 'POST', '/payments', {
      token,
      headers: { 'Idempotency-Key': 'overpay-legacy-100' },
      body: { invoiceId: inv['id'], cashAccountId: usdAccount['id'], amount: '100' },
    });
    assert.equal(overPayLegacy.status, 400);
    const errLegacy = String(overPayLegacy.body['error']);
    assert.match(errLegacy, /33\.33/);
    assert.doesNotMatch(errLegacy, /33\.3330|\d+\.\d{3,}/, 'Legacy 33.3330 DB balance must format as 33.33 in rejection');

    // Excess credit note & localizeApiError legacy 4-decimal sanitization check
    const overCredit = await req(baseUrl, 'POST', '/credit-notes', {
      token,
      headers: { 'Idempotency-Key': 'overcredit-100' },
      body: { invoiceId: inv['id'], amount: '100', reason: 'TEST overcredit guard' },
    });
    assert.equal(overCredit.status, 400);
    assert.doesNotMatch(String(overCredit.body['error']), /\d+\.\d{3,}/);
    assert.doesNotMatch(localizeApiError('OVERPAYMENT:Paid amount exceeds balanceDue (33.3330 USD)', 'ar'), /33\.3330/);

    // Verify SYP payment uses canonical division by 15,000 SYP/$ cleanly ($1.00 = 15,000 SYP)
    const execSypTest = await req(baseUrl, 'POST', '/executions', {
      token,
      body: {
        encounterId: encounter['id'],
        patientId: patient['id'],
        templateId: tpl['id'],
        toothNumber: '12',
        durationMinutes: 30,
        agreedPrice: '1.00',
        currencyCode: 'USD',
        externalLabCost: '0',
      },
    });
    assert.equal(execSypTest.status, 201);
    const exec1UsdId = String((execSypTest.body['execution'] as Record<string, string>)['id']);
    const app1Usd = await req(baseUrl, 'POST', `/executions/${exec1UsdId}/approve`, {
      token,
      headers: { 'Idempotency-Key': `approve-${exec1UsdId}` },
      body: { durationMinutes: 30, externalLabCost: '0', materialsUsed: [] },
    });
    assert.equal(app1Usd.status, 200);
    const inv1UsdRes = await req(baseUrl, 'POST', '/invoices', {
      token,
      body: { patientId: patient['id'], executionIds: [exec1UsdId] },
    });
    assert.equal(inv1UsdRes.status, 201);
    const inv1Usd = inv1UsdRes.body['invoice'] as Record<string, string>;

    const pay15kSyp = await req(baseUrl, 'POST', '/payments', {
      token,
      headers: { 'Idempotency-Key': 'pay-15000-syp-for-1usd' },
      body: { invoiceId: inv1Usd['id'], cashAccountId: sypAccount['id'], amount: '15000' },
    });
    assert.equal(pay15kSyp.status, 201, `15,000 SYP must pay $1.00 invoice at 15,000 SYP/$, got: ${JSON.stringify(pay15kSyp.body)}`);
    const paidInv = pay15kSyp.body['invoice'] as Record<string, string>;
    const payRec = pay15kSyp.body['payment'] as Record<string, string>;
    assert.equal(payRec['amount'], '15000.0000');
    assert.equal(payRec['reportingAmount'], '1.0000', '15,000 SYP / 15,000 = $1.0000');
    assert.equal(paidInv['balanceDue'], '0.0000');
    assert.equal(paidInv['status'], 'paid');

    // -----------------------------------------------------------------------
    // 4) Cost Estimator Parity ($106.48 / $177.47 / $70.99 / 40.0% + fractional)
    // -----------------------------------------------------------------------
    await req(baseUrl, 'PUT', '/cost-estimator/settings', {
      token,
      body: {
        chairCostPerHour: '27.00',
        includeChairTime: true,
        includeStaffTime: false,
        overheadMode: 'fixed',
        overheadValue: '9.68',
        defaultTargetMarginPct: '40',
        roundingStep: '1.0000',
      },
    });
    const exactLines = [
      { key: 'm1', priceBookItemId: null, materialId: null, section: 'material', procedureGroup: 'rct', name: 'Materials', nameAr: 'مواد', unit: 'u', quantity: '1', unitCost: '41.90', originalUnitCost: '41.90', currencyCode: 'USD', isManualOverride: true },
      { key: 'l1', priceBookItemId: null, materialId: null, section: 'lab', procedureGroup: 'zirconia_crown', name: 'Lab', nameAr: 'مخبر', unit: 'u', quantity: '1', unitCost: '25.00', originalUnitCost: '25.00', currencyCode: 'USD', isManualOverride: true },
      { key: 'c1', priceBookItemId: null, materialId: null, section: 'consumable', procedureGroup: 'custom', name: 'Consumables', nameAr: 'مستهلكات', unit: 'u', quantity: '1', unitCost: '2.90', originalUnitCost: '2.90', currencyCode: 'USD', isManualOverride: true },
    ];
    const seededEstimateRes = await req(baseUrl, 'POST', '/cost-estimates/calculate', {
      token,
      body: {
        toothNumber: '36',
        includeRct: true,
        includeFilling: true,
        crownType: 'zirconia',
        canalsCount: 3,
        sealerType: 'bioceramic',
        fillingSurfaces: 'MOD',
        chairMinutes: 60,
        manualLinesOverride: exactLines,
        targetMarginPct: '40',
      },
    });
    assert.equal(seededEstimateRes.status, 200);
    const seededEstimate = seededEstimateRes.body['estimate'] as Record<string, string>;
    const componentsTotal = sumDec(
      [
        seededEstimate['directMaterialsCost'],
        seededEstimate['labCost'],
        seededEstimate['consumablesCost'],
        seededEstimate['chairStaffCost'],
        seededEstimate['overheadCost'],
      ],
      2,
    );
    assert.equal(componentsTotal, '106.48');
    assert.equal(seededEstimate['totalEstimatedCost'], '106.48');
    assert.equal(seededEstimate['suggestedPatientPrice'], '177.47');
    assert.equal(seededEstimate['estimatedProfit'], '70.99');
    assert.equal(seededEstimate['estimatedMarginPct'], '40.0');

    const fractionalEstimate = calculateCostEstimate({
      toothNumber: '11',
      canalsCount: 1,
      sealerType: 'zoe',
      includeRct: false,
      includeFilling: false,
      fillingSurfaces: 'O',
      crownType: 'none',
      chairMinutes: 0,
      approvedPatientPrice: '33.33',
      currencyCode: 'USD',
      settings: {
        chairCostPerHour: '0',
        dentistCostPerHour: '0',
        assistantCostPerHour: '0',
        includeChairTime: false,
        includeStaffTime: false,
        overheadMode: 'none',
        overheadValue: '0',
        defaultTargetMarginPct: '40',
        roundingStep: '0.01',
      },
      priceBook: [],
      manualLinesOverride: [
        {
          key: 'lab-frac',
          section: 'lab',
          procedureGroup: 'custom',
          name: 'Fractional Lab',
          nameAr: 'مخبر تجريبي',
          unit: 'unit',
          quantity: '1',
          unitCost: '11.0055',
          originalUnitCost: '11.0055',
          currencyCode: 'USD',
          isManualOverride: true,
        },
      ],
    });
    assert.equal(fractionalEstimate.totalEstimatedCost, '11.01');
    assert.equal(fractionalEstimate.estimatedProfit, '22.32', 'Estimator must compute 33.33 - 11.01 = 22.32');
    assert.equal(
      mulDec(divDec(fractionalEstimate.estimatedProfit, fractionalEstimate.approvedPatientPrice, 6), '100', 1),
      fractionalEstimate.estimatedMarginPct,
    );

    console.log('verify-accounting-consistency: PASS (all 4 scenarios verified cleanly)');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('verify-accounting-consistency: FAIL', err);
  process.exit(1);
});
