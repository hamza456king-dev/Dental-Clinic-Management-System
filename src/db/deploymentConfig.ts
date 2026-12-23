import fs from 'fs';
import path from 'path';
import { readOptionalEnvValue } from '../lib/env.ts';

export type DeploymentMode = 'local' | 'electron' | 'cloud';

export type PersistenceBackend = 'sqlite-local';

export interface DeploymentConfig {
  mode: DeploymentMode;
  explicitMode: boolean;
  isProduction: boolean;
  isCloudRunRuntime: boolean;
  persistenceBackend: PersistenceBackend;
  horizontalScalingSupported: boolean;
  maxInstances: number;
  hasDatabaseUrl: boolean;
  hasObjectStorageBucket: boolean;
  persistentVolumeConfirmed: boolean;
  warnings: string[];
}

const VALID_MODES: ReadonlySet<DeploymentMode> = new Set<DeploymentMode>(['local', 'electron', 'cloud']);

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`INVALID_MAX_INSTANCES: MAX_INSTANCES must be a positive integer, got "${raw}".`);
  }
  return parsed;
}

function isTruthyFlag(raw: string | undefined): boolean {
  if (!raw) return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // EPERM means the process exists but belongs to another user
    return code === 'EPERM';
  }
}

/**
 * Pure resolver for runtime deployment mode and persistence policy.
 *
 * Architectural contract:
 * - Current build ships with the SQLite (`better-sqlite3`) persistence driver
 *   and single-process `withTx` serialization (`BEGIN IMMEDIATE` + in-memory queue).
 * - `local` and `electron` modes support single-instance execution only (NO horizontal scaling).
 * - `cloud` mode requires PostgreSQL (`DATABASE_URL`) + Object Storage (`OBJECT_STORAGE_BUCKET`)
 *   and fails fast while running on the SQLite driver so production Cloud Run deployments
 *   cannot silently write clinical data to ephemeral container storage.
 */
export function resolveDeploymentConfig(env: NodeJS.ProcessEnv = process.env): DeploymentConfig {
  const isProduction = env['NODE_ENV'] === 'production';
  const isCloudRunRuntime = Boolean(env['K_SERVICE'] || env['CLOUD_RUN_JOB']);
  const rawMode = env['DEPLOYMENT_MODE']?.trim().toLowerCase();
  const explicitMode = Boolean(rawMode);

  let mode: DeploymentMode;
  if (!rawMode) {
    mode = 'local';
  } else if (VALID_MODES.has(rawMode as DeploymentMode)) {
    mode = rawMode as DeploymentMode;
  } else {
    throw new Error(
      `INVALID_DEPLOYMENT_MODE: "${env['DEPLOYMENT_MODE']}" is invalid. Expected one of: local, electron, cloud.`,
    );
  }

  const maxInstances = parsePositiveInt(env['MAX_INSTANCES'] ?? env['REPLICA_COUNT'], 1);
  const hasDatabaseUrl = Boolean(readOptionalEnvValue(env['DATABASE_URL']));
  const hasObjectStorageBucket = Boolean(readOptionalEnvValue(env['OBJECT_STORAGE_BUCKET']));
  const persistentVolumeConfirmed = isTruthyFlag(env['LOCAL_PERSISTENT_VOLUME_CONFIRMED']);
  const warnings: string[] = [];

  if (mode === 'local' && !explicitMode && !isProduction && isCloudRunRuntime) {
    warnings.push(
      'Ephemeral Cloud Run runtime detected in development without DEPLOYMENT_MODE; local SQLite storage will not survive redeploys.',
    );
  }

  if (mode === 'local' || mode === 'electron') {
    warnings.push(
      `DEPLOYMENT_MODE=${mode}: single-instance SQLite mode (horizontal scaling is NOT supported).`,
    );
  }

  return {
    mode,
    explicitMode,
    isProduction,
    isCloudRunRuntime,
    persistenceBackend: 'sqlite-local',
    horizontalScalingSupported: false,
    maxInstances,
    hasDatabaseUrl,
    hasObjectStorageBucket,
    persistentVolumeConfirmed,
    warnings,
  };
}

/**
 * Fail-fast guard executed before running migrations or accepting HTTP traffic.
 */
export function assertDeploymentConfig(env: NodeJS.ProcessEnv = process.env): DeploymentConfig {
  const config = resolveDeploymentConfig(env);

  if (config.mode === 'cloud') {
    const missing: string[] = [];
    if (!config.hasDatabaseUrl) missing.push('DATABASE_URL');
    if (!config.hasObjectStorageBucket) missing.push('OBJECT_STORAGE_BUCKET');
    if (missing.length > 0) {
      throw new Error(
        `CLOUD_CONFIG_MISSING: DEPLOYMENT_MODE=cloud requires ${missing.join(' and ')} to prevent ephemeral data loss.`,
      );
    }

    throw new Error(
      'CLOUD_PERSISTENCE_NOT_ENABLED: DEPLOYMENT_MODE=cloud cannot run on the sqlite-local driver (single-process withTx + local disk DATA_DIR). Migrate database to PostgreSQL and attachments/backups to Object Storage before enabling cloud mode.',
    );
  }

  // mode is 'local' or 'electron'
  if (config.maxInstances > 1) {
    throw new Error(
      `HORIZONTAL_SCALING_UNSUPPORTED: DEPLOYMENT_MODE=${config.mode} uses local SQLite with single-process withTx locking and supports MAX_INSTANCES=1 only (got ${config.maxInstances}).`,
    );
  }

  if (config.isProduction && config.isCloudRunRuntime) {
    const strictGuard = isTruthyFlag(env['STRICT_PERSISTENCE_GUARD']);
    if (!config.explicitMode) {
      if (strictGuard) {
        throw new Error(
          'EPHEMERAL_CLOUD_RUN_BLOCKED: Running in production on Cloud Run without explicit DEPLOYMENT_MODE. Set DEPLOYMENT_MODE=cloud (after PostgreSQL + Object Storage migration) or DEPLOYMENT_MODE=local with LOCAL_PERSISTENT_VOLUME_CONFIRMED=true for single-instance mounted storage.',
        );
      }
      config.warnings.push(
        'Cloud Run production detected without explicit DEPLOYMENT_MODE; starting in single-instance sqlite-local mode. Configure PostgreSQL + Object Storage (or mount persistent single-writer DATA_DIR) before storing real patient data.',
      );
    } else if (!config.persistentVolumeConfirmed) {
      if (strictGuard) {
        throw new Error(
          `EPHEMERAL_STORAGE_RISK: DEPLOYMENT_MODE=${config.mode} in production on Cloud Run requires LOCAL_PERSISTENT_VOLUME_CONFIRMED=true to confirm DATA_DIR is backed by persistent single-writer storage.`,
        );
      }
      config.warnings.push(
        `DEPLOYMENT_MODE=${config.mode} in production on Cloud Run without LOCAL_PERSISTENT_VOLUME_CONFIRMED=true; storage may be ephemeral across redeploys.`,
      );
    }
  }

  return config;
}

interface InstanceLockPayload {
  pid: number;
  mode: DeploymentMode;
  startedAt: string;
}

/**
 * Acquires an exclusive single-process lock file inside DATA_DIR so two server
 * instances cannot concurrently mutate the same local SQLite database.
 * Reclaims stale locks whose owning PID is no longer alive.
 */
export function acquireInstanceLock(
  dataDir: string,
  options?: { pid?: number; mode?: DeploymentMode },
): () => void {
  const lockPath = path.join(path.resolve(dataDir), '.server.lock');
  const myPid = options?.pid ?? process.pid;
  const mode = options?.mode ?? 'local';

  fs.mkdirSync(path.dirname(lockPath), { recursive: true, mode: 0o700 });

  const tryCreate = (): void => {
    const payload: InstanceLockPayload = {
      pid: myPid,
      mode,
      startedAt: new Date().toISOString(),
    };
    const fd = fs.openSync(lockPath, 'wx', 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(payload), 'utf8');
    } finally {
      fs.closeSync(fd);
    }
  };

  let acquired = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      tryCreate();
      acquired = true;
      break;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST') throw err;

      let existingPid: number | null = null;
      try {
        const raw = fs.readFileSync(lockPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<InstanceLockPayload>;
        if (typeof parsed.pid === 'number' && Number.isInteger(parsed.pid)) {
          existingPid = parsed.pid;
        }
      } catch {
        // Corrupt or unreadable lock file treated as stale below
      }

      if (existingPid !== null && existingPid !== myPid && isProcessAlive(existingPid)) {
        throw new Error(
          `INSTANCE_LOCK_CONFLICT: Another live server process (PID ${existingPid}) already holds the local SQLite lock at ${lockPath}. Local SQLite mode supports only one active process per DATA_DIR.`,
        );
      }

      // Stale lock (dead PID or malformed file): remove and retry once
      try {
        fs.unlinkSync(lockPath);
      } catch (unlinkErr) {
        if ((unlinkErr as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw unlinkErr;
        }
      }
    }
  }

  if (!acquired) {
    throw new Error(`INSTANCE_LOCK_FAILED: Could not acquire single-instance lock at ${lockPath}.`);
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    try {
      if (fs.existsSync(lockPath)) {
        const raw = fs.readFileSync(lockPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<InstanceLockPayload>;
        if (parsed.pid === myPid) {
          fs.unlinkSync(lockPath);
        }
      }
    } catch {
      // Ignore cleanup errors during process shutdown
    }
  };
}
