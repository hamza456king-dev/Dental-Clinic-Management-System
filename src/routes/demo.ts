import { Router, type NextFunction, type Request, type Response } from 'express';
import { addDec, cmpDec, mulDec, subDec, sumDec } from '../lib/decimal.ts';
import {
  computeDemoArchivePayload,
  computeDemoReportSummary,
  createDemoSession,
  destroyDemoSession,
  getDemoSession,
  resetDemoSession,
  type DemoSandboxState,
} from '../services/demoSandbox.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { resolveServerClinicTimezone } from '../services/archiveAnalytics.ts';
import {
  getLocalTodayDateStr,
  isValidFdiTooth,
  isValidPhone,
  isWithinLength,
  normalizeNameForCompare,
  normalizePhoneForCompare,
  TEXT_LIMITS,
} from '../lib/validation.ts';

interface DemoRequest extends Request {
  demoSession?: DemoSandboxState;
}

export const demoRouter = Router();

const demoRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
  keyPrefix: 'demo-sandbox',
});

demoRouter.use('/demo', demoRateLimiter);

function requireDemoSession(req: DemoRequest, res: Response, next: NextFunction): void {
  const token = req.header('X-Demo-Session') || '';
  if (!token.startsWith('demo_')) {
    res.status(401).json({ error: 'DEMO_SESSION_REQUIRED' });
    return;
  }
  const sessionId = token.slice('demo_'.length);
  const state = getDemoSession(sessionId);
  if (!state) {
    res.status(404).json({ error: 'DEMO_SESSION_EXPIRED' });
    return;
  }
  req.demoSession = state;
  next();
}

demoRouter.post('/demo/session', (_req, res) => {
  const state = createDemoSession();
  res.status(201).json({
    demoToken: `demo_${state.sessionId}`,
    mode: 'DEMO_SANDBOX_ISOLATED',
    storageBackend: 'in_memory_isolated_map',
    clinic: state.clinic,
  });
});

demoRouter.get('/demo/overview', requireDemoSession, (req: DemoRequest, res) => {
  const state = req.demoSession!;
  res.json({
    mode: 'DEMO_SANDBOX_ISOLATED',
    storageBackend: 'in_memory_isolated_map',
    bootstrap: {
      needsSetup: false,
      clinic: state.clinic,
      branches: state.branches,
      chairs: state.chairs,
      staff: state.staff,
      exchangeRates: state.exchangeRates,
      user: state.staff[0],
      permissions: [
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
      ],
    },
    patients: state.patients,
    appointments: state.appointments,
    encounters: state.encounters,
    templates: state.templates,
    treatmentPlans: state.treatmentPlans,
    executions: state.executions,
    materials: state.materials,
    lots: state.lots,
    movements: state.movements,
    cashAccounts: state.cashAccounts,
    invoices: state.invoices,
    payments: state.payments,
    expenses: state.expenses,
    auditLogs: state.auditLogs,
    summary: computeDemoReportSummary(state),
  });
});

demoRouter.get('/demo/archive', requireDemoSession, (req: DemoRequest, res) => {
  const state = req.demoSession!;
  const q = req.query as Record<string, string | undefined>;
  const payload = computeDemoArchivePayload(state, {
    dateFrom: q.dateFrom,
    dateTo: q.dateTo,
    category: q.category,
    dentistId: q.dentistId,
    status: q.status === 'approved' || q.status === 'invoiced' ? q.status : 'all_approved',
    search: q.search,
    timezone: resolveServerClinicTimezone(),
    months: q.months ? Number(q.months) : 12,
  });
  res.json(payload);
});

demoRouter.post('/demo/reset', requireDemoSession, (req: DemoRequest, res) => {
  const refreshed = resetDemoSession(req.demoSession!.sessionId);
  res.json({
    ok: true,
    clinic: refreshed.clinic,
    summary: computeDemoReportSummary(refreshed),
  });
});

demoRouter.delete('/demo/session', requireDemoSession, (req: DemoRequest, res) => {
  destroyDemoSession(req.demoSession!.sessionId);
  res.json({ ok: true });
});

// Interactive Demo CRUD actions (strictly inside isolated memory sandbox — never touches PostgreSQL public!)
demoRouter.post('/demo/actions/patient', requireDemoSession, (req: DemoRequest, res) => {
  const state = req.demoSession!;
  const { fullNameAr, phone, allowDuplicate } = req.body as {
    fullNameAr?: string;
    phone?: string;
    allowDuplicate?: boolean;
  };
  if (!fullNameAr?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'الاسم الكامل ورقم الهاتف مطلوبان.' });
    return;
  }
  if (!isWithinLength(fullNameAr, TEXT_LIMITS.shortName)) {
    res.status(400).json({ error: 'الاسم يتجاوز الطول المسموح.' });
    return;
  }
  if (!isValidPhone(phone)) {
    res.status(400).json({ error: 'INVALID_PHONE:رقم الهاتف غير صالح. استخدم أرقاماً فقط (6 إلى 16 خانة).' });
    return;
  }
  if (!allowDuplicate) {
    const normName = normalizeNameForCompare(fullNameAr);
    const normPhone = normalizePhoneForCompare(phone);
    const dup = state.patients.find(
      (p) => normalizeNameForCompare(p.fullNameAr) === normName && normalizePhoneForCompare(p.phone) === normPhone,
    );
    if (dup) {
      res.status(409).json({
        error: 'DUPLICATE_PATIENT:يوجد مريض مسجّل بنفس الاسم ورقم الهاتف في البيئة التجريبية.',
        code: 'DUPLICATE_PATIENT',
      });
      return;
    }
  }
  const id = `demo-pat-${Date.now()}`;
  const fileNumber = `D-${1001 + state.patients.length}`;
  const patient = {
    id,
    fileNumber,
    fullName: fullNameAr.trim(),
    fullNameAr: fullNameAr.trim(),
    phone: phone.trim(),
    gender: 'male',
    dateOfBirth: null,
    address: 'دمشق (مريض تجريبي)',
    primaryDentistId: state.staff[0].id,
    allergies: [],
    medicalHistory: null,
  };
  state.patients.unshift(patient);
  const nextAudSeq = state.auditLogs.length + 1;
  state.auditLogs.unshift({
    id: `demo-aud-${String(nextAudSeq).padStart(4, '0')}`,
    chainSeq: nextAudSeq,
    actorEmail: state.staff[0].email,
    actorName: state.staff[0].fullName,
    actorNameAr: state.staff[0].fullNameAr,
    actorRole: state.staff[0].role,
    isDemo: true,
    action: 'DEMO_PATIENT_CREATED',
    entityType: 'patient',
    entityId: id,
    reason: `إنشاء مريض تجريبي: ${patient.fullNameAr}`,
    createdAt: new Date().toISOString(),
  });
  res.status(201).json({ patient });
});

demoRouter.post('/demo/actions/execution', requireDemoSession, (req: DemoRequest, res) => {
  const state = req.demoSession!;
  const { patientId, templateId, toothNumber } = req.body as {
    patientId?: string;
    templateId?: string;
    toothNumber?: string;
  };
  const pat = state.patients.find((p) => p.id === patientId) ?? state.patients[0];
  const tpl = state.templates.find((t) => t.id === templateId) ?? state.templates[0];
  const doc = state.staff[0];
  const nowIso = new Date().toISOString();
  const id = `demo-exec-${Date.now()}`;
  const encId = `demo-enc-${Date.now()}`;
  const price = tpl.defaultPrice;

  if (toothNumber && !isValidFdiTooth(toothNumber)) {
    res.status(400).json({ error: 'INVALID_TOOTH_NUMBER:رقم السن غير صالح وفق ترقيم FDI (11–48 أو 51–85).' });
    return;
  }

  // Deduct 0.5g from earliest valid non-expired Composite lot (FEFO inside Demo!)
  const todayStr = getLocalTodayDateStr();
  const compLots = state.lots
    .filter(
      (l) =>
        l.materialId === 'demo-mat-comp' &&
        l.status === 'active' &&
        l.expiryDate >= todayStr &&
        cmpDec(l.remainingBaseQty, '0') > 0,
    )
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const totalValidComp = sumDec(
    compLots.map((l) => l.remainingBaseQty),
    4,
  );
  if (cmpDec(totalValidComp, '0.5000') < 0) {
    res.status(409).json({
      error: 'INSUFFICIENT_VALID_STOCK:المخزون الصالح من الكمبوزيت غير كافٍ (يُمنع الخصم من الدفعات المنتهية الصلاحية).',
      code: 'INSUFFICIENT_VALID_STOCK',
    });
    return;
  }
  compLots[0].remainingBaseQty = subDec(compLots[0].remainingBaseQty, '0.5000', 4);
  state.movements.unshift({
    id: `demo-mov-${Date.now()}`,
    materialId: 'demo-mat-comp',
    lotId: compLots[0].id,
    movementType: 'consumption',
    quantityBase: '-0.5000',
    unitCostReporting: compLots[0].unitCostReporting,
    totalCostReporting: mulDec('0.5000', compLots[0].unitCostReporting, 4),
    referenceType: 'procedure_execution',
    reason: `خصم FEFO تجريبي — ${tpl.nameAr}`,
    createdAt: nowIso,
  });
  const compMat = state.materials.find((m) => m.id === 'demo-mat-comp');
  if (compMat) {
    compMat.availableValidQty = sumDec(
      compLots.map((l) => l.remainingBaseQty),
      4,
    );
  }

  const totalCost = '31.5000';
  const profit = subDec(price, totalCost, 4);
  state.executions.unshift({
    id,
    encounterId: encId,
    patientId: pat.id,
    planItemId: null,
    templateId: tpl.id,
    templateVersionId: `${tpl.id}-v1`,
    dentistId: doc.id,
    chairId: state.chairs[0].id,
    toothNumber: toothNumber || '16',
    status: 'approved',
    durationMinutes: 45,
    agreedPrice: price,
    currencyCode: 'USD',
    reportingPrice: price,
    externalLabCost: '0.0000',
    overheadCost: '11.0000',
    approvedAt: nowIso,
    notes: `تنفيذ علاجي تجريبي معتمد — ${tpl.nameAr}`,
    costSnapshot: {
      id: `demo-snap-${Date.now()}`,
      executionId: id,
      currencyCode: 'USD',
      materialsCost: '3.7500',
      laborCost: '16.7500',
      externalLabCost: '0.0000',
      overheadCost: '11.0000',
      depreciationCost: '0.0000',
      totalActualCost: totalCost,
      netRevenue: price,
      profit,
      marginPercent: cmpDec(price, '0') > 0 ? String(Math.round((Number(profit) / Number(price)) * 10000) / 100) : '0',
      isIncomplete: false,
      incompleteReason: null,
    },
  });

  // Auto-generate matching demo invoice & cash receipt so dashboards reflect immediately
  const invId = `demo-inv-${Date.now()}`;
  state.invoices.unshift({
    id: invId,
    patientId: pat.id,
    invoiceNumber: `DEMO-LIVE-${state.invoices.length + 1}`,
    currencyCode: 'USD',
    subtotal: price,
    discountAmount: '0.0000',
    creditNoteTotal: '0.0000',
    totalAmount: price,
    paidAmount: price,
    balanceDue: '0.0000',
    reportingTotal: price,
    status: 'paid',
    issuedAt: nowIso,
    lines: [{ id: `line-${invId}`, description: tpl.nameAr, quantity: '1', unitPrice: price, lineTotal: price }],
  });
  state.payments.unshift({
    id: `demo-pay-${Date.now()}`,
    patientId: pat.id,
    invoiceId: invId,
    cashAccountId: 'demo-cash-usd',
    amount: price,
    currencyCode: 'USD',
    reportingAmount: price,
    paymentMethod: 'cash',
    referenceNote: 'تحصيل فوري (تجريبي)',
    receivedAt: nowIso,
  });
  const usdBox = state.cashAccounts.find((c) => c.id === 'demo-cash-usd');
  if (usdBox && usdBox.currentBalance !== null) usdBox.currentBalance = addDec(usdBox.currentBalance, price, 4);

  const nextExecAudSeq = state.auditLogs.length + 1;
  state.auditLogs.unshift({
    id: `demo-aud-${String(nextExecAudSeq).padStart(4, '0')}`,
    chainSeq: nextExecAudSeq,
    actorEmail: doc.email,
    actorName: doc.fullName,
    actorNameAr: doc.fullNameAr,
    actorRole: doc.role,
    isDemo: true,
    action: 'DEMO_EXECUTION_APPROVED',
    entityType: 'procedure_execution',
    entityId: id,
    reason: `اعتماد إجراء تجريبي + خصم FEFO + فاتورة (${tpl.nameAr})`,
    createdAt: nowIso,
  });

  res.status(201).json({ ok: true, executionId: id });
});
