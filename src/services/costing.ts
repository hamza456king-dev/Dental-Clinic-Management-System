import { and, asc, desc, eq } from 'drizzle-orm';
import { db, sqlite } from '../db/index.ts';
import {
  costSnapshots,
  exchangeRates,
  executionStaffTimes,
  externalServiceCases,
  fxRateSnapshots,
  lots,
  materialConsumptions,
  materials,
  overheadPolicies,
  procedureExecutions,
  stockMovements,
  stockReservations,
  treatmentPlanItems,
  users,
} from '../db/schema.ts';
import {
  addDec,
  calculateMarginPercent,
  cmpDec,
  divDec,
  formatFxRateDisplay,
  mulDec,
  normalizeCurrencyDb,
  roundCurrency,
  subDec,
  sumDec,
} from '../lib/decimal.ts';
import { appendAuditLog } from '../lib/audit.ts';

type DbExecutor = typeof db;

export async function recordAuditLog(
  tx: DbExecutor,
  params: {
    clinicId: string;
    actorUserId?: string;
    actorEmail: string;
    action: string;
    entityType: string;
    entityId: string;
    beforeState?: unknown;
    afterState?: unknown;
    reason?: string;
  },
) {
  await appendAuditLog(tx, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    beforeState: params.beforeState ?? null,
    afterState: params.afterState ?? null,
    reason: params.reason ?? null,
  });
}

export interface CapturedFxSnapshot {
  snapshotId: string;
  rate: string;
  source: string;
  operation: 'mul' | 'div';
  divisorRate: string | null;
  displayRate: string;
  rateLabel: string;
}

export function extractCanonicalDivisorFromSource(source: string | null | undefined): string | null {
  if (!source) return null;
  const m = source.match(/^usd_base:([0-9]+(?:\.[0-9]+)?)\|/);
  return m ? m[1] : null;
}

export function convertAmountWithFx(
  amount: string | number,
  fx: Pick<CapturedFxSnapshot, 'operation' | 'rate' | 'divisorRate'>,
  targetCurrency = 'USD',
  asDb4Decimals = true,
): string {
  const raw =
    fx.operation === 'div' && fx.divisorRate && cmpDec(fx.divisorRate, '0') > 0
      ? divDec(amount, fx.divisorRate, 6)
      : mulDec(amount, fx.rate, 6);
  return asDb4Decimals ? normalizeCurrencyDb(raw, targetCurrency) : roundCurrency(raw, targetCurrency);
}

export async function captureFxSnapshot(
  tx: DbExecutor,
  clinicId: string,
  fromCurrency: string,
  toCurrency: string,
): Promise<CapturedFxSnapshot | null> {
  if (fromCurrency === toCurrency) {
    const [snap] = await tx
      .insert(fxRateSnapshots)
      .values({
        clinicId,
        fromCurrency,
        toCurrency,
        rate: '1.000000',
        source: 'identity_same_currency',
      })
      .returning();
    return {
      snapshotId: snap.id,
      rate: '1.000000',
      source: snap.source,
      operation: 'mul',
      divisorRate: null,
      displayRate: '1.000000',
      rateLabel: `1 ${fromCurrency} = 1 ${toCurrency}`,
    };
  }

  // Canonical USD-base conversion:
  // When converting into USD (e.g. SYP -> USD), always check active USD -> fromCurrency first
  // and divide by that canonical rate (150,000 / 15,000 = 10.00) instead of multiplying by truncated 0.000067.
  if (toCurrency === 'USD') {
    const [activeInverse] = await tx
      .select()
      .from(exchangeRates)
      .where(
        and(
          eq(exchangeRates.clinicId, clinicId),
          eq(exchangeRates.fromCurrency, 'USD'),
          eq(exchangeRates.toCurrency, fromCurrency),
          eq(exchangeRates.isActive, true),
        ),
      )
      .orderBy(desc(exchangeRates.effectiveAt))
      .limit(1);

    if (activeInverse && cmpDec(activeInverse.rate, '0') > 0) {
      const approxRate = divDec('1', activeInverse.rate, 6);
      const sourceTag = `usd_base:${activeInverse.rate}|${activeInverse.source}`;
      const [snap] = await tx
        .insert(fxRateSnapshots)
        .values({
          clinicId,
          fromCurrency,
          toCurrency,
          rate: approxRate,
          source: sourceTag,
        })
        .returning();

      return {
        snapshotId: snap.id,
        rate: approxRate,
        source: sourceTag,
        operation: 'div',
        divisorRate: activeInverse.rate,
        displayRate: activeInverse.rate,
        rateLabel: `1 USD = ${formatFxRateDisplay(activeInverse.rate)} ${fromCurrency}`,
      };
    }
  }

  const [activeRate] = await tx
    .select()
    .from(exchangeRates)
    .where(
      and(
        eq(exchangeRates.clinicId, clinicId),
        eq(exchangeRates.fromCurrency, fromCurrency),
        eq(exchangeRates.toCurrency, toCurrency),
        eq(exchangeRates.isActive, true),
      ),
    )
    .orderBy(desc(exchangeRates.effectiveAt))
    .limit(1);

  if (!activeRate) {
    return null;
  }

  const [snap] = await tx
    .insert(fxRateSnapshots)
    .values({
      clinicId,
      fromCurrency,
      toCurrency,
      rate: activeRate.rate,
      source: activeRate.source,
    })
    .returning();

  const rateLabel =
    fromCurrency === 'USD'
      ? `1 USD = ${formatFxRateDisplay(activeRate.rate)} ${toCurrency}`
      : `1 ${fromCurrency} = ${formatFxRateDisplay(activeRate.rate)} ${toCurrency}`;

  return {
    snapshotId: snap.id,
    rate: activeRate.rate,
    source: activeRate.source,
    operation: 'mul',
    divisorRate: null,
    displayRate: activeRate.rate,
    rateLabel,
  };
}

export async function reuseOrCaptureFxSnapshot(
  tx: DbExecutor,
  clinicId: string,
  existingSnapshotId: string | null | undefined,
  fromCurrency: string,
  toCurrency: string,
): Promise<CapturedFxSnapshot | null> {
  if (fromCurrency === toCurrency) {
    return captureFxSnapshot(tx, clinicId, fromCurrency, toCurrency);
  }
  if (existingSnapshotId) {
    const [existing] = await tx
      .select()
      .from(fxRateSnapshots)
      .where(and(eq(fxRateSnapshots.id, existingSnapshotId), eq(fxRateSnapshots.clinicId, clinicId)))
      .limit(1);
    if (existing && existing.fromCurrency === fromCurrency && existing.toCurrency === toCurrency) {
      const divisor = extractCanonicalDivisorFromSource(existing.source);
      if (divisor && cmpDec(divisor, '0') > 0) {
        return {
          snapshotId: existing.id,
          rate: existing.rate,
          source: existing.source,
          operation: 'div',
          divisorRate: divisor,
          displayRate: divisor,
          rateLabel: `1 USD = ${formatFxRateDisplay(divisor)} ${fromCurrency}`,
        };
      }
      // If existing snapshot was legacy without usd_base tag, prefer current active inverse if it exists
      // only when active canonical matches? No — if caller is goods receipt for a PO, check if inverse active rate matches rounded rate
      const [activeInverse] = await tx
        .select()
        .from(exchangeRates)
        .where(
          and(
            eq(exchangeRates.clinicId, clinicId),
            eq(exchangeRates.fromCurrency, toCurrency),
            eq(exchangeRates.toCurrency, fromCurrency),
            eq(exchangeRates.isActive, true),
          ),
        )
        .orderBy(desc(exchangeRates.effectiveAt))
        .limit(1);
      if (activeInverse && divDec('1', activeInverse.rate, 6) === existing.rate) {
        return {
          snapshotId: existing.id,
          rate: existing.rate,
          source: existing.source,
          operation: 'div',
          divisorRate: activeInverse.rate,
          displayRate: activeInverse.rate,
          rateLabel: `1 USD = ${formatFxRateDisplay(activeInverse.rate)} ${fromCurrency}`,
        };
      }
      return {
        snapshotId: existing.id,
        rate: existing.rate,
        source: existing.source,
        operation: 'mul',
        divisorRate: null,
        displayRate: existing.rate,
        rateLabel: `1 ${fromCurrency} = ${existing.rate} ${toCurrency}`,
      };
    }
  }
  return captureFxSnapshot(tx, clinicId, fromCurrency, toCurrency);
}

export function markExpiredLots(clinicId?: string): number {
  const d = new Date();
  const todayLocal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (clinicId) {
    const info = sqlite
      .prepare(
        `UPDATE lots
         SET status = 'expired'
         WHERE clinic_id = ?
           AND status = 'active'
           AND expiry_date < ?`,
      )
      .run(clinicId, todayLocal);
    return info.changes;
  }
  const info = sqlite
    .prepare(
      `UPDATE lots
       SET status = 'expired'
       WHERE status = 'active'
         AND expiry_date < ?`,
    )
    .run(todayLocal);
  return info.changes;
}

/**
 * Allocates inventory using FEFO (First Expired, First Out) inside the serialized SQLite write transaction.
 */
export async function allocateFefoAndConsume(
  tx: DbExecutor,
  params: {
    clinicId: string;
    branchId: string;
    executionId: string;
    materialId: string;
    quantityBase: string;
    actorUserId: string;
    allowExceptionalOverride?: boolean;
    overrideReason?: string;
  },
) {
  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // Automatically flag expired lots before computing valid FEFO allocations
  markExpiredLots(params.clinicId);

  const [material] = await tx
    .select()
    .from(materials)
    .where(and(eq(materials.id, params.materialId), eq(materials.clinicId, params.clinicId)))
    .limit(1);

  if (!material) {
    throw new Error(`Material not found: ${params.materialId}`);
  }

  const rows = sqlite
    .prepare(
      `SELECT id, lot_number, expiry_date, remaining_base_qty, unit_cost_original, currency_code, unit_cost_reporting, status
       FROM lots
       WHERE clinic_id = ?
         AND material_id = ?
         AND status = 'active'
       ORDER BY expiry_date ASC, created_at ASC`,
    )
    .all(params.clinicId, params.materialId) as Array<{
    id: string;
    lot_number: string;
    expiry_date: string;
    remaining_base_qty: string;
    unit_cost_original: string;
    currency_code: string;
    unit_cost_reporting: string;
    status: string;
  }>;

  const activePositiveRows = rows.filter((l) => cmpDec(l.remaining_base_qty, '0') > 0);

  const reservedRows = sqlite
    .prepare(
      `SELECT lot_id, quantity_base
       FROM stock_reservations
       WHERE clinic_id = ?
         AND material_id = ?
         AND status = 'reserved'
         AND execution_id <> ?`,
    )
    .all(params.clinicId, params.materialId, params.executionId) as Array<{
    lot_id: string;
    quantity_base: string;
  }>;

  const reservedByLot = new Map<string, string>();
  for (const r of reservedRows) {
    const prev = reservedByLot.get(r.lot_id) || '0';
    reservedByLot.set(r.lot_id, addDec(prev, r.quantity_base, 4));
  }

  const validLots = activePositiveRows.filter((l) => l.expiry_date >= todayStr);
  let remainingToConsume = params.quantityBase;
  const allocations: Array<{
    lotId: string;
    lotNumber: string;
    qty: string;
    unitCostOriginal: string;
    currencyCode: string;
    unitCostReporting: string;
    totalCostReporting: string;
  }> = [];

  for (const lot of validLots) {
    if (cmpDec(remainingToConsume, '0') <= 0) break;

    const reservedOther = reservedByLot.get(lot.id) || '0';
    const available = subDec(lot.remaining_base_qty, reservedOther, 4);
    if (cmpDec(available, '0') <= 0) continue;

    const take = cmpDec(available, remainingToConsume) >= 0 ? remainingToConsume : available;
    const newRemaining = subDec(lot.remaining_base_qty, take, 4);
    const newStatus = cmpDec(newRemaining, '0') === 0 ? 'depleted' : 'active';

    await tx
      .update(lots)
      .set({ remainingBaseQty: newRemaining, status: newStatus })
      .where(eq(lots.id, lot.id));

    const totalCostReporting = mulDec(take, lot.unit_cost_reporting, 4);
    const [movement] = await tx
      .insert(stockMovements)
      .values({
        clinicId: params.clinicId,
        branchId: params.branchId,
        materialId: params.materialId,
        lotId: lot.id,
        movementType: 'consumption',
        quantityBase: mulDec(take, '-1', 4),
        unitCostReporting: lot.unit_cost_reporting,
        totalCostReporting,
        referenceType: 'procedure_execution',
        referenceId: params.executionId,
        reason: 'FEFO procedure execution consumption',
        createdBy: params.actorUserId,
      })
      .returning();

    await tx.insert(materialConsumptions).values({
      clinicId: params.clinicId,
      executionId: params.executionId,
      materialId: params.materialId,
      lotId: lot.id,
      stockMovementId: movement.id,
      consumptionType: 'THERAPEUTIC',
      quantityBase: take,
      unitCostOriginal: lot.unit_cost_original,
      currencyCode: lot.currency_code,
      unitCostReporting: lot.unit_cost_reporting,
      totalCostReporting,
      isExceptionalOverride: false,
    });

    allocations.push({
      lotId: lot.id,
      lotNumber: lot.lot_number,
      qty: take,
      unitCostOriginal: lot.unit_cost_original,
      currencyCode: lot.currency_code,
      unitCostReporting: lot.unit_cost_reporting,
      totalCostReporting,
    });

    remainingToConsume = subDec(remainingToConsume, take, 4);
  }

  await tx
    .update(stockReservations)
    .set({ status: 'consumed' })
    .where(
      and(
        eq(stockReservations.clinicId, params.clinicId),
        eq(stockReservations.executionId, params.executionId),
        eq(stockReservations.materialId, params.materialId),
        eq(stockReservations.status, 'reserved'),
      ),
    );

  if (cmpDec(remainingToConsume, '0') > 0) {
    if (!params.allowExceptionalOverride || !params.overrideReason?.trim()) {
      throw new Error(
        `INSUFFICIENT_VALID_STOCK: المادة "${material.nameAr}" لا تملك رصيداً صالحاً كافياً (المتبقي المطلوب: ${remainingToConsume} ${material.baseUnitCode}). لا يُسمح بالخصم من دفعات منتهية الصلاحية.`,
      );
    }

    // Even with exceptional override, NEVER deduct from an expired lot!
    const fallbackRows = sqlite
      .prepare(
        `SELECT id, remaining_base_qty, unit_cost_original, currency_code, unit_cost_reporting
         FROM lots
         WHERE clinic_id = ?
           AND material_id = ?
           AND status = 'active'
           AND expiry_date >= ?
         ORDER BY expiry_date ASC, created_at ASC
         LIMIT 1`,
      )
      .all(params.clinicId, params.materialId, todayStr) as Array<{
      id: string;
      remaining_base_qty: string;
      unit_cost_original: string;
      currency_code: string;
      unit_cost_reporting: string;
    }>;
    const fallbackLotRaw = fallbackRows[0];

    if (!fallbackLotRaw) {
      throw new Error(
        `INSUFFICIENT_VALID_STOCK: لا توجد أي دفعة صالحة (غير منتهية الصلاحية) للمادة "${material.nameAr}". تم منع الصرف من الدفعات المنتهية.`,
      );
    }

    const fallbackLot = {
      id: fallbackLotRaw.id,
      remainingBaseQty: fallbackLotRaw.remaining_base_qty,
      unitCostOriginal: fallbackLotRaw.unit_cost_original,
      currencyCode: fallbackLotRaw.currency_code,
      unitCostReporting: fallbackLotRaw.unit_cost_reporting,
    };

    const newRem = subDec(fallbackLot.remainingBaseQty, remainingToConsume, 4);
    await tx.update(lots).set({ remainingBaseQty: newRem }).where(eq(lots.id, fallbackLot.id));

    const totalCostReporting = mulDec(remainingToConsume, fallbackLot.unitCostReporting, 4);
    const [movement] = await tx
      .insert(stockMovements)
      .values({
        clinicId: params.clinicId,
        branchId: params.branchId,
        materialId: params.materialId,
        lotId: fallbackLot.id,
        movementType: 'consumption',
        quantityBase: mulDec(remainingToConsume, '-1', 4),
        unitCostReporting: fallbackLot.unitCostReporting,
        totalCostReporting,
        referenceType: 'procedure_execution',
        referenceId: params.executionId,
        reason: `Exceptional override: ${params.overrideReason}`,
        createdBy: params.actorUserId,
      })
      .returning();

    await tx.insert(materialConsumptions).values({
      clinicId: params.clinicId,
      executionId: params.executionId,
      materialId: params.materialId,
      lotId: fallbackLot.id,
      stockMovementId: movement.id,
      consumptionType: 'THERAPEUTIC',
      quantityBase: remainingToConsume,
      unitCostOriginal: fallbackLot.unitCostOriginal,
      currencyCode: fallbackLot.currencyCode,
      unitCostReporting: fallbackLot.unitCostReporting,
      totalCostReporting,
      isExceptionalOverride: true,
      overrideReason: params.overrideReason,
    });
  }

  return allocations;
}

export async function computeExecutionCostSnapshot(
  tx: DbExecutor,
  clinicId: string,
  executionId: string,
) {
  const [exec] = await tx
    .select()
    .from(procedureExecutions)
    .where(and(eq(procedureExecutions.clinicId, clinicId), eq(procedureExecutions.id, executionId)))
    .limit(1);

  if (!exec) throw new Error('Execution not found');

  const consumptions = await tx
    .select()
    .from(materialConsumptions)
    .where(and(eq(materialConsumptions.clinicId, clinicId), eq(materialConsumptions.executionId, executionId)));

  const staffTimes = await tx
    .select()
    .from(executionStaffTimes)
    .where(and(eq(executionStaffTimes.clinicId, clinicId), eq(executionStaffTimes.executionId, executionId)));

  const extCases = await tx
    .select()
    .from(externalServiceCases)
    .where(and(eq(externalServiceCases.clinicId, clinicId), eq(externalServiceCases.executionId, executionId)));

  const materialsCost = normalizeCurrencyDb(sumDec(consumptions.map((c) => c.totalCostReporting), 4), 'USD');
  let rawLaborCost = sumDec(staffTimes.map((s) => s.totalLaborCost), 4);
  const incompleteReasons: string[] = [];

  if (staffTimes.length === 0) {
    const [dentist] = await tx.select().from(users).where(eq(users.id, exec.dentistId)).limit(1);
    if (dentist && cmpDec(dentist.hourlyRate, '0') > 0) {
      const hours = divDec(exec.durationMinutes, 60, 6);
      rawLaborCost = normalizeCurrencyDb(mulDec(dentist.hourlyRate, hours, 4), 'USD');
      await tx.insert(executionStaffTimes).values({
        clinicId,
        executionId,
        staffUserId: dentist.id,
        roleLabel: dentist.role,
        minutesWorked: exec.durationMinutes,
        hourlyRateSnapshot: dentist.hourlyRate,
        currencyCode: dentist.hourlyRateCurrency,
        totalLaborCost: rawLaborCost,
      });
    } else {
      incompleteReasons.push('Missing dentist hourly rate for labor cost');
    }
  }
  const laborCost = normalizeCurrencyDb(rawLaborCost, 'USD');

  const extFromCases = sumDec(extCases.map((e) => e.reportingCost), 4);
  const externalLabCost = normalizeCurrencyDb(
    cmpDec(extFromCases, '0') > 0 ? extFromCases : exec.externalLabCost,
    'USD',
  );

  let rawOverheadCost = exec.overheadCost;
  if (cmpDec(rawOverheadCost, '0') === 0) {
    const [policy] = await tx
      .select()
      .from(overheadPolicies)
      .where(and(eq(overheadPolicies.clinicId, clinicId), eq(overheadPolicies.isActive, true)))
      .limit(1);
    if (policy) {
      rawOverheadCost = normalizeCurrencyDb(
        policy.allocationBasis === 'per_hour'
          ? mulDec(policy.rateAmount, divDec(exec.durationMinutes, 60, 6), 4)
          : policy.rateAmount,
        'USD',
      );
      await tx
        .update(procedureExecutions)
        .set({ overheadCost: rawOverheadCost })
        .where(eq(procedureExecutions.id, executionId));
    }
  }
  const overheadCost = normalizeCurrencyDb(rawOverheadCost, 'USD');

  if (!exec.fxSnapshotId && exec.currencyCode !== 'USD') {
    incompleteReasons.push('INCOMPLETE_FX: Missing FX rate snapshot');
  }
  if (consumptions.some((c) => cmpDec(c.unitCostReporting, '0') <= 0)) {
    incompleteReasons.push('INCOMPLETE_COST: Missing lot unit cost');
  }

  // Unified Rounding Policy: round each component & revenue half-up to USD display precision (2 decimals)
  // BEFORE summing totalActualCost and subtracting profit so Displayed Price - Displayed Cost === Displayed Profit.
  const depreciationCost = normalizeCurrencyDb(exec.assetDepreciationCost, 'USD');
  const totalActualCost = sumDec(
    [materialsCost, laborCost, externalLabCost, overheadCost, depreciationCost],
    4,
  );

  const netRevenue = normalizeCurrencyDb(exec.reportingPrice, 'USD');
  const isIncomplete = incompleteReasons.length > 0;
  const profit = subDec(netRevenue, totalActualCost, 4);
  const marginPercent = isIncomplete ? null : calculateMarginPercent(profit, netRevenue);

  const [snapshot] = await tx
    .insert(costSnapshots)
    .values({
      clinicId,
      executionId,
      currencyCode: 'USD',
      materialsCost,
      laborCost,
      externalLabCost,
      overheadCost,
      depreciationCost,
      totalActualCost,
      netRevenue,
      profit,
      marginPercent,
      isIncomplete,
      incompleteReason: isIncomplete ? incompleteReasons.join('; ') : null,
    })
    .returning();

  return snapshot;
}

export function computeLotUnitCost(params: {
  lineTotal: string;
  allocatedExtraCost: string;
  lineDiscount: string;
  totalBaseUnits: string;
}): string {
  const numerator = subDec(addDec(params.lineTotal, params.allocatedExtraCost, 6), params.lineDiscount, 6);
  return divDec(numerator, params.totalBaseUnits, 6);
}

export async function reverseExecutionAllocation(
  tx: DbExecutor,
  params: {
    clinicId: string;
    executionId: string;
    actorUserId: string;
    actorEmail: string;
    reason: string;
  },
) {
  if (!params.reason?.trim()) {
    throw new Error('REVERSAL_REASON_REQUIRED: سبب العكس إلزامي للتدقيق المحاسبي والمخزني.');
  }

  const [exec] = await tx
    .select()
    .from(procedureExecutions)
    .where(and(eq(procedureExecutions.id, params.executionId), eq(procedureExecutions.clinicId, params.clinicId)))
    .limit(1);

  if (!exec) throw new Error('NOT_FOUND:Procedure execution not found');
  if (exec.status === 'invoiced') {
    throw new Error('ALREADY_INVOICED:لا يمكن عكس إجراء مفوتر مباشرة؛ يرجى إصدار إشعار دائن أولاً.');
  }
  if (exec.status !== 'approved') {
    throw new Error(`INVALID_STATE:يمكن عكس الإجراءات المعتمدة فقط (الحالة الحالية: ${exec.status}).`);
  }

  const consumptions = await tx
    .select()
    .from(materialConsumptions)
    .where(and(eq(materialConsumptions.clinicId, params.clinicId), eq(materialConsumptions.executionId, exec.id)));

  const restoredMovements = [];
  for (const cons of consumptions) {
    const lotRow = sqlite
      .prepare(`SELECT id, remaining_base_qty, status, unit_cost_reporting FROM lots WHERE id = ? AND clinic_id = ?`)
      .get(cons.lotId, params.clinicId) as
      | { id: string; remaining_base_qty: string; status: string; unit_cost_reporting: string }
      | undefined;
    if (!lotRow) continue;

    const restoredQty = addDec(lotRow.remaining_base_qty, cons.quantityBase, 4);
    await tx
      .update(lots)
      .set({
        remainingBaseQty: restoredQty,
        status: lotRow.status === 'depleted' ? 'active' : lotRow.status,
      })
      .where(eq(lots.id, lotRow.id));

    const [revMv] = await tx
      .insert(stockMovements)
      .values({
        clinicId: params.clinicId,
        branchId: exec.branchId,
        materialId: cons.materialId,
        lotId: cons.lotId,
        movementType: 'reversal',
        quantityBase: cons.quantityBase,
        unitCostReporting: cons.unitCostReporting,
        totalCostReporting: cons.totalCostReporting,
        referenceType: 'procedure_execution_reversal',
        referenceId: exec.id,
        reason: params.reason.trim(),
        createdBy: params.actorUserId,
      })
      .returning();

    restoredMovements.push(revMv);
  }

  await tx
    .update(stockReservations)
    .set({ status: 'released' })
    .where(
      and(
        eq(stockReservations.clinicId, params.clinicId),
        eq(stockReservations.executionId, exec.id),
        eq(stockReservations.status, 'reserved'),
      ),
    );

  const [updatedExec] = await tx
    .update(procedureExecutions)
    .set({ status: 'reversed' })
    .where(eq(procedureExecutions.id, exec.id))
    .returning();

  if (exec.planItemId) {
    await tx
      .update(treatmentPlanItems)
      .set({ status: 'planned' })
      .where(eq(treatmentPlanItems.id, exec.planItemId));
  }

  await recordAuditLog(tx, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
    action: 'PROCEDURE_EXECUTION_REVERSED',
    entityType: 'procedure_execution',
    entityId: exec.id,
    beforeState: exec,
    afterState: { execution: updatedExec, restoredMovementsCount: restoredMovements.length },
    reason: params.reason.trim(),
  });

  return { execution: updatedExec, restoredMovements, reversedCount: restoredMovements.length };
}
