import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Info,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { Lang } from '../types/clinic.ts';
import { ApiError, apiJson, setAuthToken } from '../lib/api.ts';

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

const REMEMBERED_IDENTIFIER_KEY = 'dcos_remembered_identifier';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 256;

function readRememberedIdentifier(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(REMEMBERED_IDENTIFIER_KEY) || '';
  } catch {
    return '';
  }
}

function saveRememberedIdentifier(identifier: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (identifier && identifier.trim()) {
      window.localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, identifier.trim());
    } else {
      window.localStorage.removeItem(REMEMBERED_IDENTIFIER_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

interface PasswordAnalysis {
  validServerRule: boolean;
  tooLong: boolean;
  level: 0 | 1 | 2 | 3 | 4;
  labelAr: string;
  labelEn: string;
  missingAr: string[];
  missingEn: string[];
}

function analyzePassword(pwd: string): PasswordAnalysis {
  const len = pwd.length;
  const hasMinLen = len >= MIN_PASSWORD_LENGTH;
  const tooLong = len > MAX_PASSWORD_LENGTH;
  const hasStrongLen = len >= 12;
  const hasLower = /[a-z]/.test(pwd);
  const hasUpper = /[A-Z]/.test(pwd);
  const hasDigit = /\d/.test(pwd);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(pwd);

  const missingAr: string[] = [];
  const missingEn: string[] = [];

  if (!hasMinLen) {
    const remaining = MIN_PASSWORD_LENGTH - len;
    missingAr.push(
      remaining === 1
        ? 'حرف واحد إضافي على الأقل (الحد الأدنى 8 أحرف)'
        : remaining === 2
          ? 'حرفان إضافيان على الأقل (الحد الأدنى 8 أحرف)'
          : `${remaining} أحرف إضافية على الأقل (الحد الأدنى 8 أحرف)`,
    );
    missingEn.push(`${remaining} more character${remaining === 1 ? '' : 's'} needed (min 8)`);
  }
  if (tooLong) {
    missingAr.push('تتجاوز الحد الأقصى المسموح (256 حرفاً)');
    missingEn.push('Exceeds maximum length (256 characters)');
  }
  if (!hasUpper || !hasLower) {
    missingAr.push('أحرف كبيرة وصغيرة');
    missingEn.push('uppercase & lowercase letters');
  }
  if (!hasDigit) {
    missingAr.push('رقم واحد على الأقل');
    missingEn.push('at least one number');
  }
  if (!hasSymbol) {
    missingAr.push('رمز خاص (مثل ! أو @)');
    missingEn.push('a symbol (e.g. ! or @)');
  }

  let score = 0;
  if (hasMinLen) score += 1;
  if (hasStrongLen) score += 1;
  if (hasLower && hasUpper) score += 1;
  if (hasDigit) score += 1;
  if (hasSymbol) score += 1;

  let level: 0 | 1 | 2 | 3 | 4 = 0;
  if (len === 0) level = 0;
  else if (!hasMinLen || tooLong) level = 1;
  else if (score <= 2) level = 2;
  else if (score <= 3) level = 3;
  else level = 4;

  const labels: Record<0 | 1 | 2 | 3 | 4, { ar: string; en: string }> = {
    0: { ar: 'أدخل كلمة المرور', en: 'Enter a password' },
    1: { ar: 'ضعيفة', en: 'Weak' },
    2: { ar: 'مقبولة', en: 'Fair' },
    3: { ar: 'جيدة', en: 'Good' },
    4: { ar: 'قوية', en: 'Strong' },
  };

  return {
    validServerRule: hasMinLen && !tooLong,
    tooLong,
    level,
    labelAr: labels[level].ar,
    labelEn: labels[level].en,
    missingAr,
    missingEn,
  };
}

function localizeAuthError(err: unknown, isAr: boolean, context: 'login' | 'signup'): string {
  if (err instanceof ApiError) {
    const raw = err.message || '';
    if (err.status === 423 || err.code === 'ACCOUNT_LOCKED') {
      return isAr
        ? 'تم إيقاف محاولات الدخول مؤقتاً لحماية الحساب. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.'
        : 'Sign-in attempts are temporarily paused for security. Please wait and try again.';
    }
    if (err.status === 429) {
      return isAr
        ? 'عدد المحاولات كبير خلال وقت قصير. يرجى الانتظار دقيقة ثم المحاولة مجدداً.'
        : 'Too many attempts in a short time. Please wait a minute and try again.';
    }
    if (err.status === 401) {
      return isAr
        ? 'بيانات الدخول غير صحيحة. تأكد من البريد الإلكتروني أو اسم المستخدم وكلمة المرور.'
        : 'Incorrect credentials. Please check your email or username and password.';
    }
    if (/[\u0600-\u06FF]/.test(raw)) {
      return raw;
    }
  }
  if (err instanceof Error) {
    if (/[\u0600-\u06FF]/.test(err.message)) return err.message;
    if (/failed to fetch|network/i.test(err.message)) {
      return isAr
        ? 'تعذر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.'
        : 'Unable to reach the server. Check your connection and try again.';
    }
  }
  if (context === 'login') {
    return isAr
      ? 'تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.'
      : 'Unable to sign in. Check your credentials and try again.';
  }
  return isAr
    ? 'تعذر إنشاء الحساب والعيادة. تحقق من البيانات وحاول مرة أخرى.'
    : 'Could not create account and clinic. Verify your details and try again.';
}

const focusRingClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1686D9] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#142030]';

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  show: boolean;
  onToggleShow: () => void;
  isAr: boolean;
  autoComplete?: string;
  placeholder?: string;
  error?: string | null;
  describedBy?: string;
  disabled?: boolean;
  leadingIcon?: React.ReactNode;
  dir?: 'ltr' | 'rtl';
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  show,
  onToggleShow,
  isAr,
  autoComplete,
  placeholder,
  error,
  describedBy,
  disabled,
  leadingIcon,
  dir = 'ltr',
}: PasswordFieldProps) {
  const errId = `${id}-err`;
  const ariaDescribedBy = [describedBy, error ? errId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1.5 block text-[13px] font-semibold text-[#233C58] dark:text-[#D9E6F2]"
      >
        {label}
      </label>
      <div
        className={`flex min-h-[46px] w-full items-center overflow-hidden rounded-xl border bg-white transition dark:bg-[#1A283B] ${
          error
            ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20'
            : 'border-[#CBD5E1] dark:border-[#30455F] focus-within:border-[#1686D9] focus-within:ring-2 focus-within:ring-[#1686D9]/20'
        }`}
      >
        {leadingIcon && (
          <span className="pointer-events-none shrink-0 ps-3.5 text-[#6D8295] dark:text-[#8FA4BA]">
            {leadingIcon}
          </span>
        )}
        <input
          id={id}
          dir={dir}
          type={show ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={ariaDescribedBy}
          className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-[#142D4E] placeholder:text-[#8EA1B4] outline-none disabled:opacity-60 dark:text-[#E7EFF7] dark:placeholder:text-[#7C93AA]"
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-pressed={show}
          aria-controls={id}
          aria-label={
            show
              ? isAr
                ? `إخفاء ${label}`
                : `Hide ${label}`
              : isAr
                ? `إظهار ${label}`
                : `Show ${label}`
          }
          className="flex min-h-[44px] shrink-0 items-center gap-1.5 border-s border-[#E2EAF2] px-3 text-xs font-semibold text-[#1686D9] transition hover:bg-[#F3F8FC] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1686D9] dark:border-[#2C4058] dark:text-[#5BB3F6] dark:hover:bg-[#213248]"
        >
          {show ? <EyeOff className="h-4 w-4 shrink-0" /> : <Eye className="h-4 w-4 shrink-0" />}
          <span>{show ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}</span>
        </button>
      </div>
      {error && (
        <p id={errId} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function PasswordStrengthMeter({
  id,
  password,
  isAr,
}: {
  id: string;
  password: string;
  isAr: boolean;
}) {
  const analysis = useMemo(() => analyzePassword(password), [password]);

  if (!password) {
    return (
      <p id={id} className="mt-1.5 text-xs text-[#5C7388] dark:text-[#8FA4BA]">
        {isAr
          ? 'الحد الأدنى المطلوب: 8 أحرف. يُفضّل الجمع بين أحرف وأرقام ورمز.'
          : 'Minimum required: 8 characters. Mix letters, numbers, and a symbol for better security.'}
      </p>
    );
  }

  const barColors: Record<0 | 1 | 2 | 3 | 4, string> = {
    0: 'bg-slate-200 dark:bg-slate-700',
    1: 'bg-rose-500',
    2: 'bg-amber-500',
    3: 'bg-[#1686D9]',
    4: 'bg-emerald-600',
  };

  const textColors: Record<0 | 1 | 2 | 3 | 4, string> = {
    0: 'text-[#5C7388] dark:text-[#8FA4BA]',
    1: 'text-rose-700 dark:text-rose-300',
    2: 'text-amber-700 dark:text-amber-300',
    3: 'text-[#0F6EB8] dark:text-[#5BB3F6]',
    4: 'text-emerald-700 dark:text-emerald-300',
  };

  const missingList = isAr ? analysis.missingAr : analysis.missingEn;

  return (
    <div id={id} className="mt-2 space-y-1.5" aria-live="polite">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#5C7388] dark:text-[#8FA4BA]">
          {isAr ? 'قوة كلمة المرور:' : 'Password strength:'}
        </span>
        <span className={`font-semibold ${textColors[analysis.level]}`}>
          {isAr ? analysis.labelAr : analysis.labelEn}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-colors duration-200 ${
              analysis.level >= segment ? barColors[analysis.level] : 'bg-[#E2EAF2] dark:bg-[#25364D]'
            }`}
          />
        ))}
      </div>
      {!analysis.validServerRule ? (
        <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
          {isAr
            ? `المطلوب: ${missingList[0]}`
            : `Required: ${missingList[0]}`}
        </p>
      ) : missingList.length > 0 ? (
        <p className="text-xs text-[#5C7388] dark:text-[#8FA4BA]">
          {isAr
            ? `مستوفية للحد الأدنى. لتقويتها أضف: ${missingList.join('، ')}.`
            : `Meets minimum. To strengthen, add: ${missingList.join(', ')}.`}
        </p>
      ) : (
        <p className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{isAr ? 'كلمة مرور قوية ومناسبة.' : 'Strong password.'}</span>
        </p>
      )}
    </div>
  );
}

export function AuthGate({
  lang,
  onToggleLang,
  needsInitialSetup,
  onAuthenticated,
}: AuthGateProps) {
  const isAr = lang === 'ar';
  const baseId = useId();
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');

  // Sign-In state
  const [identifier, setIdentifier] = useState(() => readRememberedIdentifier());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(readRememberedIdentifier()));
  const [loginTouched, setLoginTouched] = useState<{ identifier?: boolean; password?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const loginInFlightRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  // Self-Service Signup state
  const [signupFullName, setSignupFullName] = useState('');
  const [signupClinicName, setSignupClinicName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false);
  const [signupCurrency, setSignupCurrency] = useState<'USD' | 'SYP'>('USD');
  const [signupTouched, setSignupTouched] = useState<Record<string, boolean>>({});
  const [signupBusy, setSignupBusy] = useState(false);
  const signupInFlightRef = useRef(false);
  const [signupSuccess, setSignupSuccess] = useState<string | null>(null);

  // Preview-only isolated TEST clinic state (hidden and disabled in production)
  const [qaEnabled, setQaEnabled] = useState(false);
  const [qaBusy, setQaBusy] = useState(false);
  const [qaConfirm, setQaConfirm] = useState(false);
  const [qaCreds, setQaCreds] = useState<{
    ephemeralPassword: string;
    managerUsername: string;
    receptionUsername: string;
  } | null>(null);
  const [showQaPassword, setShowQaPassword] = useState(false);

  const loginTabRef = useRef<HTMLButtonElement>(null);
  const signupTabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/qa/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { enabled?: boolean } | null) => {
        if (active && d?.enabled === true) setQaEnabled(true);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  // Live validation helpers
  const loginIdentifierError = useMemo(() => {
    if (!loginTouched.identifier) return null;
    const trimmed = identifier.trim();
    if (!trimmed) {
      return isAr ? 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم.' : 'Please enter your email or username.';
    }
    if (trimmed.length > 254) {
      return isAr ? 'القيمة المدخلة طويلة جداً.' : 'Value is too long.';
    }
    if (trimmed.includes('@') && !isValidEmail(trimmed)) {
      return isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Please enter a valid email address.';
    }
    return null;
  }, [identifier, isAr, loginTouched.identifier]);

  const loginPasswordError = useMemo(() => {
    if (!loginTouched.password) return null;
    if (!password) {
      return isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your password.';
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      return isAr ? 'كلمة المرور تتجاوز الحد المسموح.' : 'Password exceeds maximum length.';
    }
    return null;
  }, [isAr, loginTouched.password, password]);

  const signupFullNameError = useMemo(() => {
    if (!signupTouched.fullName) return null;
    if (!signupFullName.trim()) {
      return isAr ? 'يرجى إدخال اسم الطبيب الكامل.' : 'Please enter doctor full name.';
    }
    return null;
  }, [signupFullName, signupTouched.fullName, isAr]);

  const signupClinicNameError = useMemo(() => {
    if (!signupTouched.clinicName) return null;
    if (!signupClinicName.trim()) {
      return isAr ? 'يرجى إدخال اسم العيادة.' : 'Please enter clinic name.';
    }
    return null;
  }, [signupClinicName, signupTouched.clinicName, isAr]);

  const signupEmailError = useMemo(() => {
    if (!signupTouched.email) return null;
    if (!signupEmail.trim()) {
      return isAr ? 'يرجى إدخال البريد الإلكتروني.' : 'Please enter email address.';
    }
    if (!isValidEmail(signupEmail)) {
      return isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Please enter a valid email address.';
    }
    return null;
  }, [signupEmail, signupTouched.email, isAr]);

  const signupPasswordAnalysis = useMemo(() => analyzePassword(signupPassword), [signupPassword]);

  const signupPasswordError = useMemo(() => {
    if (!signupTouched.password) return null;
    if (!signupPassword) {
      return isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter password.';
    }
    if (!signupPasswordAnalysis.validServerRule) {
      return isAr
        ? signupPasswordAnalysis.missingAr[0] || 'كلمة المرور غير مستوفية للشروط.'
        : signupPasswordAnalysis.missingEn[0] || 'Password does not meet requirements.';
    }
    return null;
  }, [signupPassword, signupPasswordAnalysis, signupTouched.password, isAr]);

  const signupConfirmError = useMemo(() => {
    if (!signupTouched.confirm && !signupConfirmPassword) return null;
    if (!signupConfirmPassword) {
      return isAr ? 'يرجى تأكيد كلمة المرور.' : 'Please confirm password.';
    }
    if (signupPassword !== signupConfirmPassword) {
      return isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.';
    }
    return null;
  }, [signupConfirmPassword, signupPassword, signupTouched.confirm, isAr]);

  function switchTab(next: 'login' | 'signup') {
    setAuthTab(next);
    setError(null);
    setInfoNotice(null);
    if (next === 'signup') {
      setSignupSuccess(null);
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const next = authTab === 'login' ? 'signup' : 'login';
      switchTab(next);
      if (next === 'login') loginTabRef.current?.focus();
      else signupTabRef.current?.focus();
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (loginInFlightRef.current || busy) return;

    setInfoNotice(null);
    setSignupSuccess(null);

    setLoginTouched({ identifier: true, password: true });
    const trimmedId = identifier.trim();
    if (!trimmedId || (trimmedId.includes('@') && !isValidEmail(trimmedId)) || trimmedId.length > 254) {
      setError(
        trimmedId && trimmedId.includes('@')
          ? isAr
            ? 'صيغة البريد الإلكتروني غير صحيحة.'
            : 'Please enter a valid email address.'
          : isAr
            ? 'يرجى إدخال البريد الإلكتروني أو اسم المستخدم.'
            : 'Please enter your email or username.',
      );
      return;
    }
    if (!password || password.length > MAX_PASSWORD_LENGTH) {
      setError(isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your password.');
      return;
    }

    loginInFlightRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await apiJson<{ token?: string }>('/auth/login', 'POST', {
        identifier: trimmedId,
        password,
        rememberMe,
      });
      saveRememberedIdentifier(rememberMe ? trimmedId : null);
      if (res.token) setAuthToken(res.token, rememberMe);
      onAuthenticated(res.token ?? null);
    } catch (err) {
      setError(localizeAuthError(err, isAr, 'login'));
    } finally {
      loginInFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (signupInFlightRef.current || signupBusy) return;

    setError(null);
    setInfoNotice(null);

    setSignupTouched({
      fullName: true,
      clinicName: true,
      email: true,
      password: true,
      confirm: true,
    });

    if (!signupFullName.trim() || !signupClinicName.trim() || !signupEmail.trim() || !isValidEmail(signupEmail)) {
      setError(
        isAr
          ? 'يرجى تعبئة اسم الطبيب، اسم العيادة، وبريد إلكتروني صحيح.'
          : 'Please enter doctor name, clinic name, and a valid email address.',
      );
      return;
    }
    if (!signupPasswordAnalysis.validServerRule) {
      setError(
        isAr
          ? `كلمة المرور غير مستوفية للشروط: ${signupPasswordAnalysis.missingAr[0]}`
          : `Password does not meet requirements: ${signupPasswordAnalysis.missingEn[0]}`,
      );
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }

    signupInFlightRef.current = true;
    setSignupBusy(true);
    try {
      const normalizedEmail = signupEmail.trim().toLowerCase();
      const res = await apiJson<{ token?: string }>('/auth/signup', 'POST', {
        clinicNameAr: signupClinicName.trim(),
        clinicName: signupClinicName.trim(),
        fullNameAr: signupFullName.trim(),
        email: normalizedEmail,
        password: signupPassword,
        confirmPassword: signupConfirmPassword,
        baseCurrency: signupCurrency,
      });

      if (res.token) {
        setAuthToken(res.token, true);
        onAuthenticated(res.token);
      } else {
        setSignupSuccess(
          isAr
            ? 'تم إنشاء العيادة والحساب بنجاح. يرجى تسجيل الدخول.'
            : 'Clinic and account created successfully. Please sign in.',
        );
        setAuthTab('login');
        setIdentifier(normalizedEmail);
      }
    } catch (err) {
      setError(localizeAuthError(err, isAr, 'signup'));
    } finally {
      signupInFlightRef.current = false;
      setSignupBusy(false);
    }
  }

  async function handleProvisionQaClinic() {
    if (!qaConfirm) {
      setQaConfirm(true);
      return;
    }
    setQaConfirm(false);
    setQaBusy(true);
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

  function handleForgotClick() {
    setError(null);
    setInfoNotice(
      isAr
        ? 'لإعادة تعيين كلمة المرور، تواصل مع الدعم الفني أو قم بإنشاء حساب عيادة جديد.'
        : 'To reset your password, contact support or create a new clinic account.',
    );
  }

  const loginEmailInputId = `${baseId}-login-id`;
  const loginEmailErrId = `${baseId}-login-id-err`;
  const loginPasswordInputId = `${baseId}-login-pwd`;
  const signupFullNameId = `${baseId}-signup-fullname`;
  const signupClinicNameId = `${baseId}-signup-clinicname`;
  const signupEmailId = `${baseId}-signup-email`;
  const signupPwdId = `${baseId}-signup-pwd`;
  const signupPwdHintId = `${baseId}-signup-pwd-hint`;
  const signupConfirmId = `${baseId}-signup-confirm`;
  const signupCurrencyId = `${baseId}-signup-currency`;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#F3F8FC] text-[#142D4E] dark:bg-[#0D1622] dark:text-[#E7EFF7]"
    >
      <main className="flex-1 flex flex-col px-4 py-4 sm:px-6 sm:py-6">
        {/* Minimal Top Utility Bar */}
        <header className="mx-auto flex w-full max-w-[460px] items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#526982] dark:text-[#9BB0C6] min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#1686D9] dark:text-[#3DA2F2]" />
            <span className="truncate">
              {isAr ? 'نظام إدارة عيادة الأسنان' : 'Dental Clinic Management'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label={isAr ? 'تبديل اللغة إلى الإنجليزية' : 'Switch language to Arabic'}
            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#D9E6F0] bg-white px-3.5 text-xs font-semibold text-[#1F3A5F] transition hover:border-[#1686D9]/50 hover:text-[#1686D9] whitespace-nowrap cursor-pointer dark:border-[#25364D] dark:bg-[#142030] dark:text-[#DCE8F4] dark:hover:text-[#5BB3F6] ${focusRingClass}`}
          >
            <Globe className="h-4 w-4 shrink-0 text-[#1686D9] dark:text-[#3DA2F2]" />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>
        </header>

        {/* Centered Single-Elevation Auth Card */}
        <div className="mx-auto my-auto w-full max-w-[460px] py-5 sm:py-8">
          <section className="w-full rounded-2xl border border-[#D9E6F0] bg-white p-5 sm:p-8 shadow-[0_18px_45px_-24px_rgba(13,47,104,0.16)] dark:border-[#25364D] dark:bg-[#142030]">
            {/* Brand Header */}
            <div className="mb-6 flex items-center justify-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 56 56"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-11 w-11"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="shieldOutline" x1="8" y1="4" x2="48" y2="52" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#1686D9" />
                      <stop offset="100%" stopColor="#1BA8C4" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M28 4L8 12.2v14.1C8 39.2 16.5 48.9 28 52c11.5-3.1 20-12.8 20-25.7V12.2L28 4z"
                    fill="#EBF6FD"
                    stroke="url(#shieldOutline)"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M21.4 17.5c-3.6 0-6.2 2.8-6.2 7 0 5 2.3 9.5 3.6 15.2.5 2 2.5 2.1 3.3.2l2.1-4.8c1-2.4 4.5-2.4 5.6 0l2.1 4.8c.8 1.9 2.8 1.8 3.3-.2 1.3-5.7 3.6-10.2 3.6-15.2 0-4.2-2.6-7-6.2-7-2.1 0-3.7 1.1-5.6 1.1s-3.5-1.1-5.6-1.1z"
                    fill="#FFFFFF"
                    stroke="#1686D9"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M20 22.8c1-1.3 2.5-1.9 4.2-1.6"
                    stroke="#1BA8C4"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="min-w-0 text-start">
                <div
                  className="text-xl font-bold tracking-tight text-[#142D4E] leading-tight dark:text-[#E7EFF7]"
                  dir="ltr"
                >
                  Dental Clinic OS
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#5C7388] dark:text-[#8FA4BA]">
                  {isAr ? 'بوابة دخول الطبيب والموظفين' : 'Doctor & Staff Portal'}
                </div>
              </div>
            </div>

            {/* Two Clear Large Segmented Tabs */}
            <div
              role="tablist"
              aria-label={isAr ? 'خيارات الدخول وإنشاء الحساب' : 'Sign in and create account tabs'}
              onKeyDown={handleTabKeyDown}
              className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-[#EDF3F8] p-1 dark:bg-[#0D1622]"
            >
              <button
                ref={loginTabRef}
                id={`${baseId}-tab-login`}
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                aria-controls={`${baseId}-panel-login`}
                onClick={() => switchTab('login')}
                className={`min-h-[48px] rounded-lg px-2 py-2 text-[13px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${focusRingClass} ${
                  authTab === 'login'
                    ? 'bg-[#1686D9] text-white shadow-sm'
                    : 'text-[#445C75] hover:text-[#142D4E] dark:text-[#9BB0C6] dark:hover:text-white'
                }`}
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                ref={signupTabRef}
                id={`${baseId}-tab-signup`}
                type="button"
                role="tab"
                aria-selected={authTab === 'signup'}
                aria-controls={`${baseId}-panel-signup`}
                onClick={() => switchTab('signup')}
                className={`min-h-[48px] rounded-lg px-2 py-2 text-[13px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${focusRingClass} ${
                  authTab === 'signup'
                    ? 'bg-[#1686D9] text-white shadow-sm'
                    : 'text-[#445C75] hover:text-[#142D4E] dark:text-[#9BB0C6] dark:hover:text-white'
                }`}
              >
                {isAr ? 'إنشاء حساب جديد' : 'Create Account'}
              </button>
            </div>

            {/* LOGIN TAB */}
            {authTab === 'login' ? (
              <div
                id={`${baseId}-panel-login`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-login`}
              >
                <div className="mb-5 text-center">
                  <h1 className="text-[22px] font-bold tracking-tight text-[#142D4E] leading-snug dark:text-[#E7EFF7]">
                    {isAr ? 'تسجيل الدخول' : 'Sign In'}
                  </h1>
                  <p className="mt-1 text-[13px] text-[#5C7388] dark:text-[#8FA4BA]">
                    {isAr
                      ? 'أدخل بيانات حسابك للمتابعة إلى عيادتك'
                      : 'Enter your account details to continue to your clinic'}
                  </p>
                </div>

                {signupSuccess && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{signupSuccess}</span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-800 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                {infoNotice && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-[#BFE3F8] bg-[#EBF6FD] px-3.5 py-3 text-xs leading-relaxed text-[#0F4C81] dark:border-[#24507A] dark:bg-[#10283E] dark:text-[#A9D6F7]"
                  >
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1686D9] dark:text-[#5BB3F6]" />
                    <span>{infoNotice}</span>
                  </div>
                )}

                <form onSubmit={handleLogin} noValidate className="space-y-4">
                  {/* Email or Username */}
                  <div className="min-w-0">
                    <label
                      htmlFor={loginEmailInputId}
                      className="mb-1.5 block text-[13px] font-semibold text-[#233C58] dark:text-[#D9E6F2]"
                    >
                      {isAr ? 'البريد الإلكتروني أو اسم المستخدم' : 'Email or Username'}
                    </label>
                    <div
                      className={`flex min-h-[46px] w-full items-center overflow-hidden rounded-xl border bg-white transition dark:bg-[#1A283B] ${
                        loginIdentifierError
                          ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20'
                          : 'border-[#CBD5E1] dark:border-[#30455F] focus-within:border-[#1686D9] focus-within:ring-2 focus-within:ring-[#1686D9]/20'
                      }`}
                    >
                      <span className="pointer-events-none shrink-0 ps-3.5 text-[#6D8295] dark:text-[#8FA4BA]">
                        <Mail className="h-4 w-4" />
                      </span>
                      <input
                        id={loginEmailInputId}
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          if (error) setError(null);
                        }}
                        onBlur={() => setLoginTouched((t) => ({ ...t, identifier: true }))}
                        disabled={busy}
                        placeholder={isAr ? 'مثال: doctor@clinic.com' : 'e.g. doctor@clinic.com'}
                        aria-invalid={loginIdentifierError ? true : undefined}
                        aria-describedby={loginIdentifierError ? loginEmailErrId : undefined}
                        className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-[#142D4E] placeholder:text-[#8EA1B4] outline-none disabled:opacity-60 dark:text-[#E7EFF7] dark:placeholder:text-[#7C93AA]"
                      />
                    </div>
                    {loginIdentifierError && (
                      <p
                        id={loginEmailErrId}
                        role="alert"
                        className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{loginIdentifierError}</span>
                      </p>
                    )}
                  </div>

                  {/* Password */}
                  <PasswordField
                    id={loginPasswordInputId}
                    label={isAr ? 'كلمة المرور' : 'Password'}
                    value={password}
                    onChange={(val) => {
                      setPassword(val);
                      if (error) setError(null);
                    }}
                    onBlur={() => setLoginTouched((t) => ({ ...t, password: true }))}
                    show={showPassword}
                    onToggleShow={() => setShowPassword((s) => !s)}
                    isAr={isAr}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    error={loginPasswordError}
                    disabled={busy}
                    leadingIcon={<Lock className="h-4 w-4" />}
                  />

                  {/* Remember Me & Forgot Password */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg pe-2 text-[13px] text-[#334A62] select-none dark:text-[#CBD8E6]`}
                    >
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setRememberMe(checked);
                          if (!checked) saveRememberedIdentifier(null);
                        }}
                        disabled={busy}
                        className={`h-4 w-4 rounded border-[#CBD5E1] text-[#1686D9] accent-[#1686D9] cursor-pointer ${focusRingClass}`}
                      />
                      <span>{isAr ? 'تذكّرني' : 'Remember me'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotClick}
                      className={`min-h-[44px] rounded-lg px-1.5 text-[13px] font-semibold text-[#1686D9] hover:text-[#0F6EB8] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap dark:text-[#5BB3F6] ${focusRingClass}`}
                    >
                      {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                    </button>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={busy}
                    aria-busy={busy}
                    className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1686D9] px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-[#0F6EB8] active:scale-[0.99] disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer ${focusRingClass}`}
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        <span>{isAr ? 'جارٍ تسجيل الدخول...' : 'Signing in...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
                        {isAr ? (
                          <ArrowLeft className="h-4 w-4 shrink-0" />
                        ) : (
                          <ArrowRight className="h-4 w-4 shrink-0" />
                        )}
                      </>
                    )}
                  </button>
                </form>

                {/* Preview-only isolated TEST clinic access (disabled and hidden in production) */}
                {qaEnabled && (
                  <div className="mt-5 border-t border-[#E6EEF5] pt-4 text-start space-y-2 dark:border-[#25364D]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-900 dark:text-amber-300">
                        {isAr ? 'بيئة اختبار معزولة (TEST — معاينة فقط)' : 'Isolated TEST Clinic (Preview Only)'}
                      </span>
                      <button
                        type="button"
                        disabled={qaBusy}
                        onClick={() => void handleProvisionQaClinic()}
                        className={`min-h-[44px] rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer whitespace-nowrap dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 ${focusRingClass}`}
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
                    {qaConfirm && (
                      <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        تحذير: إعادة التجهيز ستمسح بيانات TEST الحالية وتعيد بذرها. اضغط زر التجهيز مرة أخرى للتأكيد أو{' '}
                        <button
                          type="button"
                          onClick={() => setQaConfirm(false)}
                          className="underline cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    )}
                    {qaCreds ? (
                      <div className="space-y-2 text-xs text-amber-950 dark:text-amber-100">
                        <div
                          className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 dark:border-amber-700/60 dark:bg-amber-950/30"
                          dir="ltr"
                        >
                          <div className="font-mono text-[11px] truncate">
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
                            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded px-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer dark:text-amber-200 dark:hover:bg-amber-900/40 ${focusRingClass}`}
                          >
                            {showQaPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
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
                        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIdentifier(qaCreds.managerUsername);
                              setPassword(qaCreds.ephemeralPassword);
                            }}
                            className={`min-h-[44px] rounded-lg bg-[#142D4E] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[#0D213B] cursor-pointer ${focusRingClass}`}
                          >
                            {isAr ? 'تعبئة المدير (TEST)' : 'Fill Manager (TEST)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIdentifier(qaCreds.receptionUsername);
                              setPassword(qaCreds.ephemeralPassword);
                            }}
                            className={`min-h-[44px] rounded-lg border border-[#1686D9]/40 bg-white px-2.5 py-2 text-xs font-semibold text-[#0F6EB8] hover:bg-[#EBF6FD] cursor-pointer dark:bg-[#1A283B] dark:text-[#5BB3F6] ${focusRingClass}`}
                          >
                            {isAr ? 'تعبئة الاستقبال (TEST)' : 'Fill Reception (TEST)'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] leading-relaxed text-amber-900/85 dark:text-amber-200/85">
                        {isAr
                          ? 'ينشئ عيادة اختبار معزولة تماماً (بادئة TEST) بحسابَي مدير واستقبال وكلمة مرور مؤقتة عشوائية.'
                          : 'Creates a fully isolated TEST-prefixed clinic with manager and reception accounts and a random ephemeral password.'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* SIGNUP TAB (Self-Service Independent Clinic Registration) */
              <div
                id={`${baseId}-panel-signup`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-signup`}
              >
                <div className="mb-5 text-center">
                  <h1 className="text-[22px] font-bold text-[#142D4E] dark:text-[#E7EFF7]">
                    {isAr ? 'إنشاء حساب وعيادة جديدة' : 'Create Clinic & Account'}
                  </h1>
                  <p className="mt-1 text-[13px] text-[#5C7388] dark:text-[#8FA4BA]">
                    {isAr
                      ? 'أنشئ عيادتك المستقلة وحسابك الإداري فوراً دون الحاجة لموافقة مسبقة'
                      : 'Create your independent clinic and admin account instantly'}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-800 dark:border-rose-700/60 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSignup} noValidate className="space-y-4">
                  {/* Doctor Full Name */}
                  <div className="min-w-0">
                    <label
                      htmlFor={signupFullNameId}
                      className="mb-1.5 block text-[13px] font-semibold text-[#233C58] dark:text-[#D9E6F2]"
                    >
                      {isAr ? 'اسم الطبيب الكامل' : 'Doctor Full Name'}
                    </label>
                    <div
                      className={`flex min-h-[46px] items-center rounded-xl border bg-white dark:bg-[#1A283B] ${
                        signupFullNameError
                          ? 'border-rose-400 focus-within:ring-2 focus-within:ring-rose-500/20'
                          : 'border-[#CBD5E1] dark:border-[#30455F] focus-within:border-[#1686D9] focus-within:ring-2 focus-within:ring-[#1686D9]/20'
                      }`}
                    >
                      <User className="ms-3.5 h-4 w-4 shrink-0 text-[#6D8295]" />
                      <input
                        id={signupFullNameId}
                        type="text"
                        autoComplete="name"
                        value={signupFullName}
                        onChange={(e) => {
                          setSignupFullName(e.target.value);
                          if (error) setError(null);
                        }}
                        onBlur={() => setSignupTouched((t) => ({ ...t, fullName: true }))}
                        disabled={signupBusy}
                        placeholder={isAr ? 'مثال: د. محمد العلي' : 'e.g. Dr. John'}
                        aria-invalid={signupFullNameError ? true : undefined}
                        className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3 text-sm text-[#142D4E] outline-none placeholder:text-[#8EA1B4] dark:text-[#E7EFF7]"
                      />
                    </div>
                    {signupFullNameError && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                        {signupFullNameError}
                      </p>
                    )}
                  </div>

                  {/* Clinic Name */}
                  <div className="min-w-0">
                    <label
                      htmlFor={signupClinicNameId}
                      className="mb-1.5 block text-[13px] font-semibold text-[#233C58] dark:text-[#D9E6F2]"
                    >
                      {isAr ? 'اسم العيادة' : 'Clinic Name'}
                    </label>
                    <div
                      className={`flex min-h-[46px] items-center rounded-xl border bg-white dark:bg-[#1A283B] ${
                        signupClinicNameError
                          ? 'border-rose-400 focus-within:ring-2 focus-within:ring-rose-500/20'
                          : 'border-[#CBD5E1] dark:border-[#30455F] focus-within:border-[#1686D9] focus-within:ring-2 focus-within:ring-[#1686D9]/20'
                      }`}
                    >
                      <Building2 className="ms-3.5 h-4 w-4 shrink-0 text-[#6D8295]" />
                      <input
                        id={signupClinicNameId}
                        type="text"
                        value={signupClinicName}
                        onChange={(e) => {
                          setSignupClinicName(e.target.value);
                          if (error) setError(null);
                        }}
                        onBlur={() => setSignupTouched((t) => ({ ...t, clinicName: true }))}
                        disabled={signupBusy}
                        placeholder={isAr ? 'مثال: عيادة الابتسامة لطب الأسنان' : 'e.g. Smile Dental Clinic'}
                        aria-invalid={signupClinicNameError ? true : undefined}
                        className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3 text-sm text-[#142D4E] outline-none placeholder:text-[#8EA1B4] dark:text-[#E7EFF7]"
                      />
                    </div>
                    {signupClinicNameError && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                        {signupClinicNameError}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div className="min-w-0">
                    <label
                      htmlFor={signupEmailId}
                      className="mb-1.5 block text-[13px] font-semibold text-[#233C58] dark:text-[#D9E6F2]"
                    >
                      {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                    </label>
                    <div
                      className={`flex min-h-[46px] items-center rounded-xl border bg-white dark:bg-[#1A283B] ${
                        signupEmailError
                          ? 'border-rose-400 focus-within:ring-2 focus-within:ring-rose-500/20'
                          : 'border-[#CBD5E1] dark:border-[#30455F] focus-within:border-[#1686D9] focus-within:ring-2 focus-within:ring-[#1686D9]/20'
                      }`}
                    >
                      <Mail className="ms-3.5 h-4 w-4 shrink-0 text-[#6D8295]" />
                      <input
                        id={signupEmailId}
                        dir="ltr"
                        type="email"
                        autoComplete="email"
                        value={signupEmail}
                        onChange={(e) => {
                          setSignupEmail(e.target.value);
                          if (error) setError(null);
                        }}
                        onBlur={() => setSignupTouched((t) => ({ ...t, email: true }))}
                        disabled={signupBusy}
                        placeholder="doctor@clinic.com"
                        aria-invalid={signupEmailError ? true : undefined}
                        className="min-h-[44px] min-w-0 flex-1 bg-transparent px-3 text-sm text-[#142D4E] outline-none placeholder:text-[#8EA1B4] dark:text-[#E7EFF7]"
                      />
                    </div>
                    {signupEmailError && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                        {signupEmailError}
                      </p>
                    )}
                  </div>

                  {/* Base Currency */}
                  <div>
                    <label
                      htmlFor={signupCurrencyId}
                      className="mb-1.5 block text-[13px] font-semibold text-[#233C58] dark:text-[#D9E6F2]"
                    >
                      {isAr ? 'العملة الأساسية للعيادة' : 'Clinic Base Currency'}
                    </label>
                    <select
                      id={signupCurrencyId}
                      value={signupCurrency}
                      onChange={(e) => setSignupCurrency(e.target.value as 'USD' | 'SYP')}
                      disabled={signupBusy}
                      className={`min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#142D4E] outline-none focus:border-[#1686D9] focus:ring-2 focus:ring-[#1686D9]/20 dark:border-[#30455F] dark:bg-[#1A283B] dark:text-[#E7EFF7] ${focusRingClass}`}
                    >
                      <option value="USD">{isAr ? 'دولار أمريكي (USD $)' : 'US Dollar (USD $)'}</option>
                      <option value="SYP">{isAr ? 'ليرة سورية (SYP ل.س)' : 'Syrian Pound (SYP)'}</option>
                    </select>
                  </div>

                  {/* Password */}
                  <div>
                    <PasswordField
                      id={signupPwdId}
                      label={isAr ? 'كلمة المرور' : 'Password'}
                      value={signupPassword}
                      onChange={(val) => {
                        setSignupPassword(val);
                        if (error) setError(null);
                      }}
                      onBlur={() => setSignupTouched((t) => ({ ...t, password: true }))}
                      show={showSignupPassword}
                      onToggleShow={() => setShowSignupPassword((v) => !v)}
                      isAr={isAr}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      error={signupPasswordError}
                      describedBy={signupPwdHintId}
                      disabled={signupBusy}
                      leadingIcon={<Lock className="h-4 w-4" />}
                    />
                    <PasswordStrengthMeter id={signupPwdHintId} password={signupPassword} isAr={isAr} />
                  </div>

                  {/* Confirm Password */}
                  <PasswordField
                    id={signupConfirmId}
                    label={isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                    value={signupConfirmPassword}
                    onChange={(val) => {
                      setSignupConfirmPassword(val);
                      if (error) setError(null);
                    }}
                    onBlur={() => setSignupTouched((t) => ({ ...t, confirm: true }))}
                    show={showSignupConfirmPassword}
                    onToggleShow={() => setShowSignupConfirmPassword((v) => !v)}
                    isAr={isAr}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    error={signupConfirmError}
                    disabled={signupBusy}
                    leadingIcon={<Lock className="h-4 w-4" />}
                  />

                  {signupConfirmPassword && signupPassword === signupConfirmPassword && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span>{isAr ? 'كلمتا المرور متطابقتان.' : 'Passwords match.'}</span>
                    </p>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={signupBusy}
                    aria-busy={signupBusy}
                    className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1686D9] px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-[#0F6EB8] active:scale-[0.99] disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer ${focusRingClass}`}
                  >
                    {signupBusy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        <span>{isAr ? 'جارٍ إنشاء الحساب والعيادة...' : 'Creating clinic & account...'}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{isAr ? 'إنشاء العيادة والحساب' : 'Create Clinic & Account'}</span>
                      </>
                    )}
                  </button>
                </form>

                <p className="mt-5 border-t border-[#E6EEF5] pt-4 text-center text-xs leading-relaxed text-[#5C7388] dark:border-[#25364D] dark:text-[#8FA4BA]">
                  {isAr
                    ? 'بعد إنشاء العيادة، ستصبح مديراً لعيادتك المستقلة، ويمكنك إضافة الأطباء والموظفين لاحقاً من الإعدادات.'
                    : 'Once created, you are the admin of your independent clinic and can add staff later from Settings.'}
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
