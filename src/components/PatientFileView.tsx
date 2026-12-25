import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CalendarPlus,
  Printer,
  Phone,
  Droplets,
  Clock,
  FileText,
  Image as ImageIcon,
  Pill,
  Receipt,
  Stethoscope,
  Activity,
  Layers,
  ClipboardList,
  Plus,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Upload,
  CheckCircle2,
  X,
} from 'lucide-react';
import type {
  Allergy,
  Appointment,
  Clinic,
  Lang,
  MedicalHistory,
  Patient,
  PatientAttachment,
  PatientInvoice,
  PatientMedication,
  PatientPrescription,
  Payment,
  ProcedureExecution,
  ProcedureTemplate,
  StaffUser,
  ToothFinding,
  ToothHistoryEvent,
} from '../types/clinic.ts';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { formatStatusLabel } from '../i18n/statusLabels.ts';
import { apiFetch, apiJson } from '../lib/api.ts';
import { calculateAgeYears } from '../lib/dentalConditions.ts';

const DentalOdontogram3D = lazy(() =>
  import('./DentalOdontogram3D.tsx').then((m) => ({ default: m.DentalOdontogram3D })),
);

type FileTab =
  | 'overview'
  | 'chart'
  | 'timeline'
  | 'procedures'
  | 'plans'
  | 'medical'
  | 'radiology'
  | 'prescriptions'
  | 'billing';

interface TimelineEntry {
  id: string;
  type: string;
  date: string;
  title: string;
  titleEn: string;
  subtitle?: string;
  toothNumber?: string | null;
  status?: string;
  amount?: string;
  doctorName?: string;
  details?: Record<string, unknown>;
}

interface PatientFileData {
  patient: Patient;
  clinic: Clinic | null;
  summary: {
    totalBilled: string;
    totalPaid: string;
    balanceDue: string;
    visitCount: number;
    completedProcedures: number;
    upcomingAppointments: number;
    lastVisitDate: string | null;
  };
  medicalHistory: MedicalHistory | null;
  medicalHistoryVersions: Array<{ id: string; versionNumber: number; changeNote: string | null; recordedAt: string }>;
  allergies: Allergy[];
  medications: PatientMedication[];
  consents: Array<{ id: string; title: string; procedureCategory: string; signedByName: string; signedAt: string }>;
  attachments: PatientAttachment[];
  toothFindings: ToothFinding[];
  toothHistoryEvents: ToothHistoryEvent[];
  appointments: Appointment[];
  treatmentPlans: Array<{
    id: string;
    title: string;
    status: string;
    createdAt: string;
    items: Array<{ id: string; toothNumber: string | null; templateName: string; templateNameAr: string; estimatedUnitPrice: string; status: string }>;
  }>;
  procedureExecutions: Array<ProcedureExecution & { templateName: string; templateNameAr: string; dentistName: string; performedAt?: string | null }>;
  prescriptions: PatientPrescription[];
  invoices: PatientInvoice[];
  payments: Payment[];
  timeline: TimelineEntry[];
  templates: ProcedureTemplate[];
  staff: StaffUser[];
}

interface PatientFileViewProps {
  lang: Lang;
  patientId: string;
  user: StaffUser;
  onBack: () => void;
  onNewAppointment: (patientId: string) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

function calcAge(dob: string | null): string {
  const age = calculateAgeYears(dob);
  return age === null ? '—' : String(age);
}

const kwDate=(s?:string|null)=>s?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuwait'}).format(new Date(s)):'';
export function PatientFileView({
  lang,
  patientId,
  user,
  onBack,
  onNewAppointment,
  onToast,
}: PatientFileViewProps) {
  const isAr = lang === 'ar';
  const [data, setData] = useState<PatientFileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FileTab>('overview');
  const [timelineFilter, setTimelineFilter] = useState<string>('all');
  const [expandedTimeline, setExpandedTimeline] = useState<string | null>(null);

  // Medical history form
  const [mhForm, setMhForm] = useState({
    bloodType: '',
    asaClass: 'ASA I',
    smokingStatus: 'never',
    chronicDiseases: '',
    surgeries: '',
    diabetes: false,
    hypertension: false,
    bleedingDisorder: false,
    cardiacCondition: false,
    bloodThinners: false,
    respiratoryCondition: false,
    changeNote: '',
  });
  const [newAllergy, setNewAllergy] = useState({ allergen: '', severity: 'moderate', reaction: '' });
  const [newMed, setNewMed] = useState({ medicationName: '', dosage: '', frequency: '' });

  // Radiology upload & lightbox
  const [attCategory, setAttCategory] = useState('panoramic');
  const [attTooth, setAttTooth] = useState('');
  const [attNotes, setAttNotes] = useState('');
  const [lightboxAtt, setLightboxAtt] = useState<PatientAttachment | null>(null);
  const [compareAtt, setCompareAtt] = useState<PatientAttachment | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Prescription form
  const [rxMeds, setRxMeds] = useState([{ name: '', dosage: '', frequency: '', duration: '' }]);
  const [rxInstructions, setRxInstructions] = useState('');
  const [printRx, setPrintRx] = useState<PatientPrescription | null>(null);

  async function loadFile() {
    setLoading(true);
    try {
      const res = await apiFetch<PatientFileData>(`/patients/${patientId}/file`);
      setData(res);
      if (res.medicalHistory) {
        setMhForm({
          bloodType: res.medicalHistory.bloodType || res.patient.bloodType || '',
          asaClass: res.medicalHistory.asaClass || 'ASA I',
          smokingStatus: res.medicalHistory.smokingStatus || 'never',
          chronicDiseases: res.medicalHistory.chronicDiseases || '',
          surgeries: res.medicalHistory.surgeries || '',
          diabetes: Boolean(res.medicalHistory.diabetes),
          hypertension: Boolean(res.medicalHistory.hypertension),
          bleedingDisorder: Boolean(res.medicalHistory.bleedingDisorder),
          cardiacCondition: Boolean(res.medicalHistory.cardiacCondition),
          bloodThinners: Boolean(res.medicalHistory.bloodThinners),
          respiratoryCondition: Boolean(res.medicalHistory.respiratoryCondition),
          changeNote: '',
        });
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load patient file', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFile();
  }, [patientId]);

  const filteredTimeline = useMemo(() => {
    if (!data) return [];
    if (timelineFilter === 'all') return data.timeline;
    return data.timeline.filter((t) => t.type === timelineFilter);
  }, [data, timelineFilter]);

  async function handleSaveMedical(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (mhForm.bloodType && !['A+','A-','B+','B-','AB+','AB-','O+','O-'].includes(mhForm.bloodType.trim().toUpperCase())) { onToast('فصيلة الدم غير صالحة', 'error'); return; } await apiJson(`/patients/${patientId}/medical-history`, 'POST', mhForm);
      onToast(isAr ? 'تم حفظ نسخة جديدة من التاريخ الطبي.' : 'Saved new version of medical history.');
      await loadFile();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  }

  async function handleAddAllergy(e: React.FormEvent) {
    e.preventDefault();
    if (!newAllergy.allergen.trim()) return;
    try {
      await apiJson(`/patients/${patientId}/allergies`, 'POST', newAllergy);
      setNewAllergy({ allergen: '', severity: 'moderate', reaction: '' });
      onToast(isAr ? 'تم تسجيل الحساسية الطبية.' : 'Allergy recorded.');
      await loadFile();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  }

  async function handleAddMedication(e: React.FormEvent) {
    e.preventDefault();
    if (!newMed.medicationName.trim()) return;
    try {
      await apiJson(`/patients/${patientId}/medications`, 'POST', newMed);
      setNewMed({ medicationName: '', dosage: '', frequency: '' });
      onToast(isAr ? 'تم إضافة الدواء.' : 'Medication added.');
      await loadFile();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  }

  function handleAttachmentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await apiJson(`/patients/${patientId}/attachments`, 'POST', {
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          dataBase64: String(reader.result || ''),
          category: attCategory,
          toothNumber: attTooth.trim() || undefined,
          notes: attNotes.trim() || undefined,
        });
        setAttTooth('');
        setAttNotes('');
        onToast(isAr ? 'تم حفظ الصورة/الأشعة محلياً مع بصمة SHA-256.' : 'File stored locally with SHA-256 hash.');
        await loadFile();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleIssuePrescription(e: React.FormEvent) {
    e.preventDefault();
    const validMeds = rxMeds.filter((m) => m.name.trim());
    if (validMeds.length === 0) return;
    try {
      await apiJson(`/patients/${patientId}/prescriptions`, 'POST', {
        medications: validMeds,
        instructions: rxInstructions.trim() || undefined,
      });
      setRxMeds([{ name: '', dosage: '', frequency: '', duration: '' }]);
      setRxInstructions('');
      onToast(isAr ? 'تم إصدار الوصفة الطبية بنجاح.' : 'Prescription issued.');
      await loadFile();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  }

  async function handleSaveSimpleTooth(payload: {
    toothNumber: string;
    condition: string;
    surfaces: string[];
    notes: string;
    dentitionType: 'permanent' | 'primary';
  }) {
    await apiJson(`/odontograms/${patientId}/tooth`, 'PUT', payload);
    onToast(isAr ? `تم تحديث السن ${payload.toothNumber}` : `Updated tooth ${payload.toothNumber}`);
    await loadFile();
  }

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
        {isAr ? 'جارٍ تحميل الملف السريري الكامل للمريض...' : 'Loading comprehensive patient record...'}
      </div>
    );
  }

  if (!data) return null;

  const { patient, summary, medicalHistory, allergies } = data;
  const criticalAlerts: string[] = [];
  for (const a of allergies) {
    if (a.isActive) criticalAlerts.push(`${isAr ? 'حساسية' : 'Allergy'}: ${a.allergen}`);
  }
  if (medicalHistory?.bleedingDisorder) criticalAlerts.push(isAr ? 'اضطراب نزف' : 'Bleeding Disorder');
  if (medicalHistory?.bloodThinners) criticalAlerts.push(isAr ? 'مميعات دم' : 'Blood Thinners');
  if (medicalHistory?.cardiacCondition) criticalAlerts.push(isAr ? 'حالة قلبية' : 'Cardiac Condition');
  if (medicalHistory?.diabetes) criticalAlerts.push(isAr ? 'سكري' : 'Diabetes');

  const tabs: Array<{ id: FileTab; labelAr: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', labelAr: 'نظرة عامة', labelEn: 'Overview', icon: Activity },
    { id: 'chart', labelAr: 'المخطط ثلاثي الأبعاد', labelEn: '3D Chart', icon: Layers },
    { id: 'timeline', labelAr: 'الخط الزمني', labelEn: 'Timeline', icon: Clock },
    { id: 'procedures', labelAr: 'الإجراءات المنفذة', labelEn: 'Procedures', icon: Stethoscope },
    { id: 'plans', labelAr: 'خطط العلاج', labelEn: 'Plans', icon: ClipboardList },
    { id: 'medical', labelAr: 'التاريخ الطبي', labelEn: 'Medical History', icon: FileText },
    { id: 'radiology', labelAr: 'الأشعة والصور', labelEn: 'Radiology', icon: ImageIcon },
    { id: 'prescriptions', labelAr: 'الوصفات والمستندات', labelEn: 'Prescriptions', icon: Pill },
    { id: 'billing', labelAr: 'الفواتير والحساب', labelEn: 'Billing', icon: Receipt },
  ];

  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <div className="space-y-4 patient-print-area">
      {/* Sticky Patient Header on sm+, static on mobile so it doesn't eat viewport */}
      <div className="sm:sticky sm:top-0 z-30 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="print:hidden flex min-h-[44px] min-w-[44px] sm:h-9 sm:w-9 sm:min-h-0 sm:min-w-0 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-main)] hover:border-[var(--color-primary)]"
              title={isAr ? 'العودة لقائمة المرضى' : 'Back to patients'}
            >
              <BackIcon className="h-4 w-4" />
            </button>
            <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] text-base font-bold text-white">
              {(patient.fullNameAr || patient.fullName).slice(0, 2)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-[var(--color-text-main)] break-words">
                  {isAr ? patient.fullNameAr : patient.fullName}
                </h1>
                <span className="font-mono text-xs font-semibold text-[var(--color-text-muted)]">
                  {patient.fileNumber}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--color-text-muted)]">
                <span className="tabular-nums">
                  {calcAge(patient.dateOfBirth)} {isAr ? 'سنة' : 'yrs'} ·{' '}
                  {patient.gender === 'female' ? (isAr ? 'أنثى' : 'Female') : isAr ? 'ذكر' : 'Male'}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums" dir="ltr">
                  <Phone className="h-3 w-3" /> {patient.phone}
                </span>
                {(medicalHistory?.bloodType || patient.bloodType) && (
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--color-primary)]">
                    <Droplets className="h-3 w-3" /> {medicalHistory?.bloodType || patient.bloodType}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 print:hidden">
            <div className="text-start sm:text-end">
              <div className="text-[11px] text-[var(--color-text-muted)]">
                {isAr ? 'الرصيد المستحق' : 'Balance Due'}
              </div>
              <div
                className={`font-mono text-base font-bold tabular-nums ${
                  Number(summary.balanceDue) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--color-success)]'
                }`}
              >
                ${Number(summary.balanceDue).toFixed(2)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNewAppointment(patient.id)}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)]"
            >
              <CalendarPlus className="h-4 w-4" />
              {isAr ? 'موعد جديد' : 'New Appointment'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--color-text-main)]"
            >
              <Printer className="h-4 w-4" />
              {isAr ? 'طباعة' : 'Print'}
            </button>
          </div>
        </div>

        {/* Bold Red Critical Medical Alerts Strip */}
        {criticalAlerts.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-600/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{isAr ? 'تنبيه طبي هام:' : 'MEDICAL ALERT:'}</span>
            {criticalAlerts.map((al, i) => (
              <span key={i} className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {al}
              </span>
            ))}
          </div>
        )}

        {/* 9 Tabs Strip */}
        <nav className="mt-3 flex gap-1 overflow-x-auto pb-1 print:hidden">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--color-primary)] text-white shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-main)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isAr ? tab.labelAr : tab.labelEn}
              </button>
            );
          })}
        </nav>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'عدد الزيارات' : 'Visits'}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[var(--color-text-main)] tabular-nums">{summary.visitCount}</div>
            </div>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'الإجراءات المكتملة' : 'Completed Procedures'}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[var(--color-primary)] tabular-nums">{summary.completedProcedures}</div>
            </div>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'إجمالي الفواتير' : 'Total Billed'}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[var(--color-text-main)] tabular-nums">${Number(summary.totalBilled).toFixed(2)}</div>
            </div>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'المدفوع' : 'Total Paid'}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[var(--color-success)] tabular-nums">${Number(summary.totalPaid).toFixed(2)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'آخر النشاطات السريرية' : 'Recent Activity'}</h3>
                <button type="button" onClick={() => setActiveTab('timeline')} className="text-xs font-semibold text-[var(--color-primary)]">
                  {isAr ? 'عرض الكل' : 'View all'}
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                {data.timeline.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
                    <div>
                      <div className="font-semibold text-[var(--color-text-main)]">{isAr ? item.title : item.titleEn}</div>
                      {item.subtitle && <div className="mt-0.5 text-[var(--color-text-muted)]">{item.subtitle}</div>}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums">
                      {kwDate(item.date)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'ملخص حالات الأسنان المسجلة' : 'Recorded Tooth Findings'}</h3>
                <button type="button" onClick={() => setActiveTab('chart')} className="text-xs font-semibold text-[var(--color-primary)]">
                  {isAr ? 'فتح المخطط 3D' : 'Open 3D Chart'}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-2">
                {data.toothFindings.length === 0 ? (
                  <div className="col-span-full py-6 text-center text-xs text-[var(--color-text-muted)]">
                    {isAr ? 'لا توجد ملاحظات مسجلة بعد.' : 'No findings recorded yet.'}
                  </div>
                ) : (
                  data.toothFindings.map((f) => (
                    <div key={f.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs">
                      <div className="font-mono font-bold text-[var(--color-primary)]">#{f.toothNumber}</div>
                      <div className="text-[var(--color-text-main)]">{formatStatusLabel(f.condition, lang)}</div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: 3D DENTAL CHART */}
      {activeTab === 'chart' && (
        <ErrorBoundary
          compact
          lang={lang}
          fallbackTitle="تعذّر تحميل المخطط السني ثلاثي الأبعاد"
          fallbackTitleEn="Failed to load 3D Dental Chart"
          fallbackMessage="قد يكون WebGL غير مدعوم أو حدث خطأ أثناء العرض. بقية ملف المريض وتبويبات العيادة تعمل بشكل طبيعي."
          fallbackMessageEn="WebGL may be unavailable or a rendering error occurred. The rest of the patient file continues working normally."
        >
          <Suspense
            fallback={
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center text-xs text-[var(--color-text-muted)]">
                {isAr ? 'جارٍ تحميل المخطط السني ثلاثي الأبعاد...' : 'Loading 3D dental chart...'}
              </div>
            }
          >
            <DentalOdontogram3D
              lang={lang}
              patientId={patientId}
              patientDob={patient.dateOfBirth}
              findings={data.toothFindings}
              historyEvents={data.toothHistoryEvents}
              plannedItems={data.treatmentPlans.flatMap((pl) => pl.items.map((it) => ({ id: it.id, planId: pl.id, templateId: '', templateVersionId: '', toothNumber: it.toothNumber, quantity: '1', estimatedUnitPrice: it.estimatedUnitPrice, estimatedCost: '0', currencyCode: 'USD', status: it.status, notes: null })))}
              executions={data.procedureExecutions}
              templates={data.templates}
              defaultMode={user.preferences?.odontogramMode || '3d'}
              defaultScheme={user.preferences?.toothScheme || 'FDI'}
              onModeChange={(mode) => {
                apiJson('/auth/preferences', 'PATCH', { odontogramMode: mode }).catch(() => {});
              }}
              onSaveSimpleTooth={handleSaveSimpleTooth}
              onProcedureAdded={loadFile}
              onToast={onToast}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* TAB 3: TIMELINE */}
      {activeTab === 'timeline' && (
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'الخط الزمني الطبي الشامل' : 'Unified Clinical Timeline'}</h3>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'procedure', 'appointment', 'note', 'prescription', 'attachment', 'invoice', 'payment'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTimelineFilter(t)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    timelineFilter === t ? 'bg-[var(--color-primary)] text-white' : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]'
                  }`}
                >
                  {isAr?({all:'الكل',procedure:'إجراء',appointment:'موعد',note:'ملاحظة',prescription:'وصفة',attachment:'مرفق',invoice:'فاتورة',payment:'دفعة'}[t]||t):t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredTimeline.map((item) => {
              const isOpen = expandedTimeline === item.id;
              return (
                <div key={item.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5">
                  <button
                    type="button"
                    onClick={() => setExpandedTimeline(isOpen ? null : item.id)}
                    className="flex w-full items-start justify-between gap-3 text-start"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--color-text-main)]">
                        <span>{isAr ? item.title : item.titleEn}</span>
                        {item.toothNumber && <span className="font-mono text-[var(--color-primary)]">#{item.toothNumber}</span>}
                        {item.status && <span className="rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-muted)]">{formatStatusLabel(item.status, lang)}</span>}
                      </div>
                      {item.subtitle && <div className="mt-1 text-xs text-[var(--color-text-muted)]">{item.subtitle}</div>}
                    </div>
                    <div className="text-end shrink-0 font-mono text-[11px] tabular-nums">
                      <div className="text-[var(--color-text-muted)]">{kwDate(item.date)}</div>
                      {item.amount && <div className="font-bold text-[var(--color-text-main)]">${Number(item.amount).toFixed(2)}</div>}
                    </div>
                  </button>
                  {isOpen && (item.doctorName || item.details) && (
                    <div className="mt-3 border-t border-[var(--color-border)] pt-2.5 text-xs text-[var(--color-text-muted)]">
                      {item.doctorName && <div>{isAr ? 'الطبيب' : 'Doctor'}: {item.doctorName}</div>}
                      {item.details && (
                        <pre dir="ltr" className="mt-1 overflow-x-auto rounded-lg bg-[var(--color-surface)] p-2 font-mono text-[11px]">
                          {JSON.stringify(item.details, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: EXECUTED PROCEDURES */}
      {activeTab === 'procedures' && (
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 overflow-hidden">
          <h3 className="mb-3 text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'الإجراءات العلاجية المنفذة' : 'Executed Procedures'}</h3>
          <div className="md:hidden space-y-2.5">
            {data.procedureExecutions.map((ex) => (
              <div key={ex.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-[var(--color-text-main)]">{isAr ? ex.templateNameAr : ex.templateName}</span>
                  <span className="font-mono font-bold tabular-nums shrink-0">${Number(ex.reportingPrice || ex.agreedPrice).toFixed(2)}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--color-text-muted)]">
                  <span>{ex.dentistName} {ex.toothNumber ? `· #${ex.toothNumber}` : ''}</span>
                  <span className="font-medium text-[var(--color-text-main)]">{formatStatusLabel(ex.status, lang)}</span>
                </div>
                <div className="font-mono text-[11px] text-[var(--color-text-muted)]">{(ex.performedAt || ex.approvedAt || '').slice(0, 10) || '—'}</div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[600px] text-start text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  <th className="py-2 text-start whitespace-nowrap">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="py-2 text-start">{isAr ? 'الإجراء' : 'Procedure'}</th>
                  <th className="py-2 text-start whitespace-nowrap">{isAr ? 'السن' : 'Tooth'}</th>
                  <th className="py-2 text-start">{isAr ? 'الطبيب' : 'Doctor'}</th>
                  <th className="py-2 text-start whitespace-nowrap">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-2 text-end whitespace-nowrap">{isAr ? 'القيمة' : 'Fee'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {data.procedureExecutions.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-2.5 font-mono tabular-nums whitespace-nowrap">{(ex.performedAt || ex.approvedAt || '').slice(0, 10) || '—'}</td>
                    <td className="py-2.5 font-semibold">{isAr ? ex.templateNameAr : ex.templateName}</td>
                    <td className="py-2.5 font-mono text-[var(--color-primary)] whitespace-nowrap">{ex.toothNumber ? `#${ex.toothNumber}` : '—'}</td>
                    <td className="py-2.5">{ex.dentistName}</td>
                    <td className="py-2.5 font-medium whitespace-nowrap">{formatStatusLabel(ex.status, lang)}</td>
                    <td className="py-2.5 text-end font-mono font-bold tabular-nums whitespace-nowrap">${Number(ex.reportingPrice || ex.agreedPrice).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 5: TREATMENT PLANS */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          {data.treatmentPlans.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-text-muted)]">
              {isAr ? 'لا توجد خطط علاج مسجلة لهذا المريض.' : 'No treatment plans recorded for this patient.'}
            </div>
          ) : (
            data.treatmentPlans.map((plan) => (
              <section key={plan.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--color-text-main)]">{plan.title}</h3>
                  <span className="text-xs font-medium text-[var(--color-primary)]">{formatStatusLabel(plan.status, lang)}</span>
                </div>
                <div className="mt-3 space-y-2">
                  {plan.items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs">
                      <span>
                        {isAr ? it.templateNameAr : it.templateName}
                        {it.toothNumber ? ` · #${it.toothNumber}` : ''}
                      </span>
                      <span className="font-mono font-bold tabular-nums">${Number(it.estimatedUnitPrice).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* TAB 6: MEDICAL HISTORY (VERSIONED) */}
      {activeTab === 'medical' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleSaveMedical} className="xl:col-span-7 space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--color-text-main)]">
                {isAr ? `التاريخ الطبي (الإصدار v${medicalHistory?.versionNumber || 1})` : `Medical History (v${medicalHistory?.versionNumber || 1})`}
              </h3>
              <span className="font-mono text-xs font-semibold text-[var(--color-primary)]">{mhForm.asaClass}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={mhForm.bloodType}
                onChange={(e) => setMhForm((s) => ({ ...s, bloodType: e.target.value }))}
                placeholder={isAr ? 'فصيلة الدم (مثال: O+)' : 'Blood Type'}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
              />
              <select
                value={mhForm.asaClass}
                onChange={(e) => setMhForm((s) => ({ ...s, asaClass: e.target.value }))}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
              >
                {['ASA I', 'ASA II', 'ASA III', 'ASA IV', 'ASA V'].map((c) => <option key={c}>{c}</option>)}
              </select>
              <select
                value={mhForm.smokingStatus}
                onChange={(e) => setMhForm((s) => ({ ...s, smokingStatus: e.target.value }))}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
              >
                <option value="never">{isAr ? 'غير مدخن' : 'Never'}</option>
                <option value="former">{isAr ? 'مدخن سابق' : 'Former'}</option>
                <option value="current">{isAr ? 'مدخن حالي' : 'Current'}</option>
              </select>
            </div>

            <div className="grid grid-cols-1 min-[430px]:grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {[
                ['diabetes', isAr ? 'سكري' : 'Diabetes'],
                ['hypertension', isAr ? 'ضغط دم' : 'Hypertension'],
                ['bleedingDisorder', isAr ? 'اضطراب نزف' : 'Bleeding Disorder'],
                ['cardiacCondition', isAr ? 'أمراض قلبية' : 'Cardiac'],
                ['bloodThinners', isAr ? 'مميعات دم' : 'Blood Thinners'],
                ['respiratoryCondition', isAr ? 'أمراض تنفسية' : 'Respiratory'],
              ].map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(mhForm[k as keyof typeof mhForm])}
                    onChange={(e) => setMhForm((s) => ({ ...s, [k]: e.target.checked }))}
                  />
                  {label}
                </label>
              ))}
            </div>

            <textarea
              rows={2}
              value={mhForm.chronicDiseases}
              onChange={(e) => setMhForm((s) => ({ ...s, chronicDiseases: e.target.value }))}
              placeholder={isAr ? 'الأمراض المزمنة...' : 'Chronic diseases...'}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={mhForm.surgeries}
              onChange={(e) => setMhForm((s) => ({ ...s, surgeries: e.target.value }))}
              placeholder={isAr ? 'العمليات الجراحية السابقة...' : 'Past surgeries...'}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
            />
            <input
              value={mhForm.changeNote}
              onChange={(e) => setMhForm((s) => ({ ...s, changeNote: e.target.value }))}
              placeholder={isAr ? 'ملاحظة سبب التحديث (تحفظ في سجل الإصدارات)...' : 'Version change note...'}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white">
              {isAr ? 'حفظ إصدار جديد من التاريخ الطبي' : 'Save New Medical History Version'}
            </button>
          </form>

          <div className="xl:col-span-5 space-y-4">
            {/* Allergies */}
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
              <h4 className="text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'الحساسيات الدوائية والغذائية' : 'Allergies'}</h4>
              <div className="space-y-1.5">
                {allergies.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs">
                    <span className="font-bold text-rose-700 dark:text-rose-300">{a.allergen}</span>
                    <span className="text-[11px] font-medium">{formatStatusLabel(a.severity, lang)}</span>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddAllergy} className="flex gap-2">
                <input
                  value={newAllergy.allergen}
                  onChange={(e) => setNewAllergy((s) => ({ ...s, allergen: e.target.value }))}
                  placeholder={isAr ? 'مادة مسببة للحساسية' : 'Allergen'}
                  className="flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-1.5 text-xs"
                />
                <button type="submit" className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">+</button>
              </form>
            </section>

            {/* Medications */}
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
              <h4 className="text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'الأدوية الحالية' : 'Current Medications'}</h4>
              <div className="space-y-1.5">
                {data.medications.map((m) => (
                  <div key={m.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs">
                    <div className="font-semibold">{m.medicationName}</div>
                    <div className="text-[11px] text-[var(--color-text-muted)]">{m.dosage} · {m.frequency}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddMedication} className="grid grid-cols-1 min-[430px]:grid-cols-3 gap-2">
                <input value={newMed.medicationName} onChange={(e) => setNewMed((s) => ({ ...s, medicationName: e.target.value }))} placeholder={isAr ? 'الدواء' : 'Drug'} className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs" />
                <input value={newMed.dosage} onChange={(e) => setNewMed((s) => ({ ...s, dosage: e.target.value }))} placeholder={isAr ? 'الجرعة' : 'Dose'} className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs" />
                <button type="submit" className="min-h-[44px] sm:min-h-[34px] rounded-xl bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white">{isAr ? 'إضافة' : 'Add'}</button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* TAB 7: RADIOLOGY & PHOTOS (LOCAL DISK + ZOOM/PAN/ROTATE + COMPARE) */}
      {activeTab === 'radiology' && (
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-end gap-3 border-b border-[var(--color-border)] pb-4">
            <select value={attCategory} onChange={(e) => setAttCategory(e.target.value)} className="w-full sm:w-auto min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs">
              <option value="panoramic">{isAr ? 'بانوراما' : 'Panoramic'}</option>
              <option value="periapical">{isAr ? 'ذروية' : 'Periapical'}</option>
              <option value="bitewing">{isAr ? 'جناحية' : 'Bitewing'}</option>
              <option value="intraoral">{isAr ? 'صورة داخل الفم' : 'Intraoral'}</option>
              <option value="extraoral">{isAr ? 'صورة خارج الفم' : 'Extraoral'}</option>
              <option value="document">{isAr ? 'مستند PDF' : 'PDF Document'}</option>
            </select>
            <input value={attTooth} onChange={(e) => setAttTooth(e.target.value)} placeholder={isAr ? 'رقم السن (اختياري)' : 'Tooth #'} className="w-full sm:w-28 min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs" />
            <input value={attNotes} onChange={(e) => setAttNotes(e.target.value)} placeholder={isAr ? 'ملاحظات الأشعة...' : 'Notes...'} className="w-full sm:flex-1 sm:min-w-[160px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs" />
            <label className="cursor-pointer inline-flex w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white">
              <Upload className="h-3.5 w-3.5" />
              {isAr ? 'رفع ملف محلي' : 'Upload Local File'}
              <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="hidden" onChange={handleAttachmentUpload} />
            </label>
          </div>

          {data.attachments.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--color-text-muted)]">
              {isAr ? 'لا توجد صور أو أشعة مرفوعة بعد. تُحفظ الملفات محلياً داخل DATA_DIR/files.' : 'No radiographs or photos yet. Files are stored locally inside DATA_DIR/files.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.attachments.map((att) => (
                <div key={att.id} className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                  {att.mimeType.startsWith('image/') ? (
                    <img
                      src={`/api/v1/attachments/${att.id}/file`}
                      alt={att.fileName}
                      onClick={() => { setLightboxAtt(att); setZoom(1); setRotation(0); }}
                      className="h-44 w-full cursor-zoom-in object-cover"
                    />
                  ) : (
                    <a
                      href={`/api/v1/attachments/${att.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-44 items-center justify-center text-xs font-semibold text-[var(--color-primary)]"
                    >
                      <FileText className="me-2 h-6 w-6" /> {att.fileName}
                    </a>
                  )}
                  <div className="p-3 text-xs space-y-1">
                    <div className="truncate font-semibold">{att.fileName}</div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)]">
                      <span>{att.category}{att.toothNumber ? ` · #${att.toothNumber}` : ''}</span>
                      <span className="font-mono">{(att.createdAt || '').slice(0, 10)}</span>
                    </div>
                    {att.sha256 && <div className="truncate font-mono text-[10px] text-[var(--color-text-muted)]">SHA-256: {att.sha256.slice(0, 20)}…</div>}
                    {att.mimeType.startsWith('image/') && lightboxAtt && lightboxAtt.id !== att.id && (
                      <button type="button" onClick={() => setCompareAtt(att)} className="mt-1 text-[11px] font-semibold text-[var(--color-primary)]">
                        {isAr ? 'مقارنة قبل/بعد' : 'Compare'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 8: PRESCRIPTIONS & DOCUMENTS */}
      {activeTab === 'prescriptions' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleIssuePrescription} className="xl:col-span-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3 print:hidden">
            <h3 className="text-sm font-bold text-[var(--color-text-main)]">{isAr ? 'إصدار وصفة طبية جديدة' : 'Issue New Prescription'}</h3>
            {rxMeds.map((m, idx) => (
              <div key={idx} className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
                <input value={m.name} onChange={(e) => setRxMeds((arr) => arr.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} placeholder={isAr ? 'اسم الدواء' : 'Medication'} className="min-[430px]:col-span-2 min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs" />
                <input value={m.dosage} onChange={(e) => setRxMeds((arr) => arr.map((x, i) => i === idx ? { ...x, dosage: e.target.value } : x))} placeholder={isAr ? 'الجرعة (500mg)' : 'Dosage'} className="min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs" />
                <input value={m.frequency} onChange={(e) => setRxMeds((arr) => arr.map((x, i) => i === idx ? { ...x, frequency: e.target.value } : x))} placeholder={isAr ? 'التكرار (كل 8 ساعات)' : 'Frequency'} className="min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs" />
                <input value={m.duration} onChange={(e) => setRxMeds((arr) => arr.map((x, i) => i === idx ? { ...x, duration: e.target.value } : x))} placeholder={isAr ? 'المدة (7 أيام)' : 'Duration'} className="min-[430px]:col-span-2 min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs" />
              </div>
            ))}
            <button type="button" onClick={() => setRxMeds((a) => [...a, { name: '', dosage: '', frequency: '', duration: '' }])} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)]">
              <Plus className="h-3.5 w-3.5" /> {isAr ? 'إضافة دواء آخر' : 'Add another drug'}
            </button>
            <textarea rows={2} value={rxInstructions} onChange={(e) => setRxInstructions(e.target.value)} placeholder={isAr ? 'إرشادات الاستخدام...' : 'Instructions...'} className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs" />
            <button type="submit" className="w-full rounded-xl bg-[var(--color-primary)] py-2.5 text-xs font-semibold text-white">
              {isAr ? 'حفظ وإصدار الوصفة' : 'Save & Issue Prescription'}
            </button>
          </form>

          <div className="xl:col-span-7 space-y-3">
            {data.prescriptions.map((rx) => (
              <div key={rx.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                  <div>
                    <div className="text-sm font-bold">{data.clinic?.nameAr || 'Dental Clinic OS'}</div>
                    <div className="text-[11px] text-[var(--color-text-muted)]">
                      {rx.dentistName} · {kwDate(rx.issuedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setPrintRx(rx); setTimeout(() => window.print(), 80); }}
                    className="print:hidden inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" /> {isAr ? 'طباعة PDF' : 'Print PDF'}
                  </button>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {rx.medications.map((m, i) => (
                    <li key={i} className="flex items-center justify-between rounded-lg bg-[var(--color-surface-subtle)] px-3 py-2">
                      <span className="font-bold">{m.name} {m.dosage}</span>
                      <span className="text-[var(--color-text-muted)]">{m.frequency} · {m.duration}</span>
                    </li>
                  ))}
                </ul>
                {rx.instructions && <p className="text-xs text-[var(--color-text-muted)]">{rx.instructions}</p>}
              </div>
            ))}
            {data.consents.length > 0 && (
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <h4 className="mb-2 text-xs font-bold text-[var(--color-text-muted)]">{isAr ? 'الموافقات المستنيرة الموقّعة' : 'Signed Consents'}</h4>
                {data.consents.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-1.5 text-xs">
                    <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-success)]" /> {c.title}</span>
                    <span className="font-mono text-[11px] text-[var(--color-text-muted)]">{kwDate(c.signedAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {printRx && <div className="hidden" aria-hidden="true">{printRx.id}</div>}
        </div>
      )}

      {/* TAB 9: BILLING */}
      {activeTab === 'billing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'إجمالي الفواتير' : 'Total Billed'}</div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">${Number(summary.totalBilled).toFixed(2)}</div>
            </div>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'المدفوع' : 'Paid'}</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--color-success)] tabular-nums">${Number(summary.totalPaid).toFixed(2)}</div>
            </div>
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-xs text-[var(--color-text-muted)]">{isAr ? 'المتبقي' : 'Balance Due'}</div>
              <div className="mt-1 font-mono text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">${Number(summary.balanceDue).toFixed(2)}</div>
            </div>
          </div>

          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
            <h3 className="text-sm font-bold">{isAr ? 'الفواتير' : 'Invoices'}</h3>
            {data.invoices.map((inv) => (
              <div key={inv.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono font-bold">{inv.invoiceNumber} · <span className="font-sans font-normal text-[var(--color-text-muted)]">{formatStatusLabel(inv.status, lang)}</span></div>
                  <div className="font-mono tabular-nums">
                    ${Number(inv.totalAmount).toFixed(2)} ({isAr ? 'متبقٍ' : 'Due'}: ${Number(inv.balanceDue).toFixed(2)})
                  </div>
                </div>
                {inv.lines?.map((l) => (
                  <div key={l.id} className="flex items-center justify-between border-t border-[var(--color-border)] pt-1.5 text-[11px] text-[var(--color-text-muted)]">
                    <span>{l.description}</span>
                    <span className="font-mono tabular-nums">${Number(l.lineTotal).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ))}
          </section>
        </div>
      )}

      {/* Radiology Lightbox with Zoom / Rotate / Compare */}
      {lightboxAtt && (
        <div className="fixed inset-0 z-[95] flex flex-col bg-slate-950/92 p-3 sm:p-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div className="min-w-0 truncate text-sm font-semibold">{lightboxAtt.fileName}</div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/10 p-2"><ZoomOut className="h-4 w-4" /></button>
              <button type="button" onClick={() => setZoom((z) => Math.min(3.5, z + 0.25))} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/10 p-2"><ZoomIn className="h-4 w-4" /></button>
              <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/10 p-2"><RotateCw className="h-4 w-4" /></button>
              <button type="button" onClick={() => { setLightboxAtt(null); setCompareAtt(null); }} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/15 p-2"><X className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="flex flex-1 flex-col md:flex-row items-center justify-center gap-4 overflow-auto">
            <img
              src={`/api/v1/attachments/${lightboxAtt.id}/file`}
              alt={lightboxAtt.fileName}
              style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
              className="max-h-full max-w-full object-contain transition-transform"
            />
            {compareAtt && (
              <img
                src={`/api/v1/attachments/${compareAtt.id}/file`}
                alt={compareAtt.fileName}
                className="max-h-full max-w-full md:max-w-[45%] object-contain border-t md:border-t-0 md:border-s border-white/20 pt-3 md:pt-0 md:ps-4"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
