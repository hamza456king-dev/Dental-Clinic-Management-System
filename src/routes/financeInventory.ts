import crypto from 'node:crypto';
import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, sqlite, withTx } from '../db/index.ts';
import {
  auditLogs,
  cashAccounts,
  cashLedgerEntries,
  cashShiftClosings,
  costSnapshots,
  creditNotes,
  exchangeRates,
  expenses,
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
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import { captureFxSnapshot, computeLotUnitCost, recordAuditLog } from '../services/costing.ts';
import { addDec, cmpDec, divDec, mulDec, subDec, sumDec } from '../lib/decimal.ts';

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

    const todayStr = new Date().toISOString().slice(0, 10);
    const in30Days = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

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

    res.json({
      materials: enrichedMaterials,
      lots: lotList,
      movements,
      suppliers: supplierList,
      locations,
      purchaseInvoices: poList.map((po) => ({
        ...po,
        lines: poLines.filter((l) => l.purchaseInvoiceId === po.id),
        receipt: receipts.find((r) => r.purchaseInvoiceId === po.id) ?? null,
      })),
    });
  } catch (error) {
    console.error('Load inventory failed:', error);
    res.status(500).json({ error: 'Failed to load inventory data.' });
  }
});

financeInventoryRouter.post('/materials', requirePermission('inventory:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { sku, name, nameAr, category, baseUnitCode, minStockLevel } = req.body as Record<string, string>;
    if (!sku || !nameAr || !baseUnitCode) {
      res.status(400).json({ error: 'SKU, nameAr, and baseUnitCode are required' });
      return;
    }

    const [created] = await db
      .insert(materials)
      .values({
        clinicId,
        sku,
        name: name || nameAr,
        nameAr,
        category: category || 'restorative',
        baseUnitCode,
        minStockLevel: minStockLevel || '5.0000',
      })
      .returning();

    res.status(201).json({ material: created });
  } catch (error) {
    console.error('Create material failed:', error);
    res.status(500).json({ error: 'Failed to create material.' });
  }
});

financeInventoryRouter.post('/suppliers', requirePermission('purchasing:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { name, nameAr, phone, email, address } = req.body as Record<string, string>;
    if (!nameAr?.trim()) {
      res.status(400).json({ error: 'Supplier name (Arabic) is required' });
      return;
    }

    const [created] = await db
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

    res.status(201).json({ supplier: created });
  } catch (error) {
    console.error('Create supplier failed:', error);
    res.status(500).json({ error: 'Failed to create supplier.' });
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

      const fx = await captureFxSnapshot(tx, clinicId, currencyCode || 'USD', 'USD');
      if (!fx) {
        throw new Error(`MISSING_FX: لا يوجد سعر صرف نشط للعملة ${currencyCode}`);
      }

      let subtotal = '0.0000';
      const preparedLines = lines.map((l) => {
        const totalBase = mulDec(l.quantityPacks, l.baseUnitsPerPack, 4);
        const gross = mulDec(l.quantityPacks, l.unitPricePerPack, 4);
        const disc = l.lineDiscount || '0.0000';
        const lineTotal = subDec(gross, disc, 4);
        subtotal = addDec(subtotal, lineTotal, 4);
        return { ...l, totalBase, lineDiscount: disc, lineTotal };
      });

      const invDiscount = discountAmount || '0.0000';
      const extraCost = shippingAndTax || '0.0000';
      const totalAmount = addDec(subDec(subtotal, invDiscount, 4), extraCost, 4);
      const reportingTotal = mulDec(totalAmount, fx.rate, 4);

      const [po] = await tx
        .insert(purchaseInvoices)
        .values({
          clinicId,
          branchId: req.clinicUser!.branchId!,
          supplierId,
          invoiceNumber,
          invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
          currencyCode: currencyCode || 'USD',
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

      return { po, receipt };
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

        const fx = await captureFxSnapshot(tx, clinicId, po.currencyCode, 'USD');
        if (!fx) throw new Error('Missing FX rate for goods receipt');

        const lotsResult = [];
        for (const line of lines) {
          const unitCostOriginal = computeLotUnitCost({
            lineTotal: line.lineTotal,
            allocatedExtraCost: line.allocatedExtraCost,
            lineDiscount: '0.0000', // lineTotal already subtracted lineDiscount
            totalBaseUnits: line.totalBaseUnits,
          });
          const unitCostReporting = mulDec(unitCostOriginal, fx.rate, 6);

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
            totalCostReporting: mulDec(line.totalBaseUnits, unitCostReporting, 4),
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
    const credits = await db
      .select()
      .from(creditNotes)
      .where(eq(creditNotes.clinicId, clinicId))
      .orderBy(desc(creditNotes.createdAt));
    const refundList = await db
      .select()
      .from(refunds)
      .where(eq(refunds.clinicId, clinicId))
      .orderBy(desc(refunds.processedAt));
    const expenseList = await db
      .select()
      .from(expenses)
      .where(eq(expenses.clinicId, clinicId))
      .orderBy(desc(expenses.createdAt));
    const accounts = await db.select().from(cashAccounts).where(eq(cashAccounts.clinicId, clinicId));
    const rates = await db
      .select()
      .from(exchangeRates)
      .where(eq(exchangeRates.clinicId, clinicId))
      .orderBy(desc(exchangeRates.effectiveAt));
    const ledger = await db
      .select()
      .from(cashLedgerEntries)
      .where(eq(cashLedgerEntries.clinicId, clinicId))
      .orderBy(desc(cashLedgerEntries.createdAt))
      .limit(100);
    const closings = await db
      .select()
      .from(cashShiftClosings)
      .where(eq(cashShiftClosings.clinicId, clinicId))
      .orderBy(desc(cashShiftClosings.createdAt))
      .limit(50);

    res.json({
      invoices: invoices.map((inv) => ({
        ...inv,
        lines: lines.filter((l) => l.invoiceId === inv.id),
      })),
      payments: paymentList,
      creditNotes: credits,
      refunds: refundList,
      expenses: expenseList,
      cashAccounts: accounts,
      exchangeRates: rates,
      cashLedger: ledger,
      cashClosings: closings,
    });
  } catch (error) {
    console.error('Load finance failed:', error);
    res.status(500).json({ error: 'Failed to load financial ledger.' });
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
        if (!ex) throw new Error(`NOT_FOUND:Execution not found: ${eid}`);
        // V3: execution must belong to the invoice patient
        if (ex.patientId !== patientId) {
          throw new Error('NOT_FOUND:Execution does not belong to this patient');
        }
        // Reject already invoiced or non-approved executions
        if (ex.status !== 'approved') {
          throw new Error(`CONFLICT:يُمنع إصدار فاتورة لإجراء غير معتمد أو مفوتر مسبقاً (${eid})`);
        }
        // Double-check no active invoice line already references this execution
        const existingActiveLine = sqlite
          .prepare(
            `SELECT il.id
             FROM invoice_lines il
             JOIN patient_invoices pi ON pi.id = il.invoice_id
             WHERE il.clinic_id = ?
               AND il.execution_id = ?
               AND pi.status NOT IN ('cancelled', 'void')
             LIMIT 1`,
          )
          .get(clinicId, eid) as { id: string } | undefined;
        if (existingActiveLine) {
          throw new Error(`CONFLICT:هذا الإجراء مرتبط بفاتورة فعالة مسبقاً (${eid})`);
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

      const subtotal = sumDec(
        execs.map((e) => e.agreedPrice),
        4,
      );
      const disc = discountAmount || '0.0000';
      // V2: enforce 0 <= discount <= subtotal
      if (cmpDec(disc, '0') < 0) {
        throw new Error('VALIDATION:قيمة الخصم لا يمكن أن تكون سالبة');
      }
      if (cmpDec(disc, subtotal) > 0) {
        throw new Error('VALIDATION:قيمة الخصم لا يمكن أن تتجاوز المجموع الفرعي للفاتورة');
      }

      const totalAmount = subDec(subtotal, disc, 4);
      const reportingTotal = mulDec(totalAmount, fx.rate, 4);

      const invNum = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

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
      res.status(404).json({ error: error.message.replace('NOT_FOUND:', '') });
      return;
    }
    if (error instanceof Error && error.message.startsWith('CONFLICT:')) {
      res.status(409).json({ error: error.message.replace('CONFLICT:', '') });
      return;
    }
    if (error instanceof Error && error.message.startsWith('VALIDATION:')) {
      res.status(400).json({ error: error.message.replace('VALIDATION:', '') });
      return;
    }
    console.error('Issue invoice failed:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to issue invoice.' });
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

      // Convert payment into invoice currency if cash account currency differs from invoice currency
      let creditToInvoiceAmount = amount;
      if (account.currencyCode !== inv.currencyCode) {
        const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
        if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
        creditToInvoiceAmount = mulDec(amount, crossFx.rate, 4);
      }

      if (cmpDec(creditToInvoiceAmount, inv.balanceDue) > 0) {
        throw new Error(`المبلغ المدفوع يتجاوز الرصيد المتبقي على الفاتورة (${inv.balanceDue} ${inv.currencyCode})`);
      }

      const reportingAmount = mulDec(amount, fx.rate, 4);

      const [pay] = await tx
        .insert(payments)
        .values({
          clinicId,
          branchId: inv.branchId,
          patientId: inv.patientId,
          invoiceId: inv.id,
          cashAccountId: account.id,
          amount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          paymentMethod: paymentMethod || 'cash',
          referenceNote: referenceNote || null,
          receivedBy: req.clinicUser!.id,
        })
        .returning();

      const newPaid = addDec(inv.paidAmount, creditToInvoiceAmount, 4);
      const newBalance = subDec(inv.balanceDue, creditToInvoiceAmount, 4);
      const newStatus = cmpDec(newBalance, '0') === 0 ? 'paid' : 'partially_paid';

      const [updatedInv] = await tx
        .update(patientInvoices)
        .set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus })
        .where(eq(patientInvoices.id, inv.id))
        .returning();

      const newCashBalance = addDec(account.currentBalance, amount, 4);
      await tx
        .update(cashAccounts)
        .set({ currentBalance: newCashBalance })
        .where(eq(cashAccounts.id, account.id));

      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: 'payment_in',
        amount,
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

        let creditToInv = leg.amount;
        if (account.currencyCode !== inv.currencyCode) {
          const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
          if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
          creditToInv = mulDec(leg.amount, crossFx.rate, 4);
        }

        totalCreditToInvoice = addDec(totalCreditToInvoice, creditToInv, 4);
        const reportingAmount = mulDec(leg.amount, fx.rate, 4);

        const [pay] = await tx
          .insert(payments)
          .values({
            clinicId,
            branchId: inv.branchId,
            patientId: inv.patientId,
            invoiceId: inv.id,
            cashAccountId: account.id,
            amount: leg.amount,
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
          .set({ currentBalance: addDec(account.currentBalance, leg.amount, 4) })
          .where(eq(cashAccounts.id, account.id));

        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: account.id,
          entryType: 'payment_in',
          amount: leg.amount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          referenceType: 'payment',
          referenceId: pay.id,
          description: `Split payment on ${inv.invoiceNumber}`,
        });

        createdPayments.push(pay);
      }

      if (cmpDec(totalCreditToInvoice, inv.balanceDue) > 0) {
        throw new Error(`إجمالي الدفعات المحولة (${totalCreditToInvoice} ${inv.currencyCode}) يتجاوز المتبقي (${inv.balanceDue} ${inv.currencyCode})`);
      }

      const newPaid = addDec(inv.paidAmount, totalCreditToInvoice, 4);
      const newBalance = subDec(inv.balanceDue, totalCreditToInvoice, 4);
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
financeInventoryRouter.post('/credit-notes', requirePermission('finance:invoice'), async (req: AuthRequest, res) => {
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
      if (cmpDec(amount, inv.balanceDue) > 0) {
        throw new Error(`VALIDATION:قيمة الإشعار الدائن (${amount}) تتجاوز الرصيد المتبقي (${inv.balanceDue})`);
      }

      const fx = await captureFxSnapshot(tx, clinicId, inv.currencyCode, 'USD');
      if (!fx) throw new Error('Missing FX rate');

      const reportingAmount = mulDec(amount, fx.rate, 4);
      const creditNum = `CN-${String(Date.now()).slice(-5)}`;

      const [created] = await tx
        .insert(creditNotes)
        .values({
          clinicId,
          invoiceId: inv.id,
          patientId: inv.patientId,
          creditNumber: creditNum,
          amount,
          currencyCode: inv.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          reason,
          createdBy: req.clinicUser!.id,
        })
        .returning();

      const newCreditTotal = addDec(inv.creditNoteTotal, amount, 4);
      const newTotal = subDec(inv.totalAmount, amount, 4);
      const newBalance = subDec(inv.balanceDue, amount, 4);

      await tx
        .update(patientInvoices)
        .set({
          creditNoteTotal: newCreditTotal,
          totalAmount: cmpDec(newTotal, '0') < 0 ? '0.0000' : newTotal,
          balanceDue: cmpDec(newBalance, '0') < 0 ? '0.0000' : newBalance,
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
financeInventoryRouter.post('/refunds', requirePermission('finance:payment'), async (req: AuthRequest, res) => {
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

      if (cmpDec(maxRefundable, '0') <= 0 || cmpDec(amount, maxRefundable) > 0) {
        throw new Error(
          `VALIDATION:مبلغ الاسترداد (${amount}) يتجاوز المبلغ القابل للاسترداد (${cmpDec(maxRefundable, '0') < 0 ? '0.0000' : maxRefundable} ${inv.currencyCode})`,
        );
      }

      if (cmpDec(account.currentBalance, amount) < 0) {
        throw new Error('VALIDATION:رصيد الصندوق غير كافٍ لإجراء الاسترداد النقدي');
      }

      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, 'USD');
      if (!fx) throw new Error('Missing FX rate');
      const reportingAmount = mulDec(amount, fx.rate, 4);

      const [created] = await tx
        .insert(refunds)
        .values({
          clinicId,
          patientId: inv.patientId,
          invoiceId: inv.id,
          cashAccountId: account.id,
          amount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          reason,
          processedBy: req.clinicUser!.id,
        })
        .returning();

      await tx
        .update(cashAccounts)
        .set({ currentBalance: subDec(account.currentBalance, amount, 4) })
        .where(eq(cashAccounts.id, account.id));

      // V4: update invoice paidAmount, balanceDue, and status atomically
      const newPaidAmount = subDec(inv.paidAmount, amount, 4);
      const newBalanceDue = addDec(inv.balanceDue, amount, 4);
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
        amount: mulDec(amount, '-1', 4),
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

// Expenses
financeInventoryRouter.post('/expenses', requirePermission('finance:payment'), async (req: AuthRequest, res) => {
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

      if (cmpDec(account.currentBalance, amount) < 0) {
        throw new Error('رصيد الصندوق المختار غير كافٍ لتغطية المصروف');
      }

      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, 'USD');
      if (!fx) throw new Error('Missing FX rate');
      const reportingAmount = mulDec(amount, fx.rate, 4);

      const [created] = await tx
        .insert(expenses)
        .values({
          clinicId,
          branchId: req.clinicUser!.branchId!,
          category,
          description,
          cashAccountId: account.id,
          amount,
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
        .set({ currentBalance: subDec(account.currentBalance, amount, 4) })
        .where(eq(cashAccounts.id, account.id));

      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: 'expense_out',
        amount: mulDec(amount, '-1', 4),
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
    if (!fromCurrency || !toCurrency || !rate || cmpDec(rate, '0') <= 0) {
      res.status(400).json({ error: 'Valid currencies and positive rate are required' });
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
          rate,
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

financeInventoryRouter.get('/cash-closings', requirePermission('finance:read'), async (req: AuthRequest, res) => {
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
    res.status(500).json({ error: 'Failed to load cash shift closings.' });
  }
});

financeInventoryRouter.post('/cash-closings', requirePermission('finance:payment'), async (req: AuthRequest, res) => {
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
    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.clinicId, clinicId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);

    const totalProductionUSD = sumDec(
      allExecutions.filter((e) => e.status !== 'draft' && e.status !== 'reversed').map((e) => e.reportingPrice),
      2,
    );
    const totalCollectionsUSD = sumDec(
      allPayments.map((p) => p.reportingAmount),
      2,
    );
    const totalReceivablesUSD = sumDec(
      invoices.map((i) => i.balanceDue),
      2,
    );
    const totalExpensesUSD = sumDec(
      allExpenses.filter((e) => e.status === 'posted').map((e) => e.reportingAmount),
      2,
    );

    const validExecIds = new Set(
      allExecutions.filter((e) => e.status === 'approved' || e.status === 'invoiced').map((e) => e.id),
    );
    const validSnapshots = snapshots.filter((s) => validExecIds.has(s.executionId));
    const completeSnapshots = validSnapshots.filter((s) => !s.isIncomplete);
    const totalActualCostUSD = sumDec(
      completeSnapshots.map((s) => s.totalActualCost),
      2,
    );
    const totalProfitUSD = sumDec(
      completeSnapshots.map((s) => s.profit),
      2,
    );

    // Real Inventory Valuation from active/remaining lots (USD reporting cost)
    const todayStr = new Date().toISOString().slice(0, 10);
    const inventoryValuationByMaterial = allMaterials.map((m) => {
      const mLots = allLots.filter((l) => l.materialId === m.id && cmpDec(l.remainingBaseQty, '0') > 0);
      const validRemainingQty = sumDec(
        mLots.filter((l) => l.expiryDate >= todayStr && l.status === 'active').map((l) => l.remainingBaseQty),
        4,
      );
      const valuationUSD = sumDec(
        mLots.map((l) => mulDec(l.remainingBaseQty, l.unitCostReporting, 4)),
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
          totalCostUSD: sumDec(rows.map((r) => r.totalCostReporting), 2),
        };
      })
      .filter((u) => u.executionCount > 0);

    const totalEstimatedPlanCostUSD = sumDec(
      allPlanItems.map((p) => p.estimatedCost),
      2,
    );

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
        incompleteSnapshotCount: validSnapshots.filter((s) => s.isIncomplete).length,
      },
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
