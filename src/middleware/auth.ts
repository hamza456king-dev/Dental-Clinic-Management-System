import type { Request, Response, NextFunction } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { clinics, localSessions, users } from '../db/schema.ts';
import { sha256Hex, verifyJwt } from '../lib/local-auth.ts';

export type ClinicRole =
  | 'clinic_admin'
  | 'dentist'
  | 'assistant'
  | 'receptionist'
  | 'inventory_manager'
  | 'accountant';

const ROLE_PERMISSIONS: Record<ClinicRole, string[]> = {
  clinic_admin: [
    'clinic:manage',
    'appointments:manage',
    'patients:read',
    'patients:write',
    'clinical:read',
    'clinical:write',
    'execution:approve',
    'inventory:read',
    'inventory:manage',
    'purchasing:manage',
    'finance:read',
    'finance:invoice',
    'finance:payment',
    'finance:fx',
    'reports:view',
    'audit:view',
  ],
  dentist: [
    'appointments:manage',
    'patients:read',
    'patients:write',
    'clinical:read',
    'clinical:write',
    'execution:approve',
    'inventory:read',
    'reports:view',
  ],
  assistant: [
    'appointments:manage',
    'patients:read',
    'clinical:read',
    'clinical:write',
    'inventory:read',
  ],
  receptionist: [
    'appointments:manage',
    'patients:read',
    'patients:write',
    'finance:read',
    'finance:invoice',
    'finance:payment',
  ],
  inventory_manager: [
    'inventory:read',
    'inventory:manage',
    'purchasing:manage',
    'reports:view',
  ],
  accountant: [
    'patients:read',
    'inventory:read',
    'purchasing:manage',
    'finance:read',
    'finance:invoice',
    'finance:payment',
    'finance:fx',
    'reports:view',
    'audit:view',
  ],
};

export const AUTH_COOKIE_NAME = 'dcos_session';

export interface AuthRequest extends Request {
  clinicId?: string;
  sessionId?: string;
  clinicUser?: {
    id: string;
    clinicId: string;
    branchId: string | null;
    username: string | null;
    email: string;
    fullName: string;
    fullNameAr: string;
    role: ClinicRole;
    hourlyRate: string;
    isActive: boolean;
    preferences?: {
      odontogramMode?: '3d' | '2d';
      toothScheme?: 'FDI' | 'Universal';
      theme?: 'light' | 'dark';
      fontScale?: 'normal' | 'large';
    };
  };
  permissions?: string[];
}

export function getPermissionsForRole(role: string): string[] {
  if (!role || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) {
    return [];
  }
  return ROLE_PERMISSIONS[role as ClinicRole];
}

export function hasPermission(req: AuthRequest, permission: string): boolean {
  if (!req.clinicId || !req.clinicUser) return false;
  return Boolean(req.permissions?.includes(permission));
}

export function extractToken(req: Request): { token: string | null; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return { token: bearer, fromCookie: false };
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return { token: cookieToken.trim(), fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

export async function isRequestAuthenticated(req: Request): Promise<boolean> {
  const { token } = extractToken(req);
  if (!token || token.startsWith('demo_')) return false;
  const payload = verifyJwt(token);
  if (!payload) return false;
  try {
    const tokenHash = sha256Hex(token);
    const [session] = await db
      .select({ id: localSessions.id, expiresAt: localSessions.expiresAt })
      .from(localSessions)
      .where(
        and(
          eq(localSessions.id, payload.sid),
          eq(localSessions.tokenHash, tokenHash),
          isNull(localSessions.revokedAt),
        ),
      )
      .limit(1);
    if (!session || session.expiresAt < new Date().toISOString()) return false;
    const [user] = await db
      .select({ id: users.id, clinicId: users.clinicId, isActive: users.isActive })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);
    if (!user || !user.isActive || user.clinicId !== payload.cid) return false;
    return true;
  } catch {
    return false;
  }
}

function passesCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'DentalClinicOS') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const { token, fromCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing session' });
    return;
  }

  // Reject any legacy demo tokens unconditionally
  if (token.startsWith('demo_')) {
    res.status(403).json({ error: 'DEMO_TOKENS_DISABLED' });
    return;
  }

  if (fromCookie && !passesCsrfCheck(req)) {
    res.status(403).json({ error: 'Forbidden: CSRF verification failed' });
    return;
  }

  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
    return;
  }

  try {
    const tokenHash = sha256Hex(token);
    const [session] = await db
      .select()
      .from(localSessions)
      .where(
        and(
          eq(localSessions.id, payload.sid),
          eq(localSessions.tokenHash, tokenHash),
          isNull(localSessions.revokedAt),
        ),
      )
      .limit(1);

    if (!session || session.expiresAt < new Date().toISOString()) {
      res.status(401).json({ error: 'Unauthorized: Session expired or revoked' });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
    if (!user || !user.isActive) {
      res.status(403).json({ error: 'Forbidden: Staff account is disabled' });
      return;
    }

    if (payload.cid !== user.clinicId) {
      res.status(401).json({ error: 'Unauthorized: Session clinic mismatch' });
      return;
    }

    const [clinic] = await db.select().from(clinics).where(eq(clinics.id, user.clinicId)).limit(1);
    if (!clinic) {
      res.status(412).json({ error: 'CLINIC_NOT_INITIALIZED', needsSetup: true });
      return;
    }

    // Update lastActivityAt asynchronously without blocking
    void db
      .update(localSessions)
      .set({ lastActivityAt: new Date().toISOString() })
      .where(eq(localSessions.id, session.id));

    req.clinicId = clinic.id;
    req.sessionId = session.id;
    req.clinicUser = {
      id: user.id,
      clinicId: user.clinicId,
      branchId: user.branchId,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      fullNameAr: user.fullNameAr,
      role: user.role as ClinicRole,
      hourlyRate: user.hourlyRate,
      isActive: user.isActive,
      preferences: user.preferences ?? {},
    };
    req.permissions = getPermissionsForRole(user.role);
    next();
  } catch (error) {
    console.error('Local auth verification error:', error);
    res.status(500).json({ error: 'Failed to verify local session' });
  }
};

export function requirePermission(permission: string) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.clinicId || !req.clinicUser) {
      res.status(401).json({ error: 'Unauthorized: Missing session context' });
      return;
    }
    if (!hasPermission(req, permission)) {
      res.status(403).json({
        error: `Forbidden: Missing required permission (${permission})`,
      });
      return;
    }
    next();
  };
}

export function requireAnyPermission(...permissions: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.clinicId || !req.clinicUser) {
      res.status(401).json({ error: 'Unauthorized: Missing session context' });
      return;
    }
    if (permissions.length === 0 || !permissions.some((p) => hasPermission(req, p))) {
      res.status(403).json({
        error: `Forbidden: Missing required permission (${permissions.join(' | ')})`,
      });
      return;
    }
    next();
  };
}
