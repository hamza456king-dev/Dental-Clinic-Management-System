/**
 * Exact fixed-point decimal arithmetic module (scale = 6 decimal places = 1,000,000 micro-units).
 * Strictly avoids JavaScript IEEE-754 Float precision errors for financial & inventory math.
 */

const SCALE = 1_000_000n;
const SCALE_DIGITS = 6;

export function parseDecimal(value: string | number | null | undefined): bigint {
  if (value === null || value === undefined || value === '') return 0n;
  const raw = typeof value === 'number' ? value.toString() : value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid decimal value: ${raw}`);
  }
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '000000').slice(0, SCALE_DIGITS);
  const roundedExtra = fracPart.length > SCALE_DIGITS && Number(fracPart[SCALE_DIGITS]) >= 5 ? 1n : 0n;
  const scaled = BigInt(intPart) * SCALE + BigInt(paddedFrac) + roundedExtra;
  return negative ? -scaled : scaled;
}

export function formatScaled(scaled: bigint, decimals = 2): string {
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;

  // Round to requested decimal places
  let value = abs;
  if (decimals < SCALE_DIGITS) {
    const factor = 10n ** BigInt(SCALE_DIGITS - decimals);
    const rem = abs % factor;
    value = abs - rem + (rem * 2n >= factor ? factor : 0n);
  }

  const intPart = value / SCALE;
  const fracPart = (value % SCALE).toString().padStart(SCALE_DIGITS, '0');
  const trimmedFrac = decimals > 0 ? `.${fracPart.slice(0, decimals)}` : '';
  return `${negative ? '-' : ''}${intPart.toString()}${trimmedFrac}`;
}

export function formatDecimalString(
  value: string | number | null | undefined,
  decimals = 2,
  useGrouping = true,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const scaled = parseDecimal(value);
  const raw = formatScaled(scaled, decimals);
  if (!useGrouping) return raw;
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [intStr, fracStr] = unsigned.split('.');
  const groupedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${groupedInt}${fracStr !== undefined ? `.${fracStr}` : ''}`;
}

export function addDec(a: string | number, b: string | number, decimals = 4): string {
  return formatScaled(parseDecimal(a) + parseDecimal(b), decimals);
}

export function subDec(a: string | number, b: string | number, decimals = 4): string {
  return formatScaled(parseDecimal(a) - parseDecimal(b), decimals);
}

export function mulDec(a: string | number, b: string | number, decimals = 4): string {
  const product = parseDecimal(a) * parseDecimal(b);
  // Divide by SCALE with half-up rounding
  const negative = product < 0n;
  const abs = negative ? -product : product;
  const quotient = (abs + SCALE / 2n) / SCALE;
  return formatScaled(negative ? -quotient : quotient, decimals);
}

export function divDec(a: string | number, b: string | number, decimals = 4): string {
  const divisor = parseDecimal(b);
  if (divisor === 0n) {
    throw new Error('Division by zero');
  }
  const dividend = parseDecimal(a);
  const negative = (dividend < 0n) !== (divisor < 0n);
  const absDividend = (dividend < 0n ? -dividend : dividend) * SCALE;
  const absDivisor = divisor < 0n ? -divisor : divisor;
  const quotient = (absDividend + absDivisor / 2n) / absDivisor;
  return formatScaled(negative ? -quotient : quotient, decimals);
}

export function cmpDec(a: string | number, b: string | number): number {
  const da = parseDecimal(a);
  const db = parseDecimal(b);
  if (da > db) return 1;
  if (da < db) return -1;
  return 0;
}

export function sumDec(values: Array<string | number>, decimals = 4): string {
  let total = 0n;
  for (const v of values) {
    total += parseDecimal(v);
  }
  return formatScaled(total, decimals);
}

/**
 * Target Margin Pricing: Price = Cost / (1 - TargetMarginRatio)
 * Example: Cost = 23, Margin = 40% (0.40) => 23 / 0.60 = 38.3333
 */
export function calculateTargetPrice(cost: string | number, marginPercent: string | number): string {
  const marginRatio = divDec(marginPercent, '100', 6);
  const denom = subDec('1', marginRatio, 6);
  if (cmpDec(denom, '0') <= 0) {
    throw new Error('Target margin must be less than 100%');
  }
  return divDec(cost, denom, 4);
}

/**
 * Profit Margin %: (Profit / NetRevenue) * 100
 * Returns null if NetRevenue == 0 ("غير قابل للحساب" / "N/A")
 */
export function calculateMarginPercent(profit: string | number, netRevenue: string | number): string | null {
  if (cmpDec(netRevenue, '0') === 0) {
    return null;
  }
  const ratio = divDec(profit, netRevenue, 6);
  return mulDec(ratio, '100', 2);
}
