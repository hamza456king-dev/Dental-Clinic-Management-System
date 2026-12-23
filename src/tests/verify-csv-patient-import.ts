import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';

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

function asArr(v: unknown): Array<Record<string, unknown>> {
  assert.ok(Array.isArray(v), 'Expected array');
  return v as Array<Record<string, unknown>>;
}

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-csv-import-'));
  process.env['DATA_DIR'] = tempDir;
  process.env['NODE_ENV'] = 'test';

  const { runMigrations } = await import('../db/migrate.ts');
  const dbMod = await import('../db/index.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { comparePatientFileNumber } = await import('../lib/validation.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { systemRouter } = await import('../routes/system.ts');
  const { demoRouter } = await import('../routes/demo.ts');

  await runMigrations();

  const app = express();
  app.use(express.json({ limit: '6mb' }));
  app.use('/api/v1', demoRouter);
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', systemRouter);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    // Seed a real clinic first, then provision isolated QA TEST clinic
    await initializeFirstClinic({
      clinicName: 'Real Clinic',
      clinicNameAr: 'عيادة حقيقية',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '15000',
      adminFullName: 'Real Admin',
      adminFullNameAr: 'مدير العيادة الحقيقي',
      username: 'real_admin',
      email: 'real@clinic.local',
      password: 'RealPassword#2026',
    });

    const realLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'real_admin', password: 'RealPassword#2026' },
    });
    assert.equal(realLogin.status, 200);
    const realToken = String(realLogin.body['token']);

    const qaProv = await reqJson(baseUrl, 'POST', '/qa/test-clinic', {});
    assert.equal(qaProv.status, 201);
    const qaPassword = String(qaProv.body['ephemeralPassword']);
    const qaLogin = await reqJson(baseUrl, 'POST', '/auth/login', {
      body: { identifier: 'qa_manager', password: qaPassword },
    });
    assert.equal(qaLogin.status, 200);
    const qaToken = String(qaLogin.body['token']);

    // Baseline counts
    const sysBefore = await reqJson(baseUrl, 'GET', '/system/info', { token: qaToken });
    assert.equal(sysBefore.status, 200);
    const initialCount = Number(sysBefore.body['patientCount']);

    const realSysBefore = await reqJson(baseUrl, 'GET', '/system/info', { token: realToken });
    assert.equal(realSysBefore.status, 200);
    const realInitialCount = Number(realSysBefore.body['patientCount']);

    // 1) Valid 3-row TEST CSV -> +3 patients, exact clinic scoping, ascending fileNumber, searchable by name/phone/fileNumber
    const validCsv3 = [
      'full_name_ar,phone,gender,date_of_birth,blood_type',
      'مريض اختبار أول (TEST),+96550002031,male,1990-01-01,O+',
      'مريضة اختبار ثانية (TEST),+965 5000 2032,female,1992-05-14,A-',
      'مريض اختبار ثالث (TEST),50002033,ذكر,1988-11-20,AB+',
    ].join('\n');

    const resValid = await reqJson(baseUrl, 'POST', '/patients/import-csv', {
      token: qaToken,
      headers: { 'Idempotency-Key': 'csv-valid-3-test' },
      body: { csvText: validCsv3 },
    });
    assert.equal(resValid.status, 201, `Valid CSV import failed: ${JSON.stringify(resValid.body)}`);
    assert.equal(resValid.body['imported'], 3);
    assert.equal(resValid.body['rejected'], 0);
    assert.equal(resValid.body['totalRows'], 3);

    const sysAfter3 = await reqJson(baseUrl, 'GET', '/system/info', { token: qaToken });
    assert.equal(Number(sysAfter3.body['patientCount']), initialCount + 3);

    // Real clinic remains untouched
    const realSysAfter = await reqJson(baseUrl, 'GET', '/system/info', { token: realToken });
    assert.equal(Number(realSysAfter.body['patientCount']), realInitialCount);

    // Patients list shows all 3 immediately and is sorted ascending by fileNumber
    const listAfter3 = await reqJson(baseUrl, 'GET', '/patients', { token: qaToken });
    assert.equal(listAfter3.status, 200);
    const patientsArr = asArr(listAfter3.body['patients']);
    assert.equal(patientsArr.length, initialCount + 3);

    for (let i = 1; i < patientsArr.length; i++) {
      const prev = String(patientsArr[i - 1]['fileNumber']);
      const cur = String(patientsArr[i]['fileNumber']);
      assert.ok(
        comparePatientFileNumber(prev, cur) <= 0,
        `Patients must be sorted ascending by fileNumber (${prev} vs ${cur})`,
      );
    }

    const importedPatients = asArr(resValid.body['importedPatients']);
    assert.equal(importedPatients.length, 3);
    for (const imp of importedPatients) {
      const found = patientsArr.find((p) => p['id'] === imp['id']);
      assert.ok(found, `Imported patient ${String(imp['fileNumber'])} missing from GET /patients`);
    }

    // Searchable by phone suffix 50002031, formatted phone 50002032, Arabic name, and fileNumber
    const searchPhone1 = await reqJson(baseUrl, 'GET', '/search?q=50002031', { token: qaToken });
    assert.equal(searchPhone1.status, 200);
    assert.ok(
      asArr(searchPhone1.body['patients']).some((p) => String(p['phone']).includes('50002031')),
      'Search by 50002031 must return imported patient',
    );

    const searchPhone2 = await reqJson(baseUrl, 'GET', '/search?q=50002032', { token: qaToken });
    assert.equal(searchPhone2.status, 200);
    assert.ok(
      asArr(searchPhone2.body['patients']).some((p) => String(p['phone']).includes('5000 2032')),
      'Normalized digit search 50002032 must match spaced phone +965 5000 2032',
    );

    const searchArabic = await reqJson(
      baseUrl,
      'GET',
      `/search?q=${encodeURIComponent('مريضة اختبار ثانية')}`,
      { token: qaToken },
    );
    assert.equal(searchArabic.status, 200);
    assert.ok(asArr(searchArabic.body['patients']).length >= 1, 'Search by Arabic name must return patient');

    const firstFileNo = String(importedPatients[0]['fileNumber']);
    const searchFile = await reqJson(baseUrl, 'GET', `/search?q=${encodeURIComponent(firstFileNo)}`, {
      token: qaToken,
    });
    assert.equal(searchFile.status, 200);
    assert.ok(
      asArr(searchFile.body['patients']).some((p) => p['file_number'] === firstFileNo),
      'Search by fileNumber must return patient',
    );
    console.log(`PASS [1] Valid 3-row TEST CSV imported (+3: ${initialCount} -> ${initialCount + 3}), sorted ascending & searchable`);

    // 2) Bad 5-row CSV: duplicate phone + invalid DOB (2026-13-40) + invalid blood_type (X) + empty name + missing columns
    const badCsv5 = [
      'full_name_ar,phone,gender,date_of_birth,blood_type',
      'مريض مكرر (TEST),+96550002031,male,1991-02-10,O+',
      'مريض تاريخ خاطئ (TEST),+96550002041,male,2026-13-40,A+',
      'مريض فصيلة خاطئة (TEST),+96550002042,female,1993-04-12,X',
      ',+96550002043,male,1994-06-15,B+',
      'مريض ناقص الأعمدة (TEST),+96550002044,male',
    ].join('\n');

    const resBad = await reqJson(baseUrl, 'POST', '/patients/import-csv', {
      token: qaToken,
      body: { csvText: badCsv5 },
    });
    assert.equal(resBad.status, 200);
    assert.equal(resBad.body['imported'], 0);
    assert.equal(resBad.body['rejected'], 5);
    const badRejected = asArr(resBad.body['rejectedRows']);
    assert.equal(badRejected.length, 5, 'Expected 5 row-level rejection reasons');
    assert.deepEqual(
      badRejected.map((r) => r['rowNumber']),
      [2, 3, 4, 5, 6],
    );
    for (const r of badRejected) {
      assert.ok(/[\u0600-\u06FF]/.test(String(r['reasonText'])), `Reason must be Arabic: ${String(r['reasonText'])}`);
    }

    const sysAfterBad = await reqJson(baseUrl, 'GET', '/system/info', { token: qaToken });
    assert.equal(Number(sysAfterBad.body['patientCount']), initialCount + 3, 'Malformed CSV must add 0 rows');
    console.log('PASS [2] Malformed 5-row CSV added 0 patients and returned 5 Arabic row-level reasons');

    // 3) Re-importing the exact same valid 3-row CSV adds 0 rows
    const resReimport = await reqJson(baseUrl, 'POST', '/patients/import-csv', {
      token: qaToken,
      body: { csvText: validCsv3 },
    });
    assert.equal(resReimport.status, 200);
    assert.equal(resReimport.body['imported'], 0);
    assert.equal(resReimport.body['rejected'], 3);
    const sysAfterReimport = await reqJson(baseUrl, 'GET', '/system/info', { token: qaToken });
    assert.equal(Number(sysAfterReimport.body['patientCount']), initialCount + 3, 'Re-import must add 0 rows');
    console.log('PASS [3] Re-importing same CSV adds 0 patients (duplicate phone blocked)');

    // 4) Intra-file duplicate phone + invalid gender + future DOB + dob header alias + Idempotency-Key double-click
    const mixedCsv = [
      'full_name_ar,phone,gender,dob,blood_type',
      'مريض حقل dob صالح (TEST),+96550002051,female,1995-07-08,B-',
      'مريض مكرر داخل الملف (TEST),+965 5000 2051,male,1995-07-08,B-',
      'مريض جنس غير مدعوم (TEST),+96550002052,alien,1995-07-08,O-',
      'مريض تاريخ مستقبلي (TEST),+96550002053,male,2099-01-01,O+',
    ].join('\n');

    const resMixed1 = await reqJson(baseUrl, 'POST', '/patients/import-csv', {
      token: qaToken,
      headers: { 'Idempotency-Key': 'csv-double-click-key' },
      body: { csvText: mixedCsv },
    });
    assert.equal(resMixed1.status, 201);
    assert.equal(resMixed1.body['imported'], 1);
    assert.equal(resMixed1.body['rejected'], 3);

    // Simulate rapid double-click replay with same Idempotency-Key
    const resMixed2 = await reqJson(baseUrl, 'POST', '/patients/import-csv', {
      token: qaToken,
      headers: { 'Idempotency-Key': 'csv-double-click-key' },
      body: { csvText: mixedCsv },
    });
    assert.equal(resMixed2.status, 201);
    assert.equal(resMixed2.body['imported'], 1);
    assert.equal(resMixed2.body['rejected'], 3);

    const sysAfterMixed = await reqJson(baseUrl, 'GET', '/system/info', { token: qaToken });
    assert.equal(Number(sysAfterMixed.body['patientCount']), initialCount + 4, 'Count should increase only by 1');
    console.log('PASS [4] dob header accepted, intra-file duplicate/bad gender/future DOB rejected, double-click idempotent');

    // 5) Static checks: Arabic font fallback in --font-mono + SettingsSystemView immediate bootstrap refresh & unified docs
    const indexCss = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
    assert.ok(
      indexCss.includes('--font-mono: "JetBrains Mono", "IBM Plex Sans Arabic"'),
      '--font-mono must include IBM Plex Sans Arabic fallback to prevent tofu boxes',
    );
    const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsSystemView.tsx'), 'utf8');
    assert.ok(settingsSrc.includes('await onRefreshBootstrap()'), 'SettingsSystemView must refresh workspace after CSV import');
    assert.ok(settingsSrc.includes('date_of_birth') && settingsSrc.includes('dob'), 'SettingsSystemView must document both date_of_birth and dob');
    console.log('PASS [5] Font fallback (--font-mono -> IBM Plex Sans Arabic), immediate refresh & column docs verified');

    console.log('ALL CSV PATIENT IMPORT ACCEPTANCE CHECKS PASSED (5/5).');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    try {
      dbMod.sqlite.close();
    } catch {
      // ignore close
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('CSV patient import verification failed:', err);
  process.exit(1);
});
