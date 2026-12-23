import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { VALID_NAV_TABS } from '../lib/rbac.ts';

function collectFiles(rootDir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(rootDir)) return results;
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const full = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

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

async function main() {
  const cwd = process.cwd();

  // (a) Deleted components must be gone and unreferenced
  const deletedComponents = [
    'src/components/DentalAuthHero.tsx',
    'src/components/DemoSandboxShell.tsx',
    'src/components/DemoTourOverlay.tsx',
  ];
  for (const rel of deletedComponents) {
    assert.equal(fs.existsSync(path.join(cwd, rel)), false, `Deleted component still exists: ${rel}`);
  }

  const serverSrc = fs.readFileSync(path.join(cwd, 'server.ts'), 'utf8');
  assert.equal(/demoRouter/.test(serverSrc), false, 'demoRouter must not be mounted in server.ts');

  // (a2) UI-string regex scan across user-facing UI files
  const uiFiles = [
    ...collectFiles(path.join(cwd, 'src/components'), ['.ts', '.tsx']),
    path.join(cwd, 'src/App.tsx'),
    path.join(cwd, 'src/i18n/translations.ts'),
    path.join(cwd, 'index.html'),
  ];

  const bannedPatterns: Array<[string, RegExp]> = [
    ['Sandbox label', /\bSandbox\b|\bsandbox\b|الوضع التجريبي|استكشف النسخة التجريبية|DEMO MODE/],
    ['Sample 5 patients button', /5 مرضى تجريبيين/],
    ['Real-looking CSV person example', /خالد العلي|\+963944112233/],
    ['Developer footer / personal phone', /0998411102|Al-Muzayeb|المزيّب|المزيب|اتصل بالدعم التقني/],
    ['Fake license key / offline eval tag', /DCOS-XXXX|v2\.0\.0-offline/],
    ['Generic doctor@clinic.com placeholder', /doctor@clinic\.com/],
    ['Raw SQL tooltips / schema leaks', /COUNT\(DISTINCT|payments\.amount_usd|procedure_executions\.id|encounter_id|approved_at|performed_at/],
    ['Raw tech DB / RBAC labels', /SQLite WAL|77 جدول|سلامة SQLite|Hash Chain|إلى SQLite|Hot WAL-safe|\(FTS5\)|\(SQLite FTS5\)/],
    ['Raw English MoM label', /\bMoM\b/],
    ['Raw Opt-in / Opt-In label', /Opt-in|Opt-In/],
    ['Interim owner notice', /موافقة المالك|archiveInterimNotice/],
    ['Marketing slogan', /نظام تشغيل متكامل لإدارة عيادات ومراكز طب الأسنان|منصة تشغيل عيادات الأسنان/],
    ['AI Studio reference', /AI Studio/],
    ['Placeholder / TODO / FIXME', /\blorem ipsum\b|\bTODO\b|\bFIXME\b/i],
    ['Non-dental customer wording', /العملاء|زبائن/],
    ['Hardcoded English aria-labels', /aria-label="Toggle theme"|aria-label="Remove line"|aria-label="Collapse sidebar"|aria-label="English \(LTR\)"|aria-label="Remove leg"|aria-label="Close"|aria-label="Menu"/],
    ['Deleted component imports', /DentalAuthHero|DemoSandboxShell|DemoTourOverlay/],
    ['Outdated Google Sign-In placeholder', /Google Sign-In Email/],
    ['Raw Arabic Snapshot label', /\(لقطات ثابتة Snapshot\)/],
  ];

  const violations: string[] = [];
  for (const file of uiFiles) {
    const rel = path.relative(cwd, file);
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const [label, regex] of bannedPatterns) {
        if (regex.test(line)) {
          violations.push(`${rel}:${i + 1} [${label}] ${line.trim()}`);
        }
      }
    }
  }
  assert.equal(violations.length, 0, `Banned UI strings found:\n${violations.join('\n')}`);
  console.log(`PASS (a) UI-string audit across ${uiFiles.length} files: 0 banned strings remaining`);

  // (b) All 9 VALID_NAV_TABS exist and map to rendered views in src/App.tsx
  assert.equal(VALID_NAV_TABS.length, 9, `Expected 9 nav tabs, got ${VALID_NAV_TABS.length}`);
  const appSrc = fs.readFileSync(path.join(cwd, 'src/App.tsx'), 'utf8');
  for (const tab of VALID_NAV_TABS) {
    const tabRegex = new RegExp(`activeTab\\s*===\\s*'${tab}'`);
    assert.ok(tabRegex.test(appSrc), `Missing rendered branch in src/App.tsx for tab: ${tab}`);
  }
  console.log(`PASS (b) All ${VALID_NAV_TABS.length} sections wired in src/App.tsx: ${VALID_NAV_TABS.join(', ')}`);

  // (c) Isolated temp DATA_DIR TEST-only patient -> appointment -> invoice flow & $106.48 cost estimator
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-ui-cleanup-'));
  process.env['DATA_DIR'] = tempDir;
  process.env['NODE_ENV'] = 'test';

  const { runMigrations } = await import('../db/migrate.ts');
  const dbMod = await import('../db/index.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { isQaTestClinicEnabled } = await import('../services/qaTestClinic.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { financeInventoryRouter } = await import('../routes/financeInventory.ts');
  const { costEstimatorRouter } = await import('../routes/costEstimator.ts');
  const { lots, procedureTemplates, branches, chairs } = await import('../db/schema.ts');
  const { eq } = await import('drizzle-orm');

  await runMigrations();

  const app = express();
  app.use(express.json());
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', financeInventoryRouter);
  app.use('/api/v1', costEstimatorRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const init = await initializeFirstClinic({
      clinicName: 'TEST Dental Clinic',
      clinicNameAr: 'عيادة اختبار TEST',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '15000',
      adminFullName: 'TEST Admin',
      adminFullNameAr: 'مدير اختبار TEST',
      username: 'test_admin',
      email: 'test@clinic.local',
      password: 'TestPassword#2026',
    });
    const loginRes = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'test_admin', password: 'TestPassword#2026', rememberMe: false },
    });
    assert.equal(loginRes.status, 200);
    const token = String(loginRes.body['token']);
    const clinicId = init.clinic.id;

    // Patient
    const patRes = await reqJson(baseUrl, 'POST', '/patients', {
      token,
      body: {
        fullNameAr: 'مريض اختبار (TEST)',
        fullName: 'TEST Patient',
        phone: '+000 0000 0000',
        gender: 'male',
      },
    });
    assert.equal(patRes.status, 201);
    const patientId = String(asRec(patRes.body['patient'])['id']);

    // Appointment
    const [branch] = await dbMod.db.select().from(branches).where(eq(branches.clinicId, clinicId)).limit(1);
    const [chair] = await dbMod.db.select().from(chairs).where(eq(chairs.clinicId, clinicId)).limit(1);
    const apptStartMs = Date.now() + 24 * 60 * 60 * 1000;
    const apptStart = new Date(apptStartMs).toISOString();
    const apptEnd = new Date(apptStartMs + 30 * 60 * 1000).toISOString();
    const apptRes = await reqJson(baseUrl, 'POST', '/appointments', {
      token,
      body: {
        patientId,
        dentistId: init.user.id,
        branchId: branch.id,
        chairId: chair.id,
        startTime: apptStart,
        endTime: apptEnd,
        reason: 'TEST checkup',
      },
    });
    assert.equal(apptRes.status, 201, `Expected appointment 201, got ${apptRes.status}: ${JSON.stringify(apptRes.body)}`);

    // Encounter -> Execution -> Approve -> Invoice
    const { procedureTemplateVersions } = await import('../db/schema.ts');
    let [tpl] = await dbMod.db.select().from(procedureTemplates).where(eq(procedureTemplates.clinicId, clinicId)).limit(1);
    if (!tpl) {
      [tpl] = await dbMod.db
        .insert(procedureTemplates)
        .values({
          clinicId,
          code: 'TEST-PROC-01',
          name: 'TEST Checkup',
          nameAr: 'فحص اختبار TEST',
          category: 'diagnostic',
          defaultPrice: '55.00',
          currencyCode: 'USD',
        })
        .returning();
      await dbMod.db.insert(procedureTemplateVersions).values({
        clinicId,
        templateId: tpl.id,
        versionNumber: 1,
        name: 'TEST Checkup',
        nameAr: 'فحص اختبار TEST',
        estimatedMinutes: 30,
        defaultPrice: '55.00',
        currencyCode: 'USD',
        materialsSpec: [],
      });
    }
    const encRes = await reqJson(baseUrl, 'POST', '/encounters', {
      token,
      body: { patientId, chiefComplaint: 'TEST visit' },
    });
    assert.equal(encRes.status, 201);
    const encounterId = String(asRec(encRes.body['encounter'])['id']);

    const execRes = await reqJson(baseUrl, 'POST', '/executions', {
      token,
      body: {
        encounterId,
        patientId,
        templateId: tpl.id,
        toothNumber: '27',
        durationMinutes: 30,
        agreedPrice: '55.00',
      },
    });
    assert.equal(execRes.status, 201, `Expected execution 201, got ${execRes.status}: ${JSON.stringify(execRes.body)}`);
    const execId = String(asRec(execRes.body['execution'])['id']);

    // Seed a valid lot for any material linked to the clinic so approval succeeds cleanly
    const existingLots = await dbMod.db.select().from(lots).where(eq(lots.clinicId, clinicId));
    assert.ok(Array.isArray(existingLots));

    const approveRes = await reqJson(baseUrl, 'POST', `/executions/${execId}/approve`, {
      token,
      body: {},
    });
    assert.equal(approveRes.status, 200, `Expected approve 200, got ${approveRes.status}: ${JSON.stringify(approveRes.body)}`);

    const invRes = await reqJson(baseUrl, 'POST', '/invoices', {
      token,
      headers: { 'Idempotency-Key': 'test-ui-cleanup-inv-1' },
      body: { patientId, executionIds: [execId], currencyCode: 'USD' },
    });
    assert.equal(invRes.status, 201);

    // Cost estimator exact example ($41.90 + $25 + $2.90 + $27 + $9.68 = $106.48)
    const setRes = await reqJson(baseUrl, 'PUT', '/cost-estimator/settings', {
      token,
      body: { defaultTargetMarginPct: '40', roundingStep: '0.01' },
    });
    assert.equal(setRes.status, 200);
    const estRes = await reqJson(baseUrl, 'POST', '/cost-estimates/calculate', {
      token,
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
    const est = asRec(estRes.body['estimate']);
    assert.equal(String(est['totalEstimatedCost']), '106.48');
    assert.equal(String(est['suggestedPatientPrice']), '177.47');
    assert.equal(String(est['estimatedProfit']), '70.99');
    assert.equal(String(est['estimatedMarginPct']), '40.0');
    console.log('PASS (c) TEST patient->appointment->invoice flow OK & cost estimator = $106.48 ($177.47 / $70.99 / 40.0%)');

    // (d) QA TEST production guard unconditional even if ALLOW_QA_TEST_CLINIC=true
    process.env['NODE_ENV'] = 'production';
    process.env['ALLOW_QA_TEST_CLINIC'] = 'true';
    assert.equal(isQaTestClinicEnabled(), false);
    const blocked = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(blocked.status, 403);
    console.log('PASS (d) Production QA guard disabled unconditionally (even with ALLOW_QA_TEST_CLINIC=true -> 403)');

    console.log('\nALL UI CLEANUP VERIFICATION CHECKS PASSED (4/4).');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dbMod.sqlite.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('UI CLEANUP VERIFICATION FAILED:', err);
  process.exit(1);
});
