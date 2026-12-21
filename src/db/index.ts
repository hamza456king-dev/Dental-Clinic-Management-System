import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.ts';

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
}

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
 * Safe for async/await Drizzle routes and guarantees atomic write serialization
 * inside a single Node.js process with zero SQLITE_BUSY interleaving.
 */
export async function withTx<T>(fn: (tx: BetterSQLite3Database<typeof schema>) => Promise<T>): Promise<T> {
  const prev = global._txQueue ?? Promise.resolve();
  let release!: () => void;
  global._txQueue = new Promise<void>((res) => {
    release = res;
  });

  await prev;
  try {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn(db);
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

// Keep a compatibility db.transaction override for any existing callers using async callbacks
export function isSqliteIntegrityOk(conn: Database.Database = sqlite): boolean {
  const row = conn.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined;
  return row?.integrity_check === 'ok';
}
