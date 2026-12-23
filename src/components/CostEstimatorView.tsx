import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  GitCompare,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, apiJson } from '../lib/api.ts';
import {
  calculateCostEstimate,
  generateDefaultEstimateLines,
  inferToothAnatomy,
  type CrownType,
  type EstimateCalculationResult,
  type EstimateLineInput,
  type EstimateSection,
  type EstimatorSettingsDTO,
  type FillingSurfaces,
  type OverheadMode,
  type PriceBookCategory,
  type PriceBookItemDTO,
  type SealerType,
} from '../lib/costEstimator.ts';
import { formatMoney } from '../i18n/translations.ts';
import { formatLocalDateTime, formatStatusLabel, localizeApiError } from '../i18n/statusLabels.ts';
import { divDec, isFiniteDecimalOrZero } from './costEstimatorHelpers.ts';
import { comparePatientFileNumber } from '../lib/validation.ts';
import type { Lang, Patient, ProcedureExecution } from '../types/clinic.ts';

interface SavedEstimateHeader {
  id: string;
  estimateNumber: string;
  title: string;
  patientId: string | null;
  toothNumber: string;
  canalsCount: number;
  sealerType: string;
  fillingSurfaces: string;
  crownType: string;
  currencyCode: string;
  directMaterialsCost: string;
  labCost: string;
  consumablesCost: string;
  chairStaffCost: string;
  overheadCost: string;
  totalEstimatedCost: string;
  estimatedCostLow: string;
  estimatedCostHigh: string;
  approvedPatientPrice: string;
  netPatientTotal: string;
  estimatedProfit: string;
  estimatedMarginPct: string;
  priceBookSnapshotAt: string;
  createdAt: string;
  assumptions: string[];
  items: Array<{
    id: string;
    nameAr: string;
    name: string;
    section: string;
    unit: string;
    quantity: string;
    unitCost: string;
    lineTotal: string;
    isManualOverride: boolean;
  }>;
}

interface PatientPrintQuote {
  estimateNumber: string;
  title: string;
  toothNumber: string;
  currencyCode: string;
  patientPrice: string;
  discountAmount: string;
  taxPercent: string;
  taxAmount: string;
  netPatientTotal: string;
  createdAt: string;
  treatmentItems: Array<{ code: string; labelAr: string }>;
}

interface VarianceReport {
  estimateNumber: string;
  executionId: string | null;
  estimatedDirectMaterials: string;
  actualDirectMaterials: string;
  totalMaterialsVariance: string;
  components?: Array<{
    key: string;
    labelAr: string;
    labelEn: string;
    estimatedUSD: string;
    actualUSD: string;
    varianceUSD: string;
    variancePct: string | null;
  }>;
  total?: {
    key: string;
    labelAr: string;
    labelEn: string;
    estimatedUSD: string;
    actualUSD: string;
    varianceUSD: string;
    variancePct: string | null;
  };
  statusNoteAr?: string | null;
  statusNoteEn?: string | null;
  items: Array<{
    nameAr: string;
    unit: string;
    estimatedQty: string;
    actualQty: string;
    qtyVariance: string;
    estimatedCost: string;
    actualCost: string;
    costVariance: string;
  }>;
}

interface StockWarning {
  nameAr: string;
  requiredQty: string;
  availableValidQty: string;
  expiredOnly: boolean;
}

interface CostEstimatorViewProps {
  lang: Lang;
  patients?: Patient[];
  executions?: ProcedureExecution[];
}

export function CostEstimatorView({
  lang,
  patients = [],
  executions = [],
}: CostEstimatorViewProps) {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<'calculator' | 'pricebook'>('calculator');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [clinicCurrency, setClinicCurrency] = useState('USD');

  const [priceBook, setPriceBook] = useState<PriceBookItemDTO[]>([]);
  const [settings, setSettings] = useState<EstimatorSettingsDTO>({
    chairCostPerHour: '15.00',
    dentistCostPerHour: '25.00',
    assistantCostPerHour: '8.00',
    includeChairTime: true,
    includeStaffTime: true,
    overheadMode: 'percent',
    overheadValue: '10',
    defaultTargetMarginPct: '45',
    roundingStep: '0.01',
  });
  const [savedEstimates, setSavedEstimates] = useState<SavedEstimateHeader[]>([]);

  // Live calculator inputs (default to example: upper second molar 27, 4-canal RCT, MOD filling, Zirconia crown)
  const [title, setTitle] = useState('');
  const [patientId, setPatientId] = useState('');
  const [toothNumber, setToothNumber] = useState('27');
  const [includeRct, setIncludeRct] = useState(true);
  const [canalsCount, setCanalsCount] = useState(4);
  const [sealerType, setSealerType] = useState<SealerType>('bioceramic');
  const [includeFilling, setIncludeFilling] = useState(true);
  const [fillingSurfaces, setFillingSurfaces] = useState<FillingSurfaces>('MOD');
  const [crownType, setCrownType] = useState<CrownType>('zirconia');
  const [chairMinutes, setChairMinutes] = useState<string>('');
  const [targetMarginPct, setTargetMarginPct] = useState('45');
  const [roundToDollar, setRoundToDollar] = useState(false);
  const [approvedPatientPrice, setApprovedPatientPrice] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxPercent, setTaxPercent] = useState('0');
  const [manualLines, setManualLines] = useState<EstimateLineInput[] | null>(null);
  const [stockWarnings, setStockWarnings] = useState<StockWarning[]>([]);
  const [saving, setSaving] = useState(false);

  // Price book editor state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editPackPrice, setEditPackPrice] = useState('');
  const [editUnitsPerPack, setEditUnitsPerPack] = useState('');
  const [editSupplier, setEditSupplier] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newNameAr, setNewNameAr] = useState('');
  const [newCategory, setNewCategory] = useState<PriceBookCategory>('material');
  const [newUnit, setNewUnit] = useState('وحدة');
  const [newUnitsPerPack, setNewUnitsPerPack] = useState('1');
  const [newPackPrice, setNewPackPrice] = useState('');
  const [newSupplier, setNewSupplier] = useState('');
  const [bulkText, setBulkText] = useState('');

  // Print & variance modals
  const [printQuote, setPrintQuote] = useState<PatientPrintQuote | null>(null);
  const [varianceTargetId, setVarianceTargetId] = useState<string | null>(null);
  const [varianceExecId, setVarianceExecId] = useState<string>('');
  const [varianceReport, setVarianceReport] = useState<VarianceReport | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pbRes, estRes] = await Promise.all([
        apiFetch<{ priceBook: PriceBookItemDTO[]; settings: EstimatorSettingsDTO; clinicCurrency: string }>('/price-book'),
        apiFetch<{ estimates: SavedEstimateHeader[] }>('/cost-estimates'),
      ]);
      setPriceBook(pbRes.priceBook || []);
      if (pbRes.settings) {
        setSettings(pbRes.settings);
        setTargetMarginPct(pbRes.settings.defaultTargetMarginPct || '45');
      }
      if (pbRes.clinicCurrency) setClinicCurrency(pbRes.clinicCurrency);
      setSavedEstimates(estRes.estimates || []);
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Failed to load cost estimator', lang));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toothInfo = useMemo(() => inferToothAnatomy(toothNumber), [toothNumber]);

  const liveResult: EstimateCalculationResult | null = useMemo(() => {
    if (!toothInfo.valid || priceBook.length === 0) return null;
    try {
      return calculateCostEstimate({
        toothNumber: toothNumber.trim(),
        includeRct,
        includeFilling,
        crownType,
        canalsCount,
        sealerType,
        fillingSurfaces,
        chairMinutes: chairMinutes.trim() ? Number(chairMinutes) : undefined,
        currencyCode: clinicCurrency,
        priceBook,
        settings,
        manualLinesOverride: manualLines ?? undefined,
        targetMarginPct,
        roundToDollar,
        approvedPatientPrice: approvedPatientPrice.trim() || undefined,
        discountAmount,
        taxPercent,
      });
    } catch {
      return null;
    }
  }, [
    toothInfo.valid,
    toothNumber,
    includeRct,
    includeFilling,
    crownType,
    canalsCount,
    sealerType,
    fillingSurfaces,
    chairMinutes,
    clinicCurrency,
    priceBook,
    settings,
    manualLines,
    targetMarginPct,
    roundToDollar,
    approvedPatientPrice,
    discountAmount,
    taxPercent,
  ]);

  // Fetch non-expired inventory warnings whenever key parameters change
  useEffect(() => {
    if (!toothInfo.valid || priceBook.length === 0) {
      setStockWarnings([]);
      return;
    }
    const timer = window.setTimeout(() => {
      apiJson<{ stockWarnings?: StockWarning[] }>('/cost-estimates/calculate', 'POST', {
        toothNumber: toothNumber.trim(),
        includeRct,
        includeFilling,
        crownType,
        canalsCount,
        sealerType,
        fillingSurfaces,
        chairMinutes: chairMinutes.trim() ? Number(chairMinutes) : undefined,
        manualLinesOverride: manualLines ?? undefined,
        targetMarginPct,
        roundToDollar,
        approvedPatientPrice: approvedPatientPrice.trim() || undefined,
        discountAmount,
        taxPercent,
      })
        .then((res) => setStockWarnings(res.stockWarnings || []))
        .catch(() => setStockWarnings([]));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    toothInfo.valid,
    toothNumber,
    includeRct,
    includeFilling,
    crownType,
    canalsCount,
    sealerType,
    fillingSurfaces,
    chairMinutes,
    manualLines,
    priceBook.length,
    targetMarginPct,
    roundToDollar,
    approvedPatientPrice,
    discountAmount,
    taxPercent,
  ]);

  const ensureEditableLines = (): EstimateLineInput[] => {
    if (manualLines) return manualLines.map((l) => ({ ...l }));
    return generateDefaultEstimateLines({
      toothNumber: toothNumber.trim(),
      includeRct,
      includeFilling,
      crownType,
      canalsCount,
      sealerType,
      fillingSurfaces,
      currencyCode: clinicCurrency,
      priceBook,
      settings,
    });
  };

  const handleLineChange = (index: number, field: 'quantity' | 'unitCost' | 'nameAr' | 'section', value: string) => {
    const base = ensureEditableLines();
    if (!base[index]) return;
    const item = { ...base[index] };
    if (field === 'quantity') item.quantity = isFiniteDecimalOrZero(value);
    else if (field === 'unitCost') item.unitCost = isFiniteDecimalOrZero(value);
    else if (field === 'nameAr') item.nameAr = value;
    else if (field === 'section') item.section = value as EstimateSection;
    item.isManualOverride = true;
    base[index] = item;
    setManualLines(base);
  };

  const handleAddCustomLine = () => {
    const base = ensureEditableLines();
    base.push({
      key: `custom-${Date.now()}`,
      priceBookItemId: null,
      materialId: null,
      section: 'material',
      procedureGroup: 'custom',
      name: 'Custom Item',
      nameAr: isAr ? 'بند مخصص' : 'Custom Item',
      unit: isAr ? 'وحدة' : 'unit',
      quantity: '1',
      unitCost: '0.00',
      originalUnitCost: '0.00',
      currencyCode: clinicCurrency,
      isManualOverride: true,
    });
    setManualLines(base);
  };

  const handleRemoveLine = (index: number) => {
    const base = ensureEditableLines();
    base.splice(index, 1);
    setManualLines(base);
  };

  const handleSaveSnapshot = async () => {
    if (!toothInfo.valid || !liveResult) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiJson<{ estimate: SavedEstimateHeader }>('/cost-estimates', 'POST', {
        title: title.trim() || undefined,
        patientId: patientId || null,
        toothNumber: toothNumber.trim(),
        includeRct,
        includeFilling,
        crownType,
        canalsCount,
        sealerType,
        fillingSurfaces,
        chairMinutes: chairMinutes.trim() ? Number(chairMinutes) : undefined,
        manualLinesOverride: manualLines ?? undefined,
        targetMarginPct,
        roundToDollar,
        approvedPatientPrice: approvedPatientPrice.trim() || undefined,
        discountAmount,
        taxPercent,
      });
      setNotice(
        isAr
          ? `تم حفظ لقطة التقدير ${res.estimate.estimateNumber} بنجاح (لن تتأثر بتعديلات الأسعار اللاحقة).`
          : `Saved immutable snapshot ${res.estimate.estimateNumber}.`,
      );
      setTitle('');
      await loadData();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Save failed', lang));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPatientPrint = async (id: string) => {
    setError(null);
    try {
      const res = await apiFetch<{ quote: PatientPrintQuote }>(`/cost-estimates/${id}/patient-print`);
      setPrintQuote(res.quote);
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Failed to prepare quote', lang));
    }
  };

  const handleLoadVariance = async (estimateId: string, execId: string) => {
    setVarianceTargetId(estimateId);
    setVarianceExecId(execId);
    setError(null);
    try {
      const q = execId ? `?executionId=${encodeURIComponent(execId)}` : '';
      const res = await apiFetch<VarianceReport>(`/cost-estimates/${estimateId}/variance${q}`);
      setVarianceReport(res);
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Failed to compute variance', lang));
    }
  };

  const handleSavePriceBookEdit = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      await apiJson(`/price-book/${id}`, 'PUT', {
        packPrice: editPackPrice.trim(),
        unitsPerPack: editUnitsPerPack.trim(),
        supplierName: editSupplier.trim() || null,
      });
      setEditingItemId(null);
      setNotice(isAr ? 'تم تحديث البند وتسجيل التعديل في سجل التدقيق.' : 'Price book item updated and audited.');
      await loadData();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Update failed', lang));
    }
  };

  const handleCreatePriceBookItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newNameAr.trim() || !newPackPrice.trim()) return;
    setError(null);
    setNotice(null);
    try {
      await apiJson('/price-book', 'POST', {
        code: newCode.trim(),
        nameAr: newNameAr.trim(),
        category: newCategory,
        unit: newUnit.trim() || 'وحدة',
        unitsPerPack: newUnitsPerPack.trim() || '1',
        packPrice: newPackPrice.trim(),
        supplierName: newSupplier.trim() || null,
      });
      setNewCode('');
      setNewNameAr('');
      setNewPackPrice('');
      setNewSupplier('');
      setNotice(isAr ? 'تم إضافة البند إلى دفتر الأسعار.' : 'Price book item added.');
      await loadData();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Create failed', lang));
    }
  };

  const handleBulkImport = async () => {
    if (!bulkText.trim()) return;
    setError(null);
    setNotice(null);
    try {
      let items: Array<{
        code: string;
        nameAr: string;
        category?: PriceBookCategory;
        unit?: string;
        unitsPerPack?: string;
        packPrice: string;
        supplierName?: string;
      }> = [];
      const trimmed = bulkText.trim();
      if (trimmed.startsWith('[')) {
        items = JSON.parse(trimmed);
      } else {
        const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
        for (const line of lines) {
          const [code, nameAr, packPrice, unitsPerPack, category, unit, supplierName] = line
            .split(',')
            .map((p) => p.trim());
          if (!code || !nameAr || !packPrice || code.toLowerCase() === 'code') continue;
          items.push({
            code,
            nameAr,
            packPrice,
            unitsPerPack: unitsPerPack || '1',
            category: (category as PriceBookCategory) || 'material',
            unit: unit || 'وحدة',
            supplierName: supplierName || undefined,
          });
        }
      }
      const res = await apiJson<{ importedCount: number }>('/price-book/import', 'POST', { items });
      setBulkText('');
      setNotice(
        isAr
          ? `تم استيراد/تحديث ${res.importedCount} بند في دفتر الأسعار.`
          : `Imported/updated ${res.importedCount} price book item(s).`,
      );
      await loadData();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : isAr ? 'تعذر قراءة بيانات الاستيراد.' : 'Invalid import format.',
          lang,
        ),
      );
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiJson('/cost-estimator/settings', 'PUT', settings);
      setNotice(isAr ? 'تم حفظ إعدادات محرك التكلفة.' : 'Estimator settings saved.');
      await loadData();
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : 'Save settings failed', lang));
    }
  };

  const sectionLabel = (sec: string) => {
    const map: Record<string, { ar: string; en: string }> = {
      material: { ar: 'مادة مباشرة', en: 'Material' },
      lab: { ar: 'مخبر خارجي', en: 'External Lab' },
      consumable: { ar: 'مستهلكات', en: 'Consumable' },
      time: { ar: 'وقت/كادر', en: 'Time/Staff' },
      overhead: { ar: 'تشغيل', en: 'Overhead' },
    };
    return map[sec]?.[lang] ?? sec;
  };

  const categoryLabel = (cat: string) => {
    const map: Record<string, { ar: string; en: string }> = {
      treatment: { ar: 'علاج', en: 'Treatment' },
      material: { ar: 'مادة', en: 'Material' },
      lab: { ar: 'مخبر', en: 'Lab' },
      consumable: { ar: 'مستهلك', en: 'Consumable' },
    };
    return map[cat]?.[lang] ?? cat;
  };

  const approvedExecs = executions.filter((e) => e.status === 'approved' || e.status === 'invoiced');

  if (loading && priceBook.length === 0) {
    return (
      <div className="rounded-xl border border-[#DCEAF3] bg-white p-10 text-center text-sm text-[#52677D]">
        {isAr ? 'جارٍ تحميل محرك حساب التكلفة ودفتر الأسعار...' : 'Loading cost estimator & price book...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full overflow-x-auto rounded-xl border border-[#DCEAF3] bg-[#F1F8FC] p-1">
          <button
            type="button"
            onClick={() => setSubTab('calculator')}
            className={`inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'calculator'
                ? 'bg-white text-[#1686D9] shadow-xs'
                : 'text-[#52677D] hover:text-[#142D4E]'
            }`}
          >
            <Calculator className="h-4 w-4" />
            <span>{isAr ? 'حاسبة التكلفة التقديرية الحية' : 'Live Cost Estimator'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pricebook')}
            className={`inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'pricebook'
                ? 'bg-white text-[#1686D9] shadow-xs'
                : 'text-[#52677D] hover:text-[#142D4E]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>{isAr ? 'دفتر أسعار العيادة والإعدادات' : 'Price Book & Settings'}</span>
          </button>
        </div>

        <span className="text-xs font-mono text-[#52677D]">
          {isAr ? `العملة المرجعية: ${clinicCurrency}` : `Clinic Currency: ${clinicCurrency}`}
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {subTab === 'calculator' && (
        <>
          {/* Parameters panel */}
          <section className="rounded-xl border border-[#DCEAF3] bg-white p-4 sm:p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2 min-w-0">
                <label className="block text-[11px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'عنوان التقدير (اختياري)' : 'Estimate Title (optional)'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isAr ? 'مثال: علاج عصب + حشوة MOD + تاج زيركون' : 'e.g. RCT + MOD + Zirconia Crown'}
                  className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'ربط بمريض (اختياري)' : 'Link Patient (optional)'}
                </label>
                <select
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? 'تقدير عام دون مريض' : 'Standalone estimate'}</option>
                  {[...patients]
                    .sort((a, b) => comparePatientFileNumber(a.fileNumber, b.fileNumber))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fileNumber} — {isAr ? p.fullNameAr : p.fullName}
                      </option>
                    ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'رقم السن (FDI) *' : 'Tooth # (FDI) *'}
                </label>
                <input
                  type="text"
                  value={toothNumber}
                  onChange={(e) => {
                    setToothNumber(e.target.value);
                    setManualLines(null);
                  }}
                  placeholder="27"
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-mono ${
                    toothInfo.valid ? 'border-[#DCEAF3]' : 'border-red-400 bg-red-50'
                  }`}
                />
                <div className={`mt-1 text-[11px] font-medium ${toothInfo.valid ? 'text-[#1686D9]' : 'text-red-700'}`}>
                  {isAr ? toothInfo.labelAr : toothInfo.labelEn}
                </div>
              </div>
            </div>

            {/* Procedure toggles */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-[#DCEAF3]">
              {/* RCT */}
              <div className={`rounded-xl border p-4 space-y-3 ${includeRct ? 'border-[#1686D9] bg-[#EBF6FD]/40' : 'border-[#DCEAF3] bg-[#F8FCFF]'}`}>
                <label className="flex items-center gap-2 text-xs font-bold text-[#142D4E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRct}
                    onChange={(e) => {
                      setIncludeRct(e.target.checked);
                      setManualLines(null);
                    }}
                    className="accent-[#1686D9]"
                  />
                  <span>{isAr ? 'سحب عصب / علاج جذور' : 'Root Canal Treatment (RCT)'}</span>
                </label>
                {includeRct && (
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'عدد القنوات' : 'Canals'}</label>
                      <select
                        value={canalsCount}
                        onChange={(e) => {
                          setCanalsCount(Number(e.target.value));
                          setManualLines(null);
                        }}
                        className="w-full rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-mono"
                      >
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'نوع السيلر' : 'Sealer'}</label>
                      <select
                        value={sealerType}
                        onChange={(e) => {
                          setSealerType(e.target.value as SealerType);
                          setManualLines(null);
                        }}
                        className="w-full rounded-lg border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="bioceramic">{isAr ? 'بايو سيراميك' : 'Bioceramic'}</option>
                        <option value="epoxy">{isAr ? 'إيبوكسي' : 'Epoxy'}</option>
                        <option value="zoe">ZOE</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Composite filling */}
              <div className={`rounded-xl border p-4 space-y-3 ${includeFilling ? 'border-[#1686D9] bg-[#EBF6FD]/40' : 'border-[#DCEAF3] bg-[#F8FCFF]'}`}>
                <label className="flex items-center gap-2 text-xs font-bold text-[#142D4E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeFilling}
                    onChange={(e) => {
                      setIncludeFilling(e.target.checked);
                      setManualLines(null);
                    }}
                    className="accent-[#1686D9]"
                  />
                  <span>{isAr ? 'حشوة كمبوزت تجميلية' : 'Composite Filling'}</span>
                </label>
                {includeFilling && (
                  <div>
                    <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'الأسطح' : 'Surfaces'}</label>
                    <select
                      value={fillingSurfaces}
                      onChange={(e) => {
                        setFillingSurfaces(e.target.value as FillingSurfaces);
                        setManualLines(null);
                      }}
                      className="w-full rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-mono"
                    >
                      <option value="O">{isAr ? 'O (سطح واحد)' : 'O (1 surface)'}</option>
                      <option value="MO">{isAr ? 'MO (سطحان)' : 'MO (2 surfaces)'}</option>
                      <option value="DO">{isAr ? 'DO (سطحان)' : 'DO (2 surfaces)'}</option>
                      <option value="MOD">{isAr ? 'MOD (3 أسطح)' : 'MOD (3 surfaces)'}</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Crown */}
              <div className={`rounded-xl border p-4 space-y-3 ${crownType !== 'none' ? 'border-[#1686D9] bg-[#EBF6FD]/40' : 'border-[#DCEAF3] bg-[#F8FCFF]'}`}>
                <div className="text-xs font-bold text-[#142D4E]">{isAr ? 'تلبيسة / تاج (أجر المخبر منفصل)' : 'Crown (Separate Lab Fee)'}</div>
                <select
                  value={crownType}
                  onChange={(e) => {
                    setCrownType(e.target.value as CrownType);
                    setManualLines(null);
                  }}
                  className="w-full rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="none">{isAr ? 'بدون تاج' : 'No crown'}</option>
                  <option value="zirconia">{isAr ? 'تاج زيركون (Zirconia)' : 'Zirconia Crown'}</option>
                  <option value="pfm">{isAr ? 'تاج معدن-خزف (PFM)' : 'PFM Crown'}</option>
                </select>
              </div>
            </div>

            {/* Pricing parameters */}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-[#DCEAF3]">
              <div className="min-w-0">
                <label className="block text-[10px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'وقت الكرسي (دقيقة)' : 'Chair Minutes'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={chairMinutes}
                  onChange={(e) => setChairMinutes(e.target.value)}
                  placeholder={isAr ? 'تلقائي' : 'Auto'}
                  className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 sm:py-1.5 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'هامش الربح المستهدف %' : 'Target Margin %'}
                </label>
                <input
                  type="text"
                  value={targetMarginPct}
                  onChange={(e) => setTargetMarginPct(e.target.value)}
                  className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 sm:py-1.5 text-xs font-mono"
                />
              {Number(targetMarginPct)>95&&(<p className="text-xs text-amber-700">{isAr?'الحد الأقصى للهامش 95%':'Max 95%'}</p>)}
              </div>
              <div className="min-w-0">
                <label className="block text-[10px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'سعر معتمد للمريض (اختياري)' : 'Override Price'}
                </label>
                <input
                  type="text"
                  value={approvedPatientPrice}
                  onChange={(e) => setApprovedPatientPrice(e.target.value)}
                  placeholder={liveResult?.suggestedPatientPrice ?? ''}
                  className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 sm:py-1.5 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'الخصم' : 'Discount'}
                </label>
                <input
                  type="text"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 sm:py-1.5 text-xs font-mono"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[10px] font-semibold text-[#52677D] mb-1">
                  {isAr ? 'الضريبة %' : 'Tax %'}
                </label>
                <input
                  type="text"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(e.target.value)}
                  className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 sm:py-1.5 text-xs font-mono"
                />
              </div>
              <div className="min-[360px]:col-span-2 sm:col-span-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#52677D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roundToDollar}
                    onChange={(e) => setRoundToDollar(e.target.checked)}
                    className="accent-[#1686D9]"
                  />
                  <span>
                    {isAr
                      ? 'تقريب السعر المقترح لأعلى دولار (اختياري — الافتراضي هو الدقة حتى السنت 0.01)'
                      : 'Round suggested price up to nearest dollar (optional — default is exact cents 0.01)'}
                  </span>
                </label>
              </div>
            </div>
          </section>

          {/* Stock warning banner (no fake reservation!) */}
          {stockWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                <span>
                  {isAr
                    ? 'تنبيه مخزون صالح (تحذير فقط دون حجز فعلي):'
                    : 'Valid Stock Availability Warning (no reservation made):'}
                </span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                {stockWarnings.map((w, idx) => (
                  <li key={idx}>
                    {w.nameAr}: {isAr ? 'المطلوب' : 'required'} {w.requiredQty} / {isAr ? 'المتاح الصالح' : 'available'} {w.availableValidQty}
                    {w.expiredOnly ? (isAr ? ' (توجد دفعات منتهية الصلاحية فقط)' : ' (expired lots only)') : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Separated Cost Breakdown Cards */}
          {liveResult && (
            <>
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                <div className="rounded-xl border border-[#DCEAF3] bg-white p-3.5">
                  <div className="text-[11px] text-[#52677D]">{isAr ? 'المواد المباشرة' : 'Direct Materials'}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#142D4E] tabular-nums">
                    {formatMoney(liveResult.directMaterialsCost, liveResult.currencyCode)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#BFE3F8] bg-[#EBF6FD]/60 p-3.5">
                  <div className="text-[11px] text-[#0F6EB8] font-semibold">{isAr ? 'أجر المخبر (منفصل)' : 'Lab Fee (Separate)'}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0F6EB8] tabular-nums">
                    {formatMoney(liveResult.labCost, liveResult.currencyCode)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCEAF3] bg-white p-3.5">
                  <div className="text-[11px] text-[#52677D]">{isAr ? 'المستهلكات العامة' : 'Consumables'}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#142D4E] tabular-nums">
                    {formatMoney(liveResult.consumablesCost, liveResult.currencyCode)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCEAF3] bg-white p-3.5">
                  <div className="text-[11px] text-[#52677D]">{isAr ? 'الكرسي والكادر' : 'Chair & Staff'}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#142D4E] tabular-nums">
                    {formatMoney(liveResult.chairStaffCost, liveResult.currencyCode)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCEAF3] bg-white p-3.5">
                  <div className="text-[11px] text-[#52677D]">{isAr ? 'التكاليف التشغيلية' : 'Overhead'}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#142D4E] tabular-nums">
                    {formatMoney(liveResult.overheadCost, liveResult.currencyCode)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#142D4E]/30 bg-[#142D4E] p-3.5 text-white">
                  <div className="text-[11px] text-slate-200">{isAr ? 'إجمالي التكلفة' : 'Total Est. Cost'}</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums">
                    {formatMoney(liveResult.totalEstimatedCost, liveResult.currencyCode)}
                  </div>
                  <div className="text-[10px] text-slate-300 font-mono tabular-nums">
                    {formatMoney(liveResult.estimatedCostLow, liveResult.currencyCode)} – {formatMoney(liveResult.estimatedCostHigh, liveResult.currencyCode)}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5">
                  <div className="text-[11px] text-emerald-800 font-semibold">{isAr ? 'سعر المريض / الربح' : 'Patient Total / Profit'}</div>
                  <div className="mt-1 font-mono text-base font-bold text-emerald-900 tabular-nums">
                    {formatMoney(liveResult.netPatientTotal, liveResult.currencyCode)}
                  </div>
                  <div className="text-[10px] text-emerald-700 font-mono tabular-nums">
                    {formatMoney(liveResult.estimatedProfit, liveResult.currencyCode)} ({liveResult.estimatedMarginPct}%)
                  </div>
                </div>
              </div>

              {/* Editable BOM lines */}
              <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#DCEAF3] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#142D4E]">
                      {isAr ? 'تفصيل البنود والكميات (قابل للتعديل اليدوي)' : 'Editable Cost Breakdown Lines'}
                    </h3>
                    <p className="text-[11px] text-[#52677D]">
                      {isAr
                        ? 'مجموع البنود يتطابق حرفياً مع إجمالي المواد + المخبر + المستهلكات.'
                        : 'Line totals sum exactly to Direct Materials + Lab Fee + Consumables.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {manualLines && (
                      <button
                        type="button"
                        onClick={() => setManualLines(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCEAF3] px-3 py-1.5 text-xs font-medium text-[#52677D] hover:bg-[#F1F8FC]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{isAr ? 'إعادة التوليد التلقائي' : 'Reset Auto'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddCustomLine}
                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-[#DCEAF3] px-3 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#1686D9]" />
                      <span>{isAr ? 'إضافة بند' : 'Add Line'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveSnapshot()}
                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg bg-[#1686D9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{saving ? '...' : isAr ? 'حفظ لقطة التقدير' : 'Save Snapshot'}</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[660px] text-xs">
                    <thead className="bg-[#F1F8FC] text-[#52677D] border-b border-[#DCEAF3]">
                      <tr>
                        <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'البند' : 'Item'}</th>
                        <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'التصنيف' : 'Section'}</th>
                        <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'الكمية' : 'Qty'}</th>
                        <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الوحدة' : 'Unit'}</th>
                        <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'كلفة الوحدة' : 'Unit Cost'}</th>
                        <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'الإجمالي' : 'Line Total'}</th>
                        <th className="py-2.5 px-2 text-center font-medium"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCEAF3]">
                      {liveResult.lines.map((line, idx) => (
                        <tr key={line.key} className="hover:bg-[#F8FCFF]">
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={line.nameAr}
                              onChange={(e) => handleLineChange(idx, 'nameAr', e.target.value)}
                              className="w-full min-w-[160px] rounded border border-transparent hover:border-[#DCEAF3] focus:border-[#1686D9] px-1.5 py-1 text-xs text-[#142D4E] bg-transparent"
                            />
                            <div className="text-[10px] text-[#52677D] px-1.5 flex items-center gap-2">
                              <span>{line.basisNote}</span>
                              {line.isManualOverride && (
                                <span className="text-amber-700 font-semibold">
                                  {isAr ? '· تعديل يدوي' : '· Manual'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={line.section}
                              onChange={(e) => handleLineChange(idx, 'section', e.target.value)}
                              className="rounded border border-[#DCEAF3] bg-white px-2 py-1 text-[11px]"
                            >
                              <option value="material">{sectionLabel('material')}</option>
                              <option value="lab">{sectionLabel('lab')}</option>
                              <option value="consumable">{sectionLabel('consumable')}</option>
                            </select>
                          </td>
                          <td className="py-2 px-3 text-end">
                            <input
                              type="text"
                              value={line.quantity}
                              onChange={(e) => handleLineChange(idx, 'quantity', e.target.value)}
                              className="w-16 rounded border border-[#DCEAF3] px-2 py-1 text-xs font-mono text-end tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-3 text-[#52677D]">{line.unit}</td>
                          <td className="py-2 px-3 text-end">
                            <input
                              type="text"
                              value={line.unitCost}
                              onChange={(e) => handleLineChange(idx, 'unitCost', e.target.value)}
                              className="w-24 rounded border border-[#DCEAF3] px-2 py-1 text-xs font-mono text-end tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-3 text-end font-mono font-bold text-[#142D4E] tabular-nums">
                            {formatMoney(line.lineTotal, line.currencyCode)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveLine(idx)}
                              aria-label={isAr ? 'حذف البند' : 'Remove line'}
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Assumptions footer */}
                <div className="px-5 py-3 bg-[#F8FCFF] border-t border-[#DCEAF3] text-[11px] text-[#52677D]">
                  <div className="font-semibold text-[#142D4E] mb-1">
                    {isAr ? 'الافتراضات وقواعد الاحتساب:' : 'Assumptions & Calculation Rules:'}
                  </div>
                  <ul className="list-disc list-inside space-y-0.5">
                    {liveResult.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </section>
            </>
          )}

          {/* Saved Estimates Snapshot History */}
          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCEAF3]">
              <h3 className="text-sm font-semibold text-[#142D4E]">
                {isAr ? 'سجل التقديرات المحفوظة (لقطات التكلفة)' : 'Saved Estimate Snapshots'}
              </h3>
            </div>
            {savedEstimates.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#52677D]">
                {isAr ? 'لا توجد تقديرات محفوظة بعد.' : 'No saved estimates yet.'}
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-[#DCEAF3]">
                  {savedEstimates.map((est) => (
                    <div key={est.id} className="p-4 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-[#1686D9]">{est.estimateNumber} · #{est.toothNumber}</div>
                          <div className="font-medium text-[#142D4E]">{est.title}</div>
                        </div>
                        <div className="text-end font-mono font-bold text-[#142D4E] shrink-0">
                          {formatMoney(est.netPatientTotal, est.currencyCode)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#52677D] font-mono">
                        <span>{isAr ? 'التكلفة:' : 'Cost:'} {formatMoney(est.totalEstimatedCost, est.currencyCode)}</span>
                        <span className="text-emerald-700 font-semibold">
                          {formatMoney(est.estimatedProfit, est.currencyCode)} ({est.estimatedMarginPct}%)
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#52677D]">
                        {formatLocalDateTime(est.createdAt, lang)} · {est.items.length} {isAr ? 'بنود' : 'items'}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleOpenPatientPrint(est.id)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-semibold text-[#142D4E]"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#1686D9]" />
                          <span>{isAr ? 'عرض للمريض' : 'Patient Quote'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleLoadVariance(est.id, varianceExecId || approvedExecs[0]?.id || '')}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#BFE3F8] bg-[#EBF6FD] px-3 py-1.5 text-xs font-semibold text-[#0F6EB8]"
                        >
                          <GitCompare className="h-3.5 w-3.5" />
                          <span>{isAr ? 'مقارنة الفعلي' : 'Variance'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[700px] text-xs">
                    <thead className="bg-[#F1F8FC] text-[#52677D] border-b border-[#DCEAF3]">
                      <tr>
                        <th className="py-2.5 px-3 text-start font-medium whitespace-nowrap">#</th>
                        <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'العنوان / السن' : 'Title / Tooth'}</th>
                        <th className="py-2.5 px-3 text-end font-medium whitespace-nowrap">{isAr ? 'التكلفة' : 'Cost'}</th>
                        <th className="py-2.5 px-3 text-end font-medium whitespace-nowrap">{isAr ? 'سعر المريض' : 'Patient Total'}</th>
                        <th className="py-2.5 px-3 text-end font-medium whitespace-nowrap">{isAr ? 'الربح' : 'Profit'}</th>
                        <th className="py-2.5 px-3 text-start font-medium whitespace-nowrap">{isAr ? 'التاريخ' : 'Date'}</th>
                        <th className="py-2.5 px-3 text-end font-medium whitespace-nowrap">{isAr ? 'إجراءات' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCEAF3]">
                      {savedEstimates.map((est) => (
                        <tr key={est.id} className="hover:bg-[#F8FCFF]">
                          <td className="py-2.5 px-3 font-mono font-semibold text-[#142D4E] whitespace-nowrap">{est.estimateNumber}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-[#142D4E]">{est.title}</div>
                            <div className="text-[11px] text-[#52677D] font-mono">
                              #{est.toothNumber} · {est.items.length} {isAr ? 'بنود' : 'items'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-end font-mono tabular-nums whitespace-nowrap">
                            {formatMoney(est.totalEstimatedCost, est.currencyCode)}
                          </td>
                          <td className="py-2.5 px-3 text-end font-mono tabular-nums font-semibold text-[#142D4E] whitespace-nowrap">
                            {formatMoney(est.netPatientTotal, est.currencyCode)}
                          </td>
                          <td className="py-2.5 px-3 text-end font-mono tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                            {formatMoney(est.estimatedProfit, est.currencyCode)} ({est.estimatedMarginPct}%)
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-[#52677D] whitespace-nowrap">
                            {formatLocalDateTime(est.createdAt, lang)}
                          </td>
                          <td className="py-2.5 px-3 text-end whitespace-nowrap space-x-1.5 space-x-reverse">
                            <button
                              type="button"
                              onClick={() => void handleOpenPatientPrint(est.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#DCEAF3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#142D4E] hover:bg-[#F1F8FC]"
                            >
                              <Printer className="h-3 w-3 text-[#1686D9]" />
                              <span>{isAr ? 'عرض للمريض' : 'Patient Quote'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLoadVariance(est.id, varianceExecId || approvedExecs[0]?.id || '')}
                              className="inline-flex items-center gap-1 rounded-md border border-[#BFE3F8] bg-[#EBF6FD] px-2.5 py-1 text-[11px] font-semibold text-[#0F6EB8] hover:bg-[#DCEFF9]"
                            >
                              <GitCompare className="h-3 w-3" />
                              <span>{isAr ? 'مقارنة الفعلي' : 'Variance'}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}

      {subTab === 'pricebook' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {isAr
                ? 'الأسعار الافتراضية المعروضة أدناه أمثلة قابلة للتعديل وليست أسعار سوق ملزمة. كل تعديل يُحفظ مع تاريخه في سجل التدقيق ولا يؤثر على التقديرات المحفوظة سابقاً.'
                : 'Default prices below are editable examples, not fixed market rates. Edits are audited and never alter previously saved snapshots.'}
            </span>
          </div>

          {/* Price book table */}
          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCEAF3]">
              <h3 className="text-sm font-semibold text-[#142D4E]">
                {isAr ? 'بنود دفتر أسعار العيادة' : 'Clinic Price Book Items'}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-xs">
                <thead className="bg-[#F1F8FC] text-[#52677D] border-b border-[#DCEAF3]">
                  <tr>
                    <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الرمز' : 'Code'}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الاسم' : 'Name'}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'الفئة' : 'Category'}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'سعر العبوة' : 'Pack Price'}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'وحدات/عبوة' : 'Units/Pack'}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'كلفة الوحدة' : 'Unit Cost'}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{isAr ? 'المورد / المخبر' : 'Supplier / Lab'}</th>
                    <th className="py-2.5 px-3 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCEAF3]">
                  {priceBook.map((item) => {
                    const isEditing = editingItemId === item.id;
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FCFF]">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#52677D]">{item.code}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#142D4E]">{isAr ? item.nameAr : item.name}</div>
                          {item.isSampleDefault && (
                            <span className="text-[10px] text-amber-700">
                              {isAr ? 'قيمة افتراضية قابلة للتعديل' : 'Editable default'}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">{categoryLabel(item.category)}</td>
                        <td className="py-2.5 px-3 text-end font-mono tabular-nums">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editPackPrice}
                              onChange={(e) => setEditPackPrice(e.target.value)}
                              className="w-20 rounded border border-[#1686D9] px-1.5 py-1 text-xs font-mono text-end"
                            />
                          ) : (
                            formatMoney(item.packPrice, item.currencyCode)
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-end font-mono tabular-nums">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editUnitsPerPack}
                              onChange={(e) => setEditUnitsPerPack(e.target.value)}
                              className="w-16 rounded border border-[#1686D9] px-1.5 py-1 text-xs font-mono text-end"
                            />
                          ) : (
                            item.unitsPerPack
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-end font-mono tabular-nums font-bold text-[#1686D9]">
                          {isEditing
                            ? divDec(editPackPrice || '0', editUnitsPerPack || '1')
                            : `${item.unitCost} ${item.currencyCode}`}
                        </td>
                        <td className="py-2.5 px-3 text-[#52677D]">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editSupplier}
                              onChange={(e) => setEditSupplier(e.target.value)}
                              className="w-36 rounded border border-[#1686D9] px-1.5 py-1 text-xs"
                            />
                          ) : (
                            item.supplierName || '—'
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-end whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleSavePriceBookEdit(item.id)}
                                className="rounded bg-[#1686D9] px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                {isAr ? 'حفظ' : 'Save'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingItemId(null)}
                                className="rounded border border-[#DCEAF3] px-2 py-1 text-[11px]"
                              >
                                {isAr ? 'إلغاء' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItemId(item.id);
                                setEditPackPrice(item.packPrice);
                                setEditUnitsPerPack(item.unitsPerPack);
                                setEditSupplier(item.supplierName || '');
                              }}
                              className="rounded border border-[#DCEAF3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#142D4E] hover:bg-[#F1F8FC]"
                            >
                              {isAr ? 'تعديل' : 'Edit'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Add new price book item */}
            <form onSubmit={handleCreatePriceBookItem} className="rounded-xl border border-[#DCEAF3] bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#142D4E] flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#1686D9]" />
                <span>{isAr ? 'إضافة بند جديد لدفتر الأسعار' : 'Add Price Book Item'}</span>
              </h3>
              <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2.5">
                <input required value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="PB-ITEM-01" className="min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs font-mono" />
                <select value={newCategory} onChange={(e) => setNewCategory(e.target.value as PriceBookCategory)} className="min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs">
                  <option value="material">{categoryLabel('material')}</option>
                  <option value="lab">{categoryLabel('lab')}</option>
                  <option value="consumable">{categoryLabel('consumable')}</option>
                  <option value="treatment">{categoryLabel('treatment')}</option>
                </select>
                <input required value={newNameAr} onChange={(e) => setNewNameAr(e.target.value)} placeholder={isAr ? 'اسم البند *' : 'Item Name *'} className="min-[430px]:col-span-2 min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs" />
                <input required value={newPackPrice} onChange={(e) => setNewPackPrice(e.target.value)} placeholder={isAr ? 'سعر العبوة *' : 'Pack Price *'} className="min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs font-mono" />
                <input value={newUnitsPerPack} onChange={(e) => setNewUnitsPerPack(e.target.value)} placeholder={isAr ? 'وحدات بالعبوة' : 'Units/Pack'} className="min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs font-mono" />
                <input value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder={isAr ? 'اسم الوحدة' : 'Unit Label'} className="min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs" />
                <input value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} placeholder={isAr ? 'المورد / المخبر' : 'Supplier / Lab'} className="min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs" />
              </div>
              <button type="submit" className="w-full min-h-[44px] sm:min-h-[36px] rounded-lg bg-[#1686D9] py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8]">
                {isAr ? 'إضافة إلى الدفتر' : 'Add to Price Book'}
              </button>
            </form>

            {/* Estimator settings */}
            <form onSubmit={handleSaveSettings} className="rounded-xl border border-[#DCEAF3] bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#142D4E] flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-[#1686D9]" />
                <span>{isAr ? 'إعدادات الوقت والعبء التشغيلي والتقريب' : 'Time, Overhead & Rounding Settings'}</span>
              </h3>
              <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'كلفة الكرسي/ساعة' : 'Chair / hr'}</label>
                  <input value={settings.chairCostPerHour} onChange={(e) => setSettings({ ...settings, chairCostPerHour: e.target.value })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'كلفة الطبيب/ساعة' : 'Dentist / hr'}</label>
                  <input value={settings.dentistCostPerHour} onChange={(e) => setSettings({ ...settings, dentistCostPerHour: e.target.value })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'كلفة المساعد/ساعة' : 'Assistant / hr'}</label>
                  <input value={settings.assistantCostPerHour} onChange={(e) => setSettings({ ...settings, assistantCostPerHour: e.target.value })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'الهامش المستهدف الافتراضي %' : 'Default Margin %'}</label>
                  <input value={settings.defaultTargetMarginPct} onChange={(e) => setSettings({ ...settings, defaultTargetMarginPct: e.target.value })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'طريقة التشغيل' : 'Overhead Mode'}</label>
                  <select value={settings.overheadMode} onChange={(e) => setSettings({ ...settings, overheadMode: e.target.value as OverheadMode })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5">
                    <option value="none">{isAr ? 'بدون' : 'None'}</option>
                    <option value="percent">{isAr ? 'نسبة %' : 'Percent %'}</option>
                    <option value="fixed">{isAr ? 'مبلغ ثابت' : 'Fixed Amount'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'قيمة التشغيل' : 'Overhead Value'}</label>
                  <input value={settings.overheadValue} onChange={(e) => setSettings({ ...settings, overheadValue: e.target.value })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] text-[#52677D] mb-1">{isAr ? 'قاعدة التقريب' : 'Rounding Step'}</label>
                  <input value={settings.roundingStep} onChange={(e) => setSettings({ ...settings, roundingStep: e.target.value })} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-1.5 font-mono" />
                </div>
                <div className="flex flex-col justify-end gap-1.5">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={settings.includeChairTime} onChange={(e) => setSettings({ ...settings, includeChairTime: e.target.checked })} className="accent-[#1686D9]" />
                    <span>{isAr ? 'تضمين وقت الكرسي' : 'Include Chair'}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={settings.includeStaffTime} onChange={(e) => setSettings({ ...settings, includeStaffTime: e.target.checked })} className="accent-[#1686D9]" />
                    <span>{isAr ? 'تضمين وقت الكادر' : 'Include Staff'}</span>
                  </label>
                </div>
              </div>
              <button type="submit" className="w-full rounded-lg bg-[#142D4E] py-2 text-xs font-semibold text-white hover:bg-[#0D213B]">
                {isAr ? 'حفظ الإعدادات' : 'Save Settings'}
              </button>
            </form>
          </div>

          {/* Bulk CSV/JSON import */}
          <section className="rounded-xl border border-[#DCEAF3] bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#142D4E] flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#1686D9]" />
              <span>{isAr ? 'استيراد جماعي لدفتر الأسعار (CSV أو JSON)' : 'Bulk Import Price Book (CSV or JSON)'}</span>
            </h3>
            <textarea
              dir="ltr"
              rows={3}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'code,nameAr,packPrice,unitsPerPack,category,unit,supplierName\nPB-LAB-ZIRC,أجر مخبر زيركون,25.00,1,lab,وحدة,مخبر النخبة'}
              className="w-full rounded-lg border border-[#DCEAF3] p-3 font-mono text-xs"
            />
            <button
              type="button"
              disabled={!bulkText.trim()}
              onClick={() => void handleBulkImport()}
              className="rounded-lg bg-[#1686D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
            >
              {isAr ? 'استيراد وتحديث البنود' : 'Import & Update Items'}
            </button>
          </section>
        </div>
      )}

      {/* Patient-Safe Printable Quote Modal (ZERO internal costs/margins/suppliers) */}
      {printQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
          <div className="w-full max-w-[min(32rem,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-[#DCEAF3] bg-white p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2 print:hidden">
              <h3 className="text-base font-bold text-[#142D4E]">
                {isAr ? 'عرض سعر خاص بالمريض (بدون أي تكاليف داخلية)' : 'Patient-Only Printable Quote'}
              </h3>
              <button type="button" onClick={() => setPrintQuote(null)} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg p-1 text-[#52677D] hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-[#DCEAF3] p-5 space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-[#DCEAF3] pb-3">
                <div>
                  <div className="font-bold text-[#142D4E]">{printQuote.title}</div>
                  <div className="text-xs text-[#52677D] font-mono">
                    {printQuote.estimateNumber} · #{printQuote.toothNumber}
                  </div>
                </div>
                <div className="text-xs text-[#52677D] font-mono">
                  {formatLocalDateTime(printQuote.createdAt, lang)}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#52677D]">
                  {isAr ? 'العلاجات المشمولة:' : 'Included Treatments:'}
                </div>
                <ul className="list-disc list-inside text-xs text-[#142D4E] space-y-1">
                  {printQuote.treatmentItems.map((ti) => (
                    <li key={ti.code}>{ti.labelAr}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[#DCEAF3] pt-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#52677D]">{isAr ? 'السعر الأساسي' : 'Base Price'}</span>
                  <span className="font-mono">{formatMoney(printQuote.patientPrice, printQuote.currencyCode)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52677D]">{isAr ? 'الخصم' : 'Discount'}</span>
                  <span className="font-mono">{formatMoney(printQuote.discountAmount, printQuote.currencyCode)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52677D]">{isAr ? `الضريبة (${printQuote.taxPercent}%)` : `Tax (${printQuote.taxPercent}%)`}</span>
                  <span className="font-mono">{formatMoney(printQuote.taxAmount, printQuote.currencyCode)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#142D4E] pt-2 border-t border-[#DCEAF3]">
                  <span>{isAr ? 'الصافي المستحق' : 'Net Total'}</span>
                  <span className="font-mono">{formatMoney(printQuote.netPatientTotal, printQuote.currencyCode)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 print:hidden">
              <button type="button" onClick={() => setPrintQuote(null)} className="rounded-lg border border-[#DCEAF3] px-4 py-2 text-xs font-semibold text-[#52677D]">
                {isAr ? 'إغلاق' : 'Close'}
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1686D9] px-4 py-2 text-xs font-semibold text-white">
                <Printer className="h-3.5 w-3.5" />
                <span>{isAr ? 'طباعة' : 'Print'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Actual vs Estimated Variance Modal */}
      {varianceReport && varianceTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
          <div className="w-full max-w-[min(42rem,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-[#DCEAF3] bg-white p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#142D4E]">
                  {isAr
                    ? `مقارنة الفعلي بالتقديري — ${varianceReport.estimateNumber}`
                    : `Actual vs Estimated Variance — ${varianceReport.estimateNumber}`}
                </h3>
              </div>
              <button type="button" onClick={() => setVarianceReport(null)} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg p-1 text-[#52677D] hover:bg-slate-100 shrink-0">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#52677D]">{isAr ? 'اختر الإجراء المنفذ:' : 'Select Execution:'}</span>
              <select
                value={varianceExecId}
                onChange={(e) => void handleLoadVariance(varianceTargetId, e.target.value)}
                className="w-full sm:w-auto min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 sm:py-1.5 text-xs"
              >
                <option value="">{isAr ? 'بدون تنفيذ مرتبط' : 'None'}</option>
                {approvedExecs.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    #{ex.toothNumber || '—'} · {formatMoney(ex.agreedPrice, ex.currencyCode)} ({formatStatusLabel(ex.status, lang)})
                  </option>
                ))}
              </select>
            </div>

            {(varianceReport.statusNoteAr || varianceReport.statusNoteEn) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {isAr ? varianceReport.statusNoteAr : varianceReport.statusNoteEn}
              </div>
            )}

            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-[#F1F8FC] p-3">
                <div className="text-[#52677D]">{isAr ? 'مواد تقديرية' : 'Est. Materials'}</div>
                <div className="font-mono font-bold text-[#142D4E] mt-1">{formatMoney(varianceReport.estimatedDirectMaterials, clinicCurrency)}</div>
              </div>
              <div className="rounded-lg bg-[#F1F8FC] p-3">
                <div className="text-[#52677D]">{isAr ? 'مواد فعلية (FEFO)' : 'Actual FEFO'}</div>
                <div className="font-mono font-bold text-[#142D4E] mt-1">{formatMoney(varianceReport.actualDirectMaterials, clinicCurrency)}</div>
              </div>
              <div className="rounded-lg bg-[#F1F8FC] p-3">
                <div className="text-[#52677D]">{isAr ? 'الانحراف' : 'Variance'}</div>
                <div className="font-mono font-bold text-[#1686D9] mt-1">{formatMoney(varianceReport.totalMaterialsVariance, clinicCurrency)}</div>
              </div>
            </div>

            {varianceReport.components && varianceReport.components.length > 0 && varianceReport.total && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-xs">
                  <thead className="bg-[#F1F8FC] text-[#52677D] border-b border-[#DCEAF3]">
                    <tr>
                      <th className="py-2 px-3 text-start">{isAr ? 'المكوّن' : 'Component'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'التقديري ($)' : 'Est ($)'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'الفعلي ($)' : 'Act ($)'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'الانحراف ($)' : 'Var ($)'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'الانحراف (%)' : 'Var (%)'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCEAF3]">
                    {varianceReport.components.map((row) => (
                      <tr key={row.key}>
                        <td className="py-2 px-3 font-medium text-[#142D4E]">{isAr ? row.labelAr : row.labelEn}</td>
                        <td className="py-2 px-3 text-end font-mono">{formatMoney(row.estimatedUSD, clinicCurrency)}</td>
                        <td className="py-2 px-3 text-end font-mono">{formatMoney(row.actualUSD, clinicCurrency)}</td>
                        <td className="py-2 px-3 text-end font-mono font-semibold text-[#1686D9]">{formatMoney(row.varianceUSD, clinicCurrency)}</td>
                        <td className="py-2 px-3 text-end font-mono text-[#52677D]">
                          {row.variancePct !== null ? `${Number(row.variancePct) > 0 ? '+' : ''}${row.variancePct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#F8FCFF] font-bold border-t-2 border-[#DCEAF3]">
                      <td className="py-2 px-3 text-[#142D4E]">{isAr ? varianceReport.total.labelAr : varianceReport.total.labelEn}</td>
                      <td className="py-2 px-3 text-end font-mono">{formatMoney(varianceReport.total.estimatedUSD, clinicCurrency)}</td>
                      <td className="py-2 px-3 text-end font-mono">{formatMoney(varianceReport.total.actualUSD, clinicCurrency)}</td>
                      <td className="py-2 px-3 text-end font-mono text-[#1686D9]">{formatMoney(varianceReport.total.varianceUSD, clinicCurrency)}</td>
                      <td className="py-2 px-3 text-end font-mono">
                        {varianceReport.total.variancePct !== null
                          ? `${Number(varianceReport.total.variancePct) > 0 ? '+' : ''}${varianceReport.total.variancePct}%`
                          : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {varianceReport.items.length > 0 && (
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-xs">
                  <thead className="bg-[#F1F8FC] text-[#52677D] border-b border-[#DCEAF3]">
                    <tr>
                      <th className="py-2 px-3 text-start">{isAr ? 'المادة' : 'Material'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'كمية تقديرية' : 'Est Qty'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'كمية فعلية' : 'Act Qty'}</th>
                      <th className="py-2 px-3 text-end">{isAr ? 'فرق الكلفة' : 'Cost Var'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCEAF3]">
                    {varianceReport.items.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium text-[#142D4E]">{row.nameAr}</td>
                        <td className="py-2 px-3 text-end font-mono">{row.estimatedQty} {row.unit}</td>
                        <td className="py-2 px-3 text-end font-mono">{row.actualQty} {row.unit}</td>
                        <td className="py-2 px-3 text-end font-mono font-semibold">{formatMoney(row.costVariance, clinicCurrency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
