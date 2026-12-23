import React, { useState } from 'react';
import { Lock, ShieldCheck, LogOut } from 'lucide-react';
import type { Lang, StaffUser } from '../types/clinic.ts';
import { apiJson } from '../lib/api.ts';

interface ScreenLockOverlayProps {
  lang: Lang;
  user: StaffUser;
  onUnlock: () => void;
  onLogout: () => void;
}

export function ScreenLockOverlay({ lang, user, onUnlock, onLogout }: ScreenLockOverlayProps) {
  const isAr = lang === 'ar';
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await apiJson('/auth/verify-password', 'POST', { password });
      setPassword('');
      onUnlock();
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'كلمة المرور غير صحيحة' : 'Invalid password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-md">
      <div className="w-full max-w-[min(28rem,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[var(--color-text-main)]">
            {isAr ? 'تم قفل الشاشة لعدم النشاط' : 'Session Locked for Security'}
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)] break-all sm:break-normal">
            {isAr ? user.fullNameAr : user.fullName} • {user.email}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--color-text-muted)]">
              {isAr ? 'أدخل كلمة المرور للمتابعة' : 'Enter password to unlock'}
            </label>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--color-text-main)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !password}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {busy ? (isAr ? 'جارٍ التحقق...' : 'Verifying...') : isAr ? 'فتح الجلسة' : 'Unlock Session'}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-text-muted)] transition hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-main)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isAr ? 'تسجيل الخروج والتبديل لمستخدم آخر' : 'Sign out & switch user'}
          </button>
        </form>
      </div>
    </div>
  );
}
