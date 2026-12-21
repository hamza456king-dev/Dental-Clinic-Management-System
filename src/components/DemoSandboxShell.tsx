import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  BarChart3,
  Calendar,
  CheckCircle2,
  Compass,
  FlaskConical,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  RotateCcw,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatMoney, t } from '../i18n/translations.ts';
import type { DemoArchiveBundle, DemoOverviewPayload, Lang, NavTab } from '../types/clinic.ts';
import { DentalBrandMark } from './DentalBrandMark.tsx';
import { DemoTourOverlay } from './DemoTourOverlay.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';

const ArchiveAnalyticsView = lazy(() =>
  import('./ArchiveAnalyticsView.tsx').then((m) => ({ default: m.ArchiveAnalyticsView })),
);

interface DemoSandboxShellProps {
  lang: Lang;
  demoToken: string;
  onToggleLang: () => void;
  onExit: () => void;
}

export function DemoSandboxShell({ lang, demoToken, onToggleLang, onExit }: DemoSandboxShellProps) {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overview, setOverview] = useState<DemoOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [demoRefreshKey, setDemoRefreshKey] = useState(0);

  // Quick Demo Action Modal
  const [actionOpen, setActionOpen] = useState(false);
  const [actionTab, setActionTab] = useState<'patient' | 'execution'>('execution');
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('+963 944 555 123');
  const [execPatientId, setExecPatientId] = useState('');
  const [execTemplateId, setExecTemplateId] = useState('');
  const [execTooth, setExecTooth] = useState('16');
  const [actionBusy, setActionBusy] = useState(false);

  // Guided Tour
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const demoFetch = useCallback(
    async (path: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers || {});
      headers.set('X-Demo-Session', demoToken);
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(path, { ...init, headers });
    },
    [demoToken],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await demoFetch('/api/v1/demo/overview');
      if (!res.ok) {
        throw new Error(
          lang === 'ar'
            ? 'انتهت جلسة النسخة التجريبية أو تعذر تحميلها.'
            : 'Demo session expired or failed to load.',
        );
      }
      const data = (await res.json()) as DemoOverviewPayload;
      setOverview(data);
      setExecPatientId((cur) => cur || data.patients[0]?.id || '');
      setExecTemplateId((cur) => cur || data.templates[0]?.id || '');
      setDemoRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo load error');
    } finally {
      setLoading(false);
    }
  }, [demoFetch, lang]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const fetchDemoArchive = useCallback(
    async (params: URLSearchParams): Promise<DemoArchiveBundle> => {
      const res = await demoFetch(`/api/v1/demo/archive?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load demo archive analytics');
      return (await res.json()) as DemoArchiveBundle;
    },
    [demoFetch],
  );

  const handleReset = async () => {
    setActionBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await demoFetch('/api/v1/demo/reset', { method: 'POST' });
      if (!res.ok) throw new Error('Reset failed');
      await loadOverview();
      setNotice(t(lang, 'demoResetSuccess'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExit = async () => {
    try {
      await demoFetch('/api/v1/demo/session', { method: 'DELETE' });
    } catch {
      // Ignore cleanup error on exit
    }
    onExit();
  };

  const handleCreateDemoPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatientName.trim() || !newPatientPhone.trim()) return;
    setActionBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await demoFetch('/api/v1/demo/actions/patient', {
        method: 'POST',
        body: JSON.stringify({ fullNameAr: newPatientName.trim(), phone: newPatientPhone.trim() }),
      });
      if (!res.ok) throw new Error('Failed to add demo patient');
      setNewPatientName('');
      setActionOpen(false);
      await loadOverview();
      setNotice(
        lang === 'ar'
          ? 'تمت إضافة المريض التجريبي بنجاح داخل البيئة المعزولة.'
          : 'Synthetic patient added inside the isolated demo sandbox.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproveDemoExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await demoFetch('/api/v1/demo/actions/execution', {
        method: 'POST',
        body: JSON.stringify({
          patientId: execPatientId || undefined,
          templateId: execTemplateId || undefined,
          toothNumber: execTooth || '16',
        }),
      });
      if (!res.ok) throw new Error('Failed to approve demo execution');
      setActionOpen(false);
      await loadOverview();
      setNotice(
        lang === 'ar'
          ? 'تم اعتماد الإجراء التجريبي + خصم مادة Composite بنظام FEFO + إصدار الفاتورة وتحديث الأرشيف فوراً.'
          : 'Demo execution approved + FEFO Composite deduction + invoice & archive updated.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setActionBusy(false);
    }
  };

  const navItems: Array<{ id: NavTab; labelKey: string; icon: typeof LayoutDashboard; tourId: string }> = [
    { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard, tourId: 'nav-dashboard' },
    { id: 'appointments', labelKey: 'navAppointments', icon: Calendar, tourId: 'nav-appointments' },
    { id: 'patients', labelKey: 'navPatients', icon: Users, tourId: 'nav-patients' },
    { id: 'clinical', labelKey: 'navClinical', icon: Activity, tourId: 'nav-clinical' },
    { id: 'inventory', labelKey: 'navInventory', icon: Package, tourId: 'nav-inventory' },
    { id: 'finance', labelKey: 'navFinance', icon: Receipt, tourId: 'nav-finance' },
    { id: 'archive', labelKey: 'navArchive', icon: Archive, tourId: 'nav-archive' },
    { id: 'reports', labelKey: 'navReports', icon: BarChart3, tourId: 'nav-reports' },
  ];

  const activeNav = navItems.find((n) => n.id === activeTab) ?? navItems[0];

  const patientNameById = (id: string) => {
    const p = overview?.patients.find((x) => x.id === id);
    return p ? (lang === 'ar' ? p.fullNameAr : p.fullName) : id;
  };
  const staffNameById = (id: string) => {
    const s = overview?.bootstrap.staff.find((x) => x.id === id);
    return s ? (lang === 'ar' ? s.fullNameAr : s.fullName) : id;
  };
  const tplNameById = (id: string) => {
    const tp = overview?.templates.find((x) => x.id === id);
    return tp ? (lang === 'ar' ? tp.nameAr : tp.name) : id;
  };

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F1F8FC] flex flex-col">
      {/* Persistent Top Isolation Banner */}
      <div className="sticky top-0 z-40 bg-[#142D4E] text-white border-b border-[#35B6D2]/40 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <FlaskConical className="h-4 w-4 text-[#35B6D2] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold tracking-wide truncate">{t(lang, 'demoBannerText')}</div>
            <div className="text-[10px] text-white/75 truncate hidden sm:block">
              {t(lang, 'demoBannerSub')} · {overview?.storageBackend === 'in_memory_isolated_map' ? 'Isolated Memory Sandbox' : 'Isolated Demo'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-tour-id="demo-quick-action"
            onClick={() => setActionOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1686D9] hover:bg-[#0F6EB8] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t(lang, 'demoQuickActionBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTourStep(0);
              setTourOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5 text-[#7CE8FF]" />
            <span>{t(lang, 'demoTourBtn')}</span>
          </button>

          <button
            type="button"
            data-tour-id="demo-reset-btn"
            disabled={actionBusy}
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{t(lang, 'demoResetBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExit()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9535D]/50 bg-[#D9535D]/20 hover:bg-[#D9535D]/35 px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t(lang, 'demoExitBtn')}</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Layout */}
      <div className="flex-1 flex min-w-0">
        {/* Desktop & Collapsible Tablet Sidebar */}
        <aside
          className={`hidden md:flex shrink-0 flex-col border-e border-[#DCEAF3] bg-white transition-all duration-200 print:hidden ${
            sidebarCollapsed ? 'w-[72px]' : 'w-60 lg:w-64'
          }`}
        >
          <div className="h-14 px-3.5 flex items-center justify-between border-b border-[#DCEAF3]">
            {!sidebarCollapsed && <DentalBrandMark lang={lang} size="sm" />}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#6D8295] hover:bg-[#F1F8FC] hover:text-[#142D4E] mx-auto"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex-1 p-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tour-id={item.tourId}
                  onClick={() => setActiveTab(item.id)}
                  title={t(lang, item.labelKey)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-[#EBF6FD] text-[#1686D9] font-semibold' : 'text-[#52677D] hover:bg-[#F1F8FC] hover:text-[#142D4E]'
                  } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span>{t(lang, item.labelKey)}</span>}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
            <aside className="relative w-64 max-w-[82vw] bg-white h-full flex flex-col border-e border-[#DCEAF3] z-10">
              <div className="h-14 px-4 flex items-center justify-between border-b border-[#DCEAF3]">
                <DentalBrandMark lang={lang} size="sm" />
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-[#52677D]">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        activeTab === item.id ? 'bg-[#EBF6FD] text-[#1686D9] font-semibold' : 'text-[#52677D]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{t(lang, item.labelKey)}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="h-14 bg-white border-b border-[#DCEAF3] px-4 md:px-6 flex items-center justify-between gap-4 print:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 rounded-lg text-[#52677D] hover:bg-[#F1F8FC]"
                aria-label="Menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="text-sm sm:text-base font-bold text-[#142D4E] truncate">
                {t(lang, activeNav.labelKey)}
              </h1>
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-medium text-[#142D4E] hover:bg-[#EBF6FD] whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 text-[#1686D9]" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </header>

          <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-5 min-w-0">
            {notice && (
              <div className="rounded-xl border border-[#20A67A]/35 bg-[#20A67A]/10 px-4 py-3 text-xs text-[#156E51] flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#20A67A]" />
                  {notice}
                </span>
                <button type="button" onClick={() => setNotice(null)} className="text-[#156E51] hover:opacity-70">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-[#D9535D]/35 bg-[#D9535D]/10 px-4 py-3 text-xs text-[#9E2A33] flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#D9535D]" />
                <span>{error}</span>
              </div>
            )}

            {loading && !overview ? (
              <div className="rounded-2xl border border-[#DCEAF3] bg-white p-12 text-center text-sm text-[#6D8295]">
                {t(lang, 'loadingWorkspace')}
              </div>
            ) : overview ? (
              <>
                {activeTab === 'dashboard' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        { label: t(lang, 'totalProduction'), val: formatMoney(overview.summary.totalProductionUSD, 'USD'), tone: 'text-[#142D4E]' },
                        { label: t(lang, 'totalCollections'), val: formatMoney(overview.summary.totalCollectionsUSD, 'USD'), tone: 'text-[#20A67A]' },
                        { label: t(lang, 'totalReceivables'), val: formatMoney(overview.summary.totalReceivablesUSD, 'USD'), tone: 'text-[#E7A33E]' },
                        { label: t(lang, 'totalExpenses'), val: formatMoney(overview.summary.totalExpensesUSD, 'USD'), tone: 'text-[#D9535D]' },
                      ].map((kpi) => (
                        <div key={kpi.label} className="rounded-2xl border border-[#DCEAF3] bg-white p-5">
                          <div className="text-xs font-medium text-[#6D8295]">{kpi.label}</div>
                          <div className={`mt-2 text-2xl font-bold font-mono tabular-nums ${kpi.tone}`}>{kpi.val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <button
                        type="button"
                        onClick={() => setActiveTab('archive')}
                        className="text-start rounded-2xl border border-[#35B6D2]/50 bg-[#EBF6FD] p-5 hover:border-[#1686D9] transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#1686D9]">{t(lang, 'navArchive')}</div>
                        <div className="mt-1 text-lg font-bold text-[#142D4E] tabular-nums">
                          {overview.executions.filter((e) => e.status === 'approved' || e.status === 'invoiced').length}{' '}
                          {lang === 'ar' ? 'إجراء معتمد (12 شهراً)' : 'approved executions (12 mo)'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('patients')}
                        className="text-start rounded-2xl border border-[#DCEAF3] bg-white p-5 hover:border-[#1686D9] transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#6D8295]">{t(lang, 'navPatients')}</div>
                        <div className="mt-1 text-lg font-bold text-[#142D4E] tabular-nums">
                          {overview.patients.length} {lang === 'ar' ? 'مريض تجريبي' : 'synthetic patients'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('inventory')}
                        className="text-start rounded-2xl border border-[#DCEAF3] bg-white p-5 hover:border-[#1686D9] transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#6D8295]">{t(lang, 'inventoryAlerts')}</div>
                        <div className="mt-1 text-lg font-bold text-[#142D4E] tabular-nums">
                          {overview.lots.length} {lang === 'ar' ? 'دفعة مخزنية FEFO' : 'FEFO lots'}
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'archive' && (
                  <ErrorBoundary compact lang={lang}>
                    <Suspense
                      fallback={
                        <div className="rounded-2xl border border-[#DCEAF3] bg-white p-10 text-center text-xs text-[#6D8295]">
                          {t(lang, 'loadingWorkspace')}
                        </div>
                      }
                    >
                      <ArchiveAnalyticsView
                        lang={lang}
                        mode="demo"
                        staff={overview.bootstrap.staff}
                        branches={overview.bootstrap.branches}
                        onFetchDemoArchive={fetchDemoArchive}
                        demoRefreshKey={demoRefreshKey}
                      />
                    </Suspense>
                  </ErrorBoundary>
                )}

                {activeTab === 'appointments' && (
                  <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#DCEAF3] flex items-center justify-between">
                      <h2 className="text-sm font-bold text-[#142D4E]">{t(lang, 'navAppointments')}</h2>
                      <span className="text-xs font-mono text-[#6D8295] tabular-nums">{overview.appointments.length}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
                          <tr>
                            <th className="text-start px-4 py-2.5">{t(lang, 'patient')}</th>
                            <th className="text-start px-3 py-2.5">{t(lang, 'dentist')}</th>
                            <th className="text-start px-3 py-2.5">{t(lang, 'reason')}</th>
                            <th className="text-start px-3 py-2.5">{t(lang, 'dateTime')}</th>
                            <th className="text-center px-4 py-2.5">{t(lang, 'archiveFilterStatus')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBF2F7]">
                          {overview.appointments.slice(0, 25).map((a) => (
                            <tr key={a.id} className="hover:bg-[#F8FCFF]">
                              <td className="px-4 py-2.5 font-semibold text-[#142D4E]">{patientNameById(a.patientId)}</td>
                              <td className="px-3 py-2.5 text-[#52677D]">{staffNameById(a.dentistId)}</td>
                              <td className="px-3 py-2.5 text-[#52677D]">{a.reason}</td>
                              <td className="px-3 py-2.5 font-mono text-[#52677D] tabular-nums">{a.startTime.slice(0, 16).replace('T', ' ')}</td>
                              <td className="px-4 py-2.5 text-center font-mono text-[#1686D9]">{a.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeTab === 'patients' && (
                  <div className="space-y-4">
                    <div
                      data-tour-id="demo-odontogram-note"
                      className="rounded-xl border border-[#35B6D2]/40 bg-[#EBF6FD] px-4 py-3 text-xs text-[#19324A] flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        {lang === 'ar'
                          ? 'جميع المرضى هنا بيانات عربية اصطناعية معزولة — يمكنك إضافة مريض عبر «إجراء تجريبي سريع».'
                          : 'All patients here are synthetic Arabic records — add one using Quick Demo Action.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActionTab('patient');
                          setActionOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1686D9] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>{t(lang, 'addPatient')}</span>
                      </button>
                    </div>
                    <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
                            <tr>
                              <th className="text-start px-4 py-2.5">{lang === 'ar' ? 'الملف' : 'File #'}</th>
                              <th className="text-start px-3 py-2.5">{t(lang, 'patient')}</th>
                              <th className="text-start px-3 py-2.5">{t(lang, 'phoneLabel')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'dentist')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBF2F7]">
                            {overview.patients.map((p) => (
                              <tr key={p.id} className="hover:bg-[#F8FCFF]">
                                <td className="px-4 py-2.5 font-mono text-[#1686D9]">{p.fileNumber}</td>
                                <td className="px-3 py-2.5 font-semibold text-[#142D4E]">{lang === 'ar' ? p.fullNameAr : p.fullName}</td>
                                <td className="px-3 py-2.5 font-mono text-[#52677D]" dir="ltr">{p.phone}</td>
                                <td className="px-4 py-2.5 text-[#52677D]">{p.primaryDentistId ? staffNameById(p.primaryDentistId) : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'clinical' && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#E7A33E]/40 bg-[#E7A33E]/10 px-4 py-3 text-xs text-[#7D510D]">
                      {t(lang, 'planNotice')}
                    </div>
                    <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-[#DCEAF3] flex items-center justify-between">
                        <h2 className="text-sm font-bold text-[#142D4E]">{t(lang, 'procedureExecutions')}</h2>
                        <span className="text-xs font-mono text-[#6D8295] tabular-nums">{overview.executions.length}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
                            <tr>
                              <th className="text-start px-4 py-2.5">{t(lang, 'patient')}</th>
                              <th className="text-start px-3 py-2.5">{lang === 'ar' ? 'الإجراء' : 'Procedure'}</th>
                              <th className="text-center px-3 py-2.5">{lang === 'ar' ? 'السن' : 'Tooth'}</th>
                              <th className="text-center px-3 py-2.5">{t(lang, 'archiveFilterStatus')}</th>
                              <th className="text-end px-4 py-2.5">USD</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBF2F7]">
                            {overview.executions.slice(0, 30).map((ex) => (
                              <tr key={ex.id} className="hover:bg-[#F8FCFF]">
                                <td className="px-4 py-2.5 font-semibold text-[#142D4E]">{patientNameById(ex.patientId)}</td>
                                <td className="px-3 py-2.5 text-[#52677D]">{tplNameById(ex.templateId)}</td>
                                <td className="px-3 py-2.5 text-center font-mono text-[#52677D]">{ex.toothNumber ?? '—'}</td>
                                <td className={`px-3 py-2.5 text-center font-mono font-semibold ${ex.status === 'draft' ? 'text-[#E7A33E]' : 'text-[#20A67A]'}`}>
                                  {ex.status}
                                </td>
                                <td className="px-4 py-2.5 text-end font-mono font-semibold text-[#142D4E] tabular-nums">
                                  {formatMoney(ex.reportingPrice, 'USD')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'inventory' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {overview.materials.map((m) => (
                        <div key={m.id} className="rounded-2xl border border-[#DCEAF3] bg-white p-4 space-y-1.5">
                          <div className="text-xs font-mono text-[#6D8295]">{m.sku}</div>
                          <div className="text-sm font-bold text-[#142D4E]">{lang === 'ar' ? m.nameAr : m.name}</div>
                          <div className="text-lg font-bold font-mono text-[#1686D9] tabular-nums">
                            {Number(m.availableValidQty).toFixed(2)} {m.baseUnitCode}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-[#DCEAF3]">
                        <h2 className="text-sm font-bold text-[#142D4E]">{t(lang, 'lotTraceability')}</h2>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
                            <tr>
                              <th className="text-start px-4 py-2.5">LOT</th>
                              <th className="text-start px-3 py-2.5">{lang === 'ar' ? 'الصلاحية' : 'Expiry'}</th>
                              <th className="text-end px-3 py-2.5">{lang === 'ar' ? 'المتبقي' : 'Remaining'}</th>
                              <th className="text-end px-3 py-2.5">{lang === 'ar' ? 'تكلفة الوحدة USD' : 'Unit Cost'}</th>
                              <th className="text-center px-4 py-2.5">{t(lang, 'archiveFilterStatus')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBF2F7]">
                            {overview.lots.map((l) => (
                              <tr key={l.id} className="hover:bg-[#F8FCFF]">
                                <td className="px-4 py-2.5 font-mono font-semibold text-[#142D4E]">{l.lotNumber}</td>
                                <td className="px-3 py-2.5 font-mono text-[#52677D] tabular-nums">{l.expiryDate}</td>
                                <td className="px-3 py-2.5 text-end font-mono text-[#142D4E] tabular-nums">{Number(l.remainingBaseQty).toFixed(2)}</td>
                                <td className="px-3 py-2.5 text-end font-mono text-[#52677D] tabular-nums">{formatMoney(l.unitCostReporting, 'USD')}</td>
                                <td className={`px-4 py-2.5 text-center font-mono font-semibold ${l.status === 'expired' ? 'text-[#D9535D]' : 'text-[#20A67A]'}`}>
                                  {l.status}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'finance' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {overview.cashAccounts.map((acc) => (
                        <div key={acc.id} className="rounded-2xl border border-[#DCEAF3] bg-white p-5">
                          <div className="text-xs font-semibold text-[#6D8295]">{lang === 'ar' ? acc.nameAr : acc.name}</div>
                          <div className="mt-2 text-2xl font-bold font-mono text-[#142D4E] tabular-nums">
                            {formatMoney(acc.currentBalance, acc.currencyCode)}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-[#DCEAF3]">
                        <h2 className="text-sm font-bold text-[#142D4E]">{t(lang, 'navFinance')}</h2>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F8FCFF] text-[#6D8295] border-b border-[#DCEAF3]">
                            <tr>
                              <th className="text-start px-4 py-2.5">#</th>
                              <th className="text-start px-3 py-2.5">{t(lang, 'patient')}</th>
                              <th className="text-end px-3 py-2.5">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                              <th className="text-end px-3 py-2.5">{lang === 'ar' ? 'المدفوع' : 'Paid'}</th>
                              <th className="text-center px-4 py-2.5">{t(lang, 'archiveFilterStatus')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EBF2F7]">
                            {overview.invoices.slice(0, 25).map((inv) => (
                              <tr key={inv.id} className="hover:bg-[#F8FCFF]">
                                <td className="px-4 py-2.5 font-mono text-[#1686D9]">{inv.invoiceNumber}</td>
                                <td className="px-3 py-2.5 font-semibold text-[#142D4E]">{patientNameById(inv.patientId)}</td>
                                <td className="px-3 py-2.5 text-end font-mono tabular-nums">{formatMoney(inv.totalAmount, inv.currencyCode)}</td>
                                <td className="px-3 py-2.5 text-end font-mono text-[#20A67A] tabular-nums">{formatMoney(inv.paidAmount, inv.currencyCode)}</td>
                                <td className="px-4 py-2.5 text-center font-mono">{inv.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'reports' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="rounded-2xl border border-[#DCEAF3] bg-white p-5">
                        <div className="text-xs text-[#6D8295]">{lang === 'ar' ? 'إجمالي التكلفة الفعلية' : 'Total Actual Cost'}</div>
                        <div className="mt-2 text-2xl font-bold font-mono text-[#142D4E] tabular-nums">
                          {formatMoney(overview.summary.totalActualCostUSD, 'USD')}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-[#DCEAF3] bg-white p-5">
                        <div className="text-xs text-[#6D8295]">{lang === 'ar' ? 'صافي الربح' : 'Total Profit'}</div>
                        <div className="mt-2 text-2xl font-bold font-mono text-[#20A67A] tabular-nums">
                          {formatMoney(overview.summary.totalProfitUSD, 'USD')}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-[#DCEAF3] bg-white p-5">
                        <div className="text-xs text-[#6D8295]">{t(lang, 'inventoryValuation')}</div>
                        <div className="mt-2 text-2xl font-bold font-mono text-[#1686D9] tabular-nums">
                          {formatMoney(overview.summary.totalInventoryValuationUSD, 'USD')}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#DCEAF3] bg-white overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-[#DCEAF3]">
                        <h2 className="text-sm font-bold text-[#142D4E]">{t(lang, 'auditTrail')}</h2>
                      </div>
                      <div className="divide-y divide-[#EBF2F7] max-h-80 overflow-y-auto">
                        {overview.auditLogs.slice(0, 25).map((log) => (
                          <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-mono font-semibold text-[#1686D9]">{log.action}</span>
                              {log.reason && <span className="ms-2 text-[#52677D]">{log.reason}</span>}
                            </div>
                            <span className="font-mono text-[11px] text-[#6D8295] tabular-nums">
                              {log.createdAt.slice(0, 16).replace('T', ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </main>
        </div>
      </div>

      {/* Quick Demo Action Modal */}
      {actionOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D4E]/45 backdrop-blur-xs p-4 print:hidden"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DCEAF3] bg-white p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCEAF3]">
              <h2 className="text-base font-bold text-[#142D4E]">{t(lang, 'demoQuickActionBtn')}</h2>
              <button type="button" onClick={() => setActionOpen(false)} className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#6D8295] hover:bg-[#F1F8FC]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F8FC] border border-[#DCEAF3] p-1">
              <button
                type="button"
                onClick={() => setActionTab('execution')}
                className={`py-2 rounded-lg text-xs font-semibold ${actionTab === 'execution' ? 'bg-white text-[#1686D9] shadow-xs' : 'text-[#6D8295]'}`}
              >
                {lang === 'ar' ? 'اعتماد إجراء + FEFO' : 'Approve Execution'}
              </button>
              <button
                type="button"
                onClick={() => setActionTab('patient')}
                className={`py-2 rounded-lg text-xs font-semibold ${actionTab === 'patient' ? 'bg-white text-[#1686D9] shadow-xs' : 'text-[#6D8295]'}`}
              >
                {t(lang, 'addPatient')}
              </button>
            </div>

            {actionTab === 'execution' ? (
              <form onSubmit={handleApproveDemoExecution} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#19324A] mb-1">{t(lang, 'patient')}</label>
                  <select
                    value={execPatientId}
                    onChange={(e) => setExecPatientId(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCEAF3] bg-[#F8FCFF] px-3 text-xs text-[#19324A]"
                  >
                    {(overview?.patients ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {lang === 'ar' ? p.fullNameAr : p.fullName} ({p.fileNumber})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19324A] mb-1">{lang === 'ar' ? 'نوع العلاج' : 'Procedure'}</label>
                  <select
                    value={execTemplateId}
                    onChange={(e) => setExecTemplateId(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCEAF3] bg-[#F8FCFF] px-3 text-xs text-[#19324A]"
                  >
                    {(overview?.templates ?? []).map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {lang === 'ar' ? tpl.nameAr : tpl.name} (${tpl.defaultPrice})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19324A] mb-1">{lang === 'ar' ? 'رقم السن (FDI)' : 'Tooth # (FDI)'}</label>
                  <input
                    type="text"
                    value={execTooth}
                    onChange={(e) => setExecTooth(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCEAF3] bg-[#F8FCFF] px-3 text-xs font-mono text-[#19324A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="w-full min-h-[42px] rounded-xl bg-[#1686D9] text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-60"
                >
                  {lang === 'ar' ? 'اعتماد فوري + خصم FEFO + فاتورة' : 'Approve + FEFO Deduct + Invoice'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateDemoPatient} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#19324A] mb-1">{t(lang, 'fullNameLabel')}</label>
                  <input
                    type="text"
                    required
                    value={newPatientName}
                    onChange={(e) => setNewPatientName(e.target.value)}
                    placeholder={lang === 'ar' ? 'مريض تجريبي جديد' : 'New Synthetic Patient'}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCEAF3] bg-[#F8FCFF] px-3 text-xs text-[#19324A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19324A] mb-1">{t(lang, 'phoneLabel')}</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={newPatientPhone}
                    onChange={(e) => setNewPatientPhone(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DCEAF3] bg-[#F8FCFF] px-3 text-xs font-mono text-[#19324A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="w-full min-h-[42px] rounded-xl bg-[#1686D9] text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-60"
                >
                  {t(lang, 'addPatient')}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Non-Blocking 13-Step Guided Tour */}
      <DemoTourOverlay
        lang={lang}
        stepIndex={tourStep}
        open={tourOpen}
        onChangeStep={setTourStep}
        onClose={() => setTourOpen(false)}
        onSelectTab={setActiveTab}
      />
    </div>
  );
}
