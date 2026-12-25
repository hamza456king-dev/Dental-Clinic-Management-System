import path from 'node:path';
import { eq } from 'drizzle-orm';
import { db, withTx } from './index.ts';
import {
  allergies,
  appointments,
  branches,
  cashAccounts,
  cashLedgerEntries,
  chairs,
  clinicalNotes,
  clinics,
  diagnoses,
  encounters,
  fxRateSnapshots,
  invoiceLines,
  lots,
  materials,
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
  stockLocations,
  stockMovements,
  suppliers,
  toothFindings,
  toothHistoryEvents,
  treatmentPlanItems,
  treatmentPlans,
  users,
} from './schema.ts';
import { runMigrations } from './migrate.ts';
import { appendAuditLog } from '../lib/audit.ts';
import { initializeFirstClinic } from './bootstrap.ts';
import { addDec } from '../lib/decimal.ts';

function daysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function futureDate(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export async function seedFiveSamplePatients(
  clinicId: string,
  branchId: string,
  chairId: string,
  dentistId: string,
  options?: { allowWithRealPatients?: boolean },
): Promise<{ seeded: boolean; patientCount: number; message?: string }> {
  const { and } = await import('drizzle-orm');
  if (options?.allowWithRealPatients) {
    const existingSamples = await db
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.clinicId, clinicId), eq(patients.isSample, true)))
      .limit(1);
    if (existingSamples.length > 0) {
      return {
        seeded: false,
        patientCount: 0,
        message: 'المرضى النموذجيون محمّلون مسبقاً في العيادة.',
      };
    }
  } else {
    const existingPatients = await db
      .select({ id: patients.id })
      .from(patients)
      .where(eq(patients.clinicId, clinicId))
      .limit(1);
    if (existingPatients.length > 0) {
      return { seeded: false, patientCount: 0 };
    }
  }

  await withTx(async (tx) => {
    const [dentist] = await tx.select().from(users).where(eq(users.id, dentistId)).limit(1);
    const [location] = await tx
      .select()
      .from(stockLocations)
      .where(eq(stockLocations.clinicId, clinicId))
      .limit(1);
    const [usdCash] = await tx
      .select()
      .from(cashAccounts)
      .where(eq(cashAccounts.clinicId, clinicId))
      .limit(1);
    const [fxSnap] = await tx
      .insert(fxRateSnapshots)
      .values({ clinicId, fromCurrency: 'USD', toCurrency: 'USD', rate: '1.000000', source: 'sample_seed' })
      .returning();

    // Procedure templates catalog
    const tplDefs = [
      { code: 'COMP-1', name: 'Composite Filling', nameAr: 'حشوة تجميلية كومبوزيت', category: 'restorative', price: '65.0000', min: 35 },
      { code: 'RCT-1', name: 'Root Canal Treatment', nameAr: 'علاج عصب كامل', category: 'endodontics', price: '180.0000', min: 60 },
      { code: 'CRN-ZR', name: 'Zirconia Crown', nameAr: 'تاج زيركون', category: 'prosthodontics', price: '260.0000', min: 50 },
      { code: 'IMP-TI', name: 'Titanium Implant', nameAr: 'زرعة تيتانيوم', category: 'implants', price: '650.0000', min: 75 },
      { code: 'SCL-1', name: 'Scaling & Polishing', nameAr: 'تنظيف جير وتلميع', category: 'preventive', price: '45.0000', min: 30 },
      { code: 'EXT-1', name: 'Simple Extraction', nameAr: 'قلع سن بسيط', category: 'surgery', price: '55.0000', min: 25 },
      { code: 'VEN-1', name: 'Ceramic Veneer', nameAr: 'عدسة فينير خزفية', category: 'esthetic', price: '290.0000', min: 45 },
      { code: 'PED-FL', name: 'Pediatric Filling', nameAr: 'حشوة سن لبني', category: 'pediatric', price: '40.0000', min: 25 },
    ];

    const tplMap = new Map<string, { id: string; versionId: string; price: string; nameAr: string; min: number }>();
    for (const td of tplDefs) {
      const [existing] = await tx
        .select()
        .from(procedureTemplates)
        .where(eq(procedureTemplates.code, td.code))
        .limit(1);
      if (existing) {
        const [ver] = await tx
          .select()
          .from(procedureTemplateVersions)
          .where(eq(procedureTemplateVersions.templateId, existing.id))
          .limit(1);
        if (ver) {
          tplMap.set(td.code, { id: existing.id, versionId: ver.id, price: td.price, nameAr: td.nameAr, min: td.min });
          continue;
        }
      }
      const [tpl] = await tx
        .insert(procedureTemplates)
        .values({
          clinicId,
          code: td.code,
          name: td.name,
          nameAr: td.nameAr,
          category: td.category,
          defaultPrice: td.price,
          currencyCode: 'USD',
        })
        .returning();
      const [ver] = await tx
        .insert(procedureTemplateVersions)
        .values({
          clinicId,
          templateId: tpl.id,
          versionNumber: 1,
          name: td.name,
          nameAr: td.nameAr,
          estimatedMinutes: td.min,
          defaultPrice: td.price,
          currencyCode: 'USD',
          estimatedLaborCost: '15.0000',
          estimatedExternalCost: td.code === 'CRN-ZR' ? '70.0000' : '0.0000',
          estimatedOverheadCost: '8.0000',
          materialsSpec: [],
        })
        .returning();
      tplMap.set(td.code, { id: tpl.id, versionId: ver.id, price: td.price, nameAr: td.nameAr, min: td.min });
    }

    // Supplier + Materials + Lots
    const [supplier] = await tx
      .insert(suppliers)
      .values({ clinicId, name: 'Al-Shifa Dental Supply', nameAr: 'الشفاء لمستلزمات طب الأسنان', phone: '+963-11-5550101' })
      .returning();

    const matDefs = [
      { sku: 'MAT-COMP-A2', name: 'Composite A2 Syringe', nameAr: 'كومبوزيت A2', category: 'restorative', unit: 'g', qty: '40.0000', cost: '3.500000', lot: 'CMP-2026-A' },
      { sku: 'MAT-ANESTH', name: 'Lidocaine Cartridge', nameAr: 'أمبولة تخدير ليدوكائين', category: 'anesthetic', unit: 'cartridge', qty: '120.0000', cost: '0.650000', lot: 'LID-2026-B' },
      { sku: 'MAT-GLOVES', name: 'Nitrile Gloves Box', nameAr: 'قفازات نيتريل', category: 'sterilization', unit: 'pair', qty: '250.0000', cost: '0.180000', lot: 'GLV-2026-C' },
    ];
    for (const m of matDefs) {
      const [mat] = await tx
        .insert(materials)
        .values({ clinicId, sku: m.sku, name: m.name, nameAr: m.nameAr, category: m.category, baseUnitCode: m.unit, minStockLevel: '10.0000' })
        .returning();
      if (location) {
        const [lot] = await tx
          .insert(lots)
          .values({
            clinicId,
            branchId,
            locationId: location.id,
            materialId: mat.id,
            supplierId: supplier.id,
            lotNumber: m.lot,
            purchaseDate: daysAgo(45).slice(0, 10),
            expiryDate: futureDate(420).slice(0, 10),
            initialBaseQty: m.qty,
            remainingBaseQty: m.qty,
            unitCostOriginal: m.cost,
            currencyCode: 'USD',
            fxSnapshotId: fxSnap.id,
            unitCostReporting: m.cost,
            status: 'active',
          })
          .returning();
        await tx.insert(stockMovements).values({
          clinicId,
          branchId,
          materialId: mat.id,
          lotId: lot.id,
          movementType: 'receipt',
          quantityBase: m.qty,
          unitCostReporting: m.cost,
          totalCostReporting: (Number(m.qty) * Number(m.cost)).toFixed(4),
          referenceType: 'initial_sample_stock',
          referenceId: lot.id,
          createdBy: dentistId,
        });
      }
    }

    // 5 Comprehensive Sample Patients
    const samplePatients = [
      {
        fileNumber: 'P-1001',
        fullName: 'Ahmad Al-Khatib',
        fullNameAr: 'أحمد الخطيب',
        phone: '+963-944-112233',
        gender: 'male',
        dob: '1986-04-12',
        bloodType: 'O+',
        address: 'دمشق — المزة',
        emergencyName: 'سامي الخطيب',
        emergencyPhone: '+963-944-998877',
        history: { diabetes: true, hypertension: true, bloodThinners: true, cardiacCondition: false, bleedingDisorder: false, asaClass: 'ASA II', smokingStatus: 'former', chronicDiseases: 'سكري نوع ثاني، ارتفاع ضغط دم مضبوط' },
        allergies: [{ allergen: 'البنسلين (Penicillin)', severity: 'severe', reaction: 'طفح جلدي وصعوبة تنفس' }],
        meds: [{ name: 'Metformin', dosage: '500mg', frequency: 'مرتين يومياً' }, { name: 'Aspirin', dosage: '81mg', frequency: 'مرة يومياً (مميع دم)' }],
        dentition: 'permanent',
        findings: [
          { tooth: '16', cond: 'root_canal', surfaces: ['O', 'M'], status: 'completed', code: 'RCT-1', days: 180, note: 'علاج عصب مكتمل 3 أقنية' },
          { tooth: '16', cond: 'crown', surfaces: ['O', 'M', 'D', 'B', 'L'], status: 'completed', code: 'CRN-ZR', days: 140, note: 'تثبيت تاج زيركون نهائي' },
          { tooth: '26', cond: 'filling', surfaces: ['O', 'D'], status: 'completed', code: 'COMP-1', days: 95, note: 'حشوة كومبوزيت A2' },
          { tooth: '36', cond: 'implant', surfaces: ['O'], status: 'completed', code: 'IMP-TI', days: 60, note: 'زرعة تيتانيوم بقطر 4.2مم' },
          { tooth: '46', cond: 'caries', surfaces: ['O', 'B'], status: 'planned', code: 'COMP-1', days: 10, note: 'نخر عاجي متوسط يحتاج حشوة' },
          { tooth: '18', cond: 'missing', surfaces: [], status: 'current', code: '', days: 200, note: 'سن مفقود قديماً' },
        ],
      },
      {
        fileNumber: 'P-1002',
        fullName: 'Layla Mansour',
        fullNameAr: 'ليلى منصور',
        phone: '+963-933-445566',
        gender: 'female',
        dob: '1993-09-25',
        bloodType: 'A+',
        address: 'دمشق — أبو رمانة',
        emergencyName: 'ريم منصور',
        emergencyPhone: '+963-933-112200',
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: false, bleedingDisorder: false, pregnancyStatus: 'حامل — الشهر الرابع', asaClass: 'ASA II', smokingStatus: 'never', chronicDiseases: 'لا يوجد' },
        allergies: [{ allergen: 'لاتكس (Latex)', severity: 'moderate', reaction: 'تحسس جلدي موضعي' }],
        meds: [{ name: 'Folic Acid', dosage: '5mg', frequency: 'مرة يومياً' }],
        dentition: 'permanent',
        findings: [
          { tooth: '11', cond: 'veneer', surfaces: ['B'], status: 'completed', code: 'VEN-1', days: 110, note: 'عدسة فينير BL1' },
          { tooth: '21', cond: 'veneer', surfaces: ['B'], status: 'completed', code: 'VEN-1', days: 110, note: 'عدسة فينير BL1' },
          { tooth: '14', cond: 'filling', surfaces: ['O'], status: 'completed', code: 'COMP-1', days: 45, note: 'ترميم تجميلي محافظ' },
          { tooth: '24', cond: 'caries', surfaces: ['M', 'O'], status: 'planned', code: 'COMP-1', days: 5, note: 'مؤجل لما بعد الثلث الثاني للحمل' },
        ],
      },
      {
        fileNumber: 'P-1003',
        fullName: 'Omar Haddad',
        fullNameAr: 'عمر حداد',
        phone: '+963-955-778899',
        gender: 'male',
        dob: '1978-01-19',
        bloodType: 'B+',
        address: 'دمشق — الشعلان',
        emergencyName: 'مازن حداد',
        emergencyPhone: '+963-955-001122',
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: true, bleedingDisorder: false, asaClass: 'ASA III', smokingStatus: 'current', chronicDiseases: 'قصة قلبية مستقرة — دعامة قلبية 2023' },
        allergies: [],
        meds: [{ name: 'Clopidogrel', dosage: '75mg', frequency: 'مرة يومياً' }],
        dentition: 'permanent',
        findings: [
          { tooth: '31', cond: 'ortho', surfaces: ['B'], status: 'current', code: '', days: 150, note: 'متابعة تقويم ثابت' },
          { tooth: '32', cond: 'ortho', surfaces: ['B'], status: 'current', code: '', days: 150, note: 'متابعة تقويم ثابت' },
          { tooth: '41', cond: 'ortho', surfaces: ['B'], status: 'current', code: '', days: 150, note: 'متابعة تقويم ثابت' },
          { tooth: '42', cond: 'ortho', surfaces: ['B'], status: 'current', code: '', days: 150, note: 'متابعة تقويم ثابت' },
          { tooth: '25', cond: 'fracture', surfaces: ['O', 'D'], status: 'in_progress', code: 'CRN-ZR', days: 12, note: 'تحضير سن لتاج زيركون' },
          { tooth: '47', cond: 'missing', surfaces: [], status: 'current', code: '', days: 220, note: 'قلع سابق قبل سنتين' },
        ],
      },
      {
        fileNumber: 'P-1004',
        fullName: 'Sara Al-Masri',
        fullNameAr: 'سارة المصري',
        phone: '+963-966-223344',
        gender: 'female',
        dob: '2018-06-03',
        bloodType: 'AB+',
        address: 'دمشق — كفرسوسة',
        emergencyName: 'نور المصري (الأم)',
        emergencyPhone: '+963-966-887766',
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: false, bleedingDisorder: false, asaClass: 'ASA I', smokingStatus: 'never', chronicDiseases: 'لا يوجد' },
        allergies: [],
        meds: [],
        dentition: 'primary',
        findings: [
          { tooth: '55', cond: 'filling', surfaces: ['O'], status: 'completed', code: 'PED-FL', days: 30, note: 'حشوة غلاس أيونومر' },
          { tooth: '75', cond: 'caries', surfaces: ['O', 'D'], status: 'planned', code: 'PED-FL', days: 4, note: 'نخر سطحي في الرحى اللبنية' },
        ],
      },
      {
        fileNumber: 'P-1005',
        fullName: 'Khaled Darwish',
        fullNameAr: 'خالد درويش',
        phone: '+963-991-334455',
        gender: 'male',
        dob: '1990-11-28',
        bloodType: 'O-',
        address: 'دمشق — المالكي',
        emergencyName: 'طارق درويش',
        emergencyPhone: '+963-991-665544',
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: false, bleedingDisorder: false, asaClass: 'ASA I', smokingStatus: 'never', chronicDiseases: 'لا يوجد' },
        allergies: [],
        meds: [],
        dentition: 'permanent',
        findings: [
          { tooth: '17', cond: 'filling', surfaces: ['O'], status: 'completed', code: 'COMP-1', days: 200, note: 'حشوة قديمة سليمة' },
          { tooth: '27', cond: 'root_canal', surfaces: ['O'], status: 'completed', code: 'RCT-1', days: 75, note: 'علاج عصب مكتمل' },
          { tooth: '27', cond: 'bridge', surfaces: ['O', 'M', 'D'], status: 'planned', code: 'CRN-ZR', days: 7, note: 'خطة جسر 3 وحدات' },
          { tooth: '12', cond: 'healthy', surfaces: [], status: 'current', code: 'SCL-1', days: 20, note: 'تنظيف جير وتلميع شامل' },
        ],
      },
    ];

    for (const sp of samplePatients) {
      const [pat] = await tx
        .insert(patients)
        .values({
          clinicId,
          branchId,
          fileNumber: sp.fileNumber,
          fullName: sp.fullName,
          fullNameAr: sp.fullNameAr,
          phone: sp.phone,
          gender: sp.gender,
          dateOfBirth: sp.dob,
          bloodType: sp.bloodType,
          address: sp.address,
          emergencyContactName: sp.emergencyName,
          emergencyContactPhone: sp.emergencyPhone,
          primaryDentistId: dentistId,
          referralSource: 'توصية مريض',
          isSample: true,
          createdAt: daysAgo(210),
        })
        .returning();

      await tx.insert(medicalHistories).values({
        clinicId,
        patientId: pat.id,
        bloodType: sp.bloodType,
        ...sp.history,
        versionNumber: 1,
        updatedBy: dentistId,
        updatedAt: daysAgo(150),
      });

      await tx.insert(medicalHistoryVersions).values({
        clinicId,
        patientId: pat.id,
        versionNumber: 1,
        snapshot: { bloodType: sp.bloodType, ...sp.history },
        changeNote: 'الاستبيان الطبي الأولي عند التسجيل',
        recordedBy: dentistId,
        recordedAt: daysAgo(150),
      });

      for (const al of sp.allergies) {
        await tx.insert(allergies).values({
          clinicId,
          patientId: pat.id,
          allergen: al.allergen,
          severity: al.severity,
          reaction: al.reaction,
          recordedAt: daysAgo(150),
        });
      }

      for (const med of sp.meds) {
        await tx.insert(patientMedications).values({
          clinicId,
          patientId: pat.id,
          medicationName: med.name,
          dosage: med.dosage,
          frequency: med.frequency,
          recordedAt: daysAgo(150),
        });
      }

      const [odo] = await tx
        .insert(odontograms)
        .values({
          clinicId,
          patientId: pat.id,
          scheme: 'FDI',
          dentitionType: sp.dentition,
          updatedAt: new Date().toISOString(),
        })
        .returning();

      const [enc] = await tx
        .insert(encounters)
        .values({
          clinicId,
          branchId,
          patientId: pat.id,
          dentistId,
          chairId,
          status: 'approved',
          chiefComplaint: 'فحص دوري ومتابعة خطة العلاج',
          examinationFindings: 'فحص سريري شامل للأسنان واللثة والنسج الرخوة.',
          startedAt: daysAgo(25),
          closedAt: daysAgo(25),
        })
        .returning();

      await tx.insert(clinicalNotes).values({
        clinicId,
        encounterId: enc.id,
        patientId: pat.id,
        authorId: dentistId,
        status: 'approved',
        content: `S: راجع المريض ${sp.fullNameAr} للفحص الدوري.\nO: فحص كامل للأسنان والأنسجة الداعمة.\nA: حالة مستقرة مع متابعة الخطط العلاجية.\nP: استكمال المراحل المحددة في مخطط الأسنان.`,
        createdAt: daysAgo(25),
        approvedAt: daysAgo(25),
      });

      await tx.insert(diagnoses).values({
        clinicId,
        encounterId: enc.id,
        toothNumber: sp.findings[0]?.tooth ?? '16',
        icdCode: 'K02.9',
        description: sp.findings[0]?.note ?? 'فحص سريري',
        recordedBy: dentistId,
        recordedAt: daysAgo(25),
      });

      await tx.insert(prescriptions).values({
        clinicId,
        patientId: pat.id,
        encounterId: enc.id,
        dentistId,
        medications: [
          { name: 'Ibuprofen', dosage: '400mg', frequency: 'كل 8 ساعات عند اللزوم', duration: '3 أيام' },
          { name: 'Chlorhexidine Mouthwash 0.12%', dosage: '15ml', frequency: 'مرتين يومياً', duration: '7 أيام' },
        ],
        instructions: 'تجنب المشروبات الساخنة لمدة 24 ساعة.',
        issuedAt: daysAgo(25),
      });

      const [plan] = await tx
        .insert(treatmentPlans)
        .values({
          clinicId,
          patientId: pat.id,
          dentistId,
          title: `خطة علاج ${sp.fullNameAr}`,
          status: 'in_progress',
          createdAt: daysAgo(180),
        })
        .returning();

      let totalCompletedUsd = 0;
      const execRowsCreated: Array<{ id: string; desc: string; price: string }> = [];

      for (const f of sp.findings) {
        const occIso = daysAgo(f.days);
        const tpl = f.code ? tplMap.get(f.code) : undefined;
        let execId: string | null = null;

        if (tpl && f.status === 'completed') {
          const [exec] = await tx
            .insert(procedureExecutions)
            .values({
              clinicId,
              branchId,
              encounterId: enc.id,
              patientId: pat.id,
              templateId: tpl.id,
              templateVersionId: tpl.versionId,
              dentistId,
              chairId,
              toothNumber: f.tooth,
              surfaces: f.surfaces,
              status: 'invoiced',
              durationMinutes: tpl.min,
              agreedPrice: tpl.price,
              currencyCode: 'USD',
              fxSnapshotId: fxSnap.id,
              reportingPrice: tpl.price,
              approvedBy: dentistId,
              approvedAt: occIso,
              performedAt: occIso,
              notes: f.note,
              createdAt: occIso,
            })
            .returning();
          execId = exec.id;
          totalCompletedUsd += Number(tpl.price);
          execRowsCreated.push({ id: exec.id, desc: `${tpl.nameAr} — سن #${f.tooth}`, price: tpl.price });
        } else if (tpl && f.status === 'planned') {
          await tx.insert(treatmentPlanItems).values({
            clinicId,
            planId: plan.id,
            templateId: tpl.id,
            templateVersionId: tpl.versionId,
            toothNumber: f.tooth,
            surfaces: f.surfaces,
            quantity: '1.0000',
            estimatedUnitPrice: tpl.price,
            estimatedCost: tpl.price,
            currencyCode: 'USD',
            status: 'planned',
            notes: f.note,
          });
        }

        await tx.insert(toothFindings).values({
          clinicId,
          odontogramId: odo.id,
          patientId: pat.id,
          toothNumber: f.tooth,
          condition: f.cond,
          surfaces: f.surfaces,
          status: f.status === 'completed' ? 'completed' : f.status === 'planned' ? 'planned' : 'current',
          notes: f.note,
          executionId: execId,
          recordedBy: dentistId,
          recordedAt: occIso,
          updatedAt: occIso,
        });

        await tx.insert(toothHistoryEvents).values({
          clinicId,
          patientId: pat.id,
          toothNumber: f.tooth,
          condition: f.cond,
          surfaces: f.surfaces,
          status: f.status,
          executionId: execId,
          procedureName: tpl?.nameAr ?? f.note,
          costUsd: tpl?.price ?? null,
          notes: f.note,
          recordedBy: dentistId,
          occurredAt: occIso,
        });
      }

      // Upcoming appointment for patient 1 & 2 & 3
      if (['P-1001', 'P-1002', 'P-1003'].includes(sp.fileNumber)) {
        const offsetHours = sp.fileNumber === 'P-1001' ? 2 : sp.fileNumber === 'P-1002' ? 5 : 26;
        const start = new Date(Date.now() + offsetHours * 3600 * 1000);
        const end = new Date(start.getTime() + 45 * 60 * 1000);
        await tx.insert(appointments).values({
          clinicId,
          branchId,
          patientId: pat.id,
          dentistId,
          chairId,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          status: 'confirmed',
          reason: sp.findings[sp.findings.length - 1]?.note ?? 'متابعة علاجية',
          createdBy: dentistId,
        });
      }

      // Invoice & Partial Payment
      if (execRowsCreated.length > 0 && usdCash) {
        const totalStr = totalCompletedUsd.toFixed(4);
        const paidNum = Math.round(totalCompletedUsd * 0.7 * 100) / 100;
        const paidStr = paidNum.toFixed(4);
        const dueStr = (totalCompletedUsd - paidNum).toFixed(4);
        const invNum = `INV-${sp.fileNumber}`;
        const [inv] = await tx
          .insert(patientInvoices)
          .values({
            clinicId,
            branchId,
            patientId: pat.id,
            invoiceNumber: invNum,
            currencyCode: 'USD',
            fxSnapshotId: fxSnap.id,
            subtotal: totalStr,
            totalAmount: totalStr,
            paidAmount: paidStr,
            balanceDue: dueStr,
            reportingTotal: totalStr,
            status: Number(dueStr) > 0 ? 'partially_paid' : 'paid',
            issuedBy: dentistId,
            issuedAt: daysAgo(20),
          })
          .returning();
        for (const el of execRowsCreated) {
          await tx.insert(invoiceLines).values({
            clinicId,
            invoiceId: inv.id,
            executionId: el.id,
            description: el.desc,
            quantity: '1.0000',
            unitPrice: el.price,
            lineTotal: el.price,
          });
        }
        const [payRow] = await tx
          .insert(payments)
          .values({
            clinicId,
            branchId,
            patientId: pat.id,
            invoiceId: inv.id,
            cashAccountId: usdCash.id,
            amount: paidStr,
            currencyCode: 'USD',
            fxSnapshotId: fxSnap.id,
            reportingAmount: paidStr,
            paymentMethod: 'cash',
            referenceNote: 'دفعة أولية مسجلة محلياً',
            receivedBy: dentistId,
            receivedAt: daysAgo(15),
          })
          .returning();
        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: usdCash.id,
          entryType: 'payment_in',
          amount: paidStr,
          currencyCode: 'USD',
          fxSnapshotId: fxSnap.id,
          reportingAmount: paidStr,
          referenceType: 'payment',
          referenceId: payRow.id,
          description: `دفعة فاتورة ${invNum}`,
          createdAt: daysAgo(15),
        });
        const [freshBox] = await tx
          .select({ currentBalance: cashAccounts.currentBalance })
          .from(cashAccounts)
          .where(eq(cashAccounts.id, usdCash.id))
          .limit(1);
        const nextCashBal = addDec(freshBox?.currentBalance ?? '0.0000', paidStr, 4);
        await tx
          .update(cashAccounts)
          .set({ currentBalance: nextCashBal })
          .where(eq(cashAccounts.id, usdCash.id));
      }
    }

    await appendAuditLog(tx, {
      clinicId,
      actorUserId: dentistId,
      actorEmail: dentist?.email ?? 'admin@clinic.local',
      action: 'SAMPLE_DATA_SEEDED',
      entityType: 'clinic',
      entityId: clinicId,
      afterState: { patients: 5 },
      reason: 'Seeded 5 local test patients with full EDR, 3D odontogram history, invoices, and prescriptions',
    });
  });

  return { seeded: true, patientCount: 5 };
}

// Allow direct CLI run: npx tsx src/db/seed-local.ts
const entryScript = process.argv[1] ? path.basename(process.argv[1]) : '';
if (
  import.meta.url === `file://${process.argv[1]}` &&
  (entryScript === 'seed-local.ts' || entryScript === 'seed-local.js')
) {
  (async () => {
    runMigrations();
    const [clinic] = await db.select().from(clinics).limit(1);
    if (!clinic) {
      const seedAdminPwd = process.env['SEED_ADMIN_PASSWORD'];
      if (!seedAdminPwd || seedAdminPwd.trim().length === 0) {
        throw new Error('SEED_ADMIN_PASSWORD environment variable must be set explicitly with a strong password.');
      }
      const init = await initializeFirstClinic({
        username: 'admin',
        email: 'admin@clinic.local',
        password: seedAdminPwd,
        clinicName: 'Al-Noor Dental Clinic',
        clinicNameAr: 'عيادة النور لطب الأسنان',
        baseCurrency: 'USD',
        reportingCurrency: 'USD',
        defaultToothScheme: 'FDI',
        sypPerUsdRate: '15000',
        adminFullName: 'Dr. Hamza Al-Ahmad',
        adminFullNameAr: 'د. حمزة الأحمد',
        adminHourlyRate: '35',
      });
      const res = await seedFiveSamplePatients(init.clinic.id, init.branch.id, init.chair.id, init.user.id);
      console.log('Initialized local clinic and seeded sample patients:', res);
    } else {
      const [branch] = await db.select().from(branches).where(eq(branches.clinicId, clinic.id)).limit(1);
      const [chair] = await db.select().from(chairs).where(eq(chairs.clinicId, clinic.id)).limit(1);
      const [user] = await db.select().from(users).where(eq(users.clinicId, clinic.id)).limit(1);
      const res = await seedFiveSamplePatients(clinic.id, branch.id, chair.id, user.id);
      console.log('Seeded into existing local clinic:', res);
    }
  })().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
