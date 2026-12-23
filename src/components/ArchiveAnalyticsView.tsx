import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  Printer,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
  Activity,
  Layers,
  Award,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { formatDecimalString } from '../lib/decimal.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { formatStatusLabel } from '../i18n/statusLabels.ts';
import type {
  ArchiveCasesResponse,
  ArchiveGrowthMetric,
  ArchiveSummaryResponse,
  Branch,
  CaseTrendsResponse,
  DemoArchiveBundle,
  Lang,
  StaffUser,
  TopTreatmentRow,
  TreatmentFrequencyResponse,
} from '../types/clinic.ts';

interface ArchiveAnalyticsViewProps {
  lang: Lang;
  mode: 'production' | 'demo';
  staff: StaffUser[];
  branches: Branch[];
  permissions?: string[];
  onFetchDemoArchive?: (params: URLSearchParams) => Promise<DemoArchiveBundle>;
  demoRefreshKey?: number;
}

type FrequencyChartMode = 'bar' | 'stacked' | 'line';

const CATEGORY_FILTER_OPTIONS = [
  { code: 'restorative', ar: 'الطب الترميمي والحشوات', en: 'Restorative' },
  { code: 'endodontics', ar: 'علاج الجذور والعصب', en: 'Endodontics' },
  { code: 'prosthodontics', ar: 'التركيبات والتيجان', en: 'Prosthodontics' },
  { code: 'surgery', ar: 'جراحة الفم والقلع', en: 'Oral Surgery' },
  { code: 'preventive', ar: 'الوقاية والتنظيف', en: 'Preventive' },
  { code: 'implants', ar: 'زراعة الأسنان', en: 'Implants' },
  { code: 'orthodontics', ar: 'تقويم الأسنان', en: 'Orthodontics' },
  { code: 'periodontics', ar: 'أمراض اللثة', en: 'Periodontics' },
  { code: 'esthetic', ar: 'تجميل الأسنان', en: 'Esthetic' },
  { code: 'pediatric', ar: 'طب أسنان الأطفال', en: 'Pediatric' },
  { code: 'diagnostic', ar: 'التشخيص والأشعة', en: 'Diagnostic' },
];

function csvEscape(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (OWASP CSV injection protection)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildArchiveCasesCsv(rows: ArchiveCasesResponse['rows'], lang: Lang): string {
  const headers =
    lang === 'ar'
      ? [
          'رقم التنفيذ',
          'رقم الزيارة',
          'ملف المريض',
          'اسم المريض',
          'فئة العلاج',
          'الإجراء',
          'السن',
          'الطبيب',
          'الفرع',
          'الحالة',
          'القيمة USD',
          'تاريخ الاعتماد (مؤقت)',
        ]
      : [
          'Execution ID',
          'Visit ID',
          'File #',
          'Patient',
          'Category',
          'Procedure',
          'Tooth',
          'Dentist',
          'Branch',
          'Status',
          'Price USD',
          'Approved At (Interim Basis)',
        ];

  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) =>
      [
        r.executionId,
        r.encounterId,
        r.fileNumber,
        lang === 'ar' ? r.patientNameAr : r.patientName,
        lang === 'ar' ? r.categoryMeta.labelAr : r.categoryMeta.labelEn,
        lang === 'ar' ? r.treatmentNameAr : r.treatmentName,
        r.toothNumber ?? '—',
        lang === 'ar' ? r.dentistNameAr : r.dentistName,
        lang === 'ar' ? (r.branchNameAr ?? '—') : (r.branchName ?? '—'),
        formatStatusLabel(r.status, lang),
        formatDecimalString(r.reportingPriceUSD, 2, false),
        r.approvedAt ? kwDate(r.approvedAt) : '—',
      ]
        .map(csvEscape)
        .join(','),
    ),
  ];

  return '\uFEFF' + lines.join('\r\n');
}

function formatGrowthDisplay(metric: ArchiveGrowthMetric, lang: Lang): { text: string; tone: string } {
  switch (metric.growthStatus) {
    case 'new_activity':
      return { text: t(lang, 'archiveGrowthNewActivity'), tone: 'text-[#1686D9]' };
    case 'no_data':
      return { text: t(lang, 'archiveGrowthNoData'), tone: 'text-[#6D8295]' };
    case 'flat':
      return { text: t(lang, 'archiveGrowthFlat'), tone: 'text-[#6D8295]' };
    case 'increase':
      return {
        text: `+${metric.growthPercent?.toFixed(1) ?? '0.0'}%`,
        tone: 'text-[#20A67A]',
      };
    case 'decrease':
      return {
        text: `${metric.growthPercent?.toFixed(1) ?? '0.0'}%`,
        tone: 'text-[#D9535D]',
      };
  }
}

const kwDate=(s?:string|null)=>s?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuwait'}).format(new Date(s)):'';
export function ArchiveAnalyticsView({
  lang,
  mode,
  staff,
  branches,
  permissions = [],
  onFetchDemoArchive,
  demoRefreshKey = 0,
}: ArchiveAnalyticsViewProps) {
  const [months, setMonths] = useState<'6' | '12' | '24' | 'custom'>('12');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [category, setCategory] = useState('all');
  const [dentistId, setDentistId] = useState('all');
  const [branchId, setBranchId] = useState('all');
  const [status, setStatus] = useState<'all_approved' | 'approved' | 'invoiced'>('all_approved');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [chartMode, setChartMode] = useState<FrequencyChartMode>('stacked');

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<'approvedAt' | 'category' | 'price' | 'status'>('approvedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [summary, setSummary] = useState<ArchiveSummaryResponse | null>(null);
  const [frequency, setFrequency] = useState<TreatmentFrequencyResponse | null>(null);
  const [trends, setTrends] = useState<CaseTrendsResponse | null>(null);
  const [treatments, setTreatments] = useState<TopTreatmentRow[]>([]);
  const [casesData, setCasesData] = useState<ArchiveCasesResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);

  const canReadPatients = mode === 'demo' || permissions.includes('patients:read');
  const dentists = useMemo(
    () => staff.filter((s) => s.role === 'dentist' || s.role === 'clinic_admin'),
    [staff],
  );

  // Debounce search query smoothly
  useEffect(() => {
    const id = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const buildFilterParams = useCallback(
    (includePaging = false) => {
      const p = new URLSearchParams();
      if (months !== 'custom') {
        p.set('months', months);
      } else {
        if (dateFrom) p.set('dateFrom', dateFrom);
        if (dateTo) p.set('dateTo', dateTo);
      }
      if (category !== 'all') p.set('category', category);
      if (dentistId !== 'all') p.set('dentistId', dentistId);
      if (branchId !== 'all') p.set('branchId', branchId);
      if (status !== 'all_approved') p.set('status', status);
      if (searchQuery) p.set('search', searchQuery);
      if (includePaging) {
        p.set('page', String(page));
        p.set('pageSize', '20');
        p.set('sortBy', sortBy);
        p.set('sortDir', sortDir);
      }
      return p;
    },
    [months, dateFrom, dateTo, category, dentistId, branchId, status, searchQuery, page, sortBy, sortDir],
  );

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const baseParams = buildFilterParams(false);
      const caseParams = buildFilterParams(true);

      if (mode === 'demo' && onFetchDemoArchive) {
        const bundle = await onFetchDemoArchive(baseParams);
        setSummary(bundle.summary);
        setFrequency(bundle.frequency);
        setTrends(bundle.trends);
        setTreatments(bundle.treatments);
        // Apply client-side sorting/paging strictly over the already-filtered demo rows
        const sortedRows = [...bundle.cases.rows].sort((a, b) => {
          const factor = sortDir === 'asc' ? 1 : -1;
          if (sortBy === 'price') return (Number(a.reportingPriceUSD) - Number(b.reportingPriceUSD)) * factor;
          if (sortBy === 'category') return a.category.localeCompare(b.category) * factor;
          if (sortBy === 'status') return a.status.localeCompare(b.status) * factor;
          return (a.approvedAt ?? '').localeCompare(b.approvedAt ?? '') * factor;
        });
        const pageSize = 20;
        const start = (page - 1) * pageSize;
        setCasesData({
          rows: sortedRows.slice(start, start + pageSize),
          pagination: {
            page,
            pageSize,
            total: sortedRows.length,
            totalPages: Math.max(1, Math.ceil(sortedRows.length / pageSize)),
          },
        });
        return;
      }

      const [sumRes, freqRes, trendRes, treatRes, caseRes] = await Promise.all([
        authFetch(`/api/v1/archive/summary?${baseParams.toString()}`),
        authFetch(`/api/v1/archive/treatment-frequency?${baseParams.toString()}`),
        authFetch(`/api/v1/archive/case-trends?${baseParams.toString()}`),
        authFetch(`/api/v1/archive/treatments?${baseParams.toString()}`),
        authFetch(`/api/v1/archive/cases?${caseParams.toString()}`),
      ]);

      if (!sumRes.ok || !freqRes.ok || !trendRes.ok || !treatRes.ok || !caseRes.ok) {
        const errPayload = await sumRes.json().catch(() => ({}));
        throw new Error(
          errPayload.error ||
            (lang === 'ar'
              ? 'تعذر تحميل بيانات الأرشيف والتحليلات. تأكد من صلاحية الوصول.'
              : 'Failed to load archive analytics data. Check role permissions.'),
        );
      }

      const [sumD, freqD, trendD, treatD, caseD] = await Promise.all([
        sumRes.json() as Promise<ArchiveSummaryResponse>,
        freqRes.json() as Promise<TreatmentFrequencyResponse>,
        trendRes.json() as Promise<CaseTrendsResponse>,
        treatRes.json() as Promise<{ treatments: TopTreatmentRow[] }>,
        caseRes.json() as Promise<ArchiveCasesResponse>,
      ]);

      setSummary(sumD);
      setFrequency(freqD);
      setTrends(trendD);
      setTreatments(treatD.treatments || []);
      setCasesData(caseD);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected archive error');
    } finally {
      setLoading(false);
    }
  }, [mode, onFetchDemoArchive, buildFilterParams, sortBy, sortDir, page, lang]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll, demoRefreshKey]);

  const handleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setMonths('12');
    setDateFrom('');
    setDateTo('');
    setCategory('all');
    setDentistId('all');
    setBranchId('all');
    setStatus('all_approved');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const handleExportCsv = () => {
    if (!casesData || casesData.rows.length === 0) return;
    const csvContent = buildArchiveCasesCsv(casesData.rows, lang);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dental-archive-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const kpis = summary?.kpis;
  const momProc = kpis ? formatGrowthDisplay(kpis.momProcedureGrowth, lang) : { text: '—', tone: 'text-[#6D8295]' };
  const momVisit = kpis ? formatGrowthDisplay(kpis.momVisitGrowth, lang) : { text: '—', tone: 'text-[#6D8295]' };

  const activeCategories = frequency?.categories ?? [];
  const freqSeries = useMemo(() => {
    if (!frequency) return [];
    return frequency.series.map((pt) => ({
      ...pt,
      label: pt.isCurrentMonth ? `${pt.month} *` : pt.month,
    }));
  }, [frequency]);

  const trendSeries = useMemo(() => {
    if (!trends) return [];
    return trends.trend.map((pt) => ({
      ...pt,
      label: pt.isCurrentMonth ? `${pt.month} *` : pt.month,
    }));
  }, [trends]);

  const kpiCards = [
    {
      id: 'procedures',
      title: t(lang, 'archiveKpiProcedures'),
      value: kpis ? kpis.procedureCount.toLocaleString('en-US') : '0',
      sub: kpis ? `${t(lang, 'archiveKpiGrowth')}: ${momProc.text}` : '',
      subTone: momProc.tone,
      icon: Activity,
      formula:
        lang === 'ar'
          ? 'إجمالي الإجراءات العلاجية المعتمدة فقط (باستثناء الخطط والمسودات والإجراءات المعكوسة).'
          : 'Total approved clinical procedures only (excluding plans, drafts, and reversed entries).',
    },
    {
      id: 'visits',
      title: t(lang, 'archiveKpiVisits'),
      value: kpis ? kpis.visitCount.toLocaleString('en-US') : '0',
      sub: kpis
        ? `${momVisit.text} ${lang === 'ar' ? 'مقارنة بالشهر السابق' : 'vs previous month'}`
        : '',
      subTone: momVisit.tone,
      icon: Calendar,
      formula:
        lang === 'ar'
          ? 'عدد الزيارات العلاجية الفريدة التي تضمنت إجراءً معتمداً واحداً على الأقل.'
          : 'Number of distinct treatment visits with at least one approved procedure.',
    },
    {
      id: 'patients',
      title: t(lang, 'archiveKpiPatients'),
      value: kpis ? kpis.patientCount.toLocaleString('en-US') : '0',
      sub: kpis ? formatMoney(kpis.totalRevenueUSD, 'USD') : '$0.00',
      subTone: 'text-[#142D4E]',
      icon: Users,
      formula:
        lang === 'ar'
          ? 'عدد المرضى الفريدين الذين لديهم إجراءات معتمدة ضمن الفترة المحددة.'
          : 'Number of unique patients with approved procedures in the selected period.',
    },
    {
      id: 'types',
      title: t(lang, 'archiveKpiTypes'),
      value: kpis ? kpis.treatmentTypeCount.toLocaleString('en-US') : '0',
      sub: summary ? `${summary.timezone}` : '',
      subTone: 'text-[#6D8295]',
      icon: Layers,
      formula:
        lang === 'ar'
          ? 'عدد فئات العلاج التي سُجّل فيها إجراء معتمد واحد على الأقل.'
          : 'Number of treatment categories with at least one approved procedure.',
    },
    {
      id: 'top',
      title: t(lang, 'archiveKpiTop'),
      value: kpis?.topTreatment
        ? lang === 'ar'
          ? kpis.topTreatment.labelAr
          : kpis.topTreatment.labelEn
        : '—',
      sub: kpis?.topTreatment
        ? `${kpis.topTreatment.procedureCount} ${lang === 'ar' ? 'إجراء' : 'proc.'}`
        : '',
      subTone: 'text-[#1686D9]',
      icon: Award,
      formula:
        lang === 'ar'
          ? 'الفئة ذات أكبر عدد من الإجراءات المعتمدة الفريدة ضمن الفلتر الحالي.'
          : 'Category with the highest count of distinct approved executions in the active filter.',
    },
    {
      id: 'growth',
      title: t(lang, 'archiveKpiGrowth'),
      value: momProc.text,
      sub: summary ? `${summary.previousMonth} ← ${summary.currentMonth}` : '',
      subTone: 'text-[#6D8295]',
      icon: TrendingUp,
      formula:
        lang === 'ar'
          ? '((الشهر الحالي − الشهر السابق) ÷ الشهر السابق) × 100. إذا كان السابق صفراً تُعرض عبارة "بداية نشاط جديد".'
          : '((Current − Previous) ÷ Previous) × 100. Zero baseline displays "New activity" instead of Infinity.',
    },
  ];

  return (
    <div className="space-y-6 archive-print-area">
      {/* Header & Exports */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <Archive className="h-5 w-5 text-[#1686D9] shrink-0" />
            <h2 className="text-xl font-bold text-[#142D4E]">{t(lang, 'archiveTitle')}</h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#6D8295]">{t(lang, 'archiveSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void fetchAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[#DCEAF3] bg-white px-3 text-xs font-semibold text-[#142D4E] hover:bg-[#EBF6FD] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#1686D9] ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!casesData || casesData.rows.length === 0}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[#DCEAF3] bg-white px-3 text-xs font-semibold text-[#142D4E] hover:bg-[#EBF6FD] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#20A67A]" />
            <span>{t(lang, 'archiveExportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-lg bg-[#1686D9] px-3.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{t(lang, 'archiveExportPdf')}</span>
          </button>
        </div>
      </div>

      {/* Classification gap notice if any unmapped category exists */}
      {summary?.classificationAudit.hasClassificationGap && (
        <div className="rounded-xl border border-[#D9535D]/35 bg-[#D9535D]/8 px-4 py-3 flex items-center gap-2.5 text-xs text-[#9E2A33]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#D9535D]" />
          <span>
            {t(lang, 'archiveClassificationGap')}{' '}
            <strong className="font-mono">{summary.classificationAudit.unmappedCategories.join(', ')}</strong>
          </span>
        </div>
      )}

      {!canReadPatients && (
        <div className="rounded-xl border border-[#DCEAF3] bg-[#EBF6FD] px-4 py-2.5 text-xs text-[#19324A]">
          {t(lang, 'archiveRbacMaskedNote')}
        </div>
      )}

      {/* Unified Multi-Facet Filter Bar */}
      <section className="rounded-2xl border border-[#DCEAF3] bg-white p-4 space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
              {t(lang, 'archiveFilterRange')}
            </label>
            <select
              value={months}
              onChange={(e) => {
                setMonths(e.target.value as typeof months);
                setPage(1);
              }}
              className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs text-[#19324A] focus:border-[#1686D9] focus:outline-none"
            >
              <option value="6">{lang === 'ar' ? 'آخر 6 أشهر' : 'Last 6 months'}</option>
              <option value="12">{lang === 'ar' ? 'آخر 12 شهراً' : 'Last 12 months'}</option>
              <option value="24">{lang === 'ar' ? 'آخر 24 شهراً' : 'Last 24 months'}</option>
              <option value="custom">{lang === 'ar' ? 'نطاق مخصص' : 'Custom range'}</option>
            </select>
          </div>

          {months === 'custom' && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
                  {t(lang, 'archiveFilterFrom')}
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs font-mono text-[#19324A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
                  {t(lang, 'archiveFilterTo')}
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs font-mono text-[#19324A]"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
              {t(lang, 'archiveFilterCategory')}
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs text-[#19324A] focus:border-[#1686D9] focus:outline-none"
            >
              <option value="all">{t(lang, 'archiveFilterAll')}</option>
              {CATEGORY_FILTER_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {lang === 'ar' ? c.ar : c.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
              {t(lang, 'archiveFilterDentist')}
            </label>
            <select
              value={dentistId}
              onChange={(e) => {
                setDentistId(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs text-[#19324A] focus:border-[#1686D9] focus:outline-none"
            >
              <option value="all">{t(lang, 'archiveFilterAll')}</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'ar' ? d.fullNameAr : d.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
              {t(lang, 'archiveFilterBranch')}
            </label>
            <select
              value={branchId}
              onChange={(e) => {
                setBranchId(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs text-[#19324A] focus:border-[#1686D9] focus:outline-none"
            >
              <option value="all">{t(lang, 'archiveFilterAll')}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {lang === 'ar' ? b.nameAr : b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6D8295] mb-1">
              {t(lang, 'archiveFilterStatus')}
            </label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as typeof status);
                setPage(1);
              }}
              className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] px-2.5 text-xs text-[#19324A] focus:border-[#1686D9] focus:outline-none"
            >
              <option value="all_approved">
                {lang === 'ar' ? 'جميع الإجراءات المعتمدة' : 'All Approved'}
              </option>
              <option value="approved">{lang === 'ar' ? 'معتمد (غير مفوتر)' : 'Approved Only'}</option>
              <option value="invoiced">{lang === 'ar' ? 'معتمد ومفوتر' : 'Invoiced Only'}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-[#6D8295]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t(lang, 'archiveFilterSearch')}
              className="w-full min-h-[38px] rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] ps-9 pe-3 text-xs text-[#19324A] placeholder:text-[#98ACBE] focus:border-[#1686D9] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[38px] rounded-lg border border-[#DCEAF3] bg-white px-3.5 text-xs font-medium text-[#52677D] hover:text-[#142D4E] hover:bg-[#F1F8FC] whitespace-nowrap"
          >
            {lang === 'ar' ? 'مسح الفلاتر' : 'Clear Filters'}
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-[#D9535D]/35 bg-[#D9535D]/8 px-4 py-3 text-xs text-[#9E2A33]">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isOpen = activeTooltip === card.id;
          return (
            <div
              key={card.id}
              className="relative rounded-2xl border border-[#DCEAF3] bg-white p-4 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#6D8295] leading-snug">{card.title}</span>
                <button
                  type="button"
                  onClick={() => setActiveTooltip((cur) => (cur === card.id ? null : card.id))}
                  onBlur={() => setActiveTooltip(null)}
                  aria-label={card.formula}
                  title={card.formula}
                  className="text-[#98ACBE] hover:text-[#1686D9] shrink-0 print:hidden"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </div>

              {loading && !summary ? (
                <div className="h-7 w-20 rounded bg-[#EBF6FD] animate-pulse" />
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="text-lg font-bold text-[#142D4E] tabular-nums truncate">{card.value}</div>
                  <Icon className="h-4 w-4 text-[#1686D9] shrink-0" />
                </div>
              )}

              <div className={`text-[11px] font-medium tabular-nums truncate ${card.subTone}`}>{card.sub}</div>

              {isOpen && (
                <div className="absolute z-30 top-full mt-1.5 inset-x-0 rounded-xl border border-[#DCEAF3] bg-[#142D4E] p-2.5 text-[11px] leading-relaxed text-white shadow-lg">
                  {card.formula}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Monthly Charts Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Monthly Treatment Frequency */}
        <div className="rounded-2xl border border-[#DCEAF3] bg-white p-5 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#142D4E]">{t(lang, 'archiveFreqTitle')}</h3>
              <p className="text-[11px] text-[#6D8295] mt-0.5">
                {lang === 'ar'
                  ? 'الأعداد تمثل إجراءات معتمدة فريدة (*) تعني الشهر الجاري غير المكتمل'
                  : 'Distinct approved procedures (* marks current partial month)'}
              </p>
            </div>
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-[#DCEAF3] bg-[#F8FCFF] p-0.5 print:hidden">
              {(
                [
                  { id: 'stacked', label: t(lang, 'archiveChartStacked') },
                  { id: 'bar', label: t(lang, 'archiveChartBar') },
                  { id: 'line', label: t(lang, 'archiveChartLine') },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMode(m.id)}
                  className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    chartMode === m.id ? 'bg-white text-[#1686D9] shadow-xs' : 'text-[#6D8295] hover:text-[#142D4E]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {loading && !frequency ? (
            <div className="h-[260px] sm:h-[290px] rounded-xl bg-[#F1F8FC] animate-pulse" />
          ) : freqSeries.length === 0 || activeCategories.length === 0 ? (
            <div className="h-[260px] sm:h-[290px] rounded-xl border border-dashed border-[#DCEAF3] bg-[#F8FCFF] flex flex-col items-center justify-center text-center p-6">
              <Archive className="h-8 w-8 text-[#98ACBE] mb-2" />
              <p className="text-sm font-semibold text-[#142D4E]">{t(lang, 'archiveEmptyTitle')}</p>
              <p className="text-xs text-[#6D8295] mt-1 max-w-sm">{t(lang, 'archiveEmptyDesc')}</p>
            </div>
          ) : (
            <div className="h-[260px] sm:h-[290px] w-full min-w-0" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'line' ? (
                  <LineChart data={freqSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5F0F7" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6D8295' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6D8295' }} />
                    <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#DCEAF3', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {activeCategories.map((cat) => (
                      <Line
                        key={cat.code}
                        type="monotone"
                        dataKey={cat.code}
                        name={lang === 'ar' ? cat.labelAr : cat.labelEn}
                        stroke={cat.color}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    ))}
                  </LineChart>
                ) : (
                  <BarChart data={freqSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5F0F7" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6D8295' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6D8295' }} />
                    <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#DCEAF3', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {activeCategories.map((cat) => (
                      <Bar
                        key={cat.code}
                        dataKey={cat.code}
                        name={lang === 'ar' ? cat.labelAr : cat.labelEn}
                        fill={cat.color}
                        stackId={chartMode === 'stacked' ? 'total' : undefined}
                        radius={chartMode === 'bar' ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                      />
                    ))}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Procedures vs Treatment Visits Growth Trends */}
        <div className="rounded-2xl border border-[#DCEAF3] bg-white p-5 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#142D4E]">{t(lang, 'archiveTrendsTitle')}</h3>
              <p className="text-[11px] text-[#6D8295] mt-0.5">
                {lang === 'ar'
                  ? 'مقارنة عدد الإجراءات المعتمدة مع الزيارات العلاجية الفريدة'
                  : 'Compares approved procedures against distinct treatment visits'}
              </p>
            </div>
            {trends?.qoq && (
              <div className="text-end text-[11px]">
                <div className="text-[#6D8295]">{lang === 'ar' ? 'ربع بربع (زيارات)' : 'QoQ Visits'}</div>
                <div className={`font-bold tabular-nums ${formatGrowthDisplay(trends.qoq.growth, lang).tone}`}>
                  {formatGrowthDisplay(trends.qoq.growth, lang).text}
                </div>
              </div>
            )}
          </div>

          {loading && !trends ? (
            <div className="h-[260px] sm:h-[290px] rounded-xl bg-[#F1F8FC] animate-pulse" />
          ) : trendSeries.length === 0 ? (
            <div className="h-[260px] sm:h-[290px] rounded-xl border border-dashed border-[#DCEAF3] bg-[#F8FCFF] flex items-center justify-center text-xs text-[#6D8295]">
              {t(lang, 'archiveGrowthNoData')}
            </div>
          ) : (
            <div className="h-[260px] sm:h-[290px] w-full min-w-0" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5F0F7" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6D8295' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6D8295' }} />
                  <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#DCEAF3', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="procedureCount"
                    name={lang === 'ar' ? 'الإجراءات المعتمدة' : 'Approved Procedures'}
                    stroke="#1686D9"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="visitCount"
                    name={lang === 'ar' ? 'الزيارات العلاجية' : 'Treatment Visits'}
                    stroke="#35B6D2"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="patientCount"
                    name={lang === 'ar' ? 'المرضى الفريدون' : 'Unique Patients'}
                    stroke="#20A67A"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Top Treatments Table + Monthly Growth Table */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCEAF3] flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#142D4E]">{t(lang, 'archiveTopTreatmentsTitle')}</h3>
            <span className="text-[11px] font-mono text-[#6D8295] tabular-nums">{treatments.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-xs">
              <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
                <tr>
                  <th className="text-start font-semibold px-4 py-2.5">{lang === 'ar' ? 'العلاج' : 'Procedure'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'إجراءات' : 'Proc.'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'زيارات' : 'Visits'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'مرضى' : 'Patients'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'الحصة' : 'Share'}</th>
                  <th className="text-end font-semibold px-4 py-2.5">USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2F7]">
                {treatments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#6D8295]">
                      {t(lang, 'archiveEmptyTitle')}
                    </td>
                  </tr>
                ) : (
                  treatments.map((tr) => (
                    <tr key={tr.templateId} className="hover:bg-[#F8FCFF]">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#142D4E]">
                          {lang === 'ar' ? tr.nameAr : tr.name}
                        </div>
                        <div className="text-[11px] text-[#6D8295]">
                          {lang === 'ar' ? tr.categoryMeta.labelAr : tr.categoryMeta.labelEn}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-end font-mono font-semibold text-[#142D4E] tabular-nums">
                        {tr.procedureCount}
                      </td>
                      <td className="px-3 py-2.5 text-end font-mono text-[#52677D] tabular-nums">{tr.visitCount}</td>
                      <td className="px-3 py-2.5 text-end font-mono text-[#52677D] tabular-nums">{tr.patientCount}</td>
                      <td className="px-3 py-2.5 text-end font-mono text-[#1686D9] tabular-nums">
                        {tr.sharePercent.toFixed(1)}%
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono text-[#142D4E] tabular-nums">
                        {formatMoney(tr.totalRevenueUSD, 'USD')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Monthly Growth Table */}
        <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCEAF3] flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#142D4E]">
              {lang === 'ar' ? 'جدول النمو الشهري (مقارنة بالشهر السابق)' : 'Month-over-Month Growth Table'}
            </h3>
            <span className="text-[11px] text-[#6D8295]">
              * {t(lang, 'archiveCurrentMonthTag')}
            </span>
          </div>
          <div className="overflow-x-auto max-h-[340px]">
            <table className="w-full min-w-[460px] text-xs">
              <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3] sticky top-0">
                <tr>
                  <th className="text-start font-semibold px-4 py-2.5">{lang === 'ar' ? 'الشهر' : 'Month'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'إجراءات' : 'Proc.'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'زيارات' : 'Visits'}</th>
                  <th className="text-end font-semibold px-3 py-2.5">{lang === 'ar' ? 'مرضى' : 'Patients'}</th>
                  <th className="text-end font-semibold px-4 py-2.5">{lang === 'ar' ? 'النمو' : 'Growth'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2F7]">
                {(trends?.trend ?? [])
                  .slice()
                  .reverse()
                  .map((pt) => {
                    const g = formatGrowthDisplay(pt.procedureGrowth, lang);
                    return (
                      <tr key={pt.month} className="hover:bg-[#F8FCFF]">
                        <td className="px-4 py-2.5 font-mono text-[#142D4E] tabular-nums whitespace-nowrap">
                          {pt.month}{' '}
                          {pt.isCurrentMonth && (
                            <span className="text-[10px] font-sans text-[#1686D9] font-semibold">
                              * {t(lang, 'archiveCurrentMonthTag')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-end font-mono font-semibold text-[#142D4E] tabular-nums">
                          {pt.procedureCount}
                        </td>
                        <td className="px-3 py-2.5 text-end font-mono text-[#52677D] tabular-nums">{pt.visitCount}</td>
                        <td className="px-3 py-2.5 text-end font-mono text-[#52677D] tabular-nums">{pt.patientCount}</td>
                        <td className={`px-4 py-2.5 text-end font-semibold tabular-nums whitespace-nowrap ${g.tone}`}>
                          {g.text}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Detailed Approved Execution Archive Table */}
      <section className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCEAF3] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#142D4E]">{t(lang, 'archiveDetailTitle')}</h3>
            <p className="text-[11px] text-[#6D8295] mt-0.5 tabular-nums">
              {casesData
                ? lang === 'ar'
                  ? `إجمالي السجلات المطابقة: ${casesData.pagination.total}`
                  : `Total matching approved records: ${casesData.pagination.total}`
                : '—'}
            </p>
          </div>
        </div>

        <div className="md:hidden divide-y divide-[#EBF2F7] text-xs">
          {!casesData || casesData.rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-[#6D8295]">
              {loading ? t(lang, 'loadingWorkspace') : t(lang, 'archiveEmptyTitle')}
            </div>
          ) : (
            casesData.rows.map((row) => (
              <div key={row.executionId} className="p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#142D4E]">{lang === 'ar' ? row.patientNameAr : row.patientName}</div>
                    <div className="text-[11px] font-mono text-[#6D8295]">{row.fileNumber}</div>
                  </div>
                  <span className="font-mono font-semibold text-[#142D4E] tabular-nums shrink-0">
                    {formatMoney(row.reportingPriceUSD, 'USD')}
                  </span>
                </div>
                <div className="font-medium text-[#142D4E]">
                  {lang === 'ar' ? row.treatmentNameAr : row.treatmentName}
                  {row.toothNumber ? ` · #${row.toothNumber}` : ''}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6D8295]">
                  <span>
                    {lang === 'ar' ? row.dentistNameAr : row.dentistName} · {row.approvedAt ? kwDate(row.approvedAt) : '—'}
                  </span>
                  <span className={`font-semibold ${row.status === 'invoiced' ? 'text-[#20A67A]' : 'text-[#1686D9]'}`}>
                    {formatStatusLabel(row.status, lang)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[780px] text-xs">
            <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
              <tr>
                <th className="text-start font-semibold px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('approvedAt')}
                    className="inline-flex items-center gap-1 hover:text-[#142D4E]"
                  >
                    <span>{lang === 'ar' ? 'تاريخ الاعتماد' : 'Approved At'}</span>
                    {sortBy === 'approvedAt' &&
                      (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                </th>
                <th className="text-start font-semibold px-3 py-3">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="text-start font-semibold px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-[#142D4E]"
                  >
                    <span>{lang === 'ar' ? 'الفئة والإجراء' : 'Category & Procedure'}</span>
                    {sortBy === 'category' &&
                      (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                </th>
                <th className="text-center font-semibold px-3 py-3 whitespace-nowrap">{lang === 'ar' ? 'السن' : 'Tooth'}</th>
                <th className="text-start font-semibold px-3 py-3">{lang === 'ar' ? 'الطبيب' : 'Dentist'}</th>
                <th className="text-center font-semibold px-3 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-[#142D4E]"
                  >
                    <span>{lang === 'ar' ? 'الحالة' : 'Status'}</span>
                    {sortBy === 'status' &&
                      (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                </th>
                <th className="text-end font-semibold px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-[#142D4E]"
                  >
                    <span>USD</span>
                    {sortBy === 'price' &&
                      (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2F7]">
              {!casesData || casesData.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#6D8295]">
                    {loading ? t(lang, 'loadingWorkspace') : t(lang, 'archiveEmptyTitle')}
                  </td>
                </tr>
              ) : (
                casesData.rows.map((row) => (
                  <tr key={row.executionId} className="hover:bg-[#F8FCFF]">
                    <td className="px-4 py-3 font-mono text-[#52677D] tabular-nums whitespace-nowrap">
                      {row.approvedAt ? kwDate(row.approvedAt) : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-[#142D4E]">
                        {lang === 'ar' ? row.patientNameAr : row.patientName}
                      </div>
                      <div className="text-[11px] font-mono text-[#6D8295]">{row.fileNumber}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-[#142D4E]">
                        {lang === 'ar' ? row.treatmentNameAr : row.treatmentName}
                      </div>
                      <div className="text-[11px] text-[#6D8295]">
                        {lang === 'ar' ? row.categoryMeta.labelAr : row.categoryMeta.labelEn}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-[#52677D] tabular-nums whitespace-nowrap">
                      {row.toothNumber ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-[#52677D] whitespace-nowrap">
                      {lang === 'ar' ? row.dentistNameAr : row.dentistName}
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold ${
                          row.status === 'invoiced' ? 'text-[#20A67A]' : 'text-[#1686D9]'
                        }`}
                      >
                        {formatStatusLabel(row.status, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end font-mono font-semibold text-[#142D4E] tabular-nums whitespace-nowrap">
                      {formatMoney(row.reportingPriceUSD, 'USD')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {casesData && casesData.pagination.totalPages > 1 && (
          <div className="px-4 sm:px-5 py-3 border-t border-[#DCEAF3] flex flex-wrap items-center justify-between gap-3 print:hidden">
            <span className="text-xs text-[#6D8295] tabular-nums">
              {lang === 'ar'
                ? `صفحة ${casesData.pagination.page} من ${casesData.pagination.totalPages}`
                : `Page ${casesData.pagination.page} of ${casesData.pagination.totalPages}`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-medium text-[#142D4E] hover:bg-[#EBF6FD] disabled:opacity-40"
              >
                {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
                <span>{lang === 'ar' ? 'السابق' : 'Prev'}</span>
              </button>
              <button
                type="button"
                disabled={page >= casesData.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-medium text-[#142D4E] hover:bg-[#EBF6FD] disabled:opacity-40"
              >
                <span>{lang === 'ar' ? 'التالي' : 'Next'}</span>
                {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
