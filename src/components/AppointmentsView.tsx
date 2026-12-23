import { useRef, useState } from 'react';
import { BellRing, CalendarPlus, RefreshCw, Stethoscope, AlertCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { Appointment, Branch, Chair, Lang, NotificationJob, Patient, StaffUser } from '../types/clinic.ts';
import { t } from '../i18n/translations.ts';
import { localizeApiError } from '../i18n/statusLabels.ts';
import { comparePatientFileNumber, getLocalTodayDateStr } from '../lib/validation.ts';
import { StatusText } from './DashboardView.tsx';

interface AppointmentsViewProps {
  lang: Lang;
  appointments: Appointment[];
  patients: Patient[];
  staff: StaffUser[];
  chairs: Chair[];
  branches: Branch[];
  notificationJobs: NotificationJob[];
  onRefresh: () => Promise<void>;
  onOpenClinicalForPatient: (patientId: string) => void;
}

export function AppointmentsView({
  lang,
  appointments,
  patients,
  staff,
  chairs,
  branches,
  notificationJobs,
  onRefresh,
  onOpenClinicalForPatient,
}: AppointmentsViewProps) {
  const dentists = staff.filter((s) => s.isActive && (s.role === 'dentist' || s.role === 'clinic_admin'));
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [patientId, setPatientId] = useState('');
  const [dentistId, setDentistId] = useState('');
  const [chairId, setChairId] = useState('');
  const [dateStr, setDateStr] = useState(getLocalTodayDateStr());
  const [timeStr, setTimeStr] = useState('09:00');
  const [durationMin, setDurationMin] = useState(30);
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pastWarning, setPastWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);

  const sortedPatients = [...patients].sort((a, b) => comparePatientFileNumber(a.fileNumber, b.fileNumber));
  const effectivePatientId = patientId || sortedPatients[0]?.id || '';
  const effectiveDentistId = dentistId || dentists[0]?.id || '';
  const effectiveChairId = chairId || chairs[0]?.id || '';

  const filtered = appointments.filter((a) => (filterStatus === 'all' ? true : a.status === filterStatus));

  const submitBooking = async (allowPast = false) => {
    if (inFlightRef.current) return;
    setErrorMsg(null);
    setPastWarning(null);
    if (!effectivePatientId || !effectiveDentistId || !effectiveChairId || !reason.trim()) {
      setErrorMsg(lang === 'ar' ? 'يرجى تعبئة كافة الحقول المطلوبة.' : 'Please fill all required fields.');
      return;
    }
    if (Number(durationMin) < 15) {
      setErrorMsg(lang === 'ar' ? 'الحد الأدنى لمدة الموعد هو 15 دقيقة.' : 'Minimum appointment duration is 15 minutes.');
      return;
    }
    const start = new Date(`${dateStr}T${timeStr}:00`);
    const end = new Date(start.getTime() + Number(durationMin) * 60000);
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const localEndHHMM = `${pad2(end.getHours())}:${pad2(end.getMinutes())}`;
    inFlightRef.current = true;
    setBusy(true);
    try {
      const idempKey = `appt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await authFetch('/api/v1/appointments', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempKey },
        body: JSON.stringify({
          branchId: branches[0]?.id,
          patientId: effectivePatientId,
          dentistId: effectiveDentistId,
          chairId: effectiveChairId,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          localDayOfWeek: String(start.getDay()),
          localStartHHMM: timeStr,
          localEndHHMM,
          reason: reason.trim(),
          allowPast,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.code === 'PAST_APPOINTMENT') {
        setPastWarning(
          localizeApiError(
            data.error || (lang === 'ar' ? 'هذا الموعد في الماضي. هل تريد تأكيد الحجز؟' : 'This appointment is in the past. Confirm booking?'),
            lang,
          ),
        );
      } else if (!res.ok) {
        setErrorMsg(localizeApiError(data.error, lang));
      } else {
        setReason('');
        setPastWarning(null);
        await onRefresh();
      }
    } catch {
      setErrorMsg(lang === 'ar' ? 'تعذر الاتصال بالخادم المحلي.' : 'Network error booking appointment.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitBooking(false);
  };

  const handleStatusChange = async (apptId: string, status: string) => {
    await authFetch(`/api/v1/appointments/${apptId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  const handleConvertEncounter = async (appt: Appointment) => {
    const res = await authFetch(`/api/v1/appointments/${appt.id}/convert-encounter`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (res.ok) {
      await onRefresh();
      onOpenClinicalForPatient(appt.patientId);
    }
  };

  const handleRetryReminder = async (jobId: string) => {
    const res = await authFetch(`/api/v1/notifications/jobs/${jobId}/retry`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (res.ok) {
      await onRefresh();
    }
  };

  const reminderLabelKey: Record<NotificationJob['status'], string> = {
    QUEUED: 'reminderQueued',
    SENT: 'reminderSent',
    FAILED: 'reminderFailed',
    CANCELLED: 'reminderCancelled',
    SKIPPED: 'reminderSkipped',
  };

  const reminderColor: Record<NotificationJob['status'], string> = {
    QUEUED: 'text-[#1686D9]',
    SENT: 'text-emerald-700',
    FAILED: 'text-red-700',
    CANCELLED: 'text-[#52677D]',
    SKIPPED: 'text-[#52677D]',
  };

  const getPatientName = (id: string) => {
    const p = patients.find((x) => x.id === id);
    return p ? (lang === 'ar' ? p.fullNameAr : p.fullName) : '—';
  };
  const getDentistName = (id: string) => {
    const d = staff.find((x) => x.id === id);
    return d ? (lang === 'ar' ? d.fullNameAr : d.fullName) : '—';
  };
  const getChairCode = (id: string) => chairs.find((c) => c.id === id)?.code ?? '—';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Booking form with atomic conflict protection */}
      <section className="rounded-xl border border-[#DCEAF3] bg-white p-6 h-fit">
        <div className="flex items-center gap-2.5 mb-5">
          <CalendarPlus className="h-5 w-5 text-[#1686D9]" />
          <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'bookAppointment')}</h2>
        </div>

        <form onSubmit={handleBook} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t(lang, 'patient')}</label>
            <select
              value={effectivePatientId}
              onChange={(e) => setPatientId(e.target.value)}
              disabled={patients.length === 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
            >
              {sortedPatients.length === 0 ? (
                <option value="">{lang === 'ar' ? 'أضف مريضاً أولاً من تبويب المرضى' : 'Add a patient first'}</option>
              ) : (
                sortedPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fileNumber} — {lang === 'ar' ? p.fullNameAr : p.fullName}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t(lang, 'dentist')}</label>
              <select
                value={effectiveDentistId}
                onChange={(e) => setDentistId(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'ar' ? d.fullNameAr : d.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t(lang, 'chair')}</label>
              <select
                value={effectiveChairId}
                onChange={(e) => setChairId(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {lang === 'ar' ? c.nameAr : c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 min-[430px]:grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="min-w-0 min-[430px]:col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'التاريخ' : 'Date'}
              </label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'ar' ? 'الوقت' : 'Time'}
              </label>
              <input
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t(lang, 'duration')}</label>
              <input
                type="number"
                min={15}
                max={240}
                step={15}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className="w-full min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t(lang, 'reason')}</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: معالجة لبية أو حشوة سن 16' : 'e.g. Composite filling tooth #16'}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {pastWarning && (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                <span>{pastWarning}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submitBooking(true)}
                  className="rounded-md bg-amber-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                >
                  {lang === 'ar' ? 'تأكيد الحجز بتاريخ سابق' : 'Confirm Past Booking'}
                </button>
                <button
                  type="button"
                  onClick={() => setPastWarning(null)}
                  className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || patients.length === 0 || dentists.length === 0 || chairs.length === 0}
            className="w-full rounded-lg bg-[#1686D9] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
          >
            {busy ? '...' : t(lang, 'bookAppointment')}
          </button>
        </form>
      </section>

      {/* Appointments schedule list */}
      <section className="lg:col-span-2 rounded-xl border border-[#DCEAF3] bg-white overflow-hidden min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[#DCEAF3]">
          <h2 className="text-base font-semibold text-[#142D4E]">
            {lang === 'ar' ? 'جدول المواعيد وكشف التعارضات' : 'Clinic Schedule & Conflict Control'}
          </h2>
          <div className="w-full sm:w-auto max-w-full overflow-x-auto flex items-center gap-1 p-1 bg-[#F1F8FC] rounded-lg border border-[#DCEAF3]">
            {['all', 'scheduled', 'arrived', 'in_chair', 'completed'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`min-h-[40px] sm:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  filterStatus === st ? 'bg-white text-[#142D4E] shadow-sm' : 'text-[#52677D] hover:text-[#142D4E]'
                }`}
              >
                {st === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : t(lang, `status${st === 'in_chair' ? 'InChair' : st.charAt(0).toUpperCase() + st.slice(1)}`)}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'لا توجد مواعيد مسجلة حالياً.' : 'No appointments scheduled yet.'}
          </div>
        ) : (
        <>
          {/* Mobile Stacked Cards (<768px) */}
          <div className="md:hidden divide-y divide-slate-100">
            {filtered.map((appt) => {
              const start = new Date(appt.startTime);
              const end = new Date(appt.endTime);
              const apptJobs = notificationJobs.filter((j) => j.appointmentId === appt.id);
              const latestJob = apptJobs[0];
              return (
                <div key={appt.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900">{getPatientName(appt.patientId)}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{appt.reason}</div>
                    </div>
                    <StatusText status={appt.status} lang={lang} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">
                    <div>
                      <span className="text-slate-400 block">{t(lang, 'dentist')}</span>
                      <span className="font-medium text-slate-800">{getDentistName(appt.dentistId)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{t(lang, 'chair')}</span>
                      <span className="font-mono font-medium text-slate-800">{getChairCode(appt.chairId)}</span>
                    </div>
                    <div className="col-span-2 font-mono tabular-nums text-slate-700">
                      {start.toISOString().slice(0, 10)} · {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  {latestJob && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className={`inline-flex items-center gap-1.5 font-medium ${reminderColor[latestJob.status]}`}>
                        <BellRing className="h-3.5 w-3.5 shrink-0" />
                        <span>{t(lang, reminderLabelKey[latestJob.status])}</span>
                        <span className="font-mono text-slate-400">· {latestJob.windowLabel}</span>
                      </div>
                      {(latestJob.status === 'FAILED' || latestJob.status === 'QUEUED') &&
                        latestJob.attemptCount < latestJob.maxAttempts && (
                          <button
                            type="button"
                            onClick={() => handleRetryReminder(latestJob.id)}
                            className="inline-flex items-center gap-1 min-h-[36px] text-xs font-medium text-[#1686D9] hover:underline"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>{t(lang, 'retryReminder')}</span>
                          </button>
                        )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select
                      value={appt.status}
                      onChange={(e) => handleStatusChange(appt.id, e.target.value)}
                      className="flex-1 min-w-[130px] min-h-[44px] rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                    >
                      <option value="scheduled">{t(lang, 'statusScheduled')}</option>
                      <option value="confirmed">{t(lang, 'statusConfirmed')}</option>
                      <option value="arrived">{t(lang, 'statusArrived')}</option>
                      <option value="in_chair">{t(lang, 'statusInChair')}</option>
                      <option value="completed">{t(lang, 'statusCompleted')}</option>
                      <option value="cancelled">{t(lang, 'statusCancelled')}</option>
                      <option value="no_show">{t(lang, 'statusNoShow')}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleConvertEncounter(appt)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#BFE3F8] bg-[#EBF6FD] px-3 py-2 text-xs font-medium text-[#0F6EB8] hover:bg-[#DCEFF9] whitespace-nowrap"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      <span>{appt.encounterId ? t(lang, 'openEncounter') : t(lang, 'convertEncounter')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop/Tablet Table (>=768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">{t(lang, 'patient')}</th>
                  <th className="py-3 px-4 text-start font-medium">{t(lang, 'dentist')} / {t(lang, 'chair')}</th>
                  <th className="py-3 px-4 text-start font-medium">{t(lang, 'dateTime')}</th>
                  <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-4 text-start font-medium">{t(lang, 'reminderStatus')}</th>
                  <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((appt) => {
                  const start = new Date(appt.startTime);
                  const end = new Date(appt.endTime);
                  const apptJobs = notificationJobs.filter((j) => j.appointmentId === appt.id);
                  const latestJob = apptJobs[0];
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{getPatientName(appt.patientId)}</div>
                        <div className="text-xs text-slate-500">{appt.reason}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div>{getDentistName(appt.dentistId)}</div>
                        <div className="text-xs font-mono text-slate-500">{getChairCode(appt.chairId)}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        <div>{start.toISOString().slice(0, 10)}</div>
                        <div className="text-slate-500">
                          {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                          {end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={appt.status}
                          onChange={(e) => handleStatusChange(appt.id, e.target.value)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                        >
                          <option value="scheduled">{t(lang, 'statusScheduled')}</option>
                          <option value="confirmed">{t(lang, 'statusConfirmed')}</option>
                          <option value="arrived">{t(lang, 'statusArrived')}</option>
                          <option value="in_chair">{t(lang, 'statusInChair')}</option>
                          <option value="completed">{t(lang, 'statusCompleted')}</option>
                          <option value="cancelled">{t(lang, 'statusCancelled')}</option>
                          <option value="no_show">{t(lang, 'statusNoShow')}</option>
                        </select>
                        <div className="mt-1">
                          <StatusText status={appt.status} lang={lang} />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {latestJob ? (
                          <div className="space-y-1">
                            <div className={`inline-flex items-center gap-1.5 text-xs font-medium ${reminderColor[latestJob.status]}`}>
                              <BellRing className="h-3.5 w-3.5 shrink-0" />
                              <span>{t(lang, reminderLabelKey[latestJob.status])}</span>
                              <span className="font-mono text-slate-400">· {latestJob.windowLabel}</span>
                            </div>
                            {(latestJob.status === 'FAILED' || latestJob.status === 'QUEUED') &&
                              latestJob.attemptCount < latestJob.maxAttempts && (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => handleRetryReminder(latestJob.id)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1686D9] hover:underline whitespace-nowrap"
                                  >
                                    <RefreshCw className="h-3 w-3" />
                                    <span>{t(lang, 'retryReminder')}</span>
                                  </button>
                                </div>
                              )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          disabled={['cancelled','no_show','completed'].includes(appt.status)}
                          onClick={() => handleConvertEncounter(appt)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFE3F8] bg-[#EBF6FD] px-3 py-1.5 text-xs font-medium text-[#0F6EB8] hover:bg-[#DCEFF9] whitespace-nowrap shrink-0"
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          <span>{appt.encounterId ? t(lang, 'openEncounter') : t(lang, 'convertEncounter')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
        )}
      </section>
    </div>
  );
}
