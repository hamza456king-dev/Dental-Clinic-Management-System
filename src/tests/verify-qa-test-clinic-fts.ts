import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dental-qa-fts-test-'));
  process.env['DATA_DIR'] = tempDir;
  process.env['NODE_ENV'] = 'test';

  let server: Server | null = null;
  const originalNodeEnv = process.env['NODE_ENV'];

  try {
    const { runMigrations, ensurePatientFtsTable } = await import('../db/migrate.ts');
    const {
      provisionOrResetQaTestClinic,
      purgeOnlyQaTestClinicRows,
      isQaTestClinicEnabled,
      QA_TEST_CLINIC_ID,
      QA_MANAGER_USERNAME,
    } = await import('../services/qaTestClinic.ts');
    const { sqlite, db } = await import('../db/index.ts');
    const { clinics, patients } = await import('../db/schema.ts');
    const { setupRouter } = await import('../routes/setup.ts');

    // 1. Run standard migrations
    runMigrations();

    // 2. Insert a real non-TEST clinic and non-TEST patient to verify isolation (Requirement 5.c)
    const REAL_CLINIC_ID = 'real-clinic-permanent-001';
    const REAL_PATIENT_ID = 'real-patient-permanent-001';

    await db.insert(clinics).values({
      id: REAL_CLINIC_ID,
      name: 'Real Clinic (Must Not Be Deleted)',
      nameAr: 'العيادة الحقيقية (ممنوع الحذف)',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      phone: '+965 1111 2222',
    });

    await db.insert(patients).values({
      id: REAL_PATIENT_ID,
      clinicId: REAL_CLINIC_ID,
      fileNumber: 'REAL-999',
      fullName: 'Real Permanent Patient',
      fullNameAr: 'مريض حقيقي دائم',
      phone: '+965 9999 8888',
      gender: 'female',
      isSample: false,
    });

    // Verify non-TEST clinic & patient exist
    const realClinicBefore = sqlite
      .prepare('SELECT id, name FROM clinics WHERE id = ?')
      .get(REAL_CLINIC_ID) as { id: string; name: string } | undefined;
    assert.ok(realClinicBefore, 'Real clinic must exist before tests');

    const realPatientBefore = sqlite
      .prepare('SELECT id, full_name FROM patients WHERE id = ?')
      .get(REAL_PATIENT_ID) as { id: string; full_name: string } | undefined;
    assert.ok(realPatientBefore, 'Real patient must exist before tests');

    // 3. Requirement 5.a: Specifically drop patients_fts to simulate a database without patients_fts
    // Note: DROP TABLE patients_fts will leave triggers on patients or remove them depending on SQLite
    // Let's explicitly recreate dangling triggers to simulate the exact production bug report
    sqlite.exec('DROP TABLE IF EXISTS patients_fts;');

    // Verify patients_fts is completely absent from sqlite_master
    const ftsCheckBefore = sqlite
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'")
      .get();
    assert.equal(ftsCheckBefore, undefined, 'patients_fts must not exist before Requirement 5.a test');

    // Ensure dangling trigger exists to simulate the exact trigger failure
    sqlite.exec(`
      CREATE TRIGGER IF NOT EXISTS patients_ad AFTER DELETE ON patients BEGIN
        DELETE FROM patients_fts WHERE patient_id = old.id;
      END;
      CREATE TRIGGER IF NOT EXISTS patients_ai AFTER INSERT ON patients BEGIN
        INSERT INTO patients_fts(patient_id, clinic_id, file_number, full_name, full_name_ar, phone, notes)
        VALUES (new.id, new.clinic_id, new.file_number, new.full_name, new.full_name_ar, new.phone, COALESCE(new.notes, ''));
      END;
    `);

    console.log('[Test 5.a] Provisioning QA TEST clinic from a database without patients_fts...');
    const result1 = await provisionOrResetQaTestClinic();
    assert.equal(result1.clinicId, QA_TEST_CLINIC_ID, 'Provision result must match QA_TEST_CLINIC_ID');
    assert.equal(result1.manager.username, QA_MANAGER_USERNAME, 'Manager username must match');
    assert.ok(result1.ephemeralPassword.startsWith('QA-'), 'Ephemeral password must be generated');

    // Verify patients_fts now exists
    const ftsCheckAfter = sqlite
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'")
      .get();
    assert.ok(ftsCheckAfter, 'patients_fts must exist after provisioning');

    // Verify QA patient was inserted
    const qaPatient = sqlite
      .prepare('SELECT id, full_name FROM patients WHERE clinic_id = ?')
      .get(QA_TEST_CLINIC_ID) as { id: string; full_name: string } | undefined;
    assert.ok(qaPatient, 'QA TEST patient must be seeded');
    console.log('✓ [Test 5.a PASSED] QA TEST clinic provisioning succeeded on database without patients_fts');

    // 4. Requirement 5.b: Re-provisioning (provision/reset a second time) succeeds
    console.log('[Test 5.b] Re-provisioning (resetting) QA TEST clinic a second time...');
    const result2 = await provisionOrResetQaTestClinic();
    assert.equal(result2.clinicId, QA_TEST_CLINIC_ID, 'Second provision must match QA_TEST_CLINIC_ID');
    assert.ok(result2.ephemeralPassword.startsWith('QA-'), 'Second ephemeral password must be generated');
    console.log('✓ [Test 5.b PASSED] Re-provisioning (provision/reset second time) succeeded');

    // 5. Requirement 5.c: Non-TEST data is preserved (zero deletion of real data)
    console.log('[Test 5.c] Verifying non-TEST clinic and patient remain untouched...');
    const realClinicAfter = sqlite
      .prepare('SELECT id, name FROM clinics WHERE id = ?')
      .get(REAL_CLINIC_ID) as { id: string; name: string } | undefined;
    assert.ok(realClinicAfter, 'Real non-TEST clinic must remain in database');
    assert.equal(realClinicAfter.name, 'Real Clinic (Must Not Be Deleted)');

    const realPatientAfter = sqlite
      .prepare('SELECT id, full_name FROM patients WHERE id = ?')
      .get(REAL_PATIENT_ID) as { id: string; full_name: string } | undefined;
    assert.ok(realPatientAfter, 'Real non-TEST patient must remain in database');
    assert.equal(realPatientAfter.full_name, 'Real Permanent Patient');
    console.log('✓ [Test 5.c PASSED] Non-TEST data was completely preserved');

    // 6. Requirement 5.d: Production environment guard rejects
    console.log('[Test 5.d] Verifying production environment guard...');
    process.env['NODE_ENV'] = 'production';
    assert.equal(isQaTestClinicEnabled(), false, 'isQaTestClinicEnabled() must return false in production');

    let threwInProd = false;
    try {
      await provisionOrResetQaTestClinic();
    } catch (err: unknown) {
      threwInProd = (err as Error).message === 'QA_TEST_CLINIC_DISABLED';
    }
    assert.equal(threwInProd, true, 'provisionOrResetQaTestClinic must throw QA_TEST_CLINIC_DISABLED in production');

    // Also test HTTP route under production
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/setup', setupRouter);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server!.address() as { port: number };
    const res = await fetch(`http://127.0.0.1:${addr.port}/api/v1/setup/qa/test-clinic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(res.status, 403, 'POST /api/v1/setup/qa/test-clinic must return 403 in production');
    const body = (await res.json()) as { error?: string };
    assert.ok(body.error?.includes('QA_TEST_CLINIC_DISABLED'), 'Error must contain QA_TEST_CLINIC_DISABLED');
    console.log('✓ [Test 5.d PASSED] Production guard rejected provisioning with HTTP 403 and disabled flag');

    console.log('\n========================================');
    console.log('ALL ACCEPTANCE TESTS (5.a, 5.b, 5.c, 5.d) PASSED SUCCESSFULLY!');
    console.log('========================================\n');
  } finally {
    process.env['NODE_ENV'] = originalNodeEnv;
    if (server) {
      await new Promise<void>((resolve) => (server as Server).close(() => resolve()));
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  }
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
