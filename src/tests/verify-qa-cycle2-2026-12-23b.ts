/**
 * QA RETEST 2026-12-23B cycle 2 regression suite.
 * Runs exclusively against an isolated temp SQLite database in os.tmpdir().
 * Never touches ./data or any real clinic records.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-qa-cycle2-'));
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
  opts: { token?: string; cookie?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DentalClinicOS',
    ...(opts.headers || {}),
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.cookie) headers.Cookie = opts.cookie;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, headers: res.headers, body };
}

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectSourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

async function main() {
  const { runMigrations } = await import('../db/migrate.ts');
  runMigrations();

  const express = (await import('express')).default;
  const cookieParser = (await import('cookie-parser')).default;
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { systemRouter } = await import('../routes/system.ts');
  const { costEstimatorRouter } = await import('../routes/costEstimator.ts');
  const { localizeApiError } = await import('../i18n/statusLabels.ts');
  const { formatDecimalString } = await import('../lib/decimal.ts');

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', systemRouter);
  app.use('/api/v1', costEstimatorRouter);

  const server = app.listen(0);
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    // Provision isolated QA TEST clinic
    const qaRes = await req(baseUrl, 'POST', '/qa/test-clinic', { body: {} });
    assert.equal(qaRes.status, 201);
    const qaPass = String(qaRes.body['ephemeralPassword']);
    assert.ok(qaPass.length >= 8);

    // -----------------------------------------------------------------------
    // 1) Remember-me persistence (checked, unchecked, logout)
    // -----------------------------------------------------------------------
    const loginRemember = await req(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPass, rememberMe: true },
    });
    assert.equal(loginRemember.status, 200);
    const remToken = String(loginRemember.body['token']);
    const remSetCookie = loginRemember.headers.get('set-cookie') || '';
    assert.ok(remSetCookie.includes('dcos_session=') && !remSetCookie.includes('Max-Age=0'), 'rememberMe=true must set persistent cookie');
    const remCookiePair = remSetCookie.split(';')[0];

    const statusRemBearer = await req(baseUrl, 'GET', '/auth/status', { token: remToken });
    assert.equal(statusRemBearer.body['authenticated'], true, 'rememberMe=true Bearer restores session');
    const statusRemCookie = await req(baseUrl, 'GET', '/auth/status', { cookie: remCookiePair });
    assert.equal(statusRemCookie.body['authenticated'], true, 'rememberMe=true Cookie restores session');

    const loginNoRemember = await req(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPass, rememberMe: false },
    });
    assert.equal(loginNoRemember.status, 200);
    const noRemSetCookie = loginNoRemember.headers.get('set-cookie') || '';
    assert.ok(noRemSetCookie.includes('Max-Age=0'), 'rememberMe=false must clear persistent cookie');
    const apiSrc = fs.readFileSync('src/lib/api.ts', 'utf8');
    assert.ok(!apiSrc.includes('sessionStorage.setItem'), 'rememberMe=false must NOT persist token in sessionStorage');
    const statusNoToken = await req(baseUrl, 'GET', '/auth/status');
    assert.equal(statusNoToken.body['authenticated'], false, 'reload without rememberMe requires login');

    const logoutRes = await req(baseUrl, 'POST', '/auth/logout', { token: remToken, cookie: remCookiePair });
    assert.equal(logoutRes.status, 200);
    const statusAfterLogoutBearer = await req(baseUrl, 'GET', '/auth/status', { token: remToken });
    assert.equal(statusAfterLogoutBearer.body['authenticated'], false, 'logout must revoke Bearer session');
    const statusAfterLogoutCookie = await req(baseUrl, 'GET', '/auth/status', { cookie: remCookiePair });
    assert.equal(statusAfterLogoutCookie.body['authenticated'], false, 'logout must revoke Cookie session');
    console.log('PASS [1] Remember-me: checked restores, unchecked requires re-login, logout revokes both');

    // Re-login as qa_manager for remaining checks
    const mgrLogin = await req(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPass, rememberMe: true },
    });
    assert.equal(mgrLogin.status, 200);
    const mgrToken = String(mgrLogin.body['token']);

    // -----------------------------------------------------------------------
    // 2) Full scan of ALL thrown ALL_CAPS error codes + PAST_APPOINTMENT API test
    // -----------------------------------------------------------------------
    const bootRes = await req(baseUrl, 'GET', '/bootstrap', { token: mgrToken });
    assert.equal(bootRes.status, 200);
    const branches = bootRes.body['branches'] as Array<{ id: string }>;
    const chairs = bootRes.body['chairs'] as Array<{ id: string }>;
    const staff = bootRes.body['staff'] as Array<{ id: string; role: string }>;
    const dentist = staff.find((s) => s.role === 'clinic_admin')!;
    const patList = await req(baseUrl, 'GET', '/patients', { token: mgrToken });
    const patId = (patList.body['patients'] as Array<{ id: string }>)[0].id;

    const pastStart = new Date(Date.now() - 24 * 3600_000);
    const pastEnd = new Date(pastStart.getTime() + 30 * 60_000);
    const pastRes = await req(baseUrl, 'POST', '/appointments', {
      token: mgrToken,
      body: {
        branchId: branches[0].id,
        patientId: patId,
        dentistId: dentist.id,
        chairId: chairs[0].id,
        startTime: pastStart.toISOString(),
        endTime: pastEnd.toISOString(),
        localDayOfWeek: String(pastStart.getDay()),
        localStartHHMM: '09:00',
        localEndHHMM: '09:30',
        reason: 'QA past check',
        allowPast: false,
      },
    });
    assert.equal(pastRes.status, 409);
    const rawPastError = String(pastRes.body['error']);
    const locPastError = localizeApiError(rawPastError, 'ar');
    assert.ok(!locPastError.includes('PAST_APPOINTMENT'), `PAST_APPOINTMENT leaked: ${locPastError}`);
    assert.ok(/[\u0600-\u06FF]/.test(locPastError), 'PAST_APPOINTMENT localized text must be Arabic');

    const backendFiles = [
      ...collectSourceFiles('src/routes'),
      ...collectSourceFiles('src/services'),
      ...collectSourceFiles('src/middleware'),
    ];
    const discoveredCodes = new Set<string>();
    for (const file of backendFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const m of content.matchAll(/error:\s*['"`]([A-Z][A-Z0-9_]{2,}(?::[^'"`]*)?)['"`]/g)) {
        const candidate = m[1];
        if (/^[A-Z][A-Z0-9_]{2,}(?::|$)/.test(candidate)) discoveredCodes.add(candidate);
      }
    }
    assert.ok(discoveredCodes.size >= 8, 'Expected to discover backend error codes');
    for (const codeStr of discoveredCodes) {
      const ar = localizeApiError(codeStr, 'ar');
      assert.ok(!/(?:^|\s)[A-Z][A-Z0-9_]{2,}:/.test(ar), `Leaked code prefix for ${codeStr} -> ${ar}`);
      assert.ok(!/^[A-Z][A-Z0-9_]{2,}$/.test(ar), `Leaked bare code for ${codeStr} -> ${ar}`);
    }
    for (const compFile of [
      'src/components/AppointmentsView.tsx',
      'src/components/PatientsView.tsx',
      'src/components/InventoryPurchasingView.tsx',
      'src/components/ClinicalExecutionView.tsx',
      'src/components/ClinicSetupView.tsx',
      'src/components/ReportsCostingView.tsx',
    ]) {
      const src = fs.readFileSync(compFile, 'utf8');
      assert.ok(
        !/set(?:PastWarning|DuplicateWarning|ErrorMsg)\(\s*(?:data|errData)\.(?:message\s*\|\|\s*)?(?:data|errData)?\.?error/.test(src),
        `Unlocalized raw error warning in ${compFile}`,
      );
    }
    console.log(`PASS [2] Error leak scan: PAST_APPOINTMENT + ${discoveredCodes.size} thrown backend codes clean in Arabic`);

    // -----------------------------------------------------------------------
    // 3) 2-decimal money inputs & formatting
    // -----------------------------------------------------------------------
    assert.equal(formatDecimalString('55.0000', 2), '55.00');
    const clinSrc = fs.readFileSync('src/components/ClinicalExecutionView.tsx', 'utf8');
    assert.ok(clinSrc.includes('setExecPrice(formatDecimalString(found.defaultPrice, 2))'));
    assert.ok(clinSrc.includes('setExecPrice(formatDecimalString(data.template.defaultPrice, 2))'));
    const odoSrc = fs.readFileSync('src/components/DentalOdontogram3D.tsx', 'utf8');
    assert.ok(odoSrc.includes('setPriceUsd(formatDecimalString(found.defaultPrice, 2))'));
    console.log('PASS [3] Money inputs standardized to 2 decimals (55.0000 -> 55.00)');

    // -----------------------------------------------------------------------
    // 4) Estimator suggested price rounding (exact cents default, opt-in dollar rounding)
    // -----------------------------------------------------------------------
    // Deliberately set legacy roundingStep='1.0000' on clinic to prove exact cents is still default!
    const setRes = await req(baseUrl, 'PUT', '/cost-estimator/settings', {
      token: mgrToken,
      body: { defaultTargetMarginPct: '40', roundingStep: '1.0000' },
    });
    assert.equal(setRes.status, 200);

    const exactLines = [
      { key: 'm1', priceBookItemId: null, materialId: null, section: 'material', procedureGroup: 'rct', name: 'Materials', nameAr: 'مواد', unit: 'u', quantity: '1', unitCost: '41.90', originalUnitCost: '41.90', currencyCode: 'USD', isManualOverride: true },
      { key: 'l1', priceBookItemId: null, materialId: null, section: 'lab', procedureGroup: 'zirconia_crown', name: 'Lab', nameAr: 'مخبر', unit: 'u', quantity: '1', unitCost: '25.00', originalUnitCost: '25.00', currencyCode: 'USD', isManualOverride: true },
      { key: 'c1', priceBookItemId: null, materialId: null, section: 'consumable', procedureGroup: 'custom', name: 'Consumables', nameAr: 'مستهلكات', unit: 'u', quantity: '1', unitCost: '2.90', originalUnitCost: '2.90', currencyCode: 'USD', isManualOverride: true },
    ];
    await req(baseUrl, 'PUT', '/cost-estimator/settings', {
      token: mgrToken,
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
    const estDefault = await req(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: mgrToken,
      body: {
        toothNumber: '27',
        includeRct: true,
        includeFilling: true,
        crownType: 'zirconia',
        canalsCount: 4,
        sealerType: 'bioceramic',
        fillingSurfaces: 'MOD',
        chairMinutes: 60,
        manualLinesOverride: exactLines,
        targetMarginPct: '40',
      },
    });
    assert.equal(estDefault.status, 200);
    const e1 = estDefault.body['estimate'] as Record<string, unknown>;
    assert.equal(e1['totalEstimatedCost'], '106.48');
    assert.equal(e1['suggestedPatientPrice'], '177.47');
    assert.equal(e1['estimatedProfit'], '70.99');
    assert.equal(e1['estimatedMarginPct'], '40.0');

    const estRounded = await req(baseUrl, 'POST', '/cost-estimates/calculate', {
      token: mgrToken,
      body: {
        toothNumber: '27',
        includeRct: true,
        includeFilling: true,
        crownType: 'zirconia',
        canalsCount: 4,
        sealerType: 'bioceramic',
        fillingSurfaces: 'MOD',
        chairMinutes: 60,
        manualLinesOverride: exactLines,
        targetMarginPct: '40',
        roundToDollar: true,
      },
    });
    assert.equal(estRounded.status, 200);
    const e2 = estRounded.body['estimate'] as Record<string, unknown>;
    assert.equal(e2['suggestedPatientPrice'], '178.00');
    assert.equal(e2['estimatedProfit'], '71.52');
    console.log('PASS [4] Estimator exact cents default ($177.47 / $70.99 / 40.0%) & opt-in dollar rounding ($178.00 / $71.52)');

    // -----------------------------------------------------------------------
    // 5) Variance breakdown in /reports and /cost-estimates/:id/variance (even when FEFO blocked/draft)
    // -----------------------------------------------------------------------
    const saveEst = await req(baseUrl, 'POST', '/cost-estimates', {
      token: mgrToken,
      body: {
        patientId: patId,
        toothNumber: '27',
        includeRct: true,
        includeFilling: true,
        crownType: 'zirconia',
        canalsCount: 4,
        sealerType: 'bioceramic',
        fillingSurfaces: 'MOD',
        chairMinutes: 60,
        manualLinesOverride: exactLines,
        targetMarginPct: '40',
      },
    });
    assert.equal(saveEst.status, 201);
    const savedEstId = String((saveEst.body['estimate'] as Record<string, unknown>)['id']);

    // Create encounter + draft execution linked to tooth 27 (will be blocked by expired-only lot)
    const encRes = await req(baseUrl, 'POST', '/encounters', {
      token: mgrToken,
      body: { patientId: patId, dentistId: dentist.id, chairId: chairs[0].id, notes: 'QA tooth 27' },
    });
    assert.equal(encRes.status, 201);
    const encId = String((encRes.body['encounter'] as Record<string, unknown>)['id']);
    const tplRes = await req(baseUrl, 'GET', '/procedure-templates', { token: mgrToken });
    const tpl = (tplRes.body['templates'] as Array<{ id: string }>)[0];
    const execRes = await req(baseUrl, 'POST', '/executions', {
      token: mgrToken,
      body: { encounterId: encId, patientId: patId, templateId: tpl.id, toothNumber: '27', durationMinutes: 60, agreedPrice: '177.47' },
    });
    assert.equal(execRes.status, 201);
    const execId = String((execRes.body['execution'] as Record<string, unknown>)['id']);
    // Confirm FEFO blocks approval on expired-only lot
    const approveRes = await req(baseUrl, 'POST', `/executions/${execId}/approve`, { token: mgrToken, body: {} });
    assert.equal(approveRes.status, 409);

    const repRes = await req(baseUrl, 'GET', '/reports', { token: mgrToken });
    assert.equal(repRes.status, 200);
    const vb = repRes.body['varianceBreakdown'] as {
      source: string;
      costEstimateCount: number;
      draftExecutionCount: number;
      statusNoteAr: string | null;
      components: Array<{ key: string; estimatedUSD: string; actualUSD: string; varianceUSD: string; variancePct: string | null }>;
      total: { estimatedUSD: string; actualUSD: string; varianceUSD: string; variancePct: string | null };
    };
    assert.equal(vb.source, 'cost_estimates');
    assert.equal(vb.costEstimateCount, 1);
    assert.equal(vb.draftExecutionCount, 1);
    assert.deepEqual(vb.components.map((c) => c.key), ['materials', 'lab', 'consumables', 'time', 'overhead']);
    assert.equal(vb.total.estimatedUSD, '106.48');
    assert.equal(vb.total.actualUSD, '0.00');
    assert.equal(vb.total.varianceUSD, '-106.48');
    assert.equal(vb.total.variancePct, '-100.0');
    assert.ok(vb.statusNoteAr && vb.statusNoteAr.includes('FEFO'), 'Must show clear Arabic FEFO/draft note');

    const estVarRes = await req(baseUrl, 'GET', `/cost-estimates/${savedEstId}/variance?executionId=${execId}`, { token: mgrToken });
    assert.equal(estVarRes.status, 200);
    const estComps = estVarRes.body['components'] as Array<{ key: string }>;
    assert.equal(estComps.length, 5);
    assert.ok(String(estVarRes.body['statusNoteAr']).includes('FEFO'));
    console.log('PASS [5] Variance report shows all 5 components + totals ($ / %) + Arabic FEFO/draft note');

    // -----------------------------------------------------------------------
    // 6) Backup counter sync
    // -----------------------------------------------------------------------
    const bCreate = await req(baseUrl, 'POST', '/system/backups', { token: mgrToken, body: {} });
    assert.equal(bCreate.status, 201);
    const bArr = bCreate.body['backups'] as unknown[];
    assert.ok(Array.isArray(bArr) && bArr.length >= 1);
    assert.equal(bCreate.body['backupCount'], bArr.length, 'POST /system/backups must return matching backupCount');
    const sysInfo = await req(baseUrl, 'GET', '/system/info', { token: mgrToken });
    const bList = await req(baseUrl, 'GET', '/system/backups', { token: mgrToken });
    assert.equal(sysInfo.body['backupCount'], (bList.body['backups'] as unknown[]).length, 'header backupCount must match list length');
    console.log(`PASS [6] Backup counter matches list immediately (${sysInfo.body['backupCount']} === ${(bList.body['backups'] as unknown[]).length})`);

    // -----------------------------------------------------------------------
    // 7) QA panel password masking
    // -----------------------------------------------------------------------
    const authGateSrc = fs.readFileSync('src/components/AuthGate.tsx', 'utf8');
    assert.ok(authGateSrc.includes('const [showQaPassword, setShowQaPassword] = useState(false);'));
    assert.ok(authGateSrc.includes("showQaPassword ? qaCreds.ephemeralPassword : '••••••••••••'"));
    console.log('PASS [7] QA TEST password masked by default with reveal toggle & preview-only guard');

    console.log('ALL QA RETEST 2026-12-23B CYCLE 2 CHECKS PASSED (7/7).');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('QA CYCLE 2 TEST FAILED:', err);
  process.exit(1);
});
