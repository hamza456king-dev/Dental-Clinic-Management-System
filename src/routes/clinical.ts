import crypto from 'node:crypto';
import { Router } from 'express';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { db, sqlite, withTx } from '../db/index.ts';
import {
  allergies,
  appointments,
  appointmentStatusHistory,
  attachments,
  branches,
  chairs,
  clinicalNotes,
  clinicalNoteVersions,
  clinics,
  consents,
  costSnapshots,
  currencies,
  diagnoses,
  encounters,
  exchangeRates,
  executionStaffTimes,
  idempotencyKeys,
  localSessions,
  lots,
  materialConsumptions,
  materials,
  medicalHistories,
  odontograms,
  patientMedications,
  patients,
  procedureExecutions,
  procedureTemplates,
  procedureTemplateVersions,
  stockReservations,
  toothFindings,
  toothHistoryEvents,
  treatmentPlanItems,
  treatmentPlans,
  users,
  workingHours,
} from '../db/schema.ts';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import {
  allocateFefoAndConsume,
  captureFxSnapshot,
  computeExecutionCostSnapshot,
  convertAmountWithFx,
  recordAuditLog,
  reverseExecutionAllocation,
} from '../services/costing.ts';
import {
  cancelPendingAppointmentReminders,
  scheduleAppointmentReminders,
} from './notifications.ts';
import { addDec, cmpDec, mulDec, normalizeCurrencyDb, subDec, sumDec } from '../lib/decimal.ts';
import { logger } from '../lib/logger.ts';
import {
  comparePatientFileNumber,
  isNonNegativeDecimalString,
  isPastDateTime,
  isValidFdiTooth,
  isValidPhone,
  isWithinLength,
  mapTemplateToToothCondition,
  normalizeNameForCompare,
  normalizePhoneForCompare,
  stripInternalUuids,
  TEXT_LIMITS,
  validatePastOrTodayDob,
  validatePatientGender,
} from '../lib/validation.ts';
import { getDefaultDentitionForDob } from '../lib/dentalConditions.ts';

export const clinicalRouter = Router();
clinicalRouter.use(requireAuth);

function getOptionalIdempotencyKey(raw: string | undefined): string | null {
  const key = (raw ?? '').trim();
  if (!key || key.length > 128) return null;
  return key;
}

function hashClinicalRequest(endpoint: string, payload: unknown): string {
  return crypto.createHash('sha256').update(`${endpoint}:${JSON.stringify(payload)}`).digest('hex');
}

async function checkClinicalIdempotency(
  tx: Parameters<Parameters<typeof withTx>[0]>[0],
  clinicId: string,
  key: string,
  endpoint: string,
  requestHash: string,
): Promise<{ statusCode: number; responseBody: unknown } | null> {
  const [existing] = await tx
    .select()
    .from(idempotencyKeys)
    .where(and(eq(idempotencyKeys.clinicId, clinicId), eq(idempotencyKeys.key, key)))
    .limit(1);
  if (!existing) return null;
  if (existing.endpoint !== endpoint || (existing.requestHash !== null && existing.requestHash !== requestHash)) {
    throw new Error('IDEMPOTENCY_CONFLICT:مفتاح منع التكرار مستخدم مسبقاً لطلب مختلف.');
  }
  return { statusCode: existing.statusCode, responseBody: existing.responseBody };
}

// ---------------------------------------------------------------------------
// 1. CLINIC SETTINGS & CHAIRS (Bootstrap handled by setupRouter)
// ---------------------------------------------------------------------------

clinicalRouter.patch('/clinic', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { name, nameAr, phone, address, addressAr, defaultToothScheme } = req.body as Record<string, string>;
    const [before] = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);

    const [updated] = await db
      .update(clinics)
      .set({
        ...(name ? { name } : {}),
        ...(nameAr ? { nameAr } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(address !== undefined ? { address } : {}),
        ...(addressAr !== undefined ? { addressAr } : {}),
        ...(defaultToothScheme ? { defaultToothScheme } : {}),
      })
      .where(eq(clinics.id, clinicId))
      .returning();

    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser!.id,
      actorEmail: req.clinicUser!.email,
      action: 'CLINIC_SETTINGS_UPDATED',
      entityType: 'clinic',
      entityId: clinicId,
      beforeState: before,
      afterState: updated,
    });

    res.json({ clinic: updated });
  } catch (error) {
    console.error('Update clinic failed:', error);
    res.status(500).json({ error: 'Failed to update clinic settings.' });
  }
});

clinicalRouter.post('/chairs', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { branchId, code, name, nameAr } = req.body as Record<string, string>;
    if (!branchId || !code || !name || !nameAr) {
      res.status(400).json({ error: 'Missing required chair fields' });
      return;
    }
    const chair = await withTx(async (tx) => {
      const [branch] = await tx
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.id, branchId), eq(branches.clinicId, clinicId)))
        .limit(1);
      if (!branch) {
        throw new Error('NOT_FOUND:Branch not found');
      }

      const [created] = await tx
        .insert(chairs)
        .values({ clinicId, branchId, code, name, nameAr })
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CHAIR_CREATED',
        entityType: 'chair',
        entityId: created.id,
        afterState: created,
      });

      return created;
    });

    res.status(201).json({ chair });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Create chair failed:', error);
    res.status(500).json({ error: 'Failed to create dental chair.' });
  }
});

// ---------------------------------------------------------------------------
// 2. STAFF & RBAC MANAGEMENT (Creation handled by setupRouter /staff; Disable instead of Delete)
// ---------------------------------------------------------------------------

const ALLOWED_STAFF_ROLES = new Set([
  'clinic_admin',
  'dentist',
  'assistant',
  'receptionist',
  'inventory_manager',
  'accountant',
]);

function stripSensitiveUserFields(u: typeof users.$inferSelect) {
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

clinicalRouter.patch('/staff/:id', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const staffId = String(req.params.id);
    const { role, hourlyRate, isActive, specialty } = req.body as {
      role?: string;
      hourlyRate?: string;
      isActive?: boolean;
      specialty?: string;
    };

    if (role !== undefined && !ALLOWED_STAFF_ROLES.has(role)) {
      res.status(400).json({ error: 'Invalid staff role.' });
      return;
    }

    if (staffId === req.clinicUser!.id && isActive === false) {
      res.status(400).json({ error: 'لا يمكنك تعطيل حسابك الحالي.' });
      return;
    }

    const [before] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, staffId), eq(users.clinicId, clinicId)))
      .limit(1);

    if (!before) {
      res.status(404).json({ error: 'Staff member not found' });
      return;
    }

    const [updated] = await withTx(async (tx) => {
      const [row] = await tx
        .update(users)
        .set({
          ...(role !== undefined ? { role } : {}),
          ...(hourlyRate !== undefined ? { hourlyRate: String(hourlyRate) } : {}),
          ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
          ...(specialty !== undefined ? { specialty: specialty ? String(specialty).trim() : null } : {}),
        })
        .where(and(eq(users.id, staffId), eq(users.clinicId, clinicId)))
        .returning();

      if (isActive === false) {
        await tx
          .update(localSessions)
          .set({ revokedAt: new Date().toISOString() })
          .where(eq(localSessions.userId, staffId));
      }

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: isActive === false ? 'STAFF_DISABLED' : 'STAFF_UPDATED',
        entityType: 'user',
        entityId: staffId,
        beforeState: stripSensitiveUserFields(before),
        afterState: stripSensitiveUserFields(row),
      });

      return [row];
    });

    res.json({ staff: stripSensitiveUserFields(updated) });
  } catch (error) {
    console.error('Update staff failed:', error);
    res.status(500).json({ error: 'Failed to update staff member.' });
  }
});

// ---------------------------------------------------------------------------
// 3. PATIENTS, ALLERGIES, MEDICAL HISTORY & ODONTOGRAM
// ---------------------------------------------------------------------------

clinicalRouter.get('/patients', requirePermission('patients:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const includeArchived = req.query.includeArchived === '1' || req.query.includeArchived === 'true';
    const patientList = await db
      .select()
      .from(patients)
      .where(
        includeArchived
          ? eq(patients.clinicId, clinicId)
          : and(eq(patients.clinicId, clinicId), isNull(patients.archivedAt)),
      )
      .orderBy(desc(patients.createdAt));

    const allAllergies = await db
      .select()
      .from(allergies)
      .where(and(eq(allergies.clinicId, clinicId), eq(allergies.isActive, true)));

    const histories = await db.select().from(medicalHistories).where(eq(medicalHistories.clinicId, clinicId));

    const enriched = patientList
      .map((p) => ({
        ...p,
        allergies: allAllergies.filter((a) => a.patientId === p.id),
        medicalHistory: histories.find((h) => h.patientId === p.id) ?? null,
      }))
      .sort((a, b) => comparePatientFileNumber(a.fileNumber, b.fileNumber));

    res.json({ patients: enriched });
  } catch (error) {
    console.error('Fetch patients failed:', error);
    res.status(500).json({ error: 'Failed to load patients.' });
  }
});

clinicalRouter.post('/patients', requirePermission('patients:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const optionalKey = getOptionalIdempotencyKey(req.header('Idempotency-Key'));
    const {
      fullName,
      fullNameAr,
      phone,
      gender,
      dateOfBirth,
      address,
      primaryDentistId,
      branchId,
      initialAllergy,
      chronicDiseases,
      allowDuplicate,
    } = req.body as Record<string, unknown> as {
      fullName?: string;
      fullNameAr?: string;
      phone?: string;
      gender?: string;
      dateOfBirth?: string;
      address?: string;
      primaryDentistId?: string;
      branchId?: string;
      initialAllergy?: string;
      chronicDiseases?: string;
      allowDuplicate?: boolean;
    };

    if (!fullNameAr?.trim() || !phone?.trim()) {
      res.status(400).json({ error: 'الاسم الكامل ورقم الهاتف مطلوبان.' });
      return;
    }
    if (!isWithinLength(fullNameAr, TEXT_LIMITS.shortName) || !isWithinLength(fullName, TEXT_LIMITS.shortName)) {
      res.status(400).json({ error: 'الاسم يتجاوز الحد الأقصى المسموح به (120 حرفاً).' });
      return;
    }
    if (!isWithinLength(address, TEXT_LIMITS.address) || !isWithinLength(chronicDiseases, TEXT_LIMITS.notes)) {
      res.status(400).json({ error: 'أحد الحقول النصية يتجاوز الحد الأقصى المسموح.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'INVALID_PHONE:رقم الهاتف غير صالح. استخدم أرقاماً ورمز + ومسافات فقط (6 إلى 16 خانة).' });
      return;
    }
    const dobCheck = validatePastOrTodayDob(dateOfBirth);
    if (!dobCheck.valid) {
      res.status(400).json({ error: dobCheck.reason || 'تاريخ الميلاد غير صالح.' });
      return;
    }
    const genderCheck = validatePatientGender(gender);
    if (gender !== undefined && gender !== null && String(gender).trim() !== '' && !genderCheck.valid) {
      res.status(400).json({ error: 'الجنس المحدد غير صالح (male / female).' });
      return;
    }
    const normalizedDob = dobCheck.normalized;
    const normalizedGender = genderCheck.normalized;

    const endpoint = '/api/v1/patients';
    const requestHash = hashClinicalRequest(endpoint, {
      fullName: fullName || null,
      fullNameAr: fullNameAr.trim(),
      phone: phone.trim(),
      gender: normalizedGender,
      dateOfBirth: normalizedDob,
      allowDuplicate: Boolean(allowDuplicate),
    });

    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await checkClinicalIdempotency(tx, clinicId, optionalKey, endpoint, requestHash);
        if (replay) return replay;
      }

      if (branchId) {
        const [br] = await tx
          .select({ id: branches.id })
          .from(branches)
          .where(and(eq(branches.id, branchId), eq(branches.clinicId, clinicId)))
          .limit(1);
        if (!br) throw new Error('NOT_FOUND:Branch not found');
      }
      if (primaryDentistId) {
        const [dent] = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.id, primaryDentistId), eq(users.clinicId, clinicId)))
          .limit(1);
        if (!dent) throw new Error('NOT_FOUND:Primary dentist not found');
      }

      if (!allowDuplicate) {
        const normName = normalizeNameForCompare(fullNameAr);
        const normPhone = normalizePhoneForCompare(phone);
        const existingPatients = await tx
          .select({ id: patients.id, fullNameAr: patients.fullNameAr, phone: patients.phone, fileNumber: patients.fileNumber })
          .from(patients)
          .where(and(eq(patients.clinicId, clinicId), isNull(patients.archivedAt)));
        const duplicate = existingPatients.find(
          (p) => normalizeNameForCompare(p.fullNameAr) === normName && normalizePhoneForCompare(p.phone) === normPhone,
        );
        if (duplicate) {
          throw new Error(`DUPLICATE_PATIENT:يوجد مريض مسجّل بنفس الاسم ورقم الهاتف (${duplicate.fileNumber}).`);
        }
      }

      const existingFileRows = await tx
        .select({ fileNumber: patients.fileNumber })
        .from(patients)
        .where(eq(patients.clinicId, clinicId));
      const usedFiles = new Set(existingFileRows.map((r) => r.fileNumber));
      let maxNum = 1000;
      for (const row of existingFileRows) {
        const m = /^PT-(\d+)$/i.exec(row.fileNumber.trim());
        if (m) {
          const n = Number(m[1]);
          if (Number.isFinite(n) && n > maxNum) maxNum = n;
        }
      }
      let nextNum = Math.max(1001, maxNum + 1);
      while (usedFiles.has(`PT-${nextNum}`)) nextNum++;
      const fileNumber = `PT-${nextNum}`;

      const [patient] = await tx
        .insert(patients)
        .values({
          clinicId,
          branchId: branchId || req.clinicUser!.branchId,
          fileNumber,
          fullName: (fullName || fullNameAr).trim(),
          fullNameAr: fullNameAr.trim(),
          phone: phone.trim(),
          gender: normalizedGender,
          dateOfBirth: normalizedDob,
          address: address?.trim() || null,
          primaryDentistId: primaryDentistId || null,
          isSample: false,
        })
        .returning();

      await tx.insert(medicalHistories).values({
        clinicId,
        patientId: patient.id,
        chronicDiseases: chronicDiseases?.trim() || null,
        updatedBy: req.clinicUser!.id,
      });

      if (initialAllergy && initialAllergy.trim()) {
        await tx.insert(allergies).values({
          clinicId,
          patientId: patient.id,
          allergen: initialAllergy.trim(),
          severity: 'moderate',
        });
      }

      await tx.insert(odontograms).values({
        clinicId,
        patientId: patient.id,
        scheme: 'FDI',
        dentitionType: getDefaultDentitionForDob(normalizedDob),
      });

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PATIENT_CREATED',
        entityType: 'patient',
        entityId: patient.id,
        afterState: patient,
      });

      const body = { patient };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body,
        });
      }

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace('NOT_FOUND:', '')) });
      return;
    }
    if (error instanceof Error && error.message.startsWith('DUPLICATE_PATIENT:')) {
      res.status(409).json({
        error: stripInternalUuids(error.message.replace('DUPLICATE_PATIENT:', '')),
        code: 'DUPLICATE_PATIENT',
      });
      return;
    }
    if (error instanceof Error && error.message.startsWith('IDEMPOTENCY_CONFLICT:')) {
      res.status(409).json({ error: error.message.replace('IDEMPOTENCY_CONFLICT:', '') });
      return;
    }
    console.error('Create patient failed:', error);
    res.status(500).json({ error: 'تعذر إنشاء ملف المريض.' });
  }
});

clinicalRouter.patch('/patients/:id', requirePermission('patients:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const patientId = String(req.params.id);
    const {
      fullName,
      fullNameAr,
      phone,
      gender,
      dateOfBirth,
      address,
      email,
    } = req.body as Record<string, unknown> as {
      fullName?: string;
      fullNameAr?: string;
      phone?: string;
      gender?: string;
      dateOfBirth?: string | null;
      address?: string | null;
      email?: string | null;
    };

    if (fullNameAr !== undefined && !String(fullNameAr).trim()) {
      res.status(400).json({ error: 'الاسم الكامل بالعربية لا يمكن أن يكون فارغاً.' });
      return;
    }
    if (fullNameAr !== undefined && !isWithinLength(String(fullNameAr), TEXT_LIMITS.shortName)) {
      res.status(400).json({ error: 'الاسم يتجاوز الحد الأقصى المسموح به (120 حرفاً).' });
      return;
    }
    if (fullName !== undefined && !isWithinLength(String(fullName), TEXT_LIMITS.shortName)) {
      res.status(400).json({ error: 'الاسم يتجاوز الحد الأقصى المسموح به (120 حرفاً).' });
      return;
    }
    if (phone !== undefined && !isValidPhone(String(phone))) {
      res.status(400).json({ error: 'INVALID_PHONE:رقم الهاتف غير صالح. استخدم أرقاماً ورمز + ومسافات فقط (6 إلى 16 خانة).' });
      return;
    }
    if (address !== undefined && address !== null && !isWithinLength(String(address), TEXT_LIMITS.address)) {
      res.status(400).json({ error: 'العنوان يتجاوز الحد الأقصى المسموح به.' });
      return;
    }
    if (email !== undefined && email !== null && String(email).trim() !== '') {
      const trimmedEmail = String(email).trim();
      if (!isWithinLength(trimmedEmail, TEXT_LIMITS.email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        res.status(400).json({ error: 'البريد الإلكتروني غير صالح.' });
        return;
      }
    }

    let normalizedDob: string | null | undefined;
    if (dateOfBirth !== undefined) {
      const dobCheck = validatePastOrTodayDob(dateOfBirth);
      if (!dobCheck.valid) {
        res.status(400).json({ error: dobCheck.reason || 'تاريخ الميلاد غير صالح.' });
        return;
      }
      normalizedDob = dobCheck.normalized;
    }

    let normalizedGender: string | undefined;
    if (gender !== undefined) {
      const genderCheck = validatePatientGender(gender);
      if (!genderCheck.valid) {
        res.status(400).json({ error: 'الجنس المحدد غير صالح (male / female).' });
        return;
      }
      normalizedGender = genderCheck.normalized;
    }

    const updated = await withTx(async (tx) => {
      const [existing] = await tx
        .select()
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!existing) return null;

      const patch: Record<string, unknown> = {};
      if (fullNameAr !== undefined) patch['fullNameAr'] = String(fullNameAr).trim();
      if (fullName !== undefined) patch['fullName'] = String(fullName).trim() || existing.fullNameAr;
      if (phone !== undefined) patch['phone'] = String(phone).trim();
      if (normalizedGender !== undefined) patch['gender'] = normalizedGender;
      if (normalizedDob !== undefined) patch['dateOfBirth'] = normalizedDob;
      if (address !== undefined) patch['address'] = address ? String(address).trim() : null;
      if (email !== undefined) patch['email'] = email && String(email).trim() ? String(email).trim() : null;

      if (Object.keys(patch).length === 0) {
        return existing;
      }

      const [next] = await tx
        .update(patients)
        .set(patch)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .returning();

      if (normalizedDob !== undefined) {
        const findingCount = sqlite
          .prepare('SELECT count(*) AS cnt FROM tooth_findings WHERE clinic_id = ? AND patient_id = ?')
          .get(clinicId, patientId) as { cnt: number };
        if (findingCount.cnt === 0) {
          await tx
            .update(odontograms)
            .set({ dentitionType: getDefaultDentitionForDob(normalizedDob) })
            .where(and(eq(odontograms.clinicId, clinicId), eq(odontograms.patientId, patientId)));
        }
      }

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PATIENT_UPDATED',
        entityType: 'patient',
        entityId: patientId,
        beforeState: existing,
        afterState: next,
      });

      return next;
    });

    if (!updated) {
      res.status(404).json({ error: 'المريض غير موجود.' });
      return;
    }
    res.json({ patient: updated });
  } catch (error) {
    console.error('Update patient failed:', error);
    res.status(500).json({ error: 'تعذر تحديث بيانات المريض.' });
  }
});

// Safe soft-archive for patient records (never silently drops linked clinical/financial history)
clinicalRouter.post('/patients/:id/archive', requirePermission('patients:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const patientId = String(req.params.id);
    const { confirm, reason } = req.body as { confirm?: boolean; reason?: string };

    const result = await withTx(async (tx) => {
      const [pat] = await tx
        .select()
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!pat) throw new Error('NOT_FOUND:لم يتم العثور على المريض.');

      const appts = sqlite
        .prepare("SELECT count(*) AS cnt FROM appointments WHERE clinic_id = ? AND patient_id = ? AND status NOT IN ('cancelled', 'completed', 'no_show')")
        .get(clinicId, patientId) as { cnt: number };
      const openInvoices = sqlite
        .prepare("SELECT count(*) AS cnt FROM patient_invoices WHERE clinic_id = ? AND patient_id = ? AND status NOT IN ('void', 'paid') AND CAST(balance_due AS REAL) > 0")
        .get(clinicId, patientId) as { cnt: number };

      if (!confirm) {
        return {
          requiresConfirmation: true,
          warnings: {
            upcomingAppointments: Number(appts?.cnt || 0),
            openBalanceInvoices: Number(openInvoices?.cnt || 0),
          },
        };
      }

      const nowIso = new Date().toISOString();
      const [updated] = await tx
        .update(patients)
        .set({ archivedAt: nowIso, isActive: false })
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PATIENT_ARCHIVED',
        entityType: 'patient',
        entityId: patientId,
        beforeState: pat,
        afterState: updated,
        reason: reason?.trim() || 'أرشفة آمنة لملف المريض',
      });

      return { archived: true, patient: updated };
    });

    res.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Archive patient failed:', error);
    res.status(500).json({ error: 'تعذر أرشفة ملف المريض.' });
  }
});

clinicalRouter.get('/patients/:id', requirePermission('patients:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const patientId = String(req.params.id);

    const [patient] = await db
      .select()
      .from(patients)
      .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
      .limit(1);

    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const [history] = await db
      .select()
      .from(medicalHistories)
      .where(and(eq(medicalHistories.patientId, patientId), eq(medicalHistories.clinicId, clinicId)))
      .limit(1);

    const patientAllergies = await db
      .select()
      .from(allergies)
      .where(and(eq(allergies.patientId, patientId), eq(allergies.clinicId, clinicId)));

    const medications = await db
      .select()
      .from(patientMedications)
      .where(and(eq(patientMedications.patientId, patientId), eq(patientMedications.clinicId, clinicId)));

    const patientConsents = await db
      .select()
      .from(consents)
      .where(and(eq(consents.patientId, patientId), eq(consents.clinicId, clinicId)));

    const patientAttachments = await db
      .select()
      .from(attachments)
      .where(and(eq(attachments.patientId, patientId), eq(attachments.clinicId, clinicId)));

    const [odontogram] = await db
      .select()
      .from(odontograms)
      .where(and(eq(odontograms.patientId, patientId), eq(odontograms.clinicId, clinicId)))
      .limit(1);

    const findings = odontogram
      ? await db
          .select()
          .from(toothFindings)
          .where(and(eq(toothFindings.odontogramId, odontogram.id), eq(toothFindings.clinicId, clinicId)))
      : [];

    await withTx(async (tx) => {
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PATIENT_VIEWED',
        entityType: 'patient',
        entityId: patientId,
        afterState: { scope: 'patient_detail' },
      });
    });

    res.json({
      patient,
      medicalHistory: history ?? null,
      allergies: patientAllergies,
      medications,
      consents: patientConsents,
      attachments: patientAttachments,
      odontogram: odontogram ?? null,
      toothFindings: findings,
    });
  } catch (error) {
    logger.error('get_patient_detail_failed', error, { clinicId: req.clinicId });
    res.status(500).json({ error: 'Failed to load patient profile.' });
  }
});

clinicalRouter.post('/patients/:id/allergies', requirePermission('patients:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const patientId = String(req.params.id);
    const { allergen, severity, reaction } = req.body as Record<string, string>;
    if (!allergen || !allergen.trim()) {
      res.status(400).json({ error: 'اسم الحساسية مطلوب' });
      return;
    }

    const normAllergen = allergen.trim().toLowerCase().replace(/\s+/g, ' ');

    const created = await withTx(async (tx) => {
      const [patient] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!patient) throw new Error('NOT_FOUND:Patient not found');

      const existingAllergies = await tx
        .select()
        .from(allergies)
        .where(and(eq(allergies.patientId, patientId), eq(allergies.clinicId, clinicId)));

      const duplicate = existingAllergies.find(
        (a) => a.allergen.trim().toLowerCase().replace(/\s+/g, ' ') === normAllergen
      );
      if (duplicate) {
        throw new Error('DUPLICATE_ALLERGY:عذراً، هذه الحساسية مسجلة مسبقاً لهذا المريض.');
      }

      const [row] = await tx
        .insert(allergies)
        .values({
          clinicId,
          patientId,
          allergen: allergen.trim(),
          severity: severity || 'moderate',
          reaction: reaction || null,
        })
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'ALLERGY_RECORDED',
        entityType: 'allergy',
        entityId: row.id,
        afterState: row,
      });

      return row;
    });

    res.status(201).json({ allergy: created });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && error.message.startsWith('DUPLICATE_ALLERGY:')) {
      res.status(409).json({ error: error.message.replace('DUPLICATE_ALLERGY:', '') });
      return;
    }
    console.error('Add allergy failed:', error);
    res.status(500).json({ error: 'Failed to record allergy.' });
  }
});

clinicalRouter.patch('/patients/:id/medical', requirePermission('clinical:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const patientId = String(req.params.id);
    const { bloodType, chronicDiseases, diabetes, hypertension, bleedingDisorder, cardiacCondition } = req.body as {
      bloodType?: string;
      chronicDiseases?: string;
      diabetes?: boolean;
      hypertension?: boolean;
      bleedingDisorder?: boolean;
      cardiacCondition?: boolean;
    };

    const updated = await withTx(async (tx) => {
      const [patient] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!patient) throw new Error('NOT_FOUND:Patient not found');

      const [existing] = await tx
        .select()
        .from(medicalHistories)
        .where(and(eq(medicalHistories.patientId, patientId), eq(medicalHistories.clinicId, clinicId)))
        .limit(1);

      if (existing) {
        const [row] = await tx
          .update(medicalHistories)
          .set({
            bloodType: bloodType ?? existing.bloodType,
            chronicDiseases: chronicDiseases ?? existing.chronicDiseases,
            diabetes: diabetes ?? existing.diabetes,
            hypertension: hypertension ?? existing.hypertension,
            bleedingDisorder: bleedingDisorder ?? existing.bleedingDisorder,
            cardiacCondition: cardiacCondition ?? existing.cardiacCondition,
            updatedBy: req.clinicUser!.id,
            updatedAt: new Date().toISOString(),
          })
          .where(and(eq(medicalHistories.id, existing.id), eq(medicalHistories.clinicId, clinicId)))
          .returning();
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'MEDICAL_HISTORY_UPDATED',
          entityType: 'medical_history',
          entityId: row.id,
          beforeState: {
            patientId,
            diabetes: existing.diabetes,
            hypertension: existing.hypertension,
            bleedingDisorder: existing.bleedingDisorder,
            cardiacCondition: existing.cardiacCondition,
            bloodType: existing.bloodType,
          },
          afterState: {
            patientId,
            diabetes: row.diabetes,
            hypertension: row.hypertension,
            bleedingDisorder: row.bleedingDisorder,
            cardiacCondition: row.cardiacCondition,
            bloodType: row.bloodType,
            chronicDiseasesChanged: chronicDiseases !== undefined && chronicDiseases !== existing.chronicDiseases,
          },
        });
        return row;
      }

      const [row] = await tx
        .insert(medicalHistories)
        .values({
          clinicId,
          patientId,
          bloodType,
          chronicDiseases,
          diabetes: Boolean(diabetes),
          hypertension: Boolean(hypertension),
          bleedingDisorder: Boolean(bleedingDisorder),
          cardiacCondition: Boolean(cardiacCondition),
          updatedBy: req.clinicUser!.id,
        })
        .returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'MEDICAL_HISTORY_CREATED',
        entityType: 'medical_history',
        entityId: row.id,
        afterState: {
          patientId,
          diabetes: row.diabetes,
          hypertension: row.hypertension,
          bleedingDisorder: row.bleedingDisorder,
          cardiacCondition: row.cardiacCondition,
          bloodType: row.bloodType,
          hasChronicDiseases: Boolean(chronicDiseases),
        },
      });
      return row;
    });

    res.json({ medicalHistory: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    logger.error('update_medical_history_failed', error, { clinicId: req.clinicId });
    res.status(500).json({ error: 'Failed to update medical history.' });
  }
});

clinicalRouter.put('/odontograms/:patientId/tooth', requirePermission('clinical:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const patientId = String(req.params.patientId);
    const { toothNumber, condition, surfaces, notes, dentitionType } = req.body as {
      toothNumber: string;
      condition: string;
      surfaces?: string[];
      notes?: string;
      dentitionType?: string;
    };

    if (!toothNumber || !condition) {
      res.status(400).json({ error: 'رقم السن والحالة السريرية مطلوبان.' });
      return;
    }
    if (!isValidFdiTooth(toothNumber)) {
      res.status(400).json({
        error: 'INVALID_TOOTH_NUMBER:رقم السن غير صالح وفق ترقيم FDI (الأسنان الدائمة 11–48 أو اللبنية 51–85).',
        code: 'INVALID_TOOTH_NUMBER',
      });
      return;
    }
    if (!isWithinLength(notes, TEXT_LIMITS.notes)) {
      res.status(400).json({ error: 'الملاحظة تتجاوز الحد المسموح به.' });
      return;
    }

    const saved = await withTx(async (tx) => {
      const [patient] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!patient) throw new Error('NOT_FOUND:Patient not found');

      let [odo] = await tx
        .select()
        .from(odontograms)
        .where(and(eq(odontograms.patientId, patientId), eq(odontograms.clinicId, clinicId)))
        .limit(1);

      if (!odo) {
        [odo] = await tx
          .insert(odontograms)
          .values({
            clinicId,
            patientId,
            scheme: 'FDI',
            dentitionType: dentitionType || 'permanent',
          })
          .returning();
      }

      const [existing] = await tx
        .select()
        .from(toothFindings)
        .where(
          and(
            eq(toothFindings.odontogramId, odo.id),
            eq(toothFindings.toothNumber, toothNumber),
            eq(toothFindings.clinicId, clinicId),
          ),
        )
        .limit(1);

      let row;
      if (existing) {
        [row] = await tx
          .update(toothFindings)
          .set({
            condition,
            surfaces: surfaces ?? [],
            notes: notes ?? null,
            recordedBy: req.clinicUser!.id,
            updatedAt: new Date().toISOString(),
          })
          .where(and(eq(toothFindings.id, existing.id), eq(toothFindings.clinicId, clinicId)))
          .returning();
      } else {
        [row] = await tx
          .insert(toothFindings)
          .values({
            clinicId,
            odontogramId: odo.id,
            patientId,
            toothNumber,
            condition,
            surfaces: surfaces ?? [],
            notes: notes ?? null,
            recordedBy: req.clinicUser!.id,
          })
          .returning();
      }

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'ODONTOGRAM_TOOTH_UPDATED',
        entityType: 'tooth_finding',
        entityId: row.id,
        beforeState: existing ?? null,
        afterState: row,
      });

      return row;
    });

    res.json({ finding: saved });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Update odontogram failed:', error);
    res.status(500).json({ error: 'Failed to update tooth finding.' });
  }
});

// ---------------------------------------------------------------------------
// 4. APPOINTMENTS (Conflict Detection + Convert to Encounter)
// ---------------------------------------------------------------------------

clinicalRouter.get('/appointments', requirePermission('appointments:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const rows = await db
      .select()
      .from(appointments)
      .where(eq(appointments.clinicId, clinicId))
      .orderBy(asc(appointments.startTime));
    res.json({ appointments: rows });
  } catch (error) {
    console.error('Fetch appointments failed:', error);
    res.status(500).json({ error: 'Failed to load appointments.' });
  }
});

clinicalRouter.post('/appointments', requirePermission('appointments:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const {
      branchId,
      patientId,
      dentistId,
      chairId,
      startTime,
      endTime,
      reason,
      notes,
      localDayOfWeek,
      localStartHHMM,
      localEndHHMM,
    } = req.body as Record<string, string>;

    const optionalKey = getOptionalIdempotencyKey(req.header('Idempotency-Key'));
    const allowPast = Boolean((req.body as { allowPast?: boolean }).allowPast);
    if (!patientId || !dentistId || !chairId || !startTime || !endTime || !reason?.trim()) {
      res.status(400).json({ error: 'جميع حقول الموعد المطلوبة يجب تعبئتها.' });
      return;
    }
    if (!isWithinLength(reason, TEXT_LIMITS.reason) || !isWithinLength(notes, TEXT_LIMITS.notes)) {
      res.status(400).json({ error: 'أحد الحقول النصية يتجاوز الطول المسموح.' });
      return;
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      res.status(400).json({ error: 'نطاق وقت الموعد غير صالح.' });
      return;
    }
    const durationMin = (end.getTime() - start.getTime()) / 60_000;
    if (durationMin < 15) {
      res.status(400).json({ error: 'الحد الأدنى لمدة الموعد هو 15 دقيقة.' });
      return;
    }
    if (!allowPast && isPastDateTime(start, 10)) {
      res.status(409).json({
        error: 'PAST_APPOINTMENT:وقت الموعد في الماضي. يرجى التأكيد إذا كنت ترغب في تسجيل موعد سابق.',
        code: 'PAST_APPOINTMENT',
      });
      return;
    }

    const endpoint = '/api/v1/appointments';
    const requestHash = hashClinicalRequest(endpoint, { patientId, dentistId, chairId, startTime: start.toISOString(), endTime: end.toISOString(), reason: reason.trim() });

    const effectiveBranchId = branchId || req.clinicUser!.branchId!;
    const checkDay = localDayOfWeek !== undefined ? Number(localDayOfWeek) : start.getUTCDay();
    const checkStartHHMM = localStartHHMM || start.toISOString().slice(11, 16);
    const checkEndHHMM = localEndHHMM || end.toISOString().slice(11, 16);

    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await checkClinicalIdempotency(tx, clinicId, optionalKey, endpoint, requestHash);
        if (replay) return replay;
      }
      // Verify every referenced entity belongs to the current clinic
      const [br] = await tx
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.id, effectiveBranchId), eq(branches.clinicId, clinicId)))
        .limit(1);
      if (!br) throw new Error('NOT_FOUND:Branch not found');

      const [pat] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!pat) throw new Error('NOT_FOUND:Patient not found');

      const [dent] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, dentistId), eq(users.clinicId, clinicId)))
        .limit(1);
      if (!dent) throw new Error('NOT_FOUND:Dentist not found');

      const [ch] = await tx
        .select({ id: chairs.id })
        .from(chairs)
        .where(and(eq(chairs.id, chairId), eq(chairs.clinicId, clinicId)))
        .limit(1);
      if (!ch) throw new Error('NOT_FOUND:Chair not found');

      // Enforce clinic working hours when configured for this branch & weekday
      const [wh] = await tx
        .select()
        .from(workingHours)
        .where(
          and(
            eq(workingHours.clinicId, clinicId),
            eq(workingHours.branchId, effectiveBranchId),
            eq(workingHours.dayOfWeek, checkDay),
          ),
        )
        .limit(1);

      if (wh) {
        if (wh.isClosed) {
          throw new Error('CONFLICT:العيادة مغلقة في هذا اليوم وفق جدول ساعات العمل المعتمد');
        }
        if (checkStartHHMM < wh.openTime || checkEndHHMM > wh.closeTime) {
          throw new Error(`CONFLICT:وقت الموعد خارج ساعات عمل العيادة (${wh.openTime} - ${wh.closeTime})`);
        }
      }

      // Atomic conflict detection for both Dentist AND Chair (BEGIN IMMEDIATE serializes writes)
      const conflicts = sqlite
        .prepare(
          `SELECT id, dentist_id, chair_id, start_time, end_time
           FROM appointments
           WHERE clinic_id = ?
             AND status NOT IN ('cancelled', 'no_show')
             AND start_time < ?
             AND end_time > ?
             AND (dentist_id = ? OR chair_id = ?)`,
        )
        .all(clinicId, end.toISOString(), start.toISOString(), dentistId, chairId) as Array<{
          dentist_id: string;
          chair_id: string;
        }>;

      if (conflicts.length > 0) {
        const conflict = conflicts[0];
        const reasonMsg =
          conflict.dentist_id === dentistId
            ? 'تعارض في جدول الطبيب: يوجد موعد آخر للطبيب في نفس التوقيت'
            : 'تعارض في الكرسي السني: الكرسي محجوز لموعد آخر في نفس التوقيت';
        throw new Error(`CONFLICT:${reasonMsg}`);
      }

      const [appt] = await tx
        .insert(appointments)
        .values({
          clinicId,
          branchId: branchId || req.clinicUser!.branchId!,
          patientId,
          dentistId,
          chairId,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          status: 'scheduled',
          reason,
          notes: notes || null,
          createdBy: req.clinicUser!.id,
        })
        .returning();

      await tx.insert(appointmentStatusHistory).values({
        clinicId,
        appointmentId: appt.id,
        fromStatus: null,
        toStatus: 'scheduled',
        changedBy: req.clinicUser!.id,
      });

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'APPOINTMENT_BOOKED',
        entityType: 'appointment',
        entityId: appt.id,
        afterState: appt,
      });

      await scheduleAppointmentReminders(tx, {
        clinicId,
        appointmentId: appt.id,
        patientId,
        startTime: start,
      });

      const body = { appointment: appt };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body,
        });
      }

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace('NOT_FOUND:', '')) });
      return;
    }
    if (error instanceof Error && error.message.startsWith('CONFLICT:')) {
      res.status(409).json({ error: stripInternalUuids(error.message.replace('CONFLICT:', '')) });
      return;
    }
    if (error instanceof Error && error.message.startsWith('IDEMPOTENCY_CONFLICT:')) {
      res.status(409).json({ error: error.message.replace('IDEMPOTENCY_CONFLICT:', '') });
      return;
    }
    console.error('Create appointment failed:', error);
    res.status(500).json({ error: 'تعذر حجز الموعد.' });
  }
});

clinicalRouter.patch('/appointments/:id/status', requirePermission('appointments:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const apptId = String(req.params.id);
    const { status, reason } = req.body as { status: string; reason?: string };

    const updated = await withTx(async (tx) => {
      const [existing] = await tx
        .select()
        .from(appointments)
        .where(and(eq(appointments.id, apptId), eq(appointments.clinicId, clinicId)))
        .limit(1);

      if (!existing) {
        throw new Error('NOT_FOUND:Appointment not found');
      }

      const [row] = await tx
        .update(appointments)
        .set({ status })
        .where(and(eq(appointments.id, apptId), eq(appointments.clinicId, clinicId)))
        .returning();

      await tx.insert(appointmentStatusHistory).values({
        clinicId,
        appointmentId: apptId,
        fromStatus: existing.status,
        toStatus: status,
        changedBy: req.clinicUser!.id,
        reason: reason || null,
      });

      if (status === 'cancelled' || status === 'no_show' || status === 'completed') {
        await cancelPendingAppointmentReminders(tx, {
          clinicId,
          appointmentId: apptId,
          reason: `Appointment transitioned to ${status}`,
        });
      }

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'APPOINTMENT_STATUS_UPDATED',
        entityType: 'appointment',
        entityId: apptId,
        beforeState: { status: existing.status },
        afterState: { status, patientId: existing.patientId },
        reason: reason || undefined,
      });

      return row;
    });

    res.json({ appointment: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    logger.error('update_appointment_status_failed', error, { clinicId: req.clinicId });
    res.status(500).json({ error: 'Failed to update appointment status.' });
  }
});

clinicalRouter.post(
  '/appointments/:id/convert-encounter',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const apptId = String(req.params.id);

      const [appt] = await db
        .select()
        .from(appointments)
        .where(and(eq(appointments.id, apptId), eq(appointments.clinicId, clinicId)))
        .limit(1);

      if (!appt) {
        res.status(404).json({ error: 'Appointment not found' });
        return;
      }

      if (appt.encounterId) {
        const [existingEnc] = await db
          .select()
          .from(encounters)
          .where(eq(encounters.id, appt.encounterId))
          .limit(1);
        res.json({ encounter: existingEnc, alreadyExisted: true });
        return;
      }

      const encounter = await withTx(async (tx) => {
        const [enc] = await tx
          .insert(encounters)
          .values({
            clinicId,
            branchId: appt.branchId,
            patientId: appt.patientId,
            appointmentId: appt.id,
            dentistId: appt.dentistId,
            chairId: appt.chairId,
            status: 'open',
            chiefComplaint: appt.reason,
          })
          .returning();

        await tx
          .update(appointments)
          .set({ encounterId: enc.id, status: 'in_chair' })
          .where(eq(appointments.id, appt.id));

        await tx.insert(appointmentStatusHistory).values({
          clinicId,
          appointmentId: appt.id,
          fromStatus: appt.status,
          toStatus: 'in_chair',
          changedBy: req.clinicUser!.id,
          reason: 'Converted to clinical encounter',
        });

        return enc;
      });

      res.status(201).json({ encounter });
    } catch (error) {
      console.error('Convert to encounter failed:', error);
      res.status(500).json({ error: 'Failed to convert appointment to encounter.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 5. CLINICAL ENCOUNTERS, NOTES (VERSIONED), TEMPLATES, PLANS & EXECUTIONS
// ---------------------------------------------------------------------------

clinicalRouter.get('/encounters', requirePermission('clinical:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const encList = await db
      .select()
      .from(encounters)
      .where(eq(encounters.clinicId, clinicId))
      .orderBy(desc(encounters.startedAt));

    const notes = await db.select().from(clinicalNotes).where(eq(clinicalNotes.clinicId, clinicId));
    const dx = await db.select().from(diagnoses).where(eq(diagnoses.clinicId, clinicId));

    res.json({
      encounters: encList.map((e) => ({
        ...e,
        notes: notes.filter((n) => n.encounterId === e.id),
        diagnoses: dx.filter((d) => d.encounterId === e.id),
      })),
    });
  } catch (error) {
    console.error('Load encounters failed:', error);
    res.status(500).json({ error: 'Failed to load clinical encounters.' });
  }
});

clinicalRouter.post('/encounters', requirePermission('clinical:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { patientId, dentistId, chairId, chiefComplaint, examinationFindings, branchId } = req.body as Record<string, string>;
    if (!patientId) {
      res.status(400).json({ error: 'patientId is required' });
      return;
    }

    const effectiveBranchId = branchId || req.clinicUser!.branchId!;
    const effectiveDentistId = dentistId || req.clinicUser!.id;

    const enc = await withTx(async (tx) => {
      const [pat] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!pat) throw new Error('NOT_FOUND:Patient not found');

      const [br] = await tx
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.id, effectiveBranchId), eq(branches.clinicId, clinicId)))
        .limit(1);
      if (!br) throw new Error('NOT_FOUND:Branch not found');

      const [dent] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, effectiveDentistId), eq(users.clinicId, clinicId)))
        .limit(1);
      if (!dent) throw new Error('NOT_FOUND:Dentist not found');

      if (chairId) {
        const [ch] = await tx
          .select({ id: chairs.id })
          .from(chairs)
          .where(and(eq(chairs.id, chairId), eq(chairs.clinicId, clinicId)))
          .limit(1);
        if (!ch) throw new Error('NOT_FOUND:Chair not found');
      }

      const [created] = await tx
        .insert(encounters)
        .values({
          clinicId,
          branchId: effectiveBranchId,
          patientId,
          dentistId: effectiveDentistId,
          chairId: chairId || null,
          status: 'open',
          chiefComplaint: chiefComplaint || null,
          examinationFindings: examinationFindings || null,
        })
        .returning();
      return created;
    });

    res.status(201).json({ encounter: enc });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Create encounter failed:', error);
    res.status(500).json({ error: 'Failed to create encounter.' });
  }
});

clinicalRouter.post('/encounters/:id/notes', requirePermission('clinical:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const encounterId = String(req.params.id);
    const { content, approveNow, existingNoteId, changeReason } = req.body as {
      content: string;
      approveNow?: boolean;
      existingNoteId?: string;
      changeReason?: string;
    };

    if (!content?.trim()) {
      res.status(400).json({ error: 'Note content is required' });
      return;
    }

    const [enc] = await db
      .select()
      .from(encounters)
      .where(and(eq(encounters.id, encounterId), eq(encounters.clinicId, clinicId)))
      .limit(1);

    if (!enc) {
      res.status(404).json({ error: 'Encounter not found' });
      return;
    }

    const note = await withTx(async (tx) => {
      if (existingNoteId) {
        const [prev] = await tx
          .select()
          .from(clinicalNotes)
          .where(
            and(
              eq(clinicalNotes.id, existingNoteId),
              eq(clinicalNotes.clinicId, clinicId),
              eq(clinicalNotes.encounterId, encounterId),
            ),
          )
          .limit(1);
        if (!prev) throw new Error('NOT_FOUND:Note not found');

        const nextVer = prev.currentVersion + 1;
        const newStatus = prev.status === 'approved' || prev.status === 'amended' ? 'amended' : approveNow ? 'approved' : 'draft';

        const [updated] = await tx
          .update(clinicalNotes)
          .set({
            content,
            currentVersion: nextVer,
            status: newStatus,
            approvedAt: newStatus === 'approved' || newStatus === 'amended' ? new Date().toISOString() : null,
          })
          .where(eq(clinicalNotes.id, existingNoteId))
          .returning();

        await tx.insert(clinicalNoteVersions).values({
          clinicId,
          clinicalNoteId: updated.id,
          versionNumber: nextVer,
          content,
          authorId: req.clinicUser!.id,
          changeReason: changeReason || (prev.status === 'approved' ? 'Addendum to approved clinical note' : 'Draft revision'),
        });

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'CLINICAL_NOTE_UPDATED',
          entityType: 'clinical_note',
          entityId: updated.id,
          beforeState: { status: prev.status, version: prev.currentVersion },
          afterState: {
            encounterId,
            patientId: enc.patientId,
            status: newStatus,
            version: nextVer,
          },
          reason: changeReason || undefined,
        });

        return updated;
      }

      const [created] = await tx
        .insert(clinicalNotes)
        .values({
          clinicId,
          encounterId,
          patientId: enc.patientId,
          authorId: req.clinicUser!.id,
          status: approveNow ? 'approved' : 'draft',
          currentVersion: 1,
          content,
          approvedAt: approveNow ? new Date().toISOString() : null,
        })
        .returning();

      await tx.insert(clinicalNoteVersions).values({
        clinicId,
        clinicalNoteId: created.id,
        versionNumber: 1,
        content,
        authorId: req.clinicUser!.id,
        changeReason: approveNow ? 'Initial approved note' : 'Initial draft',
      });

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CLINICAL_NOTE_CREATED',
        entityType: 'clinical_note',
        entityId: created.id,
        afterState: {
          encounterId,
          patientId: enc.patientId,
          status: created.status,
          version: 1,
        },
      });

      return created;
    });

    res.status(201).json({ note });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    logger.error('save_clinical_note_failed', error, { clinicId: req.clinicId });
    res.status(500).json({ error: 'Failed to save clinical note.' });
  }
});

// Versioned Procedure Templates
clinicalRouter.get('/procedure-templates', requirePermission('patients:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const templates = await db.select().from(procedureTemplates).where(eq(procedureTemplates.clinicId, clinicId));
    const versions = await db
      .select()
      .from(procedureTemplateVersions)
      .where(eq(procedureTemplateVersions.clinicId, clinicId))
      .orderBy(desc(procedureTemplateVersions.versionNumber));

    res.json({
      templates: templates.map((t) => ({
        ...t,
        latestVersion: versions.find((v) => v.templateId === t.id && v.versionNumber === t.currentVersionNumber) ?? versions.find((v) => v.templateId === t.id),
        versions: versions.filter((v) => v.templateId === t.id),
      })),
    });
  } catch (error) {
    console.error('Fetch procedure templates failed:', error);
    res.status(500).json({ error: 'Failed to load procedure templates.' });
  }
});

clinicalRouter.post(
  '/procedure-templates',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const {
        code,
        name,
        nameAr,
        category,
        defaultPrice,
        currencyCode,
        estimatedMinutes,
        estimatedLaborCost,
        estimatedExternalCost,
        estimatedOverheadCost,
        materialsSpec,
      } = req.body as {
        code: string;
        name?: string;
        nameAr: string;
        category?: string;
        defaultPrice: string;
        currencyCode?: string;
        estimatedMinutes?: number;
        estimatedLaborCost?: string;
        estimatedExternalCost?: string;
        estimatedOverheadCost?: string;
        materialsSpec?: Array<{ materialId: string; quantityBase: string; unitCode: string }>;
      };

      if (!code?.trim() || !nameAr?.trim() || !isNonNegativeDecimalString(defaultPrice, true)) {
        res.status(400).json({ error: 'NEGATIVE_AMOUNT:الرمز والاسم وسعر غير سالب مطلوبة.' });
        return;
      }
      if (
        (estimatedLaborCost !== undefined && !isNonNegativeDecimalString(estimatedLaborCost, true)) ||
        (estimatedExternalCost !== undefined && !isNonNegativeDecimalString(estimatedExternalCost, true)) ||
        (estimatedOverheadCost !== undefined && !isNonNegativeDecimalString(estimatedOverheadCost, true))
      ) {
        res.status(400).json({ error: 'NEGATIVE_AMOUNT:تكاليف القالب يجب أن تكون قيماً موجبة أو صفراً.' });
        return;
      }

      const created = await withTx(async (tx) => {
        for (const spec of materialsSpec ?? []) {
          const [mat] = await tx
            .select({ id: materials.id })
            .from(materials)
            .where(and(eq(materials.id, spec.materialId), eq(materials.clinicId, clinicId)))
            .limit(1);
          if (!mat) throw new Error('NOT_FOUND:Material not found');
        }

        const [tpl] = await tx
          .insert(procedureTemplates)
          .values({
            clinicId,
            code: code.trim(),
            name: (name || nameAr).trim(),
            nameAr: nameAr.trim(),
            category: category || 'restorative',
            defaultPrice,
            currencyCode: currencyCode || 'USD',
            currentVersionNumber: 1,
          })
          .returning();

        const [ver] = await tx
          .insert(procedureTemplateVersions)
          .values({
            clinicId,
            templateId: tpl.id,
            versionNumber: 1,
            name: tpl.name,
            nameAr: tpl.nameAr,
            estimatedMinutes: Number(estimatedMinutes) || 30,
            defaultPrice,
            currencyCode: tpl.currencyCode,
            estimatedLaborCost: estimatedLaborCost || '0.0000',
            estimatedExternalCost: estimatedExternalCost || '0.0000',
            estimatedOverheadCost: estimatedOverheadCost || '0.0000',
            materialsSpec: materialsSpec ?? [],
          })
          .returning();

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'PROCEDURE_TEMPLATE_CREATED',
          entityType: 'procedure_template',
          entityId: tpl.id,
          afterState: { template: tpl, version: ver },
        });

        return { ...tpl, latestVersion: ver, versions: [ver] };
      });

      res.status(201).json({ template: created });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Create procedure template failed:', error);
      res.status(500).json({ error: 'Failed to create procedure template.' });
    }
  },
);

clinicalRouter.post(
  '/procedure-templates/:id/versions',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const templateId = String(req.params.id);
      const { defaultPrice, estimatedMinutes, estimatedLaborCost, estimatedExternalCost, estimatedOverheadCost, materialsSpec } = req.body as {
        defaultPrice: string;
        estimatedMinutes: number;
        estimatedLaborCost?: string;
        estimatedExternalCost?: string;
        estimatedOverheadCost?: string;
        materialsSpec?: Array<{ materialId: string; quantityBase: string; unitCode: string }>;
      };

      const [tpl] = await db
        .select()
        .from(procedureTemplates)
        .where(and(eq(procedureTemplates.id, templateId), eq(procedureTemplates.clinicId, clinicId)))
        .limit(1);

      if (!tpl) {
        res.status(404).json({ error: 'Template not found' });
        return;
      }

      const newVer = await withTx(async (tx) => {
        for (const spec of materialsSpec ?? []) {
          const [mat] = await tx
            .select({ id: materials.id })
            .from(materials)
            .where(and(eq(materials.id, spec.materialId), eq(materials.clinicId, clinicId)))
            .limit(1);
          if (!mat) throw new Error('NOT_FOUND:Material not found');
        }

        const nextNum = tpl.currentVersionNumber + 1;
        const [ver] = await tx
          .insert(procedureTemplateVersions)
          .values({
            clinicId,
            templateId,
            versionNumber: nextNum,
            name: tpl.name,
            nameAr: tpl.nameAr,
            estimatedMinutes: Number(estimatedMinutes) || 30,
            defaultPrice: defaultPrice || tpl.defaultPrice,
            currencyCode: tpl.currencyCode,
            estimatedLaborCost: estimatedLaborCost || '10.0000',
            estimatedExternalCost: estimatedExternalCost || '0.0000',
            estimatedOverheadCost: estimatedOverheadCost || '3.0000',
            materialsSpec: materialsSpec ?? [],
          })
          .returning();

        await tx
          .update(procedureTemplates)
          .set({ currentVersionNumber: nextNum, defaultPrice: defaultPrice || tpl.defaultPrice })
          .where(eq(procedureTemplates.id, templateId));

        return ver;
      });

      res.status(201).json({ version: newVer });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Create template version failed:', error);
      res.status(500).json({ error: 'Failed to create template version.' });
    }
  },
);

// Treatment Plans (ESTIMATES ONLY — never consumes stock or bills!)
// Edit material BOM links on the active procedure template version
clinicalRouter.put(
  '/procedure-templates/:id/bom',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const templateId = String(req.params.id);
      const { materialsSpec } = req.body as {
        materialsSpec?: Array<{ materialId: string; quantityBase: string; isRequired?: boolean }>;
      };
      if (!Array.isArray(materialsSpec)) {
        res.status(400).json({ error: 'قائمة المواد غير صالحة.' });
        return;
      }

      for (const spec of materialsSpec) {
        if (!spec.materialId || !spec.quantityBase || !isNonNegativeDecimalString(spec.quantityBase, false)) {
          res.status(400).json({
            error: 'INVALID_BOM_ITEM:يجب اختيار مادة صالحة وكمية موجبة لكل بند.',
          });
          return;
        }
      }

      const updated = await withTx(async (tx) => {
        const [tpl] = await tx
          .select()
          .from(procedureTemplates)
          .where(and(eq(procedureTemplates.id, templateId), eq(procedureTemplates.clinicId, clinicId)))
          .limit(1);
        if (!tpl) throw new Error('NOT_FOUND:قالب الإجراء غير موجود.');

        const normalizedSpec: Array<{ materialId: string; quantityBase: string; unitCode: string }> = [];
        for (const spec of materialsSpec) {
          const [mat] = await tx
            .select({ id: materials.id, baseUnitCode: materials.baseUnitCode })
            .from(materials)
            .where(and(eq(materials.id, spec.materialId), eq(materials.clinicId, clinicId)))
            .limit(1);
          if (!mat) throw new Error('NOT_FOUND:إحدى المواد غير موجودة في مخزون العيادة.');
          normalizedSpec.push({
            materialId: mat.id,
            quantityBase: spec.quantityBase,
            unitCode: mat.baseUnitCode,
          });
        }

        const [ver] = await tx
          .select()
          .from(procedureTemplateVersions)
          .where(
            and(
              eq(procedureTemplateVersions.templateId, tpl.id),
              eq(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber),
              eq(procedureTemplateVersions.clinicId, clinicId),
            ),
          )
          .limit(1);
        if (!ver) throw new Error('NOT_FOUND:إصدار قالب الإجراء غير موجود.');

        const [savedVer] = await tx
          .update(procedureTemplateVersions)
          .set({ materialsSpec: normalizedSpec })
          .where(eq(procedureTemplateVersions.id, ver.id))
          .returning();

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'TEMPLATE_BOM_UPDATED',
          entityType: 'procedure_template',
          entityId: tpl.id,
          afterState: { versionNumber: savedVer.versionNumber, materialsCount: materialsSpec.length },
        });

        return { template: tpl, version: savedVer };
      });

      res.json(updated);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Update template BOM failed:', error);
      res.status(500).json({ error: 'تعذر تحديث قائمة المواد المرتبطة بالإجراء.' });
    }
  },
);

clinicalRouter.get('/treatment-plans', requirePermission('patients:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const plans = await db
      .select()
      .from(treatmentPlans)
      .where(eq(treatmentPlans.clinicId, clinicId))
      .orderBy(desc(treatmentPlans.createdAt));
    const items = await db.select().from(treatmentPlanItems).where(eq(treatmentPlanItems.clinicId, clinicId));
    res.json({
      plans: plans.map((p) => ({
        ...p,
        items: items.filter((i) => i.planId === p.id),
      })),
    });
  } catch (error) {
    console.error('Load treatment plans failed:', error);
    res.status(500).json({ error: 'Failed to load treatment plans.' });
  }
});

clinicalRouter.post('/treatment-plans', requirePermission('clinical:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { patientId, dentistId, title, items } = req.body as {
      patientId: string;
      dentistId?: string;
      title: string;
      items?: Array<{ templateId: string; toothNumber?: string; quantity?: string; notes?: string }>;
    };

    if (!patientId || !title) {
      res.status(400).json({ error: 'المريض وعنوان خطة العلاج مطلوبان.' });
      return;
    }
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item.toothNumber && item.toothNumber.trim() !== '' && !isValidFdiTooth(item.toothNumber)) {
          res.status(400).json({
            error: 'INVALID_TOOTH_NUMBER:رقم السن غير صالح وفق ترقيم FDI (الأسنان الدائمة 11–48 واللبنية 51–85 ضمن النطاقات الصالحة فقط).',
            code: 'INVALID_TOOTH_NUMBER',
          });
          return;
        }
      }
    }

    const effectiveDentistId = dentistId || req.clinicUser!.id;
    const plan = await withTx(async (tx) => {
      const [pat] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!pat) throw new Error('NOT_FOUND:Patient not found');

      const [dent] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, effectiveDentistId), eq(users.clinicId, clinicId)))
        .limit(1);
      if (!dent) throw new Error('NOT_FOUND:Dentist not found');

      const [createdPlan] = await tx
        .insert(treatmentPlans)
        .values({
          clinicId,
          patientId,
          dentistId: effectiveDentistId,
          title,
          status: 'proposed',
        })
        .returning();

      if (items && items.length > 0) {
        for (const item of items) {
          const [tpl] = await tx
            .select()
            .from(procedureTemplates)
            .where(and(eq(procedureTemplates.id, item.templateId), eq(procedureTemplates.clinicId, clinicId)))
            .limit(1);
          if (!tpl) throw new Error('NOT_FOUND:Procedure template not found');
          const [ver] = await tx
            .select()
            .from(procedureTemplateVersions)
            .where(
              and(
                eq(procedureTemplateVersions.templateId, tpl.id),
                eq(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber),
              ),
            )
            .limit(1);
          if (!ver) continue;

          const qty = item.quantity || '1.0000';
          const estCost = sumDec([ver.estimatedLaborCost, ver.estimatedExternalCost, ver.estimatedOverheadCost], 4);

          await tx.insert(treatmentPlanItems).values({
            clinicId,
            planId: createdPlan.id,
            templateId: tpl.id,
            templateVersionId: ver.id,
            toothNumber: item.toothNumber || null,
            quantity: qty,
            estimatedUnitPrice: ver.defaultPrice,
            estimatedCost: mulDec(estCost, qty, 4),
            currencyCode: ver.currencyCode,
            status: 'planned',
            notes: item.notes || null,
          });
        }
      }

      return createdPlan;
    });

    res.status(201).json({ plan });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Create treatment plan failed:', error);
    res.status(500).json({ error: 'Failed to create treatment plan.' });
  }
});

// Separate ProcedureExecution (Draft -> Doctor Approval -> Atomic FEFO Stock Deduction + CostSnapshot!)
clinicalRouter.get('/executions', requirePermission('clinical:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const execs = await db
      .select()
      .from(procedureExecutions)
      .where(eq(procedureExecutions.clinicId, clinicId))
      .orderBy(desc(procedureExecutions.createdAt));

    const snapshots = await db.select().from(costSnapshots).where(eq(costSnapshots.clinicId, clinicId));
    const consumptions = await db.select().from(materialConsumptions).where(eq(materialConsumptions.clinicId, clinicId));
    const staffTimes = await db.select().from(executionStaffTimes).where(eq(executionStaffTimes.clinicId, clinicId));

    res.json({
      executions: execs.map((e) => ({
        ...e,
        costSnapshot: snapshots.find((s) => s.executionId === e.id) ?? null,
        consumptions: consumptions.filter((c) => c.executionId === e.id),
        staffTimes: staffTimes.filter((s) => s.executionId === e.id),
      })),
    });
  } catch (error) {
    console.error('Fetch executions failed:', error);
    res.status(500).json({ error: 'Failed to load procedure executions.' });
  }
});

clinicalRouter.post('/executions', requirePermission('clinical:write'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const {
      encounterId,
      patientId,
      planItemId,
      templateId,
      dentistId,
      chairId,
      toothNumber,
      durationMinutes,
      agreedPrice,
      currencyCode,
      externalLabCost,
      notes,
    } = req.body as {
      encounterId: string;
      patientId: string;
      planItemId?: string;
      templateId: string;
      dentistId?: string;
      chairId?: string;
      toothNumber?: string;
      durationMinutes?: number;
      agreedPrice?: string;
      currencyCode?: string;
      externalLabCost?: string;
      notes?: string;
    };

    if (!encounterId || !patientId || !templateId) {
      res.status(400).json({ error: 'الزيارة والمريض وقالب الإجراء مطلوبة.' });
      return;
    }
    if (toothNumber && !isValidFdiTooth(toothNumber)) {
      res.status(400).json({
        error: 'INVALID_TOOTH_NUMBER:رقم السن غير صالح وفق ترقيم FDI (11–48 أو 51–85).',
        code: 'INVALID_TOOTH_NUMBER',
      });
      return;
    }
    if (agreedPrice !== undefined && agreedPrice !== '' && !isNonNegativeDecimalString(agreedPrice, true)) {
      res.status(400).json({ error: 'NEGATIVE_AMOUNT:لا يُسمح بسعر إجراء سالب حتى في المسودة.' });
      return;
    }
    if (externalLabCost !== undefined && externalLabCost !== '' && !isNonNegativeDecimalString(externalLabCost, true)) {
      res.status(400).json({ error: 'NEGATIVE_AMOUNT:تكلفة المخبر الخارجي لا يمكن أن تكون سالبة.' });
      return;
    }

    const [tpl] = await db
      .select()
      .from(procedureTemplates)
      .where(and(eq(procedureTemplates.id, templateId), eq(procedureTemplates.clinicId, clinicId)))
      .limit(1);
    if (!tpl) {
      res.status(404).json({ error: 'قالب الإجراء غير موجود.' });
      return;
    }

    const [ver] = await db
      .select()
      .from(procedureTemplateVersions)
      .where(
        and(
          eq(procedureTemplateVersions.templateId, tpl.id),
          eq(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber),
        ),
      )
      .limit(1);
    if (!ver) {
      res.status(404).json({ error: 'إصدار قالب الإجراء غير موجود.' });
      return;
    }

    const execCurrency = currencyCode || tpl.currencyCode || 'USD';
    const price = agreedPrice || ver.defaultPrice;
    const effectiveDentistId = dentistId || req.clinicUser!.id;
    const effectiveBranchId = req.clinicUser!.branchId!;
    const optionalKey = getOptionalIdempotencyKey(req.header('Idempotency-Key'));
    const endpoint = '/api/v1/executions';
    const requestHash = hashClinicalRequest(endpoint, {
      encounterId,
      patientId,
      templateId,
      toothNumber: toothNumber || null,
      agreedPrice: price,
    });

    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await checkClinicalIdempotency(tx, clinicId, optionalKey, endpoint, requestHash);
        if (replay) return replay;
      }
      const [pat] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!pat) throw new Error('NOT_FOUND:Patient not found');

      const [enc] = await tx
        .select({ id: encounters.id, patientId: encounters.patientId, branchId: encounters.branchId })
        .from(encounters)
        .where(and(eq(encounters.id, encounterId), eq(encounters.clinicId, clinicId)))
        .limit(1);
      if (!enc || enc.patientId !== patientId) {
        throw new Error('NOT_FOUND:Encounter not found for this patient');
      }

      if (planItemId) {
        const [pItem] = await tx
          .select({ id: treatmentPlanItems.id, planId: treatmentPlanItems.planId })
          .from(treatmentPlanItems)
          .where(and(eq(treatmentPlanItems.id, planItemId), eq(treatmentPlanItems.clinicId, clinicId)))
          .limit(1);
        if (!pItem) throw new Error('NOT_FOUND:Treatment plan item not found');
        const [parentPlan] = await tx
          .select({ id: treatmentPlans.id, patientId: treatmentPlans.patientId })
          .from(treatmentPlans)
          .where(and(eq(treatmentPlans.id, pItem.planId), eq(treatmentPlans.clinicId, clinicId)))
          .limit(1);
        if (!parentPlan || parentPlan.patientId !== patientId) {
          throw new Error('NOT_FOUND:Treatment plan item does not belong to this patient');
        }
      }

      const [dent] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, effectiveDentistId), eq(users.clinicId, clinicId)))
        .limit(1);
      if (!dent) throw new Error('NOT_FOUND:Dentist not found');

      if (chairId) {
        const [ch] = await tx
          .select({ id: chairs.id })
          .from(chairs)
          .where(and(eq(chairs.id, chairId), eq(chairs.clinicId, clinicId)))
          .limit(1);
        if (!ch) throw new Error('NOT_FOUND:Chair not found');
      }

      const fx = await captureFxSnapshot(tx, clinicId, execCurrency, 'USD');
      if (!fx) {
        throw new Error(`MISSING_FX: لا يوجد سعر صرف نشط من ${execCurrency} إلى USD`);
      }

      const normalizedPrice = normalizeCurrencyDb(price, execCurrency);
      const normalizedExternalLab = normalizeCurrencyDb(externalLabCost || '0', 'USD');
      const reportingPrice = convertAmountWithFx(normalizedPrice, fx, 'USD', true);
      const [exec] = await tx
        .insert(procedureExecutions)
        .values({
          clinicId,
          branchId: enc.branchId || effectiveBranchId,
          encounterId,
          patientId,
          planItemId: planItemId || null,
          templateId: tpl.id,
          templateVersionId: ver.id,
          dentistId: effectiveDentistId,
          chairId: chairId || null,
          toothNumber: toothNumber || null,
          status: 'draft',
          durationMinutes: Number(durationMinutes) || ver.estimatedMinutes,
          agreedPrice: normalizedPrice,
          currencyCode: execCurrency,
          fxSnapshotId: fx.snapshotId,
          reportingPrice,
          externalLabCost: normalizedExternalLab,
          notes: notes || null,
        })
        .returning();

      const body = { execution: exec };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body,
        });
      }

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace('NOT_FOUND:', '')) });
      return;
    }
    if (error instanceof Error && error.message.startsWith('IDEMPOTENCY_CONFLICT:')) {
      res.status(409).json({ error: error.message.replace('IDEMPOTENCY_CONFLICT:', '') });
      return;
    }
    console.error('Create execution failed:', error);
    res.status(400).json({ error: stripInternalUuids(error instanceof Error ? error.message : 'تعذر إنشاء الإجراء العلاجي.') });
  }
});

/**
 * Doctor Approval of ProcedureExecution:
 * - Enforces Idempotency-Key so double-clicks never deduct inventory twice!
 * - Allocates actual material consumption via FEFO with FOR UPDATE row locks.
 * - Computes M+L+E+O+D CostSnapshot.
 * - Updates linked TreatmentPlanItem status to 'completed'.
 */
clinicalRouter.post(
  '/executions/:id/approve',
  requirePermission('execution:approve'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const executionId = String(req.params.id);
      const idempotencyKey = req.header('Idempotency-Key') || `approve-exec-${executionId}`;
      const { materialsUsed, durationMinutes, externalLabCost, allowExceptionalOverride, overrideReason } = req.body as {
        materialsUsed?: Array<{ materialId: string; quantityBase: string }>;
        durationMinutes?: number;
        externalLabCost?: string;
        allowExceptionalOverride?: boolean;
        overrideReason?: string;
      };

      // Idempotency check
      const [existingKey] = await db
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.clinicId, clinicId), eq(idempotencyKeys.key, idempotencyKey)))
        .limit(1);

      if (existingKey) {
        res.status(existingKey.statusCode).json(existingKey.responseBody);
        return;
      }

      const result = await withTx(async (tx) => {
        const [exec] = await tx
          .select()
          .from(procedureExecutions)
          .where(and(eq(procedureExecutions.id, executionId), eq(procedureExecutions.clinicId, clinicId)))
          .limit(1);

        if (!exec) {
          throw new Error('NOT_FOUND:Procedure execution not found');
        }
        if (exec.status !== 'draft') {
          throw new Error('ALREADY_APPROVED:هذا الإجراء معتمد بالفعل ولا يمكن خصم المخزون له مرتين.');
        }

        const [ver] = await tx
          .select()
          .from(procedureTemplateVersions)
          .where(eq(procedureTemplateVersions.id, exec.templateVersionId))
          .limit(1);

        const effectiveDuration = durationMinutes ? Number(durationMinutes) : exec.durationMinutes;
        const effectiveExtCost = normalizeCurrencyDb(
          externalLabCost !== undefined ? externalLabCost : exec.externalLabCost,
          'USD',
        );

        await tx
          .update(procedureExecutions)
          .set({
            durationMinutes: effectiveDuration,
            externalLabCost: effectiveExtCost,
            status: 'approved',
            approvedBy: req.clinicUser!.id,
            approvedAt: new Date().toISOString(),
          })
          .where(eq(procedureExecutions.id, executionId));

        // Actual materials: either explicitly entered on execution approval, or fallback to template version materialsSpec
        const itemsToConsume =
          materialsUsed && materialsUsed.length > 0
            ? materialsUsed
            : (ver?.materialsSpec || []).map((m) => ({ materialId: m.materialId, quantityBase: m.quantityBase }));

        for (const mat of itemsToConsume) {
          const [ownedMat] = await tx
            .select({ id: materials.id })
            .from(materials)
            .where(and(eq(materials.id, mat.materialId), eq(materials.clinicId, clinicId)))
            .limit(1);
          if (!ownedMat) {
            throw new Error('NOT_FOUND:Material not found');
          }
          if (cmpDec(mat.quantityBase, '0') > 0) {
            await allocateFefoAndConsume(tx, {
              clinicId,
              branchId: exec.branchId,
              executionId,
              materialId: mat.materialId,
              quantityBase: mat.quantityBase,
              actorUserId: req.clinicUser!.id,
              allowExceptionalOverride: Boolean(allowExceptionalOverride),
              overrideReason,
            });
          }
        }

        if (exec.planItemId) {
          await tx
            .update(treatmentPlanItems)
            .set({ status: 'completed' })
            .where(eq(treatmentPlanItems.id, exec.planItemId));
        }

        // P2-7: Auto-update odontogram tooth condition upon execution approval
        if (exec.toothNumber && isValidFdiTooth(exec.toothNumber)) {
          const [tplRow] = await tx
            .select()
            .from(procedureTemplates)
            .where(and(eq(procedureTemplates.id, exec.templateId), eq(procedureTemplates.clinicId, clinicId)))
            .limit(1);
          const nextCondition = mapTemplateToToothCondition(
            `${tplRow?.category ?? ''} ${tplRow?.code ?? ''} ${tplRow?.name ?? ''} ${tplRow?.nameAr ?? ''}`,
          );
          if (nextCondition) {
            let [odo] = await tx
              .select()
              .from(odontograms)
              .where(and(eq(odontograms.patientId, exec.patientId), eq(odontograms.clinicId, clinicId)))
              .limit(1);
            if (!odo) {
              [odo] = await tx
                .insert(odontograms)
                .values({
                  clinicId,
                  patientId: exec.patientId,
                  scheme: 'FDI',
                  dentitionType: ['5', '6', '7', '8'].includes(exec.toothNumber[0]) ? 'primary' : 'permanent',
                })
                .returning();
            }
            const [existingFinding] = await tx
              .select()
              .from(toothFindings)
              .where(
                and(
                  eq(toothFindings.clinicId, clinicId),
                  eq(toothFindings.odontogramId, odo.id),
                  eq(toothFindings.toothNumber, exec.toothNumber),
                ),
              )
              .limit(1);
            const nowIso = new Date().toISOString();
            if (existingFinding) {
              await tx
                .update(toothFindings)
                .set({
                  condition: nextCondition,
                  notes: existingFinding.notes
                    ? `${existingFinding.notes} | تم التنفيذ: ${tplRow?.nameAr ?? ''}`
                    : `تم التنفيذ: ${tplRow?.nameAr ?? ''}`,
                  recordedBy: req.clinicUser!.id,
                  updatedAt: nowIso,
                })
                .where(and(eq(toothFindings.id, existingFinding.id), eq(toothFindings.clinicId, clinicId)));
            } else {
              await tx.insert(toothFindings).values({
                clinicId,
                odontogramId: odo.id,
                patientId: exec.patientId,
                toothNumber: exec.toothNumber,
                condition: nextCondition,
                surfaces: [],
                notes: `تم التنفيذ: ${tplRow?.nameAr ?? ''}`,
                recordedBy: req.clinicUser!.id,
              });
            }
            await tx.insert(toothHistoryEvents).values({
              clinicId,
              patientId: exec.patientId,
              toothNumber: exec.toothNumber,
              condition: nextCondition,
              surfaces: existingFinding?.surfaces ?? [],
              status: 'completed',
              executionId: exec.id,
              procedureName: tplRow?.nameAr ?? null,
              notes: `تحديث تلقائي بعد اعتماد الإجراء: ${tplRow?.nameAr ?? ''}`,
              recordedBy: req.clinicUser!.id,
            });
          }
        }

        const snapshot = await computeExecutionCostSnapshot(tx, clinicId, executionId);

        const [approvedExec] = await tx
          .select()
          .from(procedureExecutions)
          .where(eq(procedureExecutions.id, executionId))
          .limit(1);

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'PROCEDURE_EXECUTION_APPROVED',
          entityType: 'procedure_execution',
          entityId: executionId,
          beforeState: exec,
          afterState: { execution: approvedExec, costSnapshot: snapshot },
        });

        const responseBody = { execution: approvedExec, costSnapshot: snapshot };
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: idempotencyKey,
          endpoint: `/api/v1/executions/${executionId}/approve`,
          statusCode: 200,
          responseBody,
        });

        return responseBody;
      });

      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to approve execution';
      if (msg.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: msg.replace('NOT_FOUND:', '').trim() });
        return;
      }
      if (msg.startsWith('INSUFFICIENT_VALID_STOCK:')) {
        res.status(409).json({ error: msg.replace('INSUFFICIENT_VALID_STOCK:', '').trim(), code: 'INSUFFICIENT_VALID_STOCK' });
        return;
      }
      if (msg.startsWith('ALREADY_APPROVED:')) {
        res.status(409).json({ error: msg.replace('ALREADY_APPROVED:', '').trim() });
        return;
      }
      console.error('Approve execution failed:', error);
      res.status(500).json({ error: 'Failed to approve procedure execution.' });
    }
  },
);

clinicalRouter.post(
  '/executions/:id/reserve',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const executionId = String(req.params.id);
      const { materialsPlanned } = req.body as {
        materialsPlanned?: Array<{ materialId: string; quantityBase: string }>;
      };

      const todayStr = new Date().toISOString().slice(0, 10);
      const reservations = await withTx(async (tx) => {
        const [exec] = await tx
          .select()
          .from(procedureExecutions)
          .where(and(eq(procedureExecutions.id, executionId), eq(procedureExecutions.clinicId, clinicId)))
          .limit(1);
        if (!exec) throw new Error('NOT_FOUND:Procedure execution not found');
        if (exec.status !== 'draft') throw new Error('INVALID_STATE:Reservations apply to draft executions only');

        const [ver] = await tx
          .select()
          .from(procedureTemplateVersions)
          .where(eq(procedureTemplateVersions.id, exec.templateVersionId))
          .limit(1);

        const items =
          materialsPlanned && materialsPlanned.length > 0
            ? materialsPlanned
            : (ver?.materialsSpec || []).map((m) => ({ materialId: m.materialId, quantityBase: m.quantityBase }));

        const created = [];
        for (const item of items) {
          const [ownedMat] = await tx
            .select({ id: materials.id })
            .from(materials)
            .where(and(eq(materials.id, item.materialId), eq(materials.clinicId, clinicId)))
            .limit(1);
          if (!ownedMat) throw new Error('NOT_FOUND:Material not found');
          if (cmpDec(item.quantityBase, '0') <= 0) continue;
          const lockedLots = sqlite
            .prepare(
              `SELECT id, expiry_date, remaining_base_qty
               FROM lots
               WHERE clinic_id = ? AND material_id = ? AND status = 'active' AND CAST(remaining_base_qty AS REAL) > 0
               ORDER BY expiry_date ASC, created_at ASC`,
            )
            .all(clinicId, item.materialId) as Array<{
              id: string;
              expiry_date: string;
              remaining_base_qty: string;
            }>;

          const reservedRows = sqlite
            .prepare(
              `SELECT lot_id, COALESCE(SUM(CAST(quantity_base AS REAL)), 0) AS reserved_qty
               FROM stock_reservations
               WHERE clinic_id = ? AND material_id = ? AND status = 'reserved'
               GROUP BY lot_id`,
            )
            .all(clinicId, item.materialId) as Array<{ lot_id: string; reserved_qty: number }>;
          const resMap = new Map<string, string>();
          for (const r of reservedRows) {
            resMap.set(r.lot_id, String(r.reserved_qty));
          }

          let need = item.quantityBase;
          for (const lot of lockedLots) {
            if (cmpDec(need, '0') <= 0) break;
            if (lot.expiry_date < todayStr) continue;
            const avail = subDec(lot.remaining_base_qty, resMap.get(lot.id) || '0', 4);
            if (cmpDec(avail, '0') <= 0) continue;
            const take = cmpDec(avail, need) >= 0 ? need : avail;
            const [resRow] = await tx
              .insert(stockReservations)
              .values({
                clinicId,
                executionId,
                materialId: item.materialId,
                lotId: lot.id,
                quantityBase: take,
                status: 'reserved',
                createdBy: req.clinicUser!.id,
              })
              .returning();
            created.push(resRow);
            need = subDec(need, take, 4);
          }

          if (cmpDec(need, '0') > 0) {
            throw new Error(`INSUFFICIENT_VALID_STOCK:رصيد غير كافٍ لحجز المادة (${need})`);
          }
        }
        return created;
      });

      res.status(201).json({ reservations });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to reserve stock';
      const status = msg.startsWith('NOT_FOUND:') ? 404 : msg.startsWith('INSUFFICIENT') ? 409 : 400;
      res.status(status).json({ error: msg.replace(/^[A-Z_]+:/, '') });
    }
  },
);

clinicalRouter.post(
  '/executions/:id/reverse',
  requirePermission('execution:approve'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const executionId = String(req.params.id);
      const { reason } = req.body as { reason: string };

      const reversed = await withTx(async (tx) => {
        return reverseExecutionAllocation(tx, {
          clinicId,
          executionId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          reason,
        });
      });

      res.json(reversed);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to reverse execution';
      const status = msg.startsWith('NOT_FOUND:')
        ? 404
        : msg.startsWith('ALREADY_INVOICED') || msg.startsWith('INVALID_STATE')
          ? 409
          : 400;
      res.status(status).json({ error: msg.replace(/^[A-Z_]+:/, '') });
    }
  },
);
