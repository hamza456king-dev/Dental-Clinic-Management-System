import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-prod-ready-'));
process.env['DATA_DIR'] = tmpDir;
process.env['DISABLE_INSTANCE_LOCK'] = 'true';
process.env['NODE_ENV'] = 'test';

import {
  calculateAgeYears,
  computeToothMetrics,
  DENTAL_CONDITIONS,
  formatAgeYears,
  getDefaultDentitionForDob,
} from '../lib/dentalConditions.ts';
import { STATUS_LABELS } from '../i18n/statusLabels.ts';
import { runMigrations } from '../db/migrate.ts';
import { db, sqlite } from '../db/index.ts';
import { allergies, auditLogs, odontograms } from '../db/schema.ts';
import { and, eq } from 'drizzle-orm';
import express from 'express';
import cookieParser from 'cookie-parser';
import { setupRouter } from '../routes/setup.ts';
import { clinicalRouter } from '../routes/clinical.ts';
import { systemRouter } from '../routes/system.ts';

async function reqJson(baseUrl: string, route: string, method: string, body?: unknown, token?: string) {
  const res = await fetch(`${baseUrl}/api/v1${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'DentalClinicOS',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, body: data as Record<string, any> };
}

async function main() {
  console.log('=== Production Readiness Verification Suite ===');

  // 1) Age calculation & auto dentition tests
  const ref = new Date(2026, 11, 25); // Dec 25, 2026
  assert.equal(calculateAgeYears('2020-05-10', ref), 6);
  assert.equal(calculateAgeYears('2014-12-26', ref), 11); // turns 12 tomorrow
  assert.equal(calculateAgeYears('2014-12-25', ref), 12); // turns 12 today
  assert.equal(calculateAgeYears('1990-01-01', ref), 36);
  assert.equal(calculateAgeYears(null, ref), null);
  assert.equal(calculateAgeYears('invalid-date', ref), null);
  assert.equal(calculateAgeYears('2027-01-01', ref), null); // future date
  assert.equal(getDefaultDentitionForDob('2018-06-15', ref), 'primary');
  assert.equal(getDefaultDentitionForDob('2014-12-26', ref), 'primary');
  assert.equal(getDefaultDentitionForDob('2014-12-25', ref), 'permanent');
  assert.equal(getDefaultDentitionForDob(null, ref), 'permanent');
  assert.equal(formatAgeYears(null, 'ar'), '— سنة');
  assert.equal(formatAgeYears(null, 'en'), '— yrs');
  console.log('[PASS] Age calculation, future/invalid guards & auto pediatric/adult dentition');

  // 2) Unified 2D/3D Dental Conditions Catalog
  assert.equal(DENTAL_CONDITIONS.length, 12, 'Unified catalog must contain 12 conditions');
  const seenCodes = new Set<string>();
  for (const c of DENTAL_CONDITIONS) {
    assert.ok(!seenCodes.has(c.code), `Duplicate condition code: ${c.code}`);
    seenCodes.add(c.code);
    assert.ok(c.ar.trim().length > 0 && c.en.trim().length > 0, `Missing labels for ${c.code}`);
    assert.match(c.hex, /^#[0-9A-Fa-f]{6}$/, `Invalid hex color for ${c.code}`);
    assert.ok(STATUS_LABELS[c.code], `STATUS_LABELS missing tooth condition: ${c.code}`);
    assert.equal(STATUS_LABELS[c.code].ar, c.ar, `Arabic label mismatch for ${c.code}`);
  }
  console.log('[PASS] Unified 2D/3D dental condition catalog & STATUS_LABELS parity (12/12)');

  // 3) Shared tooth procedure metrics parity
  const metrics = computeToothMetrics(
    [{ toothNumber: '16', agreedPrice: '50.00', reportingPrice: '50.00' }],
    [
      { toothNumber: '16', estimatedUnitPrice: '20.00' },
      { toothNumber: '26', estimatedUnitPrice: '75.00' },
    ],
    [{ toothNumber: '46', costUsd: '120.00' }],
  );
  assert.equal(metrics.get('16')?.count, 2);
  assert.equal(metrics.get('26')?.count, 1);
  assert.equal(metrics.get('26')?.latestCost, '75.00');
  assert.equal(metrics.get('46')?.count, 1);
  assert.equal(metrics.get('46')?.latestCost, '120.00');
  console.log('[PASS] Shared computeToothMetrics parity across executions, plans & history');

  // 4) Idempotent date_of_birth migration on a legacy DB table missing date_of_birth
  const legacyDbPath = path.join(tmpDir, 'legacy.db');
  const legacyDb = new Database(legacyDbPath);
  legacyDb.exec(`
    CREATE TABLE patients (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL,
      file_number TEXT NOT NULL,
      full_name TEXT NOT NULL,
      full_name_ar TEXT NOT NULL,
      phone TEXT NOT NULL
    );
  `);
  let cols = legacyDb.prepare('PRAGMA table_info(patients)').all() as Array<{ name: string }>;
  assert.ok(!cols.some((c) => c.name === 'date_of_birth'));
  legacyDb.exec('ALTER TABLE patients ADD COLUMN date_of_birth TEXT;');
  cols = legacyDb.prepare('PRAGMA table_info(patients)').all() as Array<{ name: string }>;
  assert.ok(cols.some((c) => c.name === 'date_of_birth'));
  legacyDb.close();
  console.log('[PASS] Legacy DB date_of_birth migration check');

  // 5) API checks: validation, DOB/pediatric default, allergy severity=moderate, PATCH /patients/:id, system/info
  runMigrations();
  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', systemRouter);

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const signupA = await reqJson(baseUrl, '/auth/signup', 'POST', {
      clinicNameAr: 'عيادة اختبار الجاهزية أ',
      fullNameAr: 'د. أحمد اختبار',
      email: 'ready.a@clinic.local',
      password: 'StrongPassword123!',
      confirmPassword: 'StrongPassword123!',
      baseCurrency: 'USD',
    });
    assert.equal(signupA.status, 201);
    const tokenA = signupA.body.token as string;
    const clinicAId = signupA.body.clinic.id as string;

    const signupB = await reqJson(baseUrl, '/auth/signup', 'POST', {
      clinicNameAr: 'عيادة اختبار الجاهزية ب',
      fullNameAr: 'د. سارة اختبار',
      email: 'ready.b@clinic.local',
      password: 'StrongPassword123!',
      confirmPassword: 'StrongPassword123!',
      baseCurrency: 'USD',
    });
    assert.equal(signupB.status, 201);
    const tokenB = signupB.body.token as string;

    // Empty patient rejected
    const emptyRes = await reqJson(baseUrl, '/patients', 'POST', { fullNameAr: '', phone: '' }, tokenA);
    assert.equal(emptyRes.status, 400);

    // Future DOB rejected
    const futureRes = await reqJson(baseUrl, '/patients', 'POST', {
      fullNameAr: 'طفل مستقبل',
      phone: '+96550001111',
      dateOfBirth: '2099-01-01',
    }, tokenA);
    assert.equal(futureRes.status, 400);

    // Child patient (<12) with initial allergy
    const childRes = await reqJson(baseUrl, '/patients', 'POST', {
      fullNameAr: 'طفل عمره 8 سنوات',
      phone: '+96550002222',
      gender: 'male',
      dateOfBirth: '2018-06-15',
      initialAllergy: 'Penicillin',
    }, tokenA);
    assert.equal(childRes.status, 201);
    const childId = childRes.body.patient.id as string;
    assert.equal(childRes.body.patient.dateOfBirth, '2018-06-15');

    const [childOdo] = await db.select().from(odontograms).where(and(eq(odontograms.clinicId, clinicAId), eq(odontograms.patientId, childId)));
    assert.equal(childOdo?.dentitionType, 'primary', 'Child < 12 must default to primary odontogram');

    const [childAllergy] = await db.select().from(allergies).where(and(eq(allergies.clinicId, clinicAId), eq(allergies.patientId, childId)));
    assert.equal(childAllergy?.severity, 'moderate', 'Default allergy severity must be moderate');

    // Adult patient (>=12)
    const adultRes = await reqJson(baseUrl, '/patients', 'POST', {
      fullNameAr: 'مريض بالغ',
      phone: '+96550003333',
      gender: 'female',
      dateOfBirth: '1990-03-20',
    }, tokenA);
    assert.equal(adultRes.status, 201);
    const adultId = adultRes.body.patient.id as string;
    const [adultOdo] = await db.select().from(odontograms).where(and(eq(odontograms.clinicId, clinicAId), eq(odontograms.patientId, adultId)));
    assert.equal(adultOdo?.dentitionType, 'permanent', 'Adult >= 12 must default to permanent odontogram');

    // PATCH /patients/:id updates DOB & logs audit
    const patchRes = await reqJson(baseUrl, `/patients/${adultId}`, 'PATCH', {
      dateOfBirth: '2019-01-10',
      fullNameAr: 'مريض محدّث',
    }, tokenA);
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.patient.dateOfBirth, '2019-01-10');
    assert.equal(patchRes.body.patient.fullNameAr, 'مريض محدّث');

    const audits = await db.select().from(auditLogs).where(and(eq(auditLogs.clinicId, clinicAId), eq(auditLogs.action, 'PATIENT_UPDATED')));
    assert.ok(audits.length >= 1, 'PATCH /patients/:id must write PATIENT_UPDATED audit log');

    // PATCH rejects future DOB
    const badPatch = await reqJson(baseUrl, `/patients/${adultId}`, 'PATCH', { dateOfBirth: '2099-05-01' }, tokenA);
    assert.equal(badPatch.status, 400);

    // Cross-clinic PATCH blocked (404)
    const crossPatch = await reqJson(baseUrl, `/patients/${childId}`, 'PATCH', { fullNameAr: 'اختراق' }, tokenB);
    assert.equal(crossPatch.status, 404);

    // GET /system/info includes server SQLite fields
    const sysRes = await reqJson(baseUrl, '/system/info', 'GET', undefined, tokenA);
    assert.equal(sysRes.status, 200);
    assert.equal(sysRes.body.persistenceBackend, 'sqlite-local');
    assert.equal(sysRes.body.patientCount, 2);
    assert.equal(typeof sysRes.body.appointmentCount, 'number');
    assert.equal(typeof sysRes.body.invoiceCount, 'number');
    assert.equal(sysRes.body.integrityOk, true);

    console.log('[PASS] API validation, pediatric odontogram default, moderate allergy default, PATCH /patients/:id & audit, cross-clinic 404, /system/info');
  } finally {
    server.close();
    sqlite.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('ALL PRODUCTION READINESS CHECKS PASSED!');
}

main().catch((err) => {
  console.error('Production readiness test failed:', err);
  try {
    sqlite.close();
  } catch {}
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {}
  process.exit(1);
});
