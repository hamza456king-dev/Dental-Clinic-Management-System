import { useState } from 'react';
import { AlertCircle, Building2, Globe, LogOut, Mail } from 'lucide-react';
import { authFetch, logOut } from '../lib/firebase.ts';
import type { Lang } from '../types/clinic.ts';
import { t } from '../i18n/translations.ts';
import { localizeApiError } from '../i18n/statusLabels.ts';
import { DentalBrandMark } from './DentalBrandMark.tsx';
import type { RegistrationDraft } from './AuthGate.tsx';

interface ClinicSetupViewProps {
  lang: Lang;
  email: string;
  displayName: string;
  initialDraft?: RegistrationDraft | null;
  createNewTenant?: boolean;
  emailVerified?: boolean;
  onToggleLang: () => void;
  onCompleted: () => Promise<void>;
}

export function ClinicSetupView({
  lang,
  email,
  displayName,
  initialDraft,
  createNewTenant = false,
  emailVerified = true,
  onToggleLang,
  onCompleted,
}: ClinicSetupViewProps) {
  const [clinicNameAr, setClinicNameAr] = useState(initialDraft?.clinicName || '');
  const [clinicName, setClinicName] = useState(initialDraft?.clinicName || '');
  const [branchNameAr, setBranchNameAr] = useState(lang === 'ar' ? 'الفرع الرئيسي' : 'Main Branch');
  const [branchName, setBranchName] = useState('Main Branch');
  const [baseCurrency, setBaseCurrency] = useState<'USD' | 'SYP'>('USD');
  const [reportingCurrency, setReportingCurrency] = useState<'USD' | 'SYP'>('USD');
  const [defaultToothScheme, setDefaultToothScheme] = useState<'FDI' | 'Universal'>('FDI');
  const [sypPerUsdRate, setSypPerUsdRate] = useState('');
  const [adminFullNameAr, setAdminFullNameAr] = useState(initialDraft?.fullName || displayName || '');
  const [adminFullName, setAdminFullName] = useState(initialDraft?.fullName || displayName || '');
  const [adminHourlyRate, setAdminHourlyRate] = useState('');
  const [chairCode, setChairCode] = useState('CH-01');
  const [chairNameAr, setChairNameAr] = useState('');
  const [chairName, setChairName] = useState('');
  const [phone, setPhone] = useState(initialDraft?.phone || '');
  const [addressAr, setAddressAr] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const rateNum = Number(sypPerUsdRate);
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال سعر صرف صحيح (1 USD مقابل SYP) أكبر من صفر.'
          : 'Please enter a valid positive USD to SYP exchange rate.',
      );
      return;
    }

    setBusy(true);
    try {
      const res = await authFetch('/api/v1/setup/initialize', {
        method: 'POST',
        body: JSON.stringify({
          clinicNameAr: clinicNameAr.trim(),
          clinicName: clinicName.trim(),
          branchNameAr: branchNameAr.trim(),
          branchName: branchName.trim(),
          baseCurrency,
          reportingCurrency,
          defaultToothScheme,
          sypPerUsdRate: sypPerUsdRate.trim(),
          adminFullNameAr: adminFullNameAr.trim(),
          adminFullName: adminFullName.trim(),
          adminHourlyRate: adminHourlyRate.trim() || '0',
          chairCode: chairCode.trim() || 'CH-01',
          chairNameAr: chairNameAr.trim() || 'الكرسي 1',
          chairName: chairName.trim() || 'Chair 1',
          phone: phone.trim(),
          addressAr: addressAr.trim(),
          address: addressAr.trim(),
          createNewTenant,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(localizeApiError(data.message || data.error || 'Setup initialization failed', lang));
        return;
      }
      await onCompleted();
    } catch {
      setErrorMsg(
        lang === 'ar'
          ? 'تعذر الاتصال بالخادم أثناء تأسيس العيادة.'
          : 'Network error while initializing clinic workspace.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F1F8FC] flex flex-col">
      <header className="h-16 bg-white border-b border-[#DCEAF3] px-6 md:px-10 flex items-center justify-between gap-8">
        <DentalBrandMark lang={lang} size="sm" />

        <span className="text-xs text-[#52677D] font-mono truncate hidden sm:inline">
          {email}
        </span>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-medium text-[#142D4E] hover:bg-[#EBF6FD] whitespace-nowrap shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-[#1686D9]" />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-medium text-[#142D4E] hover:text-red-700 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t(lang, 'signOut')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-start p-6 md:p-10 space-y-4">
        {!emailVerified && (
          <div className="w-full max-w-3xl flex items-center gap-2.5 rounded-xl border border-[#E7A33E]/40 bg-[#FFF8EB] px-4 py-3 text-xs text-[#8A5A10]">
            <Mail className="h-4 w-4 shrink-0 text-[#E7A33E]" />
            <span>
              {lang === 'ar'
                ? 'تنبيه أمني: بريدك الإلكتروني لم يتم تأكيده بعد. يرجى الضغط على رابط التفعيل المرسل إلى صندوق بريدك.'
                : 'Security notice: Your email address is not verified yet. Please click the verification link sent to your inbox.'}
            </span>
          </div>
        )}
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-3xl rounded-xl border border-[#DCEAF3] bg-white p-6 md:p-8 space-y-6"
        >
          <div className="flex items-start gap-3 pb-5 border-b border-[#DCEAF3]">
            <Building2 className="h-6 w-6 text-[#1686D9] shrink-0 mt-0.5" />
            <div>
              <h1 className="text-xl font-bold text-[#142D4E]">{t(lang, 'setupTitle')}</h1>
              <p className="mt-1 text-sm text-[#52677D]">{t(lang, 'setupDesc')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'اسم العيادة (عربي) *' : 'Clinic Name (Arabic) *'}
              </label>
              <input
                type="text"
                required
                value={clinicNameAr}
                onChange={(e) => setClinicNameAr(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: عيادة الشفاء لطب الأسنان' : 'Arabic clinic name'}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'اسم العيادة (إنكليزي) *' : 'Clinic Name (English) *'}
              </label>
              <input
                type="text"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="e.g. Al-Shifa Dental Clinic"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'الفرع الرئيسي (عربي) *' : 'Main Branch (Arabic) *'}
              </label>
              <input
                type="text"
                required
                value={branchNameAr}
                onChange={(e) => setBranchNameAr(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: الفرع الرئيسي' : 'Main branch in Arabic'}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'الفرع الرئيسي (إنكليزي) *' : 'Main Branch (English) *'}
              </label>
              <input
                type="text"
                required
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="e.g. Main Branch"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'العملة الأساسية' : 'Base Currency'}
              </label>
              <select
                value={baseCurrency}
                onChange={(e) => setBaseCurrency(e.target.value as 'USD' | 'SYP')}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
              >
                <option value="USD">USD</option>
                <option value="SYP">SYP</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'عملة التقارير' : 'Reporting Currency'}
              </label>
              <select
                value={reportingCurrency}
                onChange={(e) => setReportingCurrency(e.target.value as 'USD' | 'SYP')}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
              >
                <option value="USD">USD</option>
                <option value="SYP">SYP</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'ترقيم الأسنان' : 'Tooth Scheme'}
              </label>
              <select
                value={defaultToothScheme}
                onChange={(e) => setDefaultToothScheme(e.target.value as 'FDI' | 'Universal')}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
              >
                <option value="FDI">FDI</option>
                <option value="Universal">Universal</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'سعر الصرف (1 USD = SYP) *' : 'FX Rate (1 USD = SYP) *'}
              </label>
              <input
                type="text"
                required
                value={sypPerUsdRate}
                onChange={(e) => setSypPerUsdRate(e.target.value)}
                placeholder="13500"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'اسم مدير العيادة (عربي) *' : 'Admin Name (Arabic) *'}
              </label>
              <input
                type="text"
                required
                value={adminFullNameAr}
                onChange={(e) => setAdminFullNameAr(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'اسم مدير العيادة (إنكليزي) *' : 'Admin Name (English) *'}
              </label>
              <input
                type="text"
                required
                value={adminFullName}
                onChange={(e) => setAdminFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'أجر الساعة للطبيب ($)' : 'Admin Hourly Rate (USD)'}
              </label>
              <input
                type="text"
                value={adminHourlyRate}
                onChange={(e) => setAdminHourlyRate(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'رمز الكرسي الأول' : 'First Chair Code'}
              </label>
              <input
                type="text"
                value={chairCode}
                onChange={(e) => setChairCode(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'اسم الكرسي (عربي)' : 'Chair Name (Arabic)'}
              </label>
              <input
                type="text"
                value={chairNameAr}
                onChange={(e) => setChairNameAr(e.target.value)}
                placeholder={lang === 'ar' ? 'الكرسي 1' : 'Chair 1 AR'}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'اسم الكرسي (إنكليزي)' : 'Chair Name (English)'}
              </label>
              <input
                type="text"
                value={chairName}
                onChange={(e) => setChairName(e.target.value)}
                placeholder="Chair 1"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'هاتف العيادة (اختياري)' : 'Clinic Phone (Optional)'}
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar' ? 'العنوان (اختياري)' : 'Address (Optional)'}
              </label>
              <input
                type="text"
                value={addressAr}
                onChange={(e) => setAddressAr(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#1686D9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50 transition-colors"
          >
            {busy ? '...' : t(lang, 'setupSubmit')}
          </button>
        </form>
      </main>
    </div>
  );
}
