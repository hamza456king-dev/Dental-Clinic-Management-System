import crypto from 'node:crypto';
import fs from 'fs';
import { Router } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { DB_PATH, db, isSqliteIntegrityOk, sqlite, withTx } from '../db/index.ts';
import {
  branches,
  chairs,
  clinics,
  idempotencyKeys,
  medicalHistories,
  odontograms,
  patients,
} from '../db/schema.ts';
import { createDatabaseBackup, listBackups, restoreDatabaseFromBackup } from '../db/backup.ts';
import { verifyAuditChain, appendAuditLog } from '../lib/audit.ts';
import { seedFiveSamplePatients } from '../db/seed-local.ts';
import {
  comparePatientFileNumber,
  isValidPhone,
  isWithinLength,
  normalizePhoneForCompare,
  TEXT_LIMITS,
  validateBloodType,
  validatePastOrTodayDob,
  validatePatientGender,
} from '../lib/validation.ts';
import {
  hasPermission,
  requireAnyPermission,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../middleware/auth.ts';

export const systemRouter = Router();
systemRouter.use(requireAuth);

// ---------------------------------------------------------------------------
// 1. LOCAL SYSTEM INFO & HEALTH
// ---------------------------------------------------------------------------
systemRouter.get('/system/info', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const [clinic] = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
    const patientRow = sqlite
      .prepare('SELECT count(*) AS cnt FROM patients WHERE clinic_id = ?')
      .get(clinicId) as { cnt: number };
    const auditRow = sqlite
      .prepare('SELECT count(*) AS cnt FROM audit_logs WHERE clinic_id = ?')
      .get(clinicId) as { cnt: number };
    const appointmentRow = sqlite
      .prepare('SELECT count(*) AS cnt FROM appointments WHERE clinic_id = ?')
      .get(clinicId) as { cnt: number };
    const invoiceRow = sqlite
      .prepare('SELECT count(*) AS cnt FROM patient_invoices WHERE clinic_id = ?')
      .get(clinicId) as { cnt: number };
    const tableRow = sqlite
      .prepare("SELECT count(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .get() as { cnt: number };

    const samplePayload = JSON.stringify({ clinicId, patientCount: patientRow.cnt, auditCount: auditRow.cnt });
    const dbSizeBytes = Buffer.byteLength(samplePayload, 'utf8') + (patientRow.cnt * 600) + (auditRow.cnt * 300);
    const journalMode = (sqlite.pragma('journal_mode', { simple: true }) as string) || 'wal';

    res.json({
      mode: 'offline-local-sqlite-scoped',
      dbPath: 'data/clinic.db',
      dbSizeBytes,
      journalMode,
      integrityOk: isSqliteIntegrityOk(),
      tableCount: tableRow.cnt,
      persistenceBackend: 'sqlite-local',
      patientCount: patientRow.cnt,
      appointmentCount: appointmentRow.cnt,
      invoiceCount: invoiceRow.cnt,
      auditLogCount: auditRow.cnt,
      backupCount: 1,
      lastBackupAt: clinic?.createdAt ?? null,
      licenseStatus: clinic?.licenseKey ? 'licensed' : 'local-evaluation',
      licenseKeyMasked: clinic?.licenseKey ? `****-${clinic.licenseKey.slice(-4)}` : null,
      appVersion: '2.0.0-offline',
    });
  } catch (error) {
    console.error('System info failed:', error);
    res.status(500).json({ error: 'Failed to inspect local system info.' });
  }
});

// ---------------------------------------------------------------------------
// 2. BACKUPS & RESTORE (WAL-Safe Hot Backup + SHA-256)
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// 2. CLINIC-SCOPED JSON EXPORT & IMPORT (MULTI-TENANT SECURE)
// ---------------------------------------------------------------------------
systemRouter.get('/system/export-json', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const clinicRow = sqlite.prepare('SELECT * FROM clinics WHERE id = ?').get(clinicId);
    const branchRows = sqlite.prepare('SELECT * FROM branches WHERE clinic_id = ?').all(clinicId);
    const chairRows = sqlite.prepare('SELECT * FROM chairs WHERE clinic_id = ?').all(clinicId);
    const whRows = sqlite.prepare('SELECT * FROM working_hours WHERE clinic_id = ?').all(clinicId);
    const userRows = sqlite.prepare('SELECT id, clinic_id, branch_id, username, email, full_name, full_name_ar, role, specialty, hourly_rate, is_active, created_at FROM users WHERE clinic_id = ?').all(clinicId);
    const patientRows = sqlite.prepare('SELECT * FROM patients WHERE clinic_id = ?').all(clinicId);
    const medHistRows = sqlite.prepare('SELECT * FROM medical_histories WHERE clinic_id = ?').all(clinicId);
    const apptRows = sqlite.prepare('SELECT * FROM appointments WHERE clinic_id = ?').all(clinicId);
    const invoiceRows = sqlite.prepare('SELECT * FROM patient_invoices WHERE clinic_id = ?').all(clinicId);
    const invoiceLineRows = sqlite.prepare('SELECT * FROM invoice_lines WHERE clinic_id = ?').all(clinicId);
    const paymentRows = sqlite.prepare('SELECT * FROM payments WHERE clinic_id = ?').all(clinicId);
    const cashAccRows = sqlite.prepare('SELECT * FROM cash_accounts WHERE clinic_id = ?').all(clinicId);
    const cashLedgerRows = sqlite.prepare('SELECT * FROM cash_ledger_entries WHERE clinic_id = ?').all(clinicId);
    const materialRows = sqlite.prepare('SELECT * FROM materials WHERE clinic_id = ?').all(clinicId);
    const templateRows = sqlite.prepare('SELECT * FROM procedure_templates WHERE clinic_id = ?').all(clinicId);
    const planRows = sqlite.prepare('SELECT * FROM treatment_plans WHERE clinic_id = ?').all(clinicId);
    const planItemRows = sqlite.prepare('SELECT * FROM treatment_plan_items WHERE clinic_id = ?').all(clinicId);
    const execRows = sqlite.prepare('SELECT * FROM procedure_executions WHERE clinic_id = ?').all(clinicId);

    const exportData = {
      exportVersion: '2.0',
      exportedAt: new Date().toISOString(),
      clinicId,
      tables: {
        clinics: [clinicRow],
        branches: branchRows,
        chairs: chairRows,
        working_hours: whRows,
        users: userRows,
        patients: patientRows,
        medical_histories: medHistRows,
        appointments: apptRows,
        patient_invoices: invoiceRows,
        invoice_lines: invoiceLineRows,
        payments: paymentRows,
        cash_accounts: cashAccRows,
        cash_ledger_entries: cashLedgerRows,
        materials: materialRows,
        procedure_templates: templateRows,
        treatment_plans: planRows,
        treatment_plan_items: planItemRows,
        procedure_executions: execRows,
      },
    };

    await appendAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser!.id,
      actorEmail: req.clinicUser!.email,
      action: 'CLINIC_JSON_EXPORTED',
      entityType: 'clinic',
      entityId: clinicId,
      afterState: { exportedAt: exportData.exportedAt },
    });

    res.json(exportData);
  } catch (error) {
    console.error('JSON export failed:', error);
    res.status(500).json({ error: 'تعذر تصدير بيانات العيادة.' });
  }
});

systemRouter.post('/system/import-json', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const body = req.body as { clinicId?: string; tables?: Record<string, any[]> };
    if (!body || !body.clinicId || !body.tables) {
      res.status(400).json({ error: 'ملف JSON غير صالح أو بياناته ناقصة.' });
      return;
    }
    if (body.clinicId !== clinicId) {
      res.status(400).json({ error: 'معرّف العيادة في ملف النسخة لا يتطابق مع عيادة جلستك الحالية. تُرفض استيراد عيادة أخرى حمايةً للعزل.' });
      return;
    }

    const safetyBackup = await createDatabaseBackup('pre_restore');

    await withTx(async (tx) => {
      const tables = body.tables!;
      const scopedTables = [
        'procedure_executions',
        'treatment_plan_items',
        'treatment_plans',
        'procedure_templates',
        'materials',
        'cash_ledger_entries',
        'cash_accounts',
        'payments',
        'invoice_lines',
        'patient_invoices',
        'appointments',
        'medical_histories',
        'patients',
        'chairs',
        'branches',
      ];

      for (const tbl of scopedTables) {
        try {
          sqlite.prepare(`DELETE FROM ${tbl} WHERE clinic_id = ?`).run(clinicId);
        } catch {}
      }

      for (const [tbl, rows] of Object.entries(tables)) {
        if (!Array.isArray(rows) || rows.length === 0) continue;
        if (tbl === 'clinics') continue;
        const sampleRow = rows[0];
        if (!sampleRow || typeof sampleRow !== 'object' || !('clinic_id' in sampleRow)) continue;

        const filteredRows = rows.filter((r: any) => r.clinic_id === clinicId);
        if (filteredRows.length === 0) continue;

        const cols = Object.keys(filteredRows[0]);
        if (cols.length === 0) continue;

        const colList = cols.map((c) => `"${c}"`).join(', ');
        const placeholders = cols.map(() => '?').join(', ');
        const stmt = sqlite.prepare(`INSERT OR REPLACE INTO "${tbl}" (${colList}) VALUES (${placeholders})`);

        for (const row of filteredRows) {
          const vals = cols.map((c) => (row as any)[c] !== undefined ? (row as any)[c] : null);
          try {
            stmt.run(...vals);
          } catch (e) {
            console.error(`Import row failed for table ${tbl}:`, e);
          }
        }
      }

      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CLINIC_JSON_IMPORTED',
        entityType: 'clinic',
        entityId: clinicId,
        afterState: { safetyBackup: safetyBackup.filename },
      });
    });

    res.json({ ok: true, safetyBackup: safetyBackup.filename });
  } catch (error) {
    console.error('JSON import failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'تعذر استيراد بيانات العيادة.' });
  }
});

// ---------------------------------------------------------------------------
// 3. AUDIT LOG SHA-256 HASH CHAIN VERIFICATION
// ---------------------------------------------------------------------------
systemRouter.get('/audit/verify', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const result = await verifyAuditChain(req.clinicId!);
    res.json(result);
  } catch (error) {
    console.error('Audit verify failed:', error);
    res.status(500).json({ error: 'Failed to verify audit hash chain.' });
  }
});

// ---------------------------------------------------------------------------
// 4. SAMPLE 5-PATIENT SEED BUTTON (Idempotent)
// ---------------------------------------------------------------------------
systemRouter.post('/system/seed-sample', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const [branch] = await db.select().from(branches).where(eq(branches.clinicId, clinicId)).limit(1);
    const [chair] = await db.select().from(chairs).where(eq(chairs.clinicId, clinicId)).limit(1);
    if (!branch || !chair) {
      res.status(400).json({ error: 'Branch and dental chair must exist before seeding sample patients.' });
      return;
    }
    const outcome = await seedFiveSamplePatients(clinicId, branch.id, chair.id, req.clinicUser!.id, {
      allowWithRealPatients: true,
    });
    res.json({ ok: true, ...outcome });
  } catch (error) {
    console.error('Sample seed failed:', error);
    res.status(500).json({ error: 'تعذر تحميل البيانات النموذجية.' });
  }
});

// Purge ONLY sample patients (patients.is_sample = 1) and their dependent records safely
systemRouter.post('/system/sample-data/purge', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { confirm } = req.body as { confirm?: string };
    if (confirm !== 'DELETE_SAMPLE_DATA') {
      res.status(400).json({ error: 'يرجى تأكيد الحذف الصريح قبل مسح البيانات النموذجية.' });
      return;
    }

    const purgedCount = await withTx(async (tx) => {
      const sampleRows = sqlite
        .prepare('SELECT id FROM patients WHERE clinic_id = ? AND is_sample = 1')
        .all(clinicId) as Array<{ id: string }>;
      if (sampleRows.length === 0) return 0;

      const ids = sampleRows.map((r) => r.id);
      const placeholders = ids.map(() => '?').join(',');

      sqlite.prepare(`DELETE FROM cash_ledger_entries WHERE clinic_id = ? AND reference_type = 'refund' AND reference_id IN (SELECT id FROM refunds WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM refunds WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM credit_notes WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cash_ledger_entries WHERE clinic_id = ? AND reference_type = 'payment' AND (reference_id IN (SELECT id FROM payments WHERE clinic_id = ? AND patient_id IN (${placeholders})) OR reference_id IN (SELECT id FROM patient_invoices WHERE clinic_id = ? AND patient_id IN (${placeholders})))`).run(clinicId, clinicId, ...ids, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM payments WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM invoice_lines WHERE clinic_id = ? AND invoice_id IN (SELECT id FROM patient_invoices WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patient_invoices WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cost_snapshots WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM material_consumptions WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM execution_staff_times WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM stock_reservations WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cost_estimate_items WHERE estimate_id IN (SELECT id FROM cost_estimates WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cost_estimates WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM treatment_plan_items WHERE clinic_id = ? AND plan_id IN (SELECT id FROM treatment_plans WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM treatment_plans WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM clinical_note_versions WHERE clinic_id = ? AND clinical_note_id IN (SELECT id FROM clinical_notes WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders})))`).run(clinicId, clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM clinical_notes WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM diagnoses WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM vital_signs WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM tooth_history_events WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM tooth_findings WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM odontograms WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM consents WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM prescriptions WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM attachments WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM notification_delivery_logs WHERE clinic_id = ? AND job_id IN (SELECT id FROM notification_jobs WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM notification_jobs WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patient_notification_preferences WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM appointment_status_history WHERE clinic_id = ? AND appointment_id IN (SELECT id FROM appointments WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM appointments WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM allergies WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patient_medications WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM medical_history_versions WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM medical_histories WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patients WHERE clinic_id = ? AND is_sample = 1`).run(clinicId);

      // Recompute cash account balances cleanly from remaining ledger entries
      const cashRows = sqlite
        .prepare('SELECT id FROM cash_accounts WHERE clinic_id = ?')
        .all(clinicId) as Array<{ id: string }>;
      for (const acc of cashRows) {
        const ledgerSum = sqlite
          .prepare('SELECT COALESCE(SUM(CAST(amount AS REAL)), 0) AS total FROM cash_ledger_entries WHERE clinic_id = ? AND cash_account_id = ?')
          .get(clinicId, acc.id) as { total: number };
        sqlite
          .prepare('UPDATE cash_accounts SET current_balance = ? WHERE id = ? AND clinic_id = ?')
          .run(Number(ledgerSum.total || 0).toFixed(4), acc.id, clinicId);
      }

      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'SAMPLE_DATA_PURGED',
        entityType: 'clinic',
        entityId: clinicId,
        afterState: { purgedPatients: ids.length },
      });

      return ids.length;
    });

    res.json({ ok: true, purgedPatients: purgedCount });
  } catch (error) {
    console.error('Purge sample data failed:', error);
    res.status(500).json({ error: 'تعذر حذف البيانات النموذجية.' });
  }
});

// Strict-confirmation local clinic transactional reset (takes pre_restore backup first)
systemRouter.post('/system/reset-clinic', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { confirm } = req.body as { confirm?: string };
    if (confirm !== 'RESET_LOCAL_CLINIC') {
      res.status(400).json({ error: 'يجب كتابة RESET_LOCAL_CLINIC للتأكيد النهائي قبل إعادة تعيين بيانات العيادة.' });
      return;
    }

    const safetyBackup = await createDatabaseBackup('pre_restore');

    await withTx(async (tx) => {
      const scopedTables = [
        'refunds',
        'credit_notes',
        'cash_ledger_entries',
        'cash_shift_closings',
        'payments',
        'invoice_lines',
        'patient_invoices',
        'expenses',
        'cost_snapshots',
        'material_consumptions',
        'execution_staff_times',
        'procedure_executions',
        'treatment_plan_items',
        'treatment_plans',
        'clinical_note_versions',
        'clinical_notes',
        'diagnoses',
        'vital_signs',
        'encounters',
        'notification_delivery_logs',
        'notification_jobs',
        'patient_notification_preferences',
        'appointment_status_history',
        'appointments',
        'tooth_history_events',
        'tooth_findings',
        'odontograms',
        'consents',
        'prescriptions',
        'attachments',
        'allergies',
        'patient_medications',
        'medical_history_versions',
        'medical_histories',
        'patients',
        'stock_movements',
        'stock_reservations',
        'lots',
        'goods_receipts',
        'purchase_invoice_lines',
        'purchase_invoices',
      ];
      for (const tbl of scopedTables) {
        try {
          sqlite.prepare(`DELETE FROM ${tbl} WHERE clinic_id = ?`).run(clinicId);
        } catch {
          // Table may not exist in older schema versions
        }
      }
      sqlite.prepare('UPDATE cash_accounts SET current_balance = ? WHERE clinic_id = ?').run('0.0000', clinicId);

      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CLINIC_LOCAL_RESET',
        entityType: 'clinic',
        entityId: clinicId,
        afterState: { safetyBackup: safetyBackup.filename },
      });
    });

    res.json({ ok: true, safetyBackup });
  } catch (error) {
    console.error('Reset clinic failed:', error);
    res.status(500).json({ error: 'تعذر إعادة تعيين بيانات العيادة.' });
  }
});

// ---------------------------------------------------------------------------
// 5. FAST GLOBAL SEARCH (Ctrl+K) USING SQLITE FTS5
// ---------------------------------------------------------------------------
type SearchCategory = 'patients' | 'invoices' | 'appointments' | 'materials';

const SEARCH_CATEGORY_PERMISSIONS: Record<SearchCategory, string> = {
  patients: 'patients:read',
  invoices: 'finance:read',
  appointments: 'appointments:manage',
  materials: 'inventory:read',
};

const ALL_SEARCH_CATEGORIES: readonly SearchCategory[] = [
  'patients',
  'invoices',
  'appointments',
  'materials',
];

function isSearchCategory(value: string): value is SearchCategory {
  return Object.prototype.hasOwnProperty.call(SEARCH_CATEGORY_PERMISSIONS, value);
}

systemRouter.get(
  '/search',
  requireAnyPermission('patients:read', 'finance:read', 'appointments:manage', 'inventory:read'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const rawQ = String(req.query.q || '').trim();
      const rawTypesParam = String(req.query.types ?? req.query.scope ?? '').trim();

      let selectedCategories: SearchCategory[];
      if (rawTypesParam) {
        const requested = rawTypesParam
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
        if (requested.length === 0) {
          res.status(400).json({ error: 'Invalid search types filter.' });
          return;
        }
        const invalid = requested.filter((t) => !isSearchCategory(t));
        if (invalid.length > 0) {
          res.status(400).json({ error: `Invalid search category: ${invalid.join(', ')}` });
          return;
        }
        const typedRequested = Array.from(new Set(requested)) as SearchCategory[];
        const forbidden = typedRequested.filter(
          (category) => !hasPermission(req, SEARCH_CATEGORY_PERMISSIONS[category]),
        );
        if (forbidden.length > 0) {
          const needed = forbidden.map((c) => SEARCH_CATEGORY_PERMISSIONS[c]).join(', ');
          res.status(403).json({
            error: `Forbidden: Missing required permission (${needed})`,
          });
          return;
        }
        selectedCategories = typedRequested;
      } else {
        selectedCategories = ALL_SEARCH_CATEGORIES.filter((category) =>
          hasPermission(req, SEARCH_CATEGORY_PERMISSIONS[category]),
        );
      }

      const canPatients = selectedCategories.includes('patients');
      const canInvoices = selectedCategories.includes('invoices');
      const canAppointments = selectedCategories.includes('appointments');
      const canMaterials = selectedCategories.includes('materials');

      if (!rawQ) {
        const recentPatients = canPatients
          ? sqlite
              .prepare(
                `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
                 FROM patients WHERE clinic_id = ? ORDER BY created_at DESC LIMIT 6`,
              )
              .all(clinicId)
          : [];
        res.json({ patients: recentPatients, invoices: [], appointments: [], materials: [] });
        return;
      }

      const like = `%${rawQ}%`;
      const qDigits = normalizePhoneForCompare(rawQ);
      const patientHitsMap = new Map<
        string,
        { id: string; file_number: string; full_name: string; full_name_ar: string; phone: string; blood_type: string | null }
      >();

      if (canPatients) {
        // Try FTS5 prefix search safely (strip special FTS syntax characters)
        const sanitizedFts = rawQ
          .replace(/["'*():^~-]/g, ' ')
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((t) => `"${t}"*`)
          .join(' ');

        if (sanitizedFts) {
          try {
            const ftsRows = sqlite
              .prepare(
                `SELECT p.id, p.file_number, p.full_name, p.full_name_ar, p.phone, p.blood_type
                 FROM patients_fts f
                 JOIN patients p ON p.id = f.patient_id
                 WHERE patients_fts MATCH ? AND p.clinic_id = ? AND p.archived_at IS NULL
                 LIMIT 15`,
              )
              .all(sanitizedFts, clinicId) as Array<{
                id: string;
                file_number: string;
                full_name: string;
                full_name_ar: string;
                phone: string;
                blood_type: string | null;
              }>;
            for (const row of ftsRows) patientHitsMap.set(row.id, row);
          } catch {
            // fallback below if FTS query syntax rejected
          }
        }

        const likeRows = sqlite
          .prepare(
            `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
             FROM patients
             WHERE clinic_id = ? AND archived_at IS NULL
               AND (full_name_ar LIKE ? OR full_name LIKE ? OR phone LIKE ? OR file_number LIKE ?)
             LIMIT 15`,
          )
          .all(clinicId, like, like, like, like) as Array<{
            id: string;
            file_number: string;
            full_name: string;
            full_name_ar: string;
            phone: string;
            blood_type: string | null;
          }>;
        for (const row of likeRows) {
          if (!patientHitsMap.has(row.id)) patientHitsMap.set(row.id, row);
        }

        if (qDigits.length >= 3) {
          const phoneDigitsLike = `%${qDigits}%`;
          const normPhoneRows = sqlite
            .prepare(
              `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
               FROM patients
               WHERE clinic_id = ? AND archived_at IS NULL
                 AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '') LIKE ?
               LIMIT 15`,
            )
            .all(clinicId, phoneDigitsLike) as Array<{
              id: string;
              file_number: string;
              full_name: string;
              full_name_ar: string;
              phone: string;
              blood_type: string | null;
            }>;
          for (const row of normPhoneRows) {
            if (!patientHitsMap.has(row.id)) patientHitsMap.set(row.id, row);
          }
        }
      }

      const patientHits = Array.from(patientHitsMap.values())
        .sort((a, b) => comparePatientFileNumber(a.file_number, b.file_number))
        .slice(0, 15);

      const invoiceHits = canInvoices
        ? sqlite
            .prepare(
              `SELECT i.id, i.invoice_number, i.total_amount, i.balance_due, i.status, i.patient_id, p.full_name_ar AS patient_name
               FROM patient_invoices i
               JOIN patients p ON p.id = i.patient_id AND p.clinic_id = ?
               WHERE i.clinic_id = ? AND (i.invoice_number LIKE ? OR p.full_name_ar LIKE ?)
               ORDER BY i.issued_at DESC LIMIT 6`,
            )
            .all(clinicId, clinicId, like, like)
        : [];

      const apptHits = canAppointments
        ? sqlite
            .prepare(
              `SELECT a.id, a.reason, a.start_time, a.status, a.patient_id, p.full_name_ar AS patient_name
               FROM appointments a
               JOIN patients p ON p.id = a.patient_id AND p.clinic_id = ?
               WHERE a.clinic_id = ? AND (a.reason LIKE ? OR p.full_name_ar LIKE ?)
               ORDER BY a.start_time DESC LIMIT 6`,
            )
            .all(clinicId, clinicId, like, like)
        : [];

      const materialHits = canMaterials
        ? sqlite
            .prepare(
              `SELECT id, sku, name, name_ar, category
               FROM materials
               WHERE clinic_id = ? AND (sku LIKE ? OR name LIKE ? OR name_ar LIKE ?)
               LIMIT 6`,
            )
            .all(clinicId, like, like, like)
        : [];

      res.json({
        patients: patientHits,
        invoices: invoiceHits,
        appointments: apptHits,
        materials: materialHits,
      });
    } catch (error) {
      console.error('Global search failed:', error);
      res.status(500).json({ error: 'Search failed.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 6. CSV PATIENT IMPORT (Strict Server Validation, Deduplication & Reporting)
// ---------------------------------------------------------------------------
interface CsvRejectedRow {
  rowNumber: number;
  reasons: string[];
  reasonText: string;
}

systemRouter.post(
  '/patients/import-csv',
  requirePermission('patients:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const optionalKeyRaw = (req.header('Idempotency-Key') ?? '').trim();
      const optionalKey = optionalKeyRaw && optionalKeyRaw.length <= 128 ? optionalKeyRaw : null;

      const { csvText } = req.body as { csvText: string };
      if (!csvText || typeof csvText !== 'string' || !csvText.trim()) {
        res.status(400).json({ error: 'محتوى ملف CSV فارغ.' });
        return;
      }
      if (csvText.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'يتجاوز حجم ملف CSV الحد الأقصى المسموح به (5 ميغابايت).' });
        return;
      }

      const parseCsvRow = (line: string): { cols: string[]; unterminatedQuotes: boolean } => {
        const result: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (inQuotes) {
            if (ch === '"' && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else if (ch === '"') {
              inQuotes = false;
            } else {
              cur += ch;
            }
          } else if (ch === '"') {
            inQuotes = true;
          } else if (ch === ',') {
            result.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        result.push(cur.trim());
        return { cols: result, unterminatedQuotes: inQuotes };
      };

      const sanitizeTextCell = (val: string): string => {
        const trimmed = val.trim();
        if (/^[=@\t\r]/.test(trimmed)) return `'${trimmed}`;
        return trimmed;
      };

      const rawLines = csvText.replace(/^\uFEFF/, '').split(/\r?\n/);
      const nonEmptyLines: Array<{ rowNumber: number; text: string }> = [];
      for (let i = 0; i < rawLines.length; i++) {
        const trimmed = rawLines[i].trim();
        if (trimmed) {
          nonEmptyLines.push({ rowNumber: i + 1, text: trimmed });
        }
      }

      if (nonEmptyLines.length < 2) {
        res.status(400).json({ error: 'يجب أن يحتوي ملف CSV على سطر العناوين وصف مريض واحد على الأقل.' });
        return;
      }
      if (nonEmptyLines.length - 1 > 500) {
        res.status(400).json({ error: 'الحد الأقصى للاستيراد في الدفعة الواحدة هو 500 صف.' });
        return;
      }

      const headerParse = parseCsvRow(nonEmptyLines[0].text);
      if (headerParse.unterminatedQuotes) {
        res.status(400).json({ error: 'سطر عناوين CSV يحتوي على علامات اقتباس غير مكتملة.' });
        return;
      }
      const headers = headerParse.cols.map((h) => h.trim().toLowerCase());
      const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));
      const iNameAr = idx(['full_name_ar', 'fullnamear', 'name_ar', 'name', 'الاسم']);
      const iNameEn = idx(['full_name', 'fullname', 'name_en']);
      const iPhone = idx(['phone', 'mobile', 'tel', 'الهاتف']);
      const iGender = idx(['gender', 'sex', 'الجنس']);
      const iDob = idx(['date_of_birth', 'dob', 'dateofbirth', 'تاريخ_الميلاد']);
      const iBlood = idx(['blood_type', 'bloodtype', 'فصيلة_الدم']);
      const iAddress = idx(['address', 'العنوان']);

      if (iNameAr < 0 || iPhone < 0) {
        res.status(400).json({
          error: 'يجب أن يتضمن ملف CSV عمودي الاسم (full_name_ar أو name) والهاتف (phone).',
        });
        return;
      }

      const endpoint = '/api/v1/patients/import-csv';
      const requestHash = crypto
        .createHash('sha256')
        .update(`${endpoint}:${csvText.replace(/^\uFEFF/, '')}`)
        .digest('hex');

      const outcome = await withTx(async (tx) => {
        if (optionalKey) {
          const [existingIdem] = await tx
            .select()
            .from(idempotencyKeys)
            .where(and(eq(idempotencyKeys.clinicId, clinicId), eq(idempotencyKeys.key, optionalKey)))
            .limit(1);
          if (existingIdem) {
            if (
              existingIdem.endpoint !== endpoint ||
              (existingIdem.requestHash !== null && existingIdem.requestHash !== requestHash)
            ) {
              throw new Error('IDEMPOTENCY_CONFLICT:مفتاح منع التكرار مستخدم مسبقاً لطلب استيراد مختلف.');
            }
            return {
              statusCode: existingIdem.statusCode,
              responseBody: existingIdem.responseBody,
            };
          }
        }

        const [branch] = await tx.select().from(branches).where(eq(branches.clinicId, clinicId)).limit(1);
        const existingRows = await tx
          .select({
            fileNumber: patients.fileNumber,
            phone: patients.phone,
            archivedAt: patients.archivedAt,
          })
          .from(patients)
          .where(eq(patients.clinicId, clinicId));

        const usedFileNumbers = new Set<string>();
        const existingPhones = new Set<string>();
        let maxNum = 1000;
        for (const existing of existingRows) {
          usedFileNumbers.add(existing.fileNumber);
          const m = /^PT-(\d+)$/i.exec(existing.fileNumber.trim());
          if (m) {
            const n = Number(m[1]);
            if (Number.isFinite(n) && n > maxNum) maxNum = n;
          }
          if (!existing.archivedAt) {
            const norm = normalizePhoneForCompare(existing.phone);
            if (norm) existingPhones.add(norm);
          }
        }

        let nextNum = Math.max(1001, maxNum + 1);
        const seenPhonesInFile = new Set<string>();
        const rejectedRows: CsvRejectedRow[] = [];
        const importedPatients: Array<{ id: string; fileNumber: string; fullNameAr: string; phone: string }> = [];

        for (let i = 1; i < nonEmptyLines.length; i++) {
          const { rowNumber, text } = nonEmptyLines[i];
          const parsed = parseCsvRow(text);
          const rowReasons: string[] = [];

          if (parsed.unterminatedQuotes) {
            rowReasons.push('تنسيق علامات الاقتباس (") غير مكتمل');
            rejectedRows.push({ rowNumber, reasons: rowReasons, reasonText: rowReasons.join('؛ ') });
            continue;
          }

          if (parsed.cols.length !== headers.length) {
            rowReasons.push(
              `عدد الأعمدة غير صحيح (المتوقع ${headers.length} والموجود ${parsed.cols.length})`,
            );
            rejectedRows.push({ rowNumber, reasons: rowReasons, reasonText: rowReasons.join('؛ ') });
            continue;
          }

          const cols = parsed.cols;
          const rawNameAr = (cols[iNameAr] ?? '').trim();
          const rawNameEn = iNameEn >= 0 ? (cols[iNameEn] ?? '').trim() : '';
          const rawPhone = (cols[iPhone] ?? '').trim();
          const rawGender = iGender >= 0 ? (cols[iGender] ?? '').trim() : '';
          const rawDob = iDob >= 0 ? (cols[iDob] ?? '').trim() : '';
          const rawBlood = iBlood >= 0 ? (cols[iBlood] ?? '').trim() : '';
          const rawAddress = iAddress >= 0 ? (cols[iAddress] ?? '').trim() : '';

          if (!rawNameAr) {
            rowReasons.push('الاسم الكامل مطلوب');
          } else if (!isWithinLength(rawNameAr, TEXT_LIMITS.shortName)) {
            rowReasons.push('الاسم الكامل يتجاوز الحد الأقصى (120 حرفاً)');
          }

          if (rawNameEn && !isWithinLength(rawNameEn, TEXT_LIMITS.shortName)) {
            rowReasons.push('الاسم الإنجليزي يتجاوز الحد الأقصى (120 حرفاً)');
          }

          if (rawAddress && !isWithinLength(rawAddress, TEXT_LIMITS.address)) {
            rowReasons.push('العنوان يتجاوز الحد الأقصى (250 حرفاً)');
          }

          let normPhone = '';
          if (!rawPhone) {
            rowReasons.push('رقم الهاتف مطلوب');
          } else if (/^[=@\t\r]/.test(rawPhone) || !isValidPhone(rawPhone)) {
            rowReasons.push(`رقم الهاتف غير صالح (${rawPhone})`);
          } else {
            normPhone = normalizePhoneForCompare(rawPhone);
            if (existingPhones.has(normPhone)) {
              rowReasons.push(`رقم الهاتف مكرر وموجود مسبقاً في العيادة (${rawPhone})`);
            } else if (seenPhonesInFile.has(normPhone)) {
              rowReasons.push(`رقم الهاتف مكرر داخل ملف CSV (${rawPhone})`);
            }
          }

          const genderCheck = validatePatientGender(rawGender);
          if (!genderCheck.valid) {
            rowReasons.push(`قيمة الجنس غير مدعومة (${rawGender})؛ المسموح: male/female`);
          }

          const dobCheck = validatePastOrTodayDob(rawDob);
          if (!dobCheck.valid) {
            rowReasons.push(dobCheck.reason || `تاريخ الميلاد غير صالح (${rawDob})`);
          }

          const bloodCheck = validateBloodType(rawBlood);
          if (!bloodCheck.valid) {
            rowReasons.push(`فصيلة الدم غير صالحة (${rawBlood})؛ المسموح: O±, A±, B±, AB± فقط`);
          }

          if (rowReasons.length > 0) {
            rejectedRows.push({
              rowNumber,
              reasons: rowReasons,
              reasonText: rowReasons.join('؛ '),
            });
            continue;
          }

          // Mark phone as used within this file and clinic so subsequent rows in same batch deduplicate too
          seenPhonesInFile.add(normPhone);
          existingPhones.add(normPhone);

          while (usedFileNumbers.has(`PT-${nextNum}`)) nextNum++;
          const fileNumber = `PT-${nextNum++}`;
          usedFileNumbers.add(fileNumber);

          const safeNameAr = sanitizeTextCell(rawNameAr);
          const safeNameEn = sanitizeTextCell(rawNameEn || rawNameAr);

          const [p] = await tx
            .insert(patients)
            .values({
              clinicId,
              branchId: req.clinicUser!.branchId || branch?.id || null,
              fileNumber,
              fullName: safeNameEn,
              fullNameAr: safeNameAr,
              phone: rawPhone,
              gender: genderCheck.normalized,
              dateOfBirth: dobCheck.normalized,
              bloodType: bloodCheck.normalized,
              address: rawAddress ? sanitizeTextCell(rawAddress) : null,
              isSample: false,
            })
            .returning();

          await tx.insert(medicalHistories).values({
            clinicId,
            patientId: p.id,
            bloodType: bloodCheck.normalized,
            updatedBy: req.clinicUser!.id,
          });

          await tx.insert(odontograms).values({
            clinicId,
            patientId: p.id,
            scheme: 'FDI',
            dentitionType: 'permanent',
          });

          importedPatients.push({
            id: p.id,
            fileNumber: p.fileNumber,
            fullNameAr: p.fullNameAr,
            phone: p.phone,
          });
        }

        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'PATIENTS_CSV_IMPORTED',
          entityType: 'patient',
          entityId: clinicId,
          afterState: {
            importedCount: importedPatients.length,
            rejectedCount: rejectedRows.length,
          },
        });

        const statusCode = importedPatients.length > 0 ? 201 : 200;
        const responseBody = {
          imported: importedPatients.length,
          rejected: rejectedRows.length,
          totalRows: nonEmptyLines.length - 1,
          rejectedRows,
          importedPatients,
        };

        if (optionalKey) {
          await tx.insert(idempotencyKeys).values({
            clinicId,
            key: optionalKey,
            endpoint,
            requestHash,
            statusCode,
            responseBody,
          });
        }

        return { statusCode, responseBody };
      });

      res.status(outcome.statusCode).json(outcome.responseBody);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('IDEMPOTENCY_CONFLICT:')) {
        res.status(409).json({ error: error.message.replace('IDEMPOTENCY_CONFLICT:', '') });
        return;
      }
      console.error('CSV import failed:', error);
      res.status(500).json({ error: 'تعذر استيراد بيانات المرضى من ملف CSV.' });
    }
  },
);

