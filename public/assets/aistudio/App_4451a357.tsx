import React, { useEffect, useState } from "react";

const API_BASE = "http://localhost:8000/api/v1";
const CLINIC_ID = "11111111-1111-1111-1111-111111111111";
const DOCTOR_ID = "22222222-2222-2222-2222-222222222222";
const PATIENT_ID = "33333333-3333-3333-3333-333333333333";
const TEMPLATE_ID = "44444444-4444-4444-4444-444444444444";
const MATERIAL_ID = "55555555-5555-5555-5555-555555555555";

interface DashboardData {
  appointments_count: number;
  executions_count: number;
  production_usd: string;
  actual_cost_usd: string;
  profit_usd: string;
  receivables_usd: string;
  low_stock_lots: number;
  fx_usd_to_syp: string;
  notification_jobs: Array<{ id: string; appointment_id: string; status: string; message: string }>;
}

const FDI_TEETH = [
  "18","17","16","15","14","13","12","11","21","22","23","24","25","26","27","28",
  "48","47","46","45","44","43","42","41","31","32","33","34","35","36","37","38",
];

export default function App() {
  const [dir, setDir] = useState<"rtl" | "ltr">("rtl");
  const [role, setRole] = useState<string>("ADMIN");
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [selectedTooth, setSelectedTooth] = useState<string>("36");
  const [qtyConsumed, setQtyConsumed] = useState<string>("0.3");
  const [durationMin, setDurationMin] = useState<string>("30");
  const [priceUsd, setPriceUsd] = useState<string>("45.00");
  const [feedback, setFeedback] = useState<string>("");

  const loadDashboard = async () => {
    try {
      const res = await fetch(`${API_BASE}/dashboard/${CLINIC_ID}`);
      if (res.ok) setDash(await res.json());
    } catch {
      setFeedback("تعذر الاتصال بـ FastAPI على المنفذ 8000 — تأكد من تشغيل الخادم.");
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const approveExecution = async () => {
    const res = await fetch(`${API_BASE}/clinics/${CLINIC_ID}/executions/approve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Role": role,
        "Idempotency-Key": `ui-${Date.now()}`,
      },
      body: JSON.stringify({
        patient_id: PATIENT_ID,
        template_id: TEMPLATE_ID,
        doctor_id: DOCTOR_ID,
        duration_minutes: Number(durationMin),
        approved_price_usd: priceUsd,
        consumptions: [{ material_id: MATERIAL_ID, qty_needed: qtyConsumed }],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.detail || "فشل اعتماد التنفيذ");
      return;
    }
    setFeedback(`تم اعتماد التنفيذ للسن ${selectedTooth} — الربح: ${data.execution.profit_usd} USD`);
    await loadDashboard();
  };

  return (
    <div dir={dir} className="min-h-screen bg-slate-50 text-slate-900 p-6 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Dental Clinic OS</h1>
          <p className="text-sm text-slate-600">نظام تشغيل محاسبي-سريري متكامل (المراحل 1–6 + P2)</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={role} onChange={(e) => setRole(e.target.value)} className="border rounded px-3 py-1.5 bg-white">
            <option value="ADMIN">ADMIN</option>
            <option value="DOCTOR">DOCTOR</option>
            <option value="ACCOUNTANT">ACCOUNTANT</option>
            <option value="RECEPTION">RECEPTION</option>
          </select>
          <button
            onClick={() => setDir(dir === "rtl" ? "ltr" : "rtl")}
            className="border rounded px-3 py-1.5 bg-white hover:bg-slate-100"
          >
            {dir === "rtl" ? "LTR / EN" : "RTL / AR"}
          </button>
        </div>
      </header>

      {feedback && (
        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {feedback}
        </div>
      )}

      {dash && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-4 rounded-xl border">
            <div className="text-xs text-slate-500">الإنتاج (USD)</div>
            <div className="text-xl font-bold mt-1">{dash.production_usd}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border">
            <div className="text-xs text-slate-500">التكلفة الفعلية (USD)</div>
            <div className="text-xl font-bold mt-1">{dash.actual_cost_usd}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border">
            <div className="text-xs text-slate-500">الربح الصافي (USD)</div>
            <div className="text-xl font-bold mt-1 text-emerald-700">{dash.profit_usd}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border">
            <div className="text-xs text-slate-500">الذمم المدينة (USD)</div>
            <div className="text-xl font-bold mt-1">{dash.receivables_usd}</div>
          </div>
        </section>
      )}

      <section className="bg-white p-5 rounded-xl border mb-8">
        <h2 className="font-bold mb-3">المخطط السني (FDI) واعتماد تنفيذ الإجراء</h2>
        <div className="grid grid-cols-8 md:grid-cols-16 gap-2 mb-5">
          {FDI_TEETH.map((tooth) => (
            <button
              key={tooth}
              onClick={() => setSelectedTooth(tooth)}
              className={`py-2 rounded text-xs font-semibold border ${
                selectedTooth === tooth ? "bg-slate-900 text-white" : "bg-slate-50 hover:bg-slate-100"
              }`}
            >
              {tooth}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <label className="text-sm">
            المدة (دقيقة)
            <input value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className="mt-1 w-full border rounded px-3 py-2" />
          </label>
          <label className="text-sm">
            استهلاك المادة (g - FEFO)
            <input value={qtyConsumed} onChange={(e) => setQtyConsumed(e.target.value)} className="mt-1 w-full border rounded px-3 py-2" />
          </label>
          <label className="text-sm">
            السعر المعتمد (USD)
            <input value={priceUsd} onChange={(e) => setPriceUsd(e.target.value)} className="mt-1 w-full border rounded px-3 py-2" />
          </label>
          <button
            onClick={approveExecution}
            className="bg-emerald-700 text-white rounded px-4 py-2.5 font-semibold hover:bg-emerald-800"
          >
            اعتماد التنفيذ وخصم FEFO
          </button>
        </div>
      </section>
    </div>
  );
}
