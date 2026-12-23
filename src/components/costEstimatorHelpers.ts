import { divDec as exactDivDec } from '../lib/decimal.ts';

export function isFiniteDecimalOrZero(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '0';
  if (!/^\d+(\.\d{0,6})?$/.test(cleaned)) return '0';
  return cleaned;
}

export function divDec(a: string, b: string): string {
  try {
    const den = Number(b);
    if (!Number.isFinite(den) || den <= 0) return '0.0000';
    return exactDivDec(a || '0', b, 4);
  } catch {
    return '0.0000';
  }
}
