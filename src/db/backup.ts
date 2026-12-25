import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';
import { desc } from 'drizzle-orm';
import {
  BACKUPS_DIR,
  DB_PATH,
  db,
  ensureDataDirectories,
  isSqliteIntegrityOk,
  reopenDatabase,
  sqlite,
} from './index.ts';
import { backupHistory } from './schema.ts';
import { runMigrations } from './migrate.ts';

const MAX_BACKUPS_TO_KEEP = 30;

function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(filePath);
  hash.update(buf);
  return hash.digest('hex');
}

function safeBackupPath(filename: string): string {
  const base = path.basename(filename);
  if (!/^clinic-[\w.-]+\.db$/.test(base)) {
    throw new Error('INVALID_BACKUP_FILENAME');
  }
  const resolved = path.resolve(BACKUPS_DIR, base);
  if (!resolved.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('PATH_TRAVERSAL_BLOCKED');
  }
  return resolved;
}

export async function createDatabaseBackup(
  triggerType: 'auto' | 'manual' | 'pre_restore' = 'manual',
): Promise<{
  filename: string;
  sizeBytes: number;
  sha256: string;
  triggerType: string;
  verified: boolean;
  createdAt: string;
}> {
  ensureDataDirectories();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `clinic-${stamp}-${triggerType}.db`;
  const destPath = path.join(BACKUPS_DIR, filename);

  // Hot WAL-consistent SQLite backup
  await sqlite.backup(destPath);

  // Verify restored copy integrity immediately
  let verified = false;
  const checkConn = new Database(destPath, { readonly: true });
  try {
    verified = isSqliteIntegrityOk(checkConn);
  } finally {
    checkConn.close();
  }

  const stat = fs.statSync(destPath);
  const sha256 = computeFileSha256(destPath);
  fs.writeFileSync(`${destPath}.sha256`, `${sha256}  ${filename}\n`, 'utf8');

  const createdAt = new Date().toISOString();
  await db.insert(backupHistory).values({
    filename,
    sizeBytes: stat.size,
    sha256,
    triggerType,
    verified,
    createdAt,
  });

  pruneOldBackups();
  return { filename, sizeBytes: stat.size, sha256, triggerType, verified, createdAt };
}

export function pruneOldBackups(): void {
  ensureDataDirectories();
  const entries = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => /^clinic-[\w.-]+\.db$/.test(f))
    .map((f) => ({
      name: f,
      mtime: fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);

  for (const old of entries.slice(MAX_BACKUPS_TO_KEEP)) {
    try {
      fs.unlinkSync(path.join(BACKUPS_DIR, old.name));
      const sidecar = path.join(BACKUPS_DIR, `${old.name}.sha256`);
      if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
    } catch {
      // ignore prune error
    }
  }
}

export async function listBackups() {
  ensureDataDirectories();
  const dbRecords = await db.select().from(backupHistory).orderBy(desc(backupHistory.createdAt)).limit(50);
  const byName = new Map(dbRecords.map((r) => [r.filename, r]));

  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => /^clinic-[\w.-]+\.db$/.test(f))
    .map((f) => {
      const full = path.join(BACKUPS_DIR, f);
      const stat = fs.statSync(full);
      const rec = byName.get(f);
      return {
        filename: f,
        sizeBytes: stat.size,
        sha256: rec?.sha256 ?? computeFileSha256(full),
        triggerType: rec?.triggerType ?? 'manual',
        verified: rec?.verified ?? true,
        createdAt: rec?.createdAt ?? stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));

  return files;
}

export function verifyBackupFile(filename: string): {
  filename: string;
  sizeBytes: number;
  sha256: string;
  checksumVerified: boolean;
  integrityOk: boolean;
} {
  const sourcePath = safeBackupPath(filename);
  if (!fs.existsSync(sourcePath)) {
    throw new Error('BACKUP_NOT_FOUND');
  }

  const sidecarPath = `${sourcePath}.sha256`;
  const actualHash = computeFileSha256(sourcePath);
  let checksumVerified = false;
  if (fs.existsSync(sidecarPath)) {
    const expectedHash = fs.readFileSync(sidecarPath, 'utf8').trim().split(/\s+/)[0];
    if (expectedHash && expectedHash !== actualHash) {
      throw new Error('BACKUP_CHECKSUM_MISMATCH');
    }
    checksumVerified = Boolean(expectedHash && expectedHash === actualHash);
  }

  const checkConn = new Database(sourcePath, { readonly: true });
  let integrityOk = false;
  try {
    integrityOk = isSqliteIntegrityOk(checkConn);
  } finally {
    checkConn.close();
  }
  if (!integrityOk) {
    throw new Error('BACKUP_INTEGRITY_CHECK_FAILED');
  }

  const stat = fs.statSync(sourcePath);
  return {
    filename: path.basename(sourcePath),
    sizeBytes: stat.size,
    sha256: actualHash,
    checksumVerified,
    integrityOk,
  };
}

export async function restoreDatabaseFromBackup(
  filename: string,
  targetClinicId?: string,
): Promise<{
  ok: boolean;
  preRestoreBackup: string;
  restoredFrom: string;
}> {
  const sourcePath = safeBackupPath(filename);
  verifyBackupFile(filename);

  // Take safety snapshot of current live database before overwriting
  const safety = await createDatabaseBackup('pre_restore');

  // Checkpoint WAL and swap file cleanly
  try {
    sqlite.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // ignore
  }
  try {
    sqlite.close();
  } catch {
    // ignore
  }

  const stagedPath = `${DB_PATH}.restore.tmp`;
  fs.copyFileSync(sourcePath, stagedPath);

  const stagedConn = new Database(stagedPath);
  try {
    if (!isSqliteIntegrityOk(stagedConn)) {
      stagedConn.close();
      fs.unlinkSync(stagedPath);
      throw new Error('BACKUP_INTEGRITY_CHECK_FAILED');
    }

    if (targetClinicId) {
      const tables = stagedConn
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .all() as Array<{ name: string }>;

      stagedConn.exec('BEGIN TRANSACTION;');
      for (const t of tables) {
        const cols = stagedConn.pragma(`table_info("${t.name}")`) as Array<{ name: string }>;
        const hasClinicId = cols.some((c) => c.name === 'clinic_id');
        if (hasClinicId) {
          if (t.name === 'clinics') {
            stagedConn.prepare('DELETE FROM clinics WHERE id != ?').run(targetClinicId);
          } else {
            stagedConn.prepare(`DELETE FROM ${t.name} WHERE clinic_id != ?`).run(targetClinicId);
          }
        }
      }
      stagedConn.exec('COMMIT;');
    }
  } finally {
    stagedConn.close();
  }

  for (const suffix of ['-wal', '-shm']) {
    const side = `${DB_PATH}${suffix}`;
    if (fs.existsSync(side)) {
      fs.unlinkSync(side);
    }
  }

  fs.renameSync(stagedPath, DB_PATH);
  reopenDatabase();
  if (!isSqliteIntegrityOk()) {
    throw new Error('BACKUP_INTEGRITY_CHECK_FAILED');
  }
  runMigrations();

  return {
    ok: true,
    preRestoreBackup: safety.filename,
    restoredFrom: path.basename(sourcePath),
  };
}

let backupIntervalHandle: NodeJS.Timeout | null = null;

export function startDailyBackupScheduler(): void {
  if (backupIntervalHandle) return;

  const ensureDailyBackup = async () => {
    try {
      ensureDataDirectories();
      const todayPrefix = `clinic-${new Date().toISOString().slice(0, 10)}`;
      const existing = fs
        .readdirSync(BACKUPS_DIR)
        .some((f) => f.startsWith(todayPrefix) && f.endsWith('.db'));
      if (!existing && fs.existsSync(DB_PATH) && fs.statSync(DB_PATH).size > 0) {
        await createDatabaseBackup('auto');
      }
    } catch (err) {
      console.error('Automatic daily backup error:', err);
    }
  };

  void ensureDailyBackup();
  backupIntervalHandle = setInterval(() => {
    void ensureDailyBackup();
  }, 6 * 60 * 60 * 1000);
}
