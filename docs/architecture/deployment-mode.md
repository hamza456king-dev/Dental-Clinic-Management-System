# Deployment Mode & Persistence Contract (PR-1)

## Current Persistence Backend
This repository currently ships with the **`sqlite-local`** driver (`better-sqlite3` with `WAL`, `foreign_keys = ON`, `busy_timeout = 5000`) and local disk directories under `DATA_DIR`:
- `DATA_DIR/clinic.db` (database)
- `DATA_DIR/files/` (radiographs and clinical attachments)
- `DATA_DIR/backups/` (hot WAL-safe `.db` backups with `.sha256` sidecars)

## Supported Modes (`DEPLOYMENT_MODE`)

### 1. `DEPLOYMENT_MODE=local` / `DEPLOYMENT_MODE=electron` (Active)
- **Single-instance only**: Horizontal scaling (`MAX_INSTANCES > 1` / multiple replicas) is **NOT supported**.
- **In-process serialization**: `withTx` (`src/db/index.ts`) serializes transactions inside a single Node.js process using `BEGIN IMMEDIATE` and an async queue. Nested calls within the same async context use SQLite `SAVEPOINT`s to avoid deadlocks.
- **Cross-process protection**: `server.ts` acquires an exclusive PID-verified lock file (`DATA_DIR/.server.lock`) via `acquireInstanceLock`. Starting a second live server process against the same `DATA_DIR` fails fast with `INSTANCE_LOCK_CONFLICT`. Stale locks from dead PIDs are automatically reclaimed.
- **Backups**: Hot WAL-consistent backups are written by `createDatabaseBackup()` and verified via `verifyBackupFile()` (filename safety, `.sha256` sidecar check, and read-only `PRAGMA integrity_check`).

### 2. `DEPLOYMENT_MODE=cloud` (Guarded Fail-Fast)
Cloud Run and multi-replica deployments have ephemeral container filesystems and require:
- A shared persistent relational database (`DATABASE_URL`, e.g., Cloud SQL for PostgreSQL) with database-level row locks (`SELECT ... FOR UPDATE`).
- Durable object storage (`OBJECT_STORAGE_BUCKET`, e.g., Cloud Storage / S3) for `files/` and `backups/`.

Because this build still uses `sqlite-local`, setting `DEPLOYMENT_MODE=cloud` **intentionally fails fast** at startup (in `assertDeploymentConfig()`, `src/db/index.ts`, and `src/db/migrate.ts`) so production deployments cannot silently write clinical records to ephemeral storage.

### 3. Production Cloud Run Guard
When `NODE_ENV=production` and Cloud Run is detected (`K_SERVICE` or `CLOUD_RUN_JOB`):
- Unset `DEPLOYMENT_MODE` fails fast (`EPHEMERAL_CLOUD_RUN_BLOCKED`).
- `DEPLOYMENT_MODE=local` without `LOCAL_PERSISTENT_VOLUME_CONFIRMED=true` fails fast (`EPHEMERAL_STORAGE_RISK`).
- `MAX_INSTANCES > 1` on SQLite fails fast (`HORIZONTAL_SCALING_UNSUPPORTED`).
