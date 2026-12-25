import { useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Info,
  Layers,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  Encounter,
  Lang,
  Material,
  Patient,
  ProcedureExecution,
  ProcedureTemplate,
  StaffUser,
  TreatmentPlan,
} from '../types/clinic.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { formatIncompleteReason, formatStatusLabel, localizeApiError } from '../i18n/statusLabels.ts';
import { formatDecimalString } from '../lib/decimal.ts';
import { comparePatientFileNumber, isValidFdiTooth } from '../lib/validation.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface ClinicalExecutionViewProps {
  lang: Lang;
  patients: Patient[];
  staff: StaffUser[];
  encounters: Encounter[];
  templates: ProcedureTemplate[];
  treatmentPlans: TreatmentPlan[];
  executions: ProcedureExecution[];
  materials: Material[];
  onRefresh: () => Promise<void>;
}

export function ClinicalExecutionView({
  lang,
  patients,
  staff,
  encounters,
  templates,
  treatmentPlans,
  executions,
  materials,
  onRefresh,
}: ClinicalExecutionViewProps) {
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [noteEncounterId, setNoteEncounterId] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [approveNoteNow, setApproveNoteNow] = useState(true);

  // Quick Procedure Template creator
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [tplCode, setTplCode] = useState('');
  const [tplNameAr, setTplNameAr] = useState('');
  const [tplPrice, setTplPrice] = useState('');
  const [tplMinutes, setTplMinutes] = useState('30');

  // Plan builder state (Estimate ONLY)
  const [planTitle, setPlanTitle] = useState('');
  const [planTemplateId, setPlanTemplateId] = useState('');
  const [planTooth, setPlanTooth] = useState('');

  // Execution creator state
  const [execTemplateId, setExecTemplateId] = useState('');
  const [execTooth, setExecTooth] = useState('');
  const [execDuration, setExecDuration] = useState(30);
  const [execPrice, setExecPrice] = useState('');
  const [execExtLab, setExecExtLab] = useState('0.00');

  // Approval & Reversal modal states
  const [confirmExec, setConfirmExec] = useState<ProcedureExecution | null>(null);
  const [reverseExecTarget, setReverseExecTarget] = useState<ProcedureExecution | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editable template BOM linking state
  const [bomTemplateId, setBomTemplateId] = useState<string | null>(null);
  const [bomDraft, setBomDraft] = useState<Array<{ materialId: string; quantityBase: string }>>([]);

  const sortedPatients = [...patients].sort((a, b) => comparePatientFileNumber(a.fileNumber, b.fileNumber));
  const effectivePatientId = selectedPatientId || sortedPatients[0]?.id || '';
  const effectivePlanTplId = planTemplateId || templates[0]?.id || '';
  const effectiveExecTplId = execTemplateId || templates[0]?.id || '';

  const patientEncounters = encounters.filter((e) => e.patientId === effectivePatientId);
  const patientPlans = treatmentPlans.filter((p) => p.patientId === effectivePatientId);
  const patientExecs = executions.filter((e) => e.patientId === effectivePatientId);

  const getTemplateName = (id: string) => {
    const tpl = templates.find((x) => x.id === id);
    return tpl ? (lang === 'ar' ? tpl.nameAr : tpl.name) : id;
  };
  const getStaffName = (id: string) => {
    const s = staff.find((x) => x.id === id);
    return s ? (lang === 'ar' ? s.fullNameAr : s.fullName) : '—';
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const encId = noteEncounterId || patientEncounters[0]?.id;
    if (!encId || !noteContent.trim()) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch(`/api/v1/encounters/${encId}/notes`, {
        method: 'POST',
        body: JSON.stringify({ content: noteContent.trim(), approveNow: approveNoteNow }),
      });
      if (res.ok) {
        setNoteContent('');
        setActionMsg({ type: 'ok', text: lang === 'ar' ? 'تم حفظ الملاحظة السريرية بنجاح' : 'Clinical note saved' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEncounter = async () => {
    if (!effectivePatientId) return;
    const res = await authFetch('/api/v1/encounters', {
      method: 'POST',
      body: JSON.stringify({
        patientId: effectivePatientId,
        chiefComplaint: lang === 'ar' ? 'زيارة علاجية' : 'Clinical visit',
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setNoteEncounterId(d.encounter.id);
      await onRefresh();
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplCode.trim() || !tplNameAr.trim() || !tplPrice.trim()) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch('/api/v1/procedure-templates', {
        method: 'POST',
        body: JSON.stringify({
          code: tplCode.trim(),
          nameAr: tplNameAr.trim(),
          defaultPrice: tplPrice.trim(),
          estimatedMinutes: Number(tplMinutes) || 30,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(data.error || 'Failed to create template', lang) });
      } else {
        setTplCode('');
        setTplNameAr('');
        setTplPrice('');
        setShowTemplateForm(false);
        setExecTemplateId(data.template.id);
        setPlanTemplateId(data.template.id);
        setExecPrice(formatDecimalString(data.template.defaultPrice, 2));
        setActionMsg({ type: 'ok', text: lang === 'ar' ? 'تم إنشاء قالب الإجراء الطبي بنجاح' : 'Procedure template created' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOpenBomEditor = (tpl: ProcedureTemplate) => {
    setBomTemplateId(tpl.id);
    const current = tpl.latestVersion?.materialsSpec ?? [];
    setBomDraft(
      current.length > 0
        ? current.map((s) => ({ materialId: s.materialId, quantityBase: s.quantityBase }))
        : materials.length > 0
          ? [{ materialId: materials[0].id, quantityBase: '1' }]
          : [],
    );
  };

  const handleSaveBom = async () => {
    if (!bomTemplateId) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const cleaned = bomDraft.filter((r) => r.materialId && r.quantityBase.trim());
      const res = await authFetch(`/api/v1/procedure-templates/${bomTemplateId}/bom`, {
        method: 'PUT',
        body: JSON.stringify({ materialsSpec: cleaned }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(d.error, lang) });
      } else {
        setBomTemplateId(null);
        setActionMsg({
          type: 'ok',
          text:
            lang === 'ar'
              ? 'تم ربط المواد بقالب الإجراء بنجاح (تُخصم بنظام FEFO عند الاعتماد).'
              : 'Procedure template materials list updated.',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectivePatientId || !planTitle.trim() || !effectivePlanTplId) return;
    if (planTooth.trim() && !isValidFdiTooth(planTooth.trim())) {
      setActionMsg({
        type: 'err',
        text:
          lang === 'ar'
            ? 'رقم السن غير صالح وفق ترقيم FDI (الأسنان الدائمة 11–48 أو اللبنية 51–85 فقط).'
            : 'Invalid FDI tooth number (permanent 11–48 or primary 51–85 only).',
      });
      return;
    }
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch('/api/v1/treatment-plans', {
        method: 'POST',
        body: JSON.stringify({
          patientId: effectivePatientId,
          title: planTitle.trim(),
          items: [{ templateId: effectivePlanTplId, toothNumber: planTooth.trim() || undefined, quantity: '1' }],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(data.error, lang) });
      } else {
        setPlanTitle('');
        setPlanTooth('');
        setActionMsg({
          type: 'ok',
          text: lang === 'ar' ? 'تم إنشاء الخطة العلاجية (تقدير فقط بدون خصم مخزون)' : 'Treatment plan created (estimate only)',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    const encId = noteEncounterId || patientEncounters[0]?.id;
    if (!encId) {
      setActionMsg({
        type: 'err',
        text: lang === 'ar' ? 'يرجى فتح زيارة سريرية أولاً قبل تسجيل التنفيذ' : 'Please open a clinical encounter first',
      });
      return;
    }
    if (!effectiveExecTplId) {
      setActionMsg({
        type: 'err',
        text: lang === 'ar' ? 'يرجى إضافة قالب إجراء طبي أولاً' : 'Please create a procedure template first',
      });
      return;
    }
    if (execTooth.trim() && !isValidFdiTooth(execTooth.trim())) {
      setActionMsg({
        type: 'err',
        text:
          lang === 'ar'
            ? 'رقم السن غير صالح وفق ترقيم FDI (الأسنان الدائمة 11–48 أو اللبنية 51–85 فقط).'
            : 'Invalid FDI tooth number (permanent 11–48 or primary 51–85 only).',
      });
      return;
    }
    const chosenTpl = templates.find((x) => x.id === effectiveExecTplId);
    const effectivePrice = execPrice.trim() || chosenTpl?.defaultPrice || '0';
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch('/api/v1/executions', {
        method: 'POST',
        body: JSON.stringify({
          encounterId: encId,
          patientId: effectivePatientId,
          templateId: effectiveExecTplId,
          toothNumber: execTooth.trim() || undefined,
          durationMinutes: execDuration,
          agreedPrice: effectivePrice,
          currencyCode: 'USD',
          externalLabCost: execExtLab || '0',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(data.error, lang) });
      } else {
        setActionMsg({
          type: 'ok',
          text: lang === 'ar' ? 'تم إنشاء مسودة تنفيذ الإجراء — بانتظار اعتماد الطبيب لخصم FEFO' : 'Execution draft created — awaiting approval',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReserveStock = async (ex: ProcedureExecution) => {
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch(`/api/v1/executions/${ex.id}/reserve`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(data.error, lang) });
      } else {
        const count = data.reservations?.length ?? 0;
        setActionMsg({
          type: 'ok',
          text:
            count > 0
              ? lang === 'ar'
                ? `تم حجز ${count} دفعة مخزنية لمسودة التنفيذ بنجاح.`
                : `Reserved ${count} lot allocation(s) for draft execution.`
              : lang === 'ar'
                ? 'لا يتطلب هذا القالب مواد مخزنية للحجز.'
                : 'No materials configured on this template to reserve.',
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApproveExecution = async () => {
    if (!confirmExec) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch(`/api/v1/executions/${confirmExec.id}/approve`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `approve-${confirmExec.id}` },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(data.error, lang) });
      } else {
        setActionMsg({
          type: 'ok',
          text:
            lang === 'ar'
              ? `تم اعتماد التنفيذ وخصم المواد بنظام FEFO. التكلفة الفعلية: ${formatMoney(data.costSnapshot?.totalActualCost, 'USD')} — الربح: ${formatMoney(data.costSnapshot?.profit, 'USD')}`
              : `Execution approved & FEFO deducted. Actual cost: ${formatMoney(data.costSnapshot?.totalActualCost, 'USD')}`,
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
      setConfirmExec(null);
    }
  };

  const handleReverseExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseExecTarget || !reverseReason.trim()) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await authFetch(`/api/v1/executions/${reverseExecTarget.id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: reverseReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ type: 'err', text: localizeApiError(data.error, lang) });
      } else {
        setActionMsg({
          type: 'ok',
          text:
            lang === 'ar'
              ? `تم عكس الإجراء المعتمد وإعادة ${data.reversedCount ?? 0} حركة مخزنية للدفعات الأصلية بقيد عكسي موثق.`
              : `Execution reversed and ${data.reversedCount ?? 0} stock allocation(s) restored to original lots.`,
        });
        setReverseExecTarget(null);
        setReverseReason('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Patient selector & Template creator bar */}
      <div className="rounded-xl border border-[#DCEAF3] bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0 w-full lg:flex-1">
          <label className="text-xs font-semibold text-[#52677D] shrink-0">{t(lang, 'patient')}:</label>
          <select
            value={effectivePatientId}
            onChange={(e) => {
              setSelectedPatientId(e.target.value);
              setNoteEncounterId('');
            }}
            disabled={patients.length === 0}
            className="w-full max-w-full min-w-0 rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm font-medium text-[#142D4E] disabled:bg-[#F1F8FC]"
          >
            {sortedPatients.length === 0 ? (
              <option value="">{lang === 'ar' ? 'لا يوجد مرضى مسجلون بعد' : 'No patients registered yet'}</option>
            ) : (
              sortedPatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fileNumber} — {lang === 'ar' ? p.fullNameAr : p.fullName}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setShowTemplateForm((v) => !v)}
            className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3.5 py-2 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC]"
          >
            <Plus className="h-3.5 w-3.5 text-[#1686D9] shrink-0" />
            <span>{lang === 'ar' ? 'تعريف إجراء طبي' : 'New Procedure Template'}</span>
          </button>

          <button
            type="button"
            disabled={!effectiveExecTplId}
            onClick={() => {
              const found = templates.find((x) => x.id === effectiveExecTplId);
              if (found) handleOpenBomEditor(found);
            }}
            className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#DCEAF3] bg-white px-3.5 py-2 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC] disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5 text-[#1686D9] shrink-0" />
            <span>{lang === 'ar' ? 'قائمة المواد المستهلكة للقالب' : 'Template Materials List'}</span>
          </button>

          <button
            type="button"
            disabled={!effectivePatientId}
            onClick={handleCreateEncounter}
            className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#BFE3F8] bg-[#EBF6FD] px-3.5 py-2 text-xs font-semibold text-[#0F6EB8] hover:bg-[#DCEFF9] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === 'ar' ? 'فتح زيارة سريرية جديدة' : 'New Encounter'}</span>
          </button>
        </div>
      </div>

      {showTemplateForm && (
        <form onSubmit={handleCreateTemplate} className="rounded-xl border border-[#BFE3F8] bg-[#EBF6FD]/50 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={tplCode}
            onChange={(e) => setTplCode(e.target.value)}
            placeholder={lang === 'ar' ? 'رمز الإجراء (مثل COMP)' : 'Code'}
            className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono"
          />
          <input
            type="text"
            required
            value={tplNameAr}
            onChange={(e) => setTplNameAr(e.target.value)}
            placeholder={lang === 'ar' ? 'اسم الإجراء الطبي *' : 'Procedure name *'}
            className="sm:col-span-2 rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            value={tplPrice}
            onChange={(e) => setTplPrice(e.target.value)}
            placeholder={lang === 'ar' ? 'السعر الافتراضي ($)' : 'Default Price ($)'}
            className="rounded-lg border border-[#DCEAF3] bg-white px-3 py-2 text-xs font-mono tabular-nums"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={5}
              value={tplMinutes}
              onChange={(e) => setTplMinutes(e.target.value)}
              placeholder="Min"
              className="w-20 rounded-lg border border-[#DCEAF3] bg-white px-2 py-2 text-xs font-mono tabular-nums"
            />
            <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-[#1686D9] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8]">
              {t(lang, 'save')}
            </button>
          </div>
        </form>
      )}

      {actionMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            actionMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {/* Separation notice */}
      <div className="rounded-xl border border-[#BFE3F8] bg-[#EBF6FD]/50 p-4 flex items-start gap-3">
        <Info className="h-4 w-4 text-[#1686D9] shrink-0 mt-0.5" />
        <p className="text-xs text-[#142D4E] leading-relaxed">{t(lang, 'planNotice')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Column 1: Treatment Plans (Estimates Only) + Versioned Clinical Notes */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
            <div className="flex items-center gap-2 mb-4">
              <Layers className="h-4 w-4 text-[#1686D9]" />
              <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'treatmentPlans')}</h2>
            </div>

            <form onSubmit={handleCreatePlan} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5 pb-5 border-b border-[#DCEAF3]">
              <input
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder={lang === 'ar' ? 'عنوان الخطة العلاجية...' : 'Plan title...'}
                className="sm:col-span-3 rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm"
              />
              <select
                value={effectivePlanTplId}
                onChange={(e) => setPlanTemplateId(e.target.value)}
                disabled={templates.length === 0}
                className="sm:col-span-2 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs disabled:bg-[#F1F8FC]"
              >
                {templates.length === 0 ? (
                  <option value="">{lang === 'ar' ? 'عرّف إجراءً طبياً أولاً' : 'Define a template first'}</option>
                ) : (
                  templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {lang === 'ar' ? tpl.nameAr : tpl.name} (v{tpl.currentVersionNumber} · {formatMoney(tpl.defaultPrice)})
                    </option>
                  ))
                )}
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={planTooth}
                  onChange={(e) => setPlanTooth(e.target.value)}
                  placeholder="#"
                  className="w-16 rounded-lg border border-[#DCEAF3] px-2 py-2 text-xs font-mono text-center"
                />
                <button
                  type="submit"
                  disabled={busy || !effectivePatientId || templates.length === 0}
                  className="flex-1 rounded-lg bg-[#142D4E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0D213B] disabled:opacity-50"
                >
                  {lang === 'ar' ? 'إضافة خطة' : 'Add Plan'}
                </button>
              </div>
            </form>

            <div className="divide-y divide-[#DCEAF3]">
              {patientPlans.length === 0 ? (
                <p className="text-xs text-[#52677D]">{lang === 'ar' ? 'لا توجد خطط علاجية مسجلة.' : 'No treatment plans recorded.'}</p>
              ) : (
                patientPlans.map((plan) => (
                  <div key={plan.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#142D4E]">{plan.title}</span>
                      <span className="text-xs text-[#52677D] font-medium">{formatStatusLabel(plan.status, lang)}</span>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {plan.items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between text-xs text-[#52677D] bg-[#F1F8FC] rounded-lg px-3 py-2">
                          <div>
                            <span className="font-medium text-[#142D4E]">{getTemplateName(item.templateId)}</span>
                            {item.toothNumber && <span className="font-mono ms-2 text-[#1686D9]">#{item.toothNumber}</span>}
                          </div>
                          <div className="font-mono tabular-nums text-[#142D4E]">
                            {lang === 'ar' ? 'سعر تقديري:' : 'Est:'} {formatMoney(item.estimatedUnitPrice, item.currencyCode)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Encounters & Versioned Clinical Notes */}
          <section className="rounded-xl border border-[#DCEAF3] bg-white p-6">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-[#1686D9]" />
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'الملاحظات السريرية المعتمدة (بإصدارات)' : 'Versioned Clinical Notes'}
              </h2>
            </div>

            <form onSubmit={handleSaveNote} className="space-y-3 mb-4 pb-4 border-b border-[#DCEAF3]">
              <select
                value={noteEncounterId || patientEncounters[0]?.id || ''}
                onChange={(e) => setNoteEncounterId(e.target.value)}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
              >
                {patientEncounters.map((enc) => (
                  <option key={enc.id} value={enc.id}>
                    {new Date(enc.startedAt).toISOString().slice(0, 10)} — {enc.chiefComplaint || formatStatusLabel(enc.status, lang)}
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب الملاحظة السريرية والتشخيص...' : 'Enter clinical observation...'}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-[#52677D]">
                  <input
                    type="checkbox"
                    checked={approveNoteNow}
                    onChange={(e) => setApproveNoteNow(e.target.checked)}
                    className="rounded border-[#DCEAF3] accent-[#1686D9]"
                  />
                  <span>{lang === 'ar' ? 'اعتماد الملاحظة مباشرة (إصدار موثق)' : 'Approve immediately'}</span>
                </label>
                <button
                  type="submit"
                  disabled={busy || patientEncounters.length === 0}
                  className="rounded-lg bg-[#1686D9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
                >
                  {t(lang, 'save')}
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              {patientEncounters.flatMap((enc) => enc.notes).map((n) => (
                <div key={n.id} className="rounded-lg border border-[#DCEAF3] bg-[#F1F8FC]/60 p-3">
                  <div className="flex items-center justify-between text-xs text-[#52677D] mb-1">
                    <span className="font-mono">v{n.currentVersion} · {formatStatusLabel(n.status, lang)}</span>
                    <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm text-[#142D4E] leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Column 2: ProcedureExecution (Draft -> Reserve / Approve -> FEFO + Snapshot -> Reversal before Invoice) */}
        <section className="rounded-xl border border-[#DCEAF3] bg-white p-4 sm:p-6 h-fit min-w-0">
          <div className="flex items-center gap-2 mb-4">
            <ClipboardCheck className="h-4 w-4 text-[#1686D9]" />
            <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'procedureExecutions')}</h2>
          </div>

          <form onSubmit={handleCreateExecution} className="grid grid-cols-1 min-[430px]:grid-cols-2 sm:grid-cols-4 gap-3 mb-6 pb-5 border-b border-[#DCEAF3]">
            <div className="min-[430px]:col-span-2 sm:col-span-4 min-w-0">
              <label className="block text-xs font-medium text-[#52677D] mb-1">
                {lang === 'ar' ? 'الإجراء الطبي (من المكتبة)' : 'Procedure Template'}
              </label>
              <select
                value={effectiveExecTplId}
                disabled={templates.length === 0}
                onChange={(e) => {
                  const id = e.target.value;
                  setExecTemplateId(id);
                  const found = templates.find((tpl) => tpl.id === id);
                  if (found) {
                    setExecPrice(formatDecimalString(found.defaultPrice, 2));
                    setExecDuration(found.latestVersion?.estimatedMinutes ?? 30);
                    setExecExtLab(formatDecimalString(found.latestVersion?.estimatedExternalCost ?? '0', 2));
                  }
                }}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm disabled:bg-[#F1F8FC]"
              >
                {templates.length === 0 ? (
                  <option value="">{lang === 'ar' ? 'لا توجد قوالب إجراءات — أضف قالباً من الأعلى' : 'No procedure templates yet'}</option>
                ) : (
                  templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {lang === 'ar' ? tpl.nameAr : tpl.name} ({formatMoney(tpl.defaultPrice)})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'السن' : 'Tooth'}</label>
              <input
                type="text"
                value={execTooth}
                onChange={(e) => setExecTooth(e.target.value)}
                placeholder="#"
                className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52677D] mb-1">{t(lang, 'duration')}</label>
              <input
                type="number"
                value={execDuration}
                onChange={(e) => setExecDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'السعر المتفق ($)' : 'Agreed Price ($)'}</label>
              <input
                type="text"
                value={execPrice}
                onChange={(e) => setExecPrice(e.target.value)}
                placeholder={(() => {
                  const found = templates.find((x) => x.id === effectiveExecTplId);
                  return found ? formatDecimalString(found.defaultPrice, 2) : '0.00';
                })()}
                className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52677D] mb-1">{lang === 'ar' ? 'مخبر خارجي ($)' : 'Ext Lab ($)'}</label>
              <input
                type="text"
                value={execExtLab}
                onChange={(e) => setExecExtLab(e.target.value)}
                className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="min-[430px]:col-span-2 sm:col-span-4">
              <button
                type="submit"
                disabled={busy || !effectivePatientId || templates.length === 0}
                className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D213B] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? 'تسجيل مسودة تنفيذ إجراء' : 'Create Execution Draft'}</span>
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#DCEAF3]">
            {patientExecs.length === 0 ? (
              <p className="text-xs text-[#52677D]">
                {lang === 'ar' ? 'لا توجد إجراءات منفذة لهذا المريض بعد.' : 'No procedure executions for this patient.'}
              </p>
            ) : (
              patientExecs.map((ex) => (
                <div key={ex.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#142D4E]">
                        {getTemplateName(ex.templateId)}{' '}
                        {ex.toothNumber && <span className="font-mono text-[#1686D9]">#{ex.toothNumber}</span>}
                      </div>
                      <div className="text-xs text-[#52677D] mt-0.5">
                        {getStaffName(ex.dentistId)} · <span className="font-mono">{ex.durationMinutes}m</span> ·{' '}
                        <span className="font-medium">{formatStatusLabel(ex.status, lang)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono tabular-nums text-sm font-bold text-[#142D4E]">
                        {formatMoney(ex.agreedPrice, ex.currencyCode)}
                      </span>

                      {ex.status === 'draft' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReserveStock(ex)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#BFE3F8] bg-[#EBF6FD] px-2.5 py-1.5 text-xs font-medium text-[#0F6EB8] hover:bg-[#DCEFF9] whitespace-nowrap"
                          >
                            <BookmarkCheck className="h-3.5 w-3.5" />
                            <span>{lang === 'ar' ? 'حجز مواد' : 'Reserve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmExec(ex)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1686D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{t(lang, 'approveExecution')}</span>
                          </button>
                        </>
                      )}

                      {ex.status === 'approved' && (
                        <>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{lang === 'ar' ? 'معتمد' : 'Approved'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReverseReason('');
                              setReverseExecTarget(ex);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{t(lang, 'reverseExecution')}</span>
                          </button>
                        </>
                      )}

                      {ex.status === 'invoiced' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1686D9]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'مفوتر (مقفل)' : 'Invoiced (Locked)'}</span>
                        </span>
                      )}

                      {ex.status === 'reversed' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'معكوس بقيد نظامي' : 'Reversed'}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {ex.costSnapshot && (
                    <div className="mt-3 rounded-lg bg-[#F1F8FC] border border-[#DCEAF3] p-3 text-xs space-y-2">
                      {ex.costSnapshot.isIncomplete && (
                        <div className="flex items-center gap-1.5 text-amber-700 font-medium">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {t(lang, 'costIncomplete')}: {formatIncompleteReason(ex.costSnapshot.incompleteReason, lang) || t(lang, 'incompleteData')}
                          </span>
                        </div>
                      )}
                      <div className="grid grid-cols-2 min-[430px]:grid-cols-3 sm:grid-cols-6 gap-2">
                        <div>
                          <div className="text-[#52677D]">{lang === 'ar' ? 'مواد M' : 'Mat (M)'}</div>
                          <div className="font-mono tabular-nums font-medium text-[#142D4E]">
                            {formatMoney(ex.costSnapshot.materialsCost)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#52677D]">{lang === 'ar' ? 'عمالة L' : 'Labor (L)'}</div>
                          <div className="font-mono tabular-nums font-medium text-[#142D4E]">
                            {formatMoney(ex.costSnapshot.laborCost)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#52677D]">{lang === 'ar' ? 'مخبر E' : 'Lab (E)'}</div>
                          <div className="font-mono tabular-nums font-medium text-[#142D4E]">
                            {formatMoney(ex.costSnapshot.externalLabCost)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#52677D]">{lang === 'ar' ? 'تشغيل O' : 'OH (O)'}</div>
                          <div className="font-mono tabular-nums font-medium text-[#142D4E]">
                            {formatMoney(ex.costSnapshot.overheadCost)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#52677D]">{lang === 'ar' ? 'التكلفة' : 'Cost'}</div>
                          <div className="font-mono tabular-nums font-semibold text-[#142D4E]">
                            {ex.costSnapshot.isIncomplete ? t(lang, 'costIncomplete') : formatMoney(ex.costSnapshot.totalActualCost)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#52677D]">{lang === 'ar' ? 'الربح %' : 'Profit %'}</div>
                          <div className="font-mono tabular-nums font-bold text-emerald-700">
                            {ex.costSnapshot.isIncomplete
                              ? '—'
                              : `${formatMoney(ex.costSnapshot.profit)} (${ex.costSnapshot.marginPercent ?? t(lang, 'notCalculable')}%)`}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {bomTemplateId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3">
          <div className="w-full max-w-[min(512px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl border border-[#DCEAF3] bg-white p-5 sm:p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#142D4E]">
              {lang === 'ar' ? 'ربط قائمة المواد المستهلكة بقالب الإجراء' : 'Link Materials List to Procedure Template'}
            </h3>
            <p className="text-xs text-[#52677D]">
              {lang === 'ar'
                ? 'عند اعتماد تنفيذ هذا الإجراء، تُخصم المواد المرتبطة تلقائياً بنظام FEFO مع منع الدفعات المنتهية.'
                : 'Linked materials are automatically consumed via FEFO upon execution approval.'}
            </p>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {bomDraft.map((row, idx) => (
                <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <select
                    value={row.materialId}
                    onChange={(e) =>
                      setBomDraft((prev) => prev.map((r, i) => (i === idx ? { ...r, materialId: e.target.value } : r)))
                    }
                    className="flex-1 min-w-[160px] rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs"
                  >
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {lang === 'ar' ? m.nameAr : m.name} ({m.baseUnitCode})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={row.quantityBase}
                    onChange={(e) =>
                      setBomDraft((prev) => prev.map((r, i) => (i === idx ? { ...r, quantityBase: e.target.value } : r)))
                    }
                    placeholder="1"
                    className="w-20 rounded-lg border border-[#DCEAF3] px-2 py-2 text-xs font-mono text-end"
                  />
                  <button
                    type="button"
                    onClick={() => setBomDraft((prev) => prev.filter((_, i) => i !== idx))}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={materials.length === 0}
              onClick={() =>
                setBomDraft((prev) => [...prev, { materialId: materials[0]?.id ?? '', quantityBase: '1' }])
              }
              className="min-h-[36px] text-xs font-semibold text-[#1686D9] hover:underline disabled:opacity-50"
            >
              + {lang === 'ar' ? 'إضافة مادة' : 'Add Material'}
            </button>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#DCEAF3]">
              <button
                type="button"
                onClick={() => setBomTemplateId(null)}
                className="min-h-[44px] sm:min-h-[38px] rounded-lg border border-[#DCEAF3] px-4 py-2 text-xs font-semibold text-[#52677D]"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveBom()}
                className="min-h-[44px] sm:min-h-[38px] rounded-lg bg-[#1686D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
              >
                {busy ? '...' : t(lang, 'save')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmExec)}
        lang={lang}
        busy={busy}
        title={lang === 'ar' ? 'تأكيد اعتماد الإجراء وخصم المخزون (FEFO)' : 'Confirm Execution Approval & FEFO Deduction'}
        description={
          lang === 'ar'
            ? 'سيؤدي اعتماد الطبيب لهذا الإجراء إلى تثبيت الحالة نهائياً، وخصم المواد الفعلية من أقرب الدفعات صلاحية (FEFO)، وحساب لقطة التكلفة الفعلية (M+L+E+O+D). لا يمكن التراجع عن الخصم إلا بقيد عكسي.'
            : 'Approving this execution locks the clinical execution, deducts actual materials from the earliest-expiring valid lots (FEFO), and captures an immutable M+L+E+O+D cost snapshot.'
        }
        confirmLabel={t(lang, 'approveExecution')}
        onConfirm={handleApproveExecution}
        onCancel={() => setConfirmExec(null)}
      />

      {reverseExecTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3">
          <form
            onSubmit={handleReverseExecution}
            className="w-full max-w-[min(448px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl border border-[#DCEAF3] bg-white p-5 sm:p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-[#142D4E]">{t(lang, 'reverseExecution')}</h3>
                <p className="text-xs text-[#52677D] mt-1 leading-relaxed">
                  {lang === 'ar'
                    ? 'سيتم عكس حالة التنفيذ بقيد مخزني عكسي (reversal) وإعادة الكميات إلى الدفعات الأصلية مع توثيق السبب في سجل التدقيق. الإجراءات المفوترة محمية من العكس.'
                    : 'Creates reversal stock movements returning consumed quantities to original lots and records an audit log entry. Invoiced executions are blocked.'}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142D4E] mb-1">
                {t(lang, 'reversalReason')}
              </label>
              <textarea
                rows={3}
                required
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب سبب العكس السريري أو الإداري...' : 'Enter mandatory reversal reason...'}
                className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setReverseExecTarget(null)}
                className="min-h-[44px] sm:min-h-[38px] rounded-lg border border-[#DCEAF3] bg-white px-4 py-2 text-xs font-semibold text-[#52677D] hover:bg-[#F1F8FC]"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="submit"
                disabled={busy || !reverseReason.trim()}
                className="min-h-[44px] sm:min-h-[38px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? '...' : t(lang, 'reverseExecution')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
