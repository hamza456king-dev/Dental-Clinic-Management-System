import { useRef, useState } from 'react';
import { Banknote, CheckCircle2, ClipboardList, FilePlus2, Info, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { cmpDec, divDec, formatDecimalString, subDec } from '../lib/decimal.ts';
import type {
  CashAccount,
  CashShiftClosing,
  ExchangeRate,
  Expense,
  Lang,
  Patient,
  PatientInvoice,
  Payment,
  ProcedureExecution,
} from '../types/clinic.ts';
import { formatMoney, t } from '../i18n/translations.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface FinanceFxViewProps {
  lang: Lang;
  patients: Patient[];
  executions: ProcedureExecution[];
  invoices: PatientInvoice[];
  payments: Payment[];
  expenses: Expense[];
  cashAccounts: CashAccount[];
  cashClosings: CashShiftClosing[];
  exchangeRates: ExchangeRate[];
  onRefresh: () => Promise<void>;
}

export function FinanceFxView({
  lang,
  patients,
  executions,
  invoices,
  payments,
  expenses,
  cashAccounts,
  cashClosings,
  exchangeRates,
  onRefresh,
}: FinanceFxViewProps) {
  const approvedUnbilled = executions.filter((e) => e.status === 'approved');
  const activeUsdSypRate = exchangeRates.find(
    (r) => r.fromCurrency === 'USD' && r.toCurrency === 'SYP' && r.isActive,
  )?.rate;

  // Payment form: Single vs Multi-Currency Split mode
  const [payMode, setPayMode] = useState<'single' | 'multi'>('single');
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payCashAccountId, setPayCashAccountId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [splitLegs, setSplitLegs] = useState<Array<{ cashAccountId: string; amount: string }>>([
    { cashAccountId: '', amount: '' },
    { cashAccountId: '', amount: '' },
  ]);

  // Daily Cash Shift Closing form
  const [closeAccountId, setCloseAccountId] = useState('');
  const [closeDate, setCloseDate] = useState(new Date().toISOString().slice(0, 10));
  const [actualCountedCash, setActualCountedCash] = useState('');
  const [varianceReason, setVarianceReason] = useState('');

  // Expense form
  const [expCategory, setExpCategory] = useState('utilities');
  const [expDesc, setExpDesc] = useState('');
  const [expAccountId, setExpAccountId] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Credit Note / Refund
  const [adjInvoiceId, setAdjInvoiceId] = useState('');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // FX Rate updater
  const [sypPerUsd, setSypPerUsd] = useState('');

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    desc: string;
    run: () => Promise<void>;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const pendingIdempotencyKeysRef = useRef<Map<string, string>>(new Map());
  const inFlightRef = useRef(false);

  const createClientIdempotencyKey = (prefix: string): string => {
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    return `${prefix}-${id}`;
  };

  const getOrCreateActionKey = (prefix: string, actionSignature: string): string => {
    const existing = pendingIdempotencyKeysRef.current.get(actionSignature);
    if (existing) return existing;
    const created = createClientIdempotencyKey(prefix);
    pendingIdempotencyKeysRef.current.set(actionSignature, created);
    return created;
  };

  const clearActionKey = (actionSignature: string): void => {
    pendingIdempotencyKeysRef.current.delete(actionSignature);
  };

  const effectivePayInvoiceId =
    payInvoiceId && invoices.some((i) => i.id === payInvoiceId)
      ? payInvoiceId
      : (invoices.find((i) => cmpDec(i.balanceDue, '0') > 0)?.id ?? invoices[0]?.id ?? '');
  const effectivePayCashAccountId =
    payCashAccountId && cashAccounts.some((c) => c.id === payCashAccountId)
      ? payCashAccountId
      : (cashAccounts[0]?.id ?? '');
  const effectiveCloseAccountId =
    closeAccountId && cashAccounts.some((c) => c.id === closeAccountId)
      ? closeAccountId
      : (cashAccounts[0]?.id ?? '');
  const effectiveExpAccountId =
    expAccountId && cashAccounts.some((c) => c.id === expAccountId)
      ? expAccountId
      : (cashAccounts[0]?.id ?? '');
  const effectiveAdjInvoiceId =
    adjInvoiceId && invoices.some((i) => i.id === adjInvoiceId) ? adjInvoiceId : (invoices[0]?.id ?? '');

  const selectedCloseAccount = cashAccounts.find((c) => c.id === effectiveCloseAccountId) ?? null;

  let previewVariance: string | null = null;
  if (selectedCloseAccount && actualCountedCash.trim()) {
    try {
      previewVariance = subDec(actualCountedCash.trim(), selectedCloseAccount.currentBalance, 4);
    } catch {
      previewVariance = null;
    }
  }
  const hasNonZeroVariance = previewVariance !== null && cmpDec(previewVariance, '0') !== 0;

  const getPatientName = (id: string) => {
    const p = patients.find((x) => x.id === id);
    return p ? (lang === 'ar' ? p.fullNameAr : p.fullName) : '—';
  };
  const getAccountLabel = (id: string) => {
    const a = cashAccounts.find((x) => x.id === id);
    return a ? `${lang === 'ar' ? a.nameAr : a.name} (${a.currencyCode})` : id;
  };

  const runConfirmed = async () => {
    if (!confirmAction || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setMsg(null);
    try {
      await confirmAction.run();
      await onRefresh();
    } finally {
      inFlightRef.current = false;
      setBusy(false);
      setConfirmAction(null);
    }
  };

  const handleIssueInvoiceForExec = (exec: ProcedureExecution) => {
    setConfirmAction({
      title: lang === 'ar' ? 'تأكيد إصدار فاتورة للمريض' : 'Issue Patient Invoice',
      desc:
        lang === 'ar'
          ? `سيتم إصدار فاتورة معتمدة للإجراء بقيمة ${formatMoney(exec.agreedPrice, exec.currencyCode)} مع حفظ لقطة سعر الصرف التاريخية.`
          : `Issue invoice for ${formatMoney(exec.agreedPrice, exec.currencyCode)} with immutable FX snapshot.`,
      run: async () => {
        const res = await authFetch('/api/v1/invoices', {
          method: 'POST',
          body: JSON.stringify({
            patientId: exec.patientId,
            executionIds: [exec.id],
            currencyCode: exec.currencyCode,
          }),
        });
        const d = await res.json();
        if (!res.ok) setMsg({ type: 'err', text: d.error });
        else setMsg({ type: 'ok', text: lang === 'ar' ? `تم إصدار الفاتورة ${d.invoice.invoiceNumber}` : `Issued ${d.invoice.invoiceNumber}` });
      },
    });
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectivePayInvoiceId) return;

    if (payMode === 'single') {
      if (!effectivePayCashAccountId || !payAmount.trim()) return;
      const payload = {
        invoiceId: effectivePayInvoiceId,
        cashAccountId: effectivePayCashAccountId,
        amount: payAmount.trim(),
        referenceNote: payNote.trim(),
      };
      const actionSig = `POST:/api/v1/payments:${JSON.stringify(payload)}`;
      const idemKey = getOrCreateActionKey('pay', actionSig);
      setConfirmAction({
        title: lang === 'ar' ? 'تأكيد تحصيل الدفعة النقدية' : 'Confirm Payment Collection',
        desc:
          lang === 'ar'
            ? `سيتم قيد دفعة بمبلغ ${payAmount.trim()} في الصندوق المحدد وتحديث رصيد الذمم فوراً.`
            : `Record payment of ${payAmount.trim()} into selected cash account.`,
        run: async () => {
          const res = await authFetch('/api/v1/payments', {
            method: 'POST',
            headers: { 'Idempotency-Key': idemKey },
            body: JSON.stringify(payload),
          });
          const d = await res.json();
          if (!res.ok) setMsg({ type: 'err', text: d.error });
          else {
            clearActionKey(actionSig);
            setPayAmount('');
            setPayNote('');
            setMsg({
              type: 'ok',
              text:
                lang === 'ar'
                  ? `تم تسجيل الدفعة بنجاح. الرصيد المتبقي: ${formatMoney(d.invoice.balanceDue, d.invoice.currencyCode)}`
                  : `Payment recorded. Remaining balance: ${formatMoney(d.invoice.balanceDue, d.invoice.currencyCode)}`,
            });
          }
        },
      });
    } else {
      const preparedLegs = splitLegs
        .map((leg, idx) => ({
          cashAccountId: leg.cashAccountId || cashAccounts[idx % cashAccounts.length]?.id || '',
          amount: leg.amount.trim(),
          referenceNote: payNote.trim() || undefined,
        }))
        .filter((leg) => leg.cashAccountId && leg.amount);

      if (preparedLegs.length === 0) return;
      const payload = {
        invoiceId: effectivePayInvoiceId,
        legs: preparedLegs,
      };
      const actionSig = `POST:/api/v1/payments/multi:${JSON.stringify(payload)}`;
      const idemKey = getOrCreateActionKey('mpay', actionSig);
      setConfirmAction({
        title: lang === 'ar' ? 'تأكيد الدفع المختلط متعدد العملات' : 'Confirm Mixed Multi-Currency Payment',
        desc:
          lang === 'ar'
            ? `سيتم قيد ${preparedLegs.length} دفعات متزامنة إلى الصناديق المحددة وتحويل قيمتها وفق لقطة سعر الصرف التاريخية.`
            : `Post ${preparedLegs.length} atomic cash legs using locked FX snapshots.`,
        run: async () => {
          const res = await authFetch('/api/v1/payments/multi', {
            method: 'POST',
            headers: { 'Idempotency-Key': idemKey },
            body: JSON.stringify(payload),
          });
          const d = await res.json();
          if (!res.ok) setMsg({ type: 'err', text: d.error });
          else {
            clearActionKey(actionSig);
            setSplitLegs([
              { cashAccountId: cashAccounts[0]?.id ?? '', amount: '' },
              { cashAccountId: cashAccounts[1]?.id ?? cashAccounts[0]?.id ?? '', amount: '' },
            ]);
            setPayNote('');
            setMsg({
              type: 'ok',
              text:
                lang === 'ar'
                  ? `تم تحصيل الدفعة المختلطة بنجاح. المتبقي: ${formatMoney(d.invoice.balanceDue, d.invoice.currencyCode)}`
                  : `Split payment recorded. Remaining balance: ${formatMoney(d.invoice.balanceDue, d.invoice.currencyCode)}`,
            });
          }
        },
      });
    }
  };

  const handleSubmitClosing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveCloseAccountId || !actualCountedCash.trim()) return;
    if (hasNonZeroVariance && !varianceReason.trim()) return;
    setConfirmAction({
      title: lang === 'ar' ? 'تقديم إغلاق الصندوق اليومي' : 'Submit Cash Shift Closing',
      desc:
        lang === 'ar'
          ? `سيتم تسجيل الجرد الفعلي (${actualCountedCash.trim()}) ومقارنته مع النقد المتوقع بالصندوق وإدراج السجل للمراجعة والاعتماد.`
          : `Record counted cash (${actualCountedCash.trim()}) against system expected balance for audit review.`,
      run: async () => {
        const res = await authFetch('/api/v1/cash-closings', {
          method: 'POST',
          body: JSON.stringify({
            cashAccountId: effectiveCloseAccountId,
            closingDate: closeDate,
            actualCountedCash: actualCountedCash.trim(),
            varianceReason: varianceReason.trim() || undefined,
          }),
        });
        const d = await res.json();
        if (!res.ok) setMsg({ type: 'err', text: d.error });
        else {
          setActualCountedCash('');
          setVarianceReason('');
          setMsg({
            type: 'ok',
            text:
              lang === 'ar'
                ? 'تم تقديم إغلاق الوردية بنجاح وبانتظار اعتماد المحاسب/المدير.'
                : 'Shift closing submitted for manager approval.',
          });
        }
      },
    });
  };

  const handleApproveClosing = (closing: CashShiftClosing) => {
    setConfirmAction({
      title: lang === 'ar' ? 'اعتماد إغلاق الوردية' : 'Approve Cash Shift Closing',
      desc:
        lang === 'ar'
          ? `تثبيت واعتماد إغلاق الصندوق لتاريخ ${closing.closingDate} (الفرق المسجل: ${formatMoney(closing.variance, closing.currencyCode)}).`
          : `Lock and approve shift closing for ${closing.closingDate}.`,
      run: async () => {
        const res = await authFetch(`/api/v1/cash-closings/${closing.id}/approve`, {
          method: 'POST',
          body: JSON.stringify({}),
        });
        const d = await res.json();
        if (!res.ok) setMsg({ type: 'err', text: d.error });
        else {
          setMsg({
            type: 'ok',
            text: lang === 'ar' ? 'تم اعتماد إغلاق الصندوق وتوثيقه في سجل التدقيق.' : 'Cash closing approved and logged.',
          });
        }
      },
    });
  };

  const handleCreditNote = () => {
    if (!effectiveAdjInvoiceId || !adjAmount.trim() || !adjReason.trim()) return;
    const payload = {
      invoiceId: effectiveAdjInvoiceId,
      amount: adjAmount.trim(),
      reason: adjReason.trim(),
    };
    const actionSig = `POST:/api/v1/credit-notes:${JSON.stringify(payload)}`;
    const idemKey = getOrCreateActionKey('cn', actionSig);
    setConfirmAction({
      title: lang === 'ar' ? 'إصدار إشعار دائن (تخفيض إيراد)' : 'Issue Credit Note',
      desc: lang === 'ar' ? 'الإشعار الدائن يخفض صافي الإيراد ورصيد الفاتورة دون حركة صندوق نقدي.' : 'Credit notes reduce revenue & balance without cash movement.',
      run: async () => {
        const res = await authFetch('/api/v1/credit-notes', {
          method: 'POST',
          headers: { 'Idempotency-Key': idemKey },
          body: JSON.stringify(payload),
        });
        const d = await res.json();
        if (!res.ok) setMsg({ type: 'err', text: d.error });
        else {
          clearActionKey(actionSig);
          setAdjAmount('');
          setAdjReason('');
          setMsg({ type: 'ok', text: lang === 'ar' ? 'تم إصدار الإشعار الدائن' : 'Credit note issued' });
        }
      },
    });
  };

  const handleRefund = () => {
    if (!effectiveAdjInvoiceId || !effectivePayCashAccountId || !adjAmount.trim() || !adjReason.trim()) return;
    const payload = {
      invoiceId: effectiveAdjInvoiceId,
      cashAccountId: effectivePayCashAccountId,
      amount: adjAmount.trim(),
      reason: adjReason.trim(),
    };
    const actionSig = `POST:/api/v1/refunds:${JSON.stringify(payload)}`;
    const idemKey = getOrCreateActionKey('ref', actionSig);
    setConfirmAction({
      title: lang === 'ar' ? 'تأكيد استرداد نقدي للمريض' : 'Process Cash Refund',
      desc: lang === 'ar' ? 'الاسترداد النقدي يسحب من رصيد الصندوق المحدد ويُفصل محاسبياً عن الإشعار الدائن.' : 'Refund disburses cash from the selected cash box.',
      run: async () => {
        const res = await authFetch('/api/v1/refunds', {
          method: 'POST',
          headers: { 'Idempotency-Key': idemKey },
          body: JSON.stringify(payload),
        });
        const d = await res.json();
        if (!res.ok) setMsg({ type: 'err', text: d.error });
        else {
          clearActionKey(actionSig);
          setAdjAmount('');
          setAdjReason('');
          setMsg({ type: 'ok', text: lang === 'ar' ? 'تم تسجيل الاسترداد النقدي' : 'Cash refund processed' });
        }
      },
    });
  };

  const handleExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim() || !effectiveExpAccountId || !expAmount.trim() || inFlightRef.current) return;
    const payload = {
      category: expCategory,
      description: expDesc.trim(),
      cashAccountId: effectiveExpAccountId,
      amount: expAmount.trim(),
    };
    const actionSig = `POST:/api/v1/expenses:${JSON.stringify(payload)}`;
    const idemKey = getOrCreateActionKey('exp', actionSig);
    inFlightRef.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const res = await authFetch('/api/v1/expenses', {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) setMsg({ type: 'err', text: d.error });
      else {
        clearActionKey(actionSig);
        setExpDesc('');
        setExpAmount('');
        setMsg({ type: 'ok', text: lang === 'ar' ? 'تم قيد المصروف بنجاح' : 'Expense posted' });
        await onRefresh();
      }
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  let fxInputPositive = false;
  let computedInverseRate = '';
  if (sypPerUsd.trim()) {
    try {
      if (cmpDec(sypPerUsd.trim(), '0') > 0) {
        fxInputPositive = true;
        computedInverseRate = divDec('1', sypPerUsd.trim(), 6);
      }
    } catch {
      fxInputPositive = false;
    }
  }

  const handleUpdateFx = () => {
    if (!fxInputPositive || !computedInverseRate) return;
    const rateStr = sypPerUsd.trim();
    setConfirmAction({
      title: lang === 'ar' ? 'تحديث سعر الصرف المستقبلي' : 'Update Future Exchange Rate',
      desc: t(lang, 'fxImmutabilityNote'),
      run: async () => {
        await authFetch('/api/v1/exchange-rates', {
          method: 'POST',
          body: JSON.stringify({ fromCurrency: 'USD', toCurrency: 'SYP', rate: rateStr, source: 'manual_clinic_rate' }),
        });
        await authFetch('/api/v1/exchange-rates', {
          method: 'POST',
          body: JSON.stringify({ fromCurrency: 'SYP', toCurrency: 'USD', rate: computedInverseRate, source: 'manual_clinic_rate' }),
        });
        setSypPerUsd('');
        setMsg({
          type: 'ok',
          text:
            lang === 'ar'
              ? `تم اعتماد سعر الصرف الجديد (1 USD = ${formatDecimalString(rateStr, 0)} SYP) للمعاملات المستقبلية فقط.`
              : `Updated FX rate prospectively (1 USD = ${formatDecimalString(rateStr, 0)} SYP).`,
        });
      },
    });
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className={`rounded-xl border px-4 py-3 text-xs font-medium ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
          {msg.text}
        </div>
      )}

      {/* Cash Accounts & FX Snapshot Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cashAccounts.length === 0 ? (
          <div className="md:col-span-2 rounded-xl border border-[#DCEAF3] bg-white p-5 text-sm text-[#52677D]">
            {lang === 'ar' ? 'لا توجد صناديق نقدية مهيأة بعد.' : 'No cash accounts configured yet.'}
          </div>
        ) : (
          cashAccounts.map((acc) => (
            <div key={acc.id} className="rounded-xl border border-[#DCEAF3] bg-white p-5">
              <div className="text-xs text-[#52677D]">{acc.currencyCode} · {acc.accountType}</div>
              <div className="mt-1 text-sm font-semibold text-[#142D4E]">{lang === 'ar' ? acc.nameAr : acc.name}</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#142D4E]">
                {formatMoney(acc.currentBalance, acc.currencyCode)}
              </div>
            </div>
          ))
        )}

        <div className="rounded-xl border border-[#DCEAF3] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#142D4E]">{t(lang, 'updateFx')}</span>
            <span className="text-xs font-mono text-[#1686D9]">
              {activeUsdSypRate ? `1 USD = ${formatDecimalString(activeUsdSypRate, 0)} SYP` : lang === 'ar' ? 'غير محدد' : 'Not set'}
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={sypPerUsd}
              onChange={(e) => setSypPerUsd(e.target.value)}
              placeholder={activeUsdSypRate || (lang === 'ar' ? 'السعر الجديد (SYP/USD)' : 'New SYP per USD')}
              className="flex-1 rounded-lg border border-[#DCEAF3] px-3 py-1.5 text-sm font-mono tabular-nums"
            />
            <button
              type="button"
              onClick={handleUpdateFx}
              disabled={!fxInputPositive}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D213B] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t(lang, 'save')}</span>
            </button>
          </div>
          <p className="mt-2 text-[11px] text-[#52677D] flex items-start gap-1">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#1686D9]" />
            <span>{t(lang, 'fxImmutabilityNote')}</span>
          </p>
        </div>
      </div>

      {/* Unbilled Approved Executions */}
      {approvedUnbilled.length > 0 && (
        <section className="rounded-xl border border-[#BFE3F8] bg-[#EBF6FD]/50 p-5">
          <h2 className="text-sm font-semibold text-[#142D4E] mb-3 flex items-center gap-2">
            <FilePlus2 className="h-4 w-4 text-[#1686D9]" />
            <span>{lang === 'ar' ? 'إجراءات معتمدة جاهزة للفوترة' : 'Approved Executions Ready for Invoicing'}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {approvedUnbilled.map((ex) => (
              <div key={ex.id} className="rounded-lg border border-[#BFE3F8] bg-white p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#142D4E]">{getPatientName(ex.patientId)}</div>
                  <div className="text-xs text-[#52677D] font-mono">
                    {ex.toothNumber ? `#${ex.toothNumber} · ` : ''}{formatMoney(ex.agreedPrice, ex.currencyCode)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleIssueInvoiceForExec(ex)}
                  className="rounded-lg bg-[#1686D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6EB8] whitespace-nowrap"
                >
                  {t(lang, 'issueInvoice')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Invoices table + Cash Shift Closing History */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DCEAF3]">
              <h2 className="text-base font-semibold text-[#142D4E]">
                {lang === 'ar' ? 'فواتير المرضى والذمم المدينة' : 'Patient Invoices & Receivables'}
              </h2>
            </div>
            {invoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar'
                  ? 'لا توجد فواتير مرضى مصدرة بعد. تصدر الفاتورة بعد اعتماد تنفيذ الإجراء السريري.'
                  : 'No patient invoices issued yet. Invoices are issued from approved clinical executions.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F1F8FC] text-xs text-[#52677D] border-b border-[#DCEAF3]">
                    <tr>
                      <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الفاتورة' : 'Invoice #'}</th>
                      <th className="py-3 px-4 text-start font-medium">{t(lang, 'patient')}</th>
                      <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                      <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'المدفوع' : 'Paid'}</th>
                      <th className="py-3 px-4 text-end font-medium">{lang === 'ar' ? 'المتبقي' : 'Balance'}</th>
                      <th className="py-3 px-4 text-start font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCEAF3]">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F1F8FC]/60">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-[#142D4E]">{inv.invoiceNumber}</td>
                        <td className="py-3 px-4 text-[#142D4E]">{getPatientName(inv.patientId)}</td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums text-[#142D4E]">{formatMoney(inv.totalAmount, inv.currencyCode)}</td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums text-emerald-700">{formatMoney(inv.paidAmount, inv.currencyCode)}</td>
                        <td className="py-3 px-4 text-end font-mono tabular-nums font-bold text-amber-700">{formatMoney(inv.balanceDue, inv.currencyCode)}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#52677D]">{inv.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Daily Cash Shift Closing History */}
          <section className="rounded-xl border border-[#DCEAF3] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DCEAF3] flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#1686D9]" />
              <h2 className="text-base font-semibold text-[#142D4E]">{t(lang, 'closingHistory')}</h2>
            </div>
            {cashClosings.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#52677D]">
                {lang === 'ar' ? 'لا توجد إغلاقات وردية مسجلة بعد.' : 'No shift closings recorded yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F1F8FC] text-[#52677D] border-b border-[#DCEAF3]">
                    <tr>
                      <th className="py-3 px-3 text-start font-medium">{lang === 'ar' ? 'التاريخ / الصندوق' : 'Date / Box'}</th>
                      <th className="py-3 px-3 text-end font-medium">{t(lang, 'expectedCash')}</th>
                      <th className="py-3 px-3 text-end font-medium">{t(lang, 'actualCountedCash')}</th>
                      <th className="py-3 px-3 text-end font-medium">{t(lang, 'variance')}</th>
                      <th className="py-3 px-3 text-start font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCEAF3]">
                    {cashClosings.map((cl) => (
                      <tr key={cl.id} className="hover:bg-[#F1F8FC]/60">
                        <td className="py-3 px-3">
                          <div className="font-mono font-semibold text-[#142D4E]">{cl.closingDate}</div>
                          <div className="text-[#52677D]">{getAccountLabel(cl.cashAccountId)}</div>
                          {cl.varianceReason && <div className="text-amber-700 mt-0.5">{cl.varianceReason}</div>}
                        </td>
                        <td className="py-3 px-3 text-end font-mono tabular-nums text-[#142D4E]">
                          {formatMoney(cl.expectedCash, cl.currencyCode)}
                        </td>
                        <td className="py-3 px-3 text-end font-mono tabular-nums font-semibold text-[#142D4E]">
                          {formatMoney(cl.actualCountedCash, cl.currencyCode)}
                        </td>
                        <td
                          className={`py-3 px-3 text-end font-mono tabular-nums font-bold ${
                            cmpDec(cl.variance, '0') === 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {formatMoney(cl.variance, cl.currencyCode)}
                        </td>
                        <td className="py-3 px-3">
                          {cl.status === 'submitted' ? (
                            <button
                              type="button"
                              onClick={() => handleApproveClosing(cl)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#1686D9] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0F6EB8] whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{t(lang, 'approveClosing')}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{cl.status}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right rail: Single/Multi Payment, Cash Shift Closing, Credit Note / Refund, & Expense controls */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleRecordPayment} className="rounded-xl border border-[#DCEAF3] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#142D4E] flex items-center gap-2">
                <Banknote className="h-4 w-4 text-[#1686D9]" />
                <span>{payMode === 'single' ? t(lang, 'recordPayment') : t(lang, 'splitPayment')}</span>
              </h3>
              <div className="flex items-center gap-1 bg-[#F1F8FC] p-0.5 rounded-lg border border-[#DCEAF3] text-[11px]">
                <button
                  type="button"
                  onClick={() => setPayMode('single')}
                  className={`px-2 py-1 rounded-md font-medium ${payMode === 'single' ? 'bg-white text-[#1686D9] shadow-sm' : 'text-[#52677D]'}`}
                >
                  {lang === 'ar' ? 'صندوق واحد' : 'Single'}
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode('multi')}
                  className={`px-2 py-1 rounded-md font-medium ${payMode === 'multi' ? 'bg-white text-[#1686D9] shadow-sm' : 'text-[#52677D]'}`}
                >
                  {lang === 'ar' ? 'متعدد العملات' : 'Split'}
                </button>
              </div>
            </div>

            <select value={effectivePayInvoiceId} onChange={(e) => setPayInvoiceId(e.target.value)} className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs">
              {invoices.length === 0 ? (
                <option value="">{lang === 'ar' ? 'لا توجد فواتير' : 'No invoices'}</option>
              ) : (
                invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {getPatientName(inv.patientId)} ({lang === 'ar' ? 'متبقي:' : 'Due:'} {formatMoney(inv.balanceDue, inv.currencyCode)})
                  </option>
                ))
              )}
            </select>

            {payMode === 'single' ? (
              <div className="grid grid-cols-2 gap-2">
                <select value={effectivePayCashAccountId} onChange={(e) => setPayCashAccountId(e.target.value)} className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs">
                  {cashAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>{lang === 'ar' ? acc.nameAr : acc.name} ({acc.currencyCode})</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono tabular-nums"
                  placeholder={lang === 'ar' ? 'المبلغ (0.00)' : 'Amount (0.00)'}
                />
              </div>
            ) : (
              <div className="space-y-2">
                {splitLegs.map((leg, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={leg.cashAccountId || cashAccounts[idx % Math.max(1, cashAccounts.length)]?.id || ''}
                      onChange={(e) =>
                        setSplitLegs((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, cashAccountId: e.target.value } : row)),
                        )
                      }
                      className="flex-1 rounded-lg border border-[#DCEAF3] px-2 py-2 text-xs"
                    >
                      {cashAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>{lang === 'ar' ? acc.nameAr : acc.name} ({acc.currencyCode})</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={leg.amount}
                      onChange={(e) =>
                        setSplitLegs((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, amount: e.target.value } : row)),
                        )
                      }
                      placeholder="0.00"
                      className="w-28 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono tabular-nums"
                    />
                    {splitLegs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSplitLegs((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                        aria-label="Remove leg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setSplitLegs((prev) => [...prev, { cashAccountId: cashAccounts[0]?.id ?? '', amount: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1686D9] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t(lang, 'addPaymentLeg')}</span>
                </button>
              </div>
            )}

            <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder={lang === 'ar' ? 'مرجع / ملاحظة الإيصال' : 'Receipt note'} className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs" />
            <button
              type="submit"
              disabled={
                busy ||
                !effectivePayInvoiceId ||
                (payMode === 'single'
                  ? !effectivePayCashAccountId || !payAmount.trim()
                  : !splitLegs.some((l) => l.amount.trim()))
              }
              className="w-full rounded-lg bg-[#1686D9] py-2 text-xs font-semibold text-white hover:bg-[#0F6EB8] disabled:opacity-50"
            >
              {payMode === 'single' ? t(lang, 'recordPayment') : t(lang, 'splitPayment')}
            </button>
          </form>

          {/* Daily Cash Shift Closing Submission */}
          <form onSubmit={handleSubmitClosing} className="rounded-xl border border-[#BFE3F8] bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#142D4E] flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#1686D9]" />
              <span>{t(lang, 'cashShiftClosing')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={effectiveCloseAccountId} onChange={(e) => setCloseAccountId(e.target.value)} className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs">
                {cashAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>{lang === 'ar' ? acc.nameAr : acc.name} ({acc.currencyCode})</option>
                ))}
              </select>
              <input
                type="date"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
                className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
              />
            </div>

            {selectedCloseAccount && (
              <div className="rounded-lg bg-[#F1F8FC] border border-[#DCEAF3] px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-[#52677D]">{t(lang, 'expectedCash')}:</span>
                <span className="font-mono tabular-nums font-bold text-[#142D4E]">
                  {formatMoney(selectedCloseAccount.currentBalance, selectedCloseAccount.currencyCode)}
                </span>
              </div>
            )}

            <input
              type="text"
              required
              value={actualCountedCash}
              onChange={(e) => setActualCountedCash(e.target.value)}
              placeholder={t(lang, 'actualCountedCash')}
              className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs font-mono tabular-nums"
            />

            {previewVariance !== null && selectedCloseAccount && (
              <div className="flex items-center justify-between text-xs px-1">
                <span className="text-[#52677D]">{t(lang, 'variance')}:</span>
                <span className={`font-mono tabular-nums font-bold ${hasNonZeroVariance ? 'text-red-700' : 'text-emerald-700'}`}>
                  {formatMoney(previewVariance, selectedCloseAccount.currencyCode)}
                </span>
              </div>
            )}

            <input
              type="text"
              required={hasNonZeroVariance}
              value={varianceReason}
              onChange={(e) => setVarianceReason(e.target.value)}
              placeholder={t(lang, 'varianceReason')}
              className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs"
            />

            <button
              type="submit"
              disabled={busy || !effectiveCloseAccountId || !actualCountedCash.trim() || (hasNonZeroVariance && !varianceReason.trim())}
              className="w-full rounded-lg bg-[#142D4E] py-2 text-xs font-semibold text-white hover:bg-[#0D213B] disabled:opacity-50"
            >
              {t(lang, 'submitClosing')}
            </button>
          </form>

          <div className="rounded-xl border border-[#DCEAF3] bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#142D4E]">
              {lang === 'ar' ? 'إشعار دائن (إيراد) / استرداد نقدي (صندوق)' : 'Credit Note vs Cash Refund'}
            </h3>
            <select value={effectiveAdjInvoiceId} onChange={(e) => setAdjInvoiceId(e.target.value)} className="w-full rounded-lg border border-[#DCEAF3] px-3 py-2 text-xs">
              {invoices.length === 0 ? (
                <option value="">{lang === 'ar' ? 'لا توجد فواتير' : 'No invoices'}</option>
              ) : (
                invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>{inv.invoiceNumber} — {getPatientName(inv.patientId)}</option>
                ))
              )}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={adjAmount}
                onChange={(e) => setAdjAmount(e.target.value)}
                placeholder={lang === 'ar' ? 'المبلغ (0.00)' : 'Amount (0.00)'}
                className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono"
              />
              <input type="text" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder={lang === 'ar' ? 'السبب الإلزامي...' : 'Reason...'} className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCreditNote}
                disabled={busy || !effectiveAdjInvoiceId || !adjAmount.trim() || !adjReason.trim()}
                className="rounded-lg border border-[#DCEAF3] bg-white py-2 text-xs font-semibold text-[#142D4E] hover:bg-[#F1F8FC] disabled:opacity-50"
              >
                {t(lang, 'creditNote')}
              </button>
              <button
                type="button"
                onClick={handleRefund}
                disabled={busy || !effectiveAdjInvoiceId || !effectivePayCashAccountId || !adjAmount.trim() || !adjReason.trim()}
                className="rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
              >
                {t(lang, 'refundCash')}
              </button>
            </div>
          </div>

          <form onSubmit={handleExpense} className="rounded-xl border border-[#DCEAF3] bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#142D4E]">{t(lang, 'addExpense')}</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs">
                <option value="utilities">{lang === 'ar' ? 'كهرباء / ماء / نت' : 'Utilities'}</option>
                <option value="rent">{lang === 'ar' ? 'إيجار العيادة' : 'Rent'}</option>
                <option value="maintenance">{lang === 'ar' ? 'صيانة أجهزة' : 'Maintenance'}</option>
                <option value="salaries_admin">{lang === 'ar' ? 'رواتب إدارية' : 'Admin Salaries'}</option>
              </select>
              <select value={effectiveExpAccountId} onChange={(e) => setExpAccountId(e.target.value)} className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs">
                {cashAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>{acc.currencyCode} — {lang === 'ar' ? acc.nameAr : acc.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="text" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder={lang === 'ar' ? 'وصف المصروف' : 'Description'} className="col-span-2 rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs" />
              <input type="text" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder={lang === 'ar' ? 'المبلغ' : 'Amount'} className="rounded-lg border border-[#DCEAF3] px-2.5 py-2 text-xs font-mono" />
            </div>
            <button
              type="submit"
              disabled={busy || !effectiveExpAccountId || !expDesc.trim() || !expAmount.trim()}
              className="w-full rounded-lg bg-[#142D4E] py-2 text-xs font-semibold text-white hover:bg-[#0D213B] disabled:opacity-50"
            >
              {t(lang, 'addExpense')}
            </button>
          </form>
        </div>
      </div>

      {/* Recent Payments & Expenses log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#DCEAF3] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#142D4E] mb-3">{lang === 'ar' ? 'أحدث المقبوضات' : 'Recent Payments'}</h3>
          {payments.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#52677D]">
              {lang === 'ar' ? 'لا توجد مقبوضات مسجلة بعد.' : 'No payments recorded yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#DCEAF3] text-xs">
              {payments.slice(0, 6).map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-[#142D4E]">{getPatientName(p.patientId)}</span>
                    <span className="text-[#52677D] ms-2">{p.referenceNote || p.paymentMethod}</span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {formatMoney(p.amount, p.currencyCode)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#DCEAF3] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#142D4E] mb-3">{lang === 'ar' ? 'أحدث المصروفات' : 'Recent Expenses'}</h3>
          {expenses.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#52677D]">
              {lang === 'ar' ? 'لا توجد مصروفات مسجلة بعد.' : 'No expenses recorded yet.'}
            </div>
          ) : (
            <div className="divide-y divide-[#DCEAF3] text-xs">
              {expenses.slice(0, 6).map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-[#142D4E]">{e.description}</span>
                    <span className="text-[#52677D] ms-2 font-mono">({e.expenseDate})</span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#142D4E]">
                    {formatMoney(e.amount, e.currencyCode)} · USD {formatMoney(e.reportingAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        lang={lang}
        busy={busy}
        title={confirmAction?.title ?? ''}
        description={confirmAction?.desc ?? ''}
        onConfirm={runConfirmed}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
