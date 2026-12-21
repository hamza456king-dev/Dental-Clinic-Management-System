import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Run completely isolated in a temporary DATA_DIR so production/dev clinic.db is untouched
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-offline-test-'));
process.env['DATA_DIR'] = tempDir;

async function main() {
  const { runMigrations } = await import('../db/migrate.ts');
  const { sqlite, isSqliteIntegrityOk, db } = await import('../db/index.ts');
  const { hashPassword, verifyPassword, signJwt, verifyJwt } = await import('../lib/local-auth.ts');
  const { appendAuditLog, verifyAuditChain } = await import('../lib/audit.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { seedFiveSamplePatients } = await import('../db/seed-local.ts');
  const { createDatabaseBackup, listBackups, restoreDatabaseFromBackup } = await import('../db/backup.ts');
  const { auditLogs, patients } = await import('../db/schema.ts');
  const { eq } = await import('drizzle-orm');

  console.log('1) Running idempotent SQLite migrations...');
  runMigrations();
  const journalMode = sqlite.pragma('journal_mode', { simple: true });
  const foreignKeys = sqlite.pragma('foreign_keys', { simple: true });
  assert.strictEqual(journalMode, 'wal', 'SQLite must run in WAL mode');
  assert.strictEqual(foreignKeys, 1, 'SQLite foreign_keys must be ON');
  assert.strictEqual(isSqliteIntegrityOk(), true, 'SQLite integrity must be ok');

  const tableRows = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as Array<{ name: string }>;
  assert.ok(tableRows.length >= 61, `Expected >= 61 tables, got ${tableRows.length}`);
  console.log(`   OK: ${tableRows.length} tables, WAL mode, FK ON.`);

  console.log('2) Testing scrypt password hashing & HS256 JWT...');
  const pwHash = hashPassword('StrongP@ss123');
  assert.strictEqual(verifyPassword('StrongP@ss123', pwHash), true);
  assert.strictEqual(verifyPassword('WrongPassword', pwHash), false);
  const jwt = signJwt({ sub: 'u1', cid: 'c1', sid: 's1', role: 'owner' });
  const decoded = verifyJwt(jwt);
  assert.strictEqual(decoded?.sub, 'u1');
  assert.strictEqual(decoded?.role, 'owner');
  console.log('   OK: scrypt + timingSafeEqual + HS256 JWT passed.');

  console.log('3) Initializing first clinic & seeding 5 sample patients...');
  const initRes = await initializeFirstClinic({
    clinicName: 'Test Offline Clinic',
    clinicNameAr: 'عيادة اختبار محلية',
    branchNameAr: 'الفرع الرئيسي',
    baseCurrency: 'USD',
    reportingCurrency: 'USD',
    defaultToothScheme: 'FDI',
    sypPerUsdRate: '15000',
    adminFullName: 'Dr. Owner',
    adminFullNameAr: 'د. المالك',
    username: 'owner_test',
    email: 'owner@clinic.local',
    password: 'StrongP@ss123',
  });
  const clinicId = initRes.clinic.id;
  await seedFiveSamplePatients(clinicId, initRes.branch.id, initRes.chair.id, initRes.user.id);
  const pRows = await db.select().from(patients).where(eq(patients.clinicId, clinicId));
  assert.ok(pRows.length >= 5, `Expected >= 5 seeded patients, got ${pRows.length}`);
  console.log(`   OK: Seeded ${pRows.length} complete patients.`);

  console.log('4) Testing SQLite FTS5 global patient search...');
  const ftsHits = sqlite
    .prepare(
      `SELECT p.id, p.file_number FROM patients_fts f JOIN patients p ON p.id = f.patient_id WHERE patients_fts MATCH ? AND p.clinic_id = ?`,
    )
    .all('P*', clinicId);
  assert.ok(ftsHits.length >= 5, 'FTS5 search must find seeded P- patients');
  console.log(`   OK: FTS5 returned ${ftsHits.length} hits.`);

  console.log('5) Testing SHA-256 audit hash chain & tamper detection...');
  await appendAuditLog(db, {
    clinicId,
    actorEmail: 'owner@clinic.local',
    action: 'TEST_CHAIN_CHECK',
    entityType: 'system',
    entityId: '1',
  });
  const validCheck = await verifyAuditChain(clinicId);
  assert.strictEqual(validCheck.valid, true, 'Audit chain must initially be valid');

  // Create hot backup BEFORE tampering!
  console.log('6) Testing hot WAL-safe backup & SHA-256 sidecar...');
  const backup = await createDatabaseBackup('manual');
  const allBackups = await listBackups();
  assert.ok(allBackups.length >= 1, 'Backup list must contain created backup');
  assert.strictEqual(allBackups[0].sha256, backup.sha256);

  // Tamper with audit log row and confirm chain verification detects it
  const firstAudit = await db.select().from(auditLogs).where(eq(auditLogs.clinicId, clinicId)).limit(1);
  sqlite.prepare('UPDATE audit_logs SET action = ? WHERE id = ?').run('TAMPERED_ACTION', firstAudit[0].id);
  const tamperedCheck = await verifyAuditChain(clinicId);
  assert.strictEqual(tamperedCheck.valid, false, 'Audit chain verifier MUST detect tampered record');
  console.log('   OK: Tamper detected cleanly.');

  // Restore clean backup and verify chain is valid again!
  console.log('7) Testing verified backup restore...');
  await restoreDatabaseFromBackup(backup.filename);
  const restoredCheck = await verifyAuditChain(clinicId);
  assert.strictEqual(restoredCheck.valid, true, 'Audit chain must be valid again after backup restore');
  console.log('   OK: Backup restore verified and integrity restored.');

  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log('\nALL OFFLINE-FIRST VERIFICATION TESTS PASSED!');
}

main().catch((err) => {
  console.error('Offline verification failed:', err);
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
  process.exit(1);
});
