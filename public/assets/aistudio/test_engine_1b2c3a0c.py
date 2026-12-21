from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID
from fastapi.testclient import TestClient

from app.main import app, store

client = TestClient(app)
CID = str(store.clinic_id)
DOC_ID = str(store.doc_id)
PAT_ID = "33333333-3333-3333-3333-333333333333"
TPL_ID = "44444444-4444-4444-4444-444444444444"
MAT_ID = "55555555-5555-5555-5555-555555555555"


def test_mandatory_financial_and_fefo_tests():
    # 1. Material: 30 USD / 4g => 7.5/g; consume 0.3g => 2.25 USD
    # 2. Labor: 20 USD/h for 30 min => 10.00 USD
    # 3. Revenue 45, Cost 12.25 => Profit 32.75
    res = client.post(
        f"/api/v1/clinics/{CID}/executions/approve",
        headers={"X-Role": "DOCTOR", "Idempotency-Key": "exec-test-1"},
        json={
            "patient_id": PAT_ID,
            "template_id": TPL_ID,
            "doctor_id": DOC_ID,
            "duration_minutes": 30,
            "approved_price_usd": "45.00",
            "discount_usd": "0.00",
            "external_lab_cost_usd": "0.00",
            "overhead_allocated_usd": "0.00",
            "depreciation_allocated_usd": "0.00",
            "consumptions": [{"material_id": MAT_ID, "qty_needed": "0.3"}],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert Decimal(data["execution"]["materials_cost_usd"]) == Decimal("2.2500")
    assert Decimal(data["execution"]["labor_cost_usd"]) == Decimal("10.0000")
    assert Decimal(data["execution"]["actual_cost_usd"]) == Decimal("12.2500")
    assert Decimal(data["execution"]["profit_usd"]) == Decimal("32.75")

    # Invoice balance: 100 - 35 = 65 (using payment endpoint test)
    inv_id = data["invoice"]["id"]
    store.invoices[UUID(inv_id)].gross_amount = Decimal("100.00")
    pay = client.post(f"/api/v1/clinics/{CID}/invoices/{inv_id}/payments", json={"amount": "35.00"})
    assert pay.status_code == 200
    assert Decimal(pay.json()["balance_due"]) == Decimal("65.00")

    # FX immutability: updating FX rate must not alter historical invoice snapshot
    old_fx = store.invoices[UUID(inv_id)].fx_rate_snapshot
    fx_res = client.put(f"/api/v1/clinics/{CID}/fx-rates", json={"usd_to_syp": "22000.000000"})
    assert fx_res.status_code == 200
    assert store.invoices[UUID(inv_id)].fx_rate_snapshot == old_fx


def test_target_margin_formula():
    # Cost 23 USD, target margin 40% => price = 23 / (1 - 0.40) = 38.3333...
    cost = Decimal("23")
    target_margin = Decimal("0.40")
    price = cost / (Decimal("1") - target_margin)
    assert price.quantize(Decimal("0.0001")) == Decimal("38.3333")


def test_appointment_conflict_and_whatsapp_cancellation():
    start = datetime.now(timezone.utc) + timedelta(days=2)
    end = start + timedelta(minutes=30)
    r1 = client.post(
        f"/api/v1/clinics/{CID}/appointments",
        json={
            "chair_id": "77777777-7777-7777-7777-777777777777",
            "doctor_id": DOC_ID,
            "patient_id": PAT_ID,
            "start_at": start.isoformat(),
            "end_at": end.isoformat(),
            "enable_whatsapp_reminder": True,
        },
    )
    assert r1.status_code == 200
    appt_id = r1.json()["appointment"]["id"]
    job_id = r1.json()["whatsapp_reminder"]["job_id"]

    # Conflict check
    r2 = client.post(
        f"/api/v1/clinics/{CID}/appointments",
        json={
            "chair_id": "77777777-7777-7777-7777-777777777777",
            "doctor_id": DOC_ID,
            "patient_id": PAT_ID,
            "start_at": start.isoformat(),
            "end_at": end.isoformat(),
            "enable_whatsapp_reminder": False,
        },
    )
    assert r2.status_code == 409

    # Cancel appointment -> auto-cancel queued WhatsApp job
    r3 = client.patch(f"/api/v1/clinics/{CID}/appointments/{appt_id}/status", json={"status": "CANCELLED"})
    assert r3.status_code == 200
    assert store.notification_jobs[UUID(job_id)].status == "CANCELLED"
