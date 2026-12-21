import crypto from 'crypto';

// Session signing secret read strictly from env.
// In production, JWT_SECRET is mandatory (fail-fast) so sessions do not silently invalidate on restart.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function resolveJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env['JWT_SECRET']?.trim();
  if (configured) {
    if (configured.length < 16) {
      throw new Error('WEAK_JWT_SECRET: JWT_SECRET must be at least 16 characters long.');
    }
    return configured;
  }
  if (env['NODE_ENV'] === 'production' && env['ALLOW_EPHEMERAL_JWT_SECRET'] !== 'true') {
    throw new Error(
      'MISSING_JWT_SECRET: JWT_SECRET environment variable is required in production to prevent silent session invalidation.',
    );
  }
  return EPHEMERAL_SECRET;
}

function getJwtSecret(): string {
  return resolveJwtSecret();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$16384$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'scrypt') return false;
  const n = Number(parts[1]);
  const salt = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(n) || !salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64, { N: n, r: 8, p: 1 });
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export interface LocalJwtPayload {
  sub: string; // user.id
  sid: string; // local_sessions.id
  cid: string; // clinic.id
  role: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signJwt(payload: Omit<LocalJwtPayload, 'iat' | 'exp'>, ttlSeconds = 12 * 3600): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + ttlSeconds,
    }),
  );
  const sig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${base64UrlEncode(sig)}`;
}

export function verifyJwt(token: string): LocalJwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  if (!header || !body || !sig) return null;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', getJwtSecret()).update(`${header}.${body}`).digest(),
  );
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as LocalJwtPayload;
    if (!parsed.sub || !parsed.sid || !parsed.cid || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}
