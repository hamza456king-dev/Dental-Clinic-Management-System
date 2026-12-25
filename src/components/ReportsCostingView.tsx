import { useState } from 'react';
import { AlertTriangle, BarChart3, Calculator, FileSpreadsheet, ShieldCheck, UserPlus } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  calculateMarginPercent,
  calculateTargetPrice,
  cmpDec,
  divDec,
  formatDecimalString,
  mulDec,
  parseDecimal,
  roundCurrency,
  subDec,
} from '../lib/decimal.ts';
import type {
  AuditLog,
  CostSnapshot,
  InventoryValuationRow,
  Lang,
  MaterialUsageRow,
  Patient,
  ProcedureExecution,
  ReportSummary,
  ReportVarianceBreakdown,
  StaffUser,
} from '../types/clinic.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import {
  formatAuditActionLabel,
  formatAuditActor,
  formatAuditId,
  formatClinicDateTime,
  formatEntityRef,
  formatEntityTypeLabel,
  formatIncompleteReason,
  formatRoleLabel,
  localizeApiError,
} from '../i18n/statusLabels.ts';
import { CostEstimatorView } from './CostEstimatorView.tsx';

interface ReportsCostingViewProps {
  lang: Lang;
  summary: ReportSummary;
  snapshots: CostSnapshot[];
  varianceBreakdown?: ReportVarianceBreakdown | null;
  auditLogs: AuditLog[];
  staff: StaffUser[];
  inventoryValuation: InventoryValuationRow[];
  materialUsage: MaterialUsageRow[];
  patients?: Patient[];
  executions?: ProcedureExecution[];
  onRefresh: () => Promise<void>;
}

export function ReportsCostingView({
  lang,
  summary,
  snapshots,
  varianceBreakdown = null,
  auditLogs,
  staff,
  inventoryValuation,
  materialUsage,
  patients = [],
  executions = [],
  onRefresh,
}: ReportsCostingViewProps) {
  const [sectionTab, setSectionTab] = useState<'reports' | 'estimator'>('estimator');
  // Interactive Target Margin & Costing Calculator (starts clean, no sample numbers)
  const [calcCost, setCalcCost] = useState('');
  const [calcMargin, setCalcMargin] = useState('');
  const [calcPrice, setCalcPrice] = useState('');

  const [packPrice, setPackPrice] = useState('');
  const [packUnits, setPackUnits] = useState('');
  const [usedUnits, setUsedUnits] = useState('');

  const [hourlyRate, setHourlyRate] = useState('');
  const [minutesWorked, setMinutesWorked] = useState('');

  // Add Staff / RBAC invitation state
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffNameAr, setStaffNameAr] = useState('');
  const [staffNameEn, setStaffNameEn] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'dentist' | 'assistant' | 'receptionist' | 'inventory_manager' | 'accountant' | 'clinic_admin'>('dentist');
  const [staffSpecialty, setStaffSpecialty] = useState('');
  const [staffHourlyRate, setStaffHourlyRate] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffMsg, setStaffMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  let targetPriceDisplay = '—';
  if (calcCost.trim() && calcMargin.trim()) {
    try {
      targetPriceDisplay = `$${calculateTargetPrice(calcCost.trim(), calcMargin.trim())}`;
    } catch {
      targetPriceDisplay = t(lang, 'notCalculable');
    }
  }

  let matCostDisplay = '—';
  if (packPrice.trim() && packUnits.trim() && usedUnits.trim()) {
    try {
      matCostDisplay = formatMoney(mulDec(divDec(packPrice.trim(), packUnits.trim(), 6), usedUnits.trim(), 2), 'USD');
    } catch {
      matCostDisplay = '—';
    }
  }

  let laborCostDisplay = '—';
  if (hourlyRate.trim() && minutesWorked.trim()) {
    try {
      laborCostDisplay = formatMoney(mulDec(hourlyRate.trim(), divDec(minutesWorked.trim(), '60', 6), 2), 'USD');
    } catch {
      laborCostDisplay = '—';
    }
  }

  let simProfit = '—';
  let simMargin: string | null = null;
  if (calcPrice.trim() && calcCost.trim()) {
    try {
      const priceRounded = roundCurrency(calcPrice.trim(), 'USD');
      const costRounded = roundCurrency(calcCost.trim(), 'USD');
      const profitRounded = subDec(priceRounded, costRounded, 2);
      simProfit = formatMoney(profitRounded, 'USD');
      simMargin = calculateMarginPercent(profitRounded, priceRounded);
    } catch {
      simProfit = '—';
      simMargin = null;
    }
  }

  // Real-data Chart 1: Estimated Plan Cost vs Actual Approved Cost vs Net Production (USD)
  const estPlanScaled = parseDecimal(summary.totalEstimatedPlanCostUSD ?? '0');
  const actualCostScaled = parseDecimal(summary.totalActualCostUSD ?? '0');
  const prodScaled = parseDecimal(summary.totalProductionUSD ?? '0');
  const maxCostChart = [estPlanScaled, actualCostScaled, prodScaled].reduce((a, b) => (b > a ? b : a), 0n);

  const calcBarPct = (v: bigint, max: bigint) => {
    if (max <= 0n || v <= 0n) return 0;
    return Math.min(100, Math.max(4, Number((v * 100n) / max)));
  };

  // Real-data Chart 2: Top Consumed Materials by Cost (Approved Executions Only)
  const maxUsageScaled = materialUsage.reduce((max, r) => {
    const c = parseDecimal(r.totalCostUSD);
    return c > max ? c : max;
  }, 0n);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffEmail.trim() || !staffNameAr.trim()) return;
    setStaffBusy(true);
    setStaffMsg(null);
    try {
      const res = await authFetch('/api/v1/staff', {
        method: 'POST',
        body: JSON.stringify({
          email: staffEmail.trim().toLowerCase(),
          fullName: (staffNameEn || staffNameAr).trim(),
          fullNameAr: staffNameAr.trim(),
          password: staffPassword,
          role: staffRole,
          specialty: staffSpecialty.trim() || undefined,
          hourlyRate: staffHourlyRate.trim() || '0.00',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStaffMsg({ type: 'err', text: localizeApiError(data.error || 'Failed to add staff member', lang) });
      } else {
        setStaffEmail('');
        setStaffNameAr('');
        setStaffNameEn('');
        setStaffPassword('');
        setStaffSpecialty('');
        setStaffHourlyRate('');
        setShowAddStaff(false);
        setStaffMsg({
          type: 'ok',
          text:
            lang === 'ar'
              ? 'تم تسجيل عضو الفريق بنجاح. يمكنه الآن تسجيل الدخول ببريده الإلكتروني.'
              : 'Staff member registered and allowed to sign in with their email.',
        });
        await onRefresh();
      }
    } finally {
      setStaffBusy(false);
    }
  };

  const handleToggleStaffActive = async (member: StaffUser) => {
    await authFetch(`/api/v1/staff/${member.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !member.isActive }),
    });
    await onRefresh();
  };

  const handleExportCsv = async () => {
    const header = 'ExecutionId,MaterialsCost,LaborCost,ExternalLabCost,OverheadCost,DepreciationCost,TotalActualCost,NetRevenue,Profit,MarginPercent,Status\n';
    const fmtCsv = (v: string) => formatDecimalString(v, 2, false);
    const rows = snapshots
      .map(
        (s) =>
          `${s.executionId},${fmtCsv(s.materialsCost)},${fmtCsv(s.laborCost)},${fmtCsv(s.externalLabCost)},${fmtCsv(s.overheadCost)},${fmtCsv(s.depreciationCost)},${fmtCsv(s.totalActualCost)},${fmtCsv(s.netRevenue)},${s.isIncomplete ? 'INCOMPLETE_COST' : fmtCsv(s.profit)},${s.isIncomplete || !s.marginPercent ? 'N/A' : s.marginPercent},${s.isIncomplete ? 'INCOMPLETE' : 'COMPLETE'}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dental-clinic-profitability-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    await authFetch('/api/v1/reports/export-log', {
      method: 'POST',
      body: JSON.stringify({ format: 'csv', rowCount: snapshots.length }),
    }).catch(() => null);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#DCEAF3] pb-3">
        <button
          type="button"
          onClick={() => setSectionTab('estimator')}
          className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            sectionTab === 'estimator'
              ? 'bg-[#1686D9] text-white'
              : 'border border-[#DCEAF3] bg-white text-[#142D4E] hover:bg-[#F1F8FC]'
          }`}
        >
          <Calculator className="h-4 w-4" />
          <span>{lang === 'ar' ? 'حساب التكلفة التقديرية تلقائياً' : 'Automatic Cost Estimator'}</span>
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('reports')}
          className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            sectionTab === 'reports'
              ? 'bg-[#1686D9] text-white'
              : 'border border-[#DCEAF3] bg-white text-[#142D4E] hover:bg-[#F1F8FC]'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          <span>{lang === 'ar' ? 'التقارير والربحية والتدقيق' : 'Reports, Profitability & Audit'}</span>
        </button>
      </div>

      {sectionTab === 'estimator' ? (
        <CostEstimatorView lang={lang} patients={patients} executions={executions} />
      ) : (
        <>
      {/* Financial & Profitability Summary */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-4">
          <div className="text-xs text-[#52677D]">{t(lang, 'totalProduction')}</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-[#142D4E]">{formatMoney(summary.totalProductionUSD)}</div>
        </div>
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-4">
          <div className="text-xs text-[#52677D]">{t(lang, 'totalCollections')}</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700">{formatMoney(summary.totalCollectionsUSD)}</div>
        </div>
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-4">
          <div className="text-xs text-[#52677D]">{t(lang, 'totalReceivables')}</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-amber-700">{formatMoney(summary.totalReceivablesUSD)}</div>
        </div>
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-4">
          <div className="text-xs text-[#52677D]">{lang === 'ar' ? 'التكلفة الفعلية' : 'Actual Cost'}</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-[#142D4E]">{formatMoney(summary.totalActualCostUSD)}</div>
        </div>
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-4">
          <div className="text-xs text-[#52677D]">{lang === 'ar' ? 'ربح الإجراءات' : 'Procedure Profit'}</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-[#1686D9]">{formatMoney(summary.totalProfitUSD)}</div>
        </div>
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-4">
          <div className="text-xs text-[#52677D]">{t(lang, 'inventoryValuation')}</div>
          <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-[#142D4E]">
            {formatMoney(summary.totalInventoryValuationUSD ?? '0.00')}
          </div>
        </div>
      </div>

      {(summary.incompleteSnapshotCount ?? 0) > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-2 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {lang === 'ar'
              ? `يوجد ${summary.incompleteSnapshotCount} لقطة تكلفة بحالة "${t(lang, 'costIncomplete')}" — مستثناة من ربح الإجراءات المعتمد حتى استكمال البيانات.`
              : `${summary.incompleteSnapshotCount} snapshot(s) flagged as "${t(lang, 'costIncomplete')}" and excluded from finalized profit totals.`}
          </span>
        </div>
      )}

      {/* Real-Data Visual Analytics (Explicit USD currency & source scope) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-[#1686D9]" />
            <h2 className="text-sm font-semibold text-[#142D4E]">{t(lang, 'expectedVsActualChart')}</h2>
          </div>
          <p className="text-xs text-[#52677D] mb-4">{t(lang, 'currencyNoteUSD')}</p>

          {maxCostChart === 0n && (!varianceBreakdown || varianceBreakdown.source === 'none') && (summary.draftExecutionCount ?? 0) === 0 ? (
            <div className="py-6 text-center text-xs text-[#52677D]">
              {lang === 'ar' ? 'لا توجد خطط علاجية أو تقديرات أو إجراءات لعرضها.' : 'No plans, estimates, or executions to compare yet.'}
            </div>
          ) : (
            <div className="space-y-4">
              {[
                {
                  label: lang === 'ar' ? 'التكلفة التقديرية (بنود الخطط)' : 'Estimated Plan Cost (Plan Items)',
                  val: summary.totalEstimatedPlanCostUSD ?? '0.00',
                  pct: calcBarPct(estPlanScaled, maxCostChart),
                  color: '#35B6D2',
                },
                {
                  label: lang === 'ar' ? 'التكلفة الفعلية المعتمدة (M+L+E+O+D)' : 'Actual Approved Cost (M+L+E+O+D)',
                  val: summary.totalActualCostUSD,
                  pct: calcBarPct(actualCostScaled, maxCostChart),
                  color: '#142D4E',
                },
                {
                  label: t(lang, 'totalProduction'),
                  val: summary.totalProductionUSD,
                  pct: calcBarPct(prodScaled, maxCostChart),
                  color: '#1686D9',
                },
              ].map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#142D4E]">{item.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#142D4E]">{formatMoney(item.val, 'USD')}</span>
                  </div>
                  <div className="h-3 w-full rounded bg-[#F1F8FC] border border-[#DCEAF3] overflow-hidden">
                    <div className="h-full rounded" style={{ width: `${item.pct}%`, backgroundColor: item.color }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-[#1686D9]" />
            <h2 className="text-sm font-semibold text-[#142D4E]">{t(lang, 'materialUsageChart')}</h2>
          </div>
          <p className="text-xs text-[#52677D] mb-4">
            {lang === 'ar'
              ? 'محتسب حصراً من حركات الصرف المرتبطة بإجراءات سريرية معتمدة أو مفوترة (USD).'
              : 'Computed strictly from material consumptions on approved/invoiced executions (USD).'}
          </p>

          {materialUsage.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#52677D]">
              {lang === 'ar' ? 'لا يوجد استهلاك مواد معتمد حتى الآن.' : 'No approved material consumptions recorded yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {materialUsage.slice(0, 6).map((row) => {
                const pct = calcBarPct(parseDecimal(row.totalCostUSD), maxUsageScaled);
                return (
                  <div key={row.materialId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#142D4E]">
                        {lang === 'ar' ? row.nameAr : row.name}{' '}
                        <span className="font-mono text-[#52677D]">
                          ({formatDecimalString(row.totalQuantityBase, 2)} {row.baseUnitCode})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#1686D9]">
                        {formatMoney(row.totalCostUSD, 'USD')}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-[#F1F8FC] border border-[#DCEAF3] overflow-hidden">
                      <div className="h-full rounded bg-[#1686D9]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Line-by-line Actual vs Estimated Variance Breakdown */}
      {varianceBreakdown && (varianceBreakdown.source !== 'none' || varianceBreakdown.hasActuals || varianceBreakdown.draftExecutionCount > 0) && (
        <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCEAF3] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar'
                  ? 'تحليل الانحراف: الفعلي مقابل التقديري (حسب المكوّن)'
                  : 'Actual vs Estimated Variance Breakdown (By Component)'}
              </h2>
              <p className="text-xs text-[#52677D] mt-0.5">
                {varianceBreakdown.source === 'cost_estimates'
                  ? lang === 'ar'
                    ? `المصدر التقديري: ${varianceBreakdown.costEstimateCount} لقطة تقدير محفوظة · الإجراءات المعتمدة: ${varianceBreakdown.approvedExecutionCount}`
                    : `Estimate source: ${varianceBreakdown.costEstimateCount} saved estimate(s) · Approved executions: ${varianceBreakdown.approvedExecutionCount}`
                  : lang === 'ar'
                    ? `المصدر التقديري: ${varianceBreakdown.planItemCount} بند خطة علاجية · الإجراءات المعتمدة: ${varianceBreakdown.approvedExecutionCount}`
                    : `Estimate source: ${varianceBreakdown.planItemCount} treatment plan item(s) · Approved executions: ${varianceBreakdown.approvedExecutionCount}`}
              </p>
            </div>
          </div>

          {(varianceBreakdown.statusNoteAr || varianceBreakdown.statusNoteEn) && (
            <div className="mx-6 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{lang === 'ar' ? varianceBreakdown.statusNoteAr : varianceBreakdown.statusNoteEn}</span>
            </div>
          )}

          <div className="overflow-x-auto mt-3">
            <table className="w-full min-w-[540px] text-sm">
              <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-y border-[#DCEAF3]">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المكوّن' : 'Component'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'التقديري ($)' : 'Estimated ($)'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الفعلي ($)' : 'Actual ($)'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الانحراف ($)' : 'Variance ($)'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الانحراف (%)' : 'Variance (%)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCEAF3]">
                {varianceBreakdown.components.map((row) => (
                  <tr key={row.key} className="hover:bg-[#F1F8FC]/60">
                    <td className="py-2.5 px-4 font-medium text-[#142D4E]">{lang === 'ar' ? row.labelAr : row.labelEn}</td>
                    <td className="py-2.5 px-4 text-end font-mono tabular-nums text-[#142D4E]">{formatMoney(row.estimatedUSD, 'USD')}</td>
                    <td className="py-2.5 px-4 text-end font-mono tabular-nums text-[#142D4E]">{formatMoney(row.actualUSD, 'USD')}</td>
                    <td className="py-2.5 px-4 text-end font-mono tabular-nums font-semibold text-[#1686D9]">{formatMoney(row.varianceUSD, 'USD')}</td>
                    <td className="py-2.5 px-4 text-end font-mono tabular-nums text-[#52677D]">
                      {row.variancePct !== null ? `${Number(row.variancePct) > 0 ? '+' : ''}${row.variancePct}%` : '—'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#F8FCFF] font-bold border-t-2 border-[#DCEAF3]">
                  <td className="py-3 px-4 text-[#142D4E]">{lang === 'ar' ? varianceBreakdown.total.labelAr : varianceBreakdown.total.labelEn}</td>
                  <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E]">{formatMoney(varianceBreakdown.total.estimatedUSD, 'USD')}</td>
                  <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E]">{formatMoney(varianceBreakdown.total.actualUSD, 'USD')}</td>
                  <td className="py-3 px-4 text-end font-mono tabular-nums text-[#1686D9]">{formatMoney(varianceBreakdown.total.varianceUSD, 'USD')}</td>
                  <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E]">
                    {varianceBreakdown.total.variancePct !== null
                      ? `${Number(varianceBreakdown.total.variancePct) > 0 ? '+' : ''}${varianceBreakdown.total.variancePct}%`
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Inventory Valuation Table */}
      {inventoryValuation.length > 0 && (
        <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCEAF3] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'inventoryValuation')}</h2>
            <span className="font-mono tabular-nums text-sm font-bold text-[#1686D9]">
              {formatMoney(summary.totalInventoryValuationUSD ?? '0.00', 'USD')}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-sm">
              <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">SKU</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'المادة' : 'Material'}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الرصيد الصالح المتبقي' : 'Valid Remaining Qty'}</th>
                  <th className="py-3 px-4 text-end font-medium">{t(lang, 'inventoryValuation')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCEAF3]">
                {inventoryValuation.map((row) => (
                  <tr key={row.materialId} className="hover:bg-[#F1F8FC]/60">
                    <td className="py-3 px-4 font-mono text-xs text-[#52677D]">{row.sku}</td>
                    <td className="py-3 px-4 font-medium text-[#142D4E]">{lang === 'ar' ? row.nameAr : row.name}</td>
                    <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E]">
                      {formatDecimalString(row.validRemainingQty, 2)} {row.baseUnitCode}
                    </td>
                    <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#1686D9]">
                      {formatMoney(row.valuationUSD, 'USD')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Exact Financial & Costing Calculator */}
      <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-[#1686D9]" />
            <h2 className="text-base font-semibold text-[#142D4E]">
              {lang === 'ar' ? 'حاسبة التسعير والهامش المستهدف والتكلفة المعيارية (دقة Decimal)' : 'Exact Decimal Costing & Target Margin Calculator'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={snapshots.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3.5 py-2 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#1686D9]" />
            <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-lg bg-[#F1F8FC] border border-[#DCEAF3] p-4 space-y-2.5 min-w-0">
            <div className="text-xs font-semibold text-[#142D4E]">{lang === 'ar' ? 'تكلفة المادة المستهلكة' : 'Material Consumption Cost'}</div>
            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2">
              <input type="text" value={packPrice} onChange={(e) => setPackPrice(e.target.value)} placeholder={lang === 'ar' ? 'سعر العبوة' : 'Pack $'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
              <input type="text" value={packUnits} onChange={(e) => setPackUnits(e.target.value)} placeholder={lang === 'ar' ? 'الوحدات' : 'Units'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
              <input type="text" value={usedUnits} onChange={(e) => setUsedUnits(e.target.value)} placeholder={lang === 'ar' ? 'المستهلك' : 'Used'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#1686D9]">{matCostDisplay}</div>
          </div>

          <div className="rounded-lg bg-[#F1F8FC] border border-[#DCEAF3] p-4 space-y-2.5 min-w-0">
            <div className="text-xs font-semibold text-[#142D4E]">{lang === 'ar' ? 'تكلفة العمالة المباشرة' : 'Direct Labor Cost'}</div>
            <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2">
              <input type="text" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} placeholder={lang === 'ar' ? 'أجرة الساعة USD' : 'USD/hr'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
              <input type="text" value={minutesWorked} onChange={(e) => setMinutesWorked(e.target.value)} placeholder={lang === 'ar' ? 'الدقائق' : 'Minutes'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#1686D9]">{laborCostDisplay}</div>
          </div>

          <div className="rounded-lg bg-[#F1F8FC] border border-[#DCEAF3] p-4 space-y-2.5 min-w-0">
            <div className="text-xs font-semibold text-[#142D4E]">{lang === 'ar' ? 'السعر المستهدف والهامش' : 'Target Price & Margin'}</div>
            <div className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2">
              <input type="text" value={calcCost} onChange={(e) => setCalcCost(e.target.value)} placeholder={lang === 'ar' ? 'التكلفة' : 'Cost'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
              <input type="text" value={calcMargin} onChange={(e) => setCalcMargin(e.target.value)} placeholder={lang === 'ar' ? 'الهامش %' : 'Margin %'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
              <input type="text" value={calcPrice} onChange={(e) => setCalcPrice(e.target.value)} placeholder={lang === 'ar' ? 'السعر' : 'Price'} className="min-w-0 rounded border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs font-mono" />
            </div>
            <div className="text-xs font-mono tabular-nums text-[#142D4E]">
              {lang === 'ar' ? 'السعر المستهدف:' : 'Target:'} <span className="font-bold text-[#1686D9]">{targetPriceDisplay}</span> · {lang === 'ar' ? 'الربح:' : 'Profit:'} <span className="font-bold text-emerald-700">{simProfit}{simMargin ? ` (${simMargin}%)` : ''}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Traceable Procedure Profitability Ledger */}
      <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCEAF3]">
          <h2 className="text-base font-semibold text-[#142D4E]">
            {lang === 'ar' ? 'تقرير ربحية الإجراءات الفعلية (M + L + E + O + D)' : 'Traceable Procedure Profitability (M+L+E+O+D)'}
          </h2>
        </div>
        {snapshots.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#52677D]">
            {lang === 'ar'
              ? 'لا توجد لقطات تكلفة وربحية بعد. تُنشأ اللقطات تلقائياً عند اعتماد تنفيذ الإجراءات السريرية.'
              : 'No profitability snapshots yet. Snapshots are computed automatically upon execution approval.'}
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-[#DCEAF3]">
              {snapshots.map((s) => (
                <div key={s.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono font-semibold text-[#142D4E]">{formatEntityRef(s.executionId, lang)}</span>
                    <span className="font-mono font-bold text-emerald-700">
                      {s.isIncomplete ? '—' : formatMoney(s.profit)} ({s.isIncomplete || !s.marginPercent ? t(lang, 'notCalculable') : `${s.marginPercent}%`})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[#52677D] font-mono">
                    <span>M: {formatMoney(s.materialsCost)}</span>
                    <span>L: {formatMoney(s.laborCost)}</span>
                    <span>E: {formatMoney(s.externalLabCost)}</span>
                    <span>O: {formatMoney(s.overheadCost)}</span>
                    <span>D: {formatMoney(s.depreciationCost)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#DCEAF3]/60 font-mono">
                    <span className="text-[#142D4E]">
                      {lang === 'ar' ? 'التكلفة:' : 'Cost:'} {s.isIncomplete ? t(lang, 'costIncomplete') : formatMoney(s.totalActualCost)}
                    </span>
                    <span className="font-semibold text-[#1686D9]">
                      {lang === 'ar' ? 'الإيراد:' : 'Rev:'} {formatMoney(s.netRevenue)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                  <tr>
                    <th className="py-3 px-4 text-start font-medium whitespace-nowrap">Execution ID</th>
                    <th className="py-3 px-4 text-end font-medium">M</th>
                    <th className="py-3 px-4 text-end font-medium">L</th>
                    <th className="py-3 px-4 text-end font-medium">E</th>
                    <th className="py-3 px-4 text-end font-medium">O</th>
                    <th className="py-3 px-4 text-end font-medium">D</th>
                    <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'التكلفة' : 'Cost'}</th>
                    <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'الإيراد' : 'Revenue'}</th>
                    <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'الربح' : 'Profit'}</th>
                    <th className="py-3 px-4 text-end font-medium whitespace-nowrap">{lang === 'ar' ? 'الهامش %' : 'Margin %'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCEAF3]">
                  {snapshots.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F1F8FC]/60">
                      <td className="py-3 px-4 font-mono text-xs text-[#52677D] whitespace-nowrap">{formatEntityRef(s.executionId, lang)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums text-xs whitespace-nowrap">{formatMoney(s.materialsCost)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums text-xs whitespace-nowrap">{formatMoney(s.laborCost)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums text-xs whitespace-nowrap">{formatMoney(s.externalLabCost)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums text-xs whitespace-nowrap">{formatMoney(s.overheadCost)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums text-xs whitespace-nowrap">{formatMoney(s.depreciationCost)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold whitespace-nowrap">
                        {s.isIncomplete ? (
                          <span className="text-amber-700" title={formatIncompleteReason(s.incompleteReason, lang)}>
                            {t(lang, 'costIncomplete')}
                          </span>
                        ) : (
                          formatMoney(s.totalActualCost)
                        )}
                      </td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums whitespace-nowrap">{formatMoney(s.netRevenue)}</td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                        {s.isIncomplete ? '—' : formatMoney(s.profit)}
                      </td>
                      <td className="py-3 px-4 text-end font-mono tabular-nums font-semibold text-[#1686D9] whitespace-nowrap">
                        {s.isIncomplete || !s.marginPercent ? t(lang, 'notCalculable') : `${s.marginPercent}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Staff RBAC & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#DCEAF3] bg-white p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#142D4E] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1686D9] shrink-0" />
              <span>{lang === 'ar' ? 'الفريق والصلاحيات (تعطيل بدون حذف)' : 'Staff & Permissions (Disable Without Deleting)'}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowAddStaff((v) => !v)}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC] whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#1686D9]" />
              <span>{lang === 'ar' ? 'إضافة موظف' : 'Add Staff'}</span>
            </button>
          </div>

          {staffMsg && (
            <div className={`rounded-lg border px-3 py-2 text-xs font-medium ${staffMsg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
              {staffMsg.text}
            </div>
          )}

          {showAddStaff && (
            <form onSubmit={handleAddStaff} className="rounded-lg border border-[#BFE3F8] bg-[#EBF6FD]/50 p-4 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder={lang === 'ar' ? 'البريد الإلكتروني للدخول *' : 'Sign-In Email *'}
                  className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  type="password"
                  required
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف) *' : 'Password (8+ chars) *'}
                  className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as typeof staffRole)} className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs">
                  <option value="dentist">{lang === 'ar' ? 'طبيب أسنان (Dentist)' : 'Dentist'}</option>
                  <option value="assistant">{lang === 'ar' ? 'مساعد طبيب (Assistant)' : 'Assistant'}</option>
                  <option value="receptionist">{lang === 'ar' ? 'استقبال (Receptionist)' : 'Receptionist'}</option>
                  <option value="inventory_manager">{lang === 'ar' ? 'أمين مستودع (Inventory)' : 'Inventory Manager'}</option>
                  <option value="accountant">{lang === 'ar' ? 'محاسب (Accountant)' : 'Accountant'}</option>
                  <option value="clinic_admin">{lang === 'ar' ? 'مدير عيادة (Admin)' : 'Clinic Admin'}</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={staffNameAr}
                  onChange={(e) => setStaffNameAr(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم الكامل بالعربية *' : 'Arabic Full Name *'}
                  className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={staffNameEn}
                  onChange={(e) => setStaffNameEn(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم بالإنجليزية (اختياري)' : 'English Full Name'}
                  className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={staffSpecialty}
                  onChange={(e) => setStaffSpecialty(e.target.value)}
                  placeholder={lang === 'ar' ? 'التخصص (اختياري)' : 'Specialty (optional)'}
                  className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={staffHourlyRate}
                  onChange={(e) => setStaffHourlyRate(e.target.value)}
                  placeholder={lang === 'ar' ? 'أجرة الساعة USD (مثال: 20)' : 'Hourly Rate USD (e.g. 20)'}
                  className="rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddStaff(false)} className="px-3 py-1.5 text-xs text-[#52677D]">
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  disabled={staffBusy || !staffEmail.trim() || !staffNameAr.trim() || !staffPassword}
                  className="rounded-lg bg-[#1686D9] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
                >
                  {lang === 'ar' ? 'حفظ الموظف' : 'Save Staff'}
                </button>
              </div>
            </form>
          )}

          {staff.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#52677D]">
              {lang === 'ar' ? 'لا يوجد موظفون مسجلون.' : 'No staff members registered.'}
            </div>
          ) : (
            <div className="divide-y divide-[#DCEAF3] text-xs">
              {staff.map((m) => (
                <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#142D4E]">{lang === 'ar' ? m.fullNameAr : m.fullName}</div>
                    <div className="text-[#52677D] font-mono break-all sm:break-normal">
                      {formatRoleLabel(m.role, lang)} · {m.email} · ${formatDecimalString(m.hourlyRate, 2)}/hr
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleStaffActive(m)}
                    className={`min-h-[44px] sm:min-h-[32px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      m.isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-[#DCEAF3] bg-[#F1F8FC] text-[#52677D]'
                    }`}
                  >
                    {m.isActive ? (lang === 'ar' ? 'نشط' : 'Active') : lang === 'ar' ? 'معطل' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
          <h3 className="text-sm font-semibold text-[#142D4E] mb-4">{t(lang, 'auditTrail')}</h3>
          {auditLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#52677D]">
              {lang === 'ar' ? 'لا توجد قيود تدقيق بعد.' : 'No audit entries recorded yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#DCEAF3] max-h-80 overflow-y-auto text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#EBF6FD] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1686D9]" dir="ltr">
                        {formatAuditId(log.id, log.chainSeq, Boolean(log.isDemo))}
                      </span>
                      <span className="font-semibold text-[#142D4E]">{formatAuditActionLabel(log.action, lang)}</span>
                      <span className="rounded bg-[#F1F8FC] px-1.5 py-0.5 text-[10px] font-medium text-[#52677D]">
                        {formatEntityTypeLabel(log.entityType, lang)}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#52677D] tabular-nums" dir="ltr">
                      {formatClinicDateTime(log.createdAt, lang)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#52677D]">
                    {lang === 'ar' ? 'الفاعل:' : 'Actor:'}{' '}
                    <strong className="font-medium text-[#142D4E]">
                      {formatAuditActor(log, lang, staff)}
                    </strong>{' '}
                    · {formatEntityRef(log.entityId, lang)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
        </>
      )}
    </div>
  );
}
