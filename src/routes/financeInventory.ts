import crypto from 'node:crypto';
import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, sqlite, withTx } from '../db/index.ts';
import {
  auditLogs,
  cashAccounts,
  cashLedgerEntries,
  cashShiftClosings,
  costEstimates,
  costSnapshots,
  creditNotes,
  exchangeRates,
  expenses,
  fxRateSnapshots,
  goodsReceipts,
  idempotencyKeys,
  invoiceLines,
  lots,
  materialConsumptions,
  materials,
  patientInvoices,
  patients,
  payments,
  procedureExecutions,
  purchaseInvoiceLines,
  purchaseInvoices,
  refunds,
  stockLocations,
  stockMovements,
  suppliers,
  treatmentPlanItems,
} from '../db/schema.ts';
import { hasPermission, requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import {
  captureFxSnapshot,
  computeLotUnitCost,
  convertAmountWithFx,
  extractCanonicalDivisorFromSource,
  markExpiredLots,
  recordAuditLog,
  reuseOrCaptureFxSnapshot,
} from '../services/costing.ts';
import {
  addDec,
  calculateMarginPercent,
  cmpDec,
  divDec,
  formatDecimalString,
  formatFxRateDisplay,
  formatPlainCurrency,
  mulDec,
  normalizeCurrencyDb,
  roundCurrency,
  subDec,
  sumDec,
} from '../lib/decimal.ts';
import {
  getLocalTodayDateStr,
  isNonNegativeDecimalString,
  isValidPhone,
  isWithinLength,
  stripInternalUuids,
  TEXT_LIMITS,
} from '../lib/validation.ts';

export const financeInventoryRouter = Router();
financeInventoryRouter.use(requireAuth);

function requireIdempotencyKeyHeader(raw: string | undefined): string | null {
  const key = (raw ?? '').trim();
  if (!key || key.length > 128) return null;
  return key;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

function hashIdempotencyPayload(endpoint: string, payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(`${endpoint}:${stableStringify(payload)}`)
    .digest('hex');
}

function isIdempotencyUniqueError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /UNIQUE constraint failed:\s*idempotency_keys\./i.test(error.message);
}

async function resolveExistingIdempotencyKey(
  tx: Parameters<Parameters<typeof withTx>[0]>[0],
  params: { clinicId: string; key: string; endpoint: string; requestHash: string },
): Promise<{ statusCode: number; responseBody: unknown } | null> {
  const [existing] = await tx
    .select()
    .from(idempotencyKeys)
    .where(and(eq(idempotencyKeys.clinicId, params.clinicId), eq(idempotencyKeys.key, params.key)))
    .limit(1);
  if (!existing) return null;
  if (
    existing.endpoint !== params.endpoint ||
    (existing.requestHash !== null && existing.requestHash !== params.requestHash)
  ) {
    throw new Error('IDEMPOTENCY_CONFLICT:مفتاح عدم التكرار (Idempotency-Key) مستخدم مسبقاً لطلب مختلف');
  }
  return { statusCode: existing.statusCode, responseBody: existing.responseBody };
}

// ---------------------------------------------------------------------------
// 1. INVENTORY, SUPPLIERS, PURCHASING, GOODS RECEIPTS & FEFO LOTS
// ---------------------------------------------------------------------------

financeInventoryRouter.get('/inventory', requirePermission('inventory:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    markExpiredLots(clinicId);
    const materialList = await db.select().from(materials).where(eq(materials.clinicId, clinicId)).orderBy(asc(materials.name));
    const lotList = await db.select().from(lots).where(eq(lots.clinicId, clinicId)).orderBy(asc(lots.expiryDate));
    const movements = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.clinicId, clinicId))
      .orderBy(desc(stockMovements.createdAt))
      .limit(100);
    const supplierList = await db.select().from(suppliers).where(eq(suppliers.clinicId, clinicId));
    const poList = await db
      .select()
      .from(purchaseInvoices)
      .where(eq(purchaseInvoices.clinicId, clinicId))
      .orderBy(desc(purchaseInvoices.createdAt));
    const poLines = await db.select().from(purchaseInvoiceLines).where(eq(purchaseInvoiceLines.clinicId, clinicId));
    const receipts = await db
      .select()
      .from(goodsReceipts)
      .where(eq(goodsReceipts.clinicId, clinicId))
      .orderBy(desc(goodsReceipts.createdAt));
    const locations = await db.select().from(stockLocations).where(eq(stockLocations.clinicId, clinicId));
    const snapRows = await db.select().from(fxRateSnapshots).where(eq(fxRateSnapshots.clinicId, clinicId));
    const activeRates = await db
      .select()
      .from(exchangeRates)
      .where(and(eq(exchangeRates.clinicId, clinicId), eq(exchangeRates.isActive, true)));
    const snapMap = new Map(snapRows.map((s) => [s.id, s]));
    const activeUsdSyp = activeRates.find((r) => r.fromCurrency === 'USD' && r.toCurrency === 'SYP')?.rate ?? null;

    const todayStr = getLocalTodayDateStr();
    const soonDate = new Date();
    soonDate.setDate(soonDate.getDate() + 30);
    const in30Days = `${soonDate.getFullYear()}-${String(soonDate.getMonth() + 1).padStart(2, '0')}-${String(soonDate.getDate()).padStart(2, '0')}`;

    const enrichedMaterials = materialList.map((m) => {
      const mLots = lotList.filter((l) => l.materialId === m.id);
      const validQty = sumDec(
        mLots
          .filter((l) => l.status === 'active' && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, '0') > 0)
          .map((l) => l.remainingBaseQty),
        4,
      );
      const expiringSoonCount = mLots.filter(
        (l) => l.status === 'active' && l.expiryDate >= todayStr && l.expiryDate <= in30Days && cmpDec(l.remainingBaseQty, '0') > 0,
      ).length;
      const expiredCount = mLots.filter(
        (l) => l.expiryDate < todayStr && cmpDec(l.remainingBaseQty, '0') > 0,
      ).length;
      return {
        ...m,
        availableValidQty: validQty,
        isLowStock: cmpDec(validQty, m.minStockLevel) <= 0,
        expiringSoonCount,
        expiredCount,
        lots: mLots,
      };
    });

    const enrichedPOs = poList.map((po) => {
      const snap = po.fxSnapshotId ? snapMap.get(po.fxSnapshotId) : undefined;
      let fxRateApplied: string | null = null;
      let fxRateLabel: string | null = null;
      if (po.currencyCode === 'USD') {
        fxRateApplied = '1';
        fxRateLabel = '1 USD = 1 USD';
      } else {
        const canonical = extractCanonicalDivisorFromSource(snap?.source);
        if (canonical && cmpDec(canonical, '0') > 0) {
          fxRateApplied = canonical;
        } else if (cmpDec(po.reportingTotal, '0') > 0 && cmpDec(po.totalAmount, '0') > 0) {
          fxRateApplied = divDec(po.totalAmount, po.reportingTotal, 2);
        } else if (po.currencyCode === 'SYP' && activeUsdSyp) {
          fxRateApplied = activeUsdSyp;
        }
        if (fxRateApplied) {
          fxRateLabel = `1 USD = ${formatFxRateDisplay(fxRateApplied)} ${po.currencyCode}`;
        }
      }
      return {
        ...po,
        fxRateApplied,
        fxRateLabel,
        lines: poLines.filter((l) => l.purchaseInvoiceId === po.id),
        receipt: receipts.find((r) => r.purchaseInvoiceId === po.id) ?? null,
      };
    });

    res.json({
      materials: enrichedMaterials,
      lots: lotList,
      movements,
      suppliers: supplierList,
      locations,
      purchaseInvoices: enrichedPOs,
    });
  } catch (error) {
    console.error('Load inventory failed:', error);
    res.status(500).json({ error: 'Failed to load inventory data.' });
  }
});

financeInventoryRouter.post('/materials', requirePermission('inventory:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const optionalKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    const { sku, name, nameAr, category, baseUnitCode, minStockLevel } = req.body as Record<string, string>;
    if (!sku?.trim() || !nameAr?.trim() || !baseUnitCode?.trim()) {
      res.status(400).json({ error: 'رمز المادة واسمها والوحدة الأساسية مطلوبة.' });
      return;
    }
    if (!isWithinLength(nameAr, TEXT_LIMITS.shortName) || !isWithinLength(sku, 64)) {
      res.status(400).json({ error: 'طول النص يتجاوز الحد المسموح.' });
      return;
    }
    if (minStockLevel !== undefined && minStockLevel !== '' && !isNonNegativeDecimalString(minStockLevel, true)) {
      res.status(400).json({ error: 'NEGATIVE_AMOUNT:الحد الأدنى للمخزون يجب أن يكون رقماً موجباً أو صفراً.' });
      return;
    }

    const endpoint = '/api/v1/materials';
    const requestHash = hashIdempotencyPayload(endpoint, { sku, name, nameAr, category, baseUnitCode, minStockLevel });
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await resolveExistingIdempotencyKey(tx, { clinicId, key: optionalKey, endpoint, requestHash });
        if (replay) return replay;
      }
      const [created] = await tx
        .insert(materials)
        .values({
          clinicId,
          sku: sku.trim(),
          name: (name || nameAr).trim(),
          nameAr: nameAr.trim(),
          category: category || 'restorative',
          baseUnitCode: baseUnitCode.trim(),
          minStockLevel: minStockLevel || '5.0000',
        })
        .returning();
      const body = { material: created };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body,
        });
      }
      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('IDEMPOTENCY_CONFLICT:')) {
      res.status(409).json({ error: error.message.replace('IDEMPOTENCY_CONFLICT:', '') });
      return;
    }
    console.error('Create material failed:', error);
    res.status(500).json({ error: 'تعذر إضافة المادة الجديدة.' });
  }
});

financeInventoryRouter.post('/suppliers', requirePermission('purchasing:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const optionalKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    const { name, nameAr, phone, email, address } = req.body as Record<string, string>;
    if (!nameAr?.trim()) {
      res.status(400).json({ error: 'اسم المورد مطلوب.' });
      return;
    }
    if (phone?.trim() && !isValidPhone(phone)) {
      res.status(400).json({ error: 'INVALID_PHONE:رقم هاتف المورد غير صالح.' });
      return;
    }
    if (!isWithinLength(nameAr, TEXT_LIMITS.shortName) || !isWithinLength(address, TEXT_LIMITS.address)) {
      res.status(400).json({ error: 'طول النص يتجاوز الحد المسموح.' });
      return;
    }

    const endpoint = '/api/v1/suppliers';
    const requestHash = hashIdempotencyPayload(endpoint, { name, nameAr, phone, email, address });
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await resolveExistingIdempotencyKey(tx, { clinicId, key: optionalKey, endpoint, requestHash });
        if (replay) return replay;
      }
      const [created] = await tx
        .insert(suppliers)
        .values({
          clinicId,
          name: (name || nameAr).trim(),
          nameAr: nameAr.trim(),
          phone: phone?.trim() || null,
          email: email?.trim() || null,
          address: address?.trim() || null,
        })
        .returning();
      const body = { supplier: created };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body,
        });
      }
      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('IDEMPOTENCY_CONFLICT:')) {
      res.status(409).json({ error: error.message.replace('IDEMPOTENCY_CONFLICT:', '') });
      return;
    }
    console.error('Create supplier failed:', error);
    res.status(500).json({ error: 'تعذر إضافة المورد.' });
  }
});

financeInventoryRouter.post('/purchase-invoices', requirePermission('purchasing:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { supplierId, invoiceNumber, invoiceDate, currencyCode, discountAmount, shippingAndTax, lines } = req.body as {
      supplierId: string;
      invoiceNumber: string;
      invoiceDate: string;
      currencyCode: string;
      discountAmount?: string;
      shippingAndTax?: string;
      lines: Array<{
        materialId: string;
        packDescription: string;
        quantityPacks: string;
        baseUnitsPerPack: string;
        unitPricePerPack: string;
        lineDiscount?: string;
        lotNumber: string;
        expiryDate: string;
      }>;
    };

    if (!supplierId || !invoiceNumber || !lines?.length) {
      res.status(400).json({ error: 'Supplier, invoice number, and at least 1 line are required' });
      return;
    }

    const result = await withTx(async (tx) => {
      const [sup] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(and(eq(suppliers.id, supplierId), eq(suppliers.clinicId, clinicId)))
        .limit(1);
      if (!sup) {
        throw new Error('NOT_FOUND:Supplier not found');
      }

      for (const l of lines) {
        const [mat] = await tx
          .select({ id: materials.id })
          .from(materials)
          .where(and(eq(materials.id, l.materialId), eq(materials.clinicId, clinicId)))
          .limit(1);
        if (!mat) {
          throw new Error(`NOT_FOUND:Material not found: ${l.materialId}`);
        }
      }

      for (const l of lines) { if (!l.expiryDate || Number.isNaN(Date.parse(l.expiryDate))) { throw new Error('VALIDATION:تاريخ انتهاء الصلاحية إلزامي وصالح لكل بند شراء'); } }
    const poCurrency = (currencyCode || 'USD').toUpperCase();
      const fx = await captureFxSnapshot(tx, clinicId, poCurrency, 'USD');
      if (!fx) {
        throw new Error(`MISSING_FX: لا يوجد سعر صرف نشط للعملة ${poCurrency}`);
      }

      let subtotal = '0.0000';
      const preparedLines = lines.map((l) => {
        const totalBase = mulDec(l.quantityPacks, l.baseUnitsPerPack, 4);
        const gross = mulDec(l.quantityPacks, l.unitPricePerPack, 4);
        const disc = normalizeCurrencyDb(l.lineDiscount || '0', poCurrency);
        const lineTotal = normalizeCurrencyDb(subDec(gross, disc, 4), poCurrency);
        subtotal = addDec(subtotal, lineTotal, 4);
        return { ...l, totalBase, lineDiscount: disc, lineTotal };
      });
      subtotal = normalizeCurrencyDb(subtotal, poCurrency);

      const invDiscount = normalizeCurrencyDb(discountAmount || '0', poCurrency);
      const extraCost = normalizeCurrencyDb(shippingAndTax || '0', poCurrency);
      const totalAmount = normalizeCurrencyDb(addDec(subDec(subtotal, invDiscount, 4), extraCost, 4), poCurrency);
      const reportingTotal = convertAmountWithFx(totalAmount, fx, 'USD', true);

      const [po] = await tx
        .insert(purchaseInvoices)
        .values({
          clinicId,
          branchId: req.clinicUser!.branchId!,
          supplierId,
          invoiceNumber,
          invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
          currencyCode: poCurrency,
          fxSnapshotId: fx.snapshotId,
          subtotal,
          discountAmount: invDiscount,
          shippingAndTax: extraCost,
          totalAmount,
          reportingTotal,
          status: 'posted', // Not received in stock until GoodsReceipt is approved!
        })
        .returning();

      // Distribute extraCost proportionally across lines using exact decimal division
      const lineCount = preparedLines.length;
      const extraPerLine = cmpDec(extraCost, '0') > 0 ? divDec(extraCost, String(lineCount), 4) : '0.0000';

      for (const line of preparedLines) {
        await tx.insert(purchaseInvoiceLines).values({
          clinicId,
          purchaseInvoiceId: po.id,
          materialId: line.materialId,
          packDescription: line.packDescription,
          quantityPacks: line.quantityPacks,
          baseUnitsPerPack: line.baseUnitsPerPack,
          totalBaseUnits: line.totalBase,
          unitPricePerPack: line.unitPricePerPack,
          lineDiscount: line.lineDiscount,
          allocatedExtraCost: extraPerLine,
          lineTotal: line.lineTotal,
          lotNumber: line.lotNumber,
          expiryDate: line.expiryDate,
        });
      }

      const [loc] = await tx.select().from(stockLocations).where(eq(stockLocations.clinicId, clinicId)).limit(1);
      const [receipt] = await tx
        .insert(goodsReceipts)
        .values({
          clinicId,
          branchId: req.clinicUser!.branchId!,
          purchaseInvoiceId: po.id,
          locationId: loc.id,
          receiptNumber: `GR-${invoiceNumber}`,
          status: 'draft',
        })
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PURCHASE_INVOICE_CREATED',
        entityType: 'purchase_invoice',
        entityId: po.id,
        afterState: { po, receipt },
      });

      return {
        po: {
          ...po,
          fxRateApplied: fx.displayRate,
          fxRateLabel: fx.rateLabel,
        },
        receipt,
        fxInfo: {
          rateLabel: fx.rateLabel,
          displayRate: fx.displayRate,
          operation: fx.operation,
        },
      };
    });

    res.status(201).json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Create purchase invoice failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create purchase invoice.' });
  }
});

/**
 * GoodsReceipt approval gate:
 * Quantity NEVER enters stock until GoodsReceipt is approved!
 * Creates independent Lot(s) with exact unit cost:
 * (lineTotal + allocatedExtraCost - lineDiscount) / totalBaseUnits
 */
financeInventoryRouter.post(
  '/goods-receipts/:id/approve',
  requirePermission('inventory:manage'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const receiptId = String(req.params.id);

      const createdLots = await withTx(async (tx) => {
        const [gr] = await tx
          .select()
          .from(goodsReceipts)
          .where(and(eq(goodsReceipts.id, receiptId), eq(goodsReceipts.clinicId, clinicId)))
          .limit(1);

        if (!gr) throw new Error('NOT_FOUND:Goods receipt not found');
        if (gr.status === 'approved') throw new Error('Goods receipt is already approved');

        const [po] = await tx
          .select()
          .from(purchaseInvoices)
          .where(and(eq(purchaseInvoices.id, gr.purchaseInvoiceId), eq(purchaseInvoices.clinicId, clinicId)))
          .limit(1);
        if (!po) throw new Error('NOT_FOUND:Purchase invoice not found');
        const lines = await tx
          .select()
          .from(purchaseInvoiceLines)
          .where(
            and(
              eq(purchaseInvoiceLines.purchaseInvoiceId, po.id),
              eq(purchaseInvoiceLines.clinicId, clinicId),
            ),
          );

        // Reuse the Purchase Invoice's exact FX snapshot so stock lot valuation & unit cost
        // remain 100% consistent with the recorded purchase invoice total.
        const fx = await reuseOrCaptureFxSnapshot(tx, clinicId, po.fxSnapshotId, po.currencyCode, 'USD');
        if (!fx) throw new Error('Missing FX rate for goods receipt');

        const lotsResult = [];
        for (const line of lines) {
          const unitCostOriginal = computeLotUnitCost({
            lineTotal: line.lineTotal,
            allocatedExtraCost: line.allocatedExtraCost,
            lineDiscount: '0.0000', // lineTotal already subtracted lineDiscount
            totalBaseUnits: line.totalBaseUnits,
          });
          const netLineOriginal = addDec(line.lineTotal, line.allocatedExtraCost, 6);
          const lineTotalReporting =
            lines.length === 1 && cmpDec(po.discountAmount, '0') === 0
              ? po.reportingTotal
              : convertAmountWithFx(netLineOriginal, fx, 'USD', true);
          const unitCostReporting = divDec(lineTotalReporting, line.totalBaseUnits, 6);

          const [newLot] = await tx
            .insert(lots)
            .values({
              clinicId,
              branchId: gr.branchId,
              locationId: gr.locationId,
              materialId: line.materialId,
              goodsReceiptId: gr.id,
              supplierId: po.supplierId,
              purchaseDate: po.invoiceDate,
              purchaseUnit: line.packDescription,
              conversionFactor: line.baseUnitsPerPack,
              lotNumber: line.lotNumber,
              expiryDate: line.expiryDate,
              initialBaseQty: line.totalBaseUnits,
              remainingBaseQty: line.totalBaseUnits,
              unitCostOriginal,
              currencyCode: po.currencyCode,
              fxSnapshotId: fx.snapshotId,
              unitCostReporting,
              status: 'active',
            })
            .returning();

          await tx.insert(stockMovements).values({
            clinicId,
            branchId: gr.branchId,
            materialId: line.materialId,
            lotId: newLot.id,
            movementType: 'receipt',
            quantityBase: line.totalBaseUnits,
            unitCostReporting,
            totalCostReporting: normalizeCurrencyDb(lineTotalReporting, 'USD'),
            referenceType: 'goods_receipt',
            referenceId: gr.id,
            reason: `Approved receipt ${gr.receiptNumber}`,
            createdBy: req.clinicUser!.id,
          });

          lotsResult.push(newLot);
        }

        await tx
          .update(goodsReceipts)
          .set({ status: 'approved', approvedBy: req.clinicUser!.id, approvedAt: new Date().toISOString() })
          .where(eq(goodsReceipts.id, gr.id));

        await tx
          .update(purchaseInvoices)
          .set({ status: 'received' })
          .where(eq(purchaseInvoices.id, po.id));

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'GOODS_RECEIPT_APPROVED',
          entityType: 'goods_receipt',
          entityId: gr.id,
          afterState: { lotsCreated: lotsResult.length },
        });

        return lotsResult;
      });

      res.json({ lots: createdLots });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Approve goods receipt failed:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to approve goods receipt.' });
    }
  },
);

financeInventoryRouter.post(
  '/stock-movements/adjust',
  requirePermission('inventory:manage'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const { lotId, movementType, quantityBase, reason } = req.body as {
        lotId: string;
        movementType: 'waste' | 'damage' | 'adjustment_in' | 'adjustment_out';
        quantityBase: string;
        reason: string;
      };

      if (!lotId || !movementType || !quantityBase || !reason?.trim()) {
        res.status(400).json({ error: 'lotId, movementType, quantityBase, and reason are required' });
        return;
      }

      const movement = await withTx(async (tx) => {
        const [lot] = await tx
          .select()
          .from(lots)
          .where(and(eq(lots.id, lotId), eq(lots.clinicId, clinicId)))
          .limit(1);
        if (!lot) throw new Error('NOT_FOUND:Lot not found');

        const isOut = movementType !== 'adjustment_in';
        if (isOut && cmpDec(lot.remainingBaseQty, quantityBase) < 0) {
          throw new Error('Cannot adjust below 0 remaining quantity');
        }

        const newQty = isOut ? subDec(lot.remainingBaseQty, quantityBase, 4) : addDec(lot.remainingBaseQty, quantityBase, 4);
        const newStatus = cmpDec(newQty, '0') === 0 ? 'depleted' : 'active';
        await tx.update(lots).set({ remainingBaseQty: newQty, status: newStatus }).where(eq(lots.id, lotId));

        const signedQty = isOut ? mulDec(quantityBase, '-1', 4) : quantityBase;
        const [mv] = await tx
          .insert(stockMovements)
          .values({
            clinicId,
            branchId: lot.branchId,
            materialId: lot.materialId,
            lotId: lot.id,
            movementType,
            quantityBase: signedQty,
            unitCostReporting: lot.unitCostReporting,
            totalCostReporting: mulDec(quantityBase, lot.unitCostReporting, 4),
            referenceType: 'stock_adjustment',
            referenceId: lot.id,
            reason,
            createdBy: req.clinicUser!.id,
          })
          .returning();

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: `STOCK_${movementType.toUpperCase()}`,
          entityType: 'lot',
          entityId: lot.id,
          beforeState: { remainingBaseQty: lot.remainingBaseQty },
          afterState: { remainingBaseQty: newQty, reason },
        });

        return mv;
      });

      res.status(201).json({ movement });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Stock adjustment failed:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to record stock movement.' });
    }
  },
);

// Separated Partial Physical Return into an existing Lot (distinct from waste/damage/adjustment)
financeInventoryRouter.post(
  '/stock-movements/return',
  requirePermission('inventory:manage'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const { lotId, quantityBase, reason } = req.body as {
        lotId: string;
        quantityBase: string;
        reason: string;
      };

      if (!lotId || !quantityBase || cmpDec(quantityBase, '0') <= 0 || !reason?.trim()) {
        res.status(400).json({ error: 'lotId, positive quantityBase, and reason are required' });
        return;
      }

      const movement = await withTx(async (tx) => {
        const lot = sqlite
          .prepare(
            `SELECT id, branch_id, material_id, lot_number, initial_base_qty, remaining_base_qty, unit_cost_reporting, status
             FROM lots
             WHERE id = ? AND clinic_id = ?`,
          )
          .get(lotId, clinicId) as
          | {
              id: string;
              branch_id: string;
              material_id: string;
              lot_number: string;
              initial_base_qty: string;
              remaining_base_qty: string;
              unit_cost_reporting: string;
              status: string;
            }
          | undefined;

        if (!lot) throw new Error('NOT_FOUND:Lot not found');

        const newQty = addDec(lot.remaining_base_qty, quantityBase, 4);
        if (cmpDec(newQty, lot.initial_base_qty) > 0) {
          throw new Error(`الكمية المرتجعة تجعل رصيد الدفعة (${newQty}) يتجاوز الكمية المستلمة الأصلية (${lot.initial_base_qty})`);
        }

        const newStatus = lot.status === 'depleted' ? 'active' : lot.status;
        await tx.update(lots).set({ remainingBaseQty: newQty, status: newStatus }).where(eq(lots.id, lot.id));

        const [mv] = await tx
          .insert(stockMovements)
          .values({
            clinicId,
            branchId: lot.branch_id,
            materialId: lot.material_id,
            lotId: lot.id,
            movementType: 'return_in',
            quantityBase,
            unitCostReporting: lot.unit_cost_reporting,
            totalCostReporting: mulDec(quantityBase, lot.unit_cost_reporting, 4),
            referenceType: 'partial_physical_return',
            referenceId: lot.id,
            reason: reason.trim(),
            createdBy: req.clinicUser!.id,
          })
          .returning();

        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser!.id,
          actorEmail: req.clinicUser!.email,
          action: 'STOCK_PARTIAL_RETURN',
          entityType: 'lot',
          entityId: lot.id,
          beforeState: { remainingBaseQty: lot.remaining_base_qty },
          afterState: { remainingBaseQty: newQty, returnedQty: quantityBase },
          reason: reason.trim(),
        });

        return mv;
      });

      res.status(201).json({ movement });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
        res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
        return;
      }
      console.error('Stock partial return failed:', error);
      res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to return stock to lot.' });
    }
  },
);

// ---------------------------------------------------------------------------
// 2. FINANCE: INVOICES, PAYMENTS, CREDIT NOTES, REFUNDS, EXPENSES, FX RATES
// ---------------------------------------------------------------------------

financeInventoryRouter.get('/finance', requirePermission('finance:read'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const invoices = await db
      .select()
      .from(patientInvoices)
      .where(eq(patientInvoices.clinicId, clinicId))
      .orderBy(desc(patientInvoices.issuedAt));
    const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.clinicId, clinicId));
    const paymentList = await db
      .select()
      .from(payments)
      .where(eq(payments.clinicId, clinicId))
      .orderBy(desc(payments.receivedAt));
    const canViewFullFinance = hasPermission(req, 'reports:view') || hasPermission(req, 'finance:fx');
    const credits = canViewFullFinance
      ? await db
          .select()
          .from(creditNotes)
          .where(eq(creditNotes.clinicId, clinicId))
          .orderBy(desc(creditNotes.createdAt))
      : [];
    const refundList = canViewFullFinance
      ? await db
          .select()
          .from(refunds)
          .where(eq(refunds.clinicId, clinicId))
          .orderBy(desc(refunds.processedAt))
      : [];
    const expenseList = canViewFullFinance
      ? await db
          .select()
          .from(expenses)
          .where(eq(expenses.clinicId, clinicId))
          .orderBy(desc(expenses.createdAt))
      : [];
    const accounts = await db.select().from(cashAccounts).where(eq(cashAccounts.clinicId, clinicId));
    const rates = canViewFullFinance
      ? await db
          .select()
          .from(exchangeRates)
          .where(eq(exchangeRates.clinicId, clinicId))
          .orderBy(desc(exchangeRates.effectiveAt))
      : [];
    const ledger = canViewFullFinance
      ? await db
          .select()
          .from(cashLedgerEntries)
          .where(eq(cashLedgerEntries.clinicId, clinicId))
          .orderBy(desc(cashLedgerEntries.createdAt))
          .limit(100)
      : [];
    const closings = canViewFullFinance
      ? await db
          .select()
          .from(cashShiftClosings)
          .where(eq(cashShiftClosings.clinicId, clinicId))
          .orderBy(desc(cashShiftClosings.createdAt))
          .limit(50)
      : [];

    const maskedAccounts = canViewFullFinance
      ? accounts
      : accounts.map((acc) => ({
          id: acc.id,
          clinicId: acc.clinicId,
          branchId: acc.branchId,
          name: acc.name,
          nameAr: acc.nameAr,
          accountType: acc.accountType,
          currencyCode: acc.currencyCode,
          currentBalance: null,
          isActive: acc.isActive,
        }));

    res.json({
      invoices: invoices.map((inv) => ({
        ...inv,
        lines: lines.filter((l) => l.invoiceId === inv.id),
      })),
      payments: paymentList,
      creditNotes: credits,
      refunds: refundList,
      expenses: expenseList,
      cashAccounts: maskedAccounts,
      exchangeRates: rates,
      cashLedger: ledger,
      cashClosings: closings,
      canManageFinance: canViewFullFinance,
    });
  } catch (error) {
    console.error('Load finance failed:', error);
    res.status(500).json({ error: 'تعذر تحميل السجل المالي.' });
  }
});

// Create invoice ONLY from approved ProcedureExecutions (or explicit service line)
financeInventoryRouter.post('/invoices', requirePermission('finance:invoice'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { patientId, executionIds, currencyCode, discountAmount } = req.body as {
      patientId: string;
      executionIds: string[];
      currencyCode?: string;
      discountAmount?: string;
    };

    if (!patientId || !executionIds?.length) {
      res.status(400).json({ error: 'patientId and at least one approved executionId are required' });
      return;
    }

    const invoice = await withTx(async (tx) => {
      const [pat] = await tx
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!pat) throw new Error('NOT_FOUND:Patient not found');

      // V1: reject duplicate executionIds in the same invoice request
      const uniqueExecutionIds = [...new Set(executionIds)];
      if (uniqueExecutionIds.length !== executionIds.length) {
        throw new Error('VALIDATION:Duplicate executionIds are not allowed in an invoice');
      }

      const execs = [];
      for (const eid of uniqueExecutionIds) {
        const [ex] = await tx
          .select()
          .from(procedureExecutions)
          .where(and(eq(procedureExecutions.id, eid), eq(procedureExecutions.clinicId, clinicId)))
          .limit(1);
        if (!ex) throw new Error('NOT_FOUND:لم يتم العثور على الإجراء العلاجي المحدد.');
        // V3: execution must belong to the invoice patient
        if (ex.patientId !== patientId) {
          throw new Error('NOT_FOUND:هذا الإجراء لا يتبع للمريض المحدد.');
        }
        // Reject already invoiced or non-approved executions
        if (ex.status !== 'approved') {
          throw new Error('CONFLICT:يُمنع إصدار فاتورة لإجراء غير معتمد أو مفوتر مسبقاً.');
        }
        // Double-check no active invoice line already references this execution
        const existingActiveLine = sqlite
          .prepare(
            `SELECT il.id, pi.id AS invoiceId, pi.status AS invoiceStatus, pi.patient_id AS invoicePatientId
             FROM invoice_lines il
             JOIN patient_invoices pi ON pi.id = il.invoice_id
             WHERE il.clinic_id = ?
               AND il.execution_id = ?
               AND pi.status NOT IN ('cancelled', 'void')
             LIMIT 1`,
          )
          .get(clinicId, eid) as { id: string; invoiceId: string; invoiceStatus: string; invoicePatientId: string } | undefined;
        if (existingActiveLine && existingActiveLine.invoiceStatus === 'draft' && existingActiveLine.invoicePatientId === patientId && uniqueExecutionIds.length === 1) { const [issuedDraft] = await tx.update(patientInvoices).set({ status: 'issued', issuedBy: req.clinicUser!.id }).where(and(eq(patientInvoices.id, existingActiveLine.invoiceId), eq(patientInvoices.clinicId, clinicId), eq(patientInvoices.status, 'draft'))).returning(); if (issuedDraft) return issuedDraft; }
        if (existingActiveLine) {
          throw new Error('CONFLICT:هذا الإجراء مرتبط بفاتورة فعالة مسبقاً.');
        }
        execs.push(ex);
      }

      const invCurrency = currencyCode || execs[0].currencyCode || 'USD';
      // Reject mixed currencies unless explicitly converted
      for (const ex of execs) {
        if (ex.currencyCode !== invCurrency) {
          throw new Error(
            `VALIDATION:لا يمكن دمج إجراءات بعملات مختلفة (${ex.currencyCode} != ${invCurrency}) دون تحويل صرف صريح`,
          );
        }
      }

      const fx = await captureFxSnapshot(tx, clinicId, invCurrency, 'USD');
      if (!fx) throw new Error(`Missing FX rate for ${invCurrency}`);

      const subtotal = normalizeCurrencyDb(
        sumDec(
          execs.map((e) => e.agreedPrice),
          4,
        ),
        invCurrency,
      );
      const disc = normalizeCurrencyDb(discountAmount || '0', invCurrency);
      // V2: enforce 0 <= discount <= subtotal
      if (cmpDec(disc, '0') < 0) {
        throw new Error('VALIDATION:قيمة الخصم لا يمكن أن تكون سالبة');
      }
      if (cmpDec(disc, subtotal) > 0) {
        throw new Error('VALIDATION:قيمة الخصم لا يمكن أن تتجاوز المجموع الفرعي للفاتورة');
      }

      const totalAmount = normalizeCurrencyDb(subDec(subtotal, disc, 4), invCurrency);
      const reportingTotal = convertAmountWithFx(totalAmount, fx, 'USD', true);

      const countRow = sqlite
        .prepare('SELECT count(*) AS cnt FROM patient_invoices WHERE clinic_id = ?')
        .get(clinicId) as { cnt: number };
      const nextSeq = Number(countRow?.cnt || 0) + 1;
      const invNum = `INV-${new Date().getFullYear()}-${String(nextSeq).padStart(4, '0')}`;

      const [inv] = await tx
        .insert(patientInvoices)
        .values({
          clinicId,
          branchId: req.clinicUser!.branchId!,
          patientId,
          invoiceNumber: invNum,
          currencyCode: invCurrency,
          fxSnapshotId: fx.snapshotId,
          subtotal,
          discountAmount: disc,
          creditNoteTotal: '0.0000',
          totalAmount,
          paidAmount: '0.0000',
          balanceDue: totalAmount,
          reportingTotal,
          status: 'issued',
          issuedBy: req.clinicUser!.id,
        })
        .returning();

      for (const ex of execs) {
        await tx.insert(invoiceLines).values({
          clinicId,
          invoiceId: inv.id,
          executionId: ex.id,
          description: ex.notes || `Clinical Procedure (${ex.toothNumber || 'General'})`,
          quantity: '1.0000',
          unitPrice: ex.agreedPrice,
          discountAmount: '0.0000',
          lineTotal: ex.agreedPrice,
        });

        await tx
          .update(procedureExecutions)
          .set({ status: 'invoiced' })
          .where(eq(procedureExecutions.id, ex.id));
      }

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'INVOICE_ISSUED',
        entityType: 'patient_invoice',
        entityId: inv.id,
        afterState: inv,
      });

      return inv;
    });

    res.status(201).json({ invoice });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace('NOT_FOUND:', '')) });
      return;
    }
    if (error instanceof Error && error.message.startsWith('CONFLICT:')) {
      res.status(409).json({ error: stripInternalUuids(error.message.replace('CONFLICT:', '')) });
      return;
    }
    if (error instanceof Error && error.message.startsWith('VALIDATION:')) {
      res.status(400).json({ error: stripInternalUuids(error.message.replace('VALIDATION:', '')) });
      return;
    }
    console.error('Issue invoice failed:', error);
    res.status(400).json({ error: stripInternalUuids(error instanceof Error ? error.message : 'تعذر إصدار الفاتورة.') });
  }
});

// Audited Idempotent Invoice Cancellation / Void (Allowed ONLY when paidAmount == 0; NEVER reverses FEFO stock silently)
financeInventoryRouter.post('/invoices/:id/cancel', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const invoiceId = String(req.params.id);
    const endpoint = `/api/v1/invoices/${invoiceId}/cancel`;
    const idempotencyKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    if (!idempotencyKey) {
      res.status(400).json({ error: 'مفتاح منع التكرار (Idempotency-Key) مطلوب لإلغاء الفاتورة.' });
      return;
    }

    const { reason } = (req.body || {}) as { reason?: string };
    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      res.status(400).json({ error: 'سبب إلغاء الفاتورة إلزامي للتدقيق المحاسبي.' });
      return;
    }
    if (!isWithinLength(trimmedReason, TEXT_LIMITS.reason)) {
      res.status(400).json({ error: 'طول سبب الإلغاء يتجاوز الحد المسموح.' });
      return;
    }

    const requestHash = hashIdempotencyPayload(endpoint, { invoiceId, reason: trimmedReason });

    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
      });
      if (replay) return replay;

      const [inv] = await tx
        .select()
        .from(patientInvoices)
        .where(and(eq(patientInvoices.id, invoiceId), eq(patientInvoices.clinicId, clinicId)))
        .limit(1);

      if (!inv) {
        throw new Error('NOT_FOUND:لم يتم العثور على الفاتورة المحددة.');
      }

      if (inv.status === 'void' || inv.status === 'cancelled') {
        throw new Error('CONFLICT:INVOICE_ALREADY_VOID:هذه الفاتورة ملغاة مسبقاً ولا يمكن إلغاؤها مرتين.');
      }

      const normalizedPaid = normalizeCurrencyDb(inv.paidAmount, inv.currencyCode);
      const invPayments = await tx
        .select({ amount: payments.amount, currencyCode: payments.currencyCode })
        .from(payments)
        .where(and(eq(payments.clinicId, clinicId), eq(payments.invoiceId, inv.id)));
      const invRefunds = await tx
        .select({ amount: refunds.amount })
        .from(refunds)
        .where(and(eq(refunds.clinicId, clinicId), eq(refunds.invoiceId, inv.id)));

      const sameCurrencyPaid = sumDec(
        invPayments.filter((p) => p.currencyCode === inv.currencyCode).map((p) => p.amount),
        4,
      );
      const totalRefunded = sumDec(invRefunds.map((r) => r.amount), 4);
      const netSameCurrPaid = subDec(sameCurrencyPaid, totalRefunded, 4);

      if (
        cmpDec(normalizedPaid, '0') > 0 ||
        (invPayments.every((p) => p.currencyCode === inv.currencyCode) && cmpDec(netSameCurrPaid, '0') > 0)
      ) {
        const displayPaid = cmpDec(normalizedPaid, '0') > 0 ? normalizedPaid : netSameCurrPaid;
        throw new Error(
          `CONFLICT:INVOICE_HAS_PAYMENTS:لا يمكن إلغاء الفاتورة لأنها تحتوي على مبالغ مدفوعة (${formatPlainCurrency(displayPaid, inv.currencyCode)} من أصل ${formatPlainCurrency(inv.totalAmount, inv.currencyCode)}، المتبقي ${formatPlainCurrency(inv.balanceDue, inv.currencyCode)}). يرجى استرداد المبلغ المدفوع أو تسويته أولاً.`,
        );
      }

      const [updatedInv] = await tx
        .update(patientInvoices)
        .set({
          status: 'void',
          balanceDue: '0.0000',
        })
        .where(and(eq(patientInvoices.id, inv.id), eq(patientInvoices.clinicId, clinicId)))
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'INVOICE_CANCELLED',
        entityType: 'patient_invoice',
        entityId: inv.id,
        beforeState: {
          invoiceNumber: inv.invoiceNumber,
          status: inv.status,
          totalAmount: inv.totalAmount,
          paidAmount: inv.paidAmount,
          balanceDue: inv.balanceDue,
        },
        afterState: {
          invoiceNumber: updatedInv.invoiceNumber,
          status: updatedInv.status,
          totalAmount: updatedInv.totalAmount,
          paidAmount: updatedInv.paidAmount,
          balanceDue: updatedInv.balanceDue,
          inventoryReversalPerformed: false,
        },
        reason: trimmedReason,
      });

      const body = { invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 200,
        responseBody: body,
      });

      return { statusCode: 200, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace('NOT_FOUND:', '')) });
      return;
    }
    if (error instanceof Error && (error.message.startsWith('CONFLICT:') || error.message.startsWith('IDEMPOTENCY_CONFLICT:'))) {
      res.status(409).json({
        error: stripInternalUuids(
          error.message.replace(/^(?:CONFLICT:|IDEMPOTENCY_CONFLICT:)(?:[A-Z_]+:)?/, ''),
        ),
      });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: 'تعارض في مفتاح منع التكرار. يرجى إعادة المحاولة.' });
      return;
    }
    console.error('Cancel invoice failed:', error);
    res.status(400).json({ error: stripInternalUuids(error instanceof Error ? error.message : 'تعذر إلغاء الفاتورة.') });
  }
});

// Idempotent Full / Partial / Multi-Currency Payment
financeInventoryRouter.post('/payments', requirePermission('finance:payment'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const endpoint = '/api/v1/payments';
    const idempotencyKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Idempotency-Key header is required (1-128 characters).' });
      return;
    }
    const { invoiceId, cashAccountId, amount, paymentMethod, referenceNote } = req.body as {
      invoiceId: string;
      cashAccountId: string;
      amount: string;
      paymentMethod?: string;
      referenceNote?: string;
    };

    if (!invoiceId || !cashAccountId || !amount || cmpDec(amount, '0') <= 0) {
      res.status(400).json({ error: 'invoiceId, cashAccountId, and positive amount are required' });
      return;
    }

    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      cashAccountId,
      amount,
      paymentMethod: paymentMethod || 'cash',
      referenceNote: referenceNote || null,
    });

    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
      });
      if (replay) return replay;

      const [inv] = await tx
        .select()
        .from(patientInvoices)
        .where(and(eq(patientInvoices.id, invoiceId), eq(patientInvoices.clinicId, clinicId)))
        .limit(1);
      if (!inv) throw new Error('NOT_FOUND:Invoice not found');
      // V5: reject payments on cancelled, void, or already paid invoices
      if (inv.status === 'cancelled' || inv.status === 'void') {
        throw new Error('CONFLICT:لا يمكن تسجيل دفعة على فاتورة ملغاة');
      }
      if (inv.status === 'paid' || cmpDec(inv.balanceDue, '0') <= 0) {
        throw new Error('CONFLICT:هذه الفاتورة مدفوعة بالكامل مسبقاً');
      }

      const [account] = await tx
        .select()
        .from(cashAccounts)
        .where(and(eq(cashAccounts.id, cashAccountId), eq(cashAccounts.clinicId, clinicId)))
        .limit(1);
      if (!account) throw new Error('NOT_FOUND:Cash account not found');

      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, 'USD');
      if (!fx) throw new Error(`Missing FX rate for ${account.currencyCode}`);

      const normalizedAmount = normalizeCurrencyDb(amount, account.currencyCode);
      if (cmpDec(normalizedAmount, '0') <= 0) {
        throw new Error('VALIDATION:يجب أن يكون مبلغ الدفعة أكبر من الصفر وفق دقة العملة');
      }

      // Convert payment into invoice currency if cash account currency differs from invoice currency
      let creditToInvoiceAmount = normalizedAmount;
      if (account.currencyCode !== inv.currencyCode) {
        const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
        if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
        creditToInvoiceAmount = convertAmountWithFx(normalizedAmount, crossFx, inv.currencyCode, true);
      }

      const effectiveBalanceDue = normalizeCurrencyDb(inv.balanceDue, inv.currencyCode);
      if (cmpDec(creditToInvoiceAmount, effectiveBalanceDue) > 0) {
        throw new Error(
          `OVERPAYMENT:المبلغ المدفوع (${formatPlainCurrency(creditToInvoiceAmount, inv.currencyCode)}) يتجاوز الرصيد المتبقي على الفاتورة (${formatPlainCurrency(inv.balanceDue, inv.currencyCode)})`,
        );
      }

      const reportingAmount = convertAmountWithFx(normalizedAmount, fx, 'USD', true);

      const [pay] = await tx
        .insert(payments)
        .values({
          clinicId,
          branchId: inv.branchId,
          patientId: inv.patientId,
          invoiceId: inv.id,
          cashAccountId: account.id,
          amount: normalizedAmount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          paymentMethod: paymentMethod || 'cash',
          referenceNote: referenceNote || null,
          receivedBy: req.clinicUser!.id,
        })
        .returning();

      const rawNewBalance = subDec(effectiveBalanceDue, creditToInvoiceAmount, 4);
      const newBalance = cmpDec(rawNewBalance, '0') <= 0 ? '0.0000' : normalizeCurrencyDb(rawNewBalance, inv.currencyCode);
      const settledDelta = subDec(inv.balanceDue, newBalance, 4);
      const newPaid = normalizeCurrencyDb(addDec(inv.paidAmount, settledDelta, 4), inv.currencyCode);
      const newStatus = cmpDec(newBalance, '0') === 0 ? 'paid' : 'partially_paid';

      const [updatedInv] = await tx
        .update(patientInvoices)
        .set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus })
        .where(eq(patientInvoices.id, inv.id))
        .returning();

      const newCashBalance = normalizeCurrencyDb(addDec(account.currentBalance, normalizedAmount, 4), account.currencyCode);
      await tx
        .update(cashAccounts)
        .set({ currentBalance: newCashBalance })
        .where(eq(cashAccounts.id, account.id));

      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: 'payment_in',
        amount: normalizedAmount,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        referenceType: 'payment',
        referenceId: pay.id,
        description: `Payment on ${inv.invoiceNumber}`,
      });

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'PAYMENT_RECORDED',
        entityType: 'payment',
        entityId: pay.id,
        afterState: { payment: pay, newBalanceDue: newBalance },
      });

      const body = { payment: pay, invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body,
      });

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && (error.message.startsWith('CONFLICT:') || error.message.startsWith('IDEMPOTENCY_CONFLICT:'))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, '') });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: 'Duplicate Idempotency-Key conflict. Please retry.' });
      return;
    }
    console.error('Record payment failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to record payment.' });
  }
});

// Idempotent Split / Multi-Currency Payment (e.g. USD + SYP cash boxes for same invoice)
financeInventoryRouter.post('/payments/multi', requirePermission('finance:payment'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const endpoint = '/api/v1/payments/multi';
    const idempotencyKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Idempotency-Key header is required (1-128 characters).' });
      return;
    }
    const { invoiceId, legs } = req.body as {
      invoiceId: string;
      legs: Array<{
        cashAccountId: string;
        amount: string;
        paymentMethod?: string;
        referenceNote?: string;
      }>;
    };

    if (!invoiceId || !legs?.length) {
      res.status(400).json({ error: 'invoiceId and at least one payment leg are required' });
      return;
    }

    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      legs: legs.map((leg) => ({
        cashAccountId: leg.cashAccountId,
        amount: leg.amount,
        paymentMethod: leg.paymentMethod || 'cash',
        referenceNote: leg.referenceNote || 'Multi-currency split leg',
      })),
    });

    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
      });
      if (replay) return replay;

      const [inv] = await tx
        .select()
        .from(patientInvoices)
        .where(and(eq(patientInvoices.id, invoiceId), eq(patientInvoices.clinicId, clinicId)))
        .limit(1);
      if (!inv) throw new Error('NOT_FOUND:Invoice not found');
      // V5: reject split payments on cancelled, void, or already paid invoices
      if (inv.status === 'cancelled' || inv.status === 'void') {
        throw new Error('CONFLICT:لا يمكن تسجيل دفعة على فاتورة ملغاة');
      }
      if (inv.status === 'paid' || cmpDec(inv.balanceDue, '0') <= 0) {
        throw new Error('CONFLICT:هذه الفاتورة مدفوعة بالكامل مسبقاً');
      }

      let totalCreditToInvoice = '0.0000';
      const createdPayments = [];

      for (const leg of legs) {
        if (!leg.cashAccountId || !leg.amount || cmpDec(leg.amount, '0') <= 0) {
          throw new Error('Each payment leg must have a valid cashAccountId and positive amount');
        }
        const [account] = await tx
          .select()
          .from(cashAccounts)
          .where(and(eq(cashAccounts.id, leg.cashAccountId), eq(cashAccounts.clinicId, clinicId)))
          .limit(1);
        if (!account) throw new Error(`NOT_FOUND:Cash account not found: ${leg.cashAccountId}`);

        const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, 'USD');
        if (!fx) throw new Error(`Missing FX rate for ${account.currencyCode}`);

        const legAmount = normalizeCurrencyDb(leg.amount, account.currencyCode);
        if (cmpDec(legAmount, '0') <= 0) {
          throw new Error('Each payment leg must have a positive normalized amount');
        }

        let creditToInv = legAmount;
        if (account.currencyCode !== inv.currencyCode) {
          const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
          if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
          creditToInv = convertAmountWithFx(legAmount, crossFx, inv.currencyCode, true);
        }

        totalCreditToInvoice = addDec(totalCreditToInvoice, creditToInv, 4);
        const reportingAmount = convertAmountWithFx(legAmount, fx, 'USD', true);

        const [pay] = await tx
          .insert(payments)
          .values({
            clinicId,
            branchId: inv.branchId,
            patientId: inv.patientId,
            invoiceId: inv.id,
            cashAccountId: account.id,
            amount: legAmount,
            currencyCode: account.currencyCode,
            fxSnapshotId: fx.snapshotId,
            reportingAmount,
            paymentMethod: leg.paymentMethod || 'cash',
            referenceNote: leg.referenceNote || 'Multi-currency split leg',
            receivedBy: req.clinicUser!.id,
          })
          .returning();

        await tx
          .update(cashAccounts)
          .set({ currentBalance: normalizeCurrencyDb(addDec(account.currentBalance, legAmount, 4), account.currencyCode) })
          .where(eq(cashAccounts.id, account.id));

        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: account.id,
          entryType: 'payment_in',
          amount: legAmount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          referenceType: 'payment',
          referenceId: pay.id,
          description: `Split payment on ${inv.invoiceNumber}`,
        });

        createdPayments.push(pay);
      }

      const effectiveBalanceDue = normalizeCurrencyDb(inv.balanceDue, inv.currencyCode);
      if (cmpDec(totalCreditToInvoice, effectiveBalanceDue) > 0) {
        throw new Error(
          `OVERPAYMENT:إجمالي الدفعات المحولة (${formatPlainCurrency(totalCreditToInvoice, inv.currencyCode)}) يتجاوز المتبقي (${formatPlainCurrency(inv.balanceDue, inv.currencyCode)})`,
        );
      }

      const rawNewBalance = subDec(effectiveBalanceDue, totalCreditToInvoice, 4);
      const newBalance = cmpDec(rawNewBalance, '0') <= 0 ? '0.0000' : normalizeCurrencyDb(rawNewBalance, inv.currencyCode);
      const settledDelta = subDec(inv.balanceDue, newBalance, 4);
      const newPaid = normalizeCurrencyDb(addDec(inv.paidAmount, settledDelta, 4), inv.currencyCode);
      const newStatus = cmpDec(newBalance, '0') === 0 ? 'paid' : 'partially_paid';

      const [updatedInv] = await tx
        .update(patientInvoices)
        .set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus })
        .where(eq(patientInvoices.id, inv.id))
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'MULTI_CURRENCY_PAYMENT_RECORDED',
        entityType: 'patient_invoice',
        entityId: inv.id,
        afterState: { legsCount: createdPayments.length, totalCreditToInvoice, newBalanceDue: newBalance },
      });

      const body = { payments: createdPayments, invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body,
      });

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && (error.message.startsWith('CONFLICT:') || error.message.startsWith('IDEMPOTENCY_CONFLICT:'))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, '') });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: 'Duplicate Idempotency-Key conflict. Please retry.' });
      return;
    }
    console.error('Multi payment failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to record split payment.' });
  }
});

// Credit Note (Reduces net revenue & invoice balance WITHOUT moving cash!)
financeInventoryRouter.post('/credit-notes', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const endpoint = '/api/v1/credit-notes';
    const idempotencyKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Idempotency-Key header is required (1-128 characters).' });
      return;
    }
    const { invoiceId, amount, reason } = req.body as { invoiceId: string; amount: string; reason: string };
    if (!invoiceId || !amount || !reason?.trim() || cmpDec(amount, '0') <= 0) {
      res.status(400).json({ error: 'invoiceId, positive amount, and reason are required' });
      return;
    }

    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      amount,
      reason: reason.trim(),
    });

    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
      });
      if (replay) return replay;

      const [inv] = await tx
        .select()
        .from(patientInvoices)
        .where(and(eq(patientInvoices.id, invoiceId), eq(patientInvoices.clinicId, clinicId)))
        .limit(1);
      if (!inv) throw new Error('NOT_FOUND:Invoice not found');
      if (inv.status === 'cancelled' || inv.status === 'void') {
        throw new Error('CONFLICT:لا يمكن إصدار إشعار دائن على فاتورة ملغاة');
      }
      const normalizedCredit = normalizeCurrencyDb(amount, inv.currencyCode);
      const effectiveBalanceDue = normalizeCurrencyDb(inv.balanceDue, inv.currencyCode);
      if (cmpDec(normalizedCredit, effectiveBalanceDue) > 0) {
        throw new Error(
          `VALIDATION:قيمة الإشعار الدائن (${formatPlainCurrency(normalizedCredit, inv.currencyCode)}) تتجاوز الرصيد المتبقي (${formatPlainCurrency(inv.balanceDue, inv.currencyCode)})`,
        );
      }

      const fx = await captureFxSnapshot(tx, clinicId, inv.currencyCode, 'USD');
      if (!fx) throw new Error('Missing FX rate');

      const reportingAmount = convertAmountWithFx(normalizedCredit, fx, 'USD', true);
      const creditNum = `CN-${String(Date.now()).slice(-5)}`;

      const [created] = await tx
        .insert(creditNotes)
        .values({
          clinicId,
          invoiceId: inv.id,
          patientId: inv.patientId,
          creditNumber: creditNum,
          amount: normalizedCredit,
          currencyCode: inv.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          reason,
          createdBy: req.clinicUser!.id,
        })
        .returning();

      const newCreditTotal = normalizeCurrencyDb(addDec(inv.creditNoteTotal, normalizedCredit, 4), inv.currencyCode);
      const newTotal = normalizeCurrencyDb(subDec(inv.totalAmount, normalizedCredit, 4), inv.currencyCode);
      const rawBalance = subDec(effectiveBalanceDue, normalizedCredit, 4);
      const newBalance = cmpDec(rawBalance, '0') <= 0 ? '0.0000' : normalizeCurrencyDb(rawBalance, inv.currencyCode);

      await tx
        .update(patientInvoices)
        .set({
          creditNoteTotal: newCreditTotal,
          totalAmount: cmpDec(newTotal, '0') < 0 ? '0.0000' : newTotal,
          balanceDue: newBalance,
          status: cmpDec(newBalance, '0') <= 0 ? 'paid' : inv.status,
        })
        .where(eq(patientInvoices.id, inv.id));

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CREDIT_NOTE_ISSUED',
        entityType: 'credit_note',
        entityId: created.id,
        afterState: created,
        reason,
      });

      const body = { creditNote: created };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body,
      });

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && (error.message.startsWith('CONFLICT:') || error.message.startsWith('IDEMPOTENCY_CONFLICT:'))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, '') });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: 'Duplicate Idempotency-Key conflict. Please retry.' });
      return;
    }
    if (error instanceof Error && error.message.startsWith('VALIDATION:')) {
      res.status(400).json({ error: error.message.replace('VALIDATION:', '') });
      return;
    }
    console.error('Credit note failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to issue credit note.' });
  }
});

// Refund (Cash-out movement separated from Credit Note!)
financeInventoryRouter.post('/refunds', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const endpoint = '/api/v1/refunds';
    const idempotencyKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Idempotency-Key header is required (1-128 characters).' });
      return;
    }
    const { invoiceId, cashAccountId, amount, reason } = req.body as {
      invoiceId: string;
      cashAccountId: string;
      amount: string;
      reason: string;
    };

    if (!invoiceId || !cashAccountId || !amount || !reason?.trim() || cmpDec(amount, '0') <= 0) {
      res.status(400).json({ error: 'invoiceId, cashAccountId, positive amount, and reason are required' });
      return;
    }

    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      cashAccountId,
      amount,
      reason: reason.trim(),
    });

    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
      });
      if (replay) return replay;

      const [inv] = await tx
        .select()
        .from(patientInvoices)
        .where(and(eq(patientInvoices.id, invoiceId), eq(patientInvoices.clinicId, clinicId)))
        .limit(1);
      if (!inv) throw new Error('NOT_FOUND:Invoice not found');
      if (inv.status === 'cancelled' || inv.status === 'void') {
        throw new Error('CONFLICT:لا يمكن إجراء استرداد على فاتورة ملغاة');
      }

      const [account] = await tx
        .select()
        .from(cashAccounts)
        .where(and(eq(cashAccounts.id, cashAccountId), eq(cashAccounts.clinicId, clinicId)))
        .limit(1);
      if (!account) throw new Error('NOT_FOUND:Cash account not found');

      // V4: matching currency required
      if (account.currencyCode !== inv.currencyCode) {
        throw new Error(
          `VALIDATION:عملة الصندوق (${account.currencyCode}) لا تطابق عملة الفاتورة (${inv.currencyCode})`,
        );
      }

      // V4: compute net refundable from recorded payments minus previous refunds (and cap by invoice paidAmount)
      const invPayments = await tx
        .select({ amount: payments.amount, currencyCode: payments.currencyCode })
        .from(payments)
        .where(and(eq(payments.clinicId, clinicId), eq(payments.invoiceId, inv.id)));
      const invRefunds = await tx
        .select({ amount: refunds.amount })
        .from(refunds)
        .where(and(eq(refunds.clinicId, clinicId), eq(refunds.invoiceId, inv.id)));

      const totalPaidLedger = sumDec(
        invPayments.filter((p) => p.currencyCode === inv.currencyCode).map((p) => p.amount),
        4,
      );
      const totalRefundedSoFar = sumDec(
        invRefunds.map((r) => r.amount),
        4,
      );
      const refundableByLedger = subDec(totalPaidLedger, totalRefundedSoFar, 4);
      const maxRefundable =
        invPayments.every((p) => p.currencyCode === inv.currencyCode) && cmpDec(refundableByLedger, inv.paidAmount) < 0
          ? refundableByLedger
          : inv.paidAmount;

      const normalizedRefund = normalizeCurrencyDb(amount, inv.currencyCode);
      const effectiveMaxRefundable = normalizeCurrencyDb(cmpDec(maxRefundable, '0') < 0 ? '0' : maxRefundable, inv.currencyCode);
      if (cmpDec(effectiveMaxRefundable, '0') <= 0 || cmpDec(normalizedRefund, effectiveMaxRefundable) > 0) {
        throw new Error(
          `VALIDATION:مبلغ الاسترداد (${formatPlainCurrency(normalizedRefund, inv.currencyCode)}) يتجاوز المبلغ القابل للاسترداد (${formatPlainCurrency(effectiveMaxRefundable, inv.currencyCode)})`,
        );
      }

      if (cmpDec(account.currentBalance, normalizedRefund) < 0) {
        throw new Error('VALIDATION:رصيد الصندوق غير كافٍ لإجراء الاسترداد النقدي');
      }

      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, 'USD');
      if (!fx) throw new Error('Missing FX rate');
      const reportingAmount = convertAmountWithFx(normalizedRefund, fx, 'USD', true);

      const [created] = await tx
        .insert(refunds)
        .values({
          clinicId,
          patientId: inv.patientId,
          invoiceId: inv.id,
          cashAccountId: account.id,
          amount: normalizedRefund,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          reason,
          processedBy: req.clinicUser!.id,
        })
        .returning();

      await tx
        .update(cashAccounts)
        .set({ currentBalance: normalizeCurrencyDb(subDec(account.currentBalance, normalizedRefund, 4), account.currencyCode) })
        .where(eq(cashAccounts.id, account.id));

      // V4: update invoice paidAmount, balanceDue, and status atomically
      const newPaidAmount = normalizeCurrencyDb(subDec(inv.paidAmount, normalizedRefund, 4), inv.currencyCode);
      const newBalanceDue = normalizeCurrencyDb(addDec(inv.balanceDue, normalizedRefund, 4), inv.currencyCode);
      const newStatus = cmpDec(newPaidAmount, '0') <= 0 ? 'issued' : 'partially_paid';
      const [updatedInv] = await tx
        .update(patientInvoices)
        .set({
          paidAmount: cmpDec(newPaidAmount, '0') < 0 ? '0.0000' : newPaidAmount,
          balanceDue: newBalanceDue,
          status: newStatus,
        })
        .where(and(eq(patientInvoices.id, inv.id), eq(patientInvoices.clinicId, clinicId)))
        .returning();

      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: 'refund_out',
        amount: mulDec(normalizedRefund, '-1', 4),
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount: mulDec(reportingAmount, '-1', 4),
        referenceType: 'refund',
        referenceId: created.id,
        description: `Cash refund for ${inv.invoiceNumber}: ${reason}`,
      });

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'REFUND_PROCESSED',
        entityType: 'refund',
        entityId: created.id,
        afterState: { refund: created, invoice: updatedInv },
        reason,
      });

      const body = { refund: created, invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body,
      });

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && (error.message.startsWith('CONFLICT:') || error.message.startsWith('IDEMPOTENCY_CONFLICT:'))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, '') });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: 'Duplicate Idempotency-Key conflict. Please retry.' });
      return;
    }
    if (error instanceof Error && error.message.startsWith('VALIDATION:')) {
      res.status(400).json({ error: error.message.replace('VALIDATION:', '') });
      return;
    }
    console.error('Refund failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to process refund.' });
  }
});

// Expenses (Strictly restricted to clinic_admin and accountant via finance:fx)
financeInventoryRouter.post('/expenses', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const endpoint = '/api/v1/expenses';
    const idempotencyKey = requireIdempotencyKeyHeader(req.header('Idempotency-Key'));
    if (!idempotencyKey) {
      res.status(400).json({ error: 'Idempotency-Key header is required (1-128 characters).' });
      return;
    }
    const { category, description, cashAccountId, amount, expenseDate } = req.body as Record<string, string>;
    if (!category || !description || !cashAccountId || !amount || cmpDec(amount, '0') <= 0) {
      res.status(400).json({ error: 'All expense fields and positive amount are required' });
      return;
    }

    const requestHash = hashIdempotencyPayload(endpoint, {
      category,
      description,
      cashAccountId,
      amount,
      expenseDate: expenseDate || null,
    });

    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
      });
      if (replay) return replay;

      const [account] = await tx
        .select()
        .from(cashAccounts)
        .where(and(eq(cashAccounts.id, cashAccountId), eq(cashAccounts.clinicId, clinicId)))
        .limit(1);
      if (!account) throw new Error('NOT_FOUND:Cash account not found');

      const normalizedExp = normalizeCurrencyDb(amount, account.currencyCode);
      if (cmpDec(account.currentBalance, normalizedExp) < 0) {
        throw new Error('رصيد الصندوق المختار غير كافٍ لتغطية المصروف');
      }

      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, 'USD');
      if (!fx) throw new Error('Missing FX rate');
      const reportingAmount = convertAmountWithFx(normalizedExp, fx, 'USD', true);

      const [created] = await tx
        .insert(expenses)
        .values({
          clinicId,
          branchId: req.clinicUser!.branchId!,
          category,
          description,
          cashAccountId: account.id,
          amount: normalizedExp,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          expenseDate: expenseDate || new Date().toISOString().slice(0, 10),
          status: 'posted',
          createdBy: req.clinicUser!.id,
        })
        .returning();

      await tx
        .update(cashAccounts)
        .set({ currentBalance: normalizeCurrencyDb(subDec(account.currentBalance, normalizedExp, 4), account.currencyCode) })
        .where(eq(cashAccounts.id, account.id));

      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: 'expense_out',
        amount: mulDec(normalizedExp, '-1', 4),
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount: mulDec(reportingAmount, '-1', 4),
        referenceType: 'expense',
        referenceId: created.id,
        description: `Expense (${category}): ${description}`,
      });

      const body = { expense: created };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body,
      });

      return { statusCode: 201, responseBody: body };
    });

    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && (error.message.startsWith('CONFLICT:') || error.message.startsWith('IDEMPOTENCY_CONFLICT:'))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, '') });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: 'Duplicate Idempotency-Key conflict. Please retry.' });
      return;
    }
    console.error('Create expense failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to record expense.' });
  }
});

// Update Exchange Rate (NEVER retroactively mutates historical snapshots!)
financeInventoryRouter.post('/exchange-rates', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { fromCurrency, toCurrency, rate, source } = req.body as Record<string, string>;
    const cleanRate = typeof rate === 'string' ? rate.trim().replace(/,/g, '') : String(rate ?? '').trim();
    if (!fromCurrency || !toCurrency || !cleanRate || !/^\d+(\.\d+)?$/.test(cleanRate) || cmpDec(cleanRate, '0') <= 0) {
      res.status(400).json({ error: 'العملات وسعر الصرف الموجب مطلوبة بشكل صحيح.' });
      return;
    }

    const newRate = await withTx(async (tx) => {
      await tx
        .update(exchangeRates)
        .set({ isActive: false })
        .where(
          and(
            eq(exchangeRates.clinicId, clinicId),
            eq(exchangeRates.fromCurrency, fromCurrency),
            eq(exchangeRates.toCurrency, toCurrency),
            eq(exchangeRates.isActive, true),
          ),
        );

      const [created] = await tx
        .insert(exchangeRates)
        .values({
          clinicId,
          fromCurrency,
          toCurrency,
          rate: cleanRate,
          source: source || 'manual_clinic_rate',
          createdBy: req.clinicUser!.id,
          isActive: true,
        })
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'EXCHANGE_RATE_UPDATED',
        entityType: 'exchange_rate',
        entityId: created.id,
        afterState: created,
        reason: 'New rate applied going forward; historical snapshots remain unchanged.',
      });

      return created;
    });

    res.status(201).json({ exchangeRate: newRate });
  } catch (error) {
    console.error('Update exchange rate failed:', error);
    res.status(500).json({ error: 'Failed to update exchange rate.' });
  }
});

// ---------------------------------------------------------------------------
// 2B. DAILY CASH SHIFT CLOSING (Opening -> Expected -> Actual -> Variance -> Approval)
// ---------------------------------------------------------------------------

financeInventoryRouter.get('/cash-closings', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const closings = await db
      .select()
      .from(cashShiftClosings)
      .where(eq(cashShiftClosings.clinicId, clinicId))
      .orderBy(desc(cashShiftClosings.createdAt));
    res.json({ closings });
  } catch (error) {
    console.error('Load cash closings failed:', error);
    res.status(500).json({ error: 'تعذر تحميل إغلاقات الصندوق.' });
  }
});

financeInventoryRouter.post('/cash-closings', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { cashAccountId, closingDate, actualCountedCash, varianceReason } = req.body as {
      cashAccountId: string;
      closingDate?: string;
      actualCountedCash: string;
      varianceReason?: string;
    };

    if (!cashAccountId || actualCountedCash === undefined || actualCountedCash === '' || cmpDec(actualCountedCash, '0') < 0) {
      res.status(400).json({ error: 'cashAccountId and non-negative actualCountedCash are required' });
      return;
    }

    const targetDate = closingDate || new Date().toISOString().slice(0, 10);

    const closing = await withTx(async (tx) => {
      const [account] = await tx
        .select()
        .from(cashAccounts)
        .where(and(eq(cashAccounts.id, cashAccountId), eq(cashAccounts.clinicId, clinicId)))
        .limit(1);
      if (!account) throw new Error('NOT_FOUND:Cash account not found');

      const dayEntries = sqlite
        .prepare(
          `SELECT entry_type, amount
           FROM cash_ledger_entries
           WHERE clinic_id = ?
             AND cash_account_id = ?
             AND substr(created_at, 1, 10) = ?`,
        )
        .all(clinicId, account.id, targetDate) as Array<{ entry_type: string; amount: string }>;

      let cashIn = '0.0000';
      let cashOut = '0.0000';
      for (const row of dayEntries) {
        if (cmpDec(row.amount, '0') >= 0) {
          cashIn = addDec(cashIn, row.amount, 4);
        } else {
          cashOut = addDec(cashOut, mulDec(row.amount, '-1', 4), 4);
        }
      }

      const netDay = subDec(cashIn, cashOut, 4);
      const expectedCash = account.currentBalance;
      const openingBalance = subDec(expectedCash, netDay, 4);
      const variance = subDec(actualCountedCash, expectedCash, 4);

      if (cmpDec(variance, '0') !== 0 && !varianceReason?.trim()) {
        throw new Error('VARIANCE_REASON_REQUIRED: يجب إدخال سبب الفرق عند عدم تطابق الجرد الفعلي مع الرصيد المتوقع');
      }

      const [created] = await tx
        .insert(cashShiftClosings)
        .values({
          clinicId,
          branchId: account.branchId,
          cashAccountId: account.id,
          currencyCode: account.currencyCode,
          closingDate: targetDate,
          openingBalance,
          cashIn,
          cashOut,
          cashTransfers: '0.0000',
          expectedCash,
          actualCountedCash,
          variance,
          varianceReason: varianceReason?.trim() || null,
          status: 'submitted',
          submittedBy: req.clinicUser!.id,
        })
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CASH_SHIFT_CLOSING_SUBMITTED',
        entityType: 'cash_shift_closing',
        entityId: created.id,
        afterState: created,
        reason: varianceReason?.trim() || 'Balanced daily closing',
      });

      return created;
    });

    res.status(201).json({ closing });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Submit cash closing failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message.replace(/^[A-Z_]+:/, '') : 'Failed to submit cash shift closing.' });
  }
});

financeInventoryRouter.post('/cash-closings/:id/approve', requirePermission('finance:fx'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const closingId = String(req.params.id);

    const updated = await withTx(async (tx) => {
      const [existing] = await tx
        .select()
        .from(cashShiftClosings)
        .where(and(eq(cashShiftClosings.id, closingId), eq(cashShiftClosings.clinicId, clinicId)))
        .limit(1);
      if (!existing) throw new Error('NOT_FOUND:Cash closing record not found');
      if (existing.status === 'approved') throw new Error('Cash closing is already approved');

      const [approved] = await tx
        .update(cashShiftClosings)
        .set({
          status: 'approved',
          reviewedBy: req.clinicUser!.id,
          approvedAt: new Date().toISOString(),
        })
        .where(eq(cashShiftClosings.id, closingId))
        .returning();

      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'CASH_SHIFT_CLOSING_APPROVED',
        entityType: 'cash_shift_closing',
        entityId: approved.id,
        beforeState: existing,
        afterState: approved,
      });

      return approved;
    });

    res.json({ closing: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    console.error('Approve cash closing failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to approve cash closing.' });
  }
});

// ---------------------------------------------------------------------------
// 3. REPORTS & AUDIT LOGS (Traceable to Source Movements & Approved Executions)
// ---------------------------------------------------------------------------

financeInventoryRouter.get('/reports', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    markExpiredLots(clinicId);
    const snapshots = await db
      .select()
      .from(costSnapshots)
      .where(eq(costSnapshots.clinicId, clinicId))
      .orderBy(desc(costSnapshots.calculatedAt));
    const invoices = await db.select().from(patientInvoices).where(eq(patientInvoices.clinicId, clinicId));
    const allPayments = await db.select().from(payments).where(eq(payments.clinicId, clinicId));
    const allExpenses = await db.select().from(expenses).where(eq(expenses.clinicId, clinicId));
    const allExecutions = await db.select().from(procedureExecutions).where(eq(procedureExecutions.clinicId, clinicId));
    const allMaterials = await db.select().from(materials).where(eq(materials.clinicId, clinicId));
    const allLots = await db.select().from(lots).where(eq(lots.clinicId, clinicId));
    const allConsumptions = await db.select().from(materialConsumptions).where(eq(materialConsumptions.clinicId, clinicId));
    const allPlanItems = await db.select().from(treatmentPlanItems).where(eq(treatmentPlanItems.clinicId, clinicId));
    const allCostEstimates = await db.select().from(costEstimates).where(eq(costEstimates.clinicId, clinicId));
    const logs = hasPermission(req, 'audit:view')
      ? await db
          .select()
          .from(auditLogs)
          .where(eq(auditLogs.clinicId, clinicId))
          .orderBy(desc(auditLogs.createdAt))
          .limit(100)
      : [];

    // Exclude sample patients (is_sample = 1) so demo seed data NEVER pollutes real clinic reports
    const samplePatientRows = await db
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.clinicId, clinicId), eq(patients.isSample, true)));
    const samplePatientIds = new Set(samplePatientRows.map((p) => p.id));

    const realExecutions = allExecutions.filter((e) => !samplePatientIds.has(e.patientId));
    const realPayments = allPayments.filter((p) => !samplePatientIds.has(p.patientId));
    const allRefunds = await db.select().from(refunds).where(eq(refunds.clinicId, clinicId));
    const realRefunds = allRefunds.filter((r) => !samplePatientIds.has(r.patientId));
    const realInvoices = invoices.filter((i) => !samplePatientIds.has(i.patientId));
    const realSampleExecIds = new Set(
      allExecutions.filter((e) => samplePatientIds.has(e.patientId)).map((e) => e.id),
    );
    const realPlanItems = allPlanItems.filter((item) => {
      const parentExec = realSampleExecIds.size > 0 ? allExecutions.find((e) => e.planItemId === item.id) : undefined;
      return !parentExec || !samplePatientIds.has(parentExec.patientId);
    });

    const totalProductionUSD = sumDec(
      realExecutions.filter((e) => e.status !== 'draft' && e.status !== 'reversed').map((e) => e.reportingPrice),
      2,
    );
    const totalCollectionsUSD = sumDec(
      [...realPayments.map((p) => p.reportingAmount), ...realRefunds.map((r) => (String(r.reportingAmount).startsWith('-') ? String(r.reportingAmount).slice(1) : `-${r.reportingAmount}`))],
      2,
    );
    // Convert receivables into USD reporting currency using each invoice's original FX ratio
    const activeRates = await db
      .select()
      .from(exchangeRates)
      .where(and(eq(exchangeRates.clinicId, clinicId), eq(exchangeRates.isActive, true)));
    const rateToUsdMap = new Map<string, string>();
    const usdToCurrencyMap = new Map<string, string>();
    for (const r of activeRates) {
      if (r.toCurrency === 'USD') rateToUsdMap.set(r.fromCurrency, r.rate);
      if (r.fromCurrency === 'USD') usdToCurrencyMap.set(r.toCurrency, r.rate);
    }
    const totalReceivablesUSD = sumDec(
      realInvoices
        .filter((i) => i.status !== 'void' && i.status !== 'cancelled' && cmpDec(i.balanceDue, '0') > 0)
        .map((i) => {
          if (i.currencyCode === 'USD') return roundCurrency(i.balanceDue, 'USD');
          if (cmpDec(i.totalAmount, '0') > 0 && cmpDec(i.reportingTotal, '0') > 0) {
            const ratio = divDec(i.reportingTotal, i.totalAmount, 8);
            return roundCurrency(mulDec(i.balanceDue, ratio, 4), 'USD');
          }
          const inverse = usdToCurrencyMap.get(i.currencyCode);
          if (inverse && cmpDec(inverse, '0') > 0) {
            return roundCurrency(divDec(i.balanceDue, inverse, 4), 'USD');
          }
          const rate = rateToUsdMap.get(i.currencyCode);
          return rate ? roundCurrency(mulDec(i.balanceDue, rate, 4), 'USD') : '0.00';
        }),
      2,
    );
    const totalExpensesUSD = sumDec(
      allExpenses.filter((e) => e.status === 'posted').map((e) => roundCurrency(e.reportingAmount, 'USD')),
      2,
    );

    const validExecIds = new Set(
      realExecutions.filter((e) => e.status === 'approved' || e.status === 'invoiced').map((e) => e.id),
    );
    const validSnapshots = snapshots
      .filter((s) => validExecIds.has(s.executionId))
      .map((s) => {
        const m = normalizeCurrencyDb(s.materialsCost, 'USD');
        const l = normalizeCurrencyDb(s.laborCost, 'USD');
        const e = normalizeCurrencyDb(s.externalLabCost, 'USD');
        const o = normalizeCurrencyDb(s.overheadCost, 'USD');
        const d = normalizeCurrencyDb(s.depreciationCost, 'USD');
        const cost = sumDec([m, l, e, o, d], 4);
        const rev = normalizeCurrencyDb(s.netRevenue, 'USD');
        const profit = subDec(rev, cost, 4);
        return {
          ...s,
          materialsCost: m,
          laborCost: l,
          externalLabCost: e,
          overheadCost: o,
          depreciationCost: d,
          totalActualCost: cost,
          netRevenue: rev,
          profit,
          marginPercent: s.isIncomplete ? null : calculateMarginPercent(profit, rev),
        };
      });
    const completeSnapshots = validSnapshots.filter((s) => !s.isIncomplete);
    const totalActualCostUSD = sumDec(
      completeSnapshots.map((s) => s.totalActualCost),
      2,
    );
    const totalProfitUSD = sumDec(
      completeSnapshots.map((s) => s.profit),
      2,
    );

    // Real Inventory Valuation STRICTLY from valid non-expired active lots (USD reporting cost)
    const todayStr = getLocalTodayDateStr();
    const inventoryValuationByMaterial = allMaterials.map((m) => {
      const mValidLots = allLots.filter(
        (l) =>
          l.materialId === m.id &&
          l.status === 'active' &&
          l.expiryDate >= todayStr &&
          cmpDec(l.remainingBaseQty, '0') > 0,
      );
      const validRemainingQty = sumDec(
        mValidLots.map((l) => l.remainingBaseQty),
        4,
      );
      const valuationUSD = sumDec(
        mValidLots.map((l) => roundCurrency(mulDec(l.remainingBaseQty, l.unitCostReporting, 4), 'USD')),
        2,
      );
      return {
        materialId: m.id,
        sku: m.sku,
        nameAr: m.nameAr,
        name: m.name,
        baseUnitCode: m.baseUnitCode,
        validRemainingQty,
        valuationUSD,
      };
    });
    const totalInventoryValuationUSD = sumDec(
      inventoryValuationByMaterial.map((v) => v.valuationUSD),
      2,
    );

    // Material usage counted STRICTLY by approved/invoiced procedure_executions via material_consumptions
    const approvedConsumptions = allConsumptions.filter((c) => validExecIds.has(c.executionId));
    const materialUsageByApprovedExecutions = allMaterials
      .map((m) => {
        const rows = approvedConsumptions.filter((c) => c.materialId === m.id);
        return {
          materialId: m.id,
          nameAr: m.nameAr,
          name: m.name,
          baseUnitCode: m.baseUnitCode,
          executionCount: new Set(rows.map((r) => r.executionId)).size,
          totalQuantityBase: sumDec(rows.map((r) => r.quantityBase), 4),
          totalCostUSD: sumDec(rows.map((r) => roundCurrency(r.totalCostReporting, 'USD')), 2),
        };
      })
      .filter((u) => u.executionCount > 0);

    const realCostEstimates = allCostEstimates.filter((ce) => !ce.patientId || !samplePatientIds.has(ce.patientId));
    const draftExecutionCount = realExecutions.filter((e) => e.status === 'draft').length;
    const planItemsEstimatedUSD = sumDec(
      realPlanItems.map((p) => p.estimatedCost),
      2,
    );
    const totalEstimatedFromCostEstimatorUSD = sumDec(
      realCostEstimates.map((ce) => ce.totalEstimatedCost),
      2,
    );
    const totalEstimatedPlanCostUSD =
      cmpDec(planItemsEstimatedUSD, '0') > 0
        ? planItemsEstimatedUSD
        : totalEstimatedFromCostEstimatorUSD;

    const pctVar = (est: string, act: string): string | null => {
      if (cmpDec(est, '0') <= 0) return null;
      return mulDec(divDec(subDec(act, est, 4), est, 6), '100', 1);
    };

    const varianceSource: 'cost_estimates' | 'treatment_plan_items' | 'none' =
      realCostEstimates.length > 0
        ? 'cost_estimates'
        : realPlanItems.length > 0
          ? 'treatment_plan_items'
          : 'none';

    const estMaterials =
      varianceSource === 'cost_estimates'
        ? sumDec(realCostEstimates.map((ce) => ce.directMaterialsCost), 2)
        : varianceSource === 'treatment_plan_items'
          ? planItemsEstimatedUSD
          : '0.00';
    const estLab =
      varianceSource === 'cost_estimates'
        ? sumDec(realCostEstimates.map((ce) => ce.labCost), 2)
        : '0.00';
    const estConsumables =
      varianceSource === 'cost_estimates'
        ? sumDec(realCostEstimates.map((ce) => ce.consumablesCost), 2)
        : '0.00';
    const estTime =
      varianceSource === 'cost_estimates'
        ? sumDec(realCostEstimates.map((ce) => ce.chairStaffCost), 2)
        : '0.00';
    const estOverhead =
      varianceSource === 'cost_estimates'
        ? sumDec(realCostEstimates.map((ce) => ce.overheadCost), 2)
        : '0.00';
    const estTotal =
      varianceSource === 'cost_estimates'
        ? sumDec([estMaterials, estLab, estConsumables, estTime, estOverhead], 2)
        : varianceSource === 'treatment_plan_items'
          ? planItemsEstimatedUSD
          : '0.00';

    const actMaterials = sumDec(completeSnapshots.map((s) => s.materialsCost), 2);
    const actLab = sumDec(completeSnapshots.map((s) => s.externalLabCost), 2);
    const actConsumables = '0.00';
    const actTime = sumDec(completeSnapshots.map((s) => s.laborCost), 2);
    const actOverhead = sumDec(
      completeSnapshots.flatMap((s) => [s.overheadCost, s.depreciationCost]),
      2,
    );
    const actTotal = sumDec([actMaterials, actLab, actConsumables, actTime, actOverhead], 2);
    const hasActuals = completeSnapshots.length > 0;

    let statusNoteAr: string | null = null;
    let statusNoteEn: string | null = null;
    if (!hasActuals && (varianceSource !== 'none' || draftExecutionCount > 0)) {
      if (draftExecutionCount > 0) {
        statusNoteAr = `يوجد ${draftExecutionCount} إجراء قيد المسودة لم يُعتمد بعد (قد يكون محجوباً بسبب نفاد أو انتهاء صلاحية المخزون وفق قاعدة FEFO). يعرض الجدول التكلفة التقديرية مقابل الفعلي المسجّل حتى الآن.`;
        statusNoteEn = `${draftExecutionCount} draft execution(s) are not yet approved (may be blocked by expired/insufficient stock under FEFO). Showing estimated costs vs actual-so-far.`;
      } else {
        statusNoteAr = 'توجد تقديرات أو خطط علاجية محفوظة ولكن لم يُعتمد تنفيذ أي إجراء سريري بعد. يعرض الجدول التكلفة التقديرية مقابل الفعلي المسجّل حتى الآن ($0.00).';
        statusNoteEn = 'Saved estimates or treatment plans exist, with no approved executions yet. Showing estimated costs vs actual-so-far ($0.00).';
      }
    }

    const varianceBreakdown = {
      source: varianceSource,
      costEstimateCount: realCostEstimates.length,
      planItemCount: realPlanItems.length,
      approvedExecutionCount: validExecIds.size,
      draftExecutionCount,
      hasActuals,
      statusNoteAr,
      statusNoteEn,
      components: [
        {
          key: 'materials',
          labelAr: 'المواد المباشرة',
          labelEn: 'Direct Materials',
          estimatedUSD: estMaterials,
          actualUSD: actMaterials,
          varianceUSD: subDec(actMaterials, estMaterials, 2),
          variancePct: pctVar(estMaterials, actMaterials),
        },
        {
          key: 'lab',
          labelAr: 'أجر المخبر',
          labelEn: 'External Lab',
          estimatedUSD: estLab,
          actualUSD: actLab,
          varianceUSD: subDec(actLab, estLab, 2),
          variancePct: pctVar(estLab, actLab),
        },
        {
          key: 'consumables',
          labelAr: 'المستهلكات',
          labelEn: 'Consumables',
          estimatedUSD: estConsumables,
          actualUSD: actConsumables,
          varianceUSD: subDec(actConsumables, estConsumables, 2),
          variancePct: pctVar(estConsumables, actConsumables),
        },
        {
          key: 'time',
          labelAr: 'وقت الكرسي والكادر',
          labelEn: 'Chair & Staff Time',
          estimatedUSD: estTime,
          actualUSD: actTime,
          varianceUSD: subDec(actTime, estTime, 2),
          variancePct: pctVar(estTime, actTime),
        },
        {
          key: 'overhead',
          labelAr: 'التكاليف التشغيلية',
          labelEn: 'Overhead',
          estimatedUSD: estOverhead,
          actualUSD: actOverhead,
          varianceUSD: subDec(actOverhead, estOverhead, 2),
          variancePct: pctVar(estOverhead, actOverhead),
        },
      ],
      total: {
        key: 'total',
        labelAr: 'الإجمالي',
        labelEn: 'Total',
        estimatedUSD: estTotal,
        actualUSD: actTotal,
        varianceUSD: subDec(actTotal, estTotal, 2),
        variancePct: pctVar(estTotal, actTotal),
      },
    };

    res.json({
      summary: {
        totalProductionUSD,
        totalCollectionsUSD,
        totalReceivablesUSD,
        totalExpensesUSD,
        totalActualCostUSD,
        totalProfitUSD,
        totalInventoryValuationUSD,
        totalEstimatedPlanCostUSD,
        totalEstimatedFromCostEstimatorUSD,
        costEstimateCount: realCostEstimates.length,
        draftExecutionCount,
        incompleteSnapshotCount: validSnapshots.filter((s) => s.isIncomplete).length,
      },
      varianceBreakdown,
      inventoryValuationByMaterial,
      materialUsageByApprovedExecutions,
      profitabilitySnapshots: validSnapshots,
      auditLogs: logs,
    });
  } catch (error) {
    console.error('Load reports failed:', error);
    res.status(500).json({ error: 'Failed to generate reports.' });
  }
});

financeInventoryRouter.post('/reports/export-log', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { format = 'csv', rowCount = 0 } = req.body as { format?: string; rowCount?: number };
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser!.id,
      actorEmail: req.clinicUser!.email,
      action: 'REPORT_EXPORTED',
      entityType: 'cost_snapshot_report',
      entityId: clinicId,
      afterState: { format, rowCount },
      reason: `User exported profitability report (${format})`,
    });
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('Report export audit log failed:', error);
    res.status(500).json({ error: 'Failed to record export audit log.' });
  }
});
