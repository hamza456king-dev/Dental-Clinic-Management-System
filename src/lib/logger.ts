type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'token',
  'tokenhash',
  'token_hash',
  'authorization',
  'cookie',
  'set-cookie',
  'secret',
  'jwt',
  'jwt_secret',
  'apikey',
  'api_key',
  'licensekey',
  'license_key',
  'phone',
  'email',
  'actoremail',
  'fullname',
  'full_name',
  'fullnamear',
  'full_name_ar',
  'dateofbirth',
  'date_of_birth',
  'address',
  'chronicdiseases',
  'chronic_diseases',
  'medicalhistory',
  'medical_history',
  'content',
  'notes',
  'rawbody',
]);

function scrubString(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]');
}

function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubString(value.message),
      ...(process.env['NODE_ENV'] !== 'production' && value.stack
        ? { stack: scrubString(value.stack.split('\n').slice(0, 6).join('\n')) }
        : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => scrubValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = scrubValue(val, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === 'string') {
    return scrubString(value);
  }
  return value;
}

function writeLog(level: LogLevel, event: string, context?: Record<string, unknown>): void {
  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(context ? (scrubValue(context) as Record<string, unknown>) : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (event: string, context?: Record<string, unknown>) => writeLog('info', event, context),
  warn: (event: string, context?: Record<string, unknown>) => writeLog('warn', event, context),
  error: (event: string, err?: unknown, context?: Record<string, unknown>) =>
    writeLog('error', event, {
      ...(context || {}),
      ...(err !== undefined ? { error: err } : {}),
    }),
};
