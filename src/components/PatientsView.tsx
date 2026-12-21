import { useEffect, useState } from 'react';
import { AlertTriangle, BellRing, Plus, Search, UserPlus } from 'lucide-react';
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
  const [showNewForm, setShowNewForm] = useState(false);
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newGender, setNewGender] = useState('male');
  const [newAllergy, setNewAllergy] = useState('');
  const [newChronic, setNewChronic] = useState('');

  const [detail, setDetail] = useState<{
    patient: Patient;
    medicalHistory: MedicalHistory | null;
    allergies: Allergy[];
    toothFindings: ToothFinding[];
  } | null>(null);
  const [allergenInput, setAllergenInput] = useState('');
  const [severityInput, setSeverityInput] = useState('severe');
  const [whatsappPref, setWhatsappPref] = useState<PatientNotificationPreference | null>(null);
  const [prefBusy, setPrefBusy] = useState(false);

  const activeId = selectedPatientId || patients[0]?.id || null;

  const loadPatientDetail = async (id: string) => {
    const [detailRes, prefRes] = await Promise.all([
      authFetch(`/api/v1/patients/${id}`),
      authFetch(`/api/v1/patients/${id}/notification-preferences`),
    ]);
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

  useEffect(() => {
    if (activeId) {
      void loadPatientDetail(activeId);
    } else {
      setDetail(null);
      setWhatsappPref(null);
    }
  }, [activeId]);

  const filteredPatients = patients.filter(
    (p) =>
      p.fullNameAr.includes(search) ||
      p.fullName.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) ||
      p.fileNumber.toLowerCase().includes(search.toLowerCase()),
  );

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim() || !newPhone.trim()) return;
    const res = await authFetch('/api/v1/patients', {
      method: 'POST',
      body: JSON.stringify({
        fullNameAr: newNameAr.trim(),
        fullName: newNameEn.trim() || newNameAr.trim(),
        phone: newPhone.trim(),
        gender: newGender,
        initialAllergy: newAllergy.trim(),
        chronicDiseases: newChronic.trim(),
        primaryDentistId: staff[0]?.id,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewNameAr('');
      setNewNameEn('');
      setNewPhone('');
      setNewAllergy('');
      setNewChronic('');
      setShowNewForm(false);
      await onRefresh();
      onSelectPatient(data.patient.id);
    }
  };

  const handleAddAllergy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !allergenInput.trim()) return;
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
      <aside className="lg:col-span-4 rounded-xl border border-[#DCEAF3] bg-white overflow-hidden h-fit">
        <div className="p-4 border-b border-[#DCEAF3] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#142D4E]">
              {lang === 'ar' ? 'سجل المرضى' : 'Patient Registry'}
            </h2>
            <button
              type="button"
              onClick={() => setShowNewForm(!showNewForm)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1686D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] whitespace-nowrap shrink-0"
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
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث بالاسم، الهاتف، أو رقم الملف...' : 'Search name, phone, file #...'}
              className="w-full rounded-lg border border-slate-200 ps-9 pe-3 py-2 text-sm"
            />
          </div>
        </div>

        {showNewForm && (
          <form onSubmit={handleCreatePatient} className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
            <input
              type="text"
              value={newNameAr}
              onChange={(e) => setNewNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم الكامل بالعربية *' : 'Arabic Full Name *'}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={newNameEn}
              onChange={(e) => setNewNameEn(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم بالإنكليزية (اختياري)' : 'English Name'}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder={lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
                required
              />
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
                <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
              </select>
            </div>
            <input
              type="text"
              value={newAllergy}
              onChange={(e) => setNewAllergy(e.target.value)}
              placeholder={lang === 'ar' ? 'حساسية دوائية (اختياري)' : 'Drug allergy (optional)'}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={newChronic}
              onChange={(e) => setNewChronic(e.target.value)}
              placeholder={lang === 'ar' ? 'أمراض مزمنة (اختياري)' : 'Chronic conditions (optional)'}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-[#1686D9] py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8]"
            >
              {t(lang, 'save')}
            </button>
          </form>
        )}

        <div className="divide-y divide-[#DCEAF3] max-h-[540px] overflow-y-auto">
          {filteredPatients.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#52677D]">
              {lang === 'ar'
                ? 'لا يوجد مرضى مسجلون بعد. اضغط "إضافة مريض جديد" للبدء.'
                : 'No patients registered yet. Click "New Patient" to add one.'}
            </div>
          ) : (
            filteredPatients.map((p) => {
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
                    <span className="font-mono tabular-nums">{p.phone}</span>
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
      </aside>

      {/* Right patient profile + medical alerts + Odontogram */}
      <div className="lg:col-span-8 space-y-6">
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
                        • {a.allergen} ({a.severity})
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

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-teal-800">{detail.patient.fileNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{detail.patient.phone}</span>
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
                  {onOpenFullFile && (
                    <button
                      type="button"
                      onClick={() => onOpenFullFile(detail.patient.id)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] transition"
                    >
                      {lang === 'ar' ? 'فتح الملف الكامل والمخطط ثلاثي الأبعاد (3D)' : 'Open Full 9-Tab File & 3D Chart'}
                    </button>
                  )}
                </div>

                {/* Quick allergy adder */}
                <form onSubmit={handleAddAllergy} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={allergenInput}
                    onChange={(e) => setAllergenInput(e.target.value)}
                    placeholder={lang === 'ar' ? 'تسجيل حساسية جديدة...' : 'Add allergy...'}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <select
                    value={severityInput}
                    onChange={(e) => setSeverityInput(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <option value="mild">{lang === 'ar' ? 'خفيفة' : 'Mild'}</option>
                    <option value="moderate">{lang === 'ar' ? 'متوسطة' : 'Moderate'}</option>
                    <option value="severe">{lang === 'ar' ? 'شديدة' : 'Severe'}</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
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
                          {new Date(whatsappPref.consentRecordedAt).toLocaleDateString()}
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
