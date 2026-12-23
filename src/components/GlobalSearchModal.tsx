import React, { useEffect, useRef, useState } from 'react';
import { Search, Users, Receipt, CalendarDays, Package, X } from 'lucide-react';
import type { Lang, NavTab } from '../types/clinic.ts';
import { apiFetch } from '../lib/api.ts';

interface SearchResults {
  patients: Array<{ id: string; file_number: string; full_name: string; full_name_ar: string; phone: string; blood_type: string | null }>;
  invoices: Array<{ id: string; invoice_number: string; total_amount: string; balance_due: string; status: string; patient_id: string; patient_name: string }>;
  appointments: Array<{ id: string; reason: string; start_time: string; status: string; patient_id: string; patient_name: string }>;
  materials: Array<{ id: string; sku: string; name: string; name_ar: string; category: string }>;
}

interface GlobalSearchModalProps {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  onSelectPatient: (patientId: string) => void;
  onNavigateTab: (tab: NavTab) => void;
}

export function GlobalSearchModal({
  lang,
  open,
  onClose,
  onSelectPatient,
  onNavigateTab,
}: GlobalSearchModalProps) {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({
    patients: [],
    invoices: [],
    appointments: [],
    materials: [],
  });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiFetch<SearchResults>(`/search?q=${encodeURIComponent(query.trim())}`);
        if (!cancelled) setResults(data);
      } catch {
        // ignore search abort errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  const totalHits =
    results.patients.length +
    results.invoices.length +
    results.appointments.length +
    results.materials.length;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-950/50 px-3 sm:px-4 pt-[6vh] sm:pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-[min(42rem,calc(100vw-24px))] max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-3 sm:px-4 py-2.5 sm:py-3">
          <Search className="h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث عن مريض، رقم ملف، هاتف، فاتورة، موعد، أو مادة...'
                : 'Search patients, file numbers, phone, invoices, appointments, materials...'
            }
            className="min-w-0 w-full bg-transparent text-sm text-[var(--color-text-main)] outline-none placeholder:text-[var(--color-text-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-main)]"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 max-h-[60vh] overflow-y-auto p-3">
          {loading && (
            <div className="py-6 text-center text-xs text-[var(--color-text-muted)]">
              {isAr ? 'جارٍ البحث المحلي السريع...' : 'Searching local records...'}
            </div>
          )}

          {!loading && totalHits === 0 && (
            <div className="py-8 text-center text-sm text-[var(--color-text-muted)]">
              {isAr ? 'لا توجد نتائج مطابقة.' : 'No matching records found.'}
            </div>
          )}

          {!loading && results.patients.length > 0 && (
            <div className="mb-3">
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                <Users className="h-3.5 w-3.5" />
                {isAr ? 'المرضى' : 'Patients'}
              </div>
              <div className="space-y-1">
                {results.patients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectPatient(p.id);
                      onClose();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start transition hover:bg-[var(--color-primary-soft)]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--color-text-main)]">
                        {isAr ? p.full_name_ar : p.full_name}
                      </div>
                      <div className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                        {p.file_number} · {p.phone}
                      </div>
                    </div>
                    {p.blood_type && (
                      <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-text-muted)]">
                        {p.blood_type}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loading && results.invoices.length > 0 && (
            <div className="mb-3">
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                <Receipt className="h-3.5 w-3.5" />
                {isAr ? 'الفواتير' : 'Invoices'}
              </div>
              <div className="space-y-1">
                {results.invoices.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => {
                      onSelectPatient(inv.patient_id);
                      onClose();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start transition hover:bg-[var(--color-primary-soft)]"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-sm font-semibold text-[var(--color-text-main)]">{inv.invoice_number}</div>
                      <div className="text-xs text-[var(--color-text-muted)]">{inv.patient_name}</div>
                    </div>
                    <div className="text-end font-mono text-xs tabular-nums">
                      <div className="font-semibold text-[var(--color-text-main)]">${Number(inv.total_amount).toFixed(2)}</div>
                      {Number(inv.balance_due) > 0 && (
                        <div className="text-rose-600 dark:text-rose-400">
                          {isAr ? 'متبقٍ' : 'Due'}: ${Number(inv.balance_due).toFixed(2)}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loading && results.appointments.length > 0 && (
            <div className="mb-3">
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                <CalendarDays className="h-3.5 w-3.5" />
                {isAr ? 'المواعيد' : 'Appointments'}
              </div>
              <div className="space-y-1">
                {results.appointments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      onSelectPatient(a.patient_id);
                      onClose();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start transition hover:bg-[var(--color-primary-soft)]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--color-text-main)]">{a.patient_name}</div>
                      <div className="text-xs text-[var(--color-text-muted)]">{a.reason}</div>
                    </div>
                    <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                      {a.start_time.slice(0, 10)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loading && results.materials.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                <Package className="h-3.5 w-3.5" />
                {isAr ? 'المواد والمخزون' : 'Materials'}
              </div>
              <div className="space-y-1">
                {results.materials.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onNavigateTab('inventory');
                      onClose();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start transition hover:bg-[var(--color-primary-soft)]"
                  >
                    <div className="min-w-0 text-sm font-medium text-[var(--color-text-main)]">
                      {isAr ? m.name_ar : m.name}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[var(--color-text-muted)]">{m.sku}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-2 text-[11px] text-[var(--color-text-muted)]">
          <span>{isAr ? 'بحث محلي فوري داخل سجلات العيادة' : 'Instant local clinic search'}</span>
          <span className="font-mono">ESC {isAr ? 'للإغلاق' : 'to close'}</span>
        </div>
      </div>
    </div>
  );
}
