import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock } from 'lucide-react';
import type {
  Lang,
  ProcedureExecution,
  ProcedureTemplate,
  ToothFinding,
  ToothHistoryEvent,
  TreatmentPlanItem,
} from '../types/clinic.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { formatStatusLabel } from '../i18n/statusLabels.ts';
import {
  computeToothMetrics,
  DENTAL_CONDITION_MAP,
  DENTAL_CONDITIONS,
  DENTAL_SURFACES,
  getDefaultDentitionForDob,
  PERMANENT_LOWER,
  PERMANENT_UPPER,
  PRIMARY_LOWER,
  PRIMARY_UPPER,
} from '../lib/dentalConditions.ts';

interface OdontogramProps {
  lang: Lang;
  patientId?: string;
  patientDob?: string | null;
  findings: ToothFinding[];
  plannedItems?: TreatmentPlanItem[];
  executions?: ProcedureExecution[];
  historyEvents?: ToothHistoryEvent[];
  templates?: ProcedureTemplate[];
  selectedTooth?: string;
  onSelectTooth?: (toothNumber: string) => void;
  defaultDentition?: 'permanent' | 'primary';
  onDentitionChange?: (dentition: 'permanent' | 'primary') => void;
  onSaveTooth: (payload: {
    toothNumber: string;
    condition: string;
    surfaces: string[];
    notes: string;
    dentitionType: 'permanent' | 'primary';
  }) => Promise<void>;
}

export function Odontogram({
  lang,
  patientId,
  patientDob,
  findings,
  plannedItems = [],
  executions = [],
  historyEvents = [],
  templates = [],
  selectedTooth: controlledTooth,
  onSelectTooth,
  defaultDentition,
  onDentitionChange,
  onSaveTooth,
}: OdontogramProps) {
  const resolvedDefaultDentition = defaultDentition ?? getDefaultDentitionForDob(patientDob);
  const [dentition, setDentition] = useState<'permanent' | 'primary'>(resolvedDefaultDentition);
  const defaultToothForDentition = (d: 'permanent' | 'primary') => (d === 'primary' ? '55' : '16');

  const [internalSelectedTooth, setInternalSelectedTooth] = useState<string>(
    controlledTooth || defaultToothForDentition(resolvedDefaultDentition),
  );
  const selectedTooth = controlledTooth ?? internalSelectedTooth;

  const existing = findings.find((f) => f.toothNumber === selectedTooth);
  const [condition, setCondition] = useState<string>(existing?.condition ?? 'healthy');
  const [surfaces, setSurfaces] = useState<string[]>(existing?.surfaces ?? []);
  const [notes, setNotes] = useState<string>(existing?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const toothMetrics = useMemo(
    () => computeToothMetrics(executions, plannedItems, historyEvents),
    [executions, plannedItems, historyEvents],
  );

  // Reset transient tooth selection and dentition when switching patients
  useEffect(() => {
    const nextDent = defaultDentition ?? getDefaultDentitionForDob(patientDob);
    setDentition(nextDent);
    const nextTooth = controlledTooth || defaultToothForDentition(nextDent);
    if (!controlledTooth) {
      setInternalSelectedTooth(nextTooth);
    }
    const f = findings.find((x) => x.toothNumber === nextTooth);
    setCondition(f?.condition ?? 'healthy');
    setSurfaces(f?.surfaces ?? []);
    setNotes(f?.notes ?? '');
  }, [patientId, patientDob]);

  // Keep selected tooth editor aligned when findings or selection change
  useEffect(() => {
    const f = findings.find((x) => x.toothNumber === selectedTooth);
    setCondition(f?.condition ?? 'healthy');
    setSurfaces(f?.surfaces ?? []);
    setNotes(f?.notes ?? '');
  }, [findings, selectedTooth]);

  const selectTooth = (toothNum: string) => {
    if (onSelectTooth) {
      onSelectTooth(toothNum);
    } else {
      setInternalSelectedTooth(toothNum);
    }
    const f = findings.find((x) => x.toothNumber === toothNum);
    setCondition(f?.condition ?? 'healthy');
    setSurfaces(f?.surfaces ?? []);
    setNotes(f?.notes ?? '');
  };

  const handleDentitionToggle = (next: 'permanent' | 'primary') => {
    setDentition(next);
    onDentitionChange?.(next);
    selectTooth(defaultToothForDentition(next));
  };

  const toggleSurface = (s: string) => {
    setSurfaces((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveTooth({
        toothNumber: selectedTooth,
        condition,
        surfaces,
        notes,
        dentitionType: dentition,
      });
    } finally {
      setSaving(false);
    }
  };

  const getTemplateName = (id: string) => {
    const tpl = templates.find((x) => x.id === id);
    return tpl ? (lang === 'ar' ? tpl.nameAr : tpl.name) : id.slice(0, 8);
  };

  const upper = dentition === 'permanent' ? PERMANENT_UPPER : PRIMARY_UPPER;
  const lower = dentition === 'permanent' ? PERMANENT_LOWER : PRIMARY_LOWER;

  const selectedPlans = plannedItems.filter((p) => p.toothNumber === selectedTooth);
  const selectedExecs = executions.filter((e) => e.toothNumber === selectedTooth && e.status !== 'reversed');
  const selectedMetric = toothMetrics.get(selectedTooth);

  const renderArchRow = (teeth: readonly string[]) => (
    <div dir="ltr" className="overflow-x-auto pb-2 -mx-1 px-1">
      <div
        className={`grid gap-1.5 ${
          dentition === 'permanent' ? 'min-w-[760px] grid-cols-16' : 'min-w-[480px] grid-cols-10'
        }`}
      >
        {teeth.map((num) => {
          const f = findings.find((x) => x.toothNumber === num);
          const condObj = DENTAL_CONDITION_MAP.get(f?.condition ?? 'healthy') ?? DENTAL_CONDITIONS[0];
          const metric = toothMetrics.get(num);
          const plannedCount = plannedItems.filter((p) => p.toothNumber === num && p.status === 'planned').length;
          const completedCount = executions.filter(
            (e) => e.toothNumber === num && (e.status === 'approved' || e.status === 'invoiced'),
          ).length;
          const isSelected = selectedTooth === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => selectTooth(num)}
              className={`relative flex min-w-[44px] min-h-[62px] flex-col items-center justify-between rounded-lg border p-1.5 transition-all ${condObj.fill} ${
                isSelected
                  ? 'ring-2 ring-[#1686D9] border-[#1686D9]'
                  : plannedCount > 0 && completedCount === 0
                    ? 'border-dashed border-[#35B6D2]'
                    : 'hover:border-[#1686D9]/60'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-0.5">
                <span className="font-mono text-[11px] font-semibold tabular-nums">{num}</span>
                <span className="flex items-center gap-0.5">
                  {plannedCount > 0 && (
                    <Clock
                      className="h-2.5 w-2.5 text-[#35B6D2]"
                      aria-label={t(lang, 'toothStatusPlanned')}
                    />
                  )}
                  {completedCount > 0 && (
                    <CheckCircle2
                      className="h-2.5 w-2.5 text-[#16A34A]"
                      aria-label={t(lang, 'toothStatusCompleted')}
                    />
                  )}
                </span>
              </div>
              <svg viewBox="0 0 24 24" className="h-5 w-5 my-0.5 opacity-80" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M7 5c1.5-1.5 3.5-1 5 0 1.5-1 3.5-1.5 5 0 1.8 1.8 1.5 5 .5 8-.6 1.8-1 4.5-1.8 6-.5.9-1.5.5-2-1.5-.4-1.5-1-2.5-1.7-2.5s-1.3 1-1.7 2.5c-.5 2-1.5 2.4-2 1.5-.8-1.5-1.2-4.2-1.8-6-1-3-1.3-6.2.5-8z" />
              </svg>
              <span className="text-[10px] truncate max-w-full">
                {f && f.condition !== 'healthy'
                  ? (lang === 'ar' ? condObj.ar : condObj.en)
                  : metric && metric.count > 0
                    ? `${metric.count} ${lang === 'ar' ? 'إجراء' : 'proc.'}`
                    : '—'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#142D4E]">{t(lang, 'odontogramTitle')}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-4 text-[11px] text-[#52677D]">
            <span>{lang === 'ar' ? 'الحالة المسجلة باللون' : 'Color = Existing finding'}</span>
            <span className="inline-flex items-center gap-1 text-[#0E7490] font-medium">
              <Clock className="h-3 w-3 text-[#35B6D2]" />
              {t(lang, 'toothStatusPlanned')}
            </span>
            <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
              <CheckCircle2 className="h-3 w-3 text-[#16A34A]" />
              {t(lang, 'toothStatusCompleted')}
            </span>
          </div>
        </div>

        <div className="flex max-w-full overflow-x-auto items-center gap-1 p-1 bg-[#F1F8FC] border border-[#DCEAF3] rounded-lg">
          <button
            type="button"
            onClick={() => handleDentitionToggle('permanent')}
            className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              dentition === 'permanent' ? 'bg-white text-[#142D4E] shadow-xs border border-[#DCEAF3]' : 'text-[#52677D]'
            }`}
          >
            {t(lang, 'permanentTeeth')}
          </button>
          <button
            type="button"
            onClick={() => handleDentitionToggle('primary')}
            className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              dentition === 'primary' ? 'bg-white text-[#142D4E] shadow-xs border border-[#DCEAF3]' : 'text-[#52677D]'
            }`}
          >
            {t(lang, 'primaryTeeth')}
          </button>
        </div>
      </div>

      {/* Unified Condition Legend */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCEAF3] bg-white px-3 py-2 text-[11px]">
        {DENTAL_CONDITIONS.map((c) => (
          <div key={c.code} className="inline-flex items-center gap-1.5 text-[#52677D]">
            <span className="h-2.5 w-2.5 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
            <span>{lang === 'ar' ? c.ar : c.en}</span>
          </div>
        ))}
      </div>

      {/* Upper & Lower Dental Arches */}
      <div className="rounded-xl border border-[#DCEAF3] dark:border-slate-800 bg-[#F1F8FC]/60 dark:bg-slate-900 p-3 sm:p-4 space-y-3">
        <div className="md:hidden text-[11px] text-[#52677D] dark:text-slate-400 text-center">
          {lang === 'ar' ? 'اسحب أفقياً لعرض كامل القوس السني' : 'Swipe horizontally to view full dental arch'}
        </div>
        <div className="text-[11px] font-semibold text-[#142D4E] dark:text-slate-200 text-center">
          {lang === 'ar' ? 'الفك العلوي (يمين ← يسار)' : 'Maxillary Arch (Upper)'}
        </div>
        {renderArchRow(upper)}
        <div className="border-t border-dashed border-[#DCEAF3] dark:border-slate-700 my-1" />
        {renderArchRow(lower)}
        <div className="text-[11px] font-semibold text-[#142D4E] dark:text-slate-200 text-center">
          {lang === 'ar' ? 'الفك السفلي (يمين ← يسار)' : 'Mandibular Arch (Lower)'}
        </div>
      </div>

      {/* Selected Tooth Editor */}
      <div className="rounded-xl border border-[#DCEAF3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#142D4E]">
              {lang === 'ar' ? 'السن المحدد:' : 'Selected Tooth:'}
            </span>
            <span className="font-mono text-sm font-bold text-[#1686D9]">#{selectedTooth}</span>
            <span className="rounded-md bg-[#F1F8FC] px-2 py-0.5 font-mono text-[11px] text-[#52677D] tabular-nums">
              {selectedMetric?.count ?? 0} {lang === 'ar' ? 'إجراء' : 'proc.'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1686D9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? '...' : t(lang, 'save')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-[#52677D] mb-1.5">
              {lang === 'ar' ? 'الحالة السريرية' : 'Condition'}
            </label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm text-[#142D4E]"
            >
              {DENTAL_CONDITIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {lang === 'ar' ? c.ar : c.en}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-[#52677D] mb-1.5">
              {lang === 'ar' ? 'الأسطح السنية' : 'Surfaces'}
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {DENTAL_SURFACES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSurface(s)}
                  className={`min-h-[44px] min-w-[44px] sm:h-9 sm:w-9 sm:min-h-0 sm:min-w-0 rounded-lg border font-mono text-xs font-semibold transition-colors ${
                    surfaces.includes(s)
                      ? 'bg-[#1686D9] border-[#1686D9] text-white'
                      : 'bg-white border-[#DCEAF3] text-[#142D4E] hover:bg-[#EBF6FD]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52677D] mb-1.5">
              {lang === 'ar' ? 'ملاحظات السن' : 'Tooth Notes'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'وصف الحالة...' : 'Clinical observation...'}
              className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-sm text-[#142D4E]"
            />
          </div>
        </div>

        {/* Linked Treatment Plans & Completed Procedures on Selected Tooth */}
        {(selectedPlans.length > 0 || selectedExecs.length > 0) && (
          <div className="pt-3 border-t border-[#DCEAF3] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <div className="font-semibold text-[#142D4E] mb-1.5 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#35B6D2]" />
                <span>{t(lang, 'toothStatusPlanned')}</span>
              </div>
              {selectedPlans.length === 0 ? (
                <div className="text-[#52677D]">—</div>
              ) : (
                <div className="space-y-1">
                  {selectedPlans.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded bg-[#F1F8FC] px-2.5 py-1.5">
                      <span className="font-medium text-[#142D4E]">{getTemplateName(p.templateId)}</span>
                      <span className="font-mono tabular-nums text-[#52677D]">
                        {formatMoney(p.estimatedUnitPrice, p.currencyCode)} · {formatStatusLabel(p.status, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="font-semibold text-[#142D4E] mb-1.5 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>{t(lang, 'toothStatusCompleted')}</span>
              </div>
              {selectedExecs.length === 0 ? (
                <div className="text-[#52677D]">—</div>
              ) : (
                <div className="space-y-1">
                  {selectedExecs.map((e) => (
                    <div key={e.id} className="flex items-center justify-between rounded bg-[#F1F8FC] px-2.5 py-1.5">
                      <span className="font-medium text-[#142D4E]">{getTemplateName(e.templateId)}</span>
                      <span className="font-mono tabular-nums text-[#16A34A]">
                        {formatMoney(e.agreedPrice, e.currencyCode)} · {formatStatusLabel(e.status, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
