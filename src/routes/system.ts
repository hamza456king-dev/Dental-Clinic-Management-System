import fs from 'fs';
import { Router } from 'express';
import { eq, sql } from 'drizzle-orm';
import { DB_PATH, db, isSqliteIntegrityOk, sqlite, withTx } from '../db/index.ts';
import {
  branches,
  chairs,
  clinics,
  medicalHistories,
  odontograms,
  patients,
} from '../db/schema.ts';
import { createDatabaseBackup, listBackups, restoreDatabaseFromBackup } from '../db/backup.ts';
import { verifyAuditChain, appendAuditLog } from '../lib/audit.ts';
import { seedFiveSamplePatients } from '../db/seed-local.ts';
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
    const dbSizeBytes = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
    const tableRow = sqlite
      .prepare("SELECT count(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .get() as { cnt: number };
    const patientRow = sqlite
      .prepare('SELECT count(*) AS cnt FROM patients WHERE clinic_id = ?')
      .get(clinicId) as { cnt: number };
    const auditRow = sqlite
      .prepare('SELECT count(*) AS cnt FROM audit_logs WHERE clinic_id = ?')
      .get(clinicId) as { cnt: number };
    const backups = await listBackups();
    const journalMode = (sqlite.pragma('journal_mode', { simple: true }) as string) || 'wal';

    res.json({
      mode: 'offline-local-sqlite',
      dbPath: 'data/clinic.db',
      dbSizeBytes,
      journalMode,
      integrityOk: isSqliteIntegrityOk(),
      tableCount: tableRow.cnt,
      patientCount: patientRow.cnt,
      auditLogCount: auditRow.cnt,
      backupCount: backups.length,
      lastBackupAt: backups[0]?.createdAt ?? null,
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
systemRouter.get('/system/backups', requirePermission('clinic:manage'), async (_req: AuthRequest, res) => {
  try {
    const backups = await listBackups();
    res.json({ backups });
  } catch (error) {
    console.error('List backups failed:', error);
    res.status(500).json({ error: 'Failed to list backups.' });
  }
});

systemRouter.post('/system/backups', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const record = await createDatabaseBackup('manual');
    await appendAuditLog(db, {
      clinicId: req.clinicId!,
      actorUserId: req.clinicUser!.id,
      actorEmail: req.clinicUser!.email,
      action: 'DATABASE_BACKUP_CREATED',
      entityType: 'backup',
      entityId: record.filename,
      afterState: record,
    });
    res.status(201).json({ backup: record });
  } catch (error) {
    console.error('Create backup failed:', error);
    res.status(500).json({ error: 'Failed to create local database backup.' });
  }
});

systemRouter.post(
  '/system/backups/:filename/restore',
  requirePermission('clinic:manage'),
  async (req: AuthRequest, res) => {
    try {
      const filename = String(req.params.filename);
      const result = await restoreDatabaseFromBackup(filename);
      res.json({ restored: true, ...result });
    } catch (error) {
      console.error('Restore backup failed:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Restore failed.' });
    }
  },
);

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
    const outcome = await seedFiveSamplePatients(clinicId, branch.id, chair.id, req.clinicUser!.id);
    res.json({ ok: true, ...outcome });
  } catch (error) {
    console.error('Sample seed failed:', error);
    res.status(500).json({ error: 'Failed to load sample patients.' });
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
      let patientHits: unknown[] = [];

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
            patientHits = sqlite
              .prepare(
                `SELECT p.id, p.file_number, p.full_name, p.full_name_ar, p.phone, p.blood_type
                 FROM patients_fts f
                 JOIN patients p ON p.id = f.patient_id
                 WHERE patients_fts MATCH ? AND p.clinic_id = ?
                 LIMIT 10`,
              )
              .all(sanitizedFts, clinicId);
          } catch {
            // fallback below if FTS query syntax rejected
          }
        }

        if (patientHits.length === 0) {
          patientHits = sqlite
            .prepare(
              `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
               FROM patients
               WHERE clinic_id = ?
                 AND (full_name_ar LIKE ? OR full_name LIKE ? OR phone LIKE ? OR file_number LIKE ?)
               LIMIT 10`,
            )
            .all(clinicId, like, like, like, like);
        }
      }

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
// 6. CSV PATIENT IMPORT
// ---------------------------------------------------------------------------
systemRouter.post(
  '/patients/import-csv',
  requirePermission('patients:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const { csvText } = req.body as { csvText: string };
      if (!csvText || typeof csvText !== 'string' || !csvText.trim()) {
        res.status(400).json({ error: 'CSV content is empty.' });
        return;
      }
      if (csvText.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'CSV file exceeds maximum allowed size (5 MB).' });
        return;
      }

      const parseCsvRow = (line: string): string[] => {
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
        return result;
      };

      const sanitizeTextCell = (val: string): string => {
        const trimmed = val.trim();
        if (/^[=@\t\r]/.test(trimmed)) return `'${trimmed}`;
        return trimmed;
      };

      const lines = csvText
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        res.status(400).json({ error: 'CSV must include header row and at least one patient row.' });
        return;
      }

      const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase());
      const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));
      const iNameAr = idx(['fullnamear', 'full_name_ar', 'name_ar', 'name', 'الاسم']);
      const iNameEn = idx(['fullname', 'full_name', 'name_en']);
      const iPhone = idx(['phone', 'mobile', 'tel', 'الهاتف']);
      const iGender = idx(['gender', 'sex', 'الجنس']);
      const iDob = idx(['dateofbirth', 'date_of_birth', 'dob', 'تاريخ_الميلاد']);
      const iBlood = idx(['bloodtype', 'blood_type', 'فصيلة_الدم']);
      const iAddress = idx(['address', 'العنوان']);

      if (iNameAr < 0 || iPhone < 0) {
        res.status(400).json({
          error: 'CSV must contain name/full_name_ar and phone columns.',
        });
        return;
      }

      const imported = await withTx(async (tx) => {
        const [branch] = await tx.select().from(branches).where(eq(branches.clinicId, clinicId)).limit(1);
        const countRes = await tx
          .select({ count: sql<number>`count(*)` })
          .from(patients)
          .where(eq(patients.clinicId, clinicId));
        let nextNum = 1001 + Number(countRes[0]?.count || 0);
        let added = 0;

        for (let r = 1; r < lines.length && r <= 500; r++) {
          const cols = parseCsvRow(lines[r]);
          const nameAr = sanitizeTextCell(cols[iNameAr] || '');
          const phone = (cols[iPhone] || '').trim().replace(/^=+|^@+/, '');
          if (!nameAr || !phone) continue;

          const fileNumber = `PT-${nextNum++}`;
          const [p] = await tx
            .insert(patients)
            .values({
              clinicId,
              branchId: req.clinicUser!.branchId || branch?.id || null,
              fileNumber,
              fullName: sanitizeTextCell((iNameEn >= 0 && cols[iNameEn]) || nameAr),
              fullNameAr: nameAr,
              phone,
              gender: (iGender >= 0 && cols[iGender]) || 'male',
              dateOfBirth: (iDob >= 0 && cols[iDob]) || null,
              bloodType: (iBlood >= 0 && cols[iBlood]) || null,
              address: iAddress >= 0 && cols[iAddress] ? sanitizeTextCell(cols[iAddress]) : null,
            })
            .returning();

          await tx.insert(medicalHistories).values({
            clinicId,
            patientId: p.id,
            bloodType: (iBlood >= 0 && cols[iBlood]) || null,
            updatedBy: req.clinicUser!.id,
          });

          await tx.insert(odontograms).values({
            clinicId,
            patientId: p.id,
            scheme: 'FDI',
            dentitionType: 'permanent',
          });

          added++;
        }

        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'PATIENTS_CSV_IMPORTED',
          entityType: 'patient',
          entityId: clinicId,
          afterState: { importedCount: added },
        });

        return added;
      });

      res.status(201).json({ imported });
    } catch (error) {
      console.error('CSV import failed:', error);
      res.status(500).json({ error: 'Failed to import CSV patients.' });
    }
  },
);
