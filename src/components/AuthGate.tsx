import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Globe,
  Info,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { Lang } from '../types/clinic.ts';
import { DentalAuthHero } from './DentalAuthHero.tsx';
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
  onEnterDemo?: () => void;
  demoBusy?: boolean;
}

const WHATSAPP_URL = 'https://wa.me/963998411102';

export function AuthGate({
  lang,
  onToggleLang,
  needsInitialSetup,
  onAuthenticated,
  onEnterDemo,
  demoBusy = false,
}: AuthGateProps) {
  const isAr = lang === 'ar';
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');

  // Sign-In state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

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
  const [loadSamplePatients, setLoadSamplePatients] = useState(true);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setInfoNotice(null);

    if (needsInitialSetup) {
      setAuthTab('signup');
      setError(null);
      setInfoNotice(
        isAr
          ? 'لم يتم تأسيس العيادة بعد. يرجى إكمال بيانات إنشاء العيادة والمدير المحلي أولاً، أو تشغيل الوضع التجريبي.'
          : 'This clinic has not been initialized yet. Complete the first-run setup below, or launch the isolated Demo Sandbox.',
      );
      return;
    }

    if (!identifier.trim() || !password) {
      setError(
        isAr
          ? 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم وكلمة المرور.'
          : 'Please enter your email or username and password.',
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
      if (res.token) setAuthToken(res.token);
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
        loadSamplePatients,
      });
      if (res.token) setAuthToken(res.token);
      onAuthenticated(res.token ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر إنشاء العيادة.' : 'Setup failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleGoogleClick() {
    setError(null);
    setInfoNotice(
      isAr
        ? 'يعمل النظام بنمط محلي آمن دون اتصال بالإنترنت (SQLite). للدخول الفوري استخدم البريد وكلمة المرور المحلية، أو جرّب الوضع التجريبي التعريفي.'
        : 'This installation runs offline-first with local SQLite authentication. Sign in with your local credentials, or explore the isolated Demo Sandbox.',
    );
  }

  function handleForgotClick() {
    setError(null);
    setInfoNotice(
      isAr
        ? 'استعادة كلمة المرور تتم محلياً عبر مدير العيادة من قائمة الإعدادات، أو بالتواصل مع الدعم التقني عبر واتساب.'
        : 'Password resets are handled locally by your Clinic Administrator in Settings, or via technical support.',
    );
  }

  return (
    <div dir="ltr" className="min-h-screen flex flex-col bg-[#F3F6FA] text-[#142D4E]">
      {/* Two-Column Split Viewport (Left: Pure White Auth Card | Right: Royal-Blue 3D Emblem Panel) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[44%_56%] xl:grid-cols-[42%_58%]">
        {/* LEFT PANEL: Crisp White SaaS Login Card */}
        <main className="relative flex flex-col justify-between bg-[#F3F6FA] px-5 py-5 sm:px-8 sm:py-6 lg:px-10 xl:px-14">
          {/* Top Utility Bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-[#1F3A5F] shadow-[0_2px_8px_rgba(15,43,92,0.04)] transition hover:border-[#1D6FD6]/40 hover:text-[#1D6FD6] whitespace-nowrap cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-[#1D6FD6]" />
              <span>{isAr ? 'English (LTR)' : 'العربية (RTL)'}</span>
            </button>

            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/85 px-3.5 py-1.5 text-[11.5px] font-medium text-[#526982] whitespace-nowrap"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#1D6FD6]" />
              <span>{isAr ? 'الوصول الآمن لمنصة العيادة' : 'Secure Clinic Access'}</span>
            </div>
          </div>

          {/* Centered Pure White Auth Card */}
          <div className="mx-auto my-6 w-full max-w-[430px] lg:my-8">
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="rounded-[24px] border border-slate-200/75 bg-white p-6 sm:p-8 shadow-[0_22px_55px_-22px_rgba(13,47,104,0.16)]"
            >
              {/* Brand Header: Shield + Tooth Mark */}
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
                    {isAr
                      ? 'منصة تشغيل عيادات الأسنان | نظام إدارة متكامل'
                      : 'Dental Practice OS | Integrated Management'}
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
                  className={`rounded-full py-2.5 text-xs sm:text-[13px] font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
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
                  className={`rounded-full py-2.5 text-xs sm:text-[13px] font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                    authTab === 'signup'
                      ? 'bg-[#1D6FD6] text-white shadow-[0_6px_16px_-4px_rgba(29,111,214,0.55)]'
                      : 'text-[#51657A] hover:text-[#142D4E]'
                  }`}
                >
                  {isAr ? 'إنشاء حساب جديد' : 'Create Account'}
                </button>
              </div>

              {authTab === 'login' ? (
                <>
                  {/* Heading */}
                  <div className="mb-5 text-center">
                    <h1 className="text-[26px] font-bold tracking-tight text-[#142D4E] leading-snug">
                      {isAr ? 'مرحباً بعودتك' : 'Welcome Back'}
                    </h1>
                    <p className="mt-1 text-[13px] text-[#5D7288]">
                      {isAr
                        ? 'سجّل الدخول لإدارة عيادتك ومتابعة أعمالك'
                        : 'Sign in to manage your clinic and daily workflow'}
                    </p>
                  </div>

                  {/* Subtle first-run hint when SQLite clinic DB is not initialized yet */}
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
                            </button>{' '}
                            أو استكشف الوضع التجريبي أدناه.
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
                            </button>{' '}
                            or try the Demo Sandbox below.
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
                        {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-[#7C91A6]" />
                        <input
                          id="dcos-login-email"
                          dir="ltr"
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="doctor@clinic.com"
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
                          className="absolute top-1/2 -translate-y-1/2 end-3 rounded-md p-1 text-[#7C91A6] hover:text-[#142D4E] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember me + Forgot Password */}
                    <div className="flex items-center justify-between gap-2 text-xs">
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
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FD6] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,111,214,0.65)] transition hover:bg-[#175EB8] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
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

                  {/* Divider */}
                  <div className="my-5 flex items-center gap-3 text-[11.5px] text-[#7D91A6]">
                    <span className="h-px flex-1 bg-slate-200" />
                    <span className="whitespace-nowrap">
                      {isAr ? 'أو المتابعة باستخدام' : 'Or continue with'}
                    </span>
                    <span className="h-px flex-1 bg-slate-200" />
                  </div>

                  {/* Google Sign-In Button */}
                  <button
                    type="button"
                    onClick={handleGoogleClick}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#D4DEE9] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F3A5F] shadow-[0_2px_6px_rgba(15,43,92,0.03)] transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                  >
                    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    <span>{isAr ? 'المتابعة بحساب Google' : 'Continue with Google'}</span>
                  </button>

                  {/* Isolated Demo Sandbox Quick Launch */}
                  {onEnterDemo && (
                    <button
                      type="button"
                      onClick={onEnterDemo}
                      disabled={demoBusy}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#1D6FD6]/30 bg-[#F2F8FF] px-4 py-2.5 text-xs font-semibold text-[#1559B0] transition hover:border-[#1D6FD6]/55 hover:bg-[#E6F1FE] disabled:opacity-60 cursor-pointer"
                    >
                      {demoBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FlaskConical className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {demoBusy
                          ? isAr
                            ? 'جارٍ تجهيز البيئة التجريبية...'
                            : 'Starting Demo Sandbox...'
                          : isAr
                            ? 'تجربة الوضع التجريبي التعريفي (Sandbox)'
                            : 'Explore Isolated Demo Sandbox'}
                      </span>
                    </button>
                  )}

                  {/* Support Link */}
                  <div className="mt-5 text-center text-xs text-[#64798E]">
                    {isAr ? 'هل تحتاج إلى مساعدة؟ ' : 'Need assistance? '}
                    <a
                      href={WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#1D6FD6] hover:text-[#1354A6] hover:underline underline-offset-2"
                    >
                      {isAr ? 'اتصل بالدعم التقني' : 'Contact Technical Support'}
                    </a>
                  </div>
                </>
              ) : needsInitialSetup ? (
                /* First-Run Clinic Setup Wizard */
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
                          ? 'تحفظ البيانات والملفات محلياً بالكامل على هذا الجهاز.'
                          : 'Data and files are stored locally on this machine (SQLite).'}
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
                        placeholder={isAr ? 'عيادة الشفاء التخصصية للأسنان' : 'Al-Shifa Dental Clinic'}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#142D4E] outline-none focus:border-[#1D6FD6] focus:ring-2 focus:ring-[#1D6FD6]/15"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-[11.5px] font-semibold text-[#334A62]">
                          {isAr ? 'الاسم (إنجليزي)' : 'Clinic Name (EN)'}
                        </label>
                        <input
                          dir="ltr"
                          value={clinicName}
                          onChange={(e) => setClinicName(e.target.value)}
                          placeholder="Al-Shifa Dental"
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
                        <span>{isAr ? 'حساب مدير العيادة المحلي' : 'Local Administrator Account'}</span>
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
                          placeholder="admin"
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-mono text-[#142D4E] outline-none focus:border-[#1D6FD6]"
                        />
                        <input
                          required
                          type="email"
                          dir="ltr"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="doctor@clinic.com"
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

                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-[#F7FAFD] px-3 py-2 text-[11px] text-[#334A62]">
                      <input
                        type="checkbox"
                        checked={loadSamplePatients}
                        onChange={(e) => setLoadSamplePatients(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D6FD6]"
                      />
                      <span>
                        {isAr
                          ? 'تحميل 5 مرضى تجريبيين لاختبار المخطط ثلاثي الأبعاد'
                          : 'Load 5 sample patients to test 3D charting'}
                      </span>
                    </label>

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
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FD6] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,111,214,0.6)] transition hover:bg-[#175EB8] disabled:opacity-60 cursor-pointer"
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
                /* Clinic already initialized — staff creation is admin-managed locally */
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
                        ? 'تم تأسيس العيادة بالفعل. لحماية السجلات الطبية، تُنشأ حسابات الأطباء والموظفين محلياً من قِبل مدير العيادة داخل لوحة الإعدادات.'
                        : 'This clinic is already initialized. For clinical security, staff accounts are created locally by the Clinic Admin inside Settings.'}
                    </p>
                  </div>
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setAuthTab('login')}
                      className="w-full rounded-xl bg-[#1D6FD6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#175EB8] cursor-pointer"
                    >
                      {isAr ? 'العودة إلى تسجيل الدخول' : 'Back to Sign In'}
                    </button>
                    {onEnterDemo && (
                      <button
                        type="button"
                        onClick={onEnterDemo}
                        disabled={demoBusy}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1D6FD6]/30 bg-[#F2F8FF] px-4 py-2.5 text-xs font-semibold text-[#1559B0] hover:bg-[#E6F1FE] cursor-pointer"
                      >
                        <FlaskConical className="h-3.5 w-3.5" />
                        <span>
                          {isAr ? 'تجربة الوضع التجريبي التعريفي (Sandbox)' : 'Explore Isolated Demo Sandbox'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Balanced Spacer for Desktop Symmetry */}
          <div className="hidden lg:block h-2" aria-hidden="true" />
        </main>

        {/* RIGHT PANEL: Royal-Blue 3D Translucent Tooth Emblem & Orbital Interactive Showcase */}
        <DentalAuthHero lang={lang} onEnterDemo={onEnterDemo} demoBusy={demoBusy} />
      </div>

      {/* Full-Width Clean Attribution Footer Bar */}
      <footer className="border-t border-slate-200/80 bg-[#EAF0F7] px-4 py-2.5">
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-full bg-white/90 px-5 py-1.5 text-[11.5px] font-medium text-[#2A425E] shadow-[0_2px_10px_rgba(15,43,92,0.06)] border border-slate-200/70 w-fit"
        >
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-[#1D6FD6] transition"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="11" fill="#25D366" />
              <path
                d="M17.2 14.3c-.3-.1-1.7-.8-1.9-.9-.3-.1-.4-.1-.6.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.8-.7-1.4-1.7-1.6-1.9-.2-.3 0-.4.1-.6.1-.1.3-.3.4-.5.1-.1.2-.3.3-.4.1-.2 0-.3 0-.5-.1-.1-.6-1.5-.8-2-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s1 2.6 1.1 2.8c.1.2 1.9 2.9 4.6 4.1.6.3 1.1.4 1.5.6.6.2 1.2.2 1.7.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.2-.3-.2-.6-.4z"
                fill="#FFFFFF"
              />
            </svg>
            <span>
              {isAr
                ? 'تم إعداده بواسطة الدكتور حمزة المذيب | رقم الواتساب: 0998411102'
                : 'Developed by Dr. Hamza Al-Muzayeb | WhatsApp: 0998411102'}
            </span>
          </a>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">|</span>
          <span className="text-[#5A7088]" dir="ltr">
            Dr. Hamza Al-Muzayeb • {isAr ? 'مطور النظام' : 'System Developer'}
          </span>
        </div>
      </footer>
    </div>
  );
}
