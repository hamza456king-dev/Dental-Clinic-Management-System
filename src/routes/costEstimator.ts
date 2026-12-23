import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db, withTx } from '../db/index.ts';
import {
  clinics,
  costEstimateItems,
  costEstimates,
  costEstimatorSettings,
  costSnapshots,
  exchangeRates,
  lots,
  materialConsumptions,
  materials,
  priceBookItems,
  procedureExecutions,
} from '../db/schema.ts';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import { appendAuditLog } from '../lib/audit.ts';
import { cmpDec, divDec, mulDec, subDec, sumDec } from '../lib/decimal.ts';
import { getLocalTodayDateStr, isNonNegativeDecimalString, isValidFdiTooth } from '../lib/validation.ts';
import {
  calculateCostEstimate,
  DEFAULT_PRICE_BOOK_SEEDS,
  type CrownType,
  type EstimateLineInput,
  type EstimatorSettingsDTO,
  type FillingSurfaces,
  type OverheadMode,
  type PriceBookCategory,
  type PriceBookItemDTO,
  type SealerType,
} from '../lib/costEstimator.ts';

export const costEstimatorRouter = Router();
costEstimatorRouter.use(requireAuth);

// Receptionist NEVER accesses internal cost book, margins, or supplier prices
function requireCostAccess(req: AuthRequest, res: import('express').Response, next: import('express').NextFunction): void {
  const role = req.clinicUser?.role;
  if (role === 'clinic_admin' || role === 'dentist' || role === 'accountant') {
    next();
    return;
  }
  res.status(403).json({
    error: 'غير مصرح لك بالوصول إلى دفتر الأسعار والتكاليف والهوامش الداخلية.',
    code: 'FORBIDDEN_COST_ACCESS',
  });
}

async function getClinicCurrency(clinicId: string): Promise<string> {
  const [clinic] = await db
    .select({ reportingCurrency: clinics.reportingCurrency, baseCurrency: clinics.baseCurrency })
    .from(clinics)
    .where(eq(clinics.id, clinicId))
    .limit(1);
  return clinic?.reportingCurrency || clinic?.baseCurrency || 'USD';
}

async function ensureDefaultPriceBookAndSettings(clinicId: string): Promise<{
  priceBook: PriceBookItemDTO[];
  settings: EstimatorSettingsDTO;
  clinicCurrency: string;
}> {
  const clinicCurrency = await getClinicCurrency(clinicId);
  const existingPb = await db
    .select()
    .from(priceBookItems)
    .where(eq(priceBookItems.clinicId, clinicId));

  if (existingPb.length === 0) {
    const today = getLocalTodayDateStr();
    const existingMats = await db.select().from(materials).where(eq(materials.clinicId, clinicId));
    for (const seed of DEFAULT_PRICE_BOOK_SEEDS) {
      const unitCost =
        cmpDec(seed.unitsPerPack, '0') > 0
          ? divDec(seed.packPrice, seed.unitsPerPack, 4)
          : seed.packPrice;
      const matchedMat = existingMats.find((m) =>
        m.nameAr.includes('كمبوزت') && seed.code === 'PB-COMP-SYR',
      );
      await db
        .insert(priceBookItems)
        .values({
          clinicId,
          code: seed.code,
          name: seed.name,
          nameAr: seed.nameAr,
          category: seed.category,
          unit: seed.unit,
          packSize: seed.packSize,
          unitsPerPack: seed.unitsPerPack,
          packPrice: seed.packPrice,
          unitCost,
          salePrice: seed.salePrice ?? null,
          currencyCode: clinicCurrency,
          supplierName: seed.supplierName ?? null,
          effectiveDate: today,
          materialId: matchedMat?.id ?? null,
          isSampleDefault: true,
          isActive: true,
        })
        .onConflictDoNothing();
    }
  }

  let [settingsRow] = await db
    .select()
    .from(costEstimatorSettings)
    .where(eq(costEstimatorSettings.clinicId, clinicId))
    .limit(1);

  if (!settingsRow) {
    [settingsRow] = await db
      .insert(costEstimatorSettings)
      .values({ clinicId })
      .returning();
  }

  const pbRows = await db
    .select()
    .from(priceBookItems)
    .where(eq(priceBookItems.clinicId, clinicId));

  return {
    clinicCurrency,
    priceBook: pbRows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      nameAr: r.nameAr,
      category: r.category as PriceBookCategory,
      unit: r.unit,
      packSize: r.packSize,
      unitsPerPack: r.unitsPerPack,
      packPrice: r.packPrice,
      unitCost: r.unitCost,
      salePrice: r.salePrice,
      currencyCode: r.currencyCode,
      supplierName: r.supplierName,
      effectiveDate: r.effectiveDate,
      materialId: r.materialId,
      isSampleDefault: r.isSampleDefault,
      isActive: r.isActive,
    })),
    settings: {
      chairCostPerHour: settingsRow.chairCostPerHour,
      dentistCostPerHour: settingsRow.dentistCostPerHour,
      assistantCostPerHour: settingsRow.assistantCostPerHour,
      includeChairTime: settingsRow.includeChairTime,
      includeStaffTime: settingsRow.includeStaffTime,
      overheadMode: settingsRow.overheadMode as OverheadMode,
      overheadValue: settingsRow.overheadValue,
      defaultTargetMarginPct: settingsRow.defaultTargetMarginPct,
      roundingStep: settingsRow.roundingStep,
    },
  };
}

async function loadFxMap(clinicId: string): Promise<Record<string, string>> {
  const rows = await db
    .select()
    .from(exchangeRates)
    .where(and(eq(exchangeRates.clinicId, clinicId), eq(exchangeRates.isActive, true)));
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[`${r.fromCurrency}_${r.toCurrency}`] = r.rate;
  }
  return map;
}

// ---------------------------------------------------------------------------
// 1. Price Book CRUD & Settings
// ---------------------------------------------------------------------------
costEstimatorRouter.get('/price-book', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const data = await ensureDefaultPriceBookAndSettings(clinicId);
    res.json(data);
  } catch (error) {
    console.error('Load price book failed:', error);
    res.status(500).json({ error: 'تعذر تحميل دفتر أسعار العيادة.' });
  }
});

costEstimatorRouter.post('/price-book', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const body = req.body as {
      code?: string;
      name?: string;
      nameAr?: string;
      category?: PriceBookCategory;
      unit?: string;
      packSize?: string;
      unitsPerPack?: string;
      packPrice?: string;
      salePrice?: string | null;
      supplierName?: string | null;
      effectiveDate?: string;
      materialId?: string | null;
    };

    if (!body.code?.trim() || !body.nameAr?.trim() || !body.packPrice?.trim()) {
      res.status(400).json({ error: 'الرمز والاسم وسعر العبوة مطلوبة.' });
      return;
    }
    if (!isNonNegativeDecimalString(body.packPrice, true) || !isNonNegativeDecimalString(body.unitsPerPack || '1', false)) {
      res.status(400).json({ error: 'سعر العبوة وعدد الوحدات يجب أن تكون قيماً صحيحة غير سالبة.' });
      return;
    }

    const clinicCurrency = await getClinicCurrency(clinicId);
    const unitsPerPack = body.unitsPerPack?.trim() || '1';
    const unitCost = divDec(body.packPrice.trim(), unitsPerPack, 4);
    const effectiveDate = body.effectiveDate?.trim() || getLocalTodayDateStr();

    const created = await withTx(async (tx) => {
      const [row] = await tx
        .insert(priceBookItems)
        .values({
          clinicId,
          code: body.code!.trim().toUpperCase(),
          name: (body.name || body.nameAr!).trim(),
          nameAr: body.nameAr!.trim(),
          category: body.category || 'material',
          unit: body.unit?.trim() || 'وحدة',
          packSize: body.packSize?.trim() || '1',
          unitsPerPack,
          packPrice: body.packPrice!.trim(),
          unitCost,
          salePrice: body.salePrice?.trim() || null,
          currencyCode: clinicCurrency,
          supplierName: body.supplierName?.trim() || null,
          effectiveDate,
          materialId: body.materialId || null,
          isSampleDefault: false,
          isActive: true,
          updatedBy: req.clinicUser!.id,
        })
        .returning();

      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PRICE_BOOK_ITEM_CREATED',
        entityType: 'price_book',
        entityId: row.code,
        afterState: { nameAr: row.nameAr, packPrice: row.packPrice, unitCost: row.unitCost, currency: row.currencyCode },
      });
      return row;
    });

    res.status(201).json({ item: created });
  } catch (error) {
    console.error('Create price book item failed:', error);
    res.status(400).json({ error: 'تعذر إضافة بند دفتر الأسعار (تأكد من عدم تكرار الرمز).' });
  }
});

costEstimatorRouter.put('/price-book/:id', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const id = String(req.params.id);
    const body = req.body as {
      nameAr?: string;
      name?: string;
      category?: PriceBookCategory;
      unit?: string;
      packSize?: string;
      unitsPerPack?: string;
      packPrice?: string;
      salePrice?: string | null;
      supplierName?: string | null;
      effectiveDate?: string;
      materialId?: string | null;
      isActive?: boolean;
    };

    const updated = await withTx(async (tx) => {
      const [existing] = await tx
        .select()
        .from(priceBookItems)
        .where(and(eq(priceBookItems.id, id), eq(priceBookItems.clinicId, clinicId)))
        .limit(1);
      if (!existing) throw new Error('NOT_FOUND:البند غير موجود.');

      const packPrice = body.packPrice !== undefined ? body.packPrice.trim() : existing.packPrice;
      const unitsPerPack = body.unitsPerPack !== undefined ? body.unitsPerPack.trim() : existing.unitsPerPack;
      if (!isNonNegativeDecimalString(packPrice, true) || !isNonNegativeDecimalString(unitsPerPack, false)) {
        throw new Error('INVALID:قيم السعر والوحدات غير صالحة.');
      }
      const unitCost = divDec(packPrice, unitsPerPack, 4);

      const [saved] = await tx
        .update(priceBookItems)
        .set({
          nameAr: body.nameAr?.trim() ?? existing.nameAr,
          name: body.name?.trim() ?? existing.name,
          category: body.category ?? existing.category,
          unit: body.unit?.trim() ?? existing.unit,
          packSize: body.packSize?.trim() ?? existing.packSize,
          unitsPerPack,
          packPrice,
          unitCost,
          salePrice: body.salePrice === undefined ? existing.salePrice : body.salePrice,
          supplierName: body.supplierName === undefined ? existing.supplierName : body.supplierName,
          effectiveDate: body.effectiveDate ?? existing.effectiveDate,
          materialId: body.materialId === undefined ? existing.materialId : body.materialId,
          isSampleDefault: false,
          isActive: body.isActive ?? existing.isActive,
          updatedBy: req.clinicUser!.id,
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(priceBookItems.id, id), eq(priceBookItems.clinicId, clinicId)))
        .returning();

      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PRICE_BOOK_ITEM_UPDATED',
        entityType: 'price_book',
        entityId: saved.code,
        beforeState: { packPrice: existing.packPrice, unitCost: existing.unitCost, supplierName: existing.supplierName },
        afterState: { packPrice: saved.packPrice, unitCost: saved.unitCost, supplierName: saved.supplierName },
        reason: `تعديل سعر "${saved.nameAr}" من ${existing.unitCost} إلى ${saved.unitCost} ${saved.currencyCode}`,
      });

      return saved;
    });

    res.json({ item: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    res.status(400).json({ error: error instanceof Error ? error.message.replace('INVALID:', '') : 'تعذر تحديث بند دفتر الأسعار.' });
  }
});

costEstimatorRouter.put('/cost-estimator/settings', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    await ensureDefaultPriceBookAndSettings(clinicId);
    const body = req.body as Partial<EstimatorSettingsDTO>;

    const [saved] = await db
      .update(costEstimatorSettings)
      .set({
        ...(body.chairCostPerHour !== undefined ? { chairCostPerHour: body.chairCostPerHour } : {}),
        ...(body.dentistCostPerHour !== undefined ? { dentistCostPerHour: body.dentistCostPerHour } : {}),
        ...(body.assistantCostPerHour !== undefined ? { assistantCostPerHour: body.assistantCostPerHour } : {}),
        ...(body.includeChairTime !== undefined ? { includeChairTime: Boolean(body.includeChairTime) } : {}),
        ...(body.includeStaffTime !== undefined ? { includeStaffTime: Boolean(body.includeStaffTime) } : {}),
        ...(body.overheadMode !== undefined ? { overheadMode: body.overheadMode } : {}),
        ...(body.overheadValue !== undefined ? { overheadValue: body.overheadValue } : {}),
        ...(body.defaultTargetMarginPct !== undefined ? { defaultTargetMarginPct: body.defaultTargetMarginPct } : {}),
        ...(body.roundingStep !== undefined ? { roundingStep: body.roundingStep } : {}),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(costEstimatorSettings.clinicId, clinicId))
      .returning();

    res.json({ settings: saved });
  } catch (error) {
    console.error('Update estimator settings failed:', error);
    res.status(400).json({ error: 'تعذر حفظ إعدادات محرك التكلفة.' });
  }
});

costEstimatorRouter.post('/price-book/import', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const clinicCurrency = await getClinicCurrency(clinicId);
    const { items } = req.body as {
      items?: Array<{
        code: string;
        nameAr: string;
        name?: string;
        category?: PriceBookCategory;
        unit?: string;
        unitsPerPack?: string;
        packPrice: string;
        supplierName?: string;
      }>;
    };
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'لا توجد بنود صالحة للاستيراد.' });
      return;
    }

    const today = getLocalTodayDateStr();
    let count = 0;
    await withTx(async (tx) => {
      for (const item of items) {
        if (!item.code?.trim() || !item.nameAr?.trim() || !isNonNegativeDecimalString(item.packPrice, true)) continue;
        const upp = item.unitsPerPack?.trim() && isNonNegativeDecimalString(item.unitsPerPack, false) ? item.unitsPerPack.trim() : '1';
        const uc = divDec(item.packPrice.trim(), upp, 4);
        const code = item.code.trim().toUpperCase();
        const [existing] = await tx
          .select({ id: priceBookItems.id })
          .from(priceBookItems)
          .where(and(eq(priceBookItems.clinicId, clinicId), eq(priceBookItems.code, code)))
          .limit(1);
        if (existing) {
          await tx
            .update(priceBookItems)
            .set({
              nameAr: item.nameAr.trim(),
              name: (item.name || item.nameAr).trim(),
              category: item.category || 'material',
              unit: item.unit?.trim() || 'وحدة',
              unitsPerPack: upp,
              packPrice: item.packPrice.trim(),
              unitCost: uc,
              supplierName: item.supplierName?.trim() || null,
              isSampleDefault: false,
              updatedBy: req.clinicUser!.id,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(priceBookItems.id, existing.id));
        } else {
          await tx.insert(priceBookItems).values({
            clinicId,
            code,
            name: (item.name || item.nameAr).trim(),
            nameAr: item.nameAr.trim(),
            category: item.category || 'material',
            unit: item.unit?.trim() || 'وحدة',
            packSize: upp,
            unitsPerPack: upp,
            packPrice: item.packPrice.trim(),
            unitCost: uc,
            currencyCode: clinicCurrency,
            supplierName: item.supplierName?.trim() || null,
            effectiveDate: today,
            isSampleDefault: false,
            isActive: true,
            updatedBy: req.clinicUser!.id,
          });
        }
        count += 1;
      }
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PRICE_BOOK_IMPORTED',
        entityType: 'price_book',
        entityId: 'bulk-import',
        afterState: { importedCount: count },
      });
    });

    res.json({ ok: true, importedCount: count });
  } catch (error) {
    console.error('Import price book failed:', error);
    res.status(400).json({ error: 'تعذر استيراد قائمة الأسعار.' });
  }
});

// ---------------------------------------------------------------------------
// 2. Live Calculation, Snapshot Saving & Inventory Warnings
// ---------------------------------------------------------------------------
costEstimatorRouter.post('/cost-estimates/calculate', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const body = req.body as {
      toothNumber: string;
      includeRct?: boolean;
      includeFilling?: boolean;
      crownType?: CrownType;
      canalsCount?: number;
      sealerType?: SealerType;
      fillingSurfaces?: FillingSurfaces;
      chairMinutes?: number;
      manualLinesOverride?: EstimateLineInput[];
      targetMarginPct?: string;
      approvedPatientPrice?: string;
      discountAmount?: string;
      taxPercent?: string;
    };

    if (!isValidFdiTooth(body.toothNumber)) {
      res.status(400).json({
        error: 'INVALID_TOOTH_NUMBER:رقم السن غير صالح وفق ترقيم FDI (الدائمة 11–48 واللبنية 51–85 فقط).',
        code: 'INVALID_TOOTH_NUMBER',
      });
      return;
    }

    const { priceBook, settings, clinicCurrency } = await ensureDefaultPriceBookAndSettings(clinicId);
    const fxMap = await loadFxMap(clinicId);
    const estimate = calculateCostEstimate({
      toothNumber: body.toothNumber,
      includeRct: Boolean(body.includeRct),
      includeFilling: Boolean(body.includeFilling),
      crownType: body.crownType ?? 'none',
      canalsCount: Number(body.canalsCount) || 1,
      sealerType: body.sealerType ?? 'bioceramic',
      fillingSurfaces: body.fillingSurfaces ?? 'MOD',
      chairMinutes: body.chairMinutes,
      currencyCode: clinicCurrency,
      fxRateToClinicCurrency: fxMap,
      priceBook,
      settings,
      manualLinesOverride: body.manualLinesOverride,
      targetMarginPct: body.targetMarginPct,
      roundToDollar: Boolean((body as { roundToDollar?: boolean }).roundToDollar),
      approvedPatientPrice: body.approvedPatientPrice,
      discountAmount: body.discountAmount,
      taxPercent: body.taxPercent,
    });

    // Check valid non-expired inventory availability (warning only — NO fake reservation!)
    const todayStr = getLocalTodayDateStr();
    const stockWarnings: Array<{ nameAr: string; requiredQty: string; availableValidQty: string; expiredOnly: boolean }> = [];
    for (const line of estimate.lines) {
      if (!line.materialId) continue;
      const matLots = await db
        .select()
        .from(lots)
        .where(and(eq(lots.clinicId, clinicId), eq(lots.materialId, line.materialId)));
      const validQty = sumDec(
        matLots
          .filter((l) => l.status === 'active' && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, '0') > 0)
          .map((l) => l.remainingBaseQty),
        4,
      );
      const hasExpired = matLots.some((l) => l.expiryDate < todayStr && cmpDec(l.remainingBaseQty, '0') > 0);
      if (cmpDec(validQty, line.quantity) < 0) {
        stockWarnings.push({
          nameAr: line.nameAr,
          requiredQty: line.quantity,
          availableValidQty: validQty,
          expiredOnly: cmpDec(validQty, '0') === 0 && hasExpired,
        });
      }
    }

    res.json({ estimate, stockWarnings });
  } catch (error) {
    console.error('Calculate cost estimate failed:', error);
    res.status(400).json({ error: 'تعذر حساب التكلفة التقديرية.' });
  }
});

costEstimatorRouter.get('/cost-estimates', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const rows = await db
      .select()
      .from(costEstimates)
      .where(eq(costEstimates.clinicId, clinicId))
      .orderBy(desc(costEstimates.createdAt));
    const items = await db
      .select()
      .from(costEstimateItems)
      .where(eq(costEstimateItems.clinicId, clinicId));

    res.json({
      estimates: rows.map((e) => ({
        ...e,
        assumptions: JSON.parse(e.assumptionsJson || '[]') as string[],
        items: items
          .filter((i) => i.estimateId === e.id)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      })),
    });
  } catch (error) {
    console.error('List cost estimates failed:', error);
    res.status(500).json({ error: 'تعذر تحميل التقديرات المحفوظة.' });
  }
});

costEstimatorRouter.post('/cost-estimates', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const body = req.body as {
      title?: string;
      patientId?: string | null;
      treatmentPlanId?: string | null;
      toothNumber: string;
      includeRct?: boolean;
      includeFilling?: boolean;
      crownType?: CrownType;
      canalsCount?: number;
      sealerType?: SealerType;
      fillingSurfaces?: FillingSurfaces;
      chairMinutes?: number;
      manualLinesOverride?: EstimateLineInput[];
      targetMarginPct?: string;
      approvedPatientPrice?: string;
      discountAmount?: string;
      taxPercent?: string;
    };

    if (!isValidFdiTooth(body.toothNumber)) {
      res.status(400).json({
        error: 'INVALID_TOOTH_NUMBER:رقم السن غير صالح وفق ترقيم FDI (الدائمة 11–48 واللبنية 51–85 فقط).',
        code: 'INVALID_TOOTH_NUMBER',
      });
      return;
    }

    const { priceBook, settings, clinicCurrency } = await ensureDefaultPriceBookAndSettings(clinicId);
    const fxMap = await loadFxMap(clinicId);
    const calc = calculateCostEstimate({
      toothNumber: body.toothNumber,
      includeRct: Boolean(body.includeRct),
      includeFilling: Boolean(body.includeFilling),
      crownType: body.crownType ?? 'none',
      canalsCount: Number(body.canalsCount) || 1,
      sealerType: body.sealerType ?? 'bioceramic',
      fillingSurfaces: body.fillingSurfaces ?? 'MOD',
      chairMinutes: body.chairMinutes,
      currencyCode: clinicCurrency,
      fxRateToClinicCurrency: fxMap,
      priceBook,
      settings,
      manualLinesOverride: body.manualLinesOverride,
      targetMarginPct: body.targetMarginPct,
      roundToDollar: Boolean((body as { roundToDollar?: boolean }).roundToDollar),
      approvedPatientPrice: body.approvedPatientPrice,
      discountAmount: body.discountAmount,
      taxPercent: body.taxPercent,
    });

    const saved = await withTx(async (tx) => {
      const existing = await tx
        .select({ id: costEstimates.id })
        .from(costEstimates)
        .where(eq(costEstimates.clinicId, clinicId));
      const estNumber = `EST-${new Date().getFullYear()}-${String(existing.length + 1).padStart(4, '0')}`;
      const snapshotAt = new Date().toISOString();

      const [header] = await tx
        .insert(costEstimates)
        .values({
          clinicId,
          patientId: body.patientId || null,
          treatmentPlanId: body.treatmentPlanId || null,
          estimateNumber: estNumber,
          title: body.title?.trim() || `تقدير علاج ${calc.tooth.labelAr} (${calc.tooth.toothNumber})`,
          toothNumber: calc.tooth.toothNumber,
          arch: calc.tooth.arch,
          toothType: calc.tooth.toothType,
          canalsCount: Number(body.canalsCount) || 1,
          sealerType: body.sealerType ?? 'bioceramic',
          fillingSurfaces: body.fillingSurfaces ?? 'MOD',
          crownType: body.crownType ?? 'none',
          currencyCode: calc.currencyCode,
          fxRateSnapshot: '1.000000',
          directMaterialsCost: calc.directMaterialsCost,
          labCost: calc.labCost,
          consumablesCost: calc.consumablesCost,
          chairStaffCost: calc.chairStaffCost,
          overheadCost: calc.overheadCost,
          totalEstimatedCost: calc.totalEstimatedCost,
          estimatedCostLow: calc.estimatedCostLow,
          estimatedCostHigh: calc.estimatedCostHigh,
          targetMarginPct: calc.targetMarginPct,
          suggestedPatientPrice: calc.suggestedPatientPrice,
          approvedPatientPrice: calc.approvedPatientPrice,
          discountAmount: calc.discountAmount,
          taxPercent: calc.taxPercent,
          taxAmount: calc.taxAmount,
          netPatientTotal: calc.netPatientTotal,
          estimatedProfit: calc.estimatedProfit,
          estimatedMarginPct: calc.estimatedMarginPct,
          assumptionsJson: JSON.stringify(calc.assumptions),
          priceBookSnapshotAt: snapshotAt,
          status: 'saved',
          createdBy: req.clinicUser!.id,
        })
        .returning();

      const itemRows = [];
      for (let i = 0; i < calc.lines.length; i++) {
        const l = calc.lines[i];
        const [ins] = await tx
          .insert(costEstimateItems)
          .values({
            clinicId,
            estimateId: header.id,
            priceBookItemId: l.priceBookItemId || null,
            materialId: l.materialId || null,
            section: l.section,
            procedureGroup: l.procedureGroup,
            name: l.name,
            nameAr: l.nameAr,
            unit: l.unit,
            quantity: l.quantity,
            unitCost: l.unitCost,
            lineTotal: l.lineTotal,
            currencyCode: l.currencyCode,
            originalUnitCost: l.originalUnitCost,
            isManualOverride: Boolean(l.isManualOverride),
            basisNote: l.basisNote || null,
            sortOrder: i,
          })
          .returning();
        itemRows.push(ins);
      }

      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'COST_ESTIMATE_SAVED',
        entityType: 'cost_estimate',
        entityId: estNumber,
        afterState: {
          title: header.title,
          toothNumber: header.toothNumber,
          totalEstimatedCost: header.totalEstimatedCost,
          approvedPatientPrice: header.approvedPatientPrice,
        },
      });

      return { ...header, assumptions: calc.assumptions, items: itemRows };
    });

    res.status(201).json({ estimate: saved });
  } catch (error) {
    console.error('Save cost estimate failed:', error);
    res.status(400).json({ error: 'تعذر حفظ لقطة التقدير.' });
  }
});

// Patient-facing printable quote: ZERO internal costs, supplier names, or profit margins!
costEstimatorRouter.get(
  '/cost-estimates/:id/patient-print',
  requirePermission('patients:read'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const id = String(req.params.id);
      const [header] = await db
        .select()
        .from(costEstimates)
        .where(and(eq(costEstimates.id, id), eq(costEstimates.clinicId, clinicId)))
        .limit(1);
      if (!header) {
        res.status(404).json({ error: 'التقدير غير موجود.' });
        return;
      }
      const items = await db
        .select({ procedureGroup: costEstimateItems.procedureGroup })
        .from(costEstimateItems)
        .where(and(eq(costEstimateItems.estimateId, header.id), eq(costEstimateItems.clinicId, clinicId)));
      const groups = [...new Set(items.map((i) => i.procedureGroup))];
      const groupLabelsAr: Record<string, string> = {
        rct: 'علاج الجذور وسحب العصب',
        composite_filling: 'حشوة كمبوزت تجميلية',
        zirconia_crown: 'تلبيسة تاج زيركون',
        pfm_crown: 'تلبيسة تاج معدن-خزف',
        custom: 'رعاية وتعقيم عام',
      };

      res.json({
        quote: {
          estimateNumber: header.estimateNumber,
          title: header.title,
          toothNumber: header.toothNumber,
          currencyCode: header.currencyCode,
          patientPrice: header.approvedPatientPrice,
          discountAmount: header.discountAmount,
          taxPercent: header.taxPercent,
          taxAmount: header.taxAmount,
          netPatientTotal: header.netPatientTotal,
          createdAt: header.createdAt,
          treatmentItems: groups
            .filter((g) => g !== 'custom')
            .map((g) => ({ code: g, labelAr: groupLabelsAr[g] || g })),
        },
      });
    } catch (error) {
      console.error('Patient print quote failed:', error);
      res.status(500).json({ error: 'تعذر تجهيز عرض سعر المريض.' });
    }
  },
);

// Compare estimated vs actual execution material consumption (variance report)
costEstimatorRouter.get('/cost-estimates/:id/variance', requireCostAccess, async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const id = String(req.params.id);
    const executionId = String(req.query.executionId || '');
    const [header] = await db
      .select()
      .from(costEstimates)
      .where(and(eq(costEstimates.id, id), eq(costEstimates.clinicId, clinicId)))
      .limit(1);
    if (!header) {
      res.status(404).json({ error: 'التقدير غير موجود.' });
      return;
    }

    const estItems = await db
      .select()
      .from(costEstimateItems)
      .where(and(eq(costEstimateItems.estimateId, header.id), eq(costEstimateItems.clinicId, clinicId)));

    const actualRows = executionId
      ? await db
          .select()
          .from(materialConsumptions)
          .where(and(eq(materialConsumptions.clinicId, clinicId), eq(materialConsumptions.executionId, executionId)))
      : [];

    const [execRow] = executionId
      ? await db
          .select()
          .from(procedureExecutions)
          .where(and(eq(procedureExecutions.id, executionId), eq(procedureExecutions.clinicId, clinicId)))
          .limit(1)
      : [undefined];

    const comparisons = estItems
      .filter((i) => i.materialId)
      .map((i) => {
        const matched = actualRows.filter((a) => a.materialId === i.materialId);
        const actualQty = sumDec(matched.map((m) => m.quantityBase), 4);
        const actualCost = sumDec(matched.map((m) => m.totalCostReporting), 2);
        return {
          nameAr: i.nameAr,
          unit: i.unit,
          estimatedQty: i.quantity,
          actualQty,
          qtyVariance: subDec(actualQty, i.quantity, 4),
          estimatedCost: i.lineTotal,
          actualCost,
          costVariance: subDec(actualCost, i.lineTotal, 2),
        };
      });

    const totalActualMaterialsCost = sumDec(actualRows.map((a) => a.totalCostReporting), 2);
    const pctVar = (est: string, act: string): string | null => {
      if (cmpDec(est, '0') <= 0) return null;
      return mulDec(divDec(subDec(act, est, 4), est, 6), '100', 1);
    };

    const [snapRow] = executionId
      ? await db
          .select()
          .from(costSnapshots)
          .where(and(eq(costSnapshots.clinicId, clinicId), eq(costSnapshots.executionId, executionId)))
          .limit(1)
      : [undefined];

    const actMaterials = snapRow?.materialsCost ?? totalActualMaterialsCost;
    const actLab = snapRow?.externalLabCost ?? execRow?.externalLabCost ?? '0.00';
    const actConsumables = '0.00';
    const actTime = snapRow?.laborCost ?? '0.00';
    const actOverhead = snapRow?.overheadCost ?? execRow?.overheadCost ?? '0.00';
    const actTotal = snapRow?.totalActualCost ?? sumDec([actMaterials, actLab, actConsumables, actTime, actOverhead], 2);

    const components = [
      {
        key: 'materials',
        labelAr: 'المواد المباشرة',
        labelEn: 'Direct Materials',
        estimatedUSD: header.directMaterialsCost,
        actualUSD: actMaterials,
        varianceUSD: subDec(actMaterials, header.directMaterialsCost, 2),
        variancePct: pctVar(header.directMaterialsCost, actMaterials),
      },
      {
        key: 'lab',
        labelAr: 'أجر المخبر',
        labelEn: 'External Lab',
        estimatedUSD: header.labCost,
        actualUSD: actLab,
        varianceUSD: subDec(actLab, header.labCost, 2),
        variancePct: pctVar(header.labCost, actLab),
      },
      {
        key: 'consumables',
        labelAr: 'المستهلكات',
        labelEn: 'Consumables',
        estimatedUSD: header.consumablesCost,
        actualUSD: actConsumables,
        varianceUSD: subDec(actConsumables, header.consumablesCost, 2),
        variancePct: pctVar(header.consumablesCost, actConsumables),
      },
      {
        key: 'time',
        labelAr: 'وقت الكرسي والكادر',
        labelEn: 'Chair & Staff Time',
        estimatedUSD: header.chairStaffCost,
        actualUSD: actTime,
        varianceUSD: subDec(actTime, header.chairStaffCost, 2),
        variancePct: pctVar(header.chairStaffCost, actTime),
      },
      {
        key: 'overhead',
        labelAr: 'التكاليف التشغيلية',
        labelEn: 'Overhead',
        estimatedUSD: header.overheadCost,
        actualUSD: actOverhead,
        varianceUSD: subDec(actOverhead, header.overheadCost, 2),
        variancePct: pctVar(header.overheadCost, actOverhead),
      },
    ];

    const totalRow = {
      key: 'total',
      labelAr: 'الإجمالي',
      labelEn: 'Total',
      estimatedUSD: header.totalEstimatedCost,
      actualUSD: actTotal,
      varianceUSD: subDec(actTotal, header.totalEstimatedCost, 2),
      variancePct: pctVar(header.totalEstimatedCost, actTotal),
    };

    const statusNoteAr = !execRow
      ? 'لا يوجد تنفيذ سريري معتمد مرتبط بعد (قد يكون الإجراء قيد المسودة أو محجوباً بسبب نفاد/انتهاء صلاحية المخزون وفق قاعدة FEFO). يعرض الجدول التكلفة التقديرية مقابل الفعلي المسجّل حتى الآن.'
      : execRow.status === 'draft'
        ? 'الإجراء المختار ما يزال في حالة مسودة ولم يُعتمد خصمه المخزني بعد (FEFO). يعرض الجدول الفعلي المسجّل حتى الآن.'
        : null;

    res.json({
      estimateNumber: header.estimateNumber,
      executionId: execRow?.id ?? null,
      estimatedDirectMaterials: header.directMaterialsCost,
      actualDirectMaterials: totalActualMaterialsCost,
      totalMaterialsVariance: subDec(totalActualMaterialsCost, header.directMaterialsCost, 2),
      components,
      total: totalRow,
      statusNoteAr,
      statusNoteEn: !execRow
        ? 'No approved clinical execution linked yet (may still be draft or blocked by FEFO expired stock). Showing estimate vs actual-so-far.'
        : execRow.status === 'draft'
          ? 'Selected execution is still in draft without FEFO deduction yet. Showing actual-so-far.'
          : null,
      items: comparisons,
    });
  } catch (error) {
    console.error('Cost variance failed:', error);
    res.status(500).json({ error: 'تعذر احتساب انحراف الفعلي عن التقديري.' });
  }
});
