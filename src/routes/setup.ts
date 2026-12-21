import crypto from 'crypto';
import { Router, type Response, type Request } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, withTx } from '../db/index.ts';
import {
  branches,
  chairs,
  clinics,
  currencies,
  exchangeRates,
  localSessions,
  users,
  workingHours,
} from '../db/schema.ts';
import {
  STATIC_CURRENCIES,
  hasAnyClinic,
  initializeFirstClinic,
} from '../db/bootstrap.ts';
import {
  AUTH_COOKIE_NAME,
  getPermissionsForRole,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../middleware/auth.ts';
import { hashPassword, sha256Hex, signJwt, verifyPassword } from '../lib/local-auth.ts';
import { appendAuditLog } from '../lib/audit.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { seedFiveSamplePatients } from '../db/seed-local.ts';

export const setupRouter = Router();

const authLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'local-auth',
});

const ALLOWED_STAFF_ROLES = new Set([
  'clinic_admin',
  'dentist',
  'assistant',
  'receptionist',
  'inventory_manager',
  'accountant',
]);
const DUMMY_PASSWORD_HASH = hashPassword('__dcos_timing_guard_placeholder__');

function setSessionCookie(req: Request, res: Response, token: string, ttlSeconds = 12 * 3600): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${ttlSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

async function issueSessionForUser(
  req: Request,
  res: Response,
  user: typeof users.$inferSelect,
  rememberMe = false,
) {
  const ttlSeconds = rememberMe ? 30 * 24 * 3600 : 12 * 3600;
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  const sessionId = crypto.randomUUID();
  const token = signJwt(
    {
      sub: user.id,
      sid: sessionId,
      cid: user.clinicId,
      role: user.role,
    },
    ttlSeconds,
  );

  await db.insert(localSessions).values({
    id: sessionId,
    clinicId: user.clinicId,
    userId: user.id,
    tokenHash: sha256Hex(token),
    deviceInfo: String(req.headers['user-agent'] || 'Local Browser').slice(0, 200),
    ipAddress: req.ip || '127.0.0.1',
    expiresAt,
  });

  setSessionCookie(req, res, token, ttlSeconds);
  return { token, expiresAt, sessionId };
}

function sanitizeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    clinicId: u.clinicId,
    branchId: u.branchId,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    fullNameAr: u.fullNameAr,
    role: u.role,
    specialty: u.specialty,
    hourlyRate: u.hourlyRate,
    hourlyRateCurrency: u.hourlyRateCurrency,
    isActive: u.isActive,
    preferences: u.preferences ?? {},
    lastLoginAt: u.lastLoginAt,
  };
}

// Public: inspect whether this local installation needs First Run Wizard
setupRouter.get('/auth/status', async (_req, res) => {
  try {
    const initialized = await hasAnyClinic();
    res.json({
      initialized,
      needsSetup: !initialized,
      offlineMode: true,
      currencies: [...STATIC_CURRENCIES],
    });
  } catch (error) {
    console.error('Auth status check failed:', error);
    res.status(500).json({ error: 'فشل فحص حالة قاعدة البيانات المحلية.' });
  }
});

// Public: First Run Wizard initializes clinic + admin + optional 5 sample patients
setupRouter.post('/setup/initialize', authLimiter, async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const loadSample = body.loadSamplePatients === true;

    const result = await initializeFirstClinic({
      username: typeof body.username === 'string' ? body.username : undefined,
      email: String(body.email ?? ''),
      password: String(body.password ?? ''),
      clinicName: String(body.clinicName ?? ''),
      clinicNameAr: String(body.clinicNameAr ?? ''),
      branchName: typeof body.branchName === 'string' ? body.branchName : undefined,
      branchNameAr: typeof body.branchNameAr === 'string' ? body.branchNameAr : undefined,
      baseCurrency: body.baseCurrency === 'SYP' ? 'SYP' : 'USD',
      reportingCurrency: body.reportingCurrency === 'SYP' ? 'SYP' : 'USD',
      defaultToothScheme: body.defaultToothScheme === 'Universal' ? 'Universal' : 'FDI',
      sypPerUsdRate: String(body.sypPerUsdRate || '15000'),
      adminFullName: String(body.adminFullName ?? ''),
      adminFullNameAr: String(body.adminFullNameAr ?? ''),
      adminHourlyRate: String(body.adminHourlyRate || '0'),
      chairCode: String(body.chairCode || 'CH-01'),
      chairName: String(body.chairName || 'Chair 1'),
      chairNameAr: String(body.chairNameAr || 'الكرسي 1'),
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      address: typeof body.address === 'string' ? body.address : undefined,
      addressAr: typeof body.addressAr === 'string' ? body.addressAr : undefined,
      logoDataUrl: typeof body.logoDataUrl === 'string' ? body.logoDataUrl : null,
    });

    if (loadSample) {
      await seedFiveSamplePatients(result.clinic.id, result.branch.id, result.chair.id, result.user.id);
    }

    const { token } = await issueSessionForUser(req, res, result.user);
    res.status(201).json({
      ok: true,
      token,
      clinic: result.clinic,
      branch: result.branch,
      chair: result.chair,
      user: sanitizeUser(result.user),
      permissions: getPermissionsForRole(result.user.role),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'فشل إعداد العيادة المحلية';
    if (msg === 'CLINIC_ALREADY_INITIALIZED') {
      res.status(409).json({ error: 'CLINIC_ALREADY_INITIALIZED', message: 'العيادة مُهيّأة مسبقاً.' });
      return;
    }
    res.status(400).json({ error: msg });
  }
});

// Public: Local Login with account lockout after 5 failed attempts
setupRouter.post('/auth/login', authLimiter, async (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      identifier?: string;
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };
    const identifier = String(body.identifier || body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);

    if (!identifier || !password) {
      res.status(400).json({ error: 'أدخل اسم المستخدم أو البريد الإلكتروني وكلمة المرور.' });
      return;
    }
    if (password.length > 256 || identifier.length > 254) {
      res.status(400).json({ error: 'بيانات الدخول غير صالحة.' });
      return;
    }

    const [user] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${identifier} OR lower(COALESCE(${users.username}, '')) = ${identifier}`)
      .limit(1);

    if (!user) {
      verifyPassword(password, DUMMY_PASSWORD_HASH);
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'هذا الحساب معطّل. راجع مدير العيادة.' });
      return;
    }

    if (user.lockedUntil && user.lockedUntil > new Date().toISOString()) {
      res.status(423).json({
        error: 'ACCOUNT_LOCKED',
        lockedUntil: user.lockedUntil,
        message: 'تم قفل الحساب مؤقتاً بعد 5 محاولات خاطئة. حاول بعد 15 دقيقة.',
      });
      return;
    }

    const valid = verifyPassword(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
      const lockedUntil =
        nextAttempts >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
      await db
        .update(users)
        .set({ failedLoginAttempts: nextAttempts >= 5 ? 0 : nextAttempts, lockedUntil })
        .where(eq(users.id, user.id));
      await appendAuditLog(db, {
        clinicId: user.clinicId,
        actorUserId: user.id,
        actorEmail: user.email,
        action: lockedUntil ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
        entityType: 'user',
        entityId: user.id,
        reason: `Failed login attempt ${nextAttempts}`,
      });
      res.status(401).json({
        error: lockedUntil
          ? 'تم قفل الحساب لمدة 15 دقيقة بعد 5 محاولات خاطئة.'
          : 'بيانات الدخول غير صحيحة.',
      });
      return;
    }

    await db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date().toISOString(),
      })
      .where(eq(users.id, user.id));

    const { token } = await issueSessionForUser(req, res, user, rememberMe);

    await appendAuditLog(db, {
      clinicId: user.clinicId,
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user.id,
      reason: 'Local offline session started',
    });

    res.json({
      ok: true,
      token,
      user: sanitizeUser(user),
      permissions: getPermissionsForRole(user.role),
    });
  } catch (error) {
    console.error('Local login failed:', error);
    res.status(500).json({ error: 'تعذر إتمام تسجيل الدخول.' });
  }
});

// Logout revokes active session immediately
setupRouter.post('/auth/logout', async (req: AuthRequest, res) => {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const raw =
      (authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null) ||
      (typeof cookieToken === 'string' ? cookieToken : null);
    if (raw) {
      await db
        .update(localSessions)
        .set({ revokedAt: new Date().toISOString() })
        .where(eq(localSessions.tokenHash, sha256Hex(raw)));
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  }
});

// Authenticated: screen lock password verification (rate-limited)
setupRouter.post('/auth/verify-password', authLimiter, requireAuth, async (req: AuthRequest, res) => {
  const password = String((req.body as { password?: string } | undefined)?.password ?? '');
  if (!password || password.length > 256) {
    res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
    return;
  }
  const [user] = await db.select().from(users).where(eq(users.id, req.clinicUser!.id)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
    return;
  }
  res.json({ ok: true });
});

// Authenticated: update user preferences (3D/2D mode, theme, fontScale, toothScheme)
setupRouter.patch('/auth/preferences', requireAuth, async (req: AuthRequest, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const current = req.clinicUser!.preferences ?? {};
  const updated = {
    odontogramMode:
      body.odontogramMode === '2d' || body.odontogramMode === '3d'
        ? body.odontogramMode
        : current.odontogramMode ?? '3d',
    toothScheme:
      body.toothScheme === 'Universal' || body.toothScheme === 'FDI'
        ? body.toothScheme
        : current.toothScheme ?? 'FDI',
    theme:
      body.theme === 'dark' || body.theme === 'light'
        ? body.theme
        : current.theme ?? 'light',
    fontScale:
      body.fontScale === 'large' || body.fontScale === 'normal'
        ? body.fontScale
        : current.fontScale ?? 'normal',
  };
  await db
    .update(users)
    .set({ preferences: updated })
    .where(and(eq(users.id, req.clinicUser!.id), eq(users.clinicId, req.clinicId!)));
  res.json({ ok: true, preferences: updated });
});

// Authenticated: workspace bootstrap payload
setupRouter.get('/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const [clinic] = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
    const clinicBranches = await db.select().from(branches).where(eq(branches.clinicId, clinicId));
    const clinicChairs = await db.select().from(chairs).where(eq(chairs.clinicId, clinicId));
    const clinicHours = await db
      .select()
      .from(workingHours)
      .where(eq(workingHours.clinicId, clinicId))
      .orderBy(asc(workingHours.dayOfWeek));
    const staffRows = await db
      .select()
      .from(users)
      .where(eq(users.clinicId, clinicId))
      .orderBy(asc(users.createdAt));
    const currencyList = await db.select().from(currencies);
    const activeRates = await db
      .select()
      .from(exchangeRates)
      .where(and(eq(exchangeRates.clinicId, clinicId), eq(exchangeRates.isActive, true)))
      .orderBy(desc(exchangeRates.effectiveAt));

    res.json({
      needsSetup: false,
      clinic,
      branches: clinicBranches,
      chairs: clinicChairs,
      workingHours: clinicHours,
      staff: staffRows.map(sanitizeUser),
      currencies: currencyList,
      exchangeRates: activeRates,
      user: req.clinicUser,
      permissions: req.permissions,
    });
  } catch (error) {
    console.error('Bootstrap failed:', error);
    res.status(500).json({ error: 'فشل تحميل بيانات العيادة.' });
  }
});

// Admin: update clinic settings (name, currency, lock timeout, logo, tax)
setupRouter.patch(
  '/clinic/settings',
  requireAuth,
  requirePermission('clinic:manage'),
  async (req: AuthRequest, res) => {
    const clinicId = req.clinicId!;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const updates: Partial<typeof clinics.$inferInsert> = {};
    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.nameAr === 'string' && body.nameAr.trim()) updates.nameAr = body.nameAr.trim();
    if (typeof body.phone === 'string') updates.phone = body.phone.trim() || null;
    if (typeof body.address === 'string') updates.address = body.address.trim() || null;
    if (typeof body.addressAr === 'string') updates.addressAr = body.addressAr.trim() || null;
    if (body.defaultToothScheme === 'FDI' || body.defaultToothScheme === 'Universal') {
      updates.defaultToothScheme = body.defaultToothScheme;
    }
    if (typeof body.inactivityLockMinutes === 'number' && body.inactivityLockMinutes >= 1) {
      updates.inactivityLockMinutes = Math.min(240, Math.round(body.inactivityLockMinutes));
    }
    if (typeof body.taxRatePercent === 'string') updates.taxRatePercent = body.taxRatePercent;
    if (typeof body.licenseKey === 'string') updates.licenseKey = body.licenseKey.trim() || null;

    const [updated] = await withTx(async (tx) => {
      const [row] = await tx.update(clinics).set(updates).where(eq(clinics.id, clinicId)).returning();
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CLINIC_SETTINGS_UPDATED',
        entityType: 'clinic',
        entityId: clinicId,
        afterState: updates,
      });
      return [row];
    });
    res.json({ clinic: updated });
  },
);

// Admin: add new local staff account
setupRouter.post(
  '/staff',
  requireAuth,
  requirePermission('clinic:manage'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = String(body.email || '').trim().toLowerCase();
      const username = String(body.username || email.split('@')[0] || '').trim().toLowerCase();
      const password = String(body.password || '');
      const fullName = String(body.fullName || body.fullNameAr || '').trim();
      const fullNameAr = String(body.fullNameAr || body.fullName || '').trim();
      const role = String(body.role || 'dentist');

      if (!email || !password || password.length < 8 || password.length > 256 || !fullName) {
        res.status(400).json({ error: 'البريد، الاسم، وكلمة مرور بين 8 و256 حرفاً مطلوبة.' });
        return;
      }
      if (!ALLOWED_STAFF_ROLES.has(role)) {
        res.status(400).json({ error: 'الدور الوظيفي المحدد غير صالح.' });
        return;
      }

      const [created] = await withTx(async (tx) => {
        const [u] = await tx
          .insert(users)
          .values({
            clinicId,
            branchId: req.clinicUser!.branchId,
            username,
            email,
            passwordHash: hashPassword(password),
            fullName,
            fullNameAr,
            role,
            specialty: typeof body.specialty === 'string' ? body.specialty.trim() : null,
            hourlyRate: String(body.hourlyRate || '20.0000'),
          })
          .returning();
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'STAFF_CREATED',
          entityType: 'user',
          entityId: u.id,
          afterState: { email, username, role },
        });
        return [u];
      });

      res.status(201).json({ user: sanitizeUser(created) });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'فشل إضافة المستخدم' });
    }
  },
);

// Admin: toggle staff active status (never deletes history)
setupRouter.patch(
  '/staff/:id/status',
  requireAuth,
  requirePermission('clinic:manage'),
  async (req: AuthRequest, res) => {
    const clinicId = req.clinicId!;
    const targetId = req.params.id;
    const isActive = Boolean((req.body as { isActive?: boolean })?.isActive);
    if (targetId === req.clinicUser!.id && !isActive) {
      res.status(400).json({ error: 'لا يمكنك تعطيل حسابك الحالي.' });
      return;
    }
    const [updated] = await withTx(async (tx) => {
      const [u] = await tx
        .update(users)
        .set({ isActive })
        .where(and(eq(users.id, targetId), eq(users.clinicId, clinicId)))
        .returning();
      if (u && !isActive) {
        await tx
          .update(localSessions)
          .set({ revokedAt: new Date().toISOString() })
          .where(eq(localSessions.userId, u.id));
      }
      if (u) {
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: isActive ? 'STAFF_ENABLED' : 'STAFF_DISABLED',
          entityType: 'user',
          entityId: u.id,
          afterState: { isActive },
        });
      }
      return [u];
    });
    if (!updated) {
      res.status(404).json({ error: 'المستخدم غير موجود.' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  },
);
