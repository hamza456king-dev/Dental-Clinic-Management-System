import React, { useEffect, useState } from 'react';
import {
  Database,
  Download,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  UserPlus,
  Upload,
  Moon,
  Sun,
  Type,
  KeyRound,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import type {
  AuditChainVerification,
  BackupRecord,
  Clinic,
  Lang,
  StaffUser,
  SystemInfo,
} from '../types/clinic.ts';
import { apiFetch, apiJson } from '../lib/api.ts';

interface SettingsSystemViewProps {
  lang: Lang;
  clinic: Clinic;
  user: StaffUser;
  staff: StaffUser[];
  theme: 'light' | 'dark';
  fontScale: 'normal' | 'large';
  onChangeTheme: (next: 'light' | 'dark') => void;
  onChangeFontScale: (next: 'normal' | 'large') => void;
  onRefreshBootstrap: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsSystemView({
  lang,
  clinic,
  user,
  staff,
  theme,
  fontScale,
  onChangeTheme,
  onChangeFontScale,
  onRefreshBootstrap,
  onToast,
}: SettingsSystemViewProps) {
  const isAr = lang === 'ar';
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [auditCheck, setAuditCheck] = useState<AuditChainVerification | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Clinic settings
  const [lockMinutes, setLockMinutes] = useState<number>(clinic.inactivityLockMinutes ?? 15);
  const [licenseKey, setLicenseKey] = useState<string>(clinic.licenseKey ?? '');

  // Add staff form
  const [newNameAr, setNewNameAr] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('dentist');

  // Restore confirmation
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null);

  // CSV Import state
  const [csvText, setCsvText] = useState('');
  const [csvStatus, setCsvStatus] = useState<string | null>(null);

  const isManager =
    user.role === 'clinic_admin' ||
    user.role === 'owner' ||
    user.role === 'admin' ||
    user.role === 'clinic_manager';

  async function loadSystemData() {
    try {
      const sys = await apiFetch<SystemInfo>('/system/info');
      setInfo(sys);
    } catch {
      // non-fatal
    }
    if (isManager) {
      try {
        const b = await apiFetch<{ backups: BackupRecord[] }>('/system/backups');
        setBackups(b.backups || []);
      } catch {
        // non-fatal
      }
    }
  }

  useEffect(() => {
    loadSystemData();
  }, [isManager]);

  async function handleBackupNow() {
    setBusy('backup');
    try {
      await apiJson('/system/backups', 'POST', {});
      onToast(isAr ? 'تم إنشاء نسخة احتياطية موثّقة ببصمة SHA-256.' : 'Verified SHA-256 backup created.');
      await loadSystemData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Backup failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleRestore(filename: string) {
    setBusy('restore');
    try {
      await apiJson(`/system/backups/${encodeURIComponent(filename)}/restore`, 'POST', {});
      setRestoreTarget(null);
      onToast(isAr ? 'تمت استعادة قاعدة البيانات بنجاح.' : 'Database restored successfully.');
      await loadSystemData();
      await onRefreshBootstrap();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Restore failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleVerifyAudit() {
    setBusy('audit');
    try {
      const res = await apiFetch<AuditChainVerification>('/audit/verify');
      setAuditCheck(res);
      const count = (res as { totalChecked?: number; checkedCount?: number }).totalChecked ?? res.checkedCount ?? 0;
      onToast(
        res.valid
          ? isAr
            ? `سلسلة سجل التدقيق سليمة (${count} سجل).`
            : `Audit chain verified (${count} entries).`
          : isAr
            ? 'تحذير: تم رصد تعديل في سلسلة سجل التدقيق!'
            : 'Warning: Audit hash chain mismatch detected!',
        res.valid ? 'success' : 'error',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Audit verify failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveSecuritySettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy('settings');
    try {
      await apiJson('/clinic/settings', 'PATCH', {
        inactivityLockMinutes: Number(lockMinutes) || 15,
        licenseKey: licenseKey.trim() || null,
      });
      onToast(isAr ? 'تم حفظ إعدادات العيادة والأمان.' : 'Clinic security settings saved.');
      await onRefreshBootstrap();
      await loadSystemData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newNameAr.trim() || !newEmail.trim() || !newPassword) return;
    setBusy('staff');
    try {
      await apiJson('/staff', 'POST', {
        fullNameAr: newNameAr.trim(),
        fullName: newNameAr.trim(),
        username: newUsername.trim() || undefined,
        email: newEmail.trim().toLowerCase(),
        password: newPassword,
        role: newRole,
      });
      setNewNameAr('');
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      onToast(isAr ? 'تمت إضافة الموظف المحلي بنجاح.' : 'Local staff member added.');
      await onRefreshBootstrap();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Add staff failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleSeedSample() {
    setBusy('seed');
    try {
      const res = await apiJson<{ createdCount?: number; message?: string }>('/system/seed-sample', 'POST', {});
      onToast(
        isAr
          ? `تمت مزامنة المرضى التجريبيين (${res.createdCount ?? 0} مضاف جديد).`
          : `Sample patients synced (${res.createdCount ?? 0} newly added).`,
      );
      await loadSystemData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Seed failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleImportCsv() {
    if (!csvText.trim()) return;
    setBusy('csv');
    setCsvStatus(null);
    try {
      const res = await apiJson<{ imported: number }>('/patients/import-csv', 'POST', { csvText });
      setCsvStatus(
        isAr ? `تم استيراد ${res.imported} مريض بنجاح.` : `Imported ${res.imported} patients.`,
      );
      setCsvText('');
      await loadSystemData();
    } catch (err) {
      setCsvStatus(err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      setBusy(null);
    }
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file, 'utf-8');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--color-text-main)]">
            {isAr ? 'الإعدادات، النسخ الاحتياطي والأمان المحلي' : 'Settings, Backup & Local Security'}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
            {isAr
              ? 'إدارة قاعدة البيانات المحلية (SQLite WAL)، سجل التدقيق المشفر، المستخدمين، والمظهر.'
              : 'Manage local SQLite WAL storage, hash-chained audit logs, staff accounts, and appearance.'}
          </p>
        </div>
      </div>

      {/* System Summary Strip */}
      {info && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <HardDrive className="h-4 w-4 text-[var(--color-primary)]" />
              {isAr ? 'حجم قاعدة البيانات' : 'Database Size'}
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-[var(--color-text-main)] tabular-nums">
              {formatBytes(info.dbSizeBytes)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">
              {info.journalMode.toUpperCase()} · {info.tableCount} {isAr ? 'جدول' : 'tables'}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <Database className="h-4 w-4 text-[var(--color-success)]" />
              {isAr ? 'سلامة SQLite' : 'SQLite Integrity'}
            </div>
            <div className="mt-2 text-xl font-bold text-[var(--color-success)]">
              {info.integrityOk ? (isAr ? 'سليم' : 'Healthy') : (isAr ? 'خطأ' : 'Error')}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {info.patientCount} {isAr ? 'مريض مسجّل' : 'patients'}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <Download className="h-4 w-4 text-[var(--color-accent)]" />
              {isAr ? 'النسخ الاحتياطية' : 'Backups'}
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-[var(--color-text-main)] tabular-nums">
              {info.backupCount}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">
              {info.lastBackupAt ? info.lastBackupAt.slice(0, 10) : isAr ? 'لا يوجد بعد' : 'None yet'}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <KeyRound className="h-4 w-4 text-[var(--color-warning)]" />
              {isAr ? 'حالة الترخيص المحلي' : 'Local License'}
            </div>
            <div className="mt-2 text-lg font-bold text-[var(--color-text-main)]">
              {info.licenseStatus === 'licensed'
                ? isAr ? 'مفعّل' : 'Licensed'
                : isAr ? 'تقييم محلي' : 'Evaluation'}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[var(--color-text-muted)]">
              {info.licenseKeyMasked || `v${info.appVersion}`}
            </div>
          </div>
        </div>
      )}

      {/* Appearance & Accessibility Preferences */}
      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h3 className="text-sm font-bold text-[var(--color-text-main)]">
          {isAr ? 'المظهر وتجربة القراءة' : 'Appearance & Readability'}
        </h3>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                theme === 'light'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
              }`}
            >
              <Sun className="h-4 w-4" />
              {isAr ? 'الوضع الفاتح' : 'Light Mode'}
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                theme === 'dark'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
              }`}
            >
              <Moon className="h-4 w-4" />
              {isAr ? 'الوضع الداكن' : 'Dark Mode'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Type className="h-4 w-4 text-[var(--color-text-muted)]" />
            <button
              type="button"
              onClick={() => onChangeFontScale('normal')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                fontScale === 'normal'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
              }`}
            >
              {isAr ? 'خط قياسي' : 'Standard Text'}
            </button>
            <button
              type="button"
              onClick={() => onChangeFontScale('large')}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                fontScale === 'large'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
              }`}
            >
              {isAr ? 'خط عربي كبير' : 'Large Text'}
            </button>
          </div>
        </div>
      </section>

      {isManager && (
        <>
          {/* Backups & Audit Verification */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                    {isAr ? 'النسخ الاحتياطي والاستعادة' : 'Backup & Restore'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isAr ? 'نسخ فوري آمن أثناء العمل مع بصمة SHA-256 وحفظ آخر 30 نسخة.' : 'Hot WAL-safe backup with SHA-256 verification (retains last 30).'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy === 'backup'}
                  onClick={handleBackupNow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {busy === 'backup' ? (isAr ? 'جارٍ النسخ...' : 'Backing up...') : isAr ? 'نسخ احتياطي الآن' : 'Backup Now'}
                </button>
              </div>

              <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
                {backups.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--color-border)] p-4 text-center text-xs text-[var(--color-text-muted)]">
                    {isAr ? 'لا توجد نسخ احتياطية بعد. أنشئ أول نسخة الآن.' : 'No backups yet. Create your first backup now.'}
                  </div>
                ) : (
                  backups.map((b) => (
                    <div
                      key={b.filename}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-xs font-semibold text-[var(--color-text-main)]">
                          {b.filename}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums">
                          {formatBytes(b.sizeBytes)} · {b.sha256.slice(0, 12)}… · {b.triggerType}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(b.filename)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--color-text-main)] hover:border-amber-500 hover:text-amber-600"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {isAr ? 'استعادة' : 'Restore'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              {restoreTarget && (
                <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                  <div className="flex items-start gap-2 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {isAr
                        ? `سيتم إنشاء نسخة أمان تلقائية قبل استعادة ${restoreTarget}. هل تريد المتابعة؟`
                        : `A safety snapshot will be created before restoring ${restoreTarget}. Proceed?`}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy === 'restore'}
                      onClick={() => handleRestore(restoreTarget)}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                    >
                      {busy === 'restore' ? '...' : isAr ? 'نعم، استعد الآن' : 'Yes, Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreTarget(null)}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-semibold text-[var(--color-text-main)]"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Audit Chain & License & Sample Seed */}
            <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                    {isAr ? 'التحقق من سلامة سجل التدقيق (Hash Chain)' : 'Audit Hash-Chain Verification'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isAr ? 'يكتشف أي تعديل أو حذف غير مصرح به في السجل.' : 'Detects unauthorized tampering or deletion in audit_logs.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy === 'audit'}
                  onClick={handleVerifyAudit}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-primary)] bg-[var(--color-primary-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-primary)]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {busy === 'audit' ? '...' : isAr ? 'فحص السلسلة' : 'Verify Chain'}
                </button>
              </div>

              {auditCheck && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                    auditCheck.valid
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {auditCheck.valid ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
                  <div>
                    <div className="font-semibold">
                      {auditCheck.valid
                        ? isAr
                          ? `السلسلة سليمة ومترابطة (${(auditCheck as { totalChecked?: number; checkedCount?: number }).totalChecked ?? auditCheck.checkedCount ?? 0} قيد)`
                          : `Valid chain (${(auditCheck as { totalChecked?: number; checkedCount?: number }).totalChecked ?? auditCheck.checkedCount ?? 0} entries)`
                        : isAr ? `تم رصد كسر عند التسلسل ${auditCheck.brokenAtSeq}` : `Mismatch at seq ${auditCheck.brokenAtSeq}`}
                    </div>
                    {auditCheck.latestHash && (
                      <div className="mt-1 font-mono text-[11px] opacity-80">SHA-256: {auditCheck.latestHash.slice(0, 28)}…</div>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveSecuritySettings} className="space-y-3 border-t border-[var(--color-border)] pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">
                      {isAr ? 'قفل الشاشة التلقائي (دقائق)' : 'Inactivity Lock (minutes)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={lockMinutes}
                      onChange={(e) => setLockMinutes(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">
                      {isAr ? 'مفتاح الترخيص المحلي' : 'Local License Key'}
                    </label>
                    <input
                      dir="ltr"
                      value={licenseKey}
                      onChange={(e) => setLicenseKey(e.target.value)}
                      placeholder="DCOS-XXXX-XXXX-XXXX"
                      className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary)]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={busy === 'settings'}
                    className="rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    {isAr ? 'حفظ الإعدادات' : 'Save Settings'}
                  </button>
                  <button
                    type="button"
                    disabled={busy === 'seed'}
                    onClick={handleSeedSample}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text-main)] hover:border-[var(--color-primary)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                    {busy === 'seed' ? '...' : isAr ? 'تحميل 5 مرضى تجريبيين' : 'Load 5 Sample Patients'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Staff Accounts & CSV Patient Import */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                {isAr ? 'حسابات الكادر المحلي (RBAC)' : 'Local Staff Accounts (RBAC)'}
              </h3>
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {staff.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[var(--color-text-main)]">{isAr ? m.fullNameAr : m.fullName}</div>
                      <div className="font-mono text-[11px] text-[var(--color-text-muted)]">{m.username || m.email}</div>
                    </div>
                    <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-primary)]">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddStaff} className="mt-4 space-y-2.5 border-t border-[var(--color-border)] pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-muted)]">
                  <UserPlus className="h-3.5 w-3.5" />
                  {isAr ? 'إضافة مستخدم جديد' : 'Add New Staff Account'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    value={newNameAr}
                    onChange={(e) => setNewNameAr(e.target.value)}
                    placeholder={isAr ? 'الاسم الكامل' : 'Full name'}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  >
                    <option value="dentist">{isAr ? 'طبيب أسنان' : 'Dentist'}</option>
                    <option value="assistant">{isAr ? 'مساعد طبيب' : 'Assistant'}</option>
                    <option value="receptionist">{isAr ? 'استقبال' : 'Receptionist'}</option>
                    <option value="accountant">{isAr ? 'محاسب' : 'Accountant'}</option>
                    <option value="inventory_manager">{isAr ? 'أمين مخزن' : 'Inventory Manager'}</option>
                    <option value="clinic_manager">{isAr ? 'مدير عيادة' : 'Clinic Manager'}</option>
                  </select>
                  <input
                    dir="ltr"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder={isAr ? 'اسم المستخدم' : 'username'}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 font-mono text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="user@clinic.local"
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={isAr ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                    className="flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={busy === 'staff'}
                    className="rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    {isAr ? 'إضافة' : 'Add'}
                  </button>
                </div>
              </form>
            </section>

            {/* CSV Patient Import */}
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                    {isAr ? 'استيراد المرضى من ملف CSV' : 'CSV Patient Import'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isAr ? 'الأعمدة المطلوبة: full_name_ar, phone (اختياري: gender, dob, blood_type, address)' : 'Required columns: name/full_name_ar, phone (optional: gender, dob, blood_type, address)'}
                  </p>
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-main)] hover:border-[var(--color-primary)]">
                  <Upload className="h-3.5 w-3.5" />
                  {isAr ? 'اختر CSV' : 'Choose CSV'}
                  <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
                </label>
              </div>
              <textarea
                rows={5}
                dir="ltr"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={'full_name_ar,phone,gender,date_of_birth,blood_type\nخالد العلي,+963944112233,male,1990-04-12,O+'}
                className="mt-3 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 font-mono text-xs outline-none focus:border-[var(--color-primary)]"
              />
              {csvStatus && (
                <div className="mt-2 text-xs font-semibold text-[var(--color-primary)]">{csvStatus}</div>
              )}
              <button
                type="button"
                disabled={busy === 'csv' || !csvText.trim()}
                onClick={handleImportCsv}
                className="mt-3 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                {busy === 'csv' ? '...' : isAr ? 'استيراد البيانات إلى SQLite' : 'Import to SQLite'}
              </button>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
