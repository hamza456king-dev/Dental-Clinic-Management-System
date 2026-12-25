import { eq, sql } from 'drizzle-orm';
import { db, withTx } from './index.ts';
import {
  branches,
  cashAccounts,
  chairs,
  clinics,
  currencies,
  exchangeRates,
  fxRateSnapshots,
  notificationTemplates,
  overheadPolicies,
  permissions,
  rolePermissions,
  roles,
  stockLocations,
  users,
  workingHours,
} from './schema.ts';
import { cmpDec, divDec } from '../lib/decimal.ts';
import { hashPassword } from '../lib/local-auth.ts';
import { appendAuditLog } from '../lib/audit.ts';

type DbExecutor = typeof db;

export const STATIC_CURRENCIES = [
  { code: 'USD', name: 'US Dollar', nameAr: 'دولار أمريكي', symbol: '$', decimalPlaces: 2 },
  { code: 'SYP', name: 'Syrian Pound', nameAr: 'ليرة سورية', symbol: 'ل.س', decimalPlaces: 0 },
] as const;

const STATIC_ROLES = [
  { code: 'clinic_admin', name: 'Clinic Admin', nameAr: 'مدير العيادة' },
  { code: 'dentist', name: 'Dentist', nameAr: 'طبيب أسنان' },
  { code: 'assistant', name: 'Dental Assistant', nameAr: 'مساعد طبيب' },
  { code: 'receptionist', name: 'Receptionist', nameAr: 'استقبال' },
  { code: 'inventory_manager', name: 'Inventory Manager', nameAr: 'أمين مستودع' },
  { code: 'accountant', name: 'Accountant', nameAr: 'محاسب' },
] as const;

const STATIC_PERMISSIONS = [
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
] as const;

export async function ensureStaticDictionaries(tx: DbExecutor = db): Promise<void> {
  await tx.insert(currencies).values([...STATIC_CURRENCIES]).onConflictDoNothing();
  await tx.insert(roles).values([...STATIC_ROLES]).onConflictDoNothing();
  await tx
    .insert(permissions)
    .values(STATIC_PERMISSIONS.map((code) => ({ code, description: code })))
    .onConflictDoNothing();

  const [adminRole] = await tx
    .select()
    .from(roles)
    .where(eq(roles.code, 'clinic_admin'))
    .limit(1);

  if (adminRole) {
    const allPerms = await tx.select().from(permissions);
    const existingLinks = await tx
      .select({ permissionId: rolePermissions.permissionId })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, adminRole.id));
    const linkedSet = new Set(existingLinks.map((l) => l.permissionId));
    const missing = allPerms.filter((p) => !linkedSet.has(p.id));
    if (missing.length > 0) {
      await tx
        .insert(rolePermissions)
        .values(missing.map((p) => ({ roleId: adminRole.id, permissionId: p.id })));
    }
  }
}

export interface InitializeClinicInput {
  username?: string;
  email: string;
  password: string;
  clinicName: string;
  clinicNameAr: string;
  branchName?: string;
  branchNameAr?: string;
  baseCurrency: 'USD' | 'SYP';
  reportingCurrency: 'USD' | 'SYP';
  defaultToothScheme: 'FDI' | 'Universal';
  sypPerUsdRate: string;
  adminFullName: string;
  adminFullNameAr: string;
  adminHourlyRate?: string;
  chairCode?: string;
  chairName?: string;
  chairNameAr?: string;
  phone?: string;
  address?: string;
  addressAr?: string;
  logoDataUrl?: string | null;
}

export async function hasAnyClinic(): Promise<boolean> {
  const [row] = await db.select({ id: clinics.id }).from(clinics).limit(1);
  return Boolean(row);
}

export async function initializeNewIndependentClinic(input: InitializeClinicInput) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = (input.username || normalizedEmail.split('@')[0] || 'admin')
    .trim()
    .toLowerCase();
  const clinicName = (input.clinicName || input.clinicNameAr).trim();
  const clinicNameAr = (input.clinicNameAr || input.clinicName).trim();
  const branchName = (input.branchName || input.branchNameAr || 'Main Branch').trim();
  const branchNameAr = (input.branchNameAr || input.branchName || 'الفرع الرئيسي').trim();
  const adminFullName = (input.adminFullName || input.adminFullNameAr).trim();
  const adminFullNameAr = (input.adminFullNameAr || input.adminFullName).trim();
  const hourlyRate = (input.adminHourlyRate || '0').trim() || '0';

  if (!normalizedEmail) throw new Error('البريد الإلكتروني أو اسم المستخدم مطلوب.');
  if (!input.password || input.password.length < 8 || input.password.length > 256) {
    throw new Error('كلمة المرور يجب أن تكون بين 8 و256 حرفاً.');
  }
  if (!clinicName || !clinicNameAr) throw new Error('اسم العيادة مطلوب.');
  if (!adminFullName || !adminFullNameAr) throw new Error('اسم المدير مطلوب.');
  if (cmpDec(input.sypPerUsdRate || '15000', '0') <= 0) {
    throw new Error('سعر الصرف يجب أن يكون أكبر من الصفر.');
  }

  let safeLogoDataUrl: string | null = null;
  if (typeof input.logoDataUrl === 'string' && input.logoDataUrl.trim()) {
    const trimmedLogo = input.logoDataUrl.trim();
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmedLogo)) {
      throw new Error('صيغة شعار العيادة غير مدعومة (المسموح PNG / JPEG / WEBP فقط).');
    }
    if (trimmedLogo.length > 500_000) {
      throw new Error('حجم شعار العيادة يتجاوز الحد المسموح (500KB).');
    }
    safeLogoDataUrl = trimmedLogo;
  }

  return withTx(async (tx) => {
    // Check if email already exists in any clinic
    const existingEmail = await tx
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);
    if (existingEmail.length > 0) {
      throw new Error('EMAIL_ALREADY_REGISTERED:هذا البريد الإلكتروني مسجل مسبقاً، يرجى استخدام بريد آخر أو تسجيل الدخول.');
    }

    await ensureStaticDictionaries(tx);

    const [clinic] = await tx
      .insert(clinics)
      .values({
        name: clinicName,
        nameAr: clinicNameAr,
        baseCurrency: input.baseCurrency,
        reportingCurrency: input.reportingCurrency,
        defaultToothScheme: input.defaultToothScheme,
        phone: input.phone?.trim() || null,
        address: input.address?.trim() || null,
        addressAr: input.addressAr?.trim() || null,
        logoDataUrl: safeLogoDataUrl,
      })
      .returning();

    const [branch] = await tx
      .insert(branches)
      .values({
        clinicId: clinic.id,
        name: branchName,
        nameAr: branchNameAr,
        address: input.address?.trim() || null,
        phone: input.phone?.trim() || null,
      })
      .returning();

    const [chair] = await tx
      .insert(chairs)
      .values({
        clinicId: clinic.id,
        branchId: branch.id,
        code: (input.chairCode || 'CH-01').trim(),
        name: (input.chairName || 'Chair 1').trim(),
        nameAr: (input.chairNameAr || 'الكرسي 1').trim(),
      })
      .returning();

    await tx.insert(workingHours).values([
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 0, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 2, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 3, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 4, openTime: '09:00', closeTime: '17:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 5, openTime: '00:00', closeTime: '00:00', isClosed: true },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 6, openTime: '09:00', closeTime: '18:00', isClosed: false },
    ]);

    const [adminUser] = await tx
      .insert(users)
      .values({
        clinicId: clinic.id,
        branchId: branch.id,
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash: hashPassword(input.password),
        fullName: adminFullName,
        fullNameAr: adminFullNameAr,
        role: 'clinic_admin',
        hourlyRate,
        hourlyRateCurrency: input.reportingCurrency,
        preferences: { odontogramMode: '3d', toothScheme: input.defaultToothScheme, theme: 'light', fontScale: 'normal' },
      })
      .returning();

    const sypRate = input.sypPerUsdRate || '15000';
    const sypToUsd = divDec('1', sypRate, 6);
    const usdToSyp = divDec(sypRate, '1', 6);

    await tx.insert(exchangeRates).values([
      { clinicId: clinic.id, fromCurrency: 'USD', toCurrency: 'USD', rate: '1.000000', source: 'system_base', createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: 'SYP', toCurrency: 'SYP', rate: '1.000000', source: 'system_base', createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: 'USD', toCurrency: 'SYP', rate: usdToSyp, source: 'initial_clinic_setup', createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: 'SYP', toCurrency: 'USD', rate: sypToUsd, source: 'initial_clinic_setup', createdBy: adminUser.id },
    ]);

    await tx.insert(cashAccounts).values([
      { clinicId: clinic.id, branchId: branch.id, name: 'USD Main Cash Box', nameAr: 'الصندوق الرئيسي (USD)', accountType: 'cash', currencyCode: 'USD', currentBalance: '0.0000' },
      { clinicId: clinic.id, branchId: branch.id, name: 'SYP Reception Cash Box', nameAr: 'صندوق الاستقبال (SYP)', accountType: 'cash', currencyCode: 'SYP', currentBalance: '0.0000' },
    ]);

    await tx.insert(stockLocations).values({
      clinicId: clinic.id,
      branchId: branch.id,
      name: 'Main Dispensary',
      nameAr: 'المستودع الرئيسي',
    });

    await tx.insert(overheadPolicies).values({
      clinicId: clinic.id,
      name: 'Default Clinic Overhead Policy',
      allocationBasis: 'per_hour',
      rateAmount: '0.0000',
      currencyCode: input.reportingCurrency,
      isActive: true,
    });

    await appendAuditLog(tx, {
      clinicId: clinic.id,
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      action: 'CLINIC_SELF_REGISTERED',
      entityType: 'clinic',
      entityId: clinic.id,
      afterState: {
        clinicName: clinic.name,
        clinicNameAr: clinic.nameAr,
        baseCurrency: clinic.baseCurrency,
      },
      reason: 'Self-service public clinic registration',
    });

    return { clinic, branch, chair, user: adminUser };
  });
}

export async function initializeFirstClinic(input: InitializeClinicInput) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = (input.username || normalizedEmail.split('@')[0] || 'admin')
    .trim()
    .toLowerCase();
  const clinicName = (input.clinicName || input.clinicNameAr).trim();
  const clinicNameAr = (input.clinicNameAr || input.clinicName).trim();
  const branchName = (input.branchName || input.branchNameAr || 'Main Branch').trim();
  const branchNameAr = (input.branchNameAr || input.branchName || 'الفرع الرئيسي').trim();
  const adminFullName = (input.adminFullName || input.adminFullNameAr).trim();
  const adminFullNameAr = (input.adminFullNameAr || input.adminFullName).trim();
  const hourlyRate = (input.adminHourlyRate || '0').trim() || '0';

  if (!normalizedEmail) throw new Error('البريد الإلكتروني أو اسم المستخدم مطلوب.');
  if (!input.password || input.password.length < 8 || input.password.length > 256) {
    throw new Error('كلمة المرور يجب أن تكون بين 8 و256 حرفاً.');
  }
  if (!clinicName || !clinicNameAr) throw new Error('اسم العيادة مطلوب.');
  if (!adminFullName || !adminFullNameAr) throw new Error('اسم المدير مطلوب.');
  if (cmpDec(input.sypPerUsdRate || '15000', '0') <= 0) {
    throw new Error('سعر الصرف يجب أن يكون أكبر من الصفر.');
  }

  let safeLogoDataUrl: string | null = null;
  if (typeof input.logoDataUrl === 'string' && input.logoDataUrl.trim()) {
    const trimmedLogo = input.logoDataUrl.trim();
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmedLogo)) {
      throw new Error('صيغة شعار العيادة غير مدعومة (المسموح PNG / JPEG / WEBP فقط).');
    }
    if (trimmedLogo.length > 500_000) {
      throw new Error('حجم شعار العيادة يتجاوز الحد المسموح (500KB).');
    }
    safeLogoDataUrl = trimmedLogo;
  }

  return withTx(async (tx) => {
    const existing = await tx.select({ id: clinics.id }).from(clinics).limit(1);
    if (existing.length > 0) {
      throw new Error('CLINIC_ALREADY_INITIALIZED');
    }

    await ensureStaticDictionaries(tx);

    const [clinic] = await tx
      .insert(clinics)
      .values({
        name: clinicName,
        nameAr: clinicNameAr,
        baseCurrency: input.baseCurrency,
        reportingCurrency: input.reportingCurrency,
        defaultToothScheme: input.defaultToothScheme,
        phone: input.phone?.trim() || null,
        address: input.address?.trim() || null,
        addressAr: input.addressAr?.trim() || null,
        logoDataUrl: safeLogoDataUrl,
      })
      .returning();

    const [branch] = await tx
      .insert(branches)
      .values({
        clinicId: clinic.id,
        name: branchName,
        nameAr: branchNameAr,
        address: input.address?.trim() || null,
        phone: input.phone?.trim() || null,
      })
      .returning();

    const [chair] = await tx
      .insert(chairs)
      .values({
        clinicId: clinic.id,
        branchId: branch.id,
        code: (input.chairCode || 'CH-01').trim(),
        name: (input.chairName || 'Chair 1').trim(),
        nameAr: (input.chairNameAr || 'الكرسي 1').trim(),
      })
      .returning();

    await tx.insert(workingHours).values([
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 0, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 2, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 3, openTime: '09:00', closeTime: '18:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 4, openTime: '09:00', closeTime: '17:00', isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 5, openTime: '00:00', closeTime: '00:00', isClosed: true },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 6, openTime: '09:00', closeTime: '18:00', isClosed: false },
    ]);

    const existingEmail = await tx
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);
    if (existingEmail.length > 0) throw new Error('USER_ALREADY_ASSIGNED');

    const [adminUser] = await tx
      .insert(users)
      .values({
        clinicId: clinic.id,
        branchId: branch.id,
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash: hashPassword(input.password),
        fullName: adminFullName,
        fullNameAr: adminFullNameAr,
        role: 'clinic_admin',
        hourlyRate,
        hourlyRateCurrency: input.reportingCurrency,
        preferences: { odontogramMode: '3d', toothScheme: input.defaultToothScheme, theme: 'light', fontScale: 'normal' },
      })
      .returning();

    const sypRate = input.sypPerUsdRate || '15000';
    const sypToUsd = divDec('1', sypRate, 6);
    const usdToSyp = divDec(sypRate, '1', 6);

    await tx.insert(exchangeRates).values([
      { clinicId: clinic.id, fromCurrency: 'USD', toCurrency: 'USD', rate: '1.000000', source: 'system_base', createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: 'SYP', toCurrency: 'SYP', rate: '1.000000', source: 'system_base', createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: 'USD', toCurrency: 'SYP', rate: usdToSyp, source: 'initial_clinic_setup', createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: 'SYP', toCurrency: 'USD', rate: sypToUsd, source: 'initial_clinic_setup', createdBy: adminUser.id },
    ]);

    await tx.insert(fxRateSnapshots).values([
      { clinicId: clinic.id, fromCurrency: 'USD', toCurrency: 'USD', rate: '1.000000', source: 'system_base' },
      { clinicId: clinic.id, fromCurrency: 'SYP', toCurrency: 'USD', rate: sypToUsd, source: 'initial_clinic_setup' },
    ]);

    await tx.insert(cashAccounts).values([
      { clinicId: clinic.id, branchId: branch.id, name: 'USD Main Cash Box', nameAr: 'الصندوق الرئيسي (USD)', accountType: 'cash', currencyCode: 'USD', currentBalance: '0.0000' },
      { clinicId: clinic.id, branchId: branch.id, name: 'SYP Reception Cash Box', nameAr: 'صندوق الاستقبال (SYP)', accountType: 'cash', currencyCode: 'SYP', currentBalance: '0.0000' },
    ]);

    await tx.insert(stockLocations).values({
      clinicId: clinic.id,
      branchId: branch.id,
      name: 'Main Dispensary',
      nameAr: 'المستودع الرئيسي',
    });

    await tx.insert(overheadPolicies).values({
      clinicId: clinic.id,
      name: 'Default Clinic Overhead Policy',
      allocationBasis: 'per_hour',
      rateAmount: '0.0000',
      currencyCode: input.reportingCurrency,
      isActive: true,
    });

    await tx.insert(notificationTemplates).values({
      clinicId: clinic.id,
      channel: 'whatsapp',
      code: 'APPT_REMINDER_V1',
      bodyAr: 'تذكير من {{clinic_name}}: لديكم موعد يوم {{date}} الساعة {{time}}. للتأكيد أو الإلغاء استخدم الرمز {{confirm_code}}.',
      bodyEn: 'Reminder from {{clinic_name}}: Your appointment is on {{date}} at {{time}}. Confirm/cancel code: {{confirm_code}}.',
      variablesSchema: ['clinic_name', 'date', 'time', 'confirm_code'],
      isActive: true,
    });

    await appendAuditLog(tx, {
      clinicId: clinic.id,
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      action: 'CLINIC_INITIALIZED',
      entityType: 'clinic',
      entityId: clinic.id,
      afterState: {
        clinicName: clinic.name,
        clinicNameAr: clinic.nameAr,
        baseCurrency: clinic.baseCurrency,
        reportingCurrency: clinic.reportingCurrency,
        defaultToothScheme: clinic.defaultToothScheme,
        initialChairCode: chair.code,
      },
      reason: 'First-run offline local clinic setup',
    });

    return { clinic, branch, chair, user: adminUser };
  });
}
