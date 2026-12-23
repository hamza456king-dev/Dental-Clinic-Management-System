import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Create isolated temporary DATA_DIR BEFORE importing any DB module
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-pr1-deploy-'));
const defaultDataDir = path.resolve(process.cwd(), 'data');
assert.notEqual(
  path.resolve(tempRoot),
  defaultDataDir,
  'Safety abort: temp DATA_DIR resolved to ./data',
);
process.env['DATA_DIR'] = tempRoot;
process.env['DEPLOYMENT_MODE'] = 'local';

async function runTests(): Promise<void> {
  const {
    resolveDeploymentConfig,
    assertDeploymentConfig,
    acquireInstanceLock,
  } = await import('../db/deploymentConfig.ts');
  const { db, sqlite, withTx } = await import('../db/index.ts');
  const { runMigrations, assertMigrationModeCompatible } = await import('../db/migrate.ts');
  const { createDatabaseBackup, verifyBackupFile } = await import('../db/backup.ts');
  const { clinics } = await import('../db/schema.ts');
  const { eq } = await import('drizzle-orm');

  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  };

  await check('P1.1 Invalid DEPLOYMENT_MODE fails fast', () => {
    assert.throws(
      () => resolveDeploymentConfig({ DEPLOYMENT_MODE: 'cluster' }),
      /INVALID_DEPLOYMENT_MODE/,
    );
  });

  await check('P1.2 DEPLOYMENT_MODE=cloud missing DATABASE_URL/OBJECT_STORAGE_BUCKET fails fast', () => {
    assert.throws(
      () => assertDeploymentConfig({ DEPLOYMENT_MODE: 'cloud', NODE_ENV: 'production' }),
      /CLOUD_CONFIG_MISSING/,
    );
    assert.throws(
      () =>
        assertDeploymentConfig({
          DEPLOYMENT_MODE: 'cloud',
          DATABASE_URL: 'postgres://user:pass@host/db',
        }),
      /OBJECT_STORAGE_BUCKET/,
    );
  });

  await check('P1.3 DEPLOYMENT_MODE=cloud fails fast on sqlite-local driver even when env vars exist', () => {
    assert.throws(
      () =>
        assertDeploymentConfig({
          DEPLOYMENT_MODE: 'cloud',
          DATABASE_URL: 'postgres://user:pass@host/db',
          OBJECT_STORAGE_BUCKET: 'clinic-bucket',
        }),
      /CLOUD_PERSISTENCE_NOT_ENABLED/,
    );
    assert.throws(
      () => assertMigrationModeCompatible({ DEPLOYMENT_MODE: 'cloud' }),
      /CLOUD_MIGRATION_REQUIRED/,
    );
  });

  await check('P1.4 Production Cloud Run warns by default and fails fast with STRICT_PERSISTENCE_GUARD=true', () => {
    const defaultCloudRun = assertDeploymentConfig({
      NODE_ENV: 'production',
      K_SERVICE: 'dental-clinic-os',
    });
    assert.equal(defaultCloudRun.mode, 'local');
    assert.ok(
      defaultCloudRun.warnings.some((w) => w.includes('Cloud Run production detected')),
      'Expected loud Cloud Run ephemeral storage warning',
    );
    assert.throws(
      () =>
        assertDeploymentConfig({
          NODE_ENV: 'production',
          K_SERVICE: 'dental-clinic-os',
          STRICT_PERSISTENCE_GUARD: 'true',
        }),
      /EPHEMERAL_CLOUD_RUN_BLOCKED/,
    );
  });

  await check('P1.5 Production Cloud Run local mode requires LOCAL_PERSISTENT_VOLUME_CONFIRMED=true when STRICT_PERSISTENCE_GUARD=true', () => {
    assert.throws(
      () =>
        assertDeploymentConfig({
          NODE_ENV: 'production',
          K_SERVICE: 'dental-clinic-os',
          DEPLOYMENT_MODE: 'local',
          STRICT_PERSISTENCE_GUARD: 'true',
        }),
      /EPHEMERAL_STORAGE_RISK/,
    );
    const ok = assertDeploymentConfig({
      NODE_ENV: 'production',
      K_SERVICE: 'dental-clinic-os',
      DEPLOYMENT_MODE: 'local',
      STRICT_PERSISTENCE_GUARD: 'true',
      LOCAL_PERSISTENT_VOLUME_CONFIRMED: 'true',
    });
    assert.equal(ok.mode, 'local');
    assert.equal(ok.horizontalScalingSupported, false);
  });

  await check('P1.6 MAX_INSTANCES > 1 fails fast on local SQLite mode', () => {
    assert.throws(
      () =>
        assertDeploymentConfig({
          DEPLOYMENT_MODE: 'local',
          MAX_INSTANCES: '2',
        }),
      /HORIZONTAL_SCALING_UNSUPPORTED/,
    );
  });

  await check('P1.7 Electron mode succeeds and dev Cloud Run defaults to local with warning', () => {
    const electronCfg = assertDeploymentConfig({
      NODE_ENV: 'production',
      DEPLOYMENT_MODE: 'electron',
    });
    assert.equal(electronCfg.mode, 'electron');
    assert.equal(electronCfg.horizontalScalingSupported, false);

    const devPreviewCfg = assertDeploymentConfig({
      NODE_ENV: 'development',
      K_SERVICE: 'preview-svc',
    });
    assert.equal(devPreviewCfg.mode, 'local');
    assert.ok(
      devPreviewCfg.warnings.some((w) => w.includes('Ephemeral Cloud Run runtime')),
      'Expected ephemeral preview warning',
    );
  });

  await check('P1.8 acquireInstanceLock blocks live second PID, reclaims stale PID, and releases cleanly', () => {
    const lockDir = path.join(tempRoot, 'lock-test');
    fs.mkdirSync(lockDir, { recursive: true });
    const lockPath = path.join(lockDir, '.server.lock');

    const release = acquireInstanceLock(lockDir, { pid: process.pid, mode: 'local' });
    assert.ok(fs.existsSync(lockPath), 'Lock file must exist after acquire');

    // Simulate another process trying to acquire while current PID is alive
    assert.throws(
      () => acquireInstanceLock(lockDir, { pid: process.pid + 12345, mode: 'local' }),
      /INSTANCE_LOCK_CONFLICT/,
    );

    release();
    assert.equal(fs.existsSync(lockPath), false, 'Lock file must be deleted on release');

    // Write a stale lock pointing to a non-existent PID and verify reclamation
    const deadPid = 999999;
    fs.writeFileSync(
      lockPath,
      JSON.stringify({ pid: deadPid, mode: 'local', startedAt: new Date().toISOString() }),
      'utf8',
    );
    const releaseReclaimed = acquireInstanceLock(lockDir, { pid: process.pid, mode: 'local' });
    const payload = JSON.parse(fs.readFileSync(lockPath, 'utf8')) as { pid: number };
    assert.equal(payload.pid, process.pid);
    releaseReclaimed();
    assert.equal(fs.existsSync(lockPath), false);
  });

  await check('P1.9 withTx serializes concurrent writes and supports nested SAVEPOINT rollback safely', async () => {
    runMigrations();
    assert.equal(sqlite.pragma('journal_mode', { simple: true }), 'wal');
    assert.equal(sqlite.pragma('foreign_keys', { simple: true }), 1);

    sqlite.exec(
      `CREATE TABLE IF NOT EXISTS _pr1_counter (id TEXT PRIMARY KEY, val INTEGER NOT NULL);`,
    );
    sqlite.prepare(`INSERT OR REPLACE INTO _pr1_counter (id, val) VALUES ('c1', 0)`).run();

    // Run 10 concurrent increments through withTx
    await Promise.all(
      Array.from({ length: 10 }, () =>
        withTx(async () => {
          const row = sqlite
            .prepare(`SELECT val FROM _pr1_counter WHERE id = 'c1'`)
            .get() as { val: number };
          await new Promise((r) => setTimeout(r, 2));
          sqlite.prepare(`UPDATE _pr1_counter SET val = ? WHERE id = 'c1'`).run(row.val + 1);
        }),
      ),
    );

    const afterParallel = sqlite
      .prepare(`SELECT val FROM _pr1_counter WHERE id = 'c1'`)
      .get() as { val: number };
    assert.equal(afterParallel.val, 10, 'All 10 concurrent increments must persist without lost update');

    // Verify nested re-entrant SAVEPOINT rollback does not deadlock or corrupt outer tx
    await withTx(async () => {
      sqlite.prepare(`UPDATE _pr1_counter SET val = 20 WHERE id = 'c1'`).run();
      await assert.rejects(
        () =>
          withTx(async () => {
            sqlite.prepare(`UPDATE _pr1_counter SET val = 999 WHERE id = 'c1'`).run();
            throw new Error('INNER_ROLLBACK');
          }),
        /INNER_ROLLBACK/,
      );
    });

    const afterNested = sqlite
      .prepare(`SELECT val FROM _pr1_counter WHERE id = 'c1'`)
      .get() as { val: number };
    assert.equal(afterNested.val, 20, 'Inner savepoint rollback must preserve outer transaction value');
    sqlite.exec(`DROP TABLE _pr1_counter;`);
  });

  await check('P1.10 Local WAL backup verification succeeds on valid backup and rejects tampered file', async () => {
    await db.insert(clinics).values({
      id: 'pr1-clinic',
      name: 'PR1 Clinic',
      nameAr: 'عيادة اختبار PR1',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      createdAt: new Date().toISOString(),
    });
    const [found] = await db.select().from(clinics).where(eq(clinics.id, 'pr1-clinic')).limit(1);
    assert.ok(found, 'Clinic row should persist before backup');

    const backup = await createDatabaseBackup('manual');
    const verified = verifyBackupFile(backup.filename);
    assert.equal(verified.checksumVerified, true);
    assert.equal(verified.integrityOk, true);
    assert.equal(verified.sha256, backup.sha256);

    // Tamper with the backup copy inside temp DATA_DIR and assert checksum rejection
    const backupFilePath = path.join(tempRoot, 'backups', backup.filename);
    fs.appendFileSync(backupFilePath, Buffer.from('corrupt-byte'));
    assert.throws(() => verifyBackupFile(backup.filename), /BACKUP_CHECKSUM_MISMATCH/);
  });

  console.log(`\nPR-1 DEPLOYMENT & CONCURRENCY TESTS PASSED: ${passed}/10`);
}

runTests()
  .catch((err) => {
    console.error('PR-1 verification failed:', err);
    process.exitCode = 1;
  })
  .finally(() => {
    try {
      const resolved = path.resolve(tempRoot);
      if (resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) && resolved !== defaultDataDir) {
        fs.rmSync(resolved, { recursive: true, force: true });
      }
    } catch {
      // ignore cleanup error
    }
  });
