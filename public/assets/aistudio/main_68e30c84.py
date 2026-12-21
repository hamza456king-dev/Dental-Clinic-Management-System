from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

Q_MONEY = Decimal("0.01")
Q_COST = Decimal("0.0001")
Q_RATE = Decimal("0.000001")


def q_money(val: Decimal) -> Decimal:
    return val.quantize(Q_MONEY, rounding=ROUND_HALF_UP)


def q_cost(val: Decimal) -> Decimal:
    return val.quantize(Q_COST, rounding=ROUND_HALF_UP)


# ---------------- Domain Entities (In-Memory Store + Seed for Immediate Execution) ----------------

@dataclass
class Clinic:
    id: UUID
    name: str
    base_currency: str = "USD"
    reporting_currency: str = "SYP"


@dataclass
class User:
    id: UUID
    clinic_id: UUID
    full_name: str
    role: str
    hourly_rate_usd: Decimal


@dataclass
class Patient:
    id: UUID
    clinic_id: UUID
    full_name: str
    phone: str
    allergies_summary: str = ""
    whatsapp_opt_in: bool = False


@dataclass
class Appointment:
    id: UUID
    clinic_id: UUID
    chair_id: UUID
    doctor_id: UUID
    patient_id: UUID
    start_at: datetime
    end_at: datetime
    status: str = "BOOKED"


@dataclass
class NotificationJob:
    id: UUID
    clinic_id: UUID
    appointment_id: UUID
    patient_id: UUID
    scheduled_for: datetime
    message: str
    status: str = "QUEUED"


@dataclass
class ProcedureTemplate:
    id: UUID
    clinic_id: UUID
    code: str
    name_ar: str
    version: int
    default_duration_minutes: int
    base_price_usd: Decimal


@dataclass
class TreatmentPlanItem:
    id: UUID
    clinic_id: UUID
    patient_id: UUID
    template_id: UUID
    tooth_fdi: str
    estimated_price_usd: Decimal


@dataclass
class Lot:
    id: UUID
    clinic_id: UUID
    material_id: UUID
    lot_number: str
    expiry_date: date
    is_reserved: bool
    unit_acquisition_cost_usd: Decimal
    qty_remaining: Decimal


@dataclass
class ProcedureExecution:
    id: UUID
    clinic_id: UUID
    patient_id: UUID
    template_id: UUID
    doctor_id: UUID
    duration_minutes: int
    approved_price_usd: Decimal
    discount_usd: Decimal
    external_lab_cost_usd: Decimal
    overhead_allocated_usd: Decimal
    depreciation_allocated_usd: Decimal
    status: str = "DRAFT"
    materials_cost_usd: Decimal = Decimal("0")
    labor_cost_usd: Decimal = Decimal("0")
    actual_cost_usd: Decimal = Decimal("0")
    net_revenue_usd: Decimal = Decimal("0")
    profit_usd: Decimal = Decimal("0")
    margin_pct: Optional[Decimal] = None
    data_status: str = "DRAFT"


@dataclass
class Invoice:
    id: UUID
    clinic_id: UUID
    patient_id: UUID
    execution_id: UUID
    currency_code: str
    fx_rate_snapshot: Decimal
    gross_amount: Decimal
    discount_amount: Decimal
    credit_notes_total: Decimal = Decimal("0")
    paid_total: Decimal = Decimal("0")
    refunds_total: Decimal = Decimal("0")

    @property
    def net_payable(self) -> Decimal:
        return max(Decimal("0"), self.gross_amount - self.discount_amount - self.credit_notes_total)

    @property
    def balance_due(self) -> Decimal:
        # Refunds are cash outflows, not balance reductions; net cash applied is paid - refunds
        return max(Decimal("0"), self.net_payable - self.paid_total)


class ClinicStore:
    def __init__(self) -> None:
        self.clinic_id = UUID("11111111-1111-1111-1111-111111111111")
        self.clinics: Dict[UUID, Clinic] = {
            self.clinic_id: Clinic(id=self.clinic_id, name="عيادة الشام التخصصية للأسنان")
        }
        self.doc_id = UUID("22222222-2222-2222-2222-222222222222")
        self.users: Dict[UUID, User] = {
            self.doc_id: User(self.clinic_id, "د. حمزة المذيب", "ADMIN", Decimal("20.00"))
        }
        self.fx_rates: Dict[str, Decimal] = {
            "USD_TO_SYP": Decimal("15000.000000"),
            "USD_TO_USD": Decimal("1.000000"),
        }
        self.patients: Dict[UUID, Patient] = {}
        self.appointments: Dict[UUID, Appointment] = {}
        self.notification_jobs: Dict[UUID, NotificationJob] = {}
        self.templates: Dict[UUID, ProcedureTemplate] = {}
        self.plan_items: Dict[UUID, TreatmentPlanItem] = {}
        self.lots: Dict[UUID, Lot] = {}
        self.executions: Dict[UUID, ProcedureExecution] = {}
        self.invoices: Dict[UUID, Invoice] = {}
        self.audit_logs: List[dict] = []
        self.idempotency_seen: Dict[str, dict] = {}
        self._seed()

    def audit(self, clinic_id: UUID, actor_role: str, action: str, entity_id: UUID, detail: dict) -> None:
        self.audit_logs.append({
            "id": str(uuid4()),
            "clinic_id": str(clinic_id),
            "actor_role": actor_role,
            "action": action,
            "entity_id": str(entity_id),
            "detail": detail,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

    def _seed(self) -> None:
        p1 = UUID("33333333-3333-3333-3333-333333333333")
        self.patients[p1] = Patient(self.clinic_id, "أحمد الخطيب", "+963998000111", "بنسلين", True)

        t1 = UUID("44444444-4444-4444-4444-444444444444")
        self.templates[t1] = ProcedureTemplate(
            t1, self.clinic_id, "COMP-POST-01", "حشوة خلفية تجميلية (Composite)", 1, 30, Decimal("45.00")
        )

        # Lot rule test: 30 USD for 4g => 7.5 USD/g; 0.3g => 2.25 USD
        mat_id = UUID("55555555-5555-5555-5555-555555555555")
        lot1 = UUID("66666666-6666-6666-6666-666666666666")
        self.lots[lot1] = Lot(
            id=lot1,
            clinic_id=self.clinic_id,
            material_id=mat_id,
            lot_number="LOT-COMP-2026-A",
            expiry_date=date(2027, 12, 31),
            is_reserved=False,
            unit_acquisition_cost_usd=Decimal("30.00") / Decimal("4.00"),  # 7.50 USD/g
            qty_remaining=Decimal("4.00"),
        )


store = ClinicStore()

app = FastAPI(title="Dental Clinic OS API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def require_role(role: str, allowed: List[str]) -> None:
    if role not in allowed:
        raise HTTPException(status_code=403, detail="صلاحية غير كافية لتنفيذ هذا الإجراء")


# ---------------- Schemas ----------------

class PatientCreate(BaseModel):
    full_name: str
    phone: str
    allergies_summary: str = ""
    whatsapp_opt_in: bool = False


class AppointmentCreate(BaseModel):
    chair_id: UUID
    doctor_id: UUID
    patient_id: UUID
    start_at: datetime
    end_at: datetime
    enable_whatsapp_reminder: bool = False


class AppointmentStatusUpdate(BaseModel):
    status: str


class LotCreate(BaseModel):
    material_id: UUID
    lot_number: str
    expiry_date: date
    pack_total_cost_usd: Decimal = Field(gt=0)
    pack_total_units: Decimal = Field(gt=0)
    is_reserved: bool = False


class PlanItemCreate(BaseModel):
    patient_id: UUID
    template_id: UUID
    tooth_fdi: str
    estimated_price_usd: Decimal = Field(ge=0)


class ConsumptionInput(BaseModel):
    material_id: UUID
    qty_needed: Decimal = Field(gt=0)
    allow_expired_override: bool = False


class ExecutionCreateAndApprove(BaseModel):
    patient_id: UUID
    template_id: UUID
    doctor_id: UUID
    duration_minutes: int = Field(gt=0)
    approved_price_usd: Decimal = Field(ge=0)
    discount_usd: Decimal = Field(ge=0, default=Decimal("0"))
    external_lab_cost_usd: Decimal = Field(ge=0, default=Decimal("0"))
    overhead_allocated_usd: Decimal = Field(ge=0, default=Decimal("0"))
    depreciation_allocated_usd: Decimal = Field(ge=0, default=Decimal("0"))
    consumptions: List[ConsumptionInput] = []


class FxRateUpdate(BaseModel):
    usd_to_syp: Decimal = Field(gt=0)


class PaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0)


class CreditNoteCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    reason: str


class RefundCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    reason: str


# ---------------- Endpoints ----------------

@app.get("/api/v1/health")
def health():
    return {"status": "ok", "clinic_id": str(store.clinic_id)}


@app.get("/api/v1/dashboard/{clinic_id}")
def dashboard(clinic_id: UUID):
    execs = [e for e in store.executions.values() if e.clinic_id == clinic_id]
    invs = [i for i in store.invoices.values() if i.clinic_id == clinic_id]
    total_production = sum((e.net_revenue_usd for e in execs), Decimal("0"))
    total_cost = sum((e.actual_cost_usd for e in execs), Decimal("0"))
    total_profit = sum((e.profit_usd for e in execs), Decimal("0"))
    total_receivables = sum((i.balance_due for i in invs), Decimal("0"))
    low_stock_lots = [l for l in store.lots.values() if l.clinic_id == clinic_id and l.qty_remaining <= Decimal("1.0")]
    return {
        "clinic_id": str(clinic_id),
        "appointments_count": len([a for a in store.appointments.values() if a.clinic_id == clinic_id]),
        "executions_count": len(execs),
        "production_usd": str(q_money(total_production)),
        "actual_cost_usd": str(q_money(total_cost)),
        "profit_usd": str(q_money(total_profit)),
        "receivables_usd": str(q_money(total_receivables)),
        "low_stock_lots": len(low_stock_lots),
        "fx_usd_to_syp": str(store.fx_rates["USD_TO_SYP"]),
        "notification_jobs": [
            {
                "id": str(j.id),
                "appointment_id": str(j.appointment_id),
                "status": j.status,
                "message": j.message,
            }
            for j in store.notification_jobs.values()
            if j.clinic_id == clinic_id
        ],
    }


@app.post("/api/v1/clinics/{clinic_id}/patients")
def create_patient(clinic_id: UUID, payload: PatientCreate, x_role: str = Header(default="ADMIN")):
    require_role(x_role, ["ADMIN", "RECEPTION", "DOCTOR"])
    pid = uuid4()
    p = Patient(pid, clinic_id, payload.full_name, payload.phone, payload.allergies_summary, payload.whatsapp_opt_in)
    store.patients[pid] = p
    store.audit(clinic_id, x_role, "PATIENT_CREATED", pid, {"full_name": payload.full_name})
    return p


@app.post("/api/v1/clinics/{clinic_id}/appointments")
def create_appointment(
    clinic_id: UUID,
    payload: AppointmentCreate,
    x_role: str = Header(default="RECEPTION"),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
):
    require_role(x_role, ["ADMIN", "RECEPTION", "DOCTOR"])
    if idempotency_key and idempotency_key in store.idempotency_seen:
        return store.idempotency_seen[idempotency_key]

    if payload.end_at <= payload.start_at:
        raise HTTPException(status_code=400, detail="نطاق وقت الموعد غير صالح")

    for existing in store.appointments.values():
        if existing.clinic_id != clinic_id or existing.status in ("CANCELLED", "NO_SHOW"):
            continue
        overlaps = payload.start_at < existing.end_at and payload.end_at > existing.start_at
        if overlaps and (existing.chair_id == payload.chair_id or existing.doctor_id == payload.doctor_id):
            raise HTTPException(status_code=409, detail="تعارض في حجز الكرسي أو الطبيب")

    aid = uuid4()
    appt = Appointment(aid, clinic_id, payload.chair_id, payload.doctor_id, payload.patient_id, payload.start_at, payload.end_at)
    store.appointments[aid] = appt

    patient = store.patients.get(payload.patient_id)
    job_info = None
    if payload.enable_whatsapp_reminder and patient and patient.whatsapp_opt_in:
        jid = uuid4()
        job = NotificationJob(
            id=jid,
            clinic_id=clinic_id,
            appointment_id=aid,
            patient_id=payload.patient_id,
            scheduled_for=payload.start_at,
            message=f"تذكير بموعدكم في العيادة بتاريخ {payload.start_at.isoformat()}",
            status="QUEUED",
        )
        store.notification_jobs[jid] = job
        job_info = {"job_id": str(jid), "status": job.status}

    result = {"appointment": appt, "whatsapp_reminder": job_info}
    if idempotency_key:
        store.idempotency_seen[idempotency_key] = result
    store.audit(clinic_id, x_role, "APPOINTMENT_BOOKED", aid, {"patient_id": str(payload.patient_id)})
    return result


@app.patch("/api/v1/clinics/{clinic_id}/appointments/{appointment_id}/status")
def update_appointment_status(clinic_id: UUID, appointment_id: UUID, payload: AppointmentStatusUpdate, x_role: str = Header(default="RECEPTION")):
    require_role(x_role, ["ADMIN", "RECEPTION", "DOCTOR"])
    appt = store.appointments.get(appointment_id)
    if not appt or appt.clinic_id != clinic_id:
        raise HTTPException(status_code=404, detail="الموعد غير موجود")
    appt.status = payload.status
    if payload.status in ("CANCELLED", "NO_SHOW"):
        for job in store.notification_jobs.values():
            if job.appointment_id == appointment_id and job.status == "QUEUED":
                job.status = "CANCELLED"
    store.audit(clinic_id, x_role, "APPOINTMENT_STATUS_UPDATED", appointment_id, {"status": payload.status})
    return appt


@app.post("/api/v1/clinics/{clinic_id}/lots")
def create_lot(clinic_id: UUID, payload: LotCreate, x_role: str = Header(default="ADMIN")):
    require_role(x_role, ["ADMIN", "ACCOUNTANT"])
    unit_cost = q_cost(payload.pack_total_cost_usd / payload.pack_total_units)
    lid = uuid4()
    lot = Lot(
        id=lid,
        clinic_id=clinic_id,
        material_id=payload.material_id,
        lot_number=payload.lot_number,
        expiry_date=payload.expiry_date,
        is_reserved=payload.is_reserved,
        unit_acquisition_cost_usd=unit_cost,
        qty_remaining=payload.pack_total_units,
    )
    store.lots[lid] = lot
    store.audit(clinic_id, x_role, "LOT_RECEIVED", lid, {"unit_cost_usd": str(unit_cost)})
    return lot


@app.post("/api/v1/clinics/{clinic_id}/plan-items")
def create_plan_item(clinic_id: UUID, payload: PlanItemCreate, x_role: str = Header(default="DOCTOR")):
    require_role(x_role, ["ADMIN", "DOCTOR"])
    item_id = uuid4()
    item = TreatmentPlanItem(item_id, clinic_id, payload.patient_id, payload.template_id, payload.tooth_fdi, payload.estimated_price_usd)
    store.plan_items[item_id] = item
    return {"plan_item": item, "note": "تقديري فقط — لا يخصم مخزوناً ولا يصدر فاتورة"}


@app.post("/api/v1/clinics/{clinic_id}/executions/approve")
def approve_execution(
    clinic_id: UUID,
    payload: ExecutionCreateAndApprove,
    x_role: str = Header(default="DOCTOR"),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
):
    require_role(x_role, ["ADMIN", "DOCTOR"])
    if idempotency_key and idempotency_key in store.idempotency_seen:
        return store.idempotency_seen[idempotency_key]

    doctor = store.users.get(payload.doctor_id)
    if not doctor:
        raise HTTPException(status_code=404, detail="الطبيب غير موجود")

    # FEFO consumption
    materials_cost = Decimal("0")
    today = datetime.now(timezone.utc).date()
    for req in payload.consumptions:
        candidates = sorted(
            [l for l in store.lots.values() if l.clinic_id == clinic_id and l.material_id == req.material_id and not l.is_reserved and l.qty_remaining > 0],
            key=lambda x: x.expiry_date,
        )
        remaining_needed = req.qty_needed
        for lot in candidates:
            if lot.expiry_date < today and not req.allow_expired_override:
                raise HTTPException(status_code=409, detail=f"الدفعة {lot.lot_number} منتهية الصلاحية")
            take = min(lot.qty_remaining, remaining_needed)
            lot.qty_remaining -= take
            materials_cost += take * lot.unit_acquisition_cost_usd
            remaining_needed -= take
            if remaining_needed == 0:
                break
        if remaining_needed > 0:
            raise HTTPException(status_code=409, detail="رصيد المخزون غير كافٍ لإتمام الصرف")

    labor_cost = (Decimal(payload.duration_minutes) / Decimal("60")) * doctor.hourly_rate_usd
    actual_cost = (
        materials_cost
        + labor_cost
        + payload.external_lab_cost_usd
        + payload.overhead_allocated_usd
        + payload.depreciation_allocated_usd
    )
    net_revenue = max(Decimal("0"), payload.approved_price_usd - payload.discount_usd)
    profit = net_revenue - actual_cost
    margin_pct = None if net_revenue == 0 else (profit / net_revenue) * Decimal("100")

    eid = uuid4()
    execution = ProcedureExecution(
        id=eid,
        clinic_id=clinic_id,
        patient_id=payload.patient_id,
        template_id=payload.template_id,
        doctor_id=payload.doctor_id,
        duration_minutes=payload.duration_minutes,
        approved_price_usd=payload.approved_price_usd,
        discount_usd=payload.discount_usd,
        external_lab_cost_usd=payload.external_lab_cost_usd,
        overhead_allocated_usd=payload.overhead_allocated_usd,
        depreciation_allocated_usd=payload.depreciation_allocated_usd,
        status="APPROVED",
        materials_cost_usd=q_cost(materials_cost),
        labor_cost_usd=q_cost(labor_cost),
        actual_cost_usd=q_cost(actual_cost),
        net_revenue_usd=q_money(net_revenue),
        profit_usd=q_money(profit),
        margin_pct=None if margin_pct is None else q_money(margin_pct),
        data_status="FINAL",
    )
    store.executions[eid] = execution

    # Auto-create patient invoice with historical FX snapshot
    fx_snap = store.fx_rates["USD_TO_SYP"]
    inv_id = uuid4()
    inv = Invoice(
        id=inv_id,
        clinic_id=clinic_id,
        patient_id=payload.patient_id,
        execution_id=eid,
        currency_code="USD",
        fx_rate_snapshot=fx_snap,
        gross_amount=payload.approved_price_usd,
        discount_amount=payload.discount_usd,
    )
    store.invoices[inv_id] = inv
    store.audit(clinic_id, x_role, "EXECUTION_APPROVED", eid, {"invoice_id": str(inv_id), "profit_usd": str(execution.profit_usd)})

    response = {"execution": execution, "invoice": inv}
    if idempotency_key:
        store.idempotency_seen[idempotency_key] = response
    return response


@app.put("/api/v1/clinics/{clinic_id}/fx-rates")
def update_fx_rate(clinic_id: UUID, payload: FxRateUpdate, x_role: str = Header(default="ADMIN")):
    require_role(x_role, ["ADMIN", "ACCOUNTANT"])
    store.fx_rates["USD_TO_SYP"] = payload.usd_to_syp
    store.audit(clinic_id, x_role, "FX_RATE_UPDATED", clinic_id, {"usd_to_syp": str(payload.usd_to_syp)})
    return {"usd_to_syp": str(store.fx_rates["USD_TO_SYP"]), "note": "لا يتم إعادة تسعير الفواتير التاريخية"}


@app.post("/api/v1/clinics/{clinic_id}/invoices/{invoice_id}/payments")
def record_payment(clinic_id: UUID, invoice_id: UUID, payload: PaymentCreate, x_role: str = Header(default="ACCOUNTANT")):
    require_role(x_role, ["ADMIN", "ACCOUNTANT", "RECEPTION"])
    inv = store.invoices.get(invoice_id)
    if not inv or inv.clinic_id != clinic_id:
        raise HTTPException(status_code=404, detail="الفاتورة غير موجودة")
    inv.paid_total += payload.amount
    store.audit(clinic_id, x_role, "PAYMENT_RECORDED", invoice_id, {"amount": str(payload.amount), "balance_due": str(inv.balance_due)})
    return {"invoice_id": str(invoice_id), "paid_total": str(inv.paid_total), "balance_due": str(inv.balance_due)}


@app.post("/api/v1/clinics/{clinic_id}/invoices/{invoice_id}/credit-notes")
def create_credit_note(clinic_id: UUID, invoice_id: UUID, payload: CreditNoteCreate, x_role: str = Header(default="ACCOUNTANT")):
    require_role(x_role, ["ADMIN", "ACCOUNTANT"])
    inv = store.invoices.get(invoice_id)
    if not inv or inv.clinic_id != clinic_id:
        raise HTTPException(status_code=404, detail="الفاتورة غير موجودة")
    inv.credit_notes_total += payload.amount
    store.audit(clinic_id, x_role, "CREDIT_NOTE_ISSUED", invoice_id, {"amount": str(payload.amount), "reason": payload.reason})
    return {"invoice_id": str(invoice_id), "credit_notes_total": str(inv.credit_notes_total), "balance_due": str(inv.balance_due)}


@app.post("/api/v1/clinics/{clinic_id}/invoices/{invoice_id}/refunds")
def create_refund(clinic_id: UUID, invoice_id: UUID, payload: RefundCreate, x_role: str = Header(default="ACCOUNTANT")):
    require_role(x_role, ["ADMIN", "ACCOUNTANT"])
    inv = store.invoices.get(invoice_id)
    if not inv or inv.clinic_id != clinic_id:
        raise HTTPException(status_code=404, detail="الفاتورة غير موجودة")
    inv.refunds_total += payload.amount
    store.audit(clinic_id, x_role, "REFUND_ISSUED", invoice_id, {"amount": str(payload.amount), "reason": payload.reason})
    return {"invoice_id": str(invoice_id), "refunds_total": str(inv.refunds_total), "balance_due": str(inv.balance_due)}


@app.get("/api/v1/clinics/{clinic_id}/audit-logs")
def get_audit_logs(clinic_id: UUID, x_role: str = Header(default="ADMIN")):
    require_role(x_role, ["ADMIN", "ACCOUNTANT"])
    return [a for a in store.audit_logs if a["clinic_id"] == str(clinic_id)]
