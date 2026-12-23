import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Info,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { Lang } from '../types/clinic.ts';
import { apiJson, setAuthToken } from '../lib/api.ts';

export interface RegistrationDraft {
  clinicName?: string;
  clinicNameAr?: string;
  fullName?: string;
  fullNameAr?: string;
  email?: string;
  phone?: string;
  baseCurrency?: 'USD' | 'SYP';
  reportingCurrency?: 'USD' | 'SYP';
  defaultToothScheme?: 'FDI' | 'Universal';
  sypPerUsdRate?: string;
  createNewTenant?: boolean;
}

interface AuthGateProps {
  lang: Lang;
  onToggleLang: () => void;
  needsInitialSetup: boolean;
  onAuthenticated: (token: string | null) => void;
}

export function AuthGate({
  lang,
  onToggleLang,
  needsInitialSetup,
  onAuthenticated,
}: AuthGateProps) {
  const isAr = lang === 'ar';
  const [authTab, setAuthTab] = useState<'login' | 'signup' | 'claim'>('login');

  // Sign-In state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  // Claim Owner state
  const [claimEnabled, setClaimEnabled] = useState(false);
  const [claimToken, setClaimToken] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirmPassword, setClaimConfirmPassword] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // First-Run Setup Wizard fields
  const [clinicNameAr, setClinicNameAr] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [branchNameAr] = useState('الفرع الرئيسي');
  const [baseCurrency, setBaseCurrency] = useState<'USD' | 'SYP'>('USD');
  const [fullNameAr, setFullNameAr] = useState('');
  const [username, setUsername] = useState('admin');
  const [email, setEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Preview-only isolated TEST clinic state (hidden and disabled in production)
  const [qaEnabled, setQaEnabled] = useState(false);
  const [qaBusy, setQaBusy] = useState(false); const [qaConfirm, setQaConfirm] = useState(false);
  const [qaCreds, setQaCreds] = useState<{
    ephemeralPassword: string;
    managerUsername: string;
    receptionUsername: string;
  } | null>(null);
  const [showQaPassword, setShowQaPassword] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/qa/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { enabled?: boolean } | null) => {
        if (active && d?.enabled === true) setQaEnabled(true);
      })
      .catch(() => undefined);

    fetch('/api/v1/auth/claim-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { enabled?: boolean } | null) => {
        if (active && d?.enabled === true) setClaimEnabled(true);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  async function handleClaimOwner(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setClaimSuccess(null);

    if (!claimToken.trim() || !claimPassword) {
      setError(isAr ? 'يرجى إدخال رمز المطالبة وكلمة المرور الجديدة.' : 'Please enter claim token and new password.');
      return;
    }
    if (claimPassword.length < 8) {
      setError(isAr ? 'يجب أن تكون كلمة المرور 8 أحرف على الأقل.' : 'Password must be at least 8 characters.');
      return;
    }
    if (claimPassword !== claimConfirmPassword) {
      setError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }

    setClaimBusy(true);
    try {
      await apiJson('/auth/claim-owner', 'POST', {
        email: 'Hamza.456.king@gmail.com',
        token: claimToken.trim(),
        password: claimPassword,
        confirmPassword: claimConfirmPassword,
      });
      setClaimSuccess(
        isAr
          ? 'تم إنشاء حساب مدير النظام للمالك بنجاح. يرجى تسجيل الدخول بالبريد وكلمة المرور الجديدة.'
          : 'Owner admin account created successfully. Please sign in with your email and new password.',
      );
      setClaimToken('');
      setClaimPassword('');
      setClaimConfirmPassword('');
      setAuthTab('login');
      setIdentifier('Hamza.456.king@gmail.com');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'فشلت عملية المطالبة.' : 'Claim failed.');
    } finally {
      setClaimBusy(false);
    }
  }

  async function handleProvisionQaClinic() {
    if (!qaConfirm) { setQaConfirm(true); return; } setQaConfirm(false); setQaBusy(true);
    setError(null);
    setInfoNotice(null);
    try {
      const res = await apiJson<{
        ephemeralPassword: string;
        manager: { username: string };
        receptionist: { username: string };
      }>('/qa/test-clinic', 'POST', {});
      setQaCreds({
        ephemeralPassword: res.ephemeralPassword,
        managerUsername: res.manager.username,
        receptionUsername: res.receptionist.username,
      });
      setShowQaPassword(false);
      setIdentifier(res.manager.username);
      setPassword(res.ephemeralPassword);
      setInfoNotice(
        isAr
          ? 'تم تجهيز عيادة الاختبار المعزولة (TEST) دون المساس بأي بيانات فعلية.'
          : 'Isolated TEST clinic provisioned without touching any clinic data.',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر تجهيز بيئة الاختبار المعزولة.'
            : 'Failed to provision isolated TEST clinic.',
      );
    } finally {
      setQaBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setInfoNotice(null);

    if (needsInitialSetup) {
      setAuthTab('signup');
      setError(null);
      setInfoNotice(
        isAr
          ? 'لم يتم تأسيس العيادة بعد. يرجى إكمال بيانات إنشاء العيادة وحساب المدير أولاً.'
          : 'This clinic has not been initialized yet. Complete the first-run setup below.',
      );
      return;
    }

    if (!identifier.trim() || !password) {
      setError(
        isAr
          ? 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة المرور.'
          : 'Please enter your username or email and password.',
      );
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await apiJson<{ token?: string }>('/auth/login', 'POST', {
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
      if (res.token) setAuthToken(res.token, rememberMe);
      onAuthenticated(res.token ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.'
            : 'Unable to sign in. Check your credentials and try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    setInfoNotice(null);
    if (!clinicNameAr.trim() || !fullNameAr.trim() || !email.trim() || !setupPassword) {
      setError(isAr ? 'يرجى تعبئة جميع الحقول المطلوبة.' : 'Please fill in all required fields.');
      return;
    }
    if (setupPassword.length < 8) {
      setError(
        isAr ? 'يجب أن تكون كلمة المرور 8 أحرف على الأقل.' : 'Password must be at least 8 characters.',
      );
      return;
    }
    if (setupPassword !== confirmPassword) {
      setError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await apiJson<{ token?: string }>('/setup/initialize', 'POST', {
        clinicNameAr: clinicNameAr.trim(),
        clinicName: clinicName.trim() || clinicNameAr.trim(),
        branchNameAr: branchNameAr.trim() || 'الفرع الرئيسي',
        baseCurrency,
        reportingCurrency: baseCurrency,
        defaultToothScheme: 'FDI',
        sypPerUsdRate: '15000',
        adminFullNameAr: fullNameAr.trim(),
        adminFullName: fullNameAr.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password: setupPassword,
      });
      if (res.token) setAuthToken(res.token);
      onAuthenticated(res.token ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر إنشاء العيادة.' : 'Setup failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleForgotClick() {
    setError(null);
    setInfoNotice(
      isAr
        ? 'استعادة كلمة المرور تتم عبر مدير العيادة من قائمة الإعدادات.'
        : 'Password resets are handled locally by your Clinic Administrator in Settings.',
    );
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen flex flex-col bg-[#F3F6FA] text-[#142D4E]">
      <main className="flex-1 flex flex-col px-3 py-4 sm:px-8 sm:py-6">
        {/* Top Utility Bar */}
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3.5 py-1.5 text-[11.5px] font-medium text-[#526982] whitespace-nowrap">
            <ShieldCheck className="h-3.5 w-3.5 text-[#1D6FD6]" />
            <span>{isAr ? 'إدارة عيادة الأسنان' : 'Dental Clinic Management'}</span>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label={isAr ? 'تبديل اللغة إلى الإنجليزية' : 'Switch language to Arabic'}
            className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-[#1F3A5F] shadow-[0_2px_8px_rgba(15,43,92,0.04)] transition hover:border-[#1D6FD6]/40 hover:text-[#1D6FD6] whitespace-nowrap cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#1D6FD6]" />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>
        </div>

        {/* Centered Auth Card */}
        <div className="mx-auto my-auto w-full max-w-[440px] py-4 sm:py-8">
          <div className="rounded-[24px] border border-slate-200/75 bg-white p-4 sm:p-8 shadow-[0_22px_55px_-22px_rgba(13,47,104,0.16)]">
            {/* Brand Header */}
            <div className="mb-6 flex items-center justify-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 56 56"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-12 w-12"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="shieldOutline" x1="8" y1="4" x2="48" y2="52" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#1D6FD6" />
                      <stop offset="100%" stopColor="#26A6D8" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M28 4L8 12.2v14.1C8 39.2 16.5 48.9 28 52c11.5-3.1 20-12.8 20-25.7V12.2L28 4z"
                    fill="#EBF5FF"
                    stroke="url(#shieldOutline)"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M21.4 17.5c-3.6 0-6.2 2.8-6.2 7 0 5 2.3 9.5 3.6 15.2.5 2 2.5 2.1 3.3.2l2.1-4.8c1-2.4 4.5-2.4 5.6 0l2.1 4.8c.8 1.9 2.8 1.8 3.3-.2 1.3-5.7 3.6-10.2 3.6-15.2 0-4.2-2.6-7-6.2-7-2.1 0-3.7 1.1-5.6 1.1s-3.5-1.1-5.6-1.1z"
                    fill="#FFFFFF"
                    stroke="#1D6FD6"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M20 22.8c1-1.3 2.5-1.9 4.2-1.6"
                    stroke="#26A6D8"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <div className="text-start">
                <div className="text-[22px] font-bold tracking-tight text-[#142D4E] leading-tight" dir="ltr">
                  Dental Clinic OS
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#60758B] whitespace-nowrap">
                  {isAr ? 'إدارة عيادة الأسنان' : 'Dental Clinic Management'}
                </div>
              </div>
            </div>

            {/* Segmented Tabs: Sign In / Create Account */}
            <div
              role="tablist"
              aria-label={isAr ? 'خيارات الدخول' : 'Authentication tabs'}
              className="mb-6 grid grid-cols-2 rounded-full bg-[#EDF2F7] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => {
                  setAuthTab('login');
                  setError(null);
                  setInfoNotice(null);
                }}
                className={`min-h-[44px] rounded-full py-2.5 text-xs sm:text-[13px] font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  authTab === 'login'
                    ? 'bg-[#1D6FD6] text-white shadow-[0_6px_16px_-4px_rgba(29,111,214,0.55)]'
                    : 'text-[#51657A] hover:text-[#142D4E]'
                }`}
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'signup'}
                onClick={() => {
                  setAuthTab('signup');
                  setError(null);
                  setInfoNotice(null);
                }}
                className={`min-h-[44px] rounded-full py-2.5 text-xs sm:text-[13px] font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  authTab === 'signup'
                    ? 'bg-[#1D6FD6] text-white shadow-[0_6px_16px_-4px_rgba(29,111,214,0.55)]'
                    : 'text-[#51657A] hover:text-[#142D4E]'
                }`}
              >
                {isAr ? 'إنشاء حساب جديد' : 'Create Account'}
              </button>
            </div>

            {authTab === 'claim' ? (
              <form onSubmit={handleClaimOwner} className="space-y-4">
                <div className="text-center mb-4">
                  <h1 className="text-[22px] font-bold tracking-tight text-[#142D4E]">
                    {isAr ? 'مطالبة ملكية العيادة' : 'Claim Clinic Ownership'}
                  </h1>
                  <p className="mt-1 text-xs text-[#5D7288]">
                    {isAr ? 'إنشاء حساب مدير النظام (Clinic Admin) للمالك' : 'Bootstrap clinic owner admin account'}
                  </p>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700" role="alert">
                    {error}
                  </div>
                )}
                {claimSuccess && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800">
                    {claimSuccess}
                  </div>
                )}

                <div>
                  <label className="block mb-1 text-xs font-semibold text-[#334E68]">
                    {isAr ? 'البريد الإلكتروني (مقيد)' : 'Email (Restricted)'}
                  </label>
                  <input
                    type="email"
                    disabled
                    value="Hamza.456.king@gmail.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs text-slate-600 font-mono"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-xs font-semibold text-[#334E68]">
                    {isAr ? 'رمز المطالبة (Owner Bootstrap Token)' : 'Owner Bootstrap Token'}
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="off"
                    value={claimToken}
                    onChange={(e) => setClaimToken(e.target.value)}
                    placeholder="••••••••••••••••••••••••••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono outline-none focus:border-[#1D6FD6]"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-xs font-semibold text-[#334E68]">
                    {isAr ? 'كلمة المرور الجديدة' : 'New Password'}
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    placeholder="8+ characters"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:border-[#1D6FD6]"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-xs font-semibold text-[#334E68]">
                    {isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={claimConfirmPassword}
                    onChange={(e) => setClaimConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:border-[#1D6FD6]"
                  />
                </div>

                <div className="pt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setError(null);
                      setClaimSuccess(null);
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {isAr ? 'العودة' : 'Back'}
                  </button>
                  <button
                    type="submit"
                    disabled={claimBusy}
                    className="rounded-xl bg-[#1D6FD6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#155ab6] disabled:opacity-50 cursor-pointer"
                  >
                    {claimBusy ? (isAr ? 'جارٍ التنفيذ...' : 'Claiming...') : isAr ? 'تنفيذ المطالبة' : 'Claim Ownership'}
                  </button>
                </div>
              </form>
            ) : authTab === 'login' ? (
              <>
                <div className="mb-5 text-center">
                  <h1 className="text-[24px] font-bold tracking-tight text-[#142D4E] leading-snug">
                    {isAr ? 'تسجيل الدخول إلى العيادة' : 'Clinic Sign In'}
                  </h1>
                  <p className="mt-1 text-[13px] text-[#5D7288]">
                    {isAr
                      ? 'أدخل بيانات حسابك للوصول إلى ملفات المرضى والمواعيد'
                      : 'Sign in with your clinic account credentials'}
                  </p>
                </div>

                {needsInitialSetup && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#1D6FD6]/25 bg-[#EBF5FF] px-3 py-2 text-[11.5px] leading-relaxed text-[#144A90]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D6FD6]" />
                    <span>
                      {isAr ? (
                        <>
                          الإعداد الأول: لم تُسجَّل العيادة بعد.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setAuthTab('signup');
                              setError(null);
                            }}
                            className="font-bold underline underline-offset-2 hover:text-[#0D3C7A] cursor-pointer"
                          >
                            أنشئ حساب العيادة الآن
                          </button>
                        </>
                      ) : (
                        <>
                          First run: clinic not initialized yet.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setAuthTab('signup');
                              setError(null);
                            }}
                            className="font-bold underline underline-offset-2 hover:text-[#0D3C7A] cursor-pointer"
                          >
                            Set up your clinic
                          </button>
                        </>
                      )}
                    </span>
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="dcos-login-email"
                      className="mb-1.5 block text-xs font-semibold text-[#334A62]"
                    >
                      {isAr ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or Email'}
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#7C91A6]" />
                      <input
                        id="dcos-login-email"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={isAr ? 'أدخل اسم المستخدم أو البريد الإلكتروني' : 'Enter username or email'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2.5 ps-10 pe-3.5 text-sm text-[#142D4E] placeholder:text-[#8EA1B4] outline-none transition focus:border-[#1D6FD6] focus:ring-3 focus:ring-[#1D6FD6]/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="dcos-login-password"
                      className="mb-1.5 block text-xs font-semibold text-[#334A62]"
                    >
                      {isAr ? 'كلمة المرور' : 'Password'}
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#7C91A6]" />
                      <input
                        id="dcos-login-password"
                        dir="ltr"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2.5 ps-10 pe-10 text-sm text-[#142D4E] placeholder:text-[#8EA1B4] outline-none transition focus:border-[#1D6FD6] focus:ring-3 focus:ring-[#1D6FD6]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={isAr ? 'إظهار أو إخفاء كلمة المرور' : 'Toggle password visibility'}
                        className="absolute top-1/2 -translate-y-1/2 end-1.5 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-[#7C91A6] hover:text-[#142D4E] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[#455B73]">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#1D6FD6] focus:ring-[#1D6FD6]"
                      />
                      <span>{isAr ? 'تذكرني على هذا الجهاز' : 'Remember me'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotClick}
                      className="font-semibold text-[#1D6FD6] hover:text-[#1354A6] hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                    </button>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}

                  {infoNotice && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs leading-relaxed text-[#144A90]">
                      {infoNotice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FD6] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,111,214,0.65)] transition hover:bg-[#175EB8] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{isAr ? 'جارٍ تسجيل الدخول...' : 'Signing in...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
                        {isAr ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                      </>
                    )}
                  </button>
                </form>

                {claimEnabled && (
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('claim');
                        setError(null);
                        setClaimSuccess(null);
                      }}
                      className="text-xs font-semibold text-[#1D6FD6] hover:underline cursor-pointer"
                    >
                      {isAr ? 'مطالبة ملكية العيادة (مالك النظام)' : 'Claim Clinic Ownership'}
                    </button>
                  </div>
                )}

                {/* Preview-only isolated TEST clinic access (disabled and hidden in production) */}
                {qaEnabled && (
                  <div className="mt-4 rounded-xl border border-amber-200/90 bg-amber-50/75 p-3 text-start space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-900">
                        {isAr ? 'بيئة اختبار معزولة (TEST — معاينة فقط)' : 'Isolated TEST Clinic (Preview Only)'}
                      </span>
                      <button
                        type="button"
                        disabled={qaBusy}
                        onClick={() => void handleProvisionQaClinic()}
                        className="min-h-[40px] sm:min-h-[32px] rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {qaBusy
                          ? isAr
                            ? 'جارٍ التجهيز...'
                            : 'Preparing...'
                          : qaCreds
                            ? isAr
                              ? 'إعادة ضبط TEST'
                              : 'Reset TEST'
                            : isAr
                              ? 'تجهيز عيادة TEST'
                              : 'Prepare TEST Clinic'}
                      </button>
                    </div>
                    {qaConfirm && (<div className="text-[11px] font-bold text-red-700">تحذير: إعادة التجهيز ستمسح بيانات TEST الحالية وتعيد بذرها. اضغط زر التجهيز مرة أخرى للتأكيد أو <button type="button" onClick={() => setQaConfirm(false)} className="underline">إلغاء</button></div>)} {qaCreds ? (
                      <div className="space-y-1.5 text-[11px] text-amber-950">
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-white/80 px-2 py-1" dir="ltr">
                          <div className="font-mono text-[10.5px] text-amber-950 truncate">
                            PASS:{' '}
                            <strong>
                              {showQaPassword ? qaCreds.ephemeralPassword : '••••••••••••'}
                            </strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowQaPassword((v) => !v)}
                            aria-label={
                              showQaPassword
                                ? isAr
                                  ? 'إخفاء كلمة مرور الاختبار'
                                  : 'Hide TEST password'
                                : isAr
                                  ? 'إظهار كلمة مرور الاختبار'
                                  : 'Reveal TEST password'
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                          >
                            {showQaPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            <span>
                              {showQaPassword
                                ? isAr
                                  ? 'إخفاء'
                                  : 'Hide'
                                : isAr
                                  ? 'إظهار'
                                  : 'Show'}
                            </span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIdentifier(qaCreds.managerUsername);
                              setPassword(qaCreds.ephemeralPassword);
                            }}
                            className="min-h-[44px] sm:min-h-[34px] rounded-lg bg-[#142D4E] px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-[#0D213B] cursor-pointer"
                          >
                            {isAr ? 'تعبئة المدير (TEST)' : 'Fill Manager (TEST)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIdentifier(qaCreds.receptionUsername);
                              setPassword(qaCreds.ephemeralPassword);
                            }}
                            className="min-h-[44px] sm:min-h-[34px] rounded-lg border border-[#1D6FD6]/40 bg-white px-2 py-1 text-[10.5px] font-semibold text-[#1559B0] hover:bg-[#E6F1FE] cursor-pointer"
                          >
                            {isAr ? 'تعبئة الاستقبال (TEST)' : 'Fill Reception (TEST)'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10.5px] leading-relaxed text-amber-900/85">
                        {isAr
                          ? 'ينشئ عيادة اختبار معزولة تماماً (بادئة TEST) بحسابَي مدير واستقبال وكلمة مرور مؤقتة عشوائية.'
                          : 'Creates a fully isolated TEST-prefixed clinic with manager and reception accounts and a random ephemeral password.'}
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : needsInitialSetup ? (
              <div>
                <div className="mb-4 flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF5FF] text-[#1D6FD6]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#142D4E]">
                      {isAr ? 'تأسيس العيادة لأول مرة' : 'First-Run Clinic Setup'}
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-[#60758B]">
                      {isAr
                        ? 'تُحفظ البيانات والملفات محلياً على هذا الجهاز.'
                        : 'Data and files are stored locally on this machine.'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSetup} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11.5px] font-semibold text-[#334A62]">
                      {isAr ? 'اسم العيادة (عربي) *' : 'Clinic Name (Arabic) *'}
                    </label>
                    <input
                      required
                      value={clinicNameAr}
                      onChange={(e) => setClinicNameAr(e.target.value)}
                      placeholder={isAr ? 'أدخل اسم العيادة' : 'Enter clinic name'}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6] focus:ring-2 focus:ring-[#1D6FD6]/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11.5px] font-semibold text-[#334A62]">
                        {isAr ? 'اسم العيادة (إنجليزي)' : 'Clinic Name (EN)'}
                      </label>
                      <input
                        dir="ltr"
                        value={clinicName}
                        onChange={(e) => setClinicName(e.target.value)}
                        placeholder={isAr ? 'اختياري' : 'Optional'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] font-semibold text-[#334A62]">
                        {isAr ? 'العملة الأساسية' : 'Base Currency'}
                      </label>
                      <select
                        value={baseCurrency}
                        onChange={(e) => setBaseCurrency(e.target.value as 'USD' | 'SYP')}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="SYP">SYP (ل.س)</option>
                      </select>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1D6FD6]">
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{isAr ? 'حساب مدير العيادة' : 'Clinic Administrator Account'}</span>
                    </div>

                    <input
                      required
                      value={fullNameAr}
                      onChange={(e) => setFullNameAr(e.target.value)}
                      placeholder={isAr ? 'الاسم الكامل للطبيب / المدير *' : 'Doctor / Admin full name *'}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        required
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={isAr ? 'اسم المستخدم' : 'username'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-mono text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                      />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={isAr ? 'البريد الإلكتروني للطبيب' : 'Doctor email address'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        required
                        type="password"
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        placeholder={isAr ? 'كلمة المرور (8+) *' : 'Password (8+) *'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                      />
                      <input
                        required
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={isAr ? 'تأكيد كلمة المرور *' : 'Confirm password *'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                      {error}
                    </div>
                  )}
                  {infoNotice && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-[#144A90]">
                      {infoNotice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FD6] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,111,214,0.6)] transition hover:bg-[#175EB8] disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {busy
                        ? isAr
                          ? 'جارٍ إنشاء العيادة...'
                          : 'Creating clinic...'
                        : isAr
                          ? 'إنشاء العيادة والبدء'
                          : 'Create Clinic & Start'}
                    </span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="py-4 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF5FF] text-[#1D6FD6]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#142D4E]">
                    {isAr ? 'إدارة الحسابات المحلية' : 'Local Staff Account Provisioning'}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5D7288]">
                    {isAr
                      ? 'تم تأسيس العيادة بالفعل. لحماية السجلات الطبية، تُنشأ حسابات الأطباء والموظفين من قِبل مدير العيادة داخل الإعدادات، وإنشاء حساب مدير العيادة الأول يتم بمطالبة مالك لمرة واحدة عند تفعيلها من إعدادات المشروع، ويظهر نموذجها عندها في شاشة الدخول.'
                      : 'This clinic is already initialized. For clinical security, staff accounts are created locally by the Clinic Admin inside Settings, and the first clinic admin account is created through a one-time owner claim when enabled in project settings; its form then appears on the sign-in screen.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className="min-h-[44px] w-full rounded-xl bg-[#1D6FD6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#175EB8] cursor-pointer"
                >
                  {isAr ? 'العودة إلى تسجيل الدخول' : 'Back to Sign In'}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
