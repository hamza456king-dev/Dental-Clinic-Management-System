import fs from 'fs';
import { DB_PATH, BACKUPS_DIR, FILES_DIR, reopenDatabase } from './index.ts';
import { runMigrations } from './migrate.ts';

async function main() {
  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
  for (const sidecar of [`${DB_PATH}-wal`, `${DB_PATH}-shm`]) {
    if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
  }
  if (fs.existsSync(FILES_DIR)) {
    fs.rmSync(FILES_DIR, { recursive: true, force: true });
    fs.mkdirSync(FILES_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
  reopenDatabase();
  runMigrations();
  console.log('Local SQLite database cleanly reset and migrated:', DB_PATH);
}

main().catch((err) => {
  console.error('Reset failed:', err);
  process.exit(1);
});
