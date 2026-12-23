// Shared strict validation helpers for clinical, identity, and financial inputs (client + server).

export const PERMANENT_FDI_TEETH = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18',
  '21', '22', '23', '24', '25', '26', '27', '28',
  '31', '32', '33', '34', '35', '36', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48',
]);

export const PRIMARY_FDI_TEETH = new Set([
  '51', '52', '53', '54', '55',
  '61', '62', '63', '64', '65',
  '71', '72', '73', '74', '75',
  '81', '82', '83', '84', '85',
]);

export const ALL_VALID_FDI_TEETH = new Set([...PERMANENT_FDI_TEETH, ...PRIMARY_FDI_TEETH]);

export const TEXT_LIMITS = {
  shortName: 120,
  phone: 32,
  email: 254,
  address: 250,
  reason: 250,
  notes: 2000,
  title: 200,
} as const;

export function isValidFdiTooth(tooth: string | null | undefined, dentitionType?: 'permanent' | 'primary'): boolean {
  if (!tooth || !tooth.trim()) return false;
  const code = tooth.trim();
  if (dentitionType === 'permanent') return PERMANENT_FDI_TEETH.has(code);
  if (dentitionType === 'primary') return PRIMARY_FDI_TEETH.has(code);
  return ALL_VALID_FDI_TEETH.has(code);
}

export function isValidPhone(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const trimmed = phone.trim();
  if (trimmed.length > TEXT_LIMITS.phone) return false;
  if (!/^\+?[0-9\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 6 && digits.length <= 16;
}

export function normalizePhoneForCompare(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function normalizeNameForCompare(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isNonNegativeDecimalString(value: unknown, allowZero = true): boolean {
  if (value === null || value === undefined) return false;
  const s = String(value).trim();
  if (!s) return false;
  if (!/^\d+(\.\d{1,6})?$/.test(s)) return false;
  const num = Number(s);
  if (!Number.isFinite(num)) return false;
  return allowZero ? num >= 0 : num > 0;
}

export function isWithinLength(value: string | null | undefined, max: number): boolean {
  if (!value) return true;
  return value.length <= max;
}

export function stripInternalUuids(message: string): string {
  // Remove UUID substrings and empty parentheses left behind
  return message
    .replace(/\(\s*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\s*\)/gi, '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function isPastDateTime(isoOrDate: string | Date, graceMinutes = 5): boolean {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return false;
  return d.getTime() < Date.now() - graceMinutes * 60_000;
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function mapTemplateToToothCondition(categoryOrCodeOrName: string): string | null {
  const raw = categoryOrCodeOrName.toLowerCase();
  if (raw.includes('implant') || raw.includes('زرع')) return 'implant';
  if (raw.includes('extract') || raw.includes('قلع') || raw.includes('خلع')) return 'missing';
  if (raw.includes('crown') || raw.includes('تاج') || raw.includes('زيركون') || raw.includes('bridge') || raw.includes('جسر')) return 'crown';
  if (raw.includes('root_canal') || raw.includes('endodont') || raw.includes('rct') || raw.includes('عصب') || raw.includes('لب')) return 'root_canal';
  if (raw.includes('fill') || raw.includes('composite') || raw.includes('restor') || raw.includes('حشو') || raw.includes('كومبوزيت')) return 'filled';
  if (raw.includes('veneer') || raw.includes('فينير')) return 'crown';
  return null;
}

export function isValidLocalDateStr(dateStr: string | null | undefined): boolean {
  if (!dateStr) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
}

export function getLocalTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function comparePatientFileNumber(aFile: string | null | undefined, bFile: string | null | undefined): number {
  const a = (aFile ?? '').trim();
  const b = (bFile ?? '').trim();
  const ma = /^PT-(\d+)$/i.exec(a);
  const mb = /^PT-(\d+)$/i.exec(b);
  if (ma && mb) {
    const diff = Number(ma[1]) - Number(mb[1]);
    if (diff !== 0) return diff;
  }
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export const VALID_BLOOD_TYPES = new Set(['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']);

export function validateBloodType(raw: string | null | undefined): { valid: boolean; normalized: string | null } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { valid: true, normalized: null };
  const upper = trimmed.toUpperCase();
  if (VALID_BLOOD_TYPES.has(upper)) {
    return { valid: true, normalized: upper };
  }
  return { valid: false, normalized: null };
}

export function validatePatientGender(raw: string | null | undefined): { valid: boolean; normalized: 'male' | 'female' } {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed || trimmed === 'male' || trimmed === 'm' || trimmed === 'ذكر') {
    return { valid: true, normalized: 'male' };
  }
  if (trimmed === 'female' || trimmed === 'f' || trimmed === 'أنثى' || trimmed === 'انثى') {
    return { valid: true, normalized: 'female' };
  }
  return { valid: false, normalized: 'male' };
}

export function validatePastOrTodayDob(
  raw: string | null | undefined,
): { valid: boolean; normalized: string | null; reason?: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { valid: true, normalized: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      reason: `تاريخ الميلاد يجب أن يكون بصيغة YYYY-MM-DD (${trimmed})`,
    };
  }
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return {
      valid: false,
      normalized: null,
      reason: `تاريخ الميلاد غير صالح (${trimmed})`,
    };
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return {
      valid: false,
      normalized: null,
      reason: `تاريخ الميلاد غير صالح تقويمياً (${trimmed})`,
    };
  }
  if (y < 1900) {
    return {
      valid: false,
      normalized: null,
      reason: `سنة الميلاد غير صالحة (${trimmed})`,
    };
  }
  const today = getLocalTodayDateStr();
  if (trimmed > today) {
    return {
      valid: false,
      normalized: null,
      reason: `تاريخ الميلاد لا يمكن أن يكون في المستقبل (${trimmed})`,
    };
  }
  return { valid: true, normalized: trimmed };
}

