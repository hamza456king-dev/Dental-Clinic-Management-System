import type {
  Lang,
  ProcedureExecution,
  ToothHistoryEvent,
  TreatmentPlanItem,
} from '../types/clinic.ts';

export interface DentalConditionDef {
  code: string;
  ar: string;
  en: string;
  hex: string;
  fill: string;
}

export const PERMANENT_UPPER = ['18', '17', '16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26', '27', '28'] as const;
export const PERMANENT_LOWER = ['48', '47', '46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36', '37', '38'] as const;
export const PRIMARY_UPPER = ['55', '54', '53', '52', '51', '61', '62', '63', '64', '65'] as const;
export const PRIMARY_LOWER = ['85', '84', '83', '82', '81', '71', '72', '73', '74', '75'] as const;

export const DENTAL_SURFACES = ['M', 'O', 'D', 'B', 'L'] as const;

export const FDI_TO_UNIVERSAL: Record<string, string> = {
  '18': '1', '17': '2', '16': '3', '15': '4', '14': '5', '13': '6', '12': '7', '11': '8',
  '21': '9', '22': '10', '23': '11', '24': '12', '25': '13', '26': '14', '27': '15', '28': '16',
  '38': '17', '37': '18', '36': '19', '35': '20', '34': '21', '33': '22', '32': '23', '31': '24',
  '41': '25', '42': '26', '43': '27', '44': '28', '45': '29', '46': '30', '47': '31', '48': '32',
  '55': 'A', '54': 'B', '53': 'C', '52': 'D', '51': 'E',
  '61': 'F', '62': 'G', '63': 'H', '64': 'I', '65': 'J',
  '75': 'K', '74': 'L', '73': 'M', '72': 'N', '71': 'O',
  '81': 'P', '82': 'Q', '83': 'R', '84': 'S', '85': 'T',
};

// Unified catalog used by BOTH 2D Odontogram and 3D WebGL Dental Chart
export const DENTAL_CONDITIONS: readonly DentalConditionDef[] = [
  { code: 'healthy', ar: 'سليم', en: 'Healthy', hex: '#F4F1EA', fill: 'bg-white border-[#DCEAF3] text-[#142D4E]' },
  { code: 'caries', ar: 'نخر', en: 'Caries', hex: '#D93B4A', fill: 'bg-red-50 border-red-300 text-red-800' },
  { code: 'filled', ar: 'حشوة', en: 'Filled', hex: '#2B8BE0', fill: 'bg-[#EBF6FD] border-[#1686D9]/50 text-[#142D4E]' },
  { code: 'crown', ar: 'تاج', en: 'Crown', hex: '#E0A82E', fill: 'bg-amber-50 border-amber-300 text-amber-800' },
  { code: 'bridge', ar: 'جسر', en: 'Bridge', hex: '#C98C1A', fill: 'bg-amber-100 border-amber-400 text-amber-900' },
  { code: 'implant', ar: 'زرعة', en: 'Implant', hex: '#1CA3BA', fill: 'bg-cyan-50 border-[#35B6D2] text-[#142D4E]' },
  { code: 'root_canal', ar: 'معالجة لبية', en: 'Root Canal', hex: '#8B5CF6', fill: 'bg-purple-50 border-purple-300 text-purple-800' },
  { code: 'veneer', ar: 'فينير', en: 'Veneer', hex: '#7DD3FC', fill: 'bg-sky-50 border-sky-300 text-sky-900' },
  { code: 'ortho', ar: 'تقويم', en: 'Orthodontics', hex: '#64748B', fill: 'bg-slate-100 border-slate-400 text-slate-800' },
  { code: 'fracture', ar: 'كسر', en: 'Fracture', hex: '#EA580C', fill: 'bg-orange-50 border-orange-300 text-orange-800' },
  { code: 'extraction', ar: 'قلع', en: 'Extraction', hex: '#94A3B8', fill: 'bg-rose-50 border-rose-300 text-rose-800' },
  { code: 'missing', ar: 'مفقود', en: 'Missing', hex: '#CBD5E1', fill: 'bg-slate-200 border-slate-300 text-slate-600' },
] as const;

export const DENTAL_CONDITION_MAP = new Map<string, DentalConditionDef>(
  DENTAL_CONDITIONS.map((c) => [c.code, c]),
);

export const DENTAL_CONDITION_COLOR_MAP = new Map<string, string>(
  DENTAL_CONDITIONS.map((c) => [c.code, c.hex]),
);

export function getDentalConditionLabel(code: string | null | undefined, lang: Lang): string {
  if (!code) return '—';
  const normalized = code.trim().toLowerCase();
  const def = DENTAL_CONDITION_MAP.get(normalized);
  if (def) return lang === 'ar' ? def.ar : def.en;
  if (normalized === 'filling') {
    const filled = DENTAL_CONDITION_MAP.get('filled');
    return filled ? (lang === 'ar' ? filled.ar : filled.en) : code;
  }
  return code;
}

export function getDentalConditionColor(code: string | null | undefined): string {
  if (!code) return '#F4F1EA';
  const normalized = code.trim().toLowerCase();
  return DENTAL_CONDITION_COLOR_MAP.get(normalized) ?? (normalized === 'filling' ? '#2B8BE0' : '#F4F1EA');
}

export interface ToothMetric {
  count: number;
  executionCount: number;
  plannedCount: number;
  historyCount: number;
  latestCost?: string;
}

/**
 * Computes consistent per-tooth procedure metrics shared across 2D and 3D charts.
 */
export function computeToothMetrics(
  executions: Pick<ProcedureExecution, 'toothNumber' | 'reportingPrice' | 'agreedPrice'>[] = [],
  plannedItems: Pick<TreatmentPlanItem, 'toothNumber' | 'estimatedUnitPrice'>[] = [],
  historyEvents: Pick<ToothHistoryEvent, 'toothNumber' | 'costUsd'>[] = [],
): Map<string, ToothMetric> {
  const map = new Map<string, ToothMetric>();

  const getOrInit = (tooth: string): ToothMetric => {
    let cur = map.get(tooth);
    if (!cur) {
      cur = { count: 0, executionCount: 0, plannedCount: 0, historyCount: 0 };
      map.set(tooth, cur);
    }
    return cur;
  };

  for (const ex of executions) {
    if (!ex.toothNumber) continue;
    const cur = getOrInit(ex.toothNumber);
    cur.executionCount += 1;
    if (!cur.latestCost) cur.latestCost = ex.reportingPrice || ex.agreedPrice;
  }

  for (const item of plannedItems) {
    if (!item.toothNumber) continue;
    const cur = getOrInit(item.toothNumber);
    cur.plannedCount += 1;
    if (!cur.latestCost && item.estimatedUnitPrice) cur.latestCost = item.estimatedUnitPrice;
  }

  for (const ev of historyEvents) {
    if (!ev.toothNumber) continue;
    const cur = getOrInit(ev.toothNumber);
    cur.historyCount += 1;
    if (!cur.latestCost && ev.costUsd) cur.latestCost = ev.costUsd;
  }

  for (const metric of map.values()) {
    // Prefer recorded executions + planned items; fall back to history events when none exist
    const combined = metric.executionCount + metric.plannedCount;
    metric.count = combined > 0 ? combined : metric.historyCount;
  }

  return map;
}

/**
 * Exact calendar-aware age calculation from YYYY-MM-DD (or ISO) DOB string.
 * Returns null when DOB is missing, invalid, or in the future.
 */
export function calculateAgeYears(dob: string | null | undefined, refDate: Date = new Date()): number | null {
  if (!dob || !dob.trim()) return null;
  const trimmed = dob.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  let birthYear: number;
  let birthMonth: number;
  let birthDay: number;

  if (dateOnly) {
    birthYear = Number(dateOnly[1]);
    birthMonth = Number(dateOnly[2]);
    birthDay = Number(dateOnly[3]);
    const verify = new Date(Date.UTC(birthYear, birthMonth - 1, birthDay));
    if (
      verify.getUTCFullYear() !== birthYear ||
      verify.getUTCMonth() !== birthMonth - 1 ||
      verify.getUTCDate() !== birthDay
    ) {
      return null;
    }
  } else {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    birthYear = parsed.getUTCFullYear();
    birthMonth = parsed.getUTCMonth() + 1;
    birthDay = parsed.getUTCDate();
  }

  if (birthYear < 1900) return null;

  const refYear = refDate.getFullYear();
  const refMonth = refDate.getMonth() + 1;
  const refDay = refDate.getDate();

  let age = refYear - birthYear;
  if (refMonth < birthMonth || (refMonth === birthMonth && refDay < birthDay)) {
    age -= 1;
  }
  if (age < 0) return null;
  return age;
}

export function formatAgeYears(dob: string | null | undefined, lang: Lang): string {
  const age = calculateAgeYears(dob);
  if (age === null) return lang === 'ar' ? '— سنة' : '— yrs';
  return lang === 'ar' ? `${age} سنة` : `${age} yrs`;
}

export const PEDIATRIC_MAX_AGE = 12;

export function getDefaultDentitionForDob(dob: string | null | undefined, refDate?: Date): 'permanent' | 'primary' {
  const age = calculateAgeYears(dob, refDate);
  if (age !== null && age < PEDIATRIC_MAX_AGE) {
    return 'primary';
  }
  return 'permanent';
}
