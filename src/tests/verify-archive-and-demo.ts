import assert from 'node:assert/strict';
import fs from 'node:fs';
import dotenv from 'dotenv';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  branches,
  clinics,
  encounters,
  lots,
  materialConsumptions,
  materials,
  patients,
  procedureExecutions,
  procedureTemplates,
  procedureTemplateVersions,
  stockLocations,
  stockMovements,
  treatmentPlanItems,
  treatmentPlans,
  users,
} from '../db/schema.ts';
import {
  computeGrowthMetric,
  getArchiveCasesTable,
  getArchiveSummary,
  getCaseTrends,
  getTopTreatmentsTable,
  getTreatmentFrequency,
  resolveServerClinicTimezone,
} from '../services/archiveAnalytics.ts';
import {
  computeDemoArchivePayload,
  createDemoSession,
  destroyDemoSession,
  resetDemoSession,
} from '../services/demoSandbox.ts';
import { requireAuth, requireFirebaseAuth } from '../middleware/auth.ts';

dotenv.config();

async function runTests() {
  console.log('=== 1. Local Asset & Manifest Verification ===');
  const heroPath = 'public/assets/branding/dental-hero-tooth.png';
  const symbolPath = 'public/assets/branding/dental-symbol.svg';
  const manifestPath = 'public/assets/asset-manifest.json';

  assert.ok(fs.existsSync(heroPath), 'dental-hero-tooth.png must exist');
  const heroBuf = fs.readFileSync(heroPath);
  assert.equal(heroBuf.length, 679483, 'Hero PNG exact size must match manifest');
  assert.equal(heroBuf.readUInt32BE(16), 1851, 'Hero PNG width must be 1851');
  assert.equal(heroBuf.readUInt32BE(20), 1620, 'Hero PNG height must be 1620');

  assert.ok(fs.existsSync(symbolPath), 'dental-symbol.svg must exist');
  const symStat = fs.statSync(symbolPath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const symEntry = manifest.assets.find((a: { id: string }) => a.id === 'dental-symbol-svg');
  assert.equal(symEntry.sizeBytes, symStat.size, 'Manifest sizeBytes for dental-symbol.svg must match disk');
  console.log('✓ Local assets verified (dental-hero-tooth.png 1851x1620, 679483 bytes; dental-symbol.svg 1186 bytes)');

  console.log('=== 2. Server-Authoritative Timezone & Zero-Baseline Growth ===');
  const zeroGrowth = computeGrowthMetric(5, 0);
  assert.equal(zeroGrowth.growthStatus, 'new_activity');
  assert.equal(zeroGrowth.growthPercent, null, 'Never emit Infinity on zero baseline');
  assert.equal(resolveServerClinicTimezone(), 'Asia/Damascus');
  console.log('✓ Growth math and timezone resolver verified');

  console.log('=== 3. Production Auth Guard Against demo_ Tokens ===');
  for (const [name, mw] of [
    ['requireFirebaseAuth', requireFirebaseAuth],
    ['requireAuth', requireAuth],
  ] as const) {
    let statusCode = 0;
    let payload: Record<string, unknown> = {};
    let nextCalled = false;
    await mw(
      { headers: { authorization: 'Bearer demo_fake_session_123' } } as never,
      {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(body: Record<string, unknown>) {
          payload = body;
          return this;
        },
      } as never,
      () => {
        nextCalled = true;
      },
    );
    assert.equal(nextCalled, false, `${name} must never call next() for demo_ token`);
    assert.equal(statusCode, 403, `${name} must return 403 for demo_ token`);
    assert.equal(payload.error, 'DEMO_TOKEN_FORBIDDEN_ON_PRODUCTION');
  }
  console.log('✓ Both requireFirebaseAuth and requireAuth reject demo_ tokens with 403');

  console.log('=== 4. Demo Sandbox Isolation & Reset Test ===');
  const demoState = createDemoSession();
  const initialPatients = demoState.patients.length;
  const initialExecs = demoState.executions.length;
  demoState.patients.push({
    ...demoState.patients[0],
    id: 'demo-temp-test-pat',
    fileNumber: 'D-9999',
  });
  assert.equal(demoState.patients.length, initialPatients + 1);
  const demoArchive = computeDemoArchivePayload(demoState, {
    timezone: 'Asia/Damascus',
    months: 12,
  });
  assert.ok(demoArchive.summary.kpis.procedureCount > 0, 'Demo archive must have synthetic approved procedures');
  assert.ok(demoArchive.summary.kpis.visitCount <= demoArchive.summary.kpis.procedureCount);
  assert.equal(demoArchive.summary.kpis.procedureCount, demoArchive.frequency.totalProceduresSum);
  const resetState = resetDemoSession(demoState.sessionId);
  assert.equal(resetState.patients.length, initialPatients, 'Reset must restore initial patient count');
  assert.equal(resetState.executions.length, initialExecs, 'Reset must restore initial execution count');
  destroyDemoSession(demoState.sessionId);
  console.log('✓ Demo sandbox mutations, reconciliation, and reset isolated and verified');

  console.log('=== 5. Non-Destructive PostgreSQL Archive Reconciliation Test ===');
  const beforeClinics = Number(
    ((await db.execute(sql`SELECT count(*)::int AS cnt FROM clinics`)).rows[0] as { cnt: number }).cnt,
  );
  assert.ok(beforeClinics >= 1, 'Expected existing clinic to remain untouched');

  let testClinicId: string | null = null;
  try {
    const [clinic] = await db
      .insert(clinics)
      .values({
        name: `ARCHIVE_TEST_CLINIC_${Date.now()}`,
        nameAr: 'عيادة اختبار الأرشيف المؤقتة',
      })
      .returning();
    testClinicId = clinic.id;

    const [branch] = await db
      .insert(branches)
      .values({ clinicId: testClinicId, name: 'Test Branch', nameAr: 'فرع اختبار' })
      .returning();

    const [doc] = await db
      .insert(users)
      .values({
        clinicId: testClinicId,
        branchId: branch.id,
        email: `archive-test-${Date.now()}@example.invalid`,
        fullName: 'Dr. Test',
        fullNameAr: 'د. اختبار',
        role: 'dentist',
      })
      .returning();

    const [pat] = await db
      .insert(patients)
      .values({
        clinicId: testClinicId,
        branchId: branch.id,
        fileNumber: 'T-001',
        fullName: 'Patient One',
        fullNameAr: 'مريض اختبار',
        phone: '+963900000001',
      })
      .returning();

    const [tpl] = await db
      .insert(procedureTemplates)
      .values({
        clinicId: testClinicId,
        code: 'TEST-REST',
        name: 'Composite Filling',
        nameAr: 'حشوة كومبوزيت',
        category: 'restorative',
        defaultPrice: '60.0000',
      })
      .returning();

    const [ver] = await db
      .insert(procedureTemplateVersions)
      .values({
        clinicId: testClinicId,
        templateId: tpl.id,
        versionNumber: 1,
        name: 'Composite Filling',
        nameAr: 'حشوة كومبوزيت',
        defaultPrice: '60.0000',
      })
      .returning();

    // Treatment plan item (MUST BE EXCLUDED)
    const [plan] = await db
      .insert(treatmentPlans)
      .values({ clinicId: testClinicId, patientId: pat.id, dentistId: doc.id, title: 'Plan 1' })
      .returning();
    await db.insert(treatmentPlanItems).values({
      clinicId: testClinicId,
      planId: plan.id,
      templateId: tpl.id,
      templateVersionId: ver.id,
      estimatedUnitPrice: '60.0000',
      estimatedCost: '20.0000',
    });

    // Single encounter with 2 approved executions (procedureCount = 2, visitCount = 1, patientCount = 1)
    const [enc1] = await db
      .insert(encounters)
      .values({ clinicId: testClinicId, branchId: branch.id, patientId: pat.id, dentistId: doc.id })
      .returning();

    const now = new Date();
    const [ex1] = await db
      .insert(procedureExecutions)
      .values({
        clinicId: testClinicId,
        branchId: branch.id,
        encounterId: enc1.id,
        patientId: pat.id,
        templateId: tpl.id,
        templateVersionId: ver.id,
        dentistId: doc.id,
        status: 'approved',
        agreedPrice: '60.0000',
        reportingPrice: '60.0000',
        approvedBy: doc.id,
        approvedAt: now,
      })
      .returning();

    await db.insert(procedureExecutions).values({
      clinicId: testClinicId,
      branchId: branch.id,
      encounterId: enc1.id,
      patientId: pat.id,
      templateId: tpl.id,
      templateVersionId: ver.id,
      dentistId: doc.id,
      status: 'invoiced',
      agreedPrice: '60.0000',
      reportingPrice: '60.0000',
      approvedBy: doc.id,
      approvedAt: now,
    });

    // Draft & Reversed (MUST BE EXCLUDED)
    await db.insert(procedureExecutions).values({
      clinicId: testClinicId,
      branchId: branch.id,
      encounterId: enc1.id,
      patientId: pat.id,
      templateId: tpl.id,
      templateVersionId: ver.id,
      dentistId: doc.id,
      status: 'draft',
      agreedPrice: '60.0000',
      reportingPrice: '60.0000',
    });
    await db.insert(procedureExecutions).values({
      clinicId: testClinicId,
      branchId: branch.id,
      encounterId: enc1.id,
      patientId: pat.id,
      templateId: tpl.id,
      templateVersionId: ver.id,
      dentistId: doc.id,
      status: 'reversed',
      agreedPrice: '60.0000',
      reportingPrice: '60.0000',
      approvedBy: doc.id,
      approvedAt: now,
    });

    // Attach 2 material consumption rows to ex1 (MUST NOT multiply counts!)
    const [loc] = await db
      .insert(stockLocations)
      .values({ clinicId: testClinicId, branchId: branch.id, name: 'Store', nameAr: 'المخزن' })
      .returning();
    const [mat] = await db
      .insert(materials)
      .values({
        clinicId: testClinicId,
        sku: 'TEST-MAT',
        name: 'Comp',
        nameAr: 'كومبوزيت',
        category: 'restorative',
        baseUnitCode: 'g',
      })
      .returning();
    const [lot] = await db
      .insert(lots)
      .values({
        clinicId: testClinicId,
        branchId: branch.id,
        locationId: loc.id,
        materialId: mat.id,
        lotNumber: 'L1',
        expiryDate: '2028-12-31',
        initialBaseQty: '10.0000',
        remainingBaseQty: '8.0000',
        unitCostOriginal: '5.000000',
        unitCostReporting: '5.000000',
      })
      .returning();
    const [mov1] = await db
      .insert(stockMovements)
      .values({
        clinicId: testClinicId,
        branchId: branch.id,
        materialId: mat.id,
        lotId: lot.id,
        movementType: 'consumption',
        quantityBase: '-1.0000',
        unitCostReporting: '5.000000',
        totalCostReporting: '5.0000',
        referenceType: 'procedure_execution',
        referenceId: ex1.id,
      })
      .returning();
    const [mov2] = await db
      .insert(stockMovements)
      .values({
        clinicId: testClinicId,
        branchId: branch.id,
        materialId: mat.id,
        lotId: lot.id,
        movementType: 'consumption',
        quantityBase: '-1.0000',
        unitCostReporting: '5.000000',
        totalCostReporting: '5.0000',
        referenceType: 'procedure_execution',
        referenceId: ex1.id,
      })
      .returning();
    await db.insert(materialConsumptions).values([
      {
        clinicId: testClinicId,
        executionId: ex1.id,
        materialId: mat.id,
        lotId: lot.id,
        stockMovementId: mov1.id,
        quantityBase: '1.0000',
        unitCostOriginal: '5.000000',
        currencyCode: 'USD',
        unitCostReporting: '5.000000',
        totalCostReporting: '5.0000',
      },
      {
        clinicId: testClinicId,
        executionId: ex1.id,
        materialId: mat.id,
        lotId: lot.id,
        stockMovementId: mov2.id,
        quantityBase: '1.0000',
        unitCostOriginal: '5.000000',
        currencyCode: 'USD',
        unitCostReporting: '5.000000',
        totalCostReporting: '5.0000',
      },
    ]);

    const filters = { clinicId: testClinicId, timezone: 'Asia/Damascus', months: 12 };
    const [sum, freq, trends, treats, detail] = await Promise.all([
      getArchiveSummary(filters),
      getTreatmentFrequency(filters),
      getCaseTrends(filters),
      getTopTreatmentsTable(filters),
      getArchiveCasesTable(filters, { page: 1, pageSize: 20, canReadPatients: true }),
    ]);

    assert.equal(sum.kpis.procedureCount, 2, 'Should count exactly 2 approved/invoiced procedures');
    assert.equal(sum.kpis.visitCount, 1, 'Two procedures in one encounter => visitCount = 1');
    assert.equal(sum.kpis.patientCount, 1, 'Unique patient count = 1');
    assert.equal(sum.dateBasis, 'approved_at_interim');
    assert.equal(sum.kpis.momProcedureGrowth.growthStatus, 'new_activity', 'Previous month 0 => new_activity');
    assert.equal(freq.totalProceduresSum, 2, 'Monthly chart sum must match KPI');
    assert.equal(treats[0].procedureCount, 2, 'Top treatments table must match KPI');
    assert.equal(detail.pagination.total, 2, 'Detail table pagination must match KPI');
    assert.equal(trends.trend[trends.trend.length - 1].visitCount, 1);

    // Verify RBAC masking when canReadPatients = false
    const masked = await getArchiveCasesTable(filters, { page: 1, pageSize: 20, canReadPatients: false });
    assert.equal(masked.rows[0].fileNumber, 'RESTRICTED');
    assert.equal(masked.rows[0].patientId, null);

    console.log('✓ PostgreSQL reconciliation passed (no multiplication, draft/reversed/plan excluded, RBAC masked)');
  } finally {
    if (testClinicId) {
      await db.delete(materialConsumptions).where(eq(materialConsumptions.clinicId, testClinicId));
      await db.delete(stockMovements).where(eq(stockMovements.clinicId, testClinicId));
      await db.delete(lots).where(eq(lots.clinicId, testClinicId));
      await db.delete(materials).where(eq(materials.clinicId, testClinicId));
      await db.delete(stockLocations).where(eq(stockLocations.clinicId, testClinicId));
      await db.delete(procedureExecutions).where(eq(procedureExecutions.clinicId, testClinicId));
      await db.delete(treatmentPlanItems).where(eq(treatmentPlanItems.clinicId, testClinicId));
      await db.delete(treatmentPlans).where(eq(treatmentPlans.clinicId, testClinicId));
      await db.delete(procedureTemplateVersions).where(eq(procedureTemplateVersions.clinicId, testClinicId));
      await db.delete(procedureTemplates).where(eq(procedureTemplates.clinicId, testClinicId));
      await db.delete(encounters).where(eq(encounters.clinicId, testClinicId));
      await db.delete(patients).where(eq(patients.clinicId, testClinicId));
      await db.delete(users).where(eq(users.clinicId, testClinicId));
      await db.delete(branches).where(eq(branches.clinicId, testClinicId));
      await db.delete(clinics).where(eq(clinics.id, testClinicId));
    }
  }

  const afterClinics = Number(
    ((await db.execute(sql`SELECT count(*)::int AS cnt FROM clinics`)).rows[0] as { cnt: number }).cnt,
  );
  assert.equal(afterClinics, beforeClinics, 'Real clinic count must remain identical after test cleanup');
  console.log(`✓ Cleanup verified: clinics count unchanged (${beforeClinics} -> ${afterClinics})`);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
