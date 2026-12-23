import React, { useEffect, useRef, useState } from 'react';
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
import { formatLocalDateTime, formatRoleLabel, formatStatusLabel } from '../i18n/statusLabels.ts';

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

  // Add staff form
  const [newNameAr, setNewNameAr] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('dentist');

  // Restore confirmation
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [showResetBox, setShowResetBox] = useState(false);

  // CSV Import state
  const [csvText, setCsvText] = useState('');
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [csvIsError, setCsvIsError] = useState(false);
  const [csvReport, setCsvReport] = useState<{
    imported: number;
    rejected: number;
    totalRows: number;
    rejectedRows: Array<{ rowNumber: number; reasons: string[]; reasonText: string }>;
  } | null>(null);
  const csvImportInFlightRef = useRef(false);
  const csvIdemKeyRef = useRef<{ payload: string; key: string } | null>(null);

  const isManager =
    user.role === 'clinic_admin' ||
    user.role === 'owner' ||
    user.role === 'admin' ||
    user.role === 'clinic_manager';

  async function loadSystemData() {
    const [sysRes, backupsRes] = await Promise.all([
      apiFetch<SystemInfo>('/system/info').catch(() => null),
      isManager
        ? apiFetch<{ backups: BackupRecord[] }>('/system/backups').catch(() => null)
        : Promise.resolve(null),
    ]);
    if (backupsRes) {
      const nextBackups = backupsRes.backups || [];
      setBackups(nextBackups);
      if (sysRes) {
        setInfo({
          ...sysRes,
          backupCount: nextBackups.length,
          lastBackupAt: nextBackups[0]?.createdAt ?? sysRes.lastBackupAt,
        });
      } else {
        setInfo((prev) =>
          prev
            ? { ...prev, backupCount: nextBackups.length, lastBackupAt: nextBackups[0]?.createdAt ?? prev.lastBackupAt }
            : prev,
        );
      }
    } else if (sysRes) {
      setInfo(sysRes);
    }
  }

  useEffect(() => {
    void loadSystemData();
  }, [isManager]);

  async function handleBackupNow() {
    setBusy('backup');
    try {
      const res = await apiJson<{
        backups?: BackupRecord[];
        backupCount?: number;
        lastBackupAt?: string | null;
      }>('/system/backups', 'POST', {});
      if (Array.isArray(res.backups)) {
        const nextBackups = res.backups;
        setBackups(nextBackups);
        setInfo((prev) =>
          prev
            ? {
                ...prev,
                backupCount: res.backupCount ?? nextBackups.length,
                lastBackupAt: res.lastBackupAt ?? nextBackups[0]?.createdAt ?? prev.lastBackupAt,
              }
            : prev,
        );
      }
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
      const res = await apiJson<{
        backups?: BackupRecord[];
        backupCount?: number;
        lastBackupAt?: string | null;
      }>(`/system/backups/${encodeURIComponent(filename)}/restore`, 'POST', {});
      if (Array.isArray(res.backups)) {
        const nextBackups = res.backups;
        setBackups(nextBackups);
        setInfo((prev) =>
          prev
            ? {
                ...prev,
                backupCount: res.backupCount ?? nextBackups.length,
                lastBackupAt: res.lastBackupAt ?? nextBackups[0]?.createdAt ?? prev.lastBackupAt,
              }
            : prev,
        );
      }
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

  async function handlePurgeSampleData() {
    setBusy('purge');
    try {
      const res = await apiJson<{ purgedPatients: number }>('/system/sample-data/purge', 'POST', {
        confirm: 'DELETE_SAMPLE_DATA',
      });
      onToast(
        isAr
          ? `تم حذف ${res.purgedPatients} مريض نموذجي بأمان.`
          : `Safely purged ${res.purgedPatients} sample patient(s).`,
      );
      await loadSystemData();
      await onRefreshBootstrap();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Purge failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleResetClinic() {
    if (resetConfirmText.trim() !== 'RESET_LOCAL_CLINIC') {
      onToast(
        isAr ? 'اكتب RESET_LOCAL_CLINIC للتأكيد النهائي.' : 'Type RESET_LOCAL_CLINIC to confirm.',
        'error',
      );
      return;
    }
    setBusy('reset_clinic');
    try {
      await apiJson('/system/reset-clinic', 'POST', { confirm: 'RESET_LOCAL_CLINIC' });
      setResetConfirmText('');
      setShowResetBox(false);
      onToast(
        isAr
          ? 'تم أخذ نسخة أمان وإعادة تعيين بيانات العيادة المحلية بنجاح.'
          : 'Safety backup created and local clinic data reset.',
      );
      await loadSystemData();
      await onRefreshBootstrap();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reset failed', 'error');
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

  async function handleImportCsv() {
    if (csvImportInFlightRef.current || !csvText.trim()) return;
    csvImportInFlightRef.current = true;
    setBusy('csv');
    setCsvStatus(null);
    setCsvReport(null);
    setCsvIsError(false);
    try {
      const normalizedPayload = csvText.trim();
      if (!csvIdemKeyRef.current || csvIdemKeyRef.current.payload !== normalizedPayload) {
        csvIdemKeyRef.current = {
          payload: normalizedPayload,
          key: `csv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        };
      }
      const res = await apiFetch<{
        imported: number;
        rejected: number;
        totalRows: number;
        rejectedRows?: Array<{ rowNumber: number; reasons: string[]; reasonText: string }>;
      }>('/patients/import-csv', {
        method: 'POST',
        headers: { 'Idempotency-Key': csvIdemKeyRef.current.key },
        body: JSON.stringify({ csvText }),
      });

      const rejectedCount = res.rejected ?? 0;
      const totalRows = res.totalRows ?? res.imported + rejectedCount;
      const rejectedRows = res.rejectedRows ?? [];
      setCsvReport({
        imported: res.imported,
        rejected: rejectedCount,
        totalRows,
        rejectedRows,
      });
      setCsvIsError(rejectedCount > 0);
      setCsvStatus(
        isAr
          ? `تم استيراد ${res.imported} مريض، ومرفوض ${rejectedCount} صف (من إجمالي ${totalRows}).`
          : `Imported ${res.imported} patient(s), rejected ${rejectedCount} row(s) (of ${totalRows}).`,
      );
      if (res.imported > 0 && rejectedCount === 0) {
        setCsvText('');
        csvIdemKeyRef.current = null;
      }
      await loadSystemData();
      await onRefreshBootstrap();
    } catch (err) {
      setCsvIsError(true);
      setCsvStatus(err instanceof Error ? err.message : isAr ? 'فشل استيراد ملف CSV.' : 'CSV import failed');
    } finally {
      csvImportInFlightRef.current = false;
      setBusy(null);
    }
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      csvIdemKeyRef.current = null;
    };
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
              ? 'إدارة قاعدة البيانات المحلية، سجل التدقيق، صلاحيات الكادر، والمظهر.'
              : 'Manage local database, audit trail, staff permissions, and appearance.'}
          </p>
        </div>
      </div>

      {/* System Summary Strip */}
      {info && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <HardDrive className="h-4 w-4 text-[var(--color-primary)]" />
              {isAr ? 'حجم قاعدة البيانات' : 'Database Size'}
            </div>
            <div className="mt-2 font-mono text-xl font-bold text-[var(--color-text-main)] tabular-nums">
              {formatBytes(info.dbSizeBytes)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">
              {isAr ? 'تخزين محلي آمن' : 'Local clinic storage'}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
              <Database className="h-4 w-4 text-[var(--color-success)]" />
              {isAr ? 'سلامة قاعدة البيانات المحلية' : 'Database Integrity'}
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
              {isManager ? backups.length : info.backupCount}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">
              {(isManager ? backups[0]?.createdAt : info.lastBackupAt)?.slice(0, 10) || (isAr ? 'لا يوجد بعد' : 'None yet')}
            </div>
          <p className="mt-2 text-xs text-amber-700">{isAr?'تنبيه: الاستعادة تشمل قاعدة البيانات كاملة، للمدير فقط':'Restore covers full DB admin only'}</p>
          </div>
        </div>
      )}

      {/* Appearance & Accessibility Preferences */}
      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h3 className="text-sm font-bold text-[var(--color-text-main)]">
          {isAr ? 'المظهر وتجربة القراءة' : 'Appearance & Readability'}
        </h3>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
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
              className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                theme === 'dark'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)]'
              }`}
            >
              <Moon className="h-4 w-4" />
              {isAr ? 'الوضع الداكن' : 'Dark Mode'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Type className="h-4 w-4 text-[var(--color-text-muted)] shrink-0" />
            <button
              type="button"
              onClick={() => onChangeFontScale('normal')}
              className={`min-h-[44px] sm:min-h-[36px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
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
              className={`min-h-[44px] sm:min-h-[36px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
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
                    {isAr ? 'نسخ فوري آمن أثناء العمل مع بصمة SHA-256 وحفظ آخر 30 نسخة.' : 'Safe live backup with SHA-256 verification (retains last 30).'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy === 'backup'}
                  onClick={handleBackupNow}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {busy === 'backup' ? (isAr ? 'جارٍ النسخ...' : 'Backing up...') : isAr ? 'نسخ احتياطي الآن' : 'Backup Now'}
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  {isAr
                    ? 'تنبيه مهم: تُحفظ بيانات العيادة محلياً على هذا الجهاز/الخادم فقط. مسح بيانات التخزين المحلي دون نسخة احتياطية خارجية سيؤدي لفقدان البيانات.'
                    : 'Important: Clinic data is stored locally on this machine/server. Clearing local storage without an external backup will result in permanent data loss.'}
                </span>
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
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-mono text-xs font-semibold text-[var(--color-text-main)]">
                          {b.filename}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--color-text-muted)] tabular-nums flex flex-wrap items-center gap-x-2">
                          <span>{formatLocalDateTime(b.createdAt, lang)}</span>
                          <span>·</span>
                          <span className="font-mono">{formatBytes(b.sizeBytes)}</span>
                          <span>·</span>
                          <span>{formatStatusLabel(b.triggerType, lang)}</span>
                          <span>·</span>
                          <span className={b.verified ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                            {b.verified
                              ? isAr ? 'موثّقة SHA-256' : 'SHA-256 Verified'
                              : isAr ? 'غير موثقة' : 'Unverified'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(b.filename)}
                        className="inline-flex min-h-[44px] sm:min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--color-text-main)] hover:border-amber-500 hover:text-amber-600"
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
                    {isAr ? 'التحقق من سلامة سجل التدقيق' : 'Audit Log Integrity Check'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isAr ? 'يكتشف أي تعديل أو حذف غير مصرح به في سجل التدقيق.' : 'Detects unauthorized tampering or deletion in the audit log.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy === 'audit'}
                  onClick={handleVerifyAudit}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-primary)] bg-[var(--color-primary-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-primary)]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {busy === 'audit' ? '...' : isAr ? 'فحص السجل' : 'Verify Log'}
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
                          ? `سجل التدقيق سليم ومترابط (${(auditCheck as { totalChecked?: number; checkedCount?: number }).totalChecked ?? auditCheck.checkedCount ?? 0} قيد)`
                          : `Valid audit log (${(auditCheck as { totalChecked?: number; checkedCount?: number }).totalChecked ?? auditCheck.checkedCount ?? 0} entries)`
                        : isAr ? `تم رصد كسر عند التسلسل ${auditCheck.brokenAtSeq}` : `Mismatch at seq ${auditCheck.brokenAtSeq}`}
                    </div>
                    {auditCheck.latestHash && (
                      <div className="mt-1 font-mono text-[11px] opacity-80">SHA-256: {auditCheck.latestHash.slice(0, 28)}…</div>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveSecuritySettings} className="space-y-3 border-t border-[var(--color-border)] pt-4">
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
                    className="w-full max-w-xs rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy === 'settings'}
                    className="rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    {isAr ? 'حفظ الإعدادات' : 'Save Settings'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Staff Accounts & CSV Patient Import */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                {isAr ? 'حسابات الكادر والصلاحيات' : 'Staff Accounts & Permissions'}
              </h3>
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {staff.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--color-text-main)]">{isAr ? m.fullNameAr : m.fullName}</div>
                      <div className="font-mono text-[11px] text-[var(--color-text-muted)] break-all sm:break-normal">{m.username || m.email}</div>
                    </div>
                    <span className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
                      {formatRoleLabel(m.role, lang)}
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
                    className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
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
                    className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 font-mono text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                  <input
                    required
                    type="email"
                    dir="ltr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="user@clinic.local"
                    className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                </div>
                <div className="flex flex-col min-[430px]:flex-row gap-2">
                  <input
                    required
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={isAr ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                    className="flex-1 min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs outline-none focus:border-[var(--color-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={busy === 'staff'}
                    className="min-h-[44px] sm:min-h-[34px] rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    {isAr ? 'إضافة' : 'Add'}
                  </button>
                </div>
              </form>
            </section>

            {/* CSV Patient Import */}
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                    {isAr ? 'استيراد المرضى من ملف CSV' : 'CSV Patient Import'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isAr
                      ? 'الأعمدة المطلوبة: full_name_ar, phone (اختياري: full_name, gender, date_of_birth أو dob, blood_type, address)'
                      : 'Required columns: full_name_ar, phone (optional: full_name, gender, date_of_birth or dob, blood_type, address)'}
                  </p>
                </div>
                <label className="cursor-pointer inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-main)] hover:border-[var(--color-primary)] shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  {isAr ? 'اختر CSV' : 'Choose CSV'}
                  <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
                </label>
              </div>
              <textarea
                rows={5}
                dir="ltr"
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value);
                  csvIdemKeyRef.current = null;
                }}
                placeholder={'full_name_ar,phone,gender,date_of_birth,blood_type\nمريض اختبار (TEST),+96550001001,male,1990-01-01,O+'}
                className="mt-3 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 font-mono text-xs outline-none focus:border-[var(--color-primary)]"
              />
              {csvStatus && (
                <div
                  role={csvIsError || (csvReport && csvReport.rejected > 0) ? "alert" : "status"}
                  className={`mt-3 rounded-xl border p-3 text-xs ${
                    csvIsError || (csvReport && csvReport.rejected > 0)
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                  }`}
                >
                  <div className="font-semibold">{csvStatus}</div>
                  {csvReport && csvReport.rejectedRows.length > 0 && (
                    <ul className="mt-2 max-h-40 overflow-y-auto space-y-1 text-[11px] list-disc ps-4">
                      {csvReport.rejectedRows.map((row) => (
                        <li key={row.rowNumber}>
                          <span className="font-semibold">
                            {isAr ? `الصف ${row.rowNumber}:` : `Row ${row.rowNumber}:`}
                          </span>{' '}
                          <span>{row.reasonText}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <button
                type="button"
                disabled={busy === 'csv' || !csvText.trim()}
                onClick={handleImportCsv}
                className="mt-3 min-h-[44px] sm:min-h-[36px] rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                {busy === 'csv' ? (isAr ? 'جارٍ الاستيراد...' : 'Importing...') : isAr ? 'استيراد البيانات' : 'Import Data'}
              </button>
            </section>
          </div>

          {/* Sample Data Cleanup & Strict Clinic Reset */}
          <section className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                {isAr ? 'صيانة البيانات المحلية (إجراءات حساسة)' : 'Local Data Maintenance (Sensitive Actions)'}
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {isAr
                  ? 'يمكنك حذف البيانات النموذجية فقط دون المساس بسجلات المرضى الحقيقيين، أو إعادة تعيين بيانات العيادة بعد أخذ نسخة احتياطية تلقائية.'
                  : 'Remove only sample patients without touching real records, or reset local clinic data after an automatic safety backup.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy === 'purge'}
                onClick={() => void handlePurgeSampleData()}
                className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
              >
                {busy === 'purge' ? '...' : isAr ? 'حذف البيانات النموذجية فقط' : 'Purge Sample Data Only'}
              </button>
              <button
                type="button"
                onClick={() => setShowResetBox((v) => !v)}
                className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-rose-400 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                {isAr ? 'إعادة تعيين بيانات العيادة المحلية...' : 'Reset Local Clinic Data...'}
              </button>
            </div>
            {showResetBox && (
              <div className="rounded-xl border border-rose-400/50 bg-[var(--color-surface)] p-4 space-y-3 max-w-lg">
                <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {isAr
                    ? 'للتأكيد النهائي (سيتم أخذ نسخة أمان تلقائياً أولاً)، اكتب العبارة التالية حرفياً: RESET_LOCAL_CLINIC'
                    : 'Type RESET_LOCAL_CLINIC exactly to confirm (a safety backup is created first):'}
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder="RESET_LOCAL_CLINIC"
                  className="w-full rounded-lg border border-rose-300 px-3 py-2 font-mono text-xs"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy === 'reset_clinic' || resetConfirmText.trim() !== 'RESET_LOCAL_CLINIC'}
                    onClick={() => void handleResetClinic()}
                    className="rounded-lg bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                  >
                    {busy === 'reset_clinic' ? '...' : isAr ? 'تأكيد إعادة التعيين' : 'Confirm Reset'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowResetBox(false);
                      setResetConfirmText('');
                    }}
                    className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
