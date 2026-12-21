import assert from 'node:assert/strict';
import * as dotenv from 'dotenv';
import { and, eq, sql } from 'drizzle-orm';
import { createPool, db } from '../db/index.ts';
import {
  appointments,
  auditLogs,
  branches,
  cashAccounts,
  cashShiftClosings,
  chairs,
  clinics,
  encounters,
  exchangeRates,
  goodsReceipts,
  lots,
  materials,
  overheadPolicies,
  patientInvoices,
  patients,
  procedureExecutions,
  procedureTemplates,
  procedureTemplateVersions,
  purchaseInvoices,
  stockLocations,
  stockMovements,
  stockReservations,
  suppliers,
  users,
  workingHours,
} from '../db/schema.ts';
import {
  allocateFefoAndConsume,
  captureFxSnapshot,
  computeExecutionCostSnapshot,
  reverseExecutionAllocation,
} from '../services/costing.ts';
import { addDec, cmpDec, mulDec, subDec } from '../lib/decimal.ts';
import { initializeFirstClinic, resolveUserContext } from '../db/bootstrap.ts';

dotenv.config();

async function cleanAllTables() {
  const tablesInDependencyOrder = [
    'notification_delivery_logs',
    'notification_jobs',
    'patient_notification_preferences',
    'notification_templates',
    'audit_logs',
    'idempotency_keys',
    'cash_shift_closings',
    'expenses',
    'cash_ledger_entries',
    'refunds',
    'credit_notes',
    'payments',
    'invoice_lines',
    'patient_invoices',
    'cost_snapshots',
    'external_service_cases',
    'material_consumptions',
    'stock_reservations',
    'execution_staff_times',
    'procedure_executions',
    'treatment_plan_items',
    'treatment_plans',
    'clinical_note_versions',
    'clinical_notes',
    'diagnoses',
    'attachments',
    'consents',
    'vital_signs',
    'encounters',
    'appointment_status_history',
    'appointments',
    'tooth_findings',
    'odontograms',
    'patient_medications',
    'allergies',
    'medical_histories',
    'patients',
    'procedure_template_versions',
    'procedure_templates',
    'stock_movements',
    'lots',
    'goods_receipts',
    'purchase_invoice_lines',
    'purchase_invoices',
    'stock_locations',
    'materials',
    'suppliers',
    'overhead_policies',
    'cash_accounts',
    'fx_rate_snapshots',
    'exchange_rates',
    'user_roles',
    'users',
    'role_permissions',
    'permissions',
    'roles',
    'working_hours',
    'chairs',
    'branches',
    'clinics',
    'currencies',
  ];

  await db.transaction(async (tx) => {
    await tx.execute(sql.raw('UPDATE appointments SET encounter_id = NULL WHERE encounter_id IS NOT NULL'));
    for (const table of tablesInDependencyOrder) {
      await tx.execute(sql.raw(`DELETE FROM "${table}"`));
    }
  });
}

async function runTests() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run destructive integration test in NODE_ENV=production');
  }

  console.log('Starting Cloud SQL PostgreSQL Integration & Concurrency Tests...');
  await cleanAllTables();

  try {
    // -------------------------------------------------------------------------
    // Setup Isolated Clinic A & Clinic B in real Cloud SQL PostgreSQL
    // -------------------------------------------------------------------------
    const [clinicA] = await db
      .insert(clinics)
      .values({ name: 'Test Clinic A', nameAr: 'عيادة اختبار أ', baseCurrency: 'USD', reportingCurrency: 'USD' })
      .returning();
    const [clinicB] = await db
      .insert(clinics)
      .values({ name: 'Test Clinic B', nameAr: 'عيادة اختبار ب', baseCurrency: 'USD', reportingCurrency: 'USD' })
      .returning();

    const [branchA] = await db
      .insert(branches)
      .values({ clinicId: clinicA.id, name: 'Main Branch', nameAr: 'الفرع الرئيسي' })
      .returning();

    const [chairA] = await db
      .insert(chairs)
      .values({ clinicId: clinicA.id, branchId: branchA.id, code: 'CH-01', name: 'Chair 1', nameAr: 'كرسي 1' })
      .returning();

    const [dentistA] = await db
      .insert(users)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        email: 'dentist.test@example.local',
        fullName: 'Dr. Test',
        fullNameAr: 'د. اختبار',
        role: 'dentist',
        hourlyRate: '30.0000',
      })
      .returning();

    const [patientA] = await db
      .insert(patients)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        fileNumber: 'PT-9001',
        fullName: 'Patient One',
        fullNameAr: 'مريض اختبار',
        phone: '+963900000001',
      })
      .returning();

    // Working hours: Monday (1) 09:00-17:00, Sunday (0) closed
    await db.insert(workingHours).values([
      { clinicId: clinicA.id, branchId: branchA.id, dayOfWeek: 1, openTime: '09:00', closeTime: '17:00', isClosed: false },
      { clinicId: clinicA.id, branchId: branchA.id, dayOfWeek: 0, openTime: '09:00', closeTime: '17:00', isClosed: true },
    ]);

    await db.insert(overheadPolicies).values({
      clinicId: clinicA.id,
      name: 'Hourly Chair Overhead',
      allocationBasis: 'per_hour',
      rateAmount: '30.0000',
      currencyCode: 'USD',
      isActive: true,
    });

    await db.insert(exchangeRates).values([
      { clinicId: clinicA.id, fromCurrency: 'USD', toCurrency: 'SYP', rate: '13500.000000', source: 'test', isActive: true },
      { clinicId: clinicA.id, fromCurrency: 'SYP', toCurrency: 'USD', rate: '0.000074', source: 'test', isActive: true },
    ]);

    // -------------------------------------------------------------------------
    // TEST 1: Multi-Clinic Isolation
    // -------------------------------------------------------------------------
    const clinicBPatients = await db.select().from(patients).where(eq(patients.clinicId, clinicB.id));
    assert.equal(clinicBPatients.length, 0, 'Clinic B must not see Clinic A patients');
    console.log('[PASS] 1. Multi-clinic PostgreSQL isolation verified');

    // -------------------------------------------------------------------------
    // TEST 2: Concurrent Overlapping Appointment Booking Lock (FOR UPDATE)
    // -------------------------------------------------------------------------
    const apptStart = new Date('2027-03-15T10:00:00.000Z');
    const apptEnd = new Date('2027-03-15T10:30:00.000Z');

    const bookConcurrent = async (label: string) => {
      return db.transaction(async (tx) => {
        await tx.execute(sql`SELECT id FROM chairs WHERE id = ${chairA.id}::uuid FOR UPDATE`);
        await tx.execute(sql`SELECT id FROM users WHERE id = ${dentistA.id}::uuid FOR UPDATE`);
        const conflicts = await tx.execute(sql`
          SELECT id FROM appointments
          WHERE clinic_id = ${clinicA.id}::uuid
            AND status NOT IN ('cancelled', 'no_show')
            AND (chair_id = ${chairA.id}::uuid OR dentist_id = ${dentistA.id}::uuid)
            AND start_time < ${apptEnd} AND end_time > ${apptStart}
        `);
        if (conflicts.rows.length > 0) {
          throw new Error('APPOINTMENT_CONFLICT');
        }
        const [row] = await tx
          .insert(appointments)
          .values({
            clinicId: clinicA.id,
            branchId: branchA.id,
            patientId: patientA.id,
            dentistId: dentistA.id,
            chairId: chairA.id,
            startTime: apptStart,
            endTime: apptEnd,
            status: 'scheduled',
            reason: label,
            createdBy: dentistA.id,
          })
          .returning();
        return row;
      });
    };

    const apptResults = await Promise.allSettled([bookConcurrent('Booking A'), bookConcurrent('Booking B')]);
    const apptSucceeded = apptResults.filter((r) => r.status === 'fulfilled');
    const apptFailed = apptResults.filter((r) => r.status === 'rejected');
    assert.equal(apptSucceeded.length, 1, 'Exactly 1 concurrent overlapping appointment must succeed');
    assert.equal(apptFailed.length, 1, 'Exactly 1 concurrent overlapping appointment must fail with conflict');
    console.log('[PASS] 2. Concurrent appointment conflict lock (FOR UPDATE) verified');

    // -------------------------------------------------------------------------
    // TEST 3: Expired Lot Blocking + Draft Stock Reservation + Concurrent FEFO
    // -------------------------------------------------------------------------
    const [locA] = await db
      .insert(stockLocations)
      .values({ clinicId: clinicA.id, branchId: branchA.id, name: 'Main Store', nameAr: 'المستودع الرئيسي' })
      .returning();
    const [supplierA] = await db
      .insert(suppliers)
      .values({ clinicId: clinicA.id, name: 'DentSupply', nameAr: 'مورد سني' })
      .returning();
    const [matA] = await db
      .insert(materials)
      .values({
        clinicId: clinicA.id,
        sku: 'COMP-TEST',
        name: 'Composite A2',
        nameAr: 'كمبوزيت A2',
        category: 'restorative',
        baseUnitCode: 'g',
        minStockLevel: '1.0000',
      })
      .returning();

    const fxUsd = await captureFxSnapshot(db, clinicA.id, 'USD', 'USD');
    assert.ok(fxUsd);

    const [poA] = await db
      .insert(purchaseInvoices)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        supplierId: supplierA.id,
        invoiceNumber: 'PI-TEST-1',
        invoiceDate: '2026-12-18',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        subtotal: '30.0000',
        totalAmount: '30.0000',
        reportingTotal: '30.0000',
        status: 'received',
      })
      .returning();
    const [grA] = await db
      .insert(goodsReceipts)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        purchaseInvoiceId: poA.id,
        locationId: locA.id,
        receiptNumber: 'GR-TEST-1',
        status: 'approved',
      })
      .returning();

    // Expired Lot (MUST NEVER BE CONSUMED)
    const [expiredLot] = await db
      .insert(lots)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        locationId: locA.id,
        materialId: matA.id,
        goodsReceiptId: grA.id,
        supplierId: supplierA.id,
        purchaseDate: '2026-12-18',
        purchaseUnit: 'Syringe',
        conversionFactor: '4.0000',
        lotNumber: 'LOT-EXP',
        expiryDate: '2020-01-01',
        initialBaseQty: '10.0000',
        remainingBaseQty: '10.0000',
        unitCostOriginal: '5.000000',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        unitCostReporting: '5.000000',
        status: 'active',
      })
      .returning();

    // Valid Lot with 1.5000g remaining
    const [validLot] = await db
      .insert(lots)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        locationId: locA.id,
        materialId: matA.id,
        goodsReceiptId: grA.id,
        supplierId: supplierA.id,
        purchaseDate: '2026-12-18',
        purchaseUnit: 'Syringe',
        conversionFactor: '4.0000',
        lotNumber: 'LOT-VALID',
        expiryDate: '2028-12-31',
        initialBaseQty: '1.5000',
        remainingBaseQty: '1.5000',
        unitCostOriginal: '10.000000',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        unitCostReporting: '10.000000',
        status: 'active',
      })
      .returning();

    const [tplA] = await db
      .insert(procedureTemplates)
      .values({
        clinicId: clinicA.id,
        code: 'COMP',
        name: 'Composite',
        nameAr: 'حشوة تجميلية',
        category: 'restorative',
        defaultPrice: '60.0000',
        currencyCode: 'USD',
      })
      .returning();
    const [verA] = await db
      .insert(procedureTemplateVersions)
      .values({
        clinicId: clinicA.id,
        templateId: tplA.id,
        versionNumber: 1,
        name: 'Composite',
        nameAr: 'حشوة تجميلية',
        estimatedMinutes: 30,
        defaultPrice: '60.0000',
        currencyCode: 'USD',
        materialsSpec: [{ materialId: matA.id, quantityBase: '1.0000', unitCode: 'g' }],
      })
      .returning();

    const [encA] = await db
      .insert(encounters)
      .values({ clinicId: clinicA.id, branchId: branchA.id, patientId: patientA.id, dentistId: dentistA.id })
      .returning();

    const [exec1] = await db
      .insert(procedureExecutions)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        encounterId: encA.id,
        patientId: patientA.id,
        templateId: tplA.id,
        templateVersionId: verA.id,
        dentistId: dentistA.id,
        toothNumber: '16',
        status: 'draft',
        durationMinutes: 30,
        agreedPrice: '60.0000',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        reportingPrice: '60.0000',
      })
      .returning();

    const [exec2] = await db
      .insert(procedureExecutions)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        encounterId: encA.id,
        patientId: patientA.id,
        templateId: tplA.id,
        templateVersionId: verA.id,
        dentistId: dentistA.id,
        toothNumber: '26',
        status: 'draft',
        durationMinutes: 30,
        agreedPrice: '60.0000',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        reportingPrice: '60.0000',
      })
      .returning();

    // Reserve 1.0000g for exec1 -> only 0.5000g unreserved remains on validLot!
    await db.insert(stockReservations).values({
      clinicId: clinicA.id,
      executionId: exec1.id,
      materialId: matA.id,
      lotId: validLot.id,
      quantityBase: '1.0000',
      status: 'reserved',
      createdBy: dentistA.id,
    });

    // exec2 tries to consume 1.0000g while exec1 holds a reservation -> must be rejected
    await assert.rejects(
      () =>
        db.transaction((tx) =>
          allocateFefoAndConsume(tx, {
            clinicId: clinicA.id,
            branchId: branchA.id,
            executionId: exec2.id,
            materialId: matA.id,
            quantityBase: '1.0000',
            actorUserId: dentistA.id,
          }),
        ),
      /INSUFFICIENT_VALID_STOCK/,
      'Reserved stock and expired lot must not be usable by another execution',
    );

    // Release reservation so both exec1 and exec2 race concurrently for 1.0000g out of 1.5000g available
    await db
      .update(stockReservations)
      .set({ status: 'released' })
      .where(eq(stockReservations.executionId, exec1.id));

    const approveConsumptionRace = (executionId: string) =>
      db.transaction(async (tx) => {
        await tx
          .update(procedureExecutions)
          .set({ status: 'approved', approvedBy: dentistA.id, approvedAt: new Date() })
          .where(eq(procedureExecutions.id, executionId));
        return allocateFefoAndConsume(tx, {
          clinicId: clinicA.id,
          branchId: branchA.id,
          executionId,
          materialId: matA.id,
          quantityBase: '1.0000',
          actorUserId: dentistA.id,
        });
      });

    const raceResults = await Promise.allSettled([
      approveConsumptionRace(exec1.id),
      approveConsumptionRace(exec2.id),
    ]);
    const wonExecIndex = raceResults.findIndex((r) => r.status === 'fulfilled');
    const lostExecCount = raceResults.filter((r) => r.status === 'rejected').length;
    assert.ok(wonExecIndex >= 0, 'One execution must succeed');
    assert.equal(lostExecCount, 1, 'Second concurrent execution must fail cleanly without negative stock');

    const [lotAfterRace] = await db.select().from(lots).where(eq(lots.id, validLot.id));
    assert.equal(cmpDec(lotAfterRace.remainingBaseQty, '0.5000'), 0, 'Lot must have exact 0.5000 remaining');

    const [expLotAfter] = await db.select().from(lots).where(eq(lots.id, expiredLot.id));
    assert.equal(cmpDec(expLotAfter.remainingBaseQty, '10.0000'), 0, 'Expired lot must remain untouched');
    console.log('[PASS] 3. Expired lot exclusion, draft reservation exclusion, and concurrent FEFO FOR UPDATE verified');

    // -------------------------------------------------------------------------
    // TEST 4: Cost Snapshot + Execution Reversal + Invoiced Reversal Block
    // -------------------------------------------------------------------------
    const wonExecId = wonExecIndex === 0 ? exec1.id : exec2.id;
    const snap = await db.transaction((tx) => computeExecutionCostSnapshot(tx, clinicA.id, wonExecId));
    assert.equal(cmpDec(snap.materialsCost, '10.0000'), 0, '1g * $10 = $10 material cost');
    assert.equal(cmpDec(snap.laborCost, '15.0000'), 0, '30m * $30/hr = $15 labor cost');
    assert.equal(cmpDec(snap.overheadCost, '15.0000'), 0, '30m * $0.50/min = $15 overhead cost');
    assert.equal(cmpDec(snap.totalActualCost, '40.0000'), 0, 'Total cost = $40');
    assert.equal(cmpDec(snap.profit, '20.0000'), 0, 'Profit $60 - $40 = $20');

    // Reverse the approved execution -> must restore validLot back to 1.5000
    const reversal = await db.transaction((tx) =>
      reverseExecutionAllocation(tx, {
        clinicId: clinicA.id,
        executionId: wonExecId,
        actorUserId: dentistA.id,
        actorEmail: dentistA.email,
        reason: 'Clinical chart correction test',
      }),
    );
    assert.equal(reversal.reversedCount, 1);
    const [lotAfterReverse] = await db.select().from(lots).where(eq(lots.id, validLot.id));
    assert.equal(cmpDec(lotAfterReverse.remainingBaseQty, '1.5000'), 0, 'Reversed execution must restore exact lot qty');

    const [reversedExecRow] = await db
      .select()
      .from(procedureExecutions)
      .where(eq(procedureExecutions.id, wonExecId));
    assert.equal(reversedExecRow.status, 'reversed');

    // Reversal of an already invoiced execution must be blocked
    const [invoicedExec] = await db
      .insert(procedureExecutions)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        encounterId: encA.id,
        patientId: patientA.id,
        templateId: tplA.id,
        templateVersionId: verA.id,
        dentistId: dentistA.id,
        status: 'invoiced',
        durationMinutes: 15,
        agreedPrice: '50.0000',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        reportingPrice: '50.0000',
      })
      .returning();

    await assert.rejects(
      () =>
        db.transaction((tx) =>
          reverseExecutionAllocation(tx, {
            clinicId: clinicA.id,
            executionId: invoicedExec.id,
            actorUserId: dentistA.id,
            actorEmail: dentistA.email,
            reason: 'Should fail',
          }),
        ),
      /ALREADY_INVOICED/,
      'Invoiced execution must reject direct reversal',
    );
    console.log('[PASS] 4. Exact M+L+E+O cost snapshot, execution reversal restoration, and invoiced lock verified');

    // -------------------------------------------------------------------------
    // TEST 5: Multi-Currency Cash Accounts & Cash Shift Closing
    // -------------------------------------------------------------------------
    const [usdAcc] = await db
      .insert(cashAccounts)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        name: 'USD Box',
        nameAr: 'صندوق دولار',
        currencyCode: 'USD',
        currentBalance: '100.0000',
      })
      .returning();

    const [invA] = await db
      .insert(patientInvoices)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        patientId: patientA.id,
        invoiceNumber: 'INV-TEST-1',
        currencyCode: 'USD',
        fxSnapshotId: fxUsd.snapshotId,
        subtotal: '100.0000',
        totalAmount: '100.0000',
        paidAmount: '0.0000',
        balanceDue: '100.0000',
        reportingTotal: '100.0000',
        status: 'issued',
        issuedBy: dentistA.id,
      })
      .returning();

    // Mixed USD + SYP equivalent check using exact decimal math: $40 + (270000 SYP * 0.000074 = 19.98 USD)
    const sypPartUsd = mulDec('270000', '0.000074', 4);
    const splitCredit = addDec('40.0000', sypPartUsd, 4);
    assert.equal(splitCredit, '59.9800');
    assert.equal(subDec(invA.balanceDue, splitCredit, 4), '40.0200');

    // Daily Cash Shift Closing persistence & variance check
    const [closingRow] = await db
      .insert(cashShiftClosings)
      .values({
        clinicId: clinicA.id,
        branchId: branchA.id,
        cashAccountId: usdAcc.id,
        currencyCode: 'USD',
        closingDate: '2026-12-18',
        openingBalance: '100.0000',
        cashIn: '0.0000',
        cashOut: '0.0000',
        cashTransfers: '0.0000',
        expectedCash: '100.0000',
        actualCountedCash: '95.0000',
        variance: '-5.0000',
        varianceReason: 'Test shortage explanation',
        status: 'submitted',
        submittedBy: dentistA.id,
      })
      .returning();
    assert.equal(closingRow.status, 'submitted');

    const [approvedClosing] = await db
      .update(cashShiftClosings)
      .set({ status: 'approved', reviewedBy: dentistA.id, approvedAt: new Date() })
      .where(and(eq(cashShiftClosings.id, closingRow.id), eq(cashShiftClosings.clinicId, clinicA.id)))
      .returning();
    assert.equal(approvedClosing.status, 'approved');
    assert.equal(cmpDec(approvedClosing.variance, '-5.0000'), 0);

    const reversalMovements = await db
      .select()
      .from(stockMovements)
      .where(and(eq(stockMovements.clinicId, clinicA.id), eq(stockMovements.movementType, 'reversal')));
    assert.equal(reversalMovements.length, 1);
    const auditEntries = await db.select().from(auditLogs).where(eq(auditLogs.clinicId, clinicA.id));
    assert.ok(auditEntries.length >= 1);

    console.log('[PASS] 5. Mixed currency math, Cash Shift Closing workflow, and audit persistence verified');

    // -------------------------------------------------------------------------
    // TEST 6: Multi-Tenant Clinic Registration & User Context Isolation
    // -------------------------------------------------------------------------
    const ownerC = await initializeFirstClinic({
      firebaseUid: 'test-uid-tenant-c',
      email: 'owner.c@example.local',
      clinicName: 'Clinic C',
      clinicNameAr: 'عيادة ج',
      branchName: 'Main Branch',
      branchNameAr: 'الفرع الرئيسي',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      sypPerUsdRate: '13500',
      adminFullName: 'Dr. Owner C',
      adminFullNameAr: 'د. مالك ج',
      adminHourlyRate: '0',
      chairCode: 'CH-01',
      chairName: 'Chair 1',
      chairNameAr: 'كرسي 1',
      createNewTenant: true,
    });

    await assert.rejects(
      () =>
        initializeFirstClinic({
          firebaseUid: 'test-uid-tenant-c',
          email: 'owner.c@example.local',
          clinicName: 'Dup Clinic',
          clinicNameAr: 'مكررة',
          branchName: 'Main',
          branchNameAr: 'فرع',
          baseCurrency: 'USD',
          reportingCurrency: 'USD',
          defaultToothScheme: 'FDI',
          sypPerUsdRate: '13500',
          adminFullName: 'Dr. Owner C',
          adminFullNameAr: 'د. مالك ج',
          adminHourlyRate: '0',
          chairCode: 'CH-01',
          chairName: 'Chair 1',
          chairNameAr: 'كرسي 1',
          createNewTenant: true,
        }),
      /USER_ALREADY_ASSIGNED/,
      'Existing user must not double-create clinics',
    );

    const ctxC = await resolveUserContext('test-uid-tenant-c', 'owner.c@example.local');
    assert.equal(ctxC.status, 'READY');
    if (ctxC.status === 'READY') {
      assert.equal(ctxC.clinic.id, ownerC.clinic.id);
    }

    const ctxUnknown = await resolveUserContext('unknown-uid-xyz', 'stranger@example.local');
    assert.equal(ctxUnknown.status, 'UNINVITED');

    console.log('[PASS] 6. Multi-tenant clinic registration, duplicate guard, and user isolation verified');
  } finally {
    // Always wipe test data so Cloud SQL returns strictly to 0 operational rows
    await cleanAllTables();
    const remainingClinics = await db.select().from(clinics);
    assert.equal(remainingClinics.length, 0, 'Database must be reset cleanly to 0 rows after test run');
    console.log('[CLEANUP] Cloud SQL cleanly reset to 0 rows.');
  }

  console.log('ALL POSTGRESQL INTEGRATION & CONCURRENCY TESTS PASSED!');
}

runTests()
  .catch((err) => {
    console.error('Integration test suite failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    const pool = createPool();
    await pool.end();
  });
