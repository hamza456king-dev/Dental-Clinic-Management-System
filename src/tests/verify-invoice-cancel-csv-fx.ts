/**
 * Focused Acceptance Regression Suite:
 *  1) Safe, Audited Invoice Cancellation Flow:
 *     - Invoice $33.33, paid $20.00, due $13.33, cashbox $20.00, inventory 9/10.
 *     - Attempting POST /invoices/:id/cancel while paid > 0 is rejected (409) with 2-decimal
 *       Arabic message requesting refund/settlement first, and leaves all 4 balances + inventory untouched.
 *     - After refunding $20.00 (cashbox $0.00), cancelling once succeeds: invoice becomes 'void' («ملغاة»),
 *       balanceDue '0.0000', inventory remains 9/10 (no silent FEFO reversal), audit log records INVOICE_CANCELLED.
 *     - Second cancel attempt (different Idempotency-Key) returns 409, and double-click replay (same Idempotency-Key)
 *       creates zero duplicate audit entries. Receptionist role remains blocked (403).
 *  2) Archive CSV Export Arabic Status Localization:
 *     - Preserves UTF-8 BOM (\uFEFF), Arabic 12-column header structure, 2-decimal reportingPrice (33.33),
 *       and localizes invoiced->مفوتر, approved->معتمد, draft->مسودة, cancelled->ملغى, void->ملغاة,
 *       paid->مدفوعة بالكامل, partially_paid->مدفوعة جزئياً with zero raw English status leaks.
 *  3) FX Rate Display & Fractional Rate Support:
 *     - 15000.000000 renders as 15,000 (no trailing zeros).
 *     - 15250.500000 accepts and displays 15,250.5 cleanly without rounding away fractional digits.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-inv-cancel-csv-fx-'));
process.env.DATA_DIR = tmpDir;
process.env.NODE_ENV = 'test';
process.env.ALLOW_QA_TEST_CLINIC = '';

interface ApiResponse {
  status: number;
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
  return { status: res.status, body };
}

async function main() {
  const { runMigrations } = await import('../db/migrate.ts');
  runMigrations();

  const express = (await import('express')).default;
  const cookieParser = (await import('cookie-parser')).default;
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { archiveRouter } = await import('../routes/archive.ts');
  const { systemRouter } = await import('../routes/system.ts');
  const { formatFxRateDisplay, roundCurrency } = await import('../lib/decimal.ts');
  const { formatAuditActionLabel, formatStatusLabel, localizeApiError } = await import('../i18n/statusLabels.ts');
  const { buildArchiveCasesCsv } = await import('../components/ArchiveAnalyticsView.tsx');

  // Unit assertions for FX rate formatter
  assert.equal(formatFxRateDisplay('15000.000000'), '15,000');
  assert.equal(formatFxRateDisplay('15000'), '15,000');
  assert.equal(formatFxRateDisplay('15250.500000'), '15,250.5');
  assert.equal(formatFxRateDisplay('15000.125000'), '15,000.125');

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', archiveRouter);
  app.use('/api/v1', systemRouter);

  const server = app.listen(0);
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    // Provision isolated QA TEST clinic & log in as manager + receptionist
    const qaRes = await req(baseUrl, 'POST', '/qa/test-clinic', { body: {} });
    assert.equal(qaRes.status, 201);
    const qaPass = String(qaRes.body['ephemeralPassword']);

    const mgrLogin = await req(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPass },
    });
    assert.equal(mgrLogin.status, 200);
    const mgrToken = String(mgrLogin.body['token']);

    const recLogin = await req(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_reception', password: qaPass },
    });
    assert.equal(recLogin.status, 200);
    const recToken = String(recLogin.body['token']);

    // Verify FX rate formatting via FinanceFxView UI source & POST /exchange-rates
    const fxViewSrc = fs.readFileSync('src/components/FinanceFxView.tsx', 'utf8');
    assert.ok(fxViewSrc.includes('formatFxRateDisplay(activeUsdSypRate)'), 'FX input/badge must format 15,000 without trailing zeros');
    assert.ok(fxViewSrc.includes('إلغاء فاتورة'), 'FinanceFxView must expose cancel invoice action');

    // Test fractional rate update (15,250.5) and back to 15,000
    const fxFracRes = await req(baseUrl, 'POST', '/exchange-rates', {
      token: mgrToken,
      body: { fromCurrency: 'USD', toCurrency: 'SYP', rate: '15,250.5' },
    });
    assert.equal(fxFracRes.status, 201);
    const fracRateRow = fxFracRes.body['exchangeRate'] as Record<string, string>;
    assert.equal(fracRateRow['rate'], '15250.5');
    assert.equal(formatFxRateDisplay(fracRateRow['rate']), '15,250.5');

    const fxRestoreRes = await req(baseUrl, 'POST', '/exchange-rates', {
      token: mgrToken,
      body: { fromCurrency: 'USD', toCurrency: 'SYP', rate: '15000' },
    });
    assert.equal(fxRestoreRes.status, 201);

    // -----------------------------------------------------------------------
    // Setup 10 units of TEST material, approve 1 execution consuming 1 unit (9/10),
    // issue invoice $33.33, pay $20.00 (remaining $13.33, cashbox $20.00)
    // -----------------------------------------------------------------------
    const finInit = await req(baseUrl, 'GET', '/finance', { token: mgrToken });
    assert.equal(finInit.status, 200);
    const accounts = finInit.body['cashAccounts'] as Array<Record<string, string>>;
    const usdAccount = accounts.find((a) => a['currencyCode'] === 'USD');
    assert.ok(usdAccount);
    const initialCash = String(usdAccount['currentBalance']);

    const supRes = await req(baseUrl, 'POST', '/suppliers', {
      token: mgrToken,
      body: { name: 'TEST Cancel Flow Supplier', nameAr: 'مورد اختبار الإلغاء', currencyCode: 'USD' },
    });
    assert.equal(supRes.status, 201);
    const supplier = supRes.body['supplier'] as Record<string, string>;

    const matRes = await req(baseUrl, 'POST', '/materials', {
      token: mgrToken,
      body: {
        sku: 'TEST-INV-CANCEL-10',
        name: 'Test 10-Unit Composite',
        nameAr: 'مادة اختبار عشر وحدات',
        category: 'Restorative',
        baseUnitCode: 'unit',
        minStockLevel: '1',
      },
    });
    assert.equal(matRes.status, 201);
    const material = matRes.body['material'] as Record<string, string>;

    const poRes = await req(baseUrl, 'POST', '/purchase-invoices', {
      token: mgrToken,
      body: {
        supplierId: supplier['id'],
        invoiceNumber: 'PO-TEST-CANCEL-10',
        invoiceDate: '2026-12-23',
        currencyCode: 'USD',
        lines: [
          {
            materialId: material['id'],
            packDescription: 'Box x 10',
            quantityPacks: '1',
            baseUnitsPerPack: '10',
            unitPricePerPack: '10.00',
            lotNumber: 'LOT-CANCEL-10',
            expiryDate: '2029-12-31',
          },
        ],
      },
    });
    assert.equal(poRes.status, 201);
    const receipt = poRes.body['receipt'] as Record<string, string>;
    const grApprove = await req(baseUrl, 'POST', `/goods-receipts/${receipt['id']}/approve`, {
      token: mgrToken,
      body: {},
    });
    assert.equal(grApprove.status, 200);

    const patRes = await req(baseUrl, 'POST', '/patients', {
      token: mgrToken,
      body: {
        fullName: 'TEST Void Patient',
        fullNameAr: 'مريض اختبار إلغاء الفاتورة',
        phone: '555881122',
        gender: 'female',
      },
    });
    assert.equal(patRes.status, 201);
    const patient = patRes.body['patient'] as Record<string, string>;

    const encRes = await req(baseUrl, 'POST', '/encounters', {
      token: mgrToken,
      body: { patientId: patient['id'], chiefComplaint: 'TEST Void Workflow' },
    });
    assert.equal(encRes.status, 201);
    const encounter = encRes.body['encounter'] as Record<string, string>;

    const tplRes = await req(baseUrl, 'POST', '/procedure-templates', {
      token: mgrToken,
      body: {
        code: 'TEST-VOID-PROC',
        name: 'Test Restorative Filling',
        nameAr: 'حشوة اختبار الإلغاء',
        category: 'restorative',
        defaultPrice: '33.33',
        currencyCode: 'USD',
        estimatedMinutes: 30,
      },
    });
    assert.equal(tplRes.status, 201);
    const tpl = tplRes.body['template'] as Record<string, string>;

    const execRes = await req(baseUrl, 'POST', '/executions', {
      token: mgrToken,
      body: {
        encounterId: encounter['id'],
        patientId: patient['id'],
        templateId: tpl['id'],
        toothNumber: '16',
        durationMinutes: 30,
        agreedPrice: '33.33',
        currencyCode: 'USD',
      },
    });
    assert.equal(execRes.status, 201);
    const exec = execRes.body['execution'] as Record<string, string>;

    const appExec = await req(baseUrl, 'POST', `/executions/${exec['id']}/approve`, {
      token: mgrToken,
      headers: { 'Idempotency-Key': `approve-${exec['id']}` },
      body: { materialsUsed: [{ materialId: material['id'], quantityBase: '1' }] },
    });
    assert.equal(appExec.status, 200);

    // Check stock is now 9.0000 / 10
    const invBefore = await req(baseUrl, 'GET', '/inventory', { token: mgrToken });
    const matRowBefore = (invBefore.body['materials'] as Array<Record<string, string>>).find((m) => m['id'] === material['id']);
    assert.ok(matRowBefore);
    assert.equal(roundCurrency(matRowBefore['availableValidQty'], 'USD'), '9.00');

    // Issue invoice $33.33
    const issueRes = await req(baseUrl, 'POST', '/invoices', {
      token: mgrToken,
      body: { patientId: patient['id'], executionIds: [exec['id']] },
    });
    assert.equal(issueRes.status, 201);
    const invoice = issueRes.body['invoice'] as Record<string, string>;
    assert.equal(invoice['totalAmount'], '33.3300');
    assert.equal(invoice['balanceDue'], '33.3300');

    // Pay $20.00
    const payRes = await req(baseUrl, 'POST', '/payments', {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'pay-20-before-void' },
      body: { invoiceId: invoice['id'], cashAccountId: usdAccount['id'], amount: '20.00' },
    });
    assert.equal(payRes.status, 201);
    const paidInv = payRes.body['invoice'] as Record<string, string>;
    assert.equal(paidInv['paidAmount'], '20.0000');
    assert.equal(paidInv['balanceDue'], '13.3300');

    // Verify cashbox increased by +20.00
    const finPaid = await req(baseUrl, 'GET', '/finance', { token: mgrToken });
    const usdAfterPay = (finPaid.body['cashAccounts'] as Array<Record<string, string>>).find((a) => a['id'] === usdAccount['id']);
    assert.ok(usdAfterPay);
    const cashAfterPay = String(usdAfterPay['currentBalance']);
    assert.equal(roundCurrency(Number(cashAfterPay) - Number(initialCash), 'USD'), '20.00');

    // Receptionist MUST remain blocked (403) from cancelling invoices
    const recCancelAttempt = await req(baseUrl, 'POST', `/invoices/${invoice['id']}/cancel`, {
      token: recToken,
      headers: { 'Idempotency-Key': 'rec-cancel-forbidden' },
      body: { reason: 'Unauthorized attempt' },
    });
    assert.equal(recCancelAttempt.status, 403, 'Receptionist must not be allowed to cancel invoices');

    // Attempt cancelling while paid ($20.00) > 0 -> MUST BE REJECTED (409) & leave all 4 numbers + stock 9/10 intact!
    const blockedCancel = await req(baseUrl, 'POST', `/invoices/${invoice['id']}/cancel`, {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'cancel-while-paid-20' },
      body: { reason: 'Attempt cancel before refund' },
    });
    assert.equal(blockedCancel.status, 409);
    const blockedMsg = localizeApiError(String(blockedCancel.body['error']), 'ar');
    assert.match(blockedMsg, /20\.00/);
    assert.match(blockedMsg, /33\.33/);
    assert.match(blockedMsg, /13\.33/);
    assert.match(blockedMsg, /استرداد/);
    assert.doesNotMatch(blockedMsg, /\d+\.\d{3,}/);

    const finAfterBlocked = await req(baseUrl, 'GET', '/finance', { token: mgrToken });
    const invAfterBlocked = (finAfterBlocked.body['invoices'] as Array<Record<string, string>>).find((i) => i['id'] === invoice['id']);
    const accAfterBlocked = (finAfterBlocked.body['cashAccounts'] as Array<Record<string, string>>).find((a) => a['id'] === usdAccount['id']);
    assert.ok(invAfterBlocked && accAfterBlocked);
    assert.equal(invAfterBlocked['paidAmount'], '20.0000');
    assert.equal(invAfterBlocked['balanceDue'], '13.3300');
    assert.equal(accAfterBlocked['currentBalance'], cashAfterPay);

    const invCheckBlocked = await req(baseUrl, 'GET', '/inventory', { token: mgrToken });
    const matAfterBlocked = (invCheckBlocked.body['materials'] as Array<Record<string, string>>).find((m) => m['id'] === material['id']);
    assert.equal(roundCurrency(matAfterBlocked!['availableValidQty'], 'USD'), '9.00');

    // Refund $20.00 -> cashbox drops back by 20.00, paidAmount = 0.0000
    const refundRes = await req(baseUrl, 'POST', '/refunds', {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'refund-20-before-void' },
      body: {
        invoiceId: invoice['id'],
        cashAccountId: usdAccount['id'],
        amount: '20.00',
        reason: 'استرداد نقدي تمهيداً لإلغاء الفاتورة',
      },
    });
    assert.equal(refundRes.status, 201);

    const finAfterRefund = await req(baseUrl, 'GET', '/finance', { token: mgrToken });
    const accAfterRefund = (finAfterRefund.body['cashAccounts'] as Array<Record<string, string>>).find((a) => a['id'] === usdAccount['id']);
    assert.equal(accAfterRefund!['currentBalance'], initialCash, 'Cashbox must return to baseline (delta 0.00) after $20 refund');

    // Missing reason must be rejected (400)
    const missingReason = await req(baseUrl, 'POST', `/invoices/${invoice['id']}/cancel`, {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'cancel-no-reason' },
      body: { reason: '   ' },
    });
    assert.equal(missingReason.status, 400);

    // Cancel invoice now that paidAmount == 0 -> succeeds ONCE
    const cancelOk = await req(baseUrl, 'POST', `/invoices/${invoice['id']}/cancel`, {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'cancel-after-refund-ok' },
      body: { reason: 'إلغاء فاتورة موثق بعد استرداد الدفعة بالكامل' },
    });
    assert.equal(cancelOk.status, 200);
    const voidedInv = cancelOk.body['invoice'] as Record<string, string>;
    assert.equal(voidedInv['status'], 'void');
    assert.equal(formatStatusLabel(voidedInv['status'], 'ar'), 'ملغاة');
    assert.equal(voidedInv['balanceDue'], '0.0000');

    // Double-click replay (SAME Idempotency-Key) returns cached 200 without duplicating audit log
    const doubleClickReplay = await req(baseUrl, 'POST', `/invoices/${invoice['id']}/cancel`, {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'cancel-after-refund-ok' },
      body: { reason: 'إلغاء فاتورة موثق بعد استرداد الدفعة بالكامل' },
    });
    assert.equal(doubleClickReplay.status, 200);

    // Second cancel attempt (NEW Idempotency-Key) is REJECTED (409)
    const secondCancel = await req(baseUrl, 'POST', `/invoices/${invoice['id']}/cancel`, {
      token: mgrToken,
      headers: { 'Idempotency-Key': 'cancel-second-attempt' },
      body: { reason: 'محاولة إلغاء ثانية' },
    });
    assert.equal(secondCancel.status, 409);

    // Inventory MUST remain 9/10 (ZERO silent FEFO reversal!)
    const invFinal = await req(baseUrl, 'GET', '/inventory', { token: mgrToken });
    const matFinal = (invFinal.body['materials'] as Array<Record<string, string>>).find((m) => m['id'] === material['id']);
    assert.equal(roundCurrency(matFinal!['availableValidQty'], 'USD'), '9.00', 'Stock must stay 9/10 (no silent FEFO reversal)');

    // Audit log must have EXACTLY ONE INVOICE_CANCELLED record for this invoice with localized Arabic label
    const auditRes = await req(baseUrl, 'GET', '/reports', { token: mgrToken });
    assert.equal(auditRes.status, 200);
    const auditRows = auditRes.body['auditLogs'] as Array<Record<string, string>>;
    const cancelAuditEvents = auditRows.filter((a) => a['action'] === 'INVOICE_CANCELLED' && a['entityId'] === invoice['id']);
    assert.equal(cancelAuditEvents.length, 1, 'Audit log must record exactly 1 INVOICE_CANCELLED entry');
    assert.equal(formatAuditActionLabel('INVOICE_CANCELLED', 'ar'), 'إلغاء فاتورة مريض');
    assert.equal(cancelAuditEvents[0]['reason'], 'إلغاء فاتورة موثق بعد استرداد الدفعة بالكامل');

    // -----------------------------------------------------------------------
    // 2) Archive CSV Export Localization + UTF-8 BOM + 2-decimal precision
    // -----------------------------------------------------------------------
    const archRes = await req(baseUrl, 'GET', '/archive/cases?months=12&limit=50', { token: mgrToken });
    assert.equal(archRes.status, 200);
    const archRows = archRes.body['rows'] as Parameters<typeof buildArchiveCasesCsv>[0];
    const targetCase = archRows.find((r) => r.executionId === exec['id']);
    assert.ok(targetCase, 'Approved/invoiced execution must be present in archive');

    const csvOutput = buildArchiveCasesCsv(archRows, 'ar');
    assert.ok(csvOutput.startsWith('\uFEFF'), 'Archive CSV must preserve UTF-8 BOM');
    assert.ok(csvOutput.includes('"الحالة"'), 'Archive CSV must preserve Arabic headers');
    assert.ok(csvOutput.includes('"33.33"'), 'Archive CSV must preserve 2-decimal price');
    assert.ok(csvOutput.includes('"مفوتر"'), 'Archive CSV must localize invoiced -> مفوتر');
    assert.doesNotMatch(csvOutput, /"invoiced"|"approved"|"draft"|"cancelled"|"paid"|"partially_paid"|"void"/);

    // Explicitly verify EVERY status requested translates cleanly in buildArchiveCasesCsv
    const multiStatusCsv = buildArchiveCasesCsv(
      ['invoiced', 'approved', 'draft', 'cancelled', 'void', 'paid', 'partially_paid'].map((st, idx) => ({
        ...targetCase,
        executionId: `EX-${idx}`,
        status: st,
      })),
      'ar',
    );
    for (const expectedAr of ['"مفوتر"', '"معتمد"', '"مسودة"', '"ملغى"', '"ملغاة"', '"مدفوعة بالكامل"', '"مدفوعة جزئياً"']) {
      assert.ok(multiStatusCsv.includes(expectedAr), `CSV must contain Arabic status ${expectedAr}`);
    }
    assert.doesNotMatch(multiStatusCsv, /"invoiced"|"approved"|"draft"|"cancelled"|"void"|"paid"|"partially_paid"/);

    console.log('verify-invoice-cancel-csv-fx: PASS (all 3 requirements + quantitative scenarios verified cleanly)');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('verify-invoice-cancel-csv-fx: FAIL', err);
  process.exit(1);
});
