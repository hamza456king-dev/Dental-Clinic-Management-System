import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  BarChart3,
  Calendar,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { authFetch, logOut } from './lib/firebase.ts';
import { apiFetch, apiJson, setAuthToken } from './lib/api.ts';
import type {
  Appointment,
  AuditLog,
  BootstrapPayload,
  CashAccount,
  CashShiftClosing,
  CostSnapshot,
  Encounter,
  ExchangeRate,
  Expense,
  InventoryValuationRow,
  Lang,
  Material,
  MaterialLot,
  MaterialUsageRow,
  NavTab,
  NotificationJob,
  Patient,
  PatientInvoice,
  Payment,
  ProcedureExecution,
  ProcedureTemplate,
  PurchaseInvoice,
  ReportSummary,
  StockMovement,
  Supplier,
  TreatmentPlan,
} from './types/clinic.ts';
import { t } from './i18n/translations.ts';
import { AuthGate } from './components/AuthGate.tsx';
import { DentalBrandMark } from './components/DentalBrandMark.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { AppointmentsView } from './components/AppointmentsView.tsx';
import { PatientsView } from './components/PatientsView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GlobalSearchModal } from './components/GlobalSearchModal.tsx';
import { ScreenLockOverlay } from './components/ScreenLockOverlay.tsx';

const DemoSandboxShell = lazy(() =>
  import('./components/DemoSandboxShell.tsx').then((m) => ({ default: m.DemoSandboxShell })),
);

const PatientFileView = lazy(() =>
  import('./components/PatientFileView.tsx').then((m) => ({ default: m.PatientFileView })),
);
const ClinicalExecutionView = lazy(() =>
  import('./components/ClinicalExecutionView.tsx').then((m) => ({ default: m.ClinicalExecutionView })),
);
const InventoryPurchasingView = lazy(() =>
  import('./components/InventoryPurchasingView.tsx').then((m) => ({ default: m.InventoryPurchasingView })),
);
const FinanceFxView = lazy(() =>
  import('./components/FinanceFxView.tsx').then((m) => ({ default: m.FinanceFxView })),
);
const ArchiveAnalyticsView = lazy(() =>
  import('./components/ArchiveAnalyticsView.tsx').then((m) => ({ default: m.ArchiveAnalyticsView })),
);
const ReportsCostingView = lazy(() =>
  import('./components/ReportsCostingView.tsx').then((m) => ({ default: m.ReportsCostingView })),
);
const SettingsSystemView = lazy(() =>
  import('./components/SettingsSystemView.tsx').then((m) => ({ default: m.SettingsSystemView })),
);

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem('dcos_lang');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return localStorage.getItem('dcos_theme') === 'dark' ? 'dark' : 'light';
  });
  const [fontScale, setFontScale] = useState<'normal' | 'large'>(() => {
    return localStorage.getItem('dcos_font_scale') === 'large' ? 'large' : 'normal';
  });

  const [authChecking, setAuthChecking] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [screenLocked, setScreenLocked] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [openedPatientFileId, setOpenedPatientFileId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Domain state loaded directly from local offline SQLite API
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [templates, setTemplates] = useState<ProcedureTemplate[]>([]);
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlan[]>([]);
  const [executions, setExecutions] = useState<ProcedureExecution[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [lots, setLots] = useState<MaterialLot[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>([]);
  const [invoices, setInvoices] = useState<PatientInvoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [cashAccounts, setCashAccounts] = useState<CashAccount[]>([]);
  const [cashClosings, setCashClosings] = useState<CashShiftClosing[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [summary, setSummary] = useState<ReportSummary>({
    totalProductionUSD: '0.00',
    totalCollectionsUSD: '0.00',
    totalReceivablesUSD: '0.00',
    totalExpensesUSD: '0.00',
    totalActualCostUSD: '0.00',
    totalProfitUSD: '0.00',
    totalInventoryValuationUSD: '0.00',
    totalEstimatedPlanCostUSD: '0.00',
    incompleteSnapshotCount: 0,
  });
  const [inventoryValuation, setInventoryValuation] = useState<InventoryValuationRow[]>([]);
  const [materialUsage, setMaterialUsage] = useState<MaterialUsageRow[]>([]);
  const [snapshots, setSnapshots] = useState<CostSnapshot[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [notificationJobs, setNotificationJobs] = useState<NotificationJob[]>([]);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('dcos_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('dcos_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.fontScale = fontScale;
    localStorage.setItem('dcos_font_scale', fontScale);
  }, [fontScale]);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K for FTS5 search, Esc to close search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (authenticated && !screenLocked) setSearchOpen((o) => !o);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authenticated, screenLocked, searchOpen]);

  // Inactivity screen lock timer
  const lastActivityRef = useRef<number>(Date.now());
  useEffect(() => {
    if (!authenticated || screenLocked) return;
    const lockMins = bootstrap?.clinic.inactivityLockMinutes ?? 15;
    if (!lockMins || lockMins <= 0) return;

    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current > lockMins * 60_000) {
        setScreenLocked(true);
      }
    }, 15_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(timer);
    };
  }, [authenticated, screenLocked, bootstrap?.clinic.inactivityLockMinutes]);

  const checkAuthStatus = useCallback(async () => {
    setAuthChecking(true);
    try {
      const status = await apiFetch<{ needsSetup: boolean; authenticated: boolean }>('/auth/status');
      setNeedsInitialSetup(Boolean(status.needsSetup));
      setAuthenticated(Boolean(status.authenticated));
    } catch {
      setAuthenticated(false);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchWorkspace = useCallback(async () => {
    if (!authenticated) return;
    setLoadingData(true);
    setLoadError(null);
    try {
      const bootRes = await authFetch('/api/v1/bootstrap');
      if (bootRes.status === 401) {
        setAuthenticated(false);
        setBootstrap(null);
        return;
      }
      if (!bootRes.ok) {
        const err = await bootRes.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to load clinic workspace');
      }
      const bootData = (await bootRes.json()) as BootstrapPayload;
      setBootstrap(bootData);

      // Apply user's persisted theme/font preferences if saved
      if (bootData.user?.preferences?.theme) {
        setTheme(bootData.user.preferences.theme);
      }
      if (bootData.user?.preferences?.fontScale) {
        setFontScale(bootData.user.preferences.fontScale);
      }

      const perms = new Set(bootData.permissions);

      const requests = await Promise.all([
        perms.has('patients:read') ? authFetch('/api/v1/patients').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('appointments:manage') ? authFetch('/api/v1/appointments').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('clinical:read') ? authFetch('/api/v1/encounters').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('patients:read') ? authFetch('/api/v1/procedure-templates').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('patients:read') ? authFetch('/api/v1/treatment-plans').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('clinical:read') ? authFetch('/api/v1/executions').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('inventory:read') ? authFetch('/api/v1/inventory').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('finance:read') ? authFetch('/api/v1/finance').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('reports:view') ? authFetch('/api/v1/reports').then((r) => (r.ok ? r.json() : null)) : null,
        perms.has('appointments:manage')
          ? authFetch('/api/v1/notifications/jobs').then((r) => (r.ok ? r.json() : null))
          : null,
      ]);

      const [patD, apptD, encD, tplD, planD, execD, invD, finD, repD, notifD] = requests;
      if (patD) setPatients(patD.patients || []);
      if (apptD) setAppointments(apptD.appointments || []);
      if (encD) setEncounters(encD.encounters || []);
      if (tplD) setTemplates(tplD.templates || []);
      if (planD) setTreatmentPlans(planD.plans || []);
      if (execD) setExecutions(execD.executions || []);
      if (invD) {
        setMaterials(invD.materials || []);
        setLots(invD.lots || []);
        setMovements(invD.movements || []);
        setSuppliers(invD.suppliers || []);
        setPurchaseInvoices(invD.purchaseInvoices || []);
      }
      if (finD) {
        setInvoices(finD.invoices || []);
        setPayments(finD.payments || []);
        setExpenses(finD.expenses || []);
        setCashAccounts(finD.cashAccounts || []);
        setCashClosings(finD.cashClosings || []);
        setExchangeRates(finD.exchangeRates || []);
      }
      if (repD) {
        if (repD.summary) setSummary(repD.summary);
        setInventoryValuation(repD.inventoryValuationByMaterial || []);
        setMaterialUsage(repD.materialUsageByApprovedExecutions || []);
        setSnapshots(repD.profitabilitySnapshots || []);
        setAuditLogs(repD.auditLogs || []);
      }
      if (notifD) setNotificationJobs(notifD.jobs || []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load data');
    } finally {
      setLoadingData(false);
    }
  }, [authenticated]);

  useEffect(() => {
    if (authenticated) {
      void fetchWorkspace();
    }
  }, [authenticated, fetchWorkspace]);

  const handleLogout = async () => {
    await logOut();
    setAuthToken(null);
    setAuthenticated(false);
    setScreenLocked(false);
    setBootstrap(null);
    setOpenedPatientFileId(null);
  };

  const handleThemeChange = (next: 'light' | 'dark') => {
    setTheme(next);
    if (authenticated) {
      apiJson('/auth/preferences', 'PATCH', { theme: next }).catch(() => {});
    }
  };

  const handleFontScaleChange = (next: 'normal' | 'large') => {
    setFontScale(next);
    if (authenticated) {
      apiJson('/auth/preferences', 'PATCH', { fontScale: next }).catch(() => {});
    }
  };

  const handleEnterDemo = async () => {
    setDemoBusy(true);
    try {
      const res = await fetch('/api/v1/demo/session', { method: 'POST' });
      if (!res.ok) {
        throw new Error(lang === 'ar' ? 'تعذر إنشاء جلسة الوضع التجريبي.' : 'Failed to start demo session.');
      }
      const data = (await res.json()) as { demoToken?: string };
      if (!data.demoToken) {
        throw new Error(lang === 'ar' ? 'استجابة غير صالحة من الخادم التجريبي.' : 'Invalid demo session response.');
      }
      setDemoToken(data.demoToken);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo error', 'error');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleExitDemo = () => {
    const token = demoToken;
    setDemoToken(null);
    if (token) {
      fetch('/api/v1/demo/session', {
        method: 'DELETE',
        headers: { 'X-Demo-Session': token },
      }).catch(() => {});
    }
  };

  if (demoToken) {
    return (
      <ErrorBoundary lang={lang}>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[var(--color-app-bg)] flex items-center justify-center text-sm text-[var(--color-text-muted)]">
              {t(lang, 'loadingWorkspace')}
            </div>
          }
        >
          <DemoSandboxShell
            lang={lang}
            demoToken={demoToken}
            onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            onExit={handleExitDemo}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[var(--color-app-bg)] flex items-center justify-center text-sm text-[var(--color-text-muted)]">
        {t(lang, 'loadingWorkspace')}
      </div>
    );
  }

  if (!authenticated || needsInitialSetup) {
    return (
      <>
        <AuthGate
          lang={lang}
          needsInitialSetup={needsInitialSetup}
          onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
          onAuthenticated={() => {
            setNeedsInitialSetup(false);
            setAuthenticated(true);
            lastActivityRef.current = Date.now();
          }}
          onEnterDemo={() => void handleEnterDemo()}
          demoBusy={demoBusy}
        />
        {toast && (
          <div
            className={`fixed bottom-5 end-5 z-[110] rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg print:hidden ${
              toast.type === 'error'
                ? 'border-rose-500/40 bg-rose-600 text-white'
                : 'border-emerald-500/40 bg-emerald-600 text-white'
            }`}
          >
            {toast.msg}
          </div>
        )}
      </>
    );
  }

  const navItems: Array<{ id: NavTab; labelKey: string; labelAr?: string; labelEn?: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
    { id: 'appointments', labelKey: 'navAppointments', icon: Calendar },
    { id: 'patients', labelKey: 'navPatients', icon: Users },
    { id: 'clinical', labelKey: 'navClinical', icon: Activity },
    { id: 'inventory', labelKey: 'navInventory', icon: Package },
    { id: 'finance', labelKey: 'navFinance', icon: Receipt },
    { id: 'archive', labelKey: 'navArchive', icon: Archive },
    { id: 'reports', labelKey: 'navReports', icon: BarChart3 },
    { id: 'settings', labelKey: 'navSettings', labelAr: 'الإعدادات والنسخ', labelEn: 'Settings & Backup', icon: Settings },
  ];

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];
  const getNavLabel = (item: typeof activeNav) =>
    item.labelAr && item.labelEn ? (lang === 'ar' ? item.labelAr : item.labelEn) : t(lang, item.labelKey);

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--color-app-bg)] text-[var(--color-text-main)] flex">
      {/* Desktop & Collapsible Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-e border-[var(--color-border)] bg-[var(--color-surface)] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-60 lg:w-64'
        }`}
      >
        <div className="h-16 px-3.5 flex items-center justify-between border-b border-[var(--color-border)]">
          {!sidebarCollapsed && <DentalBrandMark lang={lang} size="sm" />}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-main)] mx-auto"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {!sidebarCollapsed && (
          <div className="px-4 py-3.5 border-b border-[var(--color-border)]">
            <div className="text-xs font-semibold text-[var(--color-text-main)] truncate">
              {bootstrap ? (lang === 'ar' ? bootstrap.clinic.nameAr : bootstrap.clinic.name) : '...'}
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5 truncate">
              {bootstrap ? (lang === 'ar' ? bootstrap.user.fullNameAr : bootstrap.user.fullName) : ''}
              {' · '}
              <span className="font-mono">{bootstrap?.user.role ?? ''}</span>
            </div>
          </div>
        )}

        <nav className="flex-1 p-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={getNavLabel(item)}
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'patients') setOpenedPatientFileId(null);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-semibold'
                    : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-main)]'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span>{getNavLabel(item)}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={() => void handleLogout()}
            title={t(lang, 'signOut')}
            className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--color-text-muted)] hover:bg-rose-500/10 hover:text-rose-600 ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{t(lang, 'signOut')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[var(--color-surface)] h-full flex flex-col border-e border-[var(--color-border)] z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--color-border)]">
              <DentalBrandMark lang={lang} size="sm" />
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-[var(--color-text-muted)]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (item.id !== 'patients') setOpenedPatientFileId(null);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      activeTab === item.id ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{getNavLabel(item)}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[var(--color-surface)] border-b border-[var(--color-border)] px-4 md:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-semibold text-[var(--color-text-main)] truncate">
              {getNavLabel(activeNav)}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs text-[var(--color-text-muted)] hover:border-[var(--color-primary)]"
              title="Ctrl+K"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'بحث سريع' : 'Search'}</span>
              <kbd className="hidden sm:inline rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 font-mono text-[10px]">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => handleThemeChange(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-main)] hover:bg-[var(--color-primary-soft)] whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('appointments')}
              className="hidden sm:inline-flex rounded-lg bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] whitespace-nowrap shrink-0"
            >
              {t(lang, 'bookAppointment')}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1480px] w-full mx-auto">
          {loadError && (
            <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
              {loadError}
            </div>
          )}

          {loadingData && !bootstrap ? (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
              {t(lang, 'loadingWorkspace')}
            </div>
          ) : (
            <ErrorBoundary lang={lang} key={`${activeTab}-${openedPatientFileId ?? 'list'}`}>
              <Suspense
                fallback={
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
                    {t(lang, 'loadingWorkspace')}
                  </div>
                }
              >
              {activeTab === 'dashboard' && (
                <DashboardView
                  lang={lang}
                  appointments={appointments}
                  patients={patients}
                  staff={bootstrap?.staff ?? []}
                  chairs={bootstrap?.chairs ?? []}
                  materials={materials}
                  cashAccounts={cashAccounts}
                  notificationJobs={notificationJobs}
                  summary={summary}
                  onNavigate={setActiveTab}
                />
              )}

              {activeTab === 'appointments' && (
                <AppointmentsView
                  lang={lang}
                  appointments={appointments}
                  patients={patients}
                  staff={bootstrap?.staff ?? []}
                  chairs={bootstrap?.chairs ?? []}
                  branches={bootstrap?.branches ?? []}
                  notificationJobs={notificationJobs}
                  onRefresh={fetchWorkspace}
                  onOpenClinicalForPatient={(pid) => {
                    setSelectedPatientId(pid);
                    setOpenedPatientFileId(pid);
                    setActiveTab('patients');
                  }}
                />
              )}

              {activeTab === 'patients' &&
                (openedPatientFileId && bootstrap ? (
                  <PatientFileView
                    lang={lang}
                    patientId={openedPatientFileId}
                    user={bootstrap.user}
                    onBack={() => setOpenedPatientFileId(null)}
                    onNewAppointment={() => {
                      setOpenedPatientFileId(null);
                      setActiveTab('appointments');
                    }}
                    onToast={showToast}
                  />
                ) : (
                  <PatientsView
                    lang={lang}
                    patients={patients}
                    staff={bootstrap?.staff ?? []}
                    treatmentPlans={treatmentPlans}
                    executions={executions}
                    templates={templates}
                    selectedPatientId={selectedPatientId}
                    onSelectPatient={setSelectedPatientId}
                    onOpenFullFile={(pid) => setOpenedPatientFileId(pid)}
                    onRefresh={fetchWorkspace}
                  />
                ))}

              {activeTab === 'clinical' && (
                <ClinicalExecutionView
                  lang={lang}
                  patients={patients}
                  staff={bootstrap?.staff ?? []}
                  encounters={encounters}
                  templates={templates}
                  treatmentPlans={treatmentPlans}
                  executions={executions}
                  materials={materials}
                  onRefresh={fetchWorkspace}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryPurchasingView
                  lang={lang}
                  materials={materials}
                  lots={lots}
                  movements={movements}
                  suppliers={suppliers}
                  purchaseInvoices={purchaseInvoices}
                  inventoryValuation={inventoryValuation}
                  materialUsage={materialUsage}
                  totalInventoryValuationUSD={summary.totalInventoryValuationUSD ?? '0.00'}
                  onRefresh={fetchWorkspace}
                />
              )}

              {activeTab === 'finance' && (
                <FinanceFxView
                  lang={lang}
                  patients={patients}
                  executions={executions}
                  invoices={invoices}
                  payments={payments}
                  expenses={expenses}
                  cashAccounts={cashAccounts}
                  cashClosings={cashClosings}
                  exchangeRates={exchangeRates}
                  onRefresh={fetchWorkspace}
                />
              )}

              {activeTab === 'archive' && (
                <ArchiveAnalyticsView
                  lang={lang}
                  mode="production"
                  staff={bootstrap?.staff ?? []}
                  branches={bootstrap?.branches ?? []}
                  permissions={bootstrap?.permissions ?? []}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsCostingView
                  lang={lang}
                  summary={summary}
                  snapshots={snapshots}
                  auditLogs={auditLogs}
                  staff={bootstrap?.staff ?? []}
                  inventoryValuation={inventoryValuation}
                  materialUsage={materialUsage}
                  onRefresh={fetchWorkspace}
                />
              )}

              {activeTab === 'settings' && bootstrap && (
                <SettingsSystemView
                  lang={lang}
                  clinic={bootstrap.clinic}
                  user={bootstrap.user}
                  staff={bootstrap.staff}
                  theme={theme}
                  fontScale={fontScale}
                  onChangeTheme={handleThemeChange}
                  onChangeFontScale={handleFontScaleChange}
                  onRefreshBootstrap={fetchWorkspace}
                  onToast={showToast}
                />
              )}
              </Suspense>
            </ErrorBoundary>
          )}
        </main>
      </div>

      {/* Ctrl+K Fast Local Global Search */}
      <GlobalSearchModal
        lang={lang}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectPatient={(pid) => {
          setSelectedPatientId(pid);
          setOpenedPatientFileId(pid);
          setActiveTab('patients');
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      {/* Inactivity Screen Lock Overlay */}
      {screenLocked && bootstrap && (
        <ScreenLockOverlay
          lang={lang}
          user={bootstrap.user}
          onUnlock={() => {
            lastActivityRef.current = Date.now();
            setScreenLocked(false);
          }}
          onLogout={() => void handleLogout()}
        />
      )}

      {/* Subtle Toast Banner */}
      {toast && (
        <div
          className={`fixed bottom-5 end-5 z-[110] rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg print:hidden ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-600 text-white'
              : 'border-emerald-500/40 bg-emerald-600 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
