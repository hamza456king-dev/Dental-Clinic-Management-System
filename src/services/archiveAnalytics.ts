import { sqlite } from '../db/index.ts';
import { addDec, sumDec } from '../lib/decimal.ts';
import { getOptionalEnv } from '../lib/env.ts';

export const ALLOWED_TIMEZONES = new Set([
  'Asia/Kuwait',
  'Asia/Damascus',
  'UTC',
  'Asia/Riyadh',
  'Asia/Beirut',
  'Asia/Amman',
  'Asia/Dubai',
  'Europe/Berlin',
  'Europe/Istanbul',
]);

export function resolveSafeTimezone(input?: string): string {
  if (input && ALLOWED_TIMEZONES.has(input)) return input;
  return 'Asia/Kuwait';
}

export function resolveServerClinicTimezone(): string {
  return resolveSafeTimezone(getOptionalEnv('DEFAULT_CLINIC_TIMEZONE') ?? undefined);
}

export interface CategoryMeta {
  code: string;
  labelAr: string;
  labelEn: string;
  color: string;
}

export const TREATMENT_CATEGORIES: Record<string, CategoryMeta> = {
  restorative: { code: 'restorative', labelAr: 'الطب الترميمي والحشوات', labelEn: 'Restorative Dentistry', color: '#1686D9' },
  endodontics: { code: 'endodontics', labelAr: 'علاج الجذور والعصب', labelEn: 'Endodontics', color: '#35B6D2' },
  prosthodontics: { code: 'prosthodontics', labelAr: 'التركيبات والتيجان', labelEn: 'Prosthodontics', color: '#142D4E' },
  surgery: { code: 'surgery', labelAr: 'جراحة الفم والقلع', labelEn: 'Oral Surgery', color: '#D9535D' },
  preventive: { code: 'preventive', labelAr: 'الوقاية والتنظيف', labelEn: 'Preventive Dentistry', color: '#20A67A' },
  implants: { code: 'implants', labelAr: 'زراعة الأسنان', labelEn: 'Dental Implants', color: '#6366F1' },
  orthodontics: { code: 'orthodontics', labelAr: 'تقويم الأسنان', labelEn: 'Orthodontics', color: '#E7A33E' },
  periodontics: { code: 'periodontics', labelAr: 'أمراض اللثة', labelEn: 'Periodontics', color: '#0E9F8E' },
  esthetic: { code: 'esthetic', labelAr: 'تجميل الأسنان', labelEn: 'Esthetic Dentistry', color: '#8B5CF6' },
  pediatric: { code: 'pediatric', labelAr: 'طب أسنان الأطفال', labelEn: 'Pediatric Dentistry', color: '#EC4899' },
  diagnostic: { code: 'diagnostic', labelAr: 'التشخيص والأشعة', labelEn: 'Diagnostic & Imaging', color: '#0EA5E9' },
};

export function getCategoryMeta(code: string): CategoryMeta {
  return (
    TREATMENT_CATEGORIES[code] ?? {
      code: code || 'uncategorized',
      labelAr: code ? `تصنيف (${code})` : 'غير مصنف',
      labelEn: code || 'Uncategorized',
      color: '#6D8295',
    }
  );
}

export interface ArchiveFilters {
  clinicId: string;
  dateFrom?: string;
  dateTo?: string;
  category?: string;
  dentistId?: string;
  branchId?: string;
  status?: 'all_approved' | 'approved' | 'invoiced';
  search?: string;
  timezone: string;
  months?: number;
}

export interface GrowthMetric {
  current: number;
  previous: number;
  delta: number;
  growthPercent: number | null;
  growthStatus: 'increase' | 'decrease' | 'flat' | 'new_activity' | 'no_data';
}

export function computeGrowthMetric(current: number, previous: number): GrowthMetric {
  const delta = current - previous;
  if (current === 0 && previous === 0) {
    return { current, previous, delta: 0, growthPercent: null, growthStatus: 'no_data' };
  }
  if (previous === 0 && current > 0) {
    return { current, previous, delta, growthPercent: null, growthStatus: 'new_activity' };
  }
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  return {
    current,
    previous,
    delta,
    growthPercent: pct,
    growthStatus: delta > 0 ? 'increase' : delta < 0 ? 'decrease' : 'flat',
  };
}

export function buildMonthSequence(endYearMonth: string, count: number): string[] {
  const [yStr, mStr] = endYearMonth.split('-');
  let y = Number(yStr);
  let m = Number(mStr);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.unshift(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`);
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return out;
}

function getDatePartsInTz(iso: string, tz: string): { date: string; ym: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const fallback = iso.slice(0, 10);
    return { date: fallback, ym: fallback.slice(0, 7) };
  }
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = fmt.formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value ?? iso.slice(0, 4);
  const m = parts.find((p) => p.type === 'month')?.value ?? iso.slice(5, 7);
  const day = parts.find((p) => p.type === 'day')?.value ?? iso.slice(8, 10);
  return { date: `${y}-${m}-${day}`, ym: `${y}-${m}` };
}

function getCurrentYearMonthInTz(tz: string): string {
  return getDatePartsInTz(new Date().toISOString(), tz).ym;
}

interface JoinedArchiveRow {
  execution_id: string;
  encounter_id: string;
  patient_id: string;
  file_number: string;
  patient_name: string;
  patient_name_ar: string;
  template_id: string;
  treatment_code: string;
  treatment_name: string;
  treatment_name_ar: string;
  category: string;
  tooth_number: string | null;
  status: string;
  duration_minutes: number;
  reporting_price_usd: string;
  currency_code: string;
  agreed_price: string;
  approved_at: string;
  performed_at: string | null;
  notes: string | null;
  dentist_id: string;
  dentist_name: string;
  dentist_name_ar: string;
  branch_id: string | null;
  branch_name: string | null;
  branch_name_ar: string | null;
  localDate: string;
  localYM: string;
}

function loadFilteredArchiveRows(
  filters: ArchiveFilters,
  overrideRange?: { from?: string; to?: string },
): JoinedArchiveRow[] {
  const tz = resolveSafeTimezone(filters.timezone);
  const raw = sqlite
    .prepare(
      `SELECT
        pe.id AS execution_id,
        pe.encounter_id AS encounter_id,
        pe.patient_id AS patient_id,
        p.file_number AS file_number,
        p.full_name AS patient_name,
        p.full_name_ar AS patient_name_ar,
        pt.id AS template_id,
        pt.code AS treatment_code,
        pt.name AS treatment_name,
        pt.name_ar AS treatment_name_ar,
        pt.category AS category,
        pe.tooth_number AS tooth_number,
        pe.status AS status,
        pe.duration_minutes AS duration_minutes,
        pe.reporting_price AS reporting_price_usd,
        pe.currency_code AS currency_code,
        pe.agreed_price AS agreed_price,
        pe.approved_at AS approved_at,
        pe.performed_at AS performed_at,
        pe.notes AS notes,
        pe.dentist_id AS dentist_id,
        u.full_name AS dentist_name,
        u.full_name_ar AS dentist_name_ar,
        pe.branch_id AS branch_id,
        b.name AS branch_name,
        b.name_ar AS branch_name_ar
      FROM procedure_executions pe
      INNER JOIN procedure_templates pt ON pt.id = pe.template_id AND pt.clinic_id = pe.clinic_id
      INNER JOIN patients p ON p.id = pe.patient_id AND p.clinic_id = pe.clinic_id
      INNER JOIN users u ON u.id = pe.dentist_id AND u.clinic_id = pe.clinic_id
      LEFT JOIN branches b ON b.id = pe.branch_id AND b.clinic_id = pe.clinic_id
      WHERE pe.clinic_id = ?
        AND pe.approved_at IS NOT NULL
        AND pe.status IN ('approved', 'invoiced')`,
    )
    .all(filters.clinicId) as Array<Omit<JoinedArchiveRow, 'localDate' | 'localYM'>>;

  const fromDate = overrideRange ? overrideRange.from : filters.dateFrom;
  const toDate = overrideRange ? overrideRange.to : filters.dateTo;
  const search = filters.search?.trim().toLowerCase() ?? '';

  return raw
    .map((r) => {
      const refIso = r.performed_at || r.approved_at;
      const parts = getDatePartsInTz(refIso, tz);
      return { ...r, localDate: parts.date, localYM: parts.ym };
    })
    .filter((r) => {
      if (filters.status === 'approved' && r.status !== 'approved') return false;
      if (filters.status === 'invoiced' && r.status !== 'invoiced') return false;
      if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) && r.localDate < fromDate) return false;
      if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) && r.localDate > toDate) return false;
      if (filters.category && filters.category !== 'all' && r.category !== filters.category) return false;
      if (filters.dentistId && filters.dentistId !== 'all' && r.dentist_id !== filters.dentistId) return false;
      if (filters.branchId && filters.branchId !== 'all' && r.branch_id !== filters.branchId) return false;
      if (search) {
        const hay = `${r.treatment_name} ${r.treatment_name_ar} ${r.patient_name} ${r.patient_name_ar} ${r.file_number} ${r.tooth_number ?? ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
}

function distinctCounts(rows: JoinedArchiveRow[]) {
  return {
    procedureCount: new Set(rows.map((r) => r.execution_id)).size,
    visitCount: new Set(rows.map((r) => r.encounter_id)).size,
    patientCount: new Set(rows.map((r) => r.patient_id)).size,
    treatmentTypeCount: new Set(rows.map((r) => r.category)).size,
    totalRevenueUSD: sumDec(rows.map((r) => r.reporting_price_usd), 4),
  };
}

function shiftDateString(dateStr: string, daysDelta: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + daysDelta);
  return d.toISOString().slice(0, 10);
}

export async function getArchiveSummary(filters: ArchiveFilters) {
  const tz = resolveSafeTimezone(filters.timezone);
  const currentYM = getCurrentYearMonthInTz(tz);
  const months = Math.min(Math.max(Number(filters.months) || 12, 1), 36);
  const periodMonths = buildMonthSequence(currentYM, months);

  const rows = loadFilteredArchiveRows(filters);
  const k = distinctCounts(rows);

  const byCat = new Map<string, JoinedArchiveRow[]>();
  for (const r of rows) {
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }
  const topEntry = [...byCat.entries()]
    .map(([category, list]) => ({ category, ...distinctCounts(list) }))
    .sort((a, b) => b.procedureCount - a.procedureCount || a.category.localeCompare(b.category))[0];

  const [latestYM, prevYM] = [periodMonths[periodMonths.length - 1], periodMonths[periodMonths.length - 2] ?? ''];
  const allRowsNoDate = loadFilteredArchiveRows({ ...filters, dateFrom: undefined, dateTo: undefined });
  const curM = distinctCounts(allRowsNoDate.filter((r) => r.localYM === latestYM));
  const prvM = distinctCounts(allRowsNoDate.filter((r) => r.localYM === prevYM));

  const templateCats = (
    sqlite
      .prepare(`SELECT DISTINCT category FROM procedure_templates WHERE clinic_id = ?`)
      .all(filters.clinicId) as Array<{ category: string }>
  ).map((r) => r.category);
  const unmappedCategories = templateCats.filter((c) => !TREATMENT_CATEGORIES[c]);

  let rangeComparison: { previousProcedures: number; deltaProcedures: number; growth: GrowthMetric } | null = null;
  if (filters.dateFrom && filters.dateTo) {
    const startMs = new Date(`${filters.dateFrom}T00:00:00Z`).getTime();
    const endMs = new Date(`${filters.dateTo}T00:00:00Z`).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      const spanDays = Math.round((endMs - startMs) / 86400000) + 1;
      const prevRows = loadFilteredArchiveRows(filters, {
        from: shiftDateString(filters.dateFrom, -spanDays),
        to: shiftDateString(filters.dateFrom, -1),
      });
      const prevCount = distinctCounts(prevRows).procedureCount;
      rangeComparison = {
        previousProcedures: prevCount,
        deltaProcedures: k.procedureCount - prevCount,
        growth: computeGrowthMetric(k.procedureCount, prevCount),
      };
    }
  }

  return {
    timezone: tz,
    timezoneSource: 'server_default_interim',
    dateBasis: 'approved_at_interim' as const,
    dateBasisNote: 'يُعتمد performed_at عند توفره أو approved_at لتحديد الشهر.',
    currentMonth: latestYM,
    previousMonth: prevYM,
    kpis: {
      ...k,
      topTreatment: topEntry
        ? {
            category: topEntry.category,
            ...getCategoryMeta(topEntry.category),
            procedureCount: topEntry.procedureCount,
            visitCount: topEntry.visitCount,
            patientCount: topEntry.patientCount,
          }
        : null,
      momProcedureGrowth: computeGrowthMetric(curM.procedureCount, prvM.procedureCount),
      momVisitGrowth: computeGrowthMetric(curM.visitCount, prvM.visitCount),
      momPatientGrowth: computeGrowthMetric(curM.patientCount, prvM.patientCount),
    },
    rangeComparison,
    classificationAudit: {
      supportedCategories: Object.values(TREATMENT_CATEGORIES),
      activeClinicCategories: templateCats,
      unmappedCategories,
      hasClassificationGap: unmappedCategories.length > 0,
    },
    sourceOfTruth: 'SQLite local procedure_executions (status IN approved, invoiced)',
  };
}

export async function getTreatmentFrequency(filters: ArchiveFilters) {
  const tz = resolveSafeTimezone(filters.timezone);
  const currentYM = getCurrentYearMonthInTz(tz);
  const months = Math.min(Math.max(Number(filters.months) || 12, 1), 36);
  const monthList =
    filters.dateFrom && filters.dateTo
      ? buildMonthsBetween(filters.dateFrom.slice(0, 7), filters.dateTo.slice(0, 7), currentYM)
      : buildMonthSequence(currentYM, months);

  const effectiveRange =
    filters.dateFrom || filters.dateTo
      ? undefined
      : { from: `${monthList[0]}-01`, to: getEndOfMonthStr(currentYM) };

  const rows = loadFilteredArchiveRows(filters, effectiveRange);
  const bucketsByMonth = new Map<string, Record<string, number>>();
  for (const ym of monthList) bucketsByMonth.set(ym, {});

  const byCat = new Map<string, JoinedArchiveRow[]>();
  for (const r of rows) {
    const mEntry = bucketsByMonth.get(r.localYM) ?? {};
    mEntry[r.category] = (mEntry[r.category] ?? 0) + 1;
    bucketsByMonth.set(r.localYM, mEntry);
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }

  const categories = [...byCat.entries()]
    .map(([cat, list]) => {
      const c = distinctCounts(list);
      return {
        ...getCategoryMeta(cat),
        procedureCount: c.procedureCount,
        visitCount: c.visitCount,
        patientCount: c.patientCount,
        revenueUSD: c.totalRevenueUSD,
      };
    })
    .sort((a, b) => b.procedureCount - a.procedureCount);

  const series = monthList.map((ym) => {
    const counts = bucketsByMonth.get(ym) ?? {};
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      month: ym,
      isCurrentMonth: ym === currentYM,
      totalProcedures: total,
      byCategory: counts,
      ...counts,
    };
  });

  return {
    timezone: tz,
    dateBasis: 'approved_at_interim' as const,
    currentMonth: currentYM,
    months: monthList,
    categories,
    series,
    totalProceduresSum: series.reduce((a, b) => a + b.totalProcedures, 0),
  };
}

export async function getCaseTrends(filters: ArchiveFilters) {
  const tz = resolveSafeTimezone(filters.timezone);
  const currentYM = getCurrentYearMonthInTz(tz);
  const months = Math.min(Math.max(Number(filters.months) || 12, 2), 36);
  const monthList =
    filters.dateFrom && filters.dateTo
      ? buildMonthsBetween(filters.dateFrom.slice(0, 7), filters.dateTo.slice(0, 7), currentYM)
      : buildMonthSequence(currentYM, months);

  const earliestWithPrev = buildMonthSequence(monthList[0], 2)[0];
  const rows = loadFilteredArchiveRows(filters, {
    from: `${earliestWithPrev}-01`,
    to: filters.dateTo || getEndOfMonthStr(currentYM),
  });

  const byMonth = new Map<string, JoinedArchiveRow[]>();
  for (const r of rows) {
    const list = byMonth.get(r.localYM) ?? [];
    list.push(r);
    byMonth.set(r.localYM, list);
  }

  const trend = monthList.map((ym) => {
    const prevYM = buildMonthSequence(ym, 2)[0];
    const cur = distinctCounts(byMonth.get(ym) ?? []);
    const prv = distinctCounts(byMonth.get(prevYM) ?? []);
    return {
      month: ym,
      previousMonth: prevYM,
      isCurrentMonth: ym === currentYM,
      procedureCount: cur.procedureCount,
      previousProcedureCount: prv.procedureCount,
      visitCount: cur.visitCount,
      previousVisitCount: prv.visitCount,
      patientCount: cur.patientCount,
      previousPatientCount: prv.patientCount,
      revenueUSD: cur.totalRevenueUSD,
      procedureGrowth: computeGrowthMetric(cur.procedureCount, prv.procedureCount),
      visitGrowth: computeGrowthMetric(cur.visitCount, prv.visitCount),
    };
  });

  let qoq: { currentQuarterVisits: number; previousQuarterVisits: number; growth: GrowthMetric } | null = null;
  if (trend.length >= 6) {
    const curSum = trend.slice(-3).reduce((s, r) => s + r.visitCount, 0);
    const prevSum = trend.slice(-6, -3).reduce((s, r) => s + r.visitCount, 0);
    qoq = {
      currentQuarterVisits: curSum,
      previousQuarterVisits: prevSum,
      growth: computeGrowthMetric(curSum, prevSum),
    };
  }

  return { timezone: tz, dateBasis: 'approved_at_interim' as const, currentMonth: currentYM, trend, qoq };
}

export async function getTopTreatmentsTable(filters: ArchiveFilters) {
  const rows = loadFilteredArchiveRows(filters);
  const byTpl = new Map<string, JoinedArchiveRow[]>();
  for (const r of rows) {
    const list = byTpl.get(r.template_id) ?? [];
    list.push(r);
    byTpl.set(r.template_id, list);
  }
  const totalExecs = rows.length;
  return [...byTpl.values()]
    .map((list) => {
      const sample = list[0];
      const c = distinctCounts(list);
      return {
        templateId: sample.template_id,
        code: sample.treatment_code,
        name: sample.treatment_name,
        nameAr: sample.treatment_name_ar,
        category: sample.category,
        categoryMeta: getCategoryMeta(sample.category),
        procedureCount: c.procedureCount,
        visitCount: c.visitCount,
        patientCount: c.patientCount,
        sharePercent: totalExecs > 0 ? Math.round((c.procedureCount / totalExecs) * 1000) / 10 : 0,
        totalRevenueUSD: c.totalRevenueUSD,
      };
    })
    .sort((a, b) => b.procedureCount - a.procedureCount || Number(b.totalRevenueUSD) - Number(a.totalRevenueUSD));
}

export async function getArchiveCasesTable(
  filters: ArchiveFilters,
  options: { page: number; pageSize: number; sortBy?: string; sortDir?: 'asc' | 'desc'; canReadPatients: boolean },
) {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(Math.max(1, options.pageSize || 20), 100);
  const dir = options.sortDir === 'asc' ? 1 : -1;

  const all = loadFilteredArchiveRows(filters).sort((a, b) => {
    if (options.sortBy === 'category') return a.category.localeCompare(b.category) * dir;
    if (options.sortBy === 'price') return (Number(a.reporting_price_usd) - Number(b.reporting_price_usd)) * dir;
    if (options.sortBy === 'status') return a.status.localeCompare(b.status) * dir;
    return a.approved_at.localeCompare(b.approved_at) * dir;
  });

  const total = all.length;
  const sliced = all.slice((page - 1) * pageSize, page * pageSize);

  return {
    rows: sliced.map((r) => ({
      executionId: r.execution_id,
      encounterId: r.encounter_id,
      patientId: options.canReadPatients ? r.patient_id : null,
      fileNumber: options.canReadPatients ? r.file_number : 'RESTRICTED',
      patientName: options.canReadPatients ? r.patient_name : 'Restricted',
      patientNameAr: options.canReadPatients ? r.patient_name_ar : 'محمي بالصلاحية',
      treatmentCode: r.treatment_code,
      treatmentName: r.treatment_name,
      treatmentNameAr: r.treatment_name_ar,
      category: r.category,
      categoryMeta: getCategoryMeta(r.category),
      toothNumber: r.tooth_number,
      status: r.status,
      durationMinutes: Number(r.duration_minutes ?? 0),
      reportingPriceUSD: addDec(r.reporting_price_usd, '0', 4),
      currencyCode: r.currency_code,
      agreedPrice: addDec(r.agreed_price, '0', 4),
      approvedAt: r.approved_at,
      notes: options.canReadPatients ? r.notes : null,
      dentistName: r.dentist_name,
      dentistNameAr: r.dentist_name_ar,
      branchName: r.branch_name,
      branchNameAr: r.branch_name_ar,
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

function buildMonthsBetween(startYM: string, endYM: string, capYM: string): string[] {
  const safeEnd = endYM > capYM ? capYM : endYM;
  if (startYM > safeEnd) return [safeEnd];
  const [sy, sm] = startYM.split('-').map(Number);
  const [ey, em] = safeEnd.split('-').map(Number);
  const out: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 60) {
    out.push(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m === 13) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return out;
}

function getEndOfMonthStr(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${String(lastDay).padStart(2, '0')}`;
}
