import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, sqlite, withTx } from '../db/index.ts';
import {
  branches,
  cashAccounts,
  chairs,
  clinics,
  exchangeRates,
  fxRateSnapshots,
  lots,
  materials,
  overheadPolicies,
  patients,
  procedureTemplates,
  procedureTemplateVersions,
  stockLocations,
  users,
  workingHours,
} from '../db/schema.ts';
import { ensureStaticDictionaries } from '../db/bootstrap.ts';
import { ensurePatientFtsTable } from '../db/migrate.ts';
import { hashPassword } from '../lib/local-auth.ts';
import { appendAuditLog } from '../lib/audit.ts';
import { divDec } from '../lib/decimal.ts';

export const QA_TEST_CLINIC_ID = 'qa-test-clinic-isolated';
export const QA_TEST_BRANCH_ID = 'qa-test-branch-main';
export const QA_TEST_CHAIR_ID = 'qa-test-chair-1';
export const QA_TEST_LOC_ID = 'qa-test-loc-main';

export const QA_MANAGER_USERNAME = 'qa_manager';
export const QA_MANAGER_EMAIL = 'qa-test-manager@test.local';
export const QA_RECEPTION_USERNAME = 'qa_reception';
export const QA_RECEPTION_EMAIL = 'qa-test-reception@test.local';

/**
 * Preview-only guard: unconditionally disabled when NODE_ENV === 'production'.
 * No environment variable override is permitted in production deployments.
 */
export function isQaTestClinicEnabled(): boolean {
  return process.env.NODE_ENV !== 'production';
}

/**
 * Identifies any user belonging to the isolated QA TEST clinic or using a reserved QA username.
 */
export function isQaTestAccount(user: {
  username?: string | null;
  clinicId?: string | null;
}): boolean {
  const username = (user.username ?? '').trim().toLowerCase();
  return (
    user.clinicId === QA_TEST_CLINIC_ID ||
    username === QA_MANAGER_USERNAME ||
    username === QA_RECEPTION_USERNAME
  );
}

export async function getQaTestClinicStatus(): Promise<{
  enabled: boolean;
  exists: boolean;
  clinicId: string;
  managerUsername: string;
  receptionUsername: string;
}> {
  const enabled = isQaTestClinicEnabled();
  if (!enabled) {
    return {
      enabled: false,
      exists: false,
      clinicId: QA_TEST_CLINIC_ID,
      managerUsername: QA_MANAGER_USERNAME,
      receptionUsername: QA_RECEPTION_USERNAME,
    };
  }
  const [row] = await db
    .select({ id: clinics.id })
    .from(clinics)
    .where(eq(clinics.id, QA_TEST_CLINIC_ID))
    .limit(1);
  return {
    enabled: true,
    exists: Boolean(row),
    clinicId: QA_TEST_CLINIC_ID,
    managerUsername: QA_MANAGER_USERNAME,
    receptionUsername: QA_RECEPTION_USERNAME,
  };
}

/**
 * Removes ONLY rows strictly scoped to `qa-test-clinic-isolated`.
 * Physically cannot modify, wipe, or touch any real clinic record.
 */
export function purgeOnlyQaTestClinicRows(): void {
  const cid = QA_TEST_CLINIC_ID;
  if (cid !== 'qa-test-clinic-isolated') {
    throw new Error('QA_ISOLATION_GUARD_VIOLATION');
  }

  // Ensure patients_fts exists before purging patients to prevent SqliteError: no such table: main.patients_fts
  const hasFtsTable = sqlite
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'")
    .get();
  if (!hasFtsTable) {
    ensurePatientFtsTable(sqlite);
  }

  // Delete in strict reverse-FK order, parameterized strictly with clinic_id = 'qa-test-clinic-isolated'
  const tablesInOrder = [
    'cost_estimate_items',
    'cost_estimates',
    'cost_estimator_settings',
    'cost_estimate_templates',
    'price_book_items',
    'notification_delivery_logs',
    'notification_jobs',
    'patient_notification_preferences',
    'notification_templates',
    'cash_ledger_entries',
    'refunds',
    'credit_notes',
    'payments',
    'invoice_lines',
    'patient_invoices',
    'cash_shift_closings',
    'expenses',
    'cash_accounts',
    'cost_snapshots',
    'material_consumptions',
    'execution_staff_times',
    'external_service_cases',
    'stock_reservations',
    'stock_movements',
    'lots',
    'goods_receipts',
    'purchase_invoice_lines',
    'purchase_invoices',
    'suppliers',
    'materials',
    'stock_locations',
    'procedure_executions',
    'treatment_plan_items',
    'treatment_plans',
    'procedure_template_versions',
    'procedure_templates',
    'clinical_note_versions',
    'clinical_notes',
    'diagnoses',
    'vital_signs',
    'tooth_history_events',
    'tooth_findings',
    'odontograms',
    'consents',
    'prescriptions',
    'attachments',
    'encounters',
    'appointment_status_history',
    'appointments',
    'allergies',
    'patient_medications',
    'medical_history_versions',
    'medical_histories',
    'patients_fts',
    'patients',
    'fx_rate_snapshots',
    'exchange_rates',
    'overhead_policies',
    'idempotency_keys',
    'audit_logs',
    'local_sessions',
    'user_roles',
    'users',
    'working_hours',
    'chairs',
    'branches',
    'clinics',
  ];

  sqlite.prepare('PRAGMA defer_foreign_keys=ON').run();
  for (const tbl of tablesInOrder) {
    if (tbl === 'clinics') {
      sqlite.prepare('DELETE FROM clinics WHERE id = ?').run(cid);
    } else if (tbl === 'cost_estimate_items') {
      sqlite
        .prepare('DELETE FROM cost_estimate_items WHERE estimate_id IN (SELECT id FROM cost_estimates WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'local_sessions') {
      sqlite
        .prepare('DELETE FROM local_sessions WHERE user_id IN (SELECT id FROM users WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'user_roles') {
      sqlite
        .prepare('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'purchase_invoice_lines') {
      sqlite
        .prepare('DELETE FROM purchase_invoice_lines WHERE purchase_invoice_id IN (SELECT id FROM purchase_invoices WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'notification_delivery_logs') {
      sqlite
        .prepare('DELETE FROM notification_delivery_logs WHERE job_id IN (SELECT id FROM notification_jobs WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'cost_snapshots') {
      sqlite
        .prepare('DELETE FROM cost_snapshots WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'material_consumptions') {
      sqlite
        .prepare('DELETE FROM material_consumptions WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'execution_staff_times') {
      sqlite
        .prepare('DELETE FROM execution_staff_times WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'external_service_cases') {
      sqlite
        .prepare('DELETE FROM external_service_cases WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'stock_reservations') {
      sqlite
        .prepare('DELETE FROM stock_reservations WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'invoice_lines') {
      sqlite
        .prepare('DELETE FROM invoice_lines WHERE invoice_id IN (SELECT id FROM patient_invoices WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'treatment_plan_items') {
      sqlite
        .prepare('DELETE FROM treatment_plan_items WHERE plan_id IN (SELECT id FROM treatment_plans WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'clinical_note_versions') {
      sqlite
        .prepare('DELETE FROM clinical_note_versions WHERE clinical_note_id IN (SELECT id FROM clinical_notes WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'diagnoses') {
      sqlite
        .prepare('DELETE FROM diagnoses WHERE encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'vital_signs') {
      sqlite
        .prepare('DELETE FROM vital_signs WHERE encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'appointment_status_history') {
      sqlite
        .prepare('DELETE FROM appointment_status_history WHERE appointment_id IN (SELECT id FROM appointments WHERE clinic_id = ?)')
        .run(cid);
    } else if (tbl === 'medical_history_versions') {
      sqlite
        .prepare('DELETE FROM medical_history_versions WHERE patient_id IN (SELECT id FROM patients WHERE clinic_id = ?)')
        .run(cid);
    } else {
      const hasTable = sqlite
        .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
        .get(tbl);
      if (hasTable) {
        if (tbl === 'patients') {
          // Double-guard: if patients_fts is still missing, remove dangling triggers before deleting
          const ftsAvailable = sqlite
            .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'")
            .get();
          if (!ftsAvailable) {
            sqlite.exec(`
              DROP TRIGGER IF EXISTS patients_ai;
              DROP TRIGGER IF EXISTS patients_ad;
              DROP TRIGGER IF EXISTS patients_au;
            `);
          }
        }
        sqlite.prepare(`DELETE FROM ${tbl} WHERE clinic_id = ?`).run(cid);
      }
    }
  }
}

export interface ProvisionQaResult {
  clinicId: string;
  clinicNameAr: string;
  ephemeralPassword: string;
  manager: { username: string; email: string; role: string; fullNameAr: string };
  receptionist: { username: string; email: string; role: string; fullNameAr: string };
}

/**
 * Creates or resets the strictly isolated preview-only QA TEST clinic with
 * manager (`clinic_admin`) and receptionist (`receptionist`) TEST accounts.
 * Generates a fresh random ephemeral password each run — zero hardcoded secrets.
 */
export async function provisionOrResetQaTestClinic(): Promise<ProvisionQaResult> {
  if (!isQaTestClinicEnabled()) {
    throw new Error('QA_TEST_CLINIC_DISABLED');
  }

  // Pre-guard: Ensure patients_fts exists or triggers are cleaned before transaction
  const hasFts = sqlite
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'")
    .get();
  if (!hasFts) {
    ensurePatientFtsTable(sqlite);
  }

  const ephemeralPassword = `QA-${crypto.randomBytes(6).toString('base64url')}9!`;
  const passwordHash = hashPassword(ephemeralPassword);

  return withTx(async (tx) => {
    purgeOnlyQaTestClinicRows();
    await ensureStaticDictionaries(tx);

    await tx.insert(clinics).values({
      id: QA_TEST_CLINIC_ID,
      name: 'QA TEST Clinic (Isolated)',
      nameAr: 'عيادة اختبار الجودة [TEST معزولة]',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      phone: '+965 0000 0000',
      address: 'Local QA Isolated Environment',
      addressAr: 'بيئة اختبار جودة محلية معزولة',
    });

    await tx.insert(branches).values({
      id: QA_TEST_BRANCH_ID,
      clinicId: QA_TEST_CLINIC_ID,
      name: 'TEST Main Branch',
      nameAr: 'الفرع الرئيسي [TEST]',
    });

    await tx.insert(chairs).values({
      id: QA_TEST_CHAIR_ID,
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      code: 'TEST-CH-1',
      name: 'TEST Chair 1',
      nameAr: 'كرسي الاختبار 1',
    });

    await tx.insert(workingHours).values(
      [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        clinicId: QA_TEST_CLINIC_ID,
        branchId: QA_TEST_BRANCH_ID,
        dayOfWeek,
        openTime: '08:00',
        closeTime: '22:00',
        isClosed: false,
      })),
    );

    const [managerUser] = await tx
      .insert(users)
      .values({
        clinicId: QA_TEST_CLINIC_ID,
        branchId: QA_TEST_BRANCH_ID,
        username: QA_MANAGER_USERNAME,
        email: QA_MANAGER_EMAIL,
        passwordHash,
        fullName: 'QA Test Manager [TEST]',
        fullNameAr: 'مدير اختبار الجودة [TEST]',
        role: 'clinic_admin',
        hourlyRate: '20.0000',
        hourlyRateCurrency: 'USD',
        isActive: true,
        preferences: { odontogramMode: '3d', toothScheme: 'FDI', theme: 'light', fontScale: 'normal' },
      })
      .returning();

    await tx.insert(users).values({
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      username: QA_RECEPTION_USERNAME,
      email: QA_RECEPTION_EMAIL,
      passwordHash,
      fullName: 'QA Test Receptionist [TEST]',
      fullNameAr: 'استقبال اختبار الجودة [TEST]',
      role: 'receptionist',
      hourlyRate: '0.0000',
      hourlyRateCurrency: 'USD',
      isActive: true,
      preferences: { odontogramMode: '3d', toothScheme: 'FDI', theme: 'light', fontScale: 'normal' },
    });

    const sypToUsd = divDec('1', '15000', 6);
    await tx.insert(exchangeRates).values([
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: 'USD', toCurrency: 'USD', rate: '1.000000', source: 'qa_test_base', createdBy: managerUser.id },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: 'SYP', toCurrency: 'SYP', rate: '1.000000', source: 'qa_test_base', createdBy: managerUser.id },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: 'USD', toCurrency: 'SYP', rate: '15000.000000', source: 'qa_test_base', createdBy: managerUser.id },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: 'SYP', toCurrency: 'USD', rate: sypToUsd, source: 'qa_test_base', createdBy: managerUser.id },
    ]);

    await tx.insert(fxRateSnapshots).values([
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: 'USD', toCurrency: 'USD', rate: '1.000000', source: 'qa_test_base' },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: 'SYP', toCurrency: 'USD', rate: sypToUsd, source: 'qa_test_base' },
    ]);

    await tx.insert(cashAccounts).values([
      { clinicId: QA_TEST_CLINIC_ID, branchId: QA_TEST_BRANCH_ID, name: 'TEST USD Cash Box', nameAr: 'صندوق الاختبار الرئيسي (USD)', accountType: 'cash', currencyCode: 'USD', currentBalance: '0.0000' },
      { clinicId: QA_TEST_CLINIC_ID, branchId: QA_TEST_BRANCH_ID, name: 'TEST SYP Reception Box', nameAr: 'صندوق الاختبار (SYP)', accountType: 'cash', currencyCode: 'SYP', currentBalance: '0.0000' },
    ]);

    await tx.insert(stockLocations).values({
      id: QA_TEST_LOC_ID,
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      name: 'TEST Dispensary',
      nameAr: 'مستودع الاختبار [TEST]',
    });

    await tx.insert(overheadPolicies).values({
      clinicId: QA_TEST_CLINIC_ID,
      name: 'TEST Overhead Policy',
      allocationBasis: 'per_hour',
      rateAmount: '0.0000',
      currencyCode: 'USD',
      isActive: true,
    });

    // Seed 1 TEST patient + 1 expired-only material + 1 linked template for FEFO/variance QA
    await tx.insert(patients).values({
      clinicId: QA_TEST_CLINIC_ID,
      fileNumber: 'TEST-1001',
      fullName: 'QA TEST Patient',
      fullNameAr: 'مريض اختبار الجودة [TEST]',
      phone: '+965 5000 1001',
      gender: 'male',
      // Isolated QA TEST clinic patient — keep visible in QA clinic reports/variance
      isSample: false,
    });

    const [testMat] = await tx
      .insert(materials)
      .values({
        clinicId: QA_TEST_CLINIC_ID,
        sku: 'TEST-COMP-EXP',
        name: 'TEST Composite (Expired Lot Only)',
        nameAr: 'كمبوزت اختبار [دفعة منتهية فقط]',
        category: 'consumable',
        baseUnitCode: 'g',
        minStockLevel: '1.0000',
      })
      .returning();

    await tx.insert(lots).values({
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      locationId: QA_TEST_LOC_ID,
      materialId: testMat.id,
      lotNumber: 'TEST-LOT-EXP',
      expiryDate: '2020-01-01',
      initialBaseQty: '10.0000',
      remainingBaseQty: '10.0000',
      unitCostOriginal: '5.0000',
      currencyCode: 'USD',
      unitCostReporting: '5.0000',
      status: 'active',
    });

    const [tpl] = await tx
      .insert(procedureTemplates)
      .values({
        clinicId: QA_TEST_CLINIC_ID,
        code: 'TEST-COMP',
        name: 'TEST Composite Filling',
        nameAr: 'حشوة كمبوزت [TEST]',
        category: 'restorative',
        defaultPrice: '55.0000',
        currencyCode: 'USD',
        currentVersionNumber: 1,
      })
      .returning();

    await tx.insert(procedureTemplateVersions).values({
      clinicId: QA_TEST_CLINIC_ID,
      templateId: tpl.id,
      versionNumber: 1,
      name: tpl.name,
      nameAr: tpl.nameAr,
      estimatedMinutes: 30,
      defaultPrice: '55.0000',
      currencyCode: 'USD',
      materialsSpec: [{ materialId: testMat.id, quantityBase: '1', unitCode: testMat.baseUnitCode }],
    });

    await appendAuditLog(tx, {
      clinicId: QA_TEST_CLINIC_ID,
      actorUserId: managerUser.id,
      actorEmail: managerUser.email,
      action: 'QA_TEST_CLINIC_RESET',
      entityType: 'clinic',
      entityId: QA_TEST_CLINIC_ID,
      afterState: { isolated: true, accounts: [QA_MANAGER_USERNAME, QA_RECEPTION_USERNAME] },
      reason: 'تهيئة عيادة اختبار الجودة المعزولة (بيئة معاينة محلية فقط)',
    });

    return {
      clinicId: QA_TEST_CLINIC_ID,
      clinicNameAr: 'عيادة اختبار الجودة [TEST معزولة]',
      ephemeralPassword,
      manager: {
        username: QA_MANAGER_USERNAME,
        email: QA_MANAGER_EMAIL,
        role: 'clinic_admin',
        fullNameAr: 'مدير اختبار الجودة [TEST]',
      },
      receptionist: {
        username: QA_RECEPTION_USERNAME,
        email: QA_RECEPTION_EMAIL,
        role: 'receptionist',
        fullNameAr: 'استقبال اختبار الجودة [TEST]',
      },
    };
  });
}
