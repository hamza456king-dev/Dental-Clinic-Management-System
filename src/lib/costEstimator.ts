import { addDec, cmpDec, divDec, mulDec, subDec, sumDec } from './decimal.ts';
import { isValidFdiTooth } from './validation.ts';

export type PriceBookCategory = 'treatment' | 'material' | 'lab' | 'consumable';
export type EstimateSection = 'material' | 'lab' | 'consumable' | 'time' | 'overhead';
export type ProcedureGroup = 'rct' | 'composite_filling' | 'zirconia_crown' | 'pfm_crown' | 'custom';
export type SealerType = 'bioceramic' | 'epoxy' | 'zoe';
export type FillingSurfaces = 'O' | 'MO' | 'DO' | 'MOD';
export type CrownType = 'zirconia' | 'pfm' | 'none';
export type OverheadMode = 'none' | 'percent' | 'fixed';

export interface PriceBookItemDTO {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  category: PriceBookCategory;
  unit: string;
  packSize: string;
  unitsPerPack: string;
  packPrice: string;
  unitCost: string;
  salePrice: string | null;
  currencyCode: string;
  supplierName: string | null;
  effectiveDate: string;
  materialId: string | null;
  isSampleDefault: boolean;
  isActive: boolean;
}

export interface EstimatorSettingsDTO {
  chairCostPerHour: string;
  dentistCostPerHour: string;
  assistantCostPerHour: string;
  includeChairTime: boolean;
  includeStaffTime: boolean;
  overheadMode: OverheadMode;
  overheadValue: string;
  defaultTargetMarginPct: string;
  roundingStep: string;
}

export interface ToothAnatomyInfo {
  valid: boolean;
  toothNumber: string;
  arch: 'upper' | 'lower';
  toothType: 'molar' | 'premolar' | 'anterior' | 'primary';
  defaultCanals: number;
  labelAr: string;
  labelEn: string;
}

export function inferToothAnatomy(rawTooth: string): ToothAnatomyInfo {
  const cleaned = String(rawTooth ?? '').trim();
  if (!isValidFdiTooth(cleaned)) {
    return {
      valid: false,
      toothNumber: cleaned,
      arch: 'upper',
      toothType: 'molar',
      defaultCanals: 1,
      labelAr: 'رقم سن غير صالح وفق ترقيم FDI',
      labelEn: 'Invalid FDI tooth number',
    };
  }
  const q = Number(cleaned[0]);
  const pos = Number(cleaned[1]);
  const arch: 'upper' | 'lower' = q === 1 || q === 2 || q === 5 || q === 6 ? 'upper' : 'lower';
  const isPrimary = q >= 5 && q <= 8;

  if (isPrimary) {
    return {
      valid: true,
      toothNumber: cleaned,
      arch,
      toothType: 'primary',
      defaultCanals: pos >= 4 ? 3 : 1,
      labelAr: arch === 'upper' ? 'سن لبني علوي' : 'سن لبني سفلي',
      labelEn: arch === 'upper' ? 'Upper primary tooth' : 'Lower primary tooth',
    };
  }

  if (pos >= 6) {
    return {
      valid: true,
      toothNumber: cleaned,
      arch,
      toothType: 'molar',
      defaultCanals: arch === 'upper' ? 3 : 3,
      labelAr:
        arch === 'upper'
          ? pos === 7
            ? 'رحى ثانية علوية'
            : pos === 6
              ? 'رحى أولى علوية'
              : 'ضرس عقل علوي'
          : pos === 7
            ? 'رحى ثانية سفلية'
            : pos === 6
              ? 'رحى أولى سفلية'
              : 'ضرس عقل سفلي',
      labelEn:
        arch === 'upper'
          ? pos === 7
            ? 'Upper second molar'
            : pos === 6
              ? 'Upper first molar'
              : 'Upper third molar'
          : pos === 7
            ? 'Lower second molar'
            : pos === 6
              ? 'Lower first molar'
              : 'Lower third molar',
    };
  }
  if (pos === 4 || pos === 5) {
    return {
      valid: true,
      toothNumber: cleaned,
      arch,
      toothType: 'premolar',
      defaultCanals: arch === 'upper' && pos === 4 ? 2 : 1,
      labelAr: arch === 'upper' ? 'ضاحك علوي' : 'ضاحك سفلي',
      labelEn: arch === 'upper' ? 'Upper premolar' : 'Lower premolar',
    };
  }
  return {
    valid: true,
    toothNumber: cleaned,
    arch,
    toothType: 'anterior',
    defaultCanals: 1,
    labelAr: arch === 'upper' ? 'سن أمامي علوي' : 'سن أمامي سفلي',
    labelEn: arch === 'upper' ? 'Upper anterior tooth' : 'Lower anterior tooth',
  };
}

export function surfaceMultiplier(surfaces: FillingSurfaces): number {
  switch (surfaces) {
    case 'O':
      return 1;
    case 'MO':
    case 'DO':
      return 2;
    case 'MOD':
      return 3;
    default:
      return 1;
  }
}

export interface DefaultPriceBookSeed {
  code: string;
  name: string;
  nameAr: string;
  category: PriceBookCategory;
  unit: string;
  packSize: string;
  unitsPerPack: string;
  packPrice: string;
  salePrice?: string;
  supplierName?: string;
}

// Clearly labeled EDITABLE EXAMPLE DEFAULTS (NOT market facts!)
export const DEFAULT_PRICE_BOOK_SEEDS: DefaultPriceBookSeed[] = [
  // RCT Materials
  { code: 'PB-ENDO-FILE', name: 'Rotary Endodontic File', nameAr: 'مبرد روتاري لعلاج العصب', category: 'material', unit: 'ملف/قناة', packSize: '6 files/pack', unitsPerPack: '6', packPrice: '18.00' },
  { code: 'PB-ENDO-IRR', name: 'Irrigation Solutions (NaOCl/EDTA)', nameAr: 'محاليل إرواء وغسيل أقنية', category: 'material', unit: 'قناة', packSize: '100 ml', unitsPerPack: '20', packPrice: '10.00' },
  { code: 'PB-ENDO-GP', name: 'Gutta-Percha Cones', nameAr: 'أقماع غوتابيركا', category: 'material', unit: 'قناة', packSize: '60 cones', unitsPerPack: '60', packPrice: '12.00' },
  { code: 'PB-SEAL-BIO', name: 'Bioceramic Sealer', nameAr: 'بايو سيراميك سيلر', category: 'material', unit: 'جرعة قناة', packSize: '1 syringe (20 doses)', unitsPerPack: '20', packPrice: '60.00' },
  { code: 'PB-SEAL-EPX', name: 'Epoxy Resin Sealer', nameAr: 'سيلر إيبوكسي (بديل)', category: 'material', unit: 'جرعة قناة', packSize: '1 tube (30 doses)', unitsPerPack: '30', packPrice: '30.00' },
  { code: 'PB-SEAL-ZOE', name: 'ZOE Root Sealer', nameAr: 'سيلر أكسيد الزنك والأوجينول', category: 'material', unit: 'جرعة قناة', packSize: '1 bottle (40 doses)', unitsPerPack: '40', packPrice: '16.00' },
  { code: 'PB-ENDO-PP', name: 'Paper Points', nameAr: 'نقاط ورقية تجفيف', category: 'material', unit: 'مجموعة قناة', packSize: '100 points', unitsPerPack: '25', packPrice: '5.00' },
  { code: 'PB-TMP-FILL', name: 'Temporary Filling', nameAr: 'حشوة مؤقتة', category: 'material', unit: 'تطبيق', packSize: '1 jar (40 apps)', unitsPerPack: '40', packPrice: '12.00' },
  { code: 'PB-RUB-DAM', name: 'Rubber Dam & Isolation', nameAr: 'عازل مطاطي وأدوات عزل', category: 'consumable', unit: 'طقم', packSize: '36 sheets', unitsPerPack: '36', packPrice: '18.00' },
  // Composite Filling Materials
  { code: 'PB-COMP-SYR', name: 'Nanohybrid Composite Resin', nameAr: 'حشوة كمبوزت تجميلية', category: 'material', unit: 'سطح', packSize: '4g syringe (~16 surfaces)', unitsPerPack: '16', packPrice: '32.00' },
  { code: 'PB-COMP-BOND', name: 'Etch & Bonding System', nameAr: 'إتش وبوندنغ', category: 'material', unit: 'سطح', packSize: '1 kit (40 apps)', unitsPerPack: '40', packPrice: '40.00' },
  { code: 'PB-COMP-MATX', name: 'Matrix Band & Wedge', nameAr: 'مصفوفة ووتد تشريحي', category: 'consumable', unit: 'طقم', packSize: '50 sets', unitsPerPack: '50', packPrice: '20.00' },
  { code: 'PB-COMP-POL', name: 'Finishing & Polishing Discs', nameAr: 'أقراص تشطيب وتلميع', category: 'consumable', unit: 'طقم', packSize: '30 sets', unitsPerPack: '30', packPrice: '15.00' },
  // Crown & Prosthodontic Lab Fees (Editable examples; Zirconia lab fee = $25 as requested)
  { code: 'PB-LAB-ZIRC', name: 'Zirconia Crown Lab Fee', nameAr: 'أجر مخبر تاج زيركون', category: 'lab', unit: 'وحدة', packSize: '1 crown', unitsPerPack: '1', packPrice: '25.00', supplierName: 'مخبر افتراضي (قابل للتعديل)' },
  { code: 'PB-LAB-PFM', name: 'Metal-Ceramic (PFM) Lab Fee', nameAr: 'أجر مخبر تاج معدن-خزف', category: 'lab', unit: 'وحدة', packSize: '1 crown', unitsPerPack: '1', packPrice: '15.00', supplierName: 'مخبر افتراضي (قابل للتعديل)' },
  { code: 'PB-CRN-IMP', name: 'Impression / Digital Scan', nameAr: 'طبعة سيليكون / مسح رقمي', category: 'material', unit: 'طبعة', packSize: '1 kit (20 imp)', unitsPerPack: '20', packPrice: '40.00' },
  { code: 'PB-CRN-TEMP', name: 'Temporary Crown', nameAr: 'تاج مؤقت', category: 'material', unit: 'وحدة', packSize: '1 kit (25 crowns)', unitsPerPack: '25', packPrice: '25.00' },
  { code: 'PB-CRN-CEM', name: 'Resin Luting Cement', nameAr: 'إسمنت تثبيت نهائي', category: 'material', unit: 'تطبيق', packSize: '1 syringe (15 caps)', unitsPerPack: '15', packPrice: '30.00' },
  // General visit consumables
  { code: 'PB-GEN-PPE', name: 'PPE, Sterilization & Anesthetic', nameAr: 'مستهلكات عامة وتعقيم وتخدير', category: 'consumable', unit: 'زيارة', packSize: '1 pack (50 kits)', unitsPerPack: '50', packPrice: '75.00' },
];

export interface EstimateLineInput {
  key: string;
  priceBookItemId?: string | null;
  materialId?: string | null;
  section: EstimateSection;
  procedureGroup: ProcedureGroup;
  name: string;
  nameAr: string;
  unit: string;
  quantity: string;
  unitCost: string;
  originalUnitCost: string;
  currencyCode: string;
  isManualOverride: boolean;
  basisNote?: string;
}

export interface CalculatedEstimateLine extends EstimateLineInput {
  lineTotal: string;
}

export interface EstimateCalculationInput {
  toothNumber: string;
  includeRct: boolean;
  includeFilling: boolean;
  crownType: CrownType;
  canalsCount: number;
  sealerType: SealerType;
  fillingSurfaces: FillingSurfaces;
  chairMinutes?: number;
  currencyCode: string;
  fxRateToClinicCurrency?: Record<string, string>;
  priceBook: PriceBookItemDTO[];
  settings: EstimatorSettingsDTO;
  manualLinesOverride?: EstimateLineInput[];
  targetMarginPct?: string;
  roundToDollar?: boolean;
  approvedPatientPrice?: string;
  discountAmount?: string;
  taxPercent?: string;
}

export interface EstimateCalculationResult {
  tooth: ToothAnatomyInfo;
  lines: CalculatedEstimateLine[];
  directMaterialsCost: string;
  labCost: string;
  consumablesCost: string;
  chairStaffCost: string;
  overheadCost: string;
  totalEstimatedCost: string;
  estimatedCostLow: string;
  estimatedCostHigh: string;
  targetMarginPct: string;
  suggestedPatientPrice: string;
  approvedPatientPrice: string;
  discountAmount: string;
  taxPercent: string;
  taxAmount: string;
  netPatientTotal: string;
  estimatedProfit: string;
  estimatedMarginPct: string;
  currencyCode: string;
  assumptions: string[];
}

function roundToStep(value: string, step: string): string {
  const num = Number(value);
  const st = Number(step);
  if (!Number.isFinite(num)) return '0.00';
  if (!Number.isFinite(st) || st <= 0) return num.toFixed(2);
  return (Math.ceil(num / st) * st).toFixed(2);
}

function findPb(priceBook: PriceBookItemDTO[], code: string): PriceBookItemDTO | undefined {
  return priceBook.find((i) => i.code === code && i.isActive);
}

function resolveUnitCostInClinicCurrency(
  item: PriceBookItemDTO | undefined,
  clinicCurrency: string,
  fxMap?: Record<string, string>,
): { unitCost: string; note?: string } {
  if (!item) return { unitCost: '0.0000' };
  const raw = item.unitCost || (cmpDec(item.unitsPerPack, '0') > 0 ? divDec(item.packPrice, item.unitsPerPack, 4) : '0.0000');
  if (item.currencyCode === clinicCurrency) {
    return { unitCost: raw };
  }
  const rate = fxMap?.[`${item.currencyCode}_${clinicCurrency}`];
  if (rate && cmpDec(rate, '0') > 0) {
    return {
      unitCost: mulDec(raw, rate, 4),
      note: `محوّل من ${item.currencyCode} بسعر صرف ${rate}`,
    };
  }
  return { unitCost: raw, note: `العملة الأصلية ${item.currencyCode} (لم يتوفر سعر صرف مسجل)` };
}

export function generateDefaultEstimateLines(input: EstimateCalculationInput): EstimateLineInput[] {
  const lines: EstimateLineInput[] = [];
  const canals = Math.max(1, Math.min(6, Math.round(Number(input.canalsCount) || 1)));
  const surfMult = surfaceMultiplier(input.fillingSurfaces);

  const pushFromPb = (
    key: string,
    code: string,
    section: EstimateSection,
    procedureGroup: ProcedureGroup,
    qty: string,
    basisNote: string,
    fallbackName: string,
    fallbackNameAr: string,
    fallbackUnit: string,
  ) => {
    const pb = findPb(input.priceBook, code);
    const resolved = resolveUnitCostInClinicCurrency(pb, input.currencyCode, input.fxRateToClinicCurrency);
    lines.push({
      key,
      priceBookItemId: pb?.id ?? null,
      materialId: pb?.materialId ?? null,
      section,
      procedureGroup,
      name: pb?.name ?? fallbackName,
      nameAr: pb?.nameAr ?? fallbackNameAr,
      unit: pb?.unit ?? fallbackUnit,
      quantity: qty,
      unitCost: resolved.unitCost,
      originalUnitCost: resolved.unitCost,
      currencyCode: input.currencyCode,
      isManualOverride: false,
      basisNote: resolved.note ? `${basisNote} · ${resolved.note}` : basisNote,
    });
  };

  if (input.includeRct) {
    pushFromPb('rct-file', 'PB-ENDO-FILE', 'material', 'rct', String(canals), `لكل قناة (${canals})`, 'Rotary Endodontic File', 'مبرد روتاري لعلاج العصب', 'ملف/قناة');
    pushFromPb('rct-irr', 'PB-ENDO-IRR', 'material', 'rct', String(canals), `لكل قناة (${canals})`, 'Irrigation Solutions', 'محاليل إرواء وغسيل أقنية', 'قناة');
    pushFromPb('rct-gp', 'PB-ENDO-GP', 'material', 'rct', String(canals), `لكل قناة (${canals})`, 'Gutta-Percha Cones', 'أقماع غوتابيركا', 'قناة');
    const sealerCode =
      input.sealerType === 'bioceramic'
        ? 'PB-SEAL-BIO'
        : input.sealerType === 'epoxy'
          ? 'PB-SEAL-EPX'
          : 'PB-SEAL-ZOE';
    const sealerNameAr =
      input.sealerType === 'bioceramic'
        ? 'بايو سيراميك سيلر'
        : input.sealerType === 'epoxy'
          ? 'سيلر إيبوكسي'
          : 'سيلر ZOE';
    pushFromPb('rct-sealer', sealerCode, 'material', 'rct', String(canals), `سيلر حسب القنوات (${canals})`, 'Root Canal Sealer', sealerNameAr, 'جرعة قناة');
    pushFromPb('rct-pp', 'PB-ENDO-PP', 'material', 'rct', String(canals), `لكل قناة (${canals})`, 'Paper Points', 'نقاط ورقية تجفيف', 'مجموعة قناة');
    pushFromPb('rct-tmp', 'PB-TMP-FILL', 'material', 'rct', '1', 'كمية ثابتة للعلاج', 'Temporary Filling', 'حشوة مؤقتة', 'تطبيق');
    pushFromPb('rct-dam', 'PB-RUB-DAM', 'consumable', 'rct', '1', 'مستهلك عزل ثابت', 'Rubber Dam & Isolation', 'عازل مطاطي وأدوات عزل', 'طقم');
  }

  if (input.includeFilling) {
    pushFromPb('fill-comp', 'PB-COMP-SYR', 'material', 'composite_filling', String(surfMult), `حسب الأسطح ${input.fillingSurfaces} (${surfMult})`, 'Composite Resin', 'حشوة كمبوزت تجميلية', 'سطح');
    pushFromPb('fill-bond', 'PB-COMP-BOND', 'material', 'composite_filling', String(surfMult), `بوندنغ وإتش (${surfMult} سطح)`, 'Etch & Bonding', 'إتش وبوندنغ', 'سطح');
    if (surfMult >= 2) {
      pushFromPb('fill-matx', 'PB-COMP-MATX', 'consumable', 'composite_filling', '1', `حشوة متعددة الأسطح (${input.fillingSurfaces})`, 'Matrix Band & Wedge', 'مصفوفة ووتد تشريحي', 'طقم');
    }
    pushFromPb('fill-pol', 'PB-COMP-POL', 'consumable', 'composite_filling', '1', 'تشطيب وتلميع ثابت', 'Finishing & Polishing', 'أقراص تشطيب وتلميع', 'طقم');
  }

  if (input.crownType === 'zirconia' || input.crownType === 'pfm') {
    const isZirc = input.crownType === 'zirconia';
    pushFromPb(
      'crn-lab',
      isZirc ? 'PB-LAB-ZIRC' : 'PB-LAB-PFM',
      'lab',
      isZirc ? 'zirconia_crown' : 'pfm_crown',
      '1',
      'أجر مخبر خارجي منفصل عن المواد',
      isZirc ? 'Zirconia Crown Lab Fee' : 'PFM Crown Lab Fee',
      isZirc ? 'أجر مخبر تاج زيركون' : 'أجر مخبر تاج معدن-خزف',
      'وحدة',
    );
    pushFromPb('crn-imp', 'PB-CRN-IMP', 'material', isZirc ? 'zirconia_crown' : 'pfm_crown', '1', 'طبعة أو مسح رقمي', 'Impression / Scan', 'طبعة سيليكون / مسح رقمي', 'طبعة');
    pushFromPb('crn-tmp', 'PB-CRN-TEMP', 'material', isZirc ? 'zirconia_crown' : 'pfm_crown', '1', 'تاج مؤقت', 'Temporary Crown', 'تاج مؤقت', 'وحدة');
    pushFromPb('crn-cem', 'PB-CRN-CEM', 'material', isZirc ? 'zirconia_crown' : 'pfm_crown', '1', 'إسمنت تثبيت نهائي', 'Resin Cement', 'إسمنت تثبيت نهائي', 'تطبيق');
  }

  if (lines.length > 0) {
    pushFromPb('gen-ppe', 'PB-GEN-PPE', 'consumable', 'custom', '1', 'مستهلكات تعقيم ووقاية عامة للجلسة', 'PPE & Sterilization', 'مستهلكات عامة وتعقيم وتخدير', 'زيارة');
  }

  return lines;
}

export function calculateCostEstimate(input: EstimateCalculationInput): EstimateCalculationResult {
  const tooth = inferToothAnatomy(input.toothNumber);
  const rawLines = input.manualLinesOverride ?? generateDefaultEstimateLines(input);

  const lines: CalculatedEstimateLine[] = rawLines.map((l) => {
    const qtySafe = cmpDec(l.quantity || '0', '0') >= 0 ? l.quantity || '0' : '0';
    const costSafe = cmpDec(l.unitCost || '0', '0') >= 0 ? l.unitCost || '0' : '0';
    return {
      ...l,
      quantity: qtySafe,
      unitCost: costSafe,
      lineTotal: mulDec(qtySafe, costSafe, 2),
    };
  });

  const directMaterialsCost = sumDec(
    lines.filter((l) => l.section === 'material').map((l) => l.lineTotal),
    2,
  );
  const labCost = sumDec(
    lines.filter((l) => l.section === 'lab').map((l) => l.lineTotal),
    2,
  );
  const consumablesCost = sumDec(
    lines.filter((l) => l.section === 'consumable').map((l) => l.lineTotal),
    2,
  );

  // Time cost (Chair + optional Dentist/Assistant)
  const mins =
    input.chairMinutes ??
    (input.includeRct ? 60 : 0) + (input.includeFilling ? 30 : 0) + (input.crownType !== 'none' ? 45 : 0);
  const hours = divDec(String(Math.max(0, mins)), '60', 6);
  let chairStaffCost = '0.00';
  if (mins > 0) {
    const parts: string[] = [];
    if (input.settings.includeChairTime) {
      parts.push(mulDec(hours, input.settings.chairCostPerHour || '0', 4));
    }
    if (input.settings.includeStaffTime) {
      parts.push(mulDec(hours, input.settings.dentistCostPerHour || '0', 4));
      parts.push(mulDec(hours, input.settings.assistantCostPerHour || '0', 4));
    }
    chairStaffCost = sumDec(parts, 2);
  }

  const baseSubtotal = sumDec([directMaterialsCost, labCost, consumablesCost, chairStaffCost], 2);

  let overheadCost = '0.00';
  if (input.settings.overheadMode === 'percent') {
    const pct = divDec(input.settings.overheadValue || '0', '100', 6);
    overheadCost = mulDec(baseSubtotal, pct, 2);
  } else if (input.settings.overheadMode === 'fixed') {
    overheadCost = addDec(input.settings.overheadValue || '0', '0', 2);
  }

  const totalEstimatedCost = sumDec([baseSubtotal, overheadCost], 2);

  // Low-High variance range (+/-10% on variable materials/consumables; lab stays fixed)
  const variableCost = sumDec([directMaterialsCost, consumablesCost], 2);
  const spread = mulDec(variableCost, '0.10', 2);
  const estimatedCostLow = cmpDec(subDec(totalEstimatedCost, spread, 2), '0') >= 0
    ? subDec(totalEstimatedCost, spread, 2)
    : '0.00';
  const estimatedCostHigh = addDec(totalEstimatedCost, spread, 2);

  const marginPctInput = input.targetMarginPct ?? input.settings.defaultTargetMarginPct ?? '45';
  const clampedMargin =
    cmpDec(marginPctInput, '95') > 0
      ? '95'
      : cmpDec(marginPctInput, '0') < 0
        ? '0'
        : addDec(marginPctInput, '0', 1);
  const divisorDec = subDec('1', divDec(clampedMargin, '100', 6), 6);
  const safeDivisor = cmpDec(divisorDec, '0.05') < 0 ? '0.050000' : divisorDec;
  const rawSuggested = divDec(totalEstimatedCost, safeDivisor, 4);
  const roundToDollar = input.roundToDollar === true;
  const suggestedPatientPrice = roundToDollar
    ? roundToStep(rawSuggested, '1')
    : addDec(rawSuggested, '0', 2);

  const approvedPatientPrice =
    input.approvedPatientPrice !== undefined && input.approvedPatientPrice.trim() !== ''
      ? addDec(input.approvedPatientPrice, '0', 2)
      : suggestedPatientPrice;

  const discountAmount =
    input.discountAmount && cmpDec(input.discountAmount, '0') > 0
      ? addDec(input.discountAmount, '0', 2)
      : '0.00';
  const afterDiscount = cmpDec(subDec(approvedPatientPrice, discountAmount, 2), '0') >= 0
    ? subDec(approvedPatientPrice, discountAmount, 2)
    : '0.00';

  const taxPctStr =
    input.taxPercent && cmpDec(input.taxPercent, '0') > 0 ? addDec(input.taxPercent, '0', 2) : '0.00';
  const taxAmount = mulDec(afterDiscount, divDec(taxPctStr, '100', 6), 2);
  const netPatientTotal = addDec(afterDiscount, taxAmount, 2);

  const estimatedProfit = subDec(afterDiscount, totalEstimatedCost, 2);
  const estimatedMarginPct =
    cmpDec(afterDiscount, '0') > 0
      ? mulDec(divDec(estimatedProfit, afterDiscount, 6), '100', 1)
      : '0.0';
  const marginNum = Number(clampedMargin);

  const assumptions: string[] = [
    roundToDollar
      ? `قاعدة التقريب المطبقة على السعر المقترح: تقريب اختياري لأعلى دولار (${input.currencyCode})`
      : `قاعدة التقريب المطبقة على السعر المقترح: تقريب دقيق لأقرب سنت (0.01 ${input.currencyCode})`,
    'الأسعار الافتراضية في دفتر الأسعار أمثلة قابلة للتعديل وليست أسعار سوق ملزمة.',
    'الضريبة والخصم بنود منفصلة تماماً عن التكلفة التقديرية الداخلية.',
    'أجر المخبر مفصول بالكامل عن كلفة المواد المباشرة والمستهلكات العامة.',
    'مدى التكلفة (منخفض–مرتفع) يطبّق هامش ±10% على المواد والمستهلكات المتغيرة فقط.',
  ];
  if (input.includeRct) {
    assumptions.push(`سحب العصب محسوب على أساس ${input.canalsCount} قناة بنوع سيلر: ${input.sealerType === 'bioceramic' ? 'بايو سيراميك' : input.sealerType === 'epoxy' ? 'إيبوكسي' : 'ZOE'}.`);
  }
  if (input.includeFilling) {
    assumptions.push(`حشوة الكمبوزت محسوبة على أساس ${surfaceMultiplier(input.fillingSurfaces)} سطح (${input.fillingSurfaces}).`);
  }

  return {
    tooth,
    lines,
    directMaterialsCost,
    labCost,
    consumablesCost,
    chairStaffCost,
    overheadCost,
    totalEstimatedCost,
    estimatedCostLow,
    estimatedCostHigh,
    targetMarginPct: marginNum.toFixed(1),
    suggestedPatientPrice,
    approvedPatientPrice,
    discountAmount,
    taxPercent: taxPctStr,
    taxAmount,
    netPatientTotal,
    estimatedProfit,
    estimatedMarginPct,
    currencyCode: input.currencyCode,
    assumptions,
  };
}
