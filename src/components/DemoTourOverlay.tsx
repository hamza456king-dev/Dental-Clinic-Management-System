import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Compass, RotateCcw, X } from 'lucide-react';
import type { Lang, NavTab } from '../types/clinic.ts';

export interface TourStep {
  id: string;
  targetTourId: string;
  tab: NavTab;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export const DEMO_TOUR_STEPS: TourStep[] = [
  {
    id: 'step-1',
    targetTourId: 'nav-dashboard',
    tab: 'dashboard',
    titleAr: '1. لوحة اليوم (Dashboard)',
    titleEn: '1. Daily Dashboard',
    descAr: 'ملخص فوري للإنتاج السريري، التحصيل الفعلي، الذمم، المصروفات، وتنبيهات المخزون للعيادة التجريبية.',
    descEn: 'Live overview of clinical production, collections, receivables, expenses, and stock alerts.',
  },
  {
    id: 'step-2',
    targetTourId: 'demo-quick-action',
    tab: 'patients',
    titleAr: '2. إضافة مريض تجريبي',
    titleEn: '2. Add Synthetic Patient',
    descAr: 'استخدم زر «إجراء تجريبي سريع» لإضافة مريض جديد داخل بيئة العرض المعزولة وملاحظة تحديث القوائم فوراً.',
    descEn: 'Use Quick Demo Action to add a synthetic patient inside the isolated sandbox.',
  },
  {
    id: 'step-3',
    targetTourId: 'nav-patients',
    tab: 'patients',
    titleAr: '3. الملف الطبي والبيانات الأساسية',
    titleEn: '3. Patient Medical File',
    descAr: 'يعرض قائمة المرضى الاصطناعيين مع رقم الملف والطبيب المسؤول وتنبيهات الحساسية والأمراض المزمنة.',
    descEn: 'Inspect synthetic patients, file numbers, assigned dentist, and allergy/chronic condition flags.',
  },
  {
    id: 'step-4',
    targetTourId: 'nav-appointments',
    tab: 'appointments',
    titleAr: '4. جدولة المواعيد ومنع التعارض',
    titleEn: '4. Conflict-Free Appointments',
    descAr: 'توزيع المواعيد على الكراسي والأطباء مع تتبع حالات الوصول والزيارة دون إرسال رسائل واتساب خارجية.',
    descEn: 'Chair and dentist scheduling with zero external WhatsApp/SMS notifications in demo mode.',
  },
  {
    id: 'step-5',
    targetTourId: 'demo-odontogram-note',
    tab: 'patients',
    titleAr: '5. المخطط السني (FDI Odontogram)',
    titleEn: '5. FDI Odontogram',
    descAr: 'في النظام الحقيقي يربط المخطط السني التفاعلي رقم السن بكل تشخيص وخطة علاج وتنفيذ معتمد.',
    descEn: 'Maps FDI tooth numbers directly to findings, treatment plans, and approved executions.',
  },
  {
    id: 'step-6',
    targetTourId: 'nav-clinical',
    tab: 'clinical',
    titleAr: '6. خطة العلاج (تقدير فقط)',
    titleEn: '6. Treatment Plan (Estimate Only)',
    descAr: 'لاحظ أن بنود خطط العلاج تعطي تكلفة تقديرية فقط ولا تُحتسب في الأرشيف ولا تخصم من المخزون.',
    descEn: 'Treatment plan items are strictly estimates — excluded from archive counts and stock deductions.',
  },
  {
    id: 'step-7',
    targetTourId: 'demo-quick-action',
    tab: 'clinical',
    titleAr: '7. تنفيذ الإجراء واعتماده',
    titleEn: '7. Procedure Execution & Approval',
    descAr: 'جرّب تنفيذ إجراء تجريبي معتمد من «إجراء تجريبي سريع» لتفعيل الخصم المخزني والفاتورة والتحديث المباشر.',
    descEn: 'Trigger a live demo execution approval via Quick Demo Action to see cascading updates.',
  },
  {
    id: 'step-8',
    targetTourId: 'nav-inventory',
    tab: 'inventory',
    titleAr: '8. استهلاك المخزون بنظام FEFO',
    titleEn: '8. FEFO Inventory Consumption',
    descAr: 'يتم السحب تلقائياً من الدفعة الصالحة الأقرب انتهاءً مع استبعاد الدفعات المنتهية الصلاحية.',
    descEn: 'Deducts from the earliest valid expiring lot while blocking expired batches.',
  },
  {
    id: 'step-9',
    targetTourId: 'nav-reports',
    tab: 'reports',
    titleAr: '9. التكلفة الفعلية (M+L+E+O+D)',
    titleEn: '9. Actual Procedure Cost',
    descAr: 'تُسجَّل لقطة تكلفة تاريخية تشمل المواد والعمالة والمختبر الخارجي والمصاريف التشغيلية.',
    descEn: 'Immutable CostSnapshot locks materials, labor, external lab, and overhead.',
  },
  {
    id: 'step-10',
    targetTourId: 'nav-finance',
    tab: 'finance',
    titleAr: '10. إصدار الفواتير متعددة العملات',
    titleEn: '10. Multi-Currency Invoices',
    descAr: 'فواتير مربوطة بالإجراءات المعتمدة مع حفظ لقطة سعر الصرف التاريخية USD / SYP.',
    descEn: 'Invoices anchor to approved executions with immutable historical FX snapshots.',
  },
  {
    id: 'step-11',
    targetTourId: 'nav-finance',
    tab: 'finance',
    titleAr: '11. تسجيل الدفعات والصناديق',
    titleEn: '11. Payments & Cash Accounts',
    descAr: 'متابعة أرصدة الصناديق المنفصلة لكل عملة (USD وSYP) والذمم المتبقية بدقة.',
    descEn: 'Track separate USD and SYP cash accounts alongside remaining receivables.',
  },
  {
    id: 'step-12',
    targetTourId: 'nav-archive',
    tab: 'archive',
    titleAr: '12. الأرشيف والتحليلات العلاجية',
    titleEn: '12. Archive & Treatment Analytics',
    descAr: 'شاهد تكرار أنواع العلاج شهرياً، والفرق بين الإجراءات والزيارات والمرضى، والتصدير إلى CSV / PDF.',
    descEn: 'Explore monthly treatment frequency, distinct visits vs procedures, and CSV / PDF export.',
  },
  {
    id: 'step-13',
    targetTourId: 'demo-reset-btn',
    tab: 'reports',
    titleAr: '13. التقارير وإعادة ضبط التجربة',
    titleEn: '13. Financial Reports & Reset',
    descAr: 'في أي لحظة يمكنك الضغط على «إعادة ضبط التجربة» لإرجاع البيانات الاصطناعية لحالتها الأصلية دون المساس بالعيادة الحقيقية.',
    descEn: 'Reset the sandbox anytime back to its clean initial state with zero effect on real clinics.',
  },
];

interface DemoTourOverlayProps {
  lang: Lang;
  stepIndex: number;
  open: boolean;
  onChangeStep: (index: number) => void;
  onClose: () => void;
  onSelectTab: (tab: NavTab) => void;
}

export function DemoTourOverlay({
  lang,
  stepIndex,
  open,
  onChangeStep,
  onClose,
  onSelectTab,
}: DemoTourOverlayProps) {
  const step = DEMO_TOUR_STEPS[stepIndex] ?? DEMO_TOUR_STEPS[0];

  useEffect(() => {
    if (!open || !step) return;
    onSelectTab(step.tab);
    const el = document.querySelector(`[data-tour-id="${step.targetTourId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      el.classList.add('ring-2', 'ring-[#35B6D2]', 'ring-offset-2');
      return () => {
        el.classList.remove('ring-2', 'ring-[#35B6D2]', 'ring-offset-2');
      };
    }
    return undefined;
  }, [open, step, onSelectTab]);

  if (!open || !step) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === DEMO_TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-label={lang === 'ar' ? 'الجولة التفاعلية' : 'Guided Tour'}
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-5 sm:bottom-5 z-50 sm:w-[390px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#35B6D2]/60 bg-white shadow-[0_20px_50px_-15px_rgba(20,45,78,0.35)] p-4 sm:p-5 print:hidden"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1686D9]">
          <Compass className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">
            {lang === 'ar'
              ? `خطوة ${stepIndex + 1} من ${DEMO_TOUR_STEPS.length}`
              : `Step ${stepIndex + 1} of ${DEMO_TOUR_STEPS.length}`}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'ar' ? 'إغلاق الجولة' : 'Close tour'}
          className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-[#6D8295] hover:bg-[#F1F8FC] hover:text-[#142D4E]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="mt-2.5 h-1.5 rounded-full bg-[#EBF6FD] overflow-hidden">
        <div
          className="h-full bg-[#1686D9] transition-all duration-300"
          style={{ width: `${((stepIndex + 1) / DEMO_TOUR_STEPS.length) * 100}%` }}
        />
      </div>

      <h3 className="mt-3 text-sm font-bold text-[#142D4E]">
        {lang === 'ar' ? step.titleAr : step.titleEn}
      </h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[#52677D]">
        {lang === 'ar' ? step.descAr : step.descEn}
      </p>

      <div className="mt-4 pt-3 border-t border-[#DCEAF3] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChangeStep(0)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6D8295] hover:text-[#142D4E]"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{lang === 'ar' ? 'البداية' : 'Restart'}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onChangeStep(Math.max(0, stepIndex - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCEAF3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC] disabled:opacity-40"
          >
            {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            <span>{lang === 'ar' ? 'السابق' : 'Prev'}</span>
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#20A67A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#198E67]"
            >
              {lang === 'ar' ? 'إنهاء الجولة' : 'Finish'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeStep(Math.min(DEMO_TOUR_STEPS.length - 1, stepIndex + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1686D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8]"
            >
              <span>{lang === 'ar' ? 'التالي' : 'Next'}</span>
              {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
