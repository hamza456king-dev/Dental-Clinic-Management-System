import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Archive, BellRing, Pencil, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  Allergy,
  Lang,
  MedicalHistory,
  Patient,
  PatientNotificationPreference,
  ProcedureExecution,
  ProcedureTemplate,
  StaffUser,
  ToothFinding,
  TreatmentPlan,
} from '../types/clinic.ts';
import { t } from '../i18n/translations.ts';
import { formatLocalDate, formatStatusLabel, localizeApiError } from '../i18n/statusLabels.ts';
import { comparePatientFileNumber, getLocalTodayDateStr, isValidPhone, normalizePhoneForCompare, validatePastOrTodayDob } from '../lib/validation.ts';
import { formatAgeYears, getDefaultDentitionForDob } from '../lib/dentalConditions.ts';
import { Odontogram } from './Odontogram.tsx';

interface PatientsViewProps {
  lang: Lang;
  patients: Patient[];
  staff: StaffUser[];
  treatmentPlans: TreatmentPlan[];
  executions: ProcedureExecution[];
  templates: ProcedureTemplate[];
  selectedPatientId: string | null;
  onSelectPatient: (id: string) => void;
  onOpenFullFile?: (id: string) => void;
  onRefresh: () => Promise<void>;
}

export function PatientsView({
  lang,
  patients,
  staff,
  treatmentPlans,
  executions,
  templates,
  selectedPatientId,
  onSelectPatient,
  onOpenFullFile,
  onRefresh,
}: PatientsViewProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newGender, setNewGender] = useState('male');
  const [newDob, setNewDob] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ fullNameAr?: string; phone?: string; dateOfBirth?: string }>({});
  const [newAllergy, setNewAllergy] = useState('');
  const [editingPatient, setEditingPatient] = useState(false);
  const [editNameAr, setEditNameAr] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGender, setEditGender] = useState('male');
  const [editDob, setEditDob] = useState('');
  const [editErrors, setEditErrors] = useState<{ fullNameAr?: string; phone?: string; dateOfBirth?: string }>({});
  const [editBusy, setEditBusy] = useState(false);
  const [newChronic, setNewChronic] = useState('');

  const [detail, setDetail] = useState<{
    patient: Patient;
    medicalHistory: MedicalHistory | null;
    allergies: Allergy[];
    toothFindings: ToothFinding[];
  } | null>(null);
  const [allergenInput, setAllergenInput] = useState('');
  const [severityInput, setSeverityInput] = useState('moderate');
  const [whatsappPref, setWhatsappPref] = useState<PatientNotificationPreference | null>(null);
  const [prefBusy, setPrefBusy] = useState(false);
  const [creatingPatient, setCreatingPatient] = useState(false);
  const [patientError, setPatientError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState<{ upcomingAppointments: number; openBalanceInvoices: number } | null>(null);

  const requestSeqRef = useRef(0);
  const createInFlightRef = useRef(false);

  const activeId = selectedPatientId || patients[0]?.id || null;
  const sampleCount = patients.filter((p) => p.isSample).length;

  const loadPatientDetail = async (id: string) => {
    const seq = ++requestSeqRef.current;
    const [detailRes, prefRes] = await Promise.all([
      authFetch(`/api/v1/patients/${id}`),
      authFetch(`/api/v1/patients/${id}/notification-preferences`),
    ]);
    if (seq !== requestSeqRef.current) return;
    if (detailRes.ok) {
      const data = await detailRes.json();
      setDetail(data);
    }
    if (prefRes.ok) {
      const prefData = await prefRes.json();
      const wa = (prefData.preferences || []).find(
        (p: PatientNotificationPreference) => p.channel === 'whatsapp',
      );
      setWhatsappPref(wa ?? null);
    }
  };

  const resetNewPatientForm = () => {
    setNewNameAr('');
    setNewNameEn('');
    setNewPhone('');
    setNewGender('male');
    setNewDob('');
    setFieldErrors({});
    setNewAllergy('');
    setNewChronic('');
    setDuplicateWarning(null);
    setPatientError(null);
  };

  useEffect(() => {
    setDetail(null);
    setWhatsappPref(null);
    setArchiveConfirm(null);
    setPatientError(null);
    setEditingPatient(false);
    setEditErrors({});
    if (activeId) {
      void loadPatientDetail(activeId);
    }
  }, [activeId]);

  const sortedPatients = [...patients].sort((a, b) => comparePatientFileNumber(a.fileNumber, b.fileNumber));
  const searchTrimmed = search.trim();
  const searchLower = searchTrimmed.toLowerCase();
  const searchDigits = normalizePhoneForCompare(searchTrimmed);

  const filteredPatients = sortedPatients.filter((p) => {
    if (!searchTrimmed) return true;
    return (
      p.fullNameAr.toLowerCase().includes(searchLower) ||
      p.fullName.toLowerCase().includes(searchLower) ||
      p.phone.toLowerCase().includes(searchLower) ||
      p.fileNumber.toLowerCase().includes(searchLower) ||
      (searchDigits.length >= 3 && normalizePhoneForCompare(p.phone).includes(searchDigits))
    );
  });

  const PATIENTS_PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(filteredPatients.length / PATIENTS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PATIENTS_PAGE_SIZE;
  const pagedPatients = filteredPatients.slice(pageStart, pageStart + PATIENTS_PAGE_SIZE);

  const submitNewPatient = async (allowDuplicate = false) => {
    if (createInFlightRef.current) return;
    const errs: { fullNameAr?: string; phone?: string; dateOfBirth?: string } = {};
    if (!newNameAr.trim()) {
      errs.fullNameAr = lang === 'ar' ? 'الاسم الكامل للمريض مطلوب.' : 'Patient full name is required.';
    }
    if (!newPhone.trim()) {
      errs.phone = lang === 'ar' ? 'رقم الهاتف مطلوب.' : 'Phone number is required.';
    } else if (!isValidPhone(newPhone)) {
      errs.phone =
        lang === 'ar'
          ? 'رقم الهاتف غير صالح. استخدم أرقاماً ورمز + ومسافات فقط (6 إلى 16 خانة).'
          : 'Invalid phone number. Use digits, +, and spaces only (6–16 digits).';
    }
    if (newDob.trim()) {
      const dobCheck = validatePastOrTodayDob(newDob);
      if (!dobCheck.valid) {
        errs.dateOfBirth =
          lang === 'ar'
            ? (dobCheck.reason || 'تاريخ الميلاد غير صالح.')
            : 'Invalid date of birth (cannot be in the future).';
      }
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setPatientError(
        lang === 'ar'
          ? 'يرجى تصحيح الحقول المطلوبة المظلّلة بالأحمر قبل الحفظ.'
          : 'Please fix the highlighted required fields before saving.',
      );
      return;
    }
    createInFlightRef.current = true;
    setCreatingPatient(true);
    setPatientError(null);
    setDuplicateWarning(null);
    try {
      const idempKey = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await authFetch('/api/v1/patients', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempKey },
        body: JSON.stringify({
          fullNameAr: newNameAr.trim(),
          fullName: newNameEn.trim() || newNameAr.trim(),
          phone: newPhone.trim(),
          gender: newGender,
          dateOfBirth: newDob.trim() || undefined,
          initialAllergy: newAllergy.trim(),
          chronicDiseases: newChronic.trim(),
          primaryDentistId: staff[0]?.id,
          allowDuplicate,
        }),
      });
      if (res.status === 409) {
        const errData = await res.json().catch(() => ({}));
        if (errData.code === 'DUPLICATE_PATIENT') {
          setDuplicateWarning(
            localizeApiError(
              errData.error || (lang === 'ar' ? 'يوجد مريض مسجل بنفس الاسم والهاتف.' : 'A patient with the same name and phone already exists.'),
              lang,
            ),
          );
          return;
        }
        setPatientError(localizeApiError(errData.error, lang));
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setPatientError(localizeApiError(errData.error, lang));
        return;
      }
      const data = await res.json();
      setNewNameAr('');
      setNewNameEn('');
      setNewPhone('');
      setNewDob('');
      setFieldErrors({});
      setNewAllergy('');
      setNewChronic('');
      setDuplicateWarning(null);
      await onRefresh();
      setDetail(null);
      onSelectPatient(data.patient.id);
      setShowNewForm(false);
    } finally {
      createInFlightRef.current = false;
      setCreatingPatient(false);
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitNewPatient(false);
  };

  const handlePurgeSampleData = async () => {
    setSampleBusy(true);
    setPatientError(null);
    try {
      const res = await authFetch('/api/v1/system/sample-data/purge', {
        method: 'POST',
        body: JSON.stringify({ confirm: 'DELETE_SAMPLE_DATA' }),
      });
      if (res.ok) {
        setDetail(null);
        await onRefresh();
      } else {
        const d = await res.json().catch(() => ({}));
        setPatientError(localizeApiError(d.error, lang));
      }
    } finally {
      setSampleBusy(false);
    }
  };

  const handleArchivePatient = async (confirmed = false) => {
    if (!activeId) return;
    setArchiveBusy(true);
    setPatientError(null);
    try {
      const res = await authFetch(`/api/v1/patients/${activeId}/archive`, {
        method: 'POST',
        body: JSON.stringify({ confirm: confirmed }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.requiresConfirmation) {
          setArchiveConfirm(data.warnings);
        } else {
          setArchiveConfirm(null);
          setDetail(null);
          await onRefresh();
        }
      } else {
        const d = await res.json().catch(() => ({}));
        setPatientError(localizeApiError(d.error, lang));
      }
    } finally {
      setArchiveBusy(false);
    }
  };

  const startEditPatient = () => {
    if (!detail) return;
    setEditNameAr(detail.patient.fullNameAr);
    setEditNameEn(detail.patient.fullName);
    setEditPhone(detail.patient.phone);
    setEditGender(detail.patient.gender || 'male');
    setEditDob(detail.patient.dateOfBirth || '');
    setEditErrors({});
    setPatientError(null);
    setEditingPatient(true);
  };

  const handleUpdatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId) return;
    const errs: { fullNameAr?: string; phone?: string; dateOfBirth?: string } = {};
    if (!editNameAr.trim()) {
      errs.fullNameAr = lang === 'ar' ? 'الاسم الكامل مطلوب.' : 'Full name is required.';
    }
    if (!editPhone.trim()) {
      errs.phone = lang === 'ar' ? 'رقم الهاتف مطلوب.' : 'Phone number is required.';
    } else if (!isValidPhone(editPhone)) {
      errs.phone = lang === 'ar' ? 'رقم الهاتف غير صالح.' : 'Invalid phone number.';
    }
    if (editDob.trim()) {
      const dobCheck = validatePastOrTodayDob(editDob);
      if (!dobCheck.valid) {
        errs.dateOfBirth =
          lang === 'ar'
            ? (dobCheck.reason || 'تاريخ الميلاد غير صالح.')
            : 'Invalid date of birth (cannot be in the future).';
      }
    }
    setEditErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setEditBusy(true);
    setPatientError(null);
    try {
      const res = await authFetch(`/api/v1/patients/${activeId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullNameAr: editNameAr.trim(),
          fullName: editNameEn.trim() || editNameAr.trim(),
          phone: editPhone.trim(),
          gender: editGender,
          dateOfBirth: editDob.trim() || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setPatientError(localizeApiError(d.error, lang));
        return;
      }
      setEditingPatient(false);
      await loadPatientDetail(activeId);
      await onRefresh();
    } finally {
      setEditBusy(false);
    }
  };

  const handleAddAllergy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId) return;
    if (!allergenInput.trim()) {
      setPatientError(lang === 'ar' ? 'يرجى إدخال اسم المادة المسببة للحساسية.' : 'Please enter an allergen name.');
      return;
    }
    const res = await authFetch(`/api/v1/patients/${activeId}/allergies`, {
      method: 'POST',
      body: JSON.stringify({ allergen: allergenInput.trim(), severity: severityInput }),
    });
    if (res.ok) {
      setAllergenInput('');
      await loadPatientDetail(activeId);
      await onRefresh();
    }
  };

  const handleSaveTooth = async (payload: {
    toothNumber: string;
    condition: string;
    surfaces: string[];
    notes: string;
    dentitionType: 'permanent' | 'primary';
  }) => {
    if (!activeId) return;
    const res = await authFetch(`/api/v1/odontograms/${activeId}/tooth`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await loadPatientDetail(activeId);
    } else {
      const d = await res.json().catch(() => ({}));
      setPatientError(localizeApiError(d.error, lang));
    }
  };

  const handleToggleWhatsappOptIn = async () => {
    if (!activeId) return;
    setPrefBusy(true);
    try {
      const nextVal = !Boolean(whatsappPref?.optInStatus);
      const res = await authFetch(`/api/v1/patients/${activeId}/notification-preferences`, {
        method: 'PATCH',
        body: JSON.stringify({ channel: 'whatsapp', optInStatus: nextVal }),
      });
      if (res.ok) {
        const data = await res.json();
        setWhatsappPref(data.preference);
        await onRefresh();
      }
    } finally {
      setPrefBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left patient registry */}
      <aside className="lg:col-span-4 rounded-xl border border-[#DCEAF3] bg-white overflow-hidden h-fit min-w-0">
        <div className="p-4 border-b border-[#DCEAF3] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'سجل المرضى' : 'Patient Registry'}
              </h2>
              <span className="rounded-md bg-[#EBF6FD] px-2 py-0.5 font-mono text-xs font-semibold text-[#142D4E] tabular-nums">
                {searchTrimmed
                  ? `${filteredPatients.length} / ${sortedPatients.length}`
                  : sortedPatients.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showNewForm) resetNewPatientForm();
                setShowNewForm(!showNewForm);
              }}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg bg-[#1686D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{t(lang, 'addPatient')}</span>
            </button>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={lang === 'ar' ? 'بحث بالاسم، الهاتف، أو رقم الملف...' : 'Search name, phone, file #...'}
              className="w-full rounded-lg border border-slate-200 ps-9 pe-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52677D]">
            <span>
              {lang === 'ar'
                ? searchTrimmed
                  ? `النتائج: ${filteredPatients.length} من أصل ${sortedPatients.length} مريض`
                  : `الإجمالي: ${sortedPatients.length} مريض`
                : searchTrimmed
                  ? `Results: ${filteredPatients.length} of ${sortedPatients.length}`
                  : `Total: ${sortedPatients.length} patients`}
            </span>
            {filteredPatients.length > 0 && (
              <span className="font-mono tabular-nums">
                {lang === 'ar'
                  ? `عرض ${pageStart + 1}–${Math.min(pageStart + PATIENTS_PAGE_SIZE, filteredPatients.length)}`
                  : `Showing ${pageStart + 1}–${Math.min(pageStart + PATIENTS_PAGE_SIZE, filteredPatients.length)}`}
              </span>
            )}
          </div>
        </div>

        {sampleCount > 0 && (
          <div className="px-4 py-3 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-medium text-amber-900">
              {lang === 'ar'
                ? `يوجد ${sampleCount} مريض ببيانات نموذجية معزولة.`
                : `${sampleCount} sample patient(s) detected.`}
            </div>
            <button
              type="button"
              disabled={sampleBusy}
              onClick={() => void handlePurgeSampleData()}
              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              <Trash2 className="h-3 w-3" />
              <span>{lang === 'ar' ? 'حذف كل البيانات النموذجية' : 'Delete sample data'}</span>
            </button>
          </div>
        )}

        {patientError && (
          <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800">
            {patientError}
          </div>
        )}

        {showNewForm && (
          <form noValidate onSubmit={handleCreatePatient} className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم الكامل للمريض *' : 'Patient Full Name *'}
              </label>
              <input
                type="text"
                value={newNameAr}
                onChange={(e) => {
                  setNewNameAr(e.target.value);
                  if (fieldErrors.fullNameAr) setFieldErrors((prev) => ({ ...prev, fullNameAr: undefined }));
                }}
                maxLength={120}
                aria-invalid={Boolean(fieldErrors.fullNameAr)}
                placeholder={lang === 'ar' ? 'الاسم الكامل بالعربية *' : 'Arabic Full Name *'}
                className={`w-full rounded-lg border bg-white px-3 py-2 text-sm ${fieldErrors.fullNameAr ? 'border-red-500 ring-1 ring-red-300' : 'border-slate-200'}`}
              />
              {fieldErrors.fullNameAr && (
                <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.fullNameAr}</p>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم بالإنكليزية (اختياري)' : 'English Name (optional)'}
              </label>
              <input
                type="text"
                value={newNameEn}
                onChange={(e) => setNewNameEn(e.target.value)}
                maxLength={120}
                placeholder={lang === 'ar' ? 'الاسم بالإنكليزية (اختياري)' : 'English Name'}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={newPhone}
                  onChange={(e) => {
                    setNewPhone(e.target.value);
                    if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  maxLength={32}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  placeholder="+000 0000 0000"
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-mono ${fieldErrors.phone ? 'border-red-500 ring-1 ring-red-300' : 'border-slate-200'}`}
                />
                {fieldErrors.phone && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.phone}</p>
                )}
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'الجنس' : 'Gender'}
                </label>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
                  <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'تاريخ الميلاد' : 'Date of Birth'}
              </label>
              <input
                type="date"
                value={newDob}
                max={getLocalTodayDateStr()}
                onChange={(e) => {
                  setNewDob(e.target.value);
                  if (fieldErrors.dateOfBirth) setFieldErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
                }}
                aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-mono ${fieldErrors.dateOfBirth ? 'border-red-500 ring-1 ring-red-300' : 'border-slate-200'}`}
              />
              {fieldErrors.dateOfBirth ? (
                <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.dateOfBirth}</p>
              ) : newDob ? (
                <p className="mt-1 text-[11px] text-[#52677D]">
                  {lang === 'ar' ? 'العمر:' : 'Age:'} {formatAgeYears(newDob, lang)} ·{' '}
                  {getDefaultDentitionForDob(newDob) === 'primary'
                    ? (lang === 'ar' ? 'سيُفتح مخطط الأسنان اللبنية تلقائياً' : 'Defaults to primary (pediatric) chart')
                    : (lang === 'ar' ? 'سيُفتح مخطط الأسنان الدائمة تلقائياً' : 'Defaults to permanent (adult) chart')}
                </p>
              ) : null}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'حساسية دوائية (اختياري)' : 'Drug Allergy (optional)'}
              </label>
              <input
                type="text"
                value={newAllergy}
                onChange={(e) => setNewAllergy(e.target.value)}
                maxLength={120}
                placeholder={lang === 'ar' ? 'مثال: بنسلين' : 'e.g. Penicillin'}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'أمراض مزمنة (اختياري)' : 'Chronic Conditions (optional)'}
              </label>
              <input
                type="text"
                value={newChronic}
                onChange={(e) => setNewChronic(e.target.value)}
                maxLength={500}
                placeholder={lang === 'ar' ? 'مثال: سكري، ضغط' : 'e.g. Diabetes, HTN'}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            {patientError && (
              <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {patientError}
              </div>
            )}
            {duplicateWarning && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 space-y-2">
                <div>{duplicateWarning}</div>
                <button
                  type="button"
                  disabled={creatingPatient}
                  onClick={() => void submitNewPatient(true)}
                  className="rounded-md bg-amber-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {lang === 'ar' ? 'تأكيد الإضافة رغم التكرار' : 'Confirm Add Anyway'}
                </button>
              </div>
            )}
            <button
              type="submit"
              disabled={creatingPatient}
              className="w-full rounded-lg bg-[#1686D9] py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-60"
            >
              {creatingPatient ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving...') : t(lang, 'save')}
            </button>
          </form>
        )}

        <div className="divide-y divide-[#DCEAF3] max-h-[540px] overflow-y-auto">
          {filteredPatients.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#52677D]">
              {searchTrimmed
                ? lang === 'ar'
                  ? 'لا توجد نتائج مطابقة للبحث.'
                  : 'No matching patients found.'
                : lang === 'ar'
                  ? 'لا يوجد مرضى مسجلون بعد. اضغط "إضافة مريض جديد" للبدء.'
                  : 'No patients registered yet. Click "New Patient" to add one.'}
            </div>
          ) : (
            pagedPatients.map((p) => {
              const hasAlerts = (p.allergies && p.allergies.length > 0) || p.medicalHistory?.diabetes || p.medicalHistory?.hypertension || p.medicalHistory?.bleedingDisorder;
              const isSelected = p.id === activeId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPatient(p.id)}
                  className={`w-full text-start px-4 py-3.5 transition-colors ${
                    isSelected ? 'bg-[#EBF6FD]' : 'hover:bg-[#F1F8FC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {lang === 'ar' ? p.fullNameAr : p.fullName}
                    </span>
                    <span className="font-mono text-xs text-slate-500">{p.fileNumber}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono tabular-nums">{p.phone}{p.dateOfBirth ? ` · ${formatAgeYears(p.dateOfBirth, lang)}` : ''}</span>
                    {hasAlerts && (
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'تنبيه طبي' : 'Alert'}</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-[#DCEAF3] bg-[#F7FBFE] px-3 py-2 text-xs">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] sm:min-h-[32px] rounded-lg border border-[#DCEAF3] bg-white px-3 py-1 font-medium text-[#142D4E] hover:bg-[#EBF6FD] disabled:opacity-45"
            >
              {lang === 'ar' ? 'السابق' : 'Prev'}
            </button>
            <span className="font-mono text-[11px] font-semibold text-[#52677D] tabular-nums">
              {lang === 'ar' ? `صفحة ${currentPage} من ${totalPages}` : `Page ${currentPage} / ${totalPages}`}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[44px] sm:min-h-[32px] rounded-lg border border-[#DCEAF3] bg-white px-3 py-1 font-medium text-[#142D4E] hover:bg-[#EBF6FD] disabled:opacity-45"
            >
              {lang === 'ar' ? 'التالي' : 'Next'}
            </button>
          </div>
        )}
      </aside>

      {/* Right patient profile + medical alerts + Odontogram */}
      <div className="lg:col-span-8 space-y-6 min-w-0">
        {detail ? (
          <>
            {/* Persistent Medical & Allergy Alert Banner */}
            {(detail.allergies.length > 0 ||
              detail.medicalHistory?.diabetes ||
              detail.medicalHistory?.hypertension ||
              detail.medicalHistory?.bleedingDisorder ||
              detail.medicalHistory?.chronicDiseases) && (
              <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <div className="font-semibold text-red-900">{t(lang, 'allergyAlert')}</div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-red-800">
                    {detail.allergies.map((a) => (
                      <span key={a.id} className="font-medium">
                        • {a.allergen} ({formatStatusLabel(a.severity, lang)})
                      </span>
                    ))}
                    {detail.medicalHistory?.hypertension && <span>• {lang === 'ar' ? 'ارتفاع ضغط الدم' : 'Hypertension'}</span>}
                    {detail.medicalHistory?.diabetes && <span>• {lang === 'ar' ? 'السكري' : 'Diabetes'}</span>}
                    {detail.medicalHistory?.bleedingDisorder && <span>• {lang === 'ar' ? 'اضطراب تخثر' : 'Bleeding disorder'}</span>}
                    {detail.medicalHistory?.chronicDiseases && <span>• {detail.medicalHistory.chronicDiseases}</span>}
                  </div>
                </div>
              </div>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-teal-800">{detail.patient.fileNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{detail.patient.phone}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatAgeYears(detail.patient.dateOfBirth, lang)}</span>
                    {detail.medicalHistory?.bloodType && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-slate-700">
                          {lang === 'ar' ? 'زمرة:' : 'Blood:'} {detail.medicalHistory.bloodType}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {lang === 'ar' ? detail.patient.fullNameAr : detail.patient.fullName}
                  </h2>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {onOpenFullFile && (
                      <button
                        type="button"
                        onClick={() => onOpenFullFile(detail.patient.id)}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] transition"
                      >
                        {lang === 'ar' ? 'فتح الملف الكامل والمخطط ثلاثي الأبعاد (3D)' : 'Open Full 9-Tab File & 3D Chart'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => (editingPatient ? setEditingPatient(false) : startEditPatient())}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{editingPatient ? t(lang, 'cancel') : (lang === 'ar' ? 'تعديل البيانات / الميلاد' : 'Edit Info / DOB')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={archiveBusy}
                      onClick={() => void handleArchivePatient(false)}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'أرشفة آمنة للمريض' : 'Archive Patient'}</span>
                    </button>
                  </div>
                  {editingPatient && (
                    <form noValidate onSubmit={handleUpdatePatient} className="mt-3 rounded-xl border border-[#BFE3F8] bg-[#F1F8FC] p-3.5 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#142D4E] mb-1">
                            {lang === 'ar' ? 'الاسم الكامل بالعربية *' : 'Arabic Full Name *'}
                          </label>
                          <input
                            type="text"
                            value={editNameAr}
                            onChange={(e) => {
                              setEditNameAr(e.target.value);
                              if (editErrors.fullNameAr) setEditErrors((prev) => ({ ...prev, fullNameAr: undefined }));
                            }}
                            className={`w-full rounded-lg border bg-white px-3 py-1.5 text-xs ${editErrors.fullNameAr ? 'border-red-500' : 'border-[#DCEAF3]'}`}
                          />
                          {editErrors.fullNameAr && <p className="mt-0.5 text-[11px] text-red-600">{editErrors.fullNameAr}</p>}
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#142D4E] mb-1">
                            {lang === 'ar' ? 'الاسم بالإنكليزية' : 'English Name'}
                          </label>
                          <input
                            type="text"
                            value={editNameEn}
                            onChange={(e) => setEditNameEn(e.target.value)}
                            className="w-full rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#142D4E] mb-1">
                            {lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'}
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            value={editPhone}
                            onChange={(e) => {
                              setEditPhone(e.target.value);
                              if (editErrors.phone) setEditErrors((prev) => ({ ...prev, phone: undefined }));
                            }}
                            className={`w-full rounded-lg border bg-white px-3 py-1.5 text-xs font-mono ${editErrors.phone ? 'border-red-500' : 'border-[#DCEAF3]'}`}
                          />
                          {editErrors.phone && <p className="mt-0.5 text-[11px] text-red-600">{editErrors.phone}</p>}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#142D4E] mb-1">
                              {lang === 'ar' ? 'تاريخ الميلاد' : 'Date of Birth'}
                            </label>
                            <input
                              type="date"
                              value={editDob}
                              max={getLocalTodayDateStr()}
                              onChange={(e) => {
                                setEditDob(e.target.value);
                                if (editErrors.dateOfBirth) setEditErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
                              }}
                              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-mono ${editErrors.dateOfBirth ? 'border-red-500' : 'border-[#DCEAF3]'}`}
                            />
                            {editErrors.dateOfBirth && <p className="mt-0.5 text-[11px] text-red-600">{editErrors.dateOfBirth}</p>}
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#142D4E] mb-1">
                              {lang === 'ar' ? 'الجنس' : 'Gender'}
                            </label>
                            <select
                              value={editGender}
                              onChange={(e) => setEditGender(e.target.value)}
                              className="w-full rounded-lg border border-[#DCEAF3] bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
                              <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
                            </select>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={editBusy}
                          className="rounded-lg bg-[#1686D9] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-60"
                        >
                          {editBusy ? '...' : t(lang, 'save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPatient(false)}
                          className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-1.5 text-xs font-medium text-[#52677D]"
                        >
                          {t(lang, 'cancel')}
                        </button>
                      </div>
                    </form>
                  )}
                  {archiveConfirm && (
                    <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                      <div>
                        {lang === 'ar'
                          ? `تأكيد الأرشفة: لدى هذا المريض ${archiveConfirm.upcomingAppointments} موعد نشط و${archiveConfirm.openBalanceInvoices} فاتورة غير مسددة. لن تُحذف أي بيانات طبية أو مالية.`
                          : `Confirm archive: ${archiveConfirm.upcomingAppointments} active appointment(s) and ${archiveConfirm.openBalanceInvoices} unpaid invoice(s). No medical/financial history will be deleted.`}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={archiveBusy}
                          onClick={() => void handleArchivePatient(true)}
                          className="rounded-md bg-amber-700 px-3 py-1 font-semibold text-white hover:bg-amber-800"
                        >
                          {lang === 'ar' ? 'تأكيد الأرشفة' : 'Confirm Archive'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveConfirm(null)}
                          className="rounded-md border border-amber-300 bg-white px-3 py-1 text-amber-900"
                        >
                          {t(lang, 'cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick allergy adder */}
                <form onSubmit={handleAddAllergy} className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <input
                    type="text"
                    value={allergenInput}
                    onChange={(e) => setAllergenInput(e.target.value)}
                    placeholder={lang === 'ar' ? 'تسجيل حساسية جديدة...' : 'Add allergy...'}
                    className="w-full min-[430px]:w-auto min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 sm:py-1.5 text-xs"
                  />
                  <select
                    value={severityInput}
                    onChange={(e) => setSeverityInput(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 sm:py-1.5 text-xs"
                  >
                    <option value="mild">{lang === 'ar' ? 'خفيفة' : 'Mild'}</option>
                    <option value="moderate">{lang === 'ar' ? 'متوسطة' : 'Moderate'}</option>
                    <option value="severe">{lang === 'ar' ? 'شديدة' : 'Severe'}</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'إضافة حساسية' : 'Add'}</span>
                  </button>
                </form>
              </div>

              <div className="py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <BellRing className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {t(lang, 'whatsappOptIn')}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t(lang, 'whatsappOptInDesc')}
                      {whatsappPref?.optInStatus && whatsappPref.consentRecordedAt && (
                        <span className="ms-2 font-mono text-emerald-700">
                          · {t(lang, 'consentRecorded')}{' '}
                          {formatLocalDate(whatsappPref.consentRecordedAt, lang)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={prefBusy}
                  onClick={handleToggleWhatsappOptIn}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    whatsappPref?.optInStatus
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {whatsappPref?.optInStatus
                    ? lang === 'ar'
                      ? 'مُفعّل (موافقة مسجلة)'
                      : 'Opted In'
                    : lang === 'ar'
                      ? 'معطّل افتراضياً — تفعيل'
                      : 'Opted Out — Enable'}
                </button>
              </div>

              <div className="mt-6">
                <Odontogram
                  key={detail.patient.id}
                  patientId={detail.patient.id}
                  patientDob={detail.patient.dateOfBirth}
                  lang={lang}
                  findings={detail.toothFindings}
                  plannedItems={treatmentPlans
                    .filter((pl) => pl.patientId === detail.patient.id)
                    .flatMap((pl) => pl.items)}
                  executions={executions.filter((ex) => ex.patientId === detail.patient.id)}
                  templates={templates}
                  onSaveTooth={handleSaveTooth}
                />
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-xl border border-[#DCEAF3] bg-white p-10 text-center text-sm text-[#52677D]">
            {lang === 'ar' ? 'اختر مريضاً لعرض ملفه الطبي والمخطط السني.' : 'Select a patient to view profile and odontogram.'}
          </div>
        )}
      </div>
    </div>
  );
}
