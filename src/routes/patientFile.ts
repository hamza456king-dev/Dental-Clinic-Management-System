import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db, FILES_DIR, withTx } from '../db/index.ts';
import { isValidFdiTooth } from '../lib/validation.ts';
import {
  allergies,
  appointments,
  attachments,
  branches,
  chairs,
  clinicalNoteVersions,
  clinicalNotes,
  clinics,
  consents,
  costSnapshots,
  encounters,
  invoiceLines,
  medicalHistories,
  medicalHistoryVersions,
  odontograms,
  patientInvoices,
  patientMedications,
  patients,
  payments,
  prescriptions,
  procedureExecutions,
  procedureTemplateVersions,
  procedureTemplates,
  toothFindings,
  toothHistoryEvents,
  treatmentPlanItems,
  treatmentPlans,
  users,
} from '../db/schema.ts';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import { appendAuditLog } from '../lib/audit.ts';
import { logger } from '../lib/logger.ts';
import { sha256Hex } from '../lib/local-auth.ts';
import { captureFxSnapshot } from '../services/costing.ts';
import { addDec, cmpDec, mulDec, normalizeCurrencyDb, subDec } from '../lib/decimal.ts';

export const patientFileRouter = Router();
patientFileRouter.use(requireAuth);

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

function verifyMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 8) return false;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'application/pdf') {
    return buf.slice(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

export function resolveSafeFilePath(storageKey: string, baseDir: string = FILES_DIR): string {
  const base = path.resolve(baseDir);
  if (!fs.existsSync(base)) {
    fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  }
  const realBase = fs.realpathSync(base);
  const full = path.resolve(realBase, storageKey);
  if (!full.startsWith(realBase + path.sep)) {
    throw new Error('PATH_TRAVERSAL: Invalid attachment path');
  }

  // Verify symlink resolution on existing file or nearest existing parent directory
  let probe = full;
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const realProbe = fs.realpathSync(probe);
  if (realProbe !== realBase && !realProbe.startsWith(realBase + path.sep)) {
    throw new Error('SYMLINK_ESCAPE: Attachment path resolves outside storage root');
  }
  return full;
}

// ---------------------------------------------------------------------------
// 1. COMPREHENSIVE 9-TAB PATIENT FILE AGGREGATOR
// ---------------------------------------------------------------------------
patientFileRouter.get(
  '/patients/:id/file',
  requirePermission('patients:read'),
  async (req: AuthRequest, res) => {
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

      const [clinic] = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
      const [history] = await db
        .select()
        .from(medicalHistories)
        .where(and(eq(medicalHistories.patientId, patientId), eq(medicalHistories.clinicId, clinicId)))
        .limit(1);

      const historyVersions = await db
        .select()
        .from(medicalHistoryVersions)
        .where(
          and(
            eq(medicalHistoryVersions.patientId, patientId),
            eq(medicalHistoryVersions.clinicId, clinicId),
          ),
        )
        .orderBy(desc(medicalHistoryVersions.versionNumber));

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
        .where(and(eq(consents.patientId, patientId), eq(consents.clinicId, clinicId)))
        .orderBy(desc(consents.signedAt));

      const patientAttachments = await db
        .select()
        .from(attachments)
        .where(and(eq(attachments.patientId, patientId), eq(attachments.clinicId, clinicId)))
        .orderBy(desc(attachments.createdAt));

      let [odontogram] = await db
        .select()
        .from(odontograms)
        .where(and(eq(odontograms.patientId, patientId), eq(odontograms.clinicId, clinicId)))
        .limit(1);

      if (!odontogram) {
        [odontogram] = await db
          .insert(odontograms)
          .values({
            clinicId,
            patientId,
            scheme: clinic?.defaultToothScheme || 'FDI',
            dentitionType: 'permanent',
          })
          .returning();
      }

      const findings = await db
        .select()
        .from(toothFindings)
        .where(and(eq(toothFindings.odontogramId, odontogram.id), eq(toothFindings.clinicId, clinicId)));

      const historyEvents = await db
        .select()
        .from(toothHistoryEvents)
        .where(
          and(eq(toothHistoryEvents.patientId, patientId), eq(toothHistoryEvents.clinicId, clinicId)),
        )
        .orderBy(desc(toothHistoryEvents.occurredAt));

      const patientAppointments = await db
        .select()
        .from(appointments)
        .where(and(eq(appointments.patientId, patientId), eq(appointments.clinicId, clinicId)))
        .orderBy(desc(appointments.startTime));

      const patientEncounters = await db
        .select()
        .from(encounters)
        .where(and(eq(encounters.patientId, patientId), eq(encounters.clinicId, clinicId)))
        .orderBy(desc(encounters.startedAt));

      const notes = await db
        .select()
        .from(clinicalNotes)
        .where(and(eq(clinicalNotes.patientId, patientId), eq(clinicalNotes.clinicId, clinicId)))
        .orderBy(desc(clinicalNotes.createdAt));

      const noteIds = new Set(notes.map((n) => n.id));
      const allNoteVersions = await db
        .select()
        .from(clinicalNoteVersions)
        .where(eq(clinicalNoteVersions.clinicId, clinicId))
        .orderBy(desc(clinicalNoteVersions.versionNumber));
      const noteVersions = allNoteVersions.filter((v) => noteIds.has(v.clinicalNoteId));

      const plans = await db
        .select()
        .from(treatmentPlans)
        .where(and(eq(treatmentPlans.patientId, patientId), eq(treatmentPlans.clinicId, clinicId)))
        .orderBy(desc(treatmentPlans.createdAt));
      const planIds = new Set(plans.map((p) => p.id));
      const allPlanItems = await db
        .select()
        .from(treatmentPlanItems)
        .where(eq(treatmentPlanItems.clinicId, clinicId));
      const planItems = allPlanItems.filter((i) => planIds.has(i.planId));

      const templates = await db
        .select()
        .from(procedureTemplates)
        .where(eq(procedureTemplates.clinicId, clinicId));
      const tplMap = new Map(templates.map((t) => [t.id, t]));

      const executions = await db
        .select()
        .from(procedureExecutions)
        .where(
          and(
            eq(procedureExecutions.patientId, patientId),
            eq(procedureExecutions.clinicId, clinicId),
          ),
        )
        .orderBy(desc(procedureExecutions.createdAt));

      const allSnapshots = await db
        .select()
        .from(costSnapshots)
        .where(eq(costSnapshots.clinicId, clinicId));
      const snapMap = new Map(allSnapshots.map((s) => [s.executionId, s]));

      const staffRows = await db
        .select({
          id: users.id,
          fullName: users.fullName,
          fullNameAr: users.fullNameAr,
          role: users.role,
          specialty: users.specialty,
        })
        .from(users)
        .where(eq(users.clinicId, clinicId));
      const staffMap = new Map(staffRows.map((s) => [s.id, s]));

      const patientPrescriptions = await db
        .select()
        .from(prescriptions)
        .where(and(eq(prescriptions.patientId, patientId), eq(prescriptions.clinicId, clinicId)))
        .orderBy(desc(prescriptions.issuedAt));

      const invoices = await db
        .select()
        .from(patientInvoices)
        .where(
          and(eq(patientInvoices.patientId, patientId), eq(patientInvoices.clinicId, clinicId)),
        )
        .orderBy(desc(patientInvoices.issuedAt));
      const invIds = new Set(invoices.map((i) => i.id));

      const allLines = await db
        .select()
        .from(invoiceLines)
        .where(eq(invoiceLines.clinicId, clinicId));
      const lines = allLines.filter((l) => invIds.has(l.invoiceId));

      const patientPayments = await db
        .select()
        .from(payments)
        .where(and(eq(payments.patientId, patientId), eq(payments.clinicId, clinicId)))
        .orderBy(desc(payments.receivedAt));

      // Aggregate financials with exact Decimal math
      let totalBilled = '0.0000';
      let totalPaid = '0.0000';
      let totalBalanceDue = '0.0000';
      for (const inv of invoices) {
        if (inv.status === 'void') continue;
        totalBilled = addDec(totalBilled, inv.reportingTotal || inv.totalAmount, 4);
        totalBalanceDue = addDec(totalBalanceDue, inv.balanceDue, 4);
      }
      for (const p of patientPayments) {
        totalPaid = addDec(totalPaid, p.reportingAmount || p.amount, 4);
      }

      // Build unified reverse-chronological clinical timeline
      const timeline: Array<{
        id: string;
        type: 'appointment' | 'encounter' | 'note' | 'procedure' | 'tooth_event' | 'prescription' | 'attachment' | 'invoice' | 'payment' | 'medical_update';
        date: string;
        title: string;
        titleEn: string;
        subtitle?: string;
        toothNumber?: string | null;
        status?: string;
        amount?: string;
        doctorName?: string;
        details?: Record<string, unknown>;
      }> = [];

      for (const a of patientAppointments) {
        const doc = staffMap.get(a.dentistId);
        timeline.push({
          id: `appt-${a.id}`,
          type: 'appointment',
          date: a.startTime,
          title: `موعد: ${a.reason}`,
          titleEn: `Appointment: ${a.reason}`,
          subtitle: a.notes || undefined,
          status: a.status,
          doctorName: doc?.fullNameAr || doc?.fullName,
        });
      }

      for (const n of notes) {
        const doc = staffMap.get(n.authorId);
        let contentObj: Record<string, unknown> = {};
        try {
          contentObj = typeof n.content === 'string' ? JSON.parse(n.content) : (n.content as unknown as Record<string, unknown>);
        } catch {
          contentObj = { note: n.content };
        }
        timeline.push({
          id: `note-${n.id}`,
          type: 'note',
          date: n.approvedAt || n.createdAt,
          title: `ملاحظة سريرية (الإصدار ${n.currentVersion})`,
          titleEn: `Clinical Note (v${n.currentVersion})`,
          subtitle: String(contentObj?.assessment || contentObj?.subjective || contentObj?.note || '') || undefined,
          status: n.status,
          doctorName: doc?.fullNameAr || doc?.fullName,
          details: contentObj,
        });
      }

      for (const ex of executions) {
        const tpl = tplMap.get(ex.templateId);
        const doc = staffMap.get(ex.dentistId);
        timeline.push({
          id: `exec-${ex.id}`,
          type: 'procedure',
          date: ex.performedAt || ex.approvedAt || ex.createdAt,
          title: tpl ? tpl.nameAr : 'إجراء سني',
          titleEn: tpl ? tpl.name : 'Dental Procedure',
          subtitle: ex.notes || undefined,
          toothNumber: ex.toothNumber,
          status: ex.status,
          amount: ex.reportingPrice || ex.agreedPrice,
          doctorName: doc?.fullNameAr || doc?.fullName,
          details: {
            surfaces: ex.surfaces,
            durationMinutes: ex.durationMinutes,
            costSnapshot: snapMap.get(ex.id) ?? null,
          },
        });
      }

      for (const rx of patientPrescriptions) {
        const doc = staffMap.get(rx.dentistId);
        timeline.push({
          id: `rx-${rx.id}`,
          type: 'prescription',
          date: rx.issuedAt,
          title: `وصفة طبية (${rx.medications?.length || 0} أدوية)`,
          titleEn: `Prescription (${rx.medications?.length || 0} items)`,
          subtitle: rx.instructions || undefined,
          doctorName: doc?.fullNameAr || doc?.fullName,
          details: { medications: rx.medications },
        });
      }

      for (const att of patientAttachments) {
        timeline.push({
          id: `att-${att.id}`,
          type: 'attachment',
          date: att.capturedAt || att.createdAt,
          title: `مرفق: ${att.fileName}`,
          titleEn: `Attachment: ${att.fileName}`,
          subtitle: att.notes || att.category,
          toothNumber: att.toothNumber,
          status: att.category,
        });
      }

      for (const inv of invoices) {
        timeline.push({
          id: `inv-${inv.id}`,
          type: 'invoice',
          date: inv.issuedAt,
          title: `فاتورة ${inv.invoiceNumber}`,
          titleEn: `Invoice ${inv.invoiceNumber}`,
          status: inv.status,
          amount: inv.totalAmount,
          details: { balanceDue: inv.balanceDue, currencyCode: inv.currencyCode },
        });
      }

      for (const pay of patientPayments) {
        timeline.push({
          id: `pay-${pay.id}`,
          type: 'payment',
          date: pay.receivedAt,
          title: `دفعة مالية (${pay.paymentMethod})`,
          titleEn: `Payment (${pay.paymentMethod})`,
          amount: pay.amount,
          details: { currencyCode: pay.currencyCode, reference: pay.referenceNote },
        });
      }

      for (const ev of historyEvents) {
        timeline.push({
          id: `th-${ev.id}`,
          type: 'tooth_event',
          date: ev.occurredAt,
          title: `تحديث السن ${ev.toothNumber}: ${ev.procedureName || ev.condition}`,
          titleEn: `Tooth ${ev.toothNumber}: ${ev.procedureName || ev.condition}`,
          subtitle: ev.notes || undefined,
          toothNumber: ev.toothNumber,
          status: ev.status,
          amount: ev.costUsd || undefined,
        });
      }

      for (const hv of historyVersions) {
        timeline.push({
          id: `mh-${hv.id}`,
          type: 'medical_update',
          date: hv.recordedAt,
          title: `تحديث التاريخ الطبي (v${hv.versionNumber})`,
          titleEn: `Medical History Updated (v${hv.versionNumber})`,
          subtitle: hv.changeNote || undefined,
        });
      }

      timeline.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));

      await withTx(async (tx) => {
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'PATIENT_FILE_VIEWED',
          entityType: 'patient',
          entityId: patientId,
          afterState: { scope: 'patient_file_9tab' },
        });
      });

      res.json({
        patient,
        clinic: clinic
          ? {
              id: clinic.id,
              name: clinic.name,
              nameAr: clinic.nameAr,
              phone: clinic.phone,
              address: clinic.address,
              addressAr: clinic.addressAr,
              defaultToothScheme: clinic.defaultToothScheme,
            }
          : null,
        summary: {
          totalBilled,
          totalPaid,
          balanceDue: totalBalanceDue,
          visitCount: patientEncounters.length,
          completedProcedures: executions.filter((e) => e.status === 'approved').length,
          upcomingAppointments: patientAppointments.filter(
            (a) => ['scheduled', 'confirmed'].includes(a.status) && a.startTime >= new Date().toISOString(),
          ).length,
          lastVisitDate: patientEncounters[0]?.startedAt ?? null,
        },
        medicalHistory: history ?? null,
        medicalHistoryVersions: historyVersions,
        allergies: patientAllergies,
        medications,
        consents: patientConsents,
        attachments: patientAttachments,
        odontogram,
        toothFindings: findings,
        toothHistoryEvents: historyEvents,
        appointments: patientAppointments,
        encounters: patientEncounters,
        clinicalNotes: notes.map((n) => ({
          ...n,
          authorName: staffMap.get(n.authorId)?.fullNameAr || staffMap.get(n.authorId)?.fullName || '',
          versions: noteVersions.filter((v) => v.clinicalNoteId === n.id),
        })),
        treatmentPlans: plans.map((p) => ({
          ...p,
          items: planItems
            .filter((i) => i.planId === p.id)
            .map((i) => ({
              ...i,
              templateName: tplMap.get(i.templateId)?.name || '',
              templateNameAr: tplMap.get(i.templateId)?.nameAr || '',
            })),
        })),
        procedureExecutions: executions.map((ex) => ({
          ...ex,
          templateName: tplMap.get(ex.templateId)?.name || '',
          templateNameAr: tplMap.get(ex.templateId)?.nameAr || '',
          templateCategory: tplMap.get(ex.templateId)?.category || '',
          dentistName: staffMap.get(ex.dentistId)?.fullNameAr || staffMap.get(ex.dentistId)?.fullName || '',
          costSnapshot: snapMap.get(ex.id) ?? null,
        })),
        prescriptions: patientPrescriptions.map((rx) => ({
          ...rx,
          dentistName: staffMap.get(rx.dentistId)?.fullNameAr || staffMap.get(rx.dentistId)?.fullName || '',
        })),
        invoices: invoices.map((inv) => ({
          ...inv,
          lines: lines.filter((l) => l.invoiceId === inv.id),
        })),
        payments: patientPayments,
        timeline,
        templates,
        staff: staffRows,
      });
    } catch (error) {
      console.error('Patient file aggregation failed:', error);
      res.status(500).json({ error: 'Failed to load comprehensive patient file.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 2. VERSIONED MEDICAL HISTORY UPDATE
// ---------------------------------------------------------------------------
patientFileRouter.post(
  '/patients/:id/medical-history',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const body = req.body as {
        bloodType?: string;
        chronicDiseases?: string;
        surgeries?: string;
        diabetes?: boolean;
        hypertension?: boolean;
        bleedingDisorder?: boolean;
        cardiacCondition?: boolean;
        respiratoryCondition?: boolean;
        bloodThinners?: boolean;
        smokingStatus?: string;
        habits?: string;
        asaClass?: string;
        pregnancyStatus?: string;
        changeNote?: string;
      };

      const saved = await withTx(async (tx) => {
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

        const nextVersion = (existing?.versionNumber || 0) + 1;
        const now = new Date().toISOString();

        const bt=body.bloodType; if(bt&&!['A+','A-','B+','B-','AB+','AB-','O+','O-'].includes(bt)) throw new Error('VALIDATION:فصيلة الدم غير صالحة');
        const values = {
          bloodType: body.bloodType ?? existing?.bloodType ?? null,
          chronicDiseases: body.chronicDiseases ?? existing?.chronicDiseases ?? null,
          surgeries: body.surgeries ?? existing?.surgeries ?? null,
          diabetes: body.diabetes ?? existing?.diabetes ?? false,
          hypertension: body.hypertension ?? existing?.hypertension ?? false,
          bleedingDisorder: body.bleedingDisorder ?? existing?.bleedingDisorder ?? false,
          cardiacCondition: body.cardiacCondition ?? existing?.cardiacCondition ?? false,
          respiratoryCondition: body.respiratoryCondition ?? existing?.respiratoryCondition ?? false,
          bloodThinners: body.bloodThinners ?? existing?.bloodThinners ?? false,
          smokingStatus: body.smokingStatus ?? existing?.smokingStatus ?? null,
          habits: body.habits ?? existing?.habits ?? null,
          asaClass: body.asaClass ?? existing?.asaClass ?? null,
          pregnancyStatus: body.pregnancyStatus ?? existing?.pregnancyStatus ?? null,
          versionNumber: nextVersion,
          updatedBy: req.clinicUser!.id,
          updatedAt: now,
        };

        let record;
        if (existing) {
          [record] = await tx
            .update(medicalHistories)
            .set(values)
            .where(eq(medicalHistories.id, existing.id))
            .returning();
        } else {
          [record] = await tx
            .insert(medicalHistories)
            .values({ clinicId, patientId, ...values })
            .returning();
        }

        if (body.bloodType) {
          await tx
            .update(patients)
            .set({ bloodType: body.bloodType })
            .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)));
        }

        await tx.insert(medicalHistoryVersions).values({
          clinicId,
          patientId,
          versionNumber: nextVersion,
          snapshot: record,
          changeNote: body.changeNote || 'Clinical medical history update',
          recordedBy: req.clinicUser!.id,
          recordedAt: now,
        });

        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'MEDICAL_HISTORY_VERSIONED',
          entityType: 'medical_history',
          entityId: record.id,
          beforeState: existing ?? null,
          afterState: record,
        });

        return record;
      });

      res.json({ medicalHistory: saved });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Medical history update failed:', error);
      res.status(500).json({ error: 'Failed to update medical history.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 3. ADD / DELETE PATIENT MEDICATION
// ---------------------------------------------------------------------------
patientFileRouter.post(
  '/patients/:id/medications',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const { medicationName, dosage, frequency } = req.body as Record<string, string>;
      if (!medicationName?.trim()) {
        res.status(400).json({ error: 'Medication name is required' });
        return;
      }
      const created = await withTx(async (tx) => {
        const [patient] = await tx
          .select({ id: patients.id })
          .from(patients)
          .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
          .limit(1);
        if (!patient) throw new Error('NOT_FOUND:Patient not found');

        const [row] = await tx
          .insert(patientMedications)
          .values({
            clinicId,
            patientId,
            medicationName: medicationName.trim(),
            dosage: dosage?.trim() || null,
            frequency: frequency?.trim() || null,
          })
          .returning();
        return row;
      });
      res.status(201).json({ medication: created });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Add medication failed:', error);
      res.status(500).json({ error: 'Failed to add medication.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 4. ATOMIC CHART ACTION (3D/2D Odontogram -> ToothFinding + HistoryEvent + Execution + Draft Invoice)
// ---------------------------------------------------------------------------
patientFileRouter.post(
  '/patients/:id/chart-procedure',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const {
        toothNumbers,
        condition,
        surfaces = [],
        status = 'completed',
        templateId,
        priceUsd,
        notes,
        createExecution = true,
        addToDraftInvoice = true,
        performedAt,
      } = req.body as {
        toothNumbers: string[];
        condition: string;
        surfaces?: string[];
        status?: 'current' | 'planned' | 'in_progress' | 'completed';
        templateId?: string;
        priceUsd?: string;
        notes?: string;
        createExecution?: boolean;
        addToDraftInvoice?: boolean;
        performedAt?: string;
      };

      if (!Array.isArray(toothNumbers) || toothNumbers.length === 0 || !condition) {
        res.status(400).json({ error: 'أرقام الأسنان والحالة مطلوبة.' });
        return;
      }
      for (const tn of toothNumbers) {
        if (!isValidFdiTooth(tn)) {
          res.status(400).json({
            error: `INVALID_TOOTH_NUMBER:رقم السن (${tn}) غير صالح وفق ترقيم FDI (الدائمة 11–48 واللبنية 51–85 ضمن النطاقات الصالحة فقط).`,
            code: 'INVALID_TOOTH_NUMBER',
          });
          return;
        }
      }

      const whenIso = performedAt && !isNaN(new Date(performedAt).getTime())
        ? new Date(performedAt).toISOString()
        : new Date().toISOString();

      const result = await withTx(async (tx) => {
        const [patient] = await tx
          .select()
          .from(patients)
          .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
          .limit(1);
        if (!patient) throw new Error('NOT_FOUND: Patient not found');

        const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
        const [branch] = await tx.select().from(branches).where(eq(branches.clinicId, clinicId)).limit(1);
        const [chair] = await tx.select().from(chairs).where(eq(chairs.clinicId, clinicId)).limit(1);
        const branchId = patient.branchId || req.clinicUser!.branchId || branch?.id;
        if (!branchId) throw new Error('No branch configured');

        let [odo] = await tx
          .select()
          .from(odontograms)
          .where(and(eq(odontograms.patientId, patientId), eq(odontograms.clinicId, clinicId)))
          .limit(1);
        if (!odo) {
          [odo] = await tx
            .insert(odontograms)
            .values({ clinicId, patientId, scheme: clinic?.defaultToothScheme || 'FDI', dentitionType: 'permanent' })
            .returning();
        }

        let tpl: typeof procedureTemplates.$inferSelect | undefined;
        let ver: typeof procedureTemplateVersions.$inferSelect | undefined;
        if (templateId) {
          [tpl] = await tx
            .select()
            .from(procedureTemplates)
            .where(and(eq(procedureTemplates.id, templateId), eq(procedureTemplates.clinicId, clinicId)))
            .limit(1);
          if (!tpl) throw new Error('NOT_FOUND: Procedure template not found');
        }
        if (!tpl && createExecution) {
          [tpl] = await tx
            .select()
            .from(procedureTemplates)
            .where(eq(procedureTemplates.clinicId, clinicId))
            .limit(1);
        }
        if (tpl) {
          [ver] = await tx
            .select()
            .from(procedureTemplateVersions)
            .where(
              and(
                eq(procedureTemplateVersions.templateId, tpl.id),
                eq(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber),
              ),
            )
            .limit(1);
        }

        if (priceUsd !== undefined && priceUsd !== null && priceUsd !== '' && !(typeof priceUsd === 'string' && /^\d+(\.\d{1,2})?$/.test(priceUsd.trim()))) { throw new Error('VALIDATION:السعر لا يمكن أن يكون سالباً أو غير صالح'); }
        const effectivePrice = normalizeCurrencyDb(
          priceUsd && cmpDec(priceUsd, '0') >= 0
            ? priceUsd
            : ver?.defaultPrice || tpl?.defaultPrice || '0',
          'USD',
        );

        // Ensure an open encounter for today if creating execution
        let encounterId: string | null = null;
        if (createExecution && tpl && ver) {
          const [enc] = await tx
            .insert(encounters)
            .values({
              clinicId,
              branchId,
              patientId,
              dentistId: req.clinicUser!.id,
              chairId: chair?.id || null,
              status: status === 'completed' ? 'completed' : 'open',
              chiefComplaint: `Dental chart update (${toothNumbers.join(', ')})`,
              startedAt: whenIso,
              closedAt: status === 'completed' ? whenIso : null,
            })
            .returning();
          encounterId = enc.id;
        }

        const updatedFindings = [];
        const createdExecutions = [];
        const createdHistory = [];
        const fx = createExecution ? await captureFxSnapshot(tx, clinicId, 'USD', 'USD') : null;

        let draftInvoice: typeof patientInvoices.$inferSelect | undefined;
        if (addToDraftInvoice && createExecution && cmpDec(effectivePrice, '0') > 0 && fx) {
          const [existingDraft] = await tx
            .select()
            .from(patientInvoices)
            .where(
              and(
                eq(patientInvoices.clinicId, clinicId),
                eq(patientInvoices.patientId, patientId),
                eq(patientInvoices.status, 'draft'),
              ),
            )
            .limit(1);
          if (existingDraft) {
            draftInvoice = existingDraft;
          } else {
            const invNum = `DRF-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
            [draftInvoice] = await tx
              .insert(patientInvoices)
              .values({
                clinicId,
                branchId,
                patientId,
                invoiceNumber: invNum,
                currencyCode: 'USD',
                fxSnapshotId: fx.snapshotId,
                subtotal: '0.0000',
                discountAmount: '0.0000',
                creditNoteTotal: '0.0000',
                totalAmount: '0.0000',
                paidAmount: '0.0000',
                balanceDue: '0.0000',
                reportingTotal: '0.0000',
                status: 'draft',
                issuedBy: req.clinicUser!.id,
                issuedAt: whenIso,
              })
              .returning();
          }
        }

        for (const tn of toothNumbers) {
          let executionId: string | null = null;
          if (createExecution && encounterId && tpl && ver && fx) {
            const [exec] = await tx
              .insert(procedureExecutions)
              .values({
                clinicId,
                branchId,
                encounterId,
                patientId,
                templateId: tpl.id,
                templateVersionId: ver.id,
                dentistId: req.clinicUser!.id,
                chairId: chair?.id || null,
                toothNumber: tn,
                surfaces,
                status: status === 'completed' ? 'approved' : 'draft',
                durationMinutes: ver.estimatedMinutes || 30,
                agreedPrice: effectivePrice,
                currencyCode: 'USD',
                fxSnapshotId: fx.snapshotId,
                reportingPrice: mulDec(effectivePrice, fx.rate, 4),
                externalLabCost: '0.0000',
                approvedBy: status === 'completed' ? req.clinicUser!.id : null,
                approvedAt: status === 'completed' ? whenIso : null,
                performedAt: whenIso,
                notes: notes || null,
              })
              .returning();
            executionId = exec.id;
            createdExecutions.push(exec);

            if (draftInvoice && cmpDec(effectivePrice, '0') > 0) {
              const descText = `${tpl.nameAr} — Tooth ${tn}${surfaces.length ? ` (${surfaces.join('/')})` : ''}`;
              await tx.insert(invoiceLines).values({
                clinicId,
                invoiceId: draftInvoice.id,
                executionId: exec.id,
                description: descText,
                quantity: '1.0000',
                unitPrice: effectivePrice,
                discountAmount: '0.0000',
                lineTotal: effectivePrice,
              });
              const nextSub = normalizeCurrencyDb(addDec(draftInvoice.subtotal, effectivePrice, 4), 'USD');
              const nextTotal = normalizeCurrencyDb(subDec(nextSub, draftInvoice.discountAmount, 4), 'USD');
              const nextDue = normalizeCurrencyDb(subDec(nextTotal, draftInvoice.paidAmount, 4), 'USD');
              [draftInvoice] = await tx
                .update(patientInvoices)
                .set({
                  subtotal: nextSub,
                  totalAmount: nextTotal,
                  balanceDue: nextDue,
                  reportingTotal: nextTotal,
                })
                .where(eq(patientInvoices.id, draftInvoice.id))
                .returning();
            }
          }

          const [existingFinding] = await tx
            .select()
            .from(toothFindings)
            .where(
              and(
                eq(toothFindings.odontogramId, odo.id),
                eq(toothFindings.toothNumber, tn),
                eq(toothFindings.clinicId, clinicId),
              ),
            )
            .limit(1);

          let savedFinding;
          if (existingFinding) {
            [savedFinding] = await tx
              .update(toothFindings)
              .set({
                condition,
                surfaces,
                status,
                notes: notes ?? existingFinding.notes,
                executionId: executionId ?? existingFinding.executionId,
                recordedBy: req.clinicUser!.id,
                updatedAt: whenIso,
              })
              .where(eq(toothFindings.id, existingFinding.id))
              .returning();
          } else {
            [savedFinding] = await tx
              .insert(toothFindings)
              .values({
                clinicId,
                odontogramId: odo.id,
                patientId,
                toothNumber: tn,
                condition,
                surfaces,
                status,
                notes: notes || null,
                executionId,
                recordedBy: req.clinicUser!.id,
                recordedAt: whenIso,
                updatedAt: whenIso,
              })
              .returning();
          }
          updatedFindings.push(savedFinding);

          const [ev] = await tx
            .insert(toothHistoryEvents)
            .values({
              clinicId,
              patientId,
              toothNumber: tn,
              condition,
              surfaces,
              status,
              executionId,
              procedureName: tpl?.nameAr || condition,
              costUsd: cmpDec(effectivePrice, '0') > 0 ? effectivePrice : null,
              notes: notes || null,
              recordedBy: req.clinicUser!.id,
              occurredAt: whenIso,
            })
            .returning();
          createdHistory.push(ev);
        }

        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'CHART_PROCEDURE_RECORDED',
          entityType: 'odontogram',
          entityId: odo.id,
          afterState: {
            patientId,
            toothNumbers,
            condition,
            status,
            executionCount: createdExecutions.length,
            draftInvoiceId: draftInvoice?.id ?? null,
          },
        });

        return {
          findings: updatedFindings,
          executions: createdExecutions,
          historyEvents: createdHistory,
          draftInvoice: draftInvoice ?? null,
        };
      });

      res.status(201).json(result);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '').trim() });
        return;
      }
      console.error('Chart procedure failed:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save chart procedure.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 5. PRESCRIPTIONS (Printable PDF via browser print view)
// ---------------------------------------------------------------------------
patientFileRouter.get(
  '/patients/:id/prescriptions',
  requirePermission('patients:read'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const rows = await db
        .select()
        .from(prescriptions)
        .where(and(eq(prescriptions.patientId, patientId), eq(prescriptions.clinicId, clinicId)))
        .orderBy(desc(prescriptions.issuedAt));
      res.json({ prescriptions: rows });
    } catch (error) {
      console.error('List prescriptions failed:', error);
      res.status(500).json({ error: 'Failed to load prescriptions.' });
    }
  },
);

patientFileRouter.post(
  '/patients/:id/prescriptions',
  requirePermission('clinical:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const { medications, instructions } = req.body as {
        medications: Array<{ name: string; dosage: string; frequency: string; duration: string; notes?: string }>;
        instructions?: string;
      };
      if (!Array.isArray(medications) || medications.length === 0) {
        res.status(400).json({ error: 'At least one medication is required.' });
        return;
      }

      const created = await withTx(async (tx) => {
        const [patient] = await tx
          .select({ id: patients.id })
          .from(patients)
          .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
          .limit(1);
        if (!patient) throw new Error('NOT_FOUND:Patient not found');

        const [row] = await tx
          .insert(prescriptions)
          .values({
            clinicId,
            patientId,
            dentistId: req.clinicUser!.id,
            medications,
            instructions: instructions || null,
            issuedAt: new Date().toISOString(),
          })
          .returning();

        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'PRESCRIPTION_ISSUED',
          entityType: 'prescription',
          entityId: row.id,
          afterState: row,
        });

        return row;
      });

      res.status(201).json({ prescription: created });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Create prescription failed:', error);
      res.status(500).json({ error: 'Failed to issue prescription.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 6. LOCAL RADIOLOGY, PHOTOS & DOCUMENTS (DATA_DIR/files/, SHA-256, Path Guard)
// ---------------------------------------------------------------------------
patientFileRouter.post(
  '/patients/:id/attachments',
  requirePermission('patients:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const { fileName, mimeType, dataBase64, category = 'xray', toothNumber, notes, capturedAt } =
        req.body as {
          fileName: string;
          mimeType: string;
          dataBase64: string;
          category?: string;
          toothNumber?: string;
          notes?: string;
          capturedAt?: string;
        };

      if (!fileName || !mimeType || !dataBase64) {
        res.status(400).json({ error: 'fileName, mimeType, and dataBase64 are required' });
        return;
      }

      const [patient] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!patient) {
        res.status(404).json({ error: 'Patient not found' });
        return;
      }

      const ext = ALLOWED_MIME_EXT[mimeType];
      if (!ext) {
        res.status(400).json({ error: 'نوع الملف غير مدعوم. المسموح: PNG, JPG, WEBP, PDF' });
        return;
      }

      const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) {
        res.status(400).json({ error: 'File size must be between 1 byte and 12 MB.' });
        return;
      }
      if (!verifyMagicBytes(buffer, mimeType)) {
        res.status(400).json({ error: 'File content signature does not match declared MIME type.' });
        return;
      }

      const digest = sha256Hex(buffer);
      const safeFileName = path.basename(fileName).replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, '_').slice(0, 120);
      const storageKey = path.join(clinicId, `${crypto.randomUUID()}.${ext}`);
      const targetPath = resolveSafeFilePath(storageKey);

      fs.mkdirSync(path.dirname(targetPath), { recursive: true, mode: 0o700 });
      if(toothNumber&&!isValidFdiTooth(String(toothNumber))){res.status(400).json({error:'Invalid tooth'});return;}
      fs.writeFileSync(targetPath, buffer);

      const [created] = await db
        .insert(attachments)
        .values({
          clinicId,
          patientId,
          toothNumber: toothNumber || null,
          fileName: safeFileName,
          mimeType,
          sizeBytes: buffer.length,
          storageKey,
          sha256: digest,
          category,
          notes: notes || null,
          capturedAt: capturedAt || new Date().toISOString(),
          uploadedBy: req.clinicUser!.id,
        })
        .returning();

      await appendAuditLog(db, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'ATTACHMENT_UPLOADED',
        entityType: 'attachment',
        entityId: created.id,
        afterState: { fileName: safeFileName, mimeType, sha256: digest, sizeBytes: buffer.length, category },
      });

      res.status(201).json({ attachment: created });
    } catch (error) {
      console.error('Upload attachment failed:', error);
      res.status(500).json({ error: 'Failed to store local attachment.' });
    }
  },
);

patientFileRouter.get(
  '/attachments/:id/file',
  requirePermission('patients:read'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const attachmentId = String(req.params.id);

      const [att] = await db
        .select()
        .from(attachments)
        .where(and(eq(attachments.id, attachmentId), eq(attachments.clinicId, clinicId)))
        .limit(1);

      if (!att) {
        res.status(404).json({ error: 'Attachment not found' });
        return;
      }

      const fullPath = resolveSafeFilePath(att.storageKey);
      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'Attachment file missing on local disk' });
        return;
      }

      await withTx(async (tx) => {
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'ATTACHMENT_DOWNLOADED',
          entityType: 'attachment',
          entityId: attachmentId,
          afterState: {
            patientId: att.patientId,
            category: att.category,
            mimeType: att.mimeType,
          },
        });
      });

      res.setHeader('Content-Type', att.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(att.fileName)}"`);
      fs.createReadStream(fullPath).pipe(res);
    } catch (error) {
      logger.error('serve_attachment_failed', error, { clinicId: req.clinicId });
      res.status(403).json({ error: 'Access denied' });
    }
  },
);
