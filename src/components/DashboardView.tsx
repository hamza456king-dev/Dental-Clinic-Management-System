import { AlertCircle, ArrowUpRight, BellRing, CalendarClock, CheckCircle2, Clock, PackageX, ShieldAlert } from 'lucide-react';
import { formatDecimalString, parseDecimal } from '../lib/decimal.ts';
import type {
  Appointment,
  CashAccount,
  Chair,
  Lang,
  Material,
  NavTab,
  NotificationJob,
  Patient,
  StaffUser,
} from '../types/clinic.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { formatLocalTime } from '../i18n/statusLabels.ts';
import { getLocalTodayDateStr } from '../lib/validation.ts';

interface DashboardViewProps {
  lang: Lang;
  appointments: Appointment[];
  patients: Patient[];
  staff: StaffUser[];
  chairs: Chair[];
  materials: Material[];
  cashAccounts: CashAccount[];
  notificationJobs: NotificationJob[];
  summary: {
    totalProductionUSD: string;
    totalCollectionsUSD: string;
    totalReceivablesUSD: string;
    totalExpensesUSD: string;
    totalActualCostUSD: string;
    totalProfitUSD: string;
  };
  canViewFinancials?: boolean;
  canViewInventory?: boolean;
  onNavigate: (tab: NavTab) => void;
  onOpenCalendar?: () => void;
}

export function DashboardView({
  lang,
  appointments,
  patients,
  staff,
  chairs,
  materials,
  cashAccounts,
  notificationJobs,
  summary,
  canViewFinancials = true,
  canViewInventory = true,
  onNavigate,
  onOpenCalendar,
}: DashboardViewProps) {
  const todayStr = getLocalTodayDateStr();
  const todaysAppts = appointments.filter((a) => {
    const d = new Date(a.startTime);
    if (Number.isNaN(d.getTime())) return a.startTime.slice(0, 10) === todayStr;
    const localDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return localDay === todayStr;
  });
  const queueAppts = todaysAppts.filter((a) => a.status === 'arrived' || a.status === 'in_chair');

  const alertMaterials = materials.filter(
    (m) => m.isLowStock || m.expiringSoonCount > 0 || m.expiredCount > 0,
  );
  const expiredMaterials = materials.filter((m) => m.expiredCount > 0);

  const getPatientName = (id: string) => {
    const p = patients.find((x) => x.id === id);
    return p ? (lang === 'ar' ? p.fullNameAr : p.fullName) : '—';
  };
  const getStaffName = (id: string) => {
    const s = staff.find((x) => x.id === id);
    return s ? (lang === 'ar' ? s.fullNameAr : s.fullName) : '—';
  };
  const getChairName = (id: string) => {
    const c = chairs.find((x) => x.id === id);
    return c ? c.code : '—';
  };

  // Exact BigInt ratio calculation for the real-data USD overview bars
  const prodScaled = parseDecimal(summary.totalProductionUSD);
  const collScaled = parseDecimal(summary.totalCollectionsUSD);
  const costScaled = parseDecimal(summary.totalActualCostUSD);
  const maxBarScaled = [prodScaled, collScaled, costScaled].reduce((acc, v) => (v > acc ? v : acc), 0n);

  const barWidthPct = (val: bigint): number => {
    if (maxBarScaled <= 0n || val <= 0n) return 0;
    const pct = Number((val * 100n) / maxBarScaled);
    return Math.min(100, Math.max(4, pct));
  };

  return (
    <div className="space-y-6">
      {expiredMaterials.length > 0 && (
        <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3" role="alert">
          <div className="flex items-start gap-2.5">
            <PackageX className="h-5 w-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs text-red-900 dark:text-red-200">
              <div className="font-bold">
                {lang === 'ar'
                  ? `تنبيه حرج: يوجد ${expiredMaterials.length} مادة تحتوي على دفعات منتهية الصلاحية!`
                  : `Critical Alert: ${expiredMaterials.length} material(s) have expired lots!`}
              </div>
              <div className="mt-0.5 text-red-800 dark:text-red-300">
                {lang === 'ar'
                  ? 'تم استبعاد هذه الدفعات تلقائياً من الرصيد المتاح ومن صرف FEFO لمنع استخدامها سريرياً.'
                  : 'Expired lots have been automatically excluded from available stock and FEFO allocation.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            {lang === 'ar' ? 'مراجعة المخزون' : 'Review Inventory'}
          </button>
        </div>
      )}

      {/* Top KPI strip */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${canViewFinancials ? 'xl:grid-cols-4' : 'xl:grid-cols-2'} gap-4`}>
        <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
          <div className="text-xs font-medium text-[#52677D]">{t(lang, 'todayAppointments')}</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#142D4E]">
              {todaysAppts.length}
            </span>
            <span className="text-xs text-[#1686D9] font-medium">
              {queueAppts.length} {t(lang, 'waitingQueue')}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
          <div className="text-xs font-medium text-[#52677D]">
            {lang === 'ar' ? 'المرضى المسجلون' : 'Registered Patients'}
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#142D4E]">
              {patients.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              className="text-xs text-[#1686D9] font-medium hover:underline"
            >
              {lang === 'ar' ? 'سجل المرضى' : 'Registry'}
            </button>
          </div>
        </div>

        {canViewFinancials && (
          <>
            <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs font-medium text-[#52677D]">{t(lang, 'totalProduction')}</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#142D4E]">
                  {formatMoney(summary.totalProductionUSD, 'USD')}
                </span>
                <span className="text-xs text-[#52677D]">
                  {lang === 'ar' ? 'الإجراءات المعتمدة' : 'Approved work'}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs font-medium text-[#52677D]">{t(lang, 'totalCollections')}</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                  {formatMoney(summary.totalCollectionsUSD, 'USD')}
                </span>
                <span className="text-xs text-amber-700 font-mono tabular-nums">
                  {lang === 'ar' ? 'ذمم:' : 'AR:'} {formatMoney(summary.totalReceivablesUSD, 'USD')}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs font-medium text-[#52677D]">{t(lang, 'totalExpenses')}</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#142D4E]">
                  {formatMoney(summary.totalExpensesUSD, 'USD')}
                </span>
                <span className="text-xs text-[#52677D]">
                  {lang === 'ar' ? 'تقييم تاريخي USD' : 'FX snapshot USD'}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main 2-column operational grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2/3 column: Today's schedule + Real-data financial bars */}
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-[#DCEAF3]">
              <div>
                <h2 className="text-base font-semibold text-[#142D4E]">
                  {t(lang, 'todayAppointments')}
                </h2>
                <p className="text-xs text-[#52677D] mt-0.5">
                  {todayStr} · {todaysAppts.length}{' '}
                  {lang === 'ar' ? 'مواعيد مجدولة' : 'scheduled visits'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => (onOpenCalendar ? onOpenCalendar() : onNavigate('appointments'))}
                className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 text-xs font-medium text-[#1686D9] hover:text-[#0F6EB8] whitespace-nowrap shrink-0"
              >
                <span>{lang === 'ar' ? 'فتح التقويم الكامل' : 'Open Calendar'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todaysAppts.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar' ? 'لا توجد مواعيد مسجلة لهذا اليوم.' : 'No appointments scheduled today.'}
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-[#DCEAF3]">
                  {todaysAppts.map((appt) => (
                    <div key={appt.id} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-sm text-[#142D4E]">{getPatientName(appt.patientId)}</div>
                          <div className="text-xs text-[#52677D]">{appt.reason}</div>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#142D4E] shrink-0">
                          {formatLocalTime(appt.startTime)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52677D]">
                        <span>{getStaffName(appt.dentistId)} · <span className="font-mono">{getChairName(appt.chairId)}</span></span>
                        <StatusText status={appt.status} lang={lang} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[600px] text-sm">
                    <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                      <tr>
                        <th className="py-3 px-4 text-start font-medium">{t(lang, 'patient')}</th>
                        <th className="py-3 px-4 text-start font-medium">{t(lang, 'dentist')}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{t(lang, 'chair')}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'الوقت' : 'Time'}</th>
                        <th className="py-3 px-4 text-start font-medium whitespace-nowrap">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCEAF3]">
                      {todaysAppts.map((appt) => {
                        const startLabel = formatLocalTime(appt.startTime);
                        return (
                          <tr key={appt.id} className="hover:bg-[#F1F8FC]/60">
                            <td className="py-3 px-4 font-medium text-[#142D4E]">
                              <div>{getPatientName(appt.patientId)}</div>
                              <div className="text-xs font-normal text-[#52677D]">{appt.reason}</div>
                            </td>
                            <td className="py-3 px-4 text-[#142D4E]">{getStaffName(appt.dentistId)}</td>
                            <td className="py-3 px-4 font-mono text-xs text-[#52677D] whitespace-nowrap">
                              {getChairName(appt.chairId)}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#142D4E] whitespace-nowrap">
                              {startLabel}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <StatusText status={appt.status} lang={lang} />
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

          {/* Real financial summary bar chart (USD) — hidden for non-financial roles */}
          {canViewFinancials && (
          <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#142D4E]">
                  {t(lang, 'revenueVsCollectionsChart')}
                </h2>
                <p className="text-xs text-[#52677D] mt-0.5">{t(lang, 'currencyNoteUSD')}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1686D9] hover:text-[#0F6EB8] whitespace-nowrap shrink-0"
              >
                <span>{lang === 'ar' ? 'التقارير التفصيلية' : 'Detailed Reports'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {maxBarScaled === 0n ? (
              <div className="py-6 text-center text-xs text-[#52677D]">
                {lang === 'ar'
                  ? 'لا توجد حركات مالية أو إجراءات معتمدة لعرضها بعد.'
                  : 'No approved clinical production or collections recorded yet.'}
              </div>
            ) : (
              <div className="space-y-3.5">
                {[
                  {
                    label: t(lang, 'totalProduction'),
                    value: summary.totalProductionUSD,
                    pct: barWidthPct(prodScaled),
                    barColor: '#1686D9',
                  },
                  {
                    label: t(lang, 'totalCollections'),
                    value: summary.totalCollectionsUSD,
                    pct: barWidthPct(collScaled),
                    barColor: '#16A34A',
                  },
                  {
                    label: lang === 'ar' ? 'التكلفة الفعلية للإجراءات المعتمدة' : 'Actual Approved Procedure Cost',
                    value: summary.totalActualCostUSD,
                    pct: barWidthPct(costScaled),
                    barColor: '#35B6D2',
                  },
                ].map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#142D4E]">{row.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#142D4E]">
                        {formatMoney(row.value, 'USD')}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-[#F1F8FC] overflow-hidden border border-[#DCEAF3]">
                      <div
                        className="h-full rounded transition-all"
                        style={{ width: `${row.pct}%`, backgroundColor: row.barColor }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          )}
        </div>

        {/* Right rail: Cash boxes + Inventory & Expiry alerts + Reminders */}
        <div className="space-y-6">
          {canViewFinancials && (
          <section className="rounded-xl border border-[#DCEAF3] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'أرصدة الصناديق (منفصلة لكل عملة)' : 'Cash Boxes (Per Currency)'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="text-xs font-medium text-[#1686D9] hover:underline whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'إدارة' : 'Manage'}
              </button>
            </div>
            {cashAccounts.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#52677D]">
                {lang === 'ar' ? 'لا توجد صناديق نقدية بعد.' : 'No cash accounts configured.'}
              </div>
            ) : (
              <div className="divide-y divide-[#DCEAF3]">
                {cashAccounts.map((acc) => (
                  <div key={acc.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-[#142D4E]">
                        {lang === 'ar' ? acc.nameAr : acc.name}
                      </div>
                      <div className="text-xs text-[#52677D] font-mono">{acc.currencyCode}</div>
                    </div>
                    <div className="text-sm font-bold font-mono tabular-nums text-[#142D4E]">
                      {acc.currentBalance === null ? '—' : formatMoney(acc.currentBalance, acc.currencyCode)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          )}

          <section className="rounded-xl border border-[#DCEAF3] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#142D4E]">
                {t(lang, 'inventoryAlerts')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-[#1686D9] hover:underline whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'المخزون' : 'Inventory'}
              </button>
            </div>

            {!canViewInventory ? (
              <div className="flex items-center gap-2 text-xs text-[#52677D]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#1686D9]" />
                <span>
                  {lang === 'ar'
                    ? 'حالة المخزون التفصيلية متاحة لأمين المخزن والمدير.'
                    : 'Detailed stock alerts are restricted to inventory managers and admins.'}
                </span>
              </div>
            ) : alertMaterials.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{lang === 'ar' ? 'جميع المواد ضمن الحدود الآمنة' : 'All stock levels nominal'}</span>
              </div>
            ) : (
              <div className="divide-y divide-[#DCEAF3]">
                {alertMaterials.map((m) => (
                  <div key={m.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#142D4E]">
                        {lang === 'ar' ? m.nameAr : m.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-[#52677D]">
                        {formatDecimalString(m.availableValidQty, 2)} {m.baseUnitCode}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                      {m.isLowStock && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {t(lang, 'lowStock')}
                        </span>
                      )}
                      {m.expiringSoonCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <Clock className="h-3.5 w-3.5" />
                          {t(lang, 'expiringSoon')} ({m.expiringSoonCount})
                        </span>
                      )}
                      {m.expiredCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <PackageX className="h-3.5 w-3.5" />
                          {t(lang, 'expired')} ({m.expiredCount})
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#DCEAF3] bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-[#1686D9] shrink-0" />
                <h2 className="text-sm font-semibold text-[#142D4E]">
                  {t(lang, 'remindersQueue')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-medium text-[#1686D9] hover:underline whitespace-nowrap shrink-0"
              >
                {lang === 'ar' ? 'المواعيد' : 'Schedule'}
              </button>
            </div>
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-[#DCEAF3]">
                <span className="text-[#52677D]">{t(lang, 'reminderQueued')}</span>
                <span className="font-mono tabular-nums font-semibold text-[#1686D9]">
                  {notificationJobs.filter((j) => j.status === 'QUEUED').length}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#DCEAF3]">
                <span className="text-[#52677D]">{t(lang, 'reminderSent')}</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {notificationJobs.filter((j) => j.status === 'SENT').length}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#52677D]">{t(lang, 'reminderFailed')}</span>
                <span className="font-mono tabular-nums font-semibold text-red-700">
                  {notificationJobs.filter((j) => j.status === 'FAILED').length}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#52677D]">{t(lang, 'reminderSkipped')}</span>
                <span className="font-mono tabular-nums font-semibold text-[#52677D]">
                  {notificationJobs.filter((j) => j.status === 'SKIPPED').length}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function StatusText({ status, lang }: { status: string; lang: Lang }) {
  const map: Record<string, { labelKey: string; color: string; icon: typeof Clock }> = {
    scheduled: { labelKey: 'statusScheduled', color: 'text-[#52677D]', icon: CalendarClock },
    confirmed: { labelKey: 'statusConfirmed', color: 'text-[#1686D9]', icon: CheckCircle2 },
    arrived: { labelKey: 'statusArrived', color: 'text-amber-700', icon: Clock },
    in_chair: { labelKey: 'statusInChair', color: 'text-[#0F6EB8]', icon: ShieldAlert },
    completed: { labelKey: 'statusCompleted', color: 'text-emerald-700', icon: CheckCircle2 },
    cancelled: { labelKey: 'statusCancelled', color: 'text-red-700', icon: AlertCircle },
    no_show: { labelKey: 'statusNoShow', color: 'text-red-700', icon: AlertCircle },
  };
  const cfg = map[status] ?? map.scheduled;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.color} whitespace-nowrap`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{t(lang, cfg.labelKey)}</span>
    </span>
  );
}
