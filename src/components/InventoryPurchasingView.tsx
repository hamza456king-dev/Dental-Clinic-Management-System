import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  PackageCheck,
  Plus,
  RotateCcw,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { addDec, cmpDec, divDec, formatDecimalString, formatFxRateDisplay, mulDec, roundCurrency } from '../lib/decimal.ts';
import type {
  ExchangeRate,
  InventoryValuationRow,
  Lang,
  Material,
  MaterialLot,
  MaterialUsageRow,
  PurchaseInvoice,
  StockMovement,
  Supplier,
} from '../types/clinic.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { formatStatusLabel, localizeApiError } from '../i18n/statusLabels.ts';
import { getLocalTodayDateStr } from '../lib/validation.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface InventoryPurchasingViewProps {
  lang: Lang;
  materials: Material[];
  lots: MaterialLot[];
  movements: StockMovement[];
  suppliers: Supplier[];
  purchaseInvoices: PurchaseInvoice[];
  inventoryValuation: InventoryValuationRow[];
  materialUsage: MaterialUsageRow[];
  totalInventoryValuationUSD: string;
  exchangeRates?: ExchangeRate[];
  onRefresh: () => Promise<void>;
}

export function InventoryPurchasingView({
  lang,
  materials,
  lots,
  movements,
  suppliers,
  purchaseInvoices,
  inventoryValuation,
  materialUsage,
  totalInventoryValuationUSD,
  exchangeRates = [],
  onRefresh,
}: InventoryPurchasingViewProps) {
  const [subTab, setSubTab] = useState<'lots' | 'purchasing' | 'movements'>('lots');

  // New material creation state
  const [showNewMaterial, setShowNewMaterial] = useState(false);
  const [matSku, setMatSku] = useState('');
  const [matNameAr, setMatNameAr] = useState('');
  const [matNameEn, setMatNameEn] = useState('');
  const [matCategory, setMatCategory] = useState('restorative');
  const [matUnit, setMatUnit] = useState('g');
  const [matMinStock, setMatMinStock] = useState('');

  // New supplier creation state
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [supNameAr, setSupNameAr] = useState('');
  const [supNameEn, setSupNameEn] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');

  // New purchase invoice state (zero fake defaults)
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [currencyCode, setCurrencyCode] = useState<'USD' | 'SYP'>('USD');
  const [materialId, setMaterialId] = useState('');
  const [packDescription, setPackDescription] = useState('');
  const [quantityPacks, setQuantityPacks] = useState('');
  const [baseUnitsPerPack, setBaseUnitsPerPack] = useState('');
  const [unitPricePerPack, setUnitPricePerPack] = useState('');
  const [shippingAndTax, setShippingAndTax] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  // Separated Partial Physical Return state
  const [returnLotId, setReturnLotId] = useState('');
  const [returnQty, setReturnQty] = useState('');
  const [returnReason, setReturnReason] = useState('');

  // Waste / Damage / Inventory Adjustment state
  const [adjLotId, setAdjLotId] = useState('');
  const [adjType, setAdjType] = useState<'waste' | 'damage' | 'adjustment_in' | 'adjustment_out'>('waste');
  const [adjQty, setAdjQty] = useState('');
  const [adjReason, setAdjReason] = useState('');

  const [confirmReceiptId, setConfirmReceiptId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeUsdSypRate =
    exchangeRates.find((r) => r.fromCurrency === 'USD' && r.toCurrency === 'SYP' && r.isActive)?.rate ?? null;

  let poPreview: {
    totalUnits: string;
    subtotalOriginal: string;
    extraOriginal: string;
    totalOriginal: string;
    totalUsd: string;
    unitUsd: string;
    unitUsdExactMatch: boolean;
  } | null = null;
  if (quantityPacks.trim() && baseUnitsPerPack.trim() && unitPricePerPack.trim()) {
    try {
      const q = quantityPacks.trim();
      const b = baseUnitsPerPack.trim();
      const p = unitPricePerPack.trim();
      const extra = shippingAndTax.trim() || '0';
      if (cmpDec(q, '0') > 0 && cmpDec(b, '0') > 0 && cmpDec(p, '0') >= 0 && cmpDec(extra, '0') >= 0) {
        const totalUnits = mulDec(q, b, 2);
        const subtotalOriginal = roundCurrency(mulDec(q, p, 4), currencyCode);
        const extraOriginal = roundCurrency(extra, currencyCode);
        const totalOriginal = roundCurrency(addDec(subtotalOriginal, extraOriginal, 4), currencyCode);
        let totalUsd = totalOriginal;
        if (currencyCode === 'SYP' && activeUsdSypRate && cmpDec(activeUsdSypRate, '0') > 0) {
          totalUsd = roundCurrency(divDec(totalOriginal, activeUsdSypRate, 4), 'USD');
        }
        const rawUnitUsd = divDec(totalUsd, totalUnits, 4);
        const unitUsd = roundCurrency(rawUnitUsd, 'USD');
        const unitUsdExactMatch = cmpDec(mulDec(unitUsd, totalUnits, 2), totalUsd) === 0;
        poPreview = {
          totalUnits,
          subtotalOriginal,
          extraOriginal,
          totalOriginal,
          totalUsd,
          unitUsd,
          unitUsdExactMatch,
        };
      }
    } catch {
      poPreview = null;
    }
  }

  const todayStr = getLocalTodayDateStr();
  const expiredLotsList = lots.filter(
    (l) => l.status === 'expired' || (l.expiryDate < todayStr && Number(l.remainingBaseQty) > 0),
  );

  const effectiveSupplierId =
    supplierId && suppliers.some((s) => s.id === supplierId) ? supplierId : (suppliers[0]?.id ?? '');
  const effectiveMaterialId =
    materialId && materials.some((m) => m.id === materialId) ? materialId : (materials[0]?.id ?? '');
  const effectiveReturnLotId =
    returnLotId && lots.some((l) => l.id === returnLotId) ? returnLotId : (lots[0]?.id ?? '');
  const effectiveAdjLotId =
    adjLotId && lots.some((l) => l.id === adjLotId) ? adjLotId : (lots[0]?.id ?? '');

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matSku.trim() || !matNameAr.trim() || !matUnit.trim()) {
      setMsg({ type: 'err', text: lang === 'ar' ? 'يرجى تعبئة رمز المادة (SKU) والاسم بالعربية والوحدة الأساسية.' : 'Please enter SKU, Arabic name, and base unit.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/v1/materials', {
        method: 'POST',
        body: JSON.stringify({
          sku: matSku.trim(),
          name: (matNameEn || matNameAr).trim(),
          nameAr: matNameAr.trim(),
          category: matCategory,
          baseUnitCode: matUnit.trim(),
          minStockLevel: matMinStock.trim() || '0',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: localizeApiError(data.error || 'Failed to create material', lang) });
      } else {
        setMatSku('');
        setMatNameAr('');
        setMatNameEn('');
        setMatMinStock('');
        setShowNewMaterial(false);
        setMsg({
          type: 'ok',
          text: lang === 'ar' ? 'تم تسجيل المادة في دليل المخزون بنجاح.' : 'Material registered in catalog.',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supNameAr.trim()) {
      setMsg({ type: 'err', text: lang === 'ar' ? 'يرجى إدخال اسم المورد بالعربية.' : 'Please enter supplier name.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/v1/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: (supNameEn || supNameAr).trim(),
          nameAr: supNameAr.trim(),
          phone: supPhone.trim() || undefined,
          email: supEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: localizeApiError(data.error || 'Failed to create supplier', lang) });
      } else {
        setSupNameAr('');
        setSupNameEn('');
        setSupPhone('');
        setSupEmail('');
        setShowNewSupplier(false);
        setMsg({
          type: 'ok',
          text: lang === 'ar' ? 'تم تسجيل المورد بنجاح.' : 'Supplier registered.',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !effectiveSupplierId ||
      !effectiveMaterialId ||
      !invoiceNumber.trim() ||
      !quantityPacks.trim() ||
      !baseUnitsPerPack.trim() ||
      !unitPricePerPack.trim() ||
      !lotNumber.trim() ||
      !expiryDate
    ) {
      setMsg({ type: 'err', text: lang === 'ar' ? 'يرجى تعبئة جميع حقول أمر الشراء والدفعة وتاريخ الصلاحية.' : 'Please fill all purchase invoice, lot, and expiry date fields.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/v1/purchase-invoices', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: effectiveSupplierId,
          invoiceNumber: invoiceNumber.trim(),
          invoiceDate: todayStr,
          currencyCode,
          shippingAndTax: shippingAndTax.trim() || '0',
          lines: [
            {
              materialId: effectiveMaterialId,
              packDescription: packDescription.trim() || (lang === 'ar' ? 'عبوة قياسية' : 'Standard Pack'),
              quantityPacks: quantityPacks.trim(),
              baseUnitsPerPack: baseUnitsPerPack.trim(),
              unitPricePerPack: unitPricePerPack.trim(),
              lotNumber: lotNumber.trim(),
              expiryDate,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: localizeApiError(data.error || 'Failed to create purchase invoice', lang) });
      } else {
        setMsg({
          type: 'ok',
          text:
            lang === 'ar'
              ? 'تم تسجيل فاتورة الشراء وإذن الاستلام كمسودة — لن تدخل الكمية للمخزون قبل اعتماد الاستلام.'
              : 'Purchase invoice & draft receipt created. Stock stays excluded until receipt approval.',
        });
        setInvoiceNumber('');
        setPackDescription('');
        setQuantityPacks('');
        setBaseUnitsPerPack('');
        setUnitPricePerPack('');
        setShippingAndTax('');
        setLotNumber('');
        setExpiryDate('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApproveReceipt = async () => {
    if (!confirmReceiptId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch(`/api/v1/goods-receipts/${confirmReceiptId}/approve`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: localizeApiError(data.error || 'Failed to approve receipt', lang) });
      } else {
        setMsg({
          type: 'ok',
          text: lang === 'ar' ? 'تم اعتماد الاستلام وإنشاء دفعة (Lot) مستقلة بتكلفة الوحدة الأساسية.' : 'Goods receipt approved and Lot created.',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
      setConfirmReceiptId(null);
    }
  };

  const handlePartialReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveReturnLotId || !returnQty.trim() || !returnReason.trim()) {
      setMsg({ type: 'err', text: lang === 'ar' ? 'يرجى اختيار الدفعة وإدخال الكمية وسبب المرتجع.' : 'Please select a lot and enter return quantity and reason.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/v1/stock-movements/return', {
        method: 'POST',
        body: JSON.stringify({
          lotId: effectiveReturnLotId,
          quantityBase: returnQty.trim(),
          reason: returnReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: localizeApiError(data.error || 'Partial return failed', lang) });
      } else {
        setReturnQty('');
        setReturnReason('');
        setMsg({
          type: 'ok',
          text: lang === 'ar' ? 'تم تسجيل المرتجع الجزئي إلى الدفعة الأصلية بنجاح.' : 'Partial physical return posted to original lot.',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAdjLotId || !adjQty.trim() || !adjReason.trim()) {
      setMsg({ type: 'err', text: lang === 'ar' ? 'يرجى اختيار الدفعة وإدخال الكمية وسبب الحركة المخزنية.' : 'Please select a lot and enter quantity and reason.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/v1/stock-movements/adjust', {
        method: 'POST',
        body: JSON.stringify({
          lotId: effectiveAdjLotId,
          movementType: adjType,
          quantityBase: adjQty.trim(),
          reason: adjReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: localizeApiError(data.error || 'Adjustment failed', lang) });
      } else {
        setAdjQty('');
        setAdjReason('');
        setMsg({ type: 'ok', text: lang === 'ar' ? 'تم تسجيل الحركة المخزنية الموثقة' : 'Stock adjustment posted' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const getMaterialName = (id: string) => {
    const m = materials.find((x) => x.id === id);
    return m ? (lang === 'ar' ? `${m.nameAr} (${m.baseUnitCode})` : `${m.name} (${m.baseUnitCode})`) : id;
  };
  const getSupplierName = (id: string) => {
    const s = suppliers.find((x) => x.id === id);
    return s ? (lang === 'ar' ? s.nameAr : s.name) : '—';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-auto max-w-full overflow-x-auto flex items-center gap-1 p-1 bg-white border border-[#DCEAF3] rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('lots')}
            className={`min-h-[44px] sm:min-h-[36px] shrink-0 px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              subTab === 'lots' ? 'bg-[#EBF6FD] text-[#1686D9]' : 'text-[#52677D] hover:text-[#142D4E]'
            }`}
          >
            {lang === 'ar' ? 'المواد والدفعات (FEFO)' : 'Materials & Lots (FEFO)'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('purchasing')}
            className={`min-h-[44px] sm:min-h-[36px] shrink-0 px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              subTab === 'purchasing' ? 'bg-[#EBF6FD] text-[#1686D9]' : 'text-[#52677D] hover:text-[#142D4E]'
            }`}
          >
            {lang === 'ar' ? 'المشتريات واعتماد الاستلام' : 'Purchasing & Receipts'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('movements')}
            className={`min-h-[44px] sm:min-h-[36px] shrink-0 px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              subTab === 'movements' ? 'bg-[#EBF6FD] text-[#1686D9]' : 'text-[#52677D] hover:text-[#142D4E]'
            }`}
          >
            {lang === 'ar' ? 'حركات المخزون والمرتجع والهدر' : 'Movements, Returns & Waste'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewMaterial((v) => !v)}
            className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC]"
          >
            <Plus className="h-3.5 w-3.5 text-[#1686D9]" />
            <span>{lang === 'ar' ? 'إضافة مادة' : 'New Material'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewSupplier((v) => !v)}
            className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC]"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#1686D9]" />
            <span>{lang === 'ar' ? 'إضافة مورد' : 'New Supplier'}</span>
          </button>
        </div>
      </div>

      {expiredLotsList.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/70 px-4 py-3 text-xs text-red-900 dark:text-red-200"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-red-800 dark:text-red-300">
              {lang === 'ar'
                ? `تنبيه حرج: يوجد ${expiredLotsList.length} دفعة منتهية الصلاحية`
                : `Critical Alert: ${expiredLotsList.length} Expired Inventory Lot(s)`}
            </div>
            <p className="text-red-800/90 dark:text-red-300/90">
              {lang === 'ar'
                ? 'تم استبعاد الدفعات المنتهية تلقائياً من الكمية المتاحة والتقييم المالي ومن خوارزمية الصرف (FEFO). يمنع النظام السحب منها حتى عند التجاوز اليدوي.'
                : 'Expired lots are automatically excluded from available quantity, inventory valuation, and FEFO consumption. Deductions are blocked even on manual override.'}
            </p>
          </div>
        </div>
      )}

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {showNewMaterial && (
        <form noValidate onSubmit={handleCreateMaterial} className="rounded-xl border border-[#BFE3F8] bg-[#EBF6FD]/50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#142D4E]">
              {lang === 'ar' ? 'تعريف مادة مخزنية جديدة' : 'Register New Inventory Material'}
            </h3>
            <button type="button" onClick={() => setShowNewMaterial(false)} className="text-xs text-[#52677D] hover:text-[#142D4E]">
              {t(lang, 'cancel')}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={matSku}
              onChange={(e) => setMatSku(e.target.value)}
              placeholder={lang === 'ar' ? 'رمز SKU (مثال: COMP-A2)' : 'SKU (e.g. COMP-A2)'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              required
              value={matNameAr}
              onChange={(e) => setMatNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم المادة بالعربية *' : 'Arabic Name *'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={matNameEn}
              onChange={(e) => setMatNameEn(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم بالإنجليزية (اختياري)' : 'English Name (optional)'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select value={matCategory} onChange={(e) => setMatCategory(e.target.value)} className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs">
              <option value="restorative">{lang === 'ar' ? 'حشوات وترميم' : 'Restorative'}</option>
              <option value="anesthesia">{lang === 'ar' ? 'تخدير' : 'Anesthesia'}</option>
              <option value="endodontic">{lang === 'ar' ? 'علاج جذور' : 'Endodontic'}</option>
              <option value="consumable">{lang === 'ar' ? 'مستهلكات' : 'Consumable'}</option>
            </select>
            <input
              type="text"
              required
              value={matUnit}
              onChange={(e) => setMatUnit(e.target.value)}
              placeholder={lang === 'ar' ? 'الوحدة الأساسية (g / ml / pc)' : 'Base Unit (g / ml / pc)'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono"
            />
            <input
              type="text"
              value={matMinStock}
              onChange={(e) => setMatMinStock(e.target.value)}
              placeholder={lang === 'ar' ? 'حد التنبيه الأدنى (مثال: 5)' : 'Min Stock Level (e.g. 5)'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !matSku.trim() || !matNameAr.trim() || !matUnit.trim()}
            className="rounded-lg bg-[#1686D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
          >
            {lang === 'ar' ? 'حفظ المادة' : 'Save Material'}
          </button>
        </form>
      )}

      {showNewSupplier && (
        <form noValidate onSubmit={handleCreateSupplier} className="rounded-xl border border-[#BFE3F8] bg-[#EBF6FD]/50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#142D4E]">
              {lang === 'ar' ? 'إضافة مورد جديد' : 'Register New Supplier'}
            </h3>
            <button type="button" onClick={() => setShowNewSupplier(false)} className="text-xs text-[#52677D] hover:text-[#142D4E]">
              {t(lang, 'cancel')}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={supNameAr}
              onChange={(e) => setSupNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم المورد بالعربية *' : 'Arabic Name *'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={supNameEn}
              onChange={(e) => setSupNameEn(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم بالإنجليزية (اختياري)' : 'English Name'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder={lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono"
            />
            <input
              type="email"
              value={supEmail}
              onChange={(e) => setSupEmail(e.target.value)}
              placeholder={lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
              className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !supNameAr.trim()}
            className="rounded-lg bg-[#1686D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
          >
            {lang === 'ar' ? 'حفظ المورد' : 'Save Supplier'}
          </button>
        </form>
      )}

      {subTab === 'lots' && (
        <div className="space-y-6">
          {/* Inventory Valuation KPI strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs font-medium text-[#52677D]">{t(lang, 'inventoryValuation')}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1686D9]">
                {formatMoney(totalInventoryValuationUSD, 'USD')}
              </div>
            </div>
            <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs font-medium text-[#52677D]">
                {lang === 'ar' ? 'المواد المسجلة / الدفعات النشطة' : 'Catalog Materials / Active Lots'}
              </div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#142D4E]">
                {materials.length} / {lots.filter((l) => l.status === 'active').length}
              </div>
            </div>
            <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs font-medium text-[#52677D]">{t(lang, 'inventoryAlerts')}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
                {materials.filter((m) => m.isLowStock || m.expiredCount > 0 || m.expiringSoonCount > 0).length}
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-[#DCEAF3]">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'أرصدة المواد الصالحة والتقييم المالي' : 'Valid Stock Balances & Financial Valuation'}
              </h2>
            </div>
            {materials.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar'
                  ? 'لا توجد مواد مسجلة بعد. أضف أول مادة عبر زر "إضافة مادة" ثم سجل فاتورة الشراء.'
                  : 'No materials registered yet. Click "New Material" to add your first stock item.'}
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards (<768px) */}
                <div className="md:hidden divide-y divide-[#DCEAF3]">
                  {materials.map((m) => {
                    const valRow = inventoryValuation.find((v) => v.materialId === m.id);
                    return (
                      <div key={m.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#142D4E]">{lang === 'ar' ? m.nameAr : m.name}</div>
                            <div className="text-xs font-mono text-[#52677D] mt-0.5">{m.sku} · {m.baseUnitCode}</div>
                          </div>
                          {m.isLowStock ? (
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-amber-700">
                              <AlertCircle className="h-3.5 w-3.5" />
                              {t(lang, 'lowStock')}
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {lang === 'ar' ? 'متوفر' : 'Nominal'}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F1F8FC] p-2.5 text-xs">
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'الصالح' : 'Valid'}</div>
                            <div className="font-mono font-semibold text-[#142D4E] tabular-nums">{formatDecimalString(m.availableValidQty, 2)}</div>
                          </div>
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'الأدنى' : 'Min'}</div>
                            <div className="font-mono text-[#52677D] tabular-nums">{formatDecimalString(m.minStockLevel, 2)}</div>
                          </div>
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'القيمة' : 'Value'}</div>
                            <div className="font-mono font-semibold text-[#1686D9] tabular-nums">{formatMoney(valRow?.valuationUSD ?? '0.00', 'USD')}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop/Tablet Table (>=768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[660px] text-sm">
                    <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                      <tr>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">SKU</th>
                        <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المادة' : 'Material'}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'الوحدة الأساسية' : 'Base Unit'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'الرصيد الصالح' : 'Valid Qty'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'حد التنبيه' : 'Min Level'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{t(lang, 'inventoryValuation')}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCEAF3]">
                      {materials.map((m) => {
                        const valRow = inventoryValuation.find((v) => v.materialId === m.id);
                        return (
                          <tr key={m.id} className="hover:bg-[#F1F8FC]/60">
                            <td className="py-3 px-4 font-mono text-xs text-[#52677D] whitespace-nowrap">{m.sku}</td>
                            <td className="py-3 px-4 font-medium text-[#142D4E] min-w-[150px]">{lang === 'ar' ? m.nameAr : m.name}</td>
                            <td className="py-3 px-4 font-mono text-xs text-[#52677D] whitespace-nowrap">{m.baseUnitCode}</td>
                            <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#142D4E] whitespace-nowrap">
                              {formatDecimalString(m.availableValidQty, 2)}
                            </td>
                            <td className="py-3 px-4 text-end font-mono tabular-nums text-[#52677D] whitespace-nowrap">
                              {formatDecimalString(m.minStockLevel, 2)}
                            </td>
                            <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#1686D9] whitespace-nowrap">
                              {formatMoney(valRow?.valuationUSD ?? '0.00', 'USD')}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {m.isLowStock ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                                  <AlertCircle className="h-3.5 w-3.5" />
                                  {t(lang, 'lowStock')}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {lang === 'ar' ? 'متوفر' : 'Nominal'}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-[#DCEAF3]">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar'
                  ? 'الدفعات النشطة مرتبة حسب FEFO وتتبع الموردين'
                  : 'Lots Ordered by FEFO & Supplier Traceability'}
              </h2>
            </div>
            {lots.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar'
                  ? 'لا توجد دفعات (Lots) مستلمة بعد. يتم إنشاء الدفعات عند اعتماد إذن الاستلام.'
                  : 'No inventory lots received yet. Lots are generated upon goods receipt approval.'}
              </div>
            ) : (
              <>
                {/* Mobile Stacked Cards (<768px) */}
                <div className="md:hidden divide-y divide-[#DCEAF3]">
                  {lots.map((l) => {
                    const isExpired = l.expiryDate < todayStr;
                    return (
                      <div key={l.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#142D4E]">{getMaterialName(l.materialId)}</div>
                            <div className="font-mono text-xs text-[#52677D] mt-0.5">{l.lotNumber}</div>
                          </div>
                          {isExpired ? (
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-red-700">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              {t(lang, 'expired')}
                            </span>
                          ) : (
                            <span className="text-xs shrink-0 font-medium text-[#52677D]">{formatStatusLabel(l.status, lang)}</span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F1F8FC] p-2.5 text-xs">
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'تاريخ الانتهاء' : 'Expiry'}</div>
                            <div className="font-mono tabular-nums font-medium text-[#142D4E]">{l.expiryDate}</div>
                          </div>
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'المتبقي / الأولي' : 'Rem / Init'}</div>
                            <div className="font-mono tabular-nums font-semibold text-[#142D4E]">
                              {formatDecimalString(l.remainingBaseQty, 2)} / {formatDecimalString(l.initialBaseQty, 2)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'التكلفة/وحدة' : 'Unit Cost'}</div>
                            <div className="font-mono tabular-nums text-[#142D4E]">
                              {formatMoney(l.unitCostReporting, 'USD')}
                              <span className="text-[11px] text-[#52677D] ms-1">
                                ({lang === 'ar' ? 'الإجمالي:' : 'Total:'} {formatMoney(mulDec(l.remainingBaseQty, l.unitCostReporting, 2), 'USD')})
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="text-[#52677D]">{lang === 'ar' ? 'المورد' : 'Supplier'}</div>
                            <div className="text-[#142D4E] truncate">{l.supplierId ? getSupplierName(l.supplierId) : '—'}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop/Tablet Table (>=768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[780px] text-sm">
                    <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                      <tr>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'رقم الدفعة' : 'Lot #'}</th>
                        <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المادة' : 'Material'}</th>
                        <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المورد / الشراء' : 'Supplier / Purchase'}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'معامل التحويل' : 'Conversion'}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'تاريخ الانتهاء' : 'Expiry'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'المتبقي / الأولي' : 'Remaining / Init'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'تكلفة الوحدة (USD)' : 'Unit Cost (USD)'}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCEAF3]">
                      {lots.map((l) => {
                        const isExpired = l.expiryDate < todayStr;
                        const lotTotalUsd = mulDec(l.remainingBaseQty, l.unitCostReporting, 2);
                        const roundedUnitTimesInit = mulDec(roundCurrency(l.unitCostReporting, 'USD'), l.initialBaseQty, 2);
                        const exactInitUsd = mulDec(l.unitCostReporting, l.initialBaseQty, 2);
                        const unitHasSubCent = cmpDec(roundedUnitTimesInit, exactInitUsd) !== 0;
                        return (
                          <tr key={l.id} className="hover:bg-[#F1F8FC]/60">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-[#142D4E] whitespace-nowrap">{l.lotNumber}</td>
                            <td className="py-3 px-4 text-[#142D4E] min-w-[140px]">{getMaterialName(l.materialId)}</td>
                            <td className="py-3 px-4 text-xs text-[#52677D] min-w-[120px]">
                              <div>{l.supplierId ? getSupplierName(l.supplierId) : '—'}</div>
                              {l.purchaseDate && <div className="font-mono text-[11px]">{l.purchaseDate}</div>}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#52677D] font-mono whitespace-nowrap">
                              {l.purchaseUnit ? `${l.purchaseUnit} × ${formatDecimalString(l.conversionFactor ?? '1', 2)}` : '—'}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#142D4E] whitespace-nowrap">{l.expiryDate}</td>
                            <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E] whitespace-nowrap">
                              {formatDecimalString(l.remainingBaseQty, 2)} / {formatDecimalString(l.initialBaseQty, 2)}
                            </td>
                            <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E] whitespace-nowrap">
                              <div>
                                {unitHasSubCent
                                  ? `$${divDec(exactInitUsd, l.initialBaseQty, 4)}`
                                  : formatMoney(l.unitCostReporting, 'USD')}
                              </div>
                              <div className="text-[11px] text-[#52677D]">
                                {lang === 'ar' ? 'الإجمالي:' : 'Total:'} {formatMoney(lotTotalUsd, 'USD')}
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isExpired ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                                  <ShieldAlert className="h-3.5 w-3.5" />
                                  {t(lang, 'expired')}
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-[#52677D]">{formatStatusLabel(l.status, lang)}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {materialUsage.length > 0 && (
            <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
              <div className="px-4 sm:px-6 py-4 border-b border-[#DCEAF3]">
                <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'usageByApprovedProcedures')}</h2>
              </div>
              <div className="md:hidden divide-y divide-[#DCEAF3]">
                {materialUsage.map((row) => (
                  <div key={row.materialId} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-[#142D4E]">
                        {lang === 'ar' ? row.nameAr : row.name} ({row.baseUnitCode})
                      </div>
                      <div className="text-xs text-[#52677D] mt-0.5 font-mono">
                        {row.executionCount} {lang === 'ar' ? 'إجراء' : 'exec.'} · {formatDecimalString(row.totalQuantityBase, 2)} {row.baseUnitCode}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-sm font-semibold text-[#1686D9] shrink-0">
                      {formatMoney(row.totalCostUSD, 'USD')}
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                    <tr>
                      <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المادة' : 'Material'}</th>
                      <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'عدد الإجراءات' : 'Executions'}</th>
                      <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'الكمية المستهلكة' : 'Consumed Qty'}</th>
                      <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'إجمالي التكلفة (USD)' : 'Total Cost (USD)'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCEAF3]">
                    {materialUsage.map((row) => (
                      <tr key={row.materialId} className="hover:bg-[#F1F8FC]/60">
                        <td className="py-3 px-4 font-medium text-[#142D4E]">
                          {lang === 'ar' ? row.nameAr : row.name} ({row.baseUnitCode})
                        </td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums text-[#52677D] whitespace-nowrap">{row.executionCount}</td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E] whitespace-nowrap">
                          {formatDecimalString(row.totalQuantityBase, 2)} {row.baseUnitCode}
                        </td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#1686D9] whitespace-nowrap">
                          {formatMoney(row.totalCostUSD, 'USD')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {subTab === 'purchasing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form noValidate onSubmit={handleCreatePO} className="lg:col-span-5 rounded-xl border border-[#DCEAF3] bg-white p-6 space-y-3 h-fit">
            <div className="flex items-center gap-2 mb-2">
              <Plus className="h-4 w-4 text-[#1686D9]" />
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'تسجيل فاتورة شراء جديدة' : 'New Purchase Invoice'}
              </h2>
            </div>

            {(suppliers.length === 0 || materials.length === 0) && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {lang === 'ar'
                  ? 'أضف مورداً ومادة واحدة على الأقل قبل تسجيل فاتورة شراء.'
                  : 'Register at least one supplier and one material before creating a purchase invoice.'}
              </div>
            )}

            <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'المورد' : 'Supplier'}</label>
                <select value={effectiveSupplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs">
                  {suppliers.length === 0 ? (
                    <option value="">{lang === 'ar' ? 'لا يوجد موردون' : 'No suppliers'}</option>
                  ) : (
                    suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{lang === 'ar' ? s.nameAr : s.name}</option>
                    ))
                  )}
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'رقم الفاتورة' : 'Invoice #'}</label>
                <input
                  type="text"
                  required
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="PI-001"
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'المادة' : 'Material'}</label>
              <select value={effectiveMaterialId} onChange={(e) => setMaterialId(e.target.value)} className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs">
                {materials.length === 0 ? (
                  <option value="">{lang === 'ar' ? 'لا توجد مواد' : 'No materials'}</option>
                ) : (
                  materials.map((m) => (
                    <option key={m.id} value={m.id}>{lang === 'ar' ? m.nameAr : m.name} ({m.baseUnitCode})</option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'عدد العبوات' : 'Packs'}</label>
                <input
                  type="text"
                  required
                  value={quantityPacks}
                  onChange={(e) => setQuantityPacks(e.target.value)}
                  placeholder="0"
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'وحدات/عبوة' : 'Units/Pack'}</label>
                <input
                  type="text"
                  required
                  value={baseUnitsPerPack}
                  onChange={(e) => setBaseUnitsPerPack(e.target.value)}
                  placeholder="0"
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'سعر العبوة' : 'Pack Price'}</label>
                <input
                  type="text"
                  required
                  value={unitPricePerPack}
                  onChange={(e) => setUnitPricePerPack(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'العملة' : 'Currency'}</label>
                <select value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value as 'USD' | 'SYP')} className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono">
                  <option value="USD">USD</option>
                  <option value="SYP">SYP</option>
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'شحن/ضرائب' : 'Extra Cost'}</label>
                <input
                  type="text"
                  value={shippingAndTax}
                  onChange={(e) => setShippingAndTax(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'وصف العبوة' : 'Pack Label'}</label>
                <input
                  type="text"
                  value={packDescription}
                  onChange={(e) => setPackDescription(e.target.value)}
                  placeholder={lang === 'ar' ? 'علبة / سرنج' : 'Box / Syringe'}
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'رقم الدفعة Lot' : 'Lot #'}</label>
                <input
                  type="text"
                  required
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="LOT-001"
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date'}</label>
                <input
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            {poPreview && (
              <div className="rounded-lg border border-[#BFE3F8] bg-[#F1F8FC] p-3 text-xs space-y-1 font-mono tabular-nums">
                <div className="flex items-center justify-between text-[#142D4E]">
                  <span>{lang === 'ar' ? 'الإجمالي الأصلي:' : 'Original Total:'}</span>
                  <span className="font-semibold">{formatMoney(poPreview.totalOriginal, currencyCode)}</span>
                </div>
                {currencyCode === 'SYP' && activeUsdSypRate && (
                  <div className="flex items-center justify-between text-[#52677D]">
                    <span>{lang === 'ar' ? 'سعر الصرف المطبق:' : 'Applied FX Rate:'}</span>
                    <span>1 USD = {formatFxRateDisplay(activeUsdSypRate)} SYP</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[#1686D9] font-semibold">
                  <span>{lang === 'ar' ? 'المعادل بالدولار:' : 'USD Equivalent:'}</span>
                  <span>{formatMoney(poPreview.totalUsd, 'USD')}</span>
                </div>
                <div className="flex items-center justify-between text-[#52677D] text-[11px]">
                  <span>{lang === 'ar' ? 'متوسط تكلفة الوحدة:' : 'Unit Cost Basis:'}</span>
                  <span>
                    {poPreview.unitUsdExactMatch
                      ? `${formatMoney(poPreview.unitUsd, 'USD')} × ${poPreview.totalUnits} = ${formatMoney(poPreview.totalUsd, 'USD')}`
                      : `${formatMoney(poPreview.totalUsd, 'USD')} ÷ ${poPreview.totalUnits} ≈ $${divDec(poPreview.totalUsd, poPreview.totalUnits, 4)}`}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !effectiveSupplierId || !effectiveMaterialId}
              className="w-full rounded-lg bg-[#1686D9] py-2.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
            >
              {lang === 'ar' ? 'حفظ فاتورة الشراء (إنشاء مسودة استلام)' : 'Save Purchase Invoice'}
            </button>
          </form>

          <section className="lg:col-span-7 rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DCEAF3]">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'فواتير الشراء وبوابة اعتماد الاستلام' : 'Purchase Invoices & Goods Receipt Gate'}
              </h2>
            </div>
            {purchaseInvoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar' ? 'لا توجد فواتير شراء مسجلة بعد.' : 'No purchase invoices recorded yet.'}
              </div>
            ) : (
              <div className="divide-y divide-[#DCEAF3]">
                {purchaseInvoices.map((po) => {
                  const totalUnits = po.lines.reduce((acc, l) => addDec(acc, l.totalBaseUnits, 2), '0.00');
                  const hasUnits = cmpDec(totalUnits, '0') > 0;
                  const exactUnitUsd = hasUnits ? divDec(po.reportingTotal, totalUnits, 4) : '0.0000';
                  const unitRounded2 = roundCurrency(exactUnitUsd, 'USD');
                  const unitExact = hasUnits && cmpDec(mulDec(unitRounded2, totalUnits, 2), roundCurrency(po.reportingTotal, 'USD')) === 0;
                  return (
                  <div key={po.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#142D4E]">{po.invoiceNumber}</span>
                        <span className="text-xs text-[#52677D]">· {getSupplierName(po.supplierId)}</span>
                      </div>
                      <div className="text-xs text-[#52677D] mt-1 font-mono tabular-nums">
                        {po.invoiceDate} · {formatMoney(po.totalAmount, po.currencyCode)} → {formatMoney(po.reportingTotal, 'USD')}
                        {po.currencyCode !== 'USD' && po.fxRateLabel ? ` (${po.fxRateLabel})` : ''}
                      </div>
                      {hasUnits && (
                        <div className="text-[11px] text-[#52677D] mt-0.5 font-mono tabular-nums">
                          {unitExact
                            ? `${formatDecimalString(totalUnits, 2)} ${lang === 'ar' ? 'وحدة' : 'units'} × ${formatMoney(unitRounded2, 'USD')} = ${formatMoney(po.reportingTotal, 'USD')}`
                            : `${formatMoney(po.reportingTotal, 'USD')} ÷ ${formatDecimalString(totalUnits, 2)} = $${formatDecimalString(exactUnitUsd, 4, true)}/${lang === 'ar' ? 'وحدة' : 'unit'}`}
                        </div>
                      )}
                    </div>
                    <div>
                      {po.receipt && po.receipt.status === 'draft' ? (
                        <button
                          type="button"
                          onClick={() => setConfirmReceiptId(po.receipt!.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1686D9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8]"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'اعتماد الاستلام وإدخال الدفعة' : 'Approve Goods Receipt'}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'مستلم ومعتمد' : 'Received'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'movements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Separated Return vs Waste / Damage / Adjustment workflows */}
          <div className="lg:col-span-5 space-y-6">
            {/* 1. Partial Physical Return to Lot (Dedicated endpoint /stock-movements/return) */}
            <form noValidate onSubmit={handlePartialReturn} className="rounded-xl border border-[#BFE3F8] bg-white p-6 space-y-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-[#1686D9]" />
                <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'partialReturn')}</h2>
              </div>
              <p className="text-xs text-[#52677D]">
                {lang === 'ar'
                  ? 'يعيد الكمية غير المستعملة إلى رصيد الدفعة الأصلية دون تجاوز الكمية المستلمة مبدئياً (مفصول تماماً عن الهدر والتسوية).'
                  : 'Returns unused physical stock back into its original Lot capped at initial received quantity.'}
              </p>
              <select
                value={effectiveReturnLotId}
                onChange={(e) => setReturnLotId(e.target.value)}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
              >
                {lots.length === 0 ? (
                  <option value="">{lang === 'ar' ? 'لا توجد دفعات متاحة' : 'No lots available'}</option>
                ) : (
                  lots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lotNumber} — {getMaterialName(l.materialId)} ({formatDecimalString(l.remainingBaseQty, 2)} / {formatDecimalString(l.initialBaseQty, 2)})
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                required
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
                placeholder={lang === 'ar' ? 'الكمية المرتجعة بالوحدة الأساسية (0.00)' : 'Returned base qty (0.00)'}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm font-mono"
              />
              <input
                type="text"
                required
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder={lang === 'ar' ? 'سبب المرتجع الإلزامي...' : 'Mandatory return reason...'}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !effectiveReturnLotId || !returnQty.trim() || !returnReason.trim()}
                className="w-full rounded-lg bg-[#1686D9] py-2.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
              >
                {t(lang, 'partialReturn')}
              </button>
            </form>

            {/* 2. Waste / Damage / Count Adjustment (Dedicated endpoint /stock-movements/adjust) */}
            <form noValidate onSubmit={handleAdjustment} className="rounded-xl border border-[#DCEAF3] bg-white p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'تسجيل هدر / تلف / تسوية جرد' : 'Record Waste / Damage / Adjustment'}
              </h2>
              <select
                value={effectiveAdjLotId}
                onChange={(e) => setAdjLotId(e.target.value)}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
              >
                {lots.length === 0 ? (
                  <option value="">{lang === 'ar' ? 'لا توجد دفعات متاحة' : 'No lots available'}</option>
                ) : (
                  lots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.lotNumber} — {getMaterialName(l.materialId)} ({formatDecimalString(l.remainingBaseQty, 2)})
                    </option>
                  ))
                )}
              </select>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as typeof adjType)}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
              >
                <option value="waste">{t(lang, 'wasteMovement')}</option>
                <option value="damage">{t(lang, 'damageMovement')}</option>
                <option value="adjustment_out">{lang === 'ar' ? 'تسوية عجز جرد' : 'Count Deficit'}</option>
                <option value="adjustment_in">{lang === 'ar' ? 'تسوية فائض جرد' : 'Count Surplus'}</option>
              </select>
              <input
                type="text"
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                placeholder={lang === 'ar' ? 'الكمية بالوحدة الأساسية (0.00)' : 'Quantity (0.00)'}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm font-mono"
              />
              <input
                type="text"
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder={lang === 'ar' ? 'السبب الإلزامي...' : 'Mandatory reason...'}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !effectiveAdjLotId || !adjQty.trim() || !adjReason.trim()}
                className="w-full rounded-lg bg-[#142D4E] py-2.5 text-xs font-semibold text-white hover:bg-[#0D213B] disabled:opacity-50"
              >
                {t(lang, 'save')}
              </button>
            </form>
          </div>

          <section className="lg:col-span-7 rounded-xl border border-[#DCEAF3] bg-white overflow-hidden h-fit min-w-0">
            <div className="px-4 sm:px-6 py-4 border-b border-[#DCEAF3]">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'سجل الحركات المخزنية (غير قابل للحذف)' : 'Immutable Stock Movements'}
              </h2>
            </div>
            {movements.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar' ? 'لا توجد حركات مخزنية مسجلة حتى الآن.' : 'No stock movements recorded yet.'}
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-[#DCEAF3]">
                  {movements.map((mv) => (
                    <div key={mv.id} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-medium text-sm text-[#142D4E]">{getMaterialName(mv.materialId)}</div>
                        <span className="font-mono text-xs text-[#1686D9] shrink-0">{formatMoney(mv.totalCostReporting)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#52677D]">
                        <span className="font-mono">{mv.movementType}</span>
                        <span className="font-mono font-semibold text-[#142D4E]">{formatDecimalString(mv.quantityBase, 2)}</span>
                      </div>
                      {mv.reason && <div className="text-xs text-[#52677D]">{mv.reason}</div>}
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[580px] text-sm">
                    <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                      <tr>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'النوع' : 'Type'}</th>
                        <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المادة' : 'Material'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'الكمية' : 'Qty'}</th>
                        <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'التكلفة USD' : 'Total USD'}</th>
                        <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'السبب' : 'Reason'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCEAF3]">
                      {movements.map((mv) => (
                        <tr key={mv.id} className="hover:bg-[#F1F8FC]/60">
                          <td className="py-3 px-4 font-mono text-xs text-[#142D4E] whitespace-nowrap">{mv.movementType}</td>
                          <td className="py-3 px-4 text-[#142D4E] min-w-[140px]">{getMaterialName(mv.materialId)}</td>
                          <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#142D4E] whitespace-nowrap">
                            {formatDecimalString(mv.quantityBase, 2)}
                          </td>
                          <td className="py-3 px-4 text-end font-mono tabular-nums text-[#52677D] whitespace-nowrap">
                            {formatMoney(mv.totalCostReporting)}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#52677D] min-w-[140px]">{mv.reason || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmReceiptId)}
        lang={lang}
        busy={busy}
        title={lang === 'ar' ? 'تأكيد اعتماد استلام البضاعة' : 'Approve Goods Receipt'}
        description={
          lang === 'ar'
            ? 'عند الاعتماد سيتم إنشاء دفعة (Lot) مستقلة وحساب تكلفة الوحدة الأساسية من إجمالي الفاتورة والتكاليف الإضافية ولقطة سعر الصرف.'
            : 'Approving creates independent inventory Lots with base-unit acquisition cost and locks the FX rate snapshot.'
        }
        onConfirm={handleApproveReceipt}
        onCancel={() => setConfirmReceiptId(null)}
      />
    </div>
  );
}
