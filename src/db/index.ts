import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.ts';
import { resolveDeploymentConfig, type DeploymentConfig } from './deploymentConfig.ts';

export const DEPLOYMENT_CONFIG: DeploymentConfig = resolveDeploymentConfig();

if (DEPLOYMENT_CONFIG.mode === 'cloud') {
  throw new Error(
    'CLOUD_PERSISTENCE_NOT_ENABLED: src/db/index.ts is the sqlite-local driver and cannot run under DEPLOYMENT_MODE=cloud.',
  );
}

export const DATA_DIR = path.resolve(
  process.env['DATA_DIR'] || path.join(process.cwd(), 'data'),
);
export const DB_PATH = path.join(DATA_DIR, 'clinic.db');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
export const FILES_DIR = path.join(DATA_DIR, 'files');

export function ensureDataDirectories(): void {
  for (const dir of [DATA_DIR, BACKUPS_DIR, FILES_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
}

function openSqlite(): Database.Database {
  ensureDataDirectories();
  const conn = new Database(DB_PATH);
  conn.pragma('journal_mode = WAL');
  conn.pragma('synchronous = NORMAL');
  conn.pragma('foreign_keys = ON');
  conn.pragma('busy_timeout = 5000');
  return conn;
}

declare global {
  var _sqliteConn: Database.Database | undefined;
  var _drizzleDb: BetterSQLite3Database<typeof schema> | undefined;
  var _txQueue: Promise<unknown> | undefined;
  var _txSavepointCounter: number | undefined;
}

const txContext = new AsyncLocalStorage<{ active: true }>();

export let sqlite: Database.Database = global._sqliteConn ?? (global._sqliteConn = openSqlite());
export let db: BetterSQLite3Database<typeof schema> =
  global._drizzleDb ?? (global._drizzleDb = drizzle(sqlite, { schema }));

export function reopenDatabase(): void {
  try {
    sqlite.close();
  } catch {
    // ignore close error if already closed
  }
  sqlite = openSqlite();
  db = drizzle(sqlite, { schema });
  global._sqliteConn = sqlite;
  global._drizzleDb = db;
}

/**
 * Serialized async transaction helper using SQLite BEGIN IMMEDIATE.
 *
 * Concurrency contract:
 * - Safe for async/await Drizzle routes inside a SINGLE Node.js process
 *   (enforced at runtime via the DATA_DIR `.server.lock` in server.ts).
 * - NOT safe for multi-instance horizontal scaling; cloud/multi-replica deployments
 *   must use PostgreSQL transactions with row-level locks (`SELECT ... FOR UPDATE`).
 * - Nested calls within the same async context use SQLite SAVEPOINTs to avoid deadlocks.
 */
export async function withTx<T>(fn: (tx: BetterSQLite3Database<typeof schema>) => Promise<T>): Promise<T> {
  if (resolveDeploymentConfig().mode === 'cloud') {
    throw new Error(
      'CLOUD_SQLITE_TX_UNSUPPORTED: withTx uses single-process SQLite serialization and cannot run in DEPLOYMENT_MODE=cloud.',
    );
  }

  if (txContext.getStore()?.active) {
    const seq = (global._txSavepointCounter = (global._txSavepointCounter ?? 0) + 1);
    const sp = `dcos_sp_${seq}`;
    sqlite.exec(`SAVEPOINT ${sp}`);
    try {
      const result = await fn(db);
      sqlite.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (err) {
      try {
        sqlite.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
        sqlite.exec(`RELEASE SAVEPOINT ${sp}`);
      } catch {
        // outer transaction handles rollback if connection invalidated
      }
      throw err;
    }
  }

  const prev = global._txQueue ?? Promise.resolve();
  let release!: () => void;
  global._txQueue = new Promise<void>((res) => {
    release = res;
  });

  await prev;
  try {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = await txContext.run({ active: true }, () => fn(db));
      sqlite.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        sqlite.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      throw err;
    }
  } finally {
    release();
  }
}

// Keep a compatibility helper for integrity verification (used by /api/health and backups)
export function isSqliteIntegrityOk(conn: Database.Database = sqlite): boolean {
  const row = conn.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined;
  return row?.integrity_check === 'ok';
}
