const DISABLED_SENTINELS = new Set(['disabled', 'false', 'off', 'none']);

/**
 * Returns the trimmed environment value when genuinely configured, or null when
 * unset, empty, whitespace-only, or set to an explicit disabled sentinel
 * ("disabled", "false", "off", "none", case-insensitive).
 */
export function readOptionalEnvValue(raw: string | undefined | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (DISABLED_SENTINELS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

export function isEnvConfigured(raw: string | undefined | null): boolean {
  return readOptionalEnvValue(raw) !== null;
}

export function getOptionalEnv(
  name: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  return readOptionalEnvValue(env[name]);
}
