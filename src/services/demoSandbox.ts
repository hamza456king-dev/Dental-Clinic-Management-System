import crypto from 'node:crypto';
import { addDec, cmpDec, mulDec, subDec, sumDec } from '../lib/decimal.ts';
import {
  buildMonthSequence,
  computeGrowthMetric,
  getCategoryMeta,
  TREATMENT_CATEGORIES,
  type ArchiveFilters,
} from './archiveAnalytics.ts';
import type {
  Appointment,
  AuditLog,
  CashAccount,
  Chair,
  Encounter,
  ExchangeRate,
  Expense,
  Material,
  MaterialLot,
  Patient,
  PatientInvoice,
  Payment,
  ProcedureExecution,
  ProcedureTemplate,
  StaffUser,
  StockMovement,
  TreatmentPlan,
} from '../types/clinic.ts';

export interface DemoSandboxState {
  sessionId: string;
  createdAt: number;
  lastTouchedAt: number;
  clinic: {
    id: string;
    name: string;
    nameAr: string;
    baseCurrency: string;
    reportingCurrency: string;
    defaultToothScheme: string;
    phone: string;
    address: string;
    addressAr: string;
  };
  branches: Array<{ id: string; clinicId: string; name: string; nameAr: string; address: string; phone: string }>;
  chairs: Chair[];
  staff: StaffUser[];
  exchangeRates: ExchangeRate[];
  patients: Patient[];
  appointments: Appointment[];
  encounters: Encounter[];
  templates: ProcedureTemplate[];
  treatmentPlans: TreatmentPlan[];
  executions: ProcedureExecution[];
  materials: Material[];
  lots: MaterialLot[];
  movements: StockMovement[];
  cashAccounts: CashAccount[];
  invoices: PatientInvoice[];
  payments: Payment[];
  expenses: Expense[];
  auditLogs: AuditLog[];
}

const DEMO_SESSIONS = new Map<string, DemoSandboxState>();
const MAX_DEMO_SESSIONS = 150;
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

function pruneDemoSessions() {
  const now = Date.now();
  for (const [id, state] of DEMO_SESSIONS.entries()) {
    if (now - state.lastTouchedAt > SESSION_TTL_MS) {
      DEMO_SESSIONS.delete(id);
    }
  }
  if (DEMO_SESSIONS.size > MAX_DEMO_SESSIONS) {
    const oldest = [...DEMO_SESSIONS.entries()].sort((a, b) => a[1].lastTouchedAt - b[1].lastTouchedAt);
    for (let i = 0; i < oldest.length - MAX_DEMO_SESSIONS; i++) {
      DEMO_SESSIONS.delete(oldest[i][0]);
    }
  }
}

const DEMO_FIRST_NAMES_AR = [
  'أحمد', 'سارة', 'عمر', 'ليلى', 'خالد', 'نور', 'يوسف', 'رنا', 'سامي', 'مايا',
  'رامي', 'دانا', 'طارق', 'هبة', 'كريم', 'يارا', 'وليد', 'زينب', 'فادي', 'لمى',
];
const DEMO_LAST_NAMES_AR = [
  'الحسن', 'الخطيب', 'منصور', 'سليمان', 'خوري', 'النجار', 'الصباغ', 'حسين', 'بدر', 'العلي',
];
const DEMO_FIRST_NAMES_EN = [
  'Ahmad', 'Sara', 'Omar', 'Layla', 'Khaled', 'Nour', 'Youssef', 'Rana', 'Sami', 'Maya',
  'Rami', 'Dana', 'Tarek', 'Heba', 'Karim', 'Yara', 'Walid', 'Zainab', 'Fadi', 'Lama',
];
const DEMO_LAST_NAMES_EN = [
  'Hassan', 'Khatib', 'Mansour', 'Suleiman', 'Khoury', 'Najjar', 'Sabbagh', 'Hussein', 'Badr', 'Al-Ali',
];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function buildDeterministicDemoState(sessionId: string): DemoSandboxState {
  const clinicId = `demo-clinic-${sessionId.slice(0, 8)}`;
  const branchId = `demo-branch-main`;
  const now = new Date();
  const currentYM = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}`;
  const months = buildMonthSequence(currentYM, 12);

  const staff: StaffUser[] = [
    {
      id: 'demo-doc-1',
      clinicId,
      branchId,
      email: 'admin.demo@sandbox.local',
      fullName: 'Dr. Tareq Al-Shami',
      fullNameAr: 'د. طارق الشامي',
      role: 'clinic_admin',
      specialty: 'Restorative & Implants',
      hourlyRate: '35.0000',
      hourlyRateCurrency: 'USD',
      isActive: true,
    },
    {
      id: 'demo-doc-2',
      clinicId,
      branchId,
      email: 'endo.demo@sandbox.local',
      fullName: 'Dr. Layla Hamdan',
      fullNameAr: 'د. ليلى حمدان',
      role: 'dentist',
      specialty: 'Endodontics',
      hourlyRate: '30.0000',
      hourlyRateCurrency: 'USD',
      isActive: true,
    },
    {
      id: 'demo-doc-3',
      clinicId,
      branchId,
      email: 'ortho.demo@sandbox.local',
      fullName: 'Dr. Mazen Haddad',
      fullNameAr: 'د. مازن حداد',
      role: 'dentist',
      specialty: 'Orthodontics & Surgery',
      hourlyRate: '28.0000',
      hourlyRateCurrency: 'USD',
      isActive: true,
    },
  ];

  const chairs: Chair[] = [
    { id: 'demo-chair-1', clinicId, branchId, code: 'CH-01', name: 'Suite 1 (Main)', nameAr: 'غرفة العلاج 1', isActive: true },
    { id: 'demo-chair-2', clinicId, branchId, code: 'CH-02', name: 'Suite 2 (Endo)', nameAr: 'غرفة العلاج 2', isActive: true },
  ];

  const exchangeRates: ExchangeRate[] = [
    {
      id: 'demo-fx-usd-syp',
      fromCurrency: 'USD',
      toCurrency: 'SYP',
      rate: '13500.000000',
      source: 'demo_reference',
      effectiveAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
      isActive: true,
    },
    {
      id: 'demo-fx-syp-usd',
      fromCurrency: 'SYP',
      toCurrency: 'USD',
      rate: '0.000074',
      source: 'demo_reference',
      effectiveAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
      isActive: true,
    },
  ];

  const templates: ProcedureTemplate[] = [
    { id: 'demo-tpl-rest', code: 'REST-COMP', name: 'Composite Restoration', nameAr: 'حشوة تجميلية ضوئية', category: 'restorative', defaultPrice: '55.0000', currencyCode: 'USD', currentVersionNumber: 1 },
    { id: 'demo-tpl-endo', code: 'ENDO-MOLAR', name: 'Root Canal Treatment', nameAr: 'علاج جذور وعصب', category: 'endodontics', defaultPrice: '140.0000', currencyCode: 'USD', currentVersionNumber: 1 },
    { id: 'demo-tpl-pros', code: 'PROS-ZIRC', name: 'Zirconia Crown', nameAr: 'تلبيسة زيركون', category: 'prosthodontics', defaultPrice: '210.0000', currencyCode: 'USD', currentVersionNumber: 1 },
    { id: 'demo-tpl-surg', code: 'SURG-EXT', name: 'Surgical Extraction', nameAr: 'قلع جراحي', category: 'surgery', defaultPrice: '75.0000', currencyCode: 'USD', currentVersionNumber: 1 },
    { id: 'demo-tpl-prev', code: 'PREV-SCAL', name: 'Scaling & Polishing', nameAr: 'تنظيف لثة وتلميع', category: 'preventive', defaultPrice: '40.0000', currencyCode: 'USD', currentVersionNumber: 1 },
    { id: 'demo-tpl-impl', code: 'IMPL-UNIT', name: 'Dental Implant', nameAr: 'زراعة سن تيتانيوم', category: 'implants', defaultPrice: '480.0000', currencyCode: 'USD', currentVersionNumber: 1 },
    { id: 'demo-tpl-orth', code: 'ORTH-ADJ', name: 'Orthodontic Adjustment', nameAr: 'جلسة تقويم أسنان', category: 'orthodontics', defaultPrice: '65.0000', currencyCode: 'USD', currentVersionNumber: 1 },
  ];

  // Synthetic Patients (32 patients, zero real data!)
  const patients: Patient[] = [];
  for (let i = 0; i < 32; i++) {
    const fnIdx = i % DEMO_FIRST_NAMES_AR.length;
    const lnIdx = (i * 3) % DEMO_LAST_NAMES_AR.length;
    patients.push({
      id: `demo-pat-${pad2(i + 1)}`,
      fileNumber: `D-${1001 + i}`,
      fullName: `${DEMO_FIRST_NAMES_EN[fnIdx]} ${DEMO_LAST_NAMES_EN[lnIdx]}`,
      fullNameAr: `${DEMO_FIRST_NAMES_AR[fnIdx]} ${DEMO_LAST_NAMES_AR[lnIdx]}`,
      phone: `+963 900 100 ${String(100 + i)}`,
      gender: fnIdx % 2 === 0 ? 'male' : 'female',
      dateOfBirth: `${1978 + (i % 24)}-${pad2((i % 12) + 1)}-${pad2((i % 27) + 1)}`,
      address: i % 2 === 0 ? 'دمشق - المزة (بيانات تجريبية)' : 'دمشق - أبو رمانة (بيانات تجريبية)',
      primaryDentistId: staff[i % staff.length].id,
      allergies:
        i % 7 === 0
          ? [{ id: `demo-alg-${i}`, patientId: `demo-pat-${pad2(i + 1)}`, allergen: 'Penicillin', severity: 'severe', reaction: 'Rash', isActive: true }]
          : [],
      medicalHistory: null,
    });
  }

  // Materials + FEFO Lots (including near-expiry and expired lot to illustrate FEFO alert safely)
  const addDays = (days: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const lots: MaterialLot[] = [
    {
      id: 'demo-lot-comp-exp',
      materialId: 'demo-mat-comp',
      lotNumber: 'LOT-CMP-EXP',
      expiryDate: addDays(-12),
      initialBaseQty: '4.0000',
      remainingBaseQty: '1.2000',
      unitCostOriginal: '8.000000',
      currencyCode: 'USD',
      unitCostReporting: '8.000000',
      status: 'expired',
    },
    {
      id: 'demo-lot-comp-1',
      materialId: 'demo-mat-comp',
      lotNumber: 'LOT-CMP-SOON',
      expiryDate: addDays(18),
      initialBaseQty: '24.0000',
      remainingBaseQty: '8.5000',
      unitCostOriginal: '7.500000',
      currencyCode: 'USD',
      unitCostReporting: '7.500000',
      status: 'active',
    },
    {
      id: 'demo-lot-comp-2',
      materialId: 'demo-mat-comp',
      lotNumber: 'LOT-CMP-2027',
      expiryDate: addDays(290),
      initialBaseQty: '40.0000',
      remainingBaseQty: '40.0000',
      unitCostOriginal: '7.200000',
      currencyCode: 'USD',
      unitCostReporting: '7.200000',
      status: 'active',
    },
    {
      id: 'demo-lot-anes-1',
      materialId: 'demo-mat-anes',
      lotNumber: 'LOT-ANS-11',
      expiryDate: addDays(22),
      initialBaseQty: '100.0000',
      remainingBaseQty: '22.0000',
      unitCostOriginal: '0.850000',
      currencyCode: 'USD',
      unitCostReporting: '0.850000',
      status: 'active',
    },
    {
      id: 'demo-lot-endo-1',
      materialId: 'demo-mat-endo',
      lotNumber: 'LOT-END-09',
      expiryDate: addDays(195),
      initialBaseQty: '60.0000',
      remainingBaseQty: '38.0000',
      unitCostOriginal: '2.400000',
      currencyCode: 'USD',
      unitCostReporting: '2.400000',
      status: 'active',
    },
    {
      id: 'demo-lot-impl-1',
      materialId: 'demo-mat-impl',
      lotNumber: 'LOT-IMP-44',
      expiryDate: addDays(410),
      initialBaseQty: '12.0000',
      remainingBaseQty: '3.0000',
      unitCostOriginal: '145.000000',
      currencyCode: 'USD',
      unitCostReporting: '145.000000',
      status: 'active',
    },
  ];

  const materials: Material[] = [
    {
      id: 'demo-mat-comp',
      sku: 'CMP-A2',
      name: 'Nano Composite A2',
      nameAr: 'كمبوزيت تجميلي A2',
      category: 'restorative',
      baseUnitCode: 'g',
      minStockLevel: '15.0000',
      availableValidQty: '48.5000',
      isLowStock: false,
      expiringSoonCount: 1,
      expiredCount: 1,
      lots: lots.filter((l) => l.materialId === 'demo-mat-comp'),
    },
    {
      id: 'demo-mat-anes',
      sku: 'ANS-ART',
      name: 'Articaine Carpules',
      nameAr: 'أمبولات تخدير أرتيكائين',
      category: 'anesthetic',
      baseUnitCode: 'cartridge',
      minStockLevel: '30.0000',
      availableValidQty: '22.0000',
      isLowStock: true,
      expiringSoonCount: 1,
      expiredCount: 0,
      lots: lots.filter((l) => l.materialId === 'demo-mat-anes'),
    },
    {
      id: 'demo-mat-endo',
      sku: 'END-GP',
      name: 'Gutta Percha & Sealer',
      nameAr: 'أقماع غوتا بيركا',
      category: 'endodontic',
      baseUnitCode: 'unit',
      minStockLevel: '15.0000',
      availableValidQty: '38.0000',
      isLowStock: false,
      expiringSoonCount: 0,
      expiredCount: 0,
      lots: lots.filter((l) => l.materialId === 'demo-mat-endo'),
    },
    {
      id: 'demo-mat-impl',
      sku: 'IMP-TI',
      name: 'Titanium Implant Fixture',
      nameAr: 'زرعة تيتانيوم سويسرية',
      category: 'prosthetic',
      baseUnitCode: 'unit',
      minStockLevel: '4.0000',
      availableValidQty: '3.0000',
      isLowStock: true,
      expiringSoonCount: 0,
      expiredCount: 0,
      lots: lots.filter((l) => l.materialId === 'demo-mat-impl'),
    },
  ];

  // Generate 12 months of realistic approved executions, encounters, appointments, invoices & payments
  const executions: ProcedureExecution[] = [];
  const encounters: Encounter[] = [];
  const appointments: Appointment[] = [];
  const treatmentPlans: TreatmentPlan[] = [];
  const invoices: PatientInvoice[] = [];
  const payments: Payment[] = [];
  const expenses: Expense[] = [];
  const movements: StockMovement[] = [];
  const auditLogs: AuditLog[] = [];

  const toothCodes = ['11', '12', '14', '16', '21', '24', '26', '36', '37', '46', '47'];

  // Deterministic growing volume pattern across 12 months
  const monthlyCategoryMatrix: Array<Record<string, number>> = [
    { restorative: 4, endodontics: 2, preventive: 2, surgery: 1 },
    { restorative: 5, endodontics: 2, preventive: 2, surgery: 1, prosthodontics: 1 },
    { restorative: 5, endodontics: 3, preventive: 3, surgery: 1, orthodontics: 1 },
    { restorative: 6, endodontics: 3, preventive: 2, prosthodontics: 1, surgery: 2 },
    { restorative: 6, endodontics: 3, preventive: 3, implants: 1, orthodontics: 1 },
    { restorative: 7, endodontics: 4, preventive: 3, prosthodontics: 2, surgery: 1 },
    { restorative: 7, endodontics: 3, preventive: 4, prosthodontics: 2, implants: 1, orthodontics: 1 },
    { restorative: 8, endodontics: 4, preventive: 3, surgery: 2, prosthodontics: 2 },
    { restorative: 9, endodontics: 4, preventive: 4, implants: 1, orthodontics: 2, surgery: 1 },
    { restorative: 10, endodontics: 5, preventive: 4, prosthodontics: 2, implants: 2 },
    { restorative: 11, endodontics: 5, preventive: 5, prosthodontics: 3, surgery: 2, orthodontics: 2 },
    { restorative: 8, endodontics: 4, preventive: 3, prosthodontics: 2, implants: 1, surgery: 1 },
  ];

  let execSeq = 1;
  let invSeq = 1;
  let totalUsdCash = '0.0000';
  let totalSypCash = '0.0000';

  months.forEach((ym, mIdx) => {
    const [year, month] = ym.split('-').map(Number);
    const counts = monthlyCategoryMatrix[mIdx] ?? monthlyCategoryMatrix[0];

    // Add 2 monthly operating expenses
    expenses.push({
      id: `demo-exp-rent-${ym}`,
      category: 'rent',
      description: `إيجار ومصاريف تشغيل شهر ${ym}`,
      cashAccountId: 'demo-cash-usd',
      amount: '420.0000',
      currencyCode: 'USD',
      reportingAmount: '420.0000',
      expenseDate: `${ym}-05`,
      status: 'posted',
    });

    Object.entries(counts).forEach(([cat, qty]) => {
      const tpl = templates.find((t) => t.category === cat) ?? templates[0];
      for (let i = 0; i < qty; i++) {
        const day = Math.min(26, Math.max(1, ((execSeq * 3) % 26) + 1));
        const isoDate = new Date(Date.UTC(year, month - 1, day, 9 + (i % 7), (i % 2) * 30, 0)).toISOString();
        const patient = patients[(execSeq * 5 + mIdx) % patients.length];
        const dentist =
          cat === 'endodontics'
            ? staff[1]
            : cat === 'orthodontics' || cat === 'surgery'
              ? staff[2]
              : staff[0];
        const encId = `demo-enc-${execSeq}`;
        const execId = `demo-exec-${execSeq}`;
        const tooth = toothCodes[execSeq % toothCodes.length];

        encounters.push({
          id: encId,
          patientId: patient.id,
          appointmentId: `demo-appt-${execSeq}`,
          dentistId: dentist.id,
          chairId: chairs[execSeq % chairs.length].id,
          status: 'closed',
          chiefComplaint: tpl.nameAr,
          examinationFindings: `فحص سريري تجريبي — السن ${tooth}`,
          startedAt: isoDate,
          notes: [],
        });

        appointments.push({
          id: `demo-appt-${execSeq}`,
          patientId: patient.id,
          dentistId: dentist.id,
          chairId: chairs[execSeq % chairs.length].id,
          startTime: isoDate,
          endTime: new Date(new Date(isoDate).getTime() + 45 * 60000).toISOString(),
          status: 'completed',
          reason: tpl.nameAr,
          notes: null,
          encounterId: encId,
        });

        const priceUsd = tpl.defaultPrice;
        const matCost = cat === 'implants' ? '145.0000' : cat === 'prosthodontics' ? '45.0000' : '9.5000';
        const laborCost = mulDec(dentist.hourlyRate, '0.750000', 4);
        const overheadCost = '11.0000';
        const totalCost = sumDec([matCost, laborCost, overheadCost], 4);
        const profit = subDec(priceUsd, totalCost, 4);
        const marginPct = cmpDec(priceUsd, '0') > 0 ? String(Math.round((Number(profit) / Number(priceUsd)) * 10000) / 100) : '0';

        executions.push({
          id: execId,
          encounterId: encId,
          patientId: patient.id,
          planItemId: null,
          templateId: tpl.id,
          templateVersionId: `${tpl.id}-v1`,
          dentistId: dentist.id,
          chairId: chairs[execSeq % chairs.length].id,
          toothNumber: tooth,
          status: execSeq % 5 === 0 ? 'approved' : 'invoiced',
          durationMinutes: 45,
          agreedPrice: priceUsd,
          currencyCode: 'USD',
          reportingPrice: priceUsd,
          externalLabCost: cat === 'prosthodontics' ? '38.0000' : '0.0000',
          overheadCost,
          approvedAt: isoDate,
          notes: `تنفيذ علاجي تدريبي — ${tpl.nameAr}`,
          costSnapshot: {
            id: `demo-snap-${execSeq}`,
            executionId: execId,
            currencyCode: 'USD',
            materialsCost: matCost,
            laborCost,
            externalLabCost: cat === 'prosthodontics' ? '38.0000' : '0.0000',
            overheadCost,
            depreciationCost: '0.0000',
            totalActualCost: totalCost,
            netRevenue: priceUsd,
            profit,
            marginPercent: marginPct,
            isIncomplete: false,
            incompleteReason: null,
          },
        });

        // Add paired invoices (mix of USD and SYP)
        if (execSeq % 5 !== 0) {
          const isSyp = execSeq % 4 === 0;
          const invCurrency = isSyp ? 'SYP' : 'USD';
          const invTotal = isSyp ? mulDec(priceUsd, '13500', 0) : priceUsd;
          const paidFull = execSeq % 6 !== 0;
          const paidAmt = paidFull ? invTotal : mulDec(invTotal, '0.5', isSyp ? 0 : 4);
          const balance = subDec(invTotal, paidAmt, isSyp ? 0 : 4);
          const invId = `demo-inv-${invSeq}`;

          invoices.push({
            id: invId,
            patientId: patient.id,
            invoiceNumber: `DEMO-${2026}-${String(invSeq).padStart(4, '0')}`,
            currencyCode: invCurrency,
            subtotal: invTotal,
            discountAmount: '0.0000',
            creditNoteTotal: '0.0000',
            totalAmount: invTotal,
            paidAmount: paidAmt,
            balanceDue: balance,
            reportingTotal: priceUsd,
            status: paidFull ? 'paid' : 'partially_paid',
            issuedAt: isoDate,
            lines: [
              {
                id: `demo-line-${invSeq}`,
                description: `${tpl.nameAr} (Tooth ${tooth})`,
                quantity: '1',
                unitPrice: invTotal,
                lineTotal: invTotal,
              },
            ],
          });

          const repPaid = paidFull ? priceUsd : mulDec(priceUsd, '0.5', 4);
          payments.push({
            id: `demo-pay-${invSeq}`,
            patientId: patient.id,
            invoiceId: invId,
            cashAccountId: isSyp ? 'demo-cash-syp' : 'demo-cash-usd',
            amount: paidAmt,
            currencyCode: invCurrency,
            reportingAmount: repPaid,
            paymentMethod: 'cash',
            referenceNote: 'دفعة تدريبية (Demo)',
            receivedAt: isoDate,
          });

          if (isSyp) {
            totalSypCash = addDec(totalSypCash, paidAmt, 0);
          } else {
            totalUsdCash = addDec(totalUsdCash, paidAmt, 4);
          }
          invSeq += 1;
        }

        execSeq += 1;
      }
    });
  });

  // Add 3 today appointments so "Today's Desk" looks active immediately
  const todayBase = new Date();
  [9, 11, 14].forEach((hour, idx) => {
    const start = new Date(Date.UTC(todayBase.getUTCFullYear(), todayBase.getUTCMonth(), todayBase.getUTCDate(), hour, 0, 0));
    appointments.unshift({
      id: `demo-today-${idx + 1}`,
      patientId: patients[idx].id,
      dentistId: staff[idx % staff.length].id,
      chairId: chairs[idx % chairs.length].id,
      startTime: start.toISOString(),
      endTime: new Date(start.getTime() + 45 * 60000).toISOString(),
      status: idx === 0 ? 'in_chair' : idx === 1 ? 'arrived' : 'confirmed',
      reason: idx === 0 ? 'حشوة تجميلية ضوئية' : idx === 1 ? 'علاج جذور وعصب' : 'متابعة تقويم',
      notes: 'موعد تدريبي لليوم',
      encounterId: null,
    });
  });

  // Add 1 draft execution & 1 unexecuted treatment plan (to prove analytics exclude them!)
  executions.unshift({
    id: 'demo-exec-draft-sample',
    encounterId: 'demo-enc-draft',
    patientId: patients[0].id,
    planItemId: null,
    templateId: templates[0].id,
    templateVersionId: `${templates[0].id}-v1`,
    dentistId: staff[0].id,
    chairId: chairs[0].id,
    toothNumber: '16',
    status: 'draft',
    durationMinutes: 30,
    agreedPrice: '55.0000',
    currencyCode: 'USD',
    reportingPrice: '55.0000',
    externalLabCost: '0.0000',
    overheadCost: '0.0000',
    approvedAt: null,
    notes: 'مسودة قيد المراجعة — لا تُحتسب في التحليلات حتى الاعتماد',
    costSnapshot: null,
  });

  treatmentPlans.push({
    id: 'demo-plan-1',
    patientId: patients[0].id,
    dentistId: staff[0].id,
    title: 'خطة علاج ترميمي وتأهيل (تقديرية)',
    status: 'proposed',
    createdAt: new Date().toISOString(),
    items: [
      {
        id: 'demo-pitem-1',
        planId: 'demo-plan-1',
        templateId: templates[2].id,
        templateVersionId: `${templates[2].id}-v1`,
        toothNumber: '14',
        quantity: '1',
        estimatedUnitPrice: '210.0000',
        estimatedCost: '112.0000',
        currencyCode: 'USD',
        status: 'planned',
        notes: 'تقديري فقط — لا يخصم مخزوناً',
      },
    ],
  });

  movements.push({
    id: 'demo-mov-1',
    materialId: 'demo-mat-comp',
    lotId: 'demo-lot-comp-1',
    movementType: 'consumption',
    quantityBase: '-0.5000',
    unitCostReporting: '7.500000',
    totalCostReporting: '3.7500',
    referenceType: 'procedure_execution',
    reason: 'استهلاك FEFO تجريبي',
    createdAt: new Date().toISOString(),
  });

  auditLogs.push({
    id: 'demo-aud-0001',
    chainSeq: 1,
    actorEmail: 'admin.demo@sandbox.local',
    actorName: staff[0].fullName,
    actorNameAr: staff[0].fullNameAr,
    actorRole: staff[0].role,
    isDemo: true,
    action: 'DEMO_SANDBOX_INITIALIZED',
    entityType: 'clinic',
    entityId: clinicId,
    reason: 'بيئة تجربة معزولة (وضع تجريبي) ببيانات اصطناعية غير حقيقية',
    createdAt: new Date().toISOString(),
  });

  const cashAccounts: CashAccount[] = [
    { id: 'demo-cash-usd', name: 'USD Demo Cash Box', nameAr: 'الصندوق الرئيسي (USD - تجريبي)', accountType: 'cash', currencyCode: 'USD', currentBalance: totalUsdCash },
    { id: 'demo-cash-syp', name: 'SYP Demo Reception Box', nameAr: 'صندوق الاستقبال (SYP - تجريبي)', accountType: 'cash', currencyCode: 'SYP', currentBalance: totalSypCash },
  ];

  return {
    sessionId,
    createdAt: Date.now(),
    lastTouchedAt: Date.now(),
    clinic: {
      id: clinicId,
      name: 'Al-Nour Modern Dental (Demo)',
      nameAr: 'عيادة النور التخصصية (نسخة تجريبية)',
      baseCurrency: 'USD',
      reportingCurrency: 'USD',
      defaultToothScheme: 'FDI',
      phone: '+963 11 000 0000',
      address: 'Damascus — Synthetic Demo Sandbox',
      addressAr: 'دمشق — بيئة تجريبية اصطناعية معزولة',
    },
    branches: [
      { id: branchId, clinicId, name: 'Main Branch (Demo)', nameAr: 'الفرع الرئيسي (تجريبي)', address: 'Synthetic Sandbox', phone: '+963 11 000 0000' },
    ],
    chairs,
    staff,
    exchangeRates,
    patients,
    appointments,
    encounters,
    templates,
    treatmentPlans,
    executions,
    materials,
    lots,
    movements,
    cashAccounts,
    invoices,
    payments,
    expenses,
    auditLogs,
  };
}

export function createDemoSession(): DemoSandboxState {
  pruneDemoSessions();
  const sessionId = crypto.randomUUID();
  const state = buildDeterministicDemoState(sessionId);
  DEMO_SESSIONS.set(sessionId, state);
  return state;
}

export function getDemoSession(sessionId: string): DemoSandboxState | null {
  pruneDemoSessions();
  const found = DEMO_SESSIONS.get(sessionId);
  if (!found) return null;
  found.lastTouchedAt = Date.now();
  return found;
}

export function resetDemoSession(sessionId: string): DemoSandboxState {
  const fresh = buildDeterministicDemoState(sessionId);
  DEMO_SESSIONS.set(sessionId, fresh);
  return fresh;
}

export function destroyDemoSession(sessionId: string): void {
  DEMO_SESSIONS.delete(sessionId);
}

export function computeDemoReportSummary(state: DemoSandboxState) {
  const invoicedExecs = state.executions.filter((e) => e.status === 'invoiced');
  const approvedUnbilled = state.executions.filter((e) => e.status === 'approved');
  const totalProductionUSD = sumDec(state.invoices.map((inv) => inv.reportingTotal), 2);
  const unbilledApprovedUSD = sumDec(approvedUnbilled.map((e) => e.reportingPrice), 2);
  const totalActualCostUSD = sumDec(invoicedExecs.map((e) => e.costSnapshot?.totalActualCost ?? '0'), 2);
  const totalCollectionsUSD = sumDec(state.payments.map((p) => p.reportingAmount), 2);
  const totalExpensesUSD = sumDec(state.expenses.map((x) => x.reportingAmount), 2);
  // Exact accounting identity: Billed Production - Collections = Receivables
  const totalReceivablesUSD = subDec(totalProductionUSD, totalCollectionsUSD, 2);
  const totalProfitUSD = subDec(totalProductionUSD, totalActualCostUSD, 2);

  // Sync cash boxes strictly from payments so sum(cashBoxes in USD) === totalCollectionsUSD
  const usdPaid = sumDec(
    state.payments.filter((p) => p.currencyCode === 'USD').map((p) => p.amount),
    2,
  );
  const sypPaid = sumDec(
    state.payments.filter((p) => p.currencyCode === 'SYP').map((p) => p.amount),
    0,
  );
  const usdAcc = state.cashAccounts.find((c) => c.currencyCode === 'USD');
  const sypAcc = state.cashAccounts.find((c) => c.currencyCode === 'SYP');
  if (usdAcc) usdAcc.currentBalance = usdPaid;
  if (sypAcc) sypAcc.currentBalance = sypPaid;

  const todayStr = new Date().toISOString().slice(0, 10);
  const totalInventoryValuationUSD = sumDec(
    state.lots
      .filter((l) => l.status === 'active' && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, '0') > 0)
      .map((l) => mulDec(l.remainingBaseQty, l.unitCostReporting, 4)),
    2,
  );

  return {
    totalProductionUSD,
    unbilledApprovedUSD,
    totalCollectionsUSD,
    totalReceivablesUSD,
    totalExpensesUSD,
    totalActualCostUSD,
    totalProfitUSD,
    totalInventoryValuationUSD,
    totalEstimatedPlanCostUSD: '112.00',
    incompleteSnapshotCount: 0,
  };
}

/**
 * Computes Archive Analytics strictly over Demo approved/invoiced executions
 * using the exact same DISTINCT rules & growth formulas as PostgreSQL production queries.
 */
export function computeDemoArchivePayload(state: DemoSandboxState, filters: Omit<ArchiveFilters, 'clinicId'>) {
  const now = new Date();
  const currentYM = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}`;
  const monthCount = Math.min(Math.max(Number(filters.months) || 12, 2), 24);
  const monthList = buildMonthSequence(currentYM, monthCount);

  const tplMap = new Map(state.templates.map((t) => [t.id, t]));
  const patMap = new Map(state.patients.map((p) => [p.id, p]));
  const docMap = new Map(state.staff.map((s) => [s.id, s]));

  const filtered = state.executions.filter((e) => {
    if (!e.approvedAt) return false;
    if (filters.status === 'approved' && e.status !== 'approved') return false;
    if (filters.status === 'invoiced' && e.status !== 'invoiced') return false;
    if (e.status !== 'approved' && e.status !== 'invoiced') return false;
    const ym = e.approvedAt.slice(0, 7);
    const dStr = e.approvedAt.slice(0, 10);
    if (filters.dateFrom && dStr < filters.dateFrom) return false;
    if (filters.dateTo && dStr > filters.dateTo) return false;
    if (!filters.dateFrom && !filters.dateTo && !monthList.includes(ym)) return false;
    const tpl = tplMap.get(e.templateId);
    if (filters.category && filters.category !== 'all' && tpl?.category !== filters.category) return false;
    if (filters.dentistId && filters.dentistId !== 'all' && e.dentistId !== filters.dentistId) return false;
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const pat = patMap.get(e.patientId);
      const hay = `${tpl?.name ?? ''} ${tpl?.nameAr ?? ''} ${pat?.fullName ?? ''} ${pat?.fullNameAr ?? ''} ${pat?.fileNumber ?? ''} ${e.toothNumber ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const procSet = new Set(filtered.map((e) => e.id));
  const caseSet = new Set(filtered.map((e) => e.encounterId));
  const patientSet = new Set(filtered.map((e) => e.patientId));
  const catSet = new Set(filtered.map((e) => tplMap.get(e.templateId)?.category ?? 'uncategorized'));

  const byMonthCat = new Map<string, Record<string, number>>();
  const byMonthDistinct = new Map<string, { procs: Set<string>; cases: Set<string>; pats: Set<string>; rev: string[] }>();
  for (const ym of monthList) {
    byMonthCat.set(ym, {});
    byMonthDistinct.set(ym, { procs: new Set(), cases: new Set(), pats: new Set(), rev: [] });
  }

  for (const e of filtered) {
    const ym = e.approvedAt!.slice(0, 7);
    const cat = tplMap.get(e.templateId)?.category ?? 'uncategorized';
    const catMap = byMonthCat.get(ym) ?? {};
    catMap[cat] = (catMap[cat] ?? 0) + 1;
    byMonthCat.set(ym, catMap);

    const d = byMonthDistinct.get(ym) ?? { procs: new Set(), cases: new Set(), pats: new Set(), rev: [] };
    d.procs.add(e.id);
    d.cases.add(e.encounterId);
    d.pats.add(e.patientId);
    d.rev.push(e.reportingPrice);
    byMonthDistinct.set(ym, d);
  }

  const catAgg = new Map<string, { procs: Set<string>; cases: Set<string>; pats: Set<string>; rev: string[] }>();
  const tplAgg = new Map<string, { tpl: ProcedureTemplate; procs: Set<string>; cases: Set<string>; pats: Set<string>; rev: string[] }>();
  for (const e of filtered) {
    const tpl = tplMap.get(e.templateId)!;
    const cat = tpl?.category ?? 'uncategorized';
    if (!catAgg.has(cat)) catAgg.set(cat, { procs: new Set(), cases: new Set(), pats: new Set(), rev: [] });
    const ca = catAgg.get(cat)!;
    ca.procs.add(e.id);
    ca.cases.add(e.encounterId);
    ca.pats.add(e.patientId);
    ca.rev.push(e.reportingPrice);

    if (tpl) {
      if (!tplAgg.has(tpl.id)) tplAgg.set(tpl.id, { tpl, procs: new Set(), cases: new Set(), pats: new Set(), rev: [] });
      const ta = tplAgg.get(tpl.id)!;
      ta.procs.add(e.id);
      ta.cases.add(e.encounterId);
      ta.pats.add(e.patientId);
      ta.rev.push(e.reportingPrice);
    }
  }

  const categories = [...catAgg.entries()]
    .map(([code, v]) => ({
      ...getCategoryMeta(code),
      procedureCount: v.procs.size,
      visitCount: v.cases.size,
      patientCount: v.pats.size,
      revenueUSD: sumDec(v.rev, 4),
    }))
    .sort((a, b) => b.procedureCount - a.procedureCount);

  const series = monthList.map((ym) => {
    const counts = byMonthCat.get(ym) ?? {};
    return {
      month: ym,
      isCurrentMonth: ym === currentYM,
      totalProcedures: Object.values(counts).reduce((a, b) => a + b, 0),
      byCategory: counts,
      ...counts,
    };
  });

  const trend = monthList.map((ym, idx) => {
    const cur = byMonthDistinct.get(ym)!;
    const prev = idx > 0 ? byMonthDistinct.get(monthList[idx - 1])! : { procs: new Set(), cases: new Set(), pats: new Set(), rev: [] };
    return {
      month: ym,
      previousMonth: idx > 0 ? monthList[idx - 1] : '',
      isCurrentMonth: ym === currentYM,
      procedureCount: cur.procs.size,
      previousProcedureCount: prev.procs.size,
      visitCount: cur.cases.size,
      previousVisitCount: prev.cases.size,
      patientCount: cur.pats.size,
      previousPatientCount: prev.pats.size,
      revenueUSD: sumDec(cur.rev, 4),
      procedureGrowth: computeGrowthMetric(cur.procs.size, prev.procs.size),
      visitGrowth: computeGrowthMetric(cur.cases.size, prev.cases.size),
    };
  });

  const latest = trend[trend.length - 1];
  const prev = trend[trend.length - 2];

  const totalExecCount = procSet.size;
  const treatments = [...tplAgg.values()]
    .map(({ tpl, procs, cases, pats, rev }) => ({
      templateId: tpl.id,
      code: tpl.code,
      name: tpl.name,
      nameAr: tpl.nameAr,
      category: tpl.category,
      categoryMeta: getCategoryMeta(tpl.category),
      procedureCount: procs.size,
      visitCount: cases.size,
      patientCount: pats.size,
      sharePercent: totalExecCount > 0 ? Math.round((procs.size / totalExecCount) * 1000) / 10 : 0,
      totalRevenueUSD: sumDec(rev, 4),
    }))
    .sort((a, b) => b.procedureCount - a.procedureCount);

  const casesRows = filtered
    .slice()
    .sort((a, b) => (b.approvedAt ?? '').localeCompare(a.approvedAt ?? ''))
    .map((e) => {
      const tpl = tplMap.get(e.templateId)!;
      const pat = patMap.get(e.patientId)!;
      const doc = docMap.get(e.dentistId)!;
      return {
        executionId: e.id,
        encounterId: e.encounterId,
        patientId: e.patientId,
        fileNumber: pat?.fileNumber ?? 'DEMO',
        patientName: pat?.fullName ?? 'Demo Patient',
        patientNameAr: pat?.fullNameAr ?? 'مريض تجريبي',
        treatmentCode: tpl?.code ?? 'DEMO',
        treatmentName: tpl?.name ?? 'Treatment',
        treatmentNameAr: tpl?.nameAr ?? 'علاج',
        category: tpl?.category ?? 'restorative',
        categoryMeta: getCategoryMeta(tpl?.category ?? 'restorative'),
        toothNumber: e.toothNumber,
        status: e.status,
        durationMinutes: e.durationMinutes,
        reportingPriceUSD: e.reportingPrice,
        currencyCode: e.currencyCode,
        agreedPrice: e.agreedPrice,
        approvedAt: e.approvedAt,
        notes: e.notes,
        dentistName: doc?.fullName ?? 'Demo Dentist',
        dentistNameAr: doc?.fullNameAr ?? 'طبيب تجريبي',
        branchName: 'Main Branch (Demo)',
        branchNameAr: 'الفرع الرئيسي (تجريبي)',
      };
    });

  const tz = filters.timezone || 'Asia/Kuwait';
  return {
    summary: {
      timezone: tz,
      timezoneSource: 'demo_server_default',
      dateBasis: 'demo_approved_at' as const,
      dateBasisNote: 'بيانات تجريبية معزولة في الذاكرة — تُجمَّع مؤقتاً حسب تاريخ الاعتماد لحين اعتماد عمود performed_at.',
      currentMonth: currentYM,
      previousMonth: prev?.month ?? '',
      kpis: {
        procedureCount: procSet.size,
        visitCount: caseSet.size,
        patientCount: patientSet.size,
        treatmentTypeCount: catSet.size,
        totalRevenueUSD: sumDec(filtered.map((e) => e.reportingPrice), 4),
        topTreatment: categories[0]
          ? {
              category: categories[0].code,
              ...getCategoryMeta(categories[0].code),
              procedureCount: categories[0].procedureCount,
              visitCount: categories[0].visitCount,
              patientCount: categories[0].patientCount,
            }
          : null,
        momProcedureGrowth: latest?.procedureGrowth ?? computeGrowthMetric(0, 0),
        momVisitGrowth: latest?.visitGrowth ?? computeGrowthMetric(0, 0),
        momPatientGrowth: computeGrowthMetric(latest?.patientCount ?? 0, prev?.patientCount ?? 0),
      },
      classificationAudit: {
        supportedCategories: Object.values(TREATMENT_CATEGORIES),
        activeClinicCategories: state.templates.map((t) => t.category),
        unmappedCategories: [],
        hasClassificationGap: false,
      },
      sourceOfTruth: 'demo_in_memory_sandbox (isolated from production PostgreSQL public schema)',
    },
    frequency: {
      timezone: tz,
      dateBasis: 'demo_approved_at' as const,
      currentMonth: currentYM,
      months: monthList,
      categories,
      series,
      totalProceduresSum: series.reduce((a, b) => a + b.totalProcedures, 0),
    },
    trends: {
      timezone: tz,
      dateBasis: 'demo_approved_at' as const,
      currentMonth: currentYM,
      trend,
      qoq:
        trend.length >= 6
          ? {
              currentQuarterVisits: trend.slice(-3).reduce((s, r) => s + r.visitCount, 0),
              previousQuarterVisits: trend.slice(-6, -3).reduce((s, r) => s + r.visitCount, 0),
              growth: computeGrowthMetric(
                trend.slice(-3).reduce((s, r) => s + r.visitCount, 0),
                trend.slice(-6, -3).reduce((s, r) => s + r.visitCount, 0),
              ),
            }
          : null,
    },
    treatments,
    cases: {
      rows: casesRows,
      pagination: { page: 1, pageSize: Math.max(casesRows.length, 100), total: filtered.length, totalPages: 1 },
    },
  };
}
