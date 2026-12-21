-- Dental Clinic OS — PostgreSQL Schema (Phases 1-6 + P2 Notifications)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

CREATE TABLE IF NOT EXISTS clinics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    base_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    reporting_currency VARCHAR(3) NOT NULL DEFAULT 'SYP',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    name VARCHAR(200) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS chairs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    branch_id UUID NOT NULL REFERENCES branches(id),
    name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    branch_id UUID REFERENCES branches(id),
    full_name VARCHAR(200) NOT NULL,
    email VARCHAR(200) UNIQUE NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('ADMIN','DOCTOR','ACCOUNTANT','RECEPTION','ASSISTANT')),
    hourly_rate_usd NUMERIC(14,4) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    actor_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    idempotency_key VARCHAR(200) NOT NULL,
    endpoint VARCHAR(200) NOT NULL,
    response_hash VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (clinic_id, idempotency_key)
);

-- Phase 2: Patients & Scheduling with Exclusion Constraint
CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    full_name VARCHAR(200) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    allergies_summary TEXT NOT NULL DEFAULT '',
    medical_alerts TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    branch_id UUID NOT NULL REFERENCES branches(id),
    chair_id UUID NOT NULL REFERENCES chairs(id),
    doctor_id UUID NOT NULL REFERENCES users(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    time_window TSTZRANGE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED','CONFIRMED','IN_VISIT','COMPLETED','CANCELLED','NO_SHOW')),
    EXCLUDE USING gist (
        clinic_id WITH =,
        chair_id WITH =,
        time_window WITH &&
    ) WHERE (status IN ('BOOKED','CONFIRMED','IN_VISIT'))
);

-- P2: Opt-in WhatsApp Reminders (isolated from finance)
CREATE TABLE IF NOT EXISTS notification_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    code VARCHAR(60) NOT NULL,
    channel VARCHAR(30) NOT NULL DEFAULT 'WHATSAPP',
    body_ar TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS patient_notification_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    channel VARCHAR(30) NOT NULL DEFAULT 'WHATSAPP',
    opt_in_status BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (clinic_id, patient_id, channel)
);

CREATE TABLE IF NOT EXISTS notification_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    appointment_id UUID NOT NULL REFERENCES appointments(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    template_id UUID NOT NULL REFERENCES notification_templates(id),
    scheduled_for TIMESTAMPTZ NOT NULL,
    idempotency_key VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','SENT','FAILED','CANCELLED','SKIPPED')),
    UNIQUE (clinic_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS notification_delivery_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_id UUID NOT NULL REFERENCES notification_jobs(id),
    attempt_no INT NOT NULL DEFAULT 1,
    provider_message_id VARCHAR(120),
    status VARCHAR(20) NOT NULL,
    error_summary TEXT,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Phase 3: Clinical EHR, Templates, Plans & Decoupled Executions
CREATE TABLE IF NOT EXISTS encounters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    appointment_id UUID REFERENCES appointments(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    doctor_id UUID NOT NULL REFERENCES users(id),
    chief_complaint TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','CLOSED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS odontogram_findings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    tooth_fdi VARCHAR(4) NOT NULL,
    surface VARCHAR(10) NOT NULL DEFAULT 'ALL',
    condition_code VARCHAR(40) NOT NULL,
    notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS procedure_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    code VARCHAR(40) NOT NULL,
    name_ar VARCHAR(200) NOT NULL,
    version INT NOT NULL DEFAULT 1,
    default_duration_minutes INT NOT NULL DEFAULT 30,
    base_price_usd NUMERIC(14,4) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS treatment_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    title VARCHAR(200) NOT NULL,
    estimated_total_usd NUMERIC(14,4) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS treatment_plan_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plan_id UUID NOT NULL REFERENCES treatment_plans(id),
    template_id UUID NOT NULL REFERENCES procedure_templates(id),
    tooth_fdi VARCHAR(4),
    estimated_price_usd NUMERIC(14,4) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS procedure_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    encounter_id UUID NOT NULL REFERENCES encounters(id),
    plan_item_id UUID REFERENCES treatment_plan_items(id),
    template_id UUID NOT NULL REFERENCES procedure_templates(id),
    doctor_id UUID NOT NULL REFERENCES users(id),
    duration_minutes INT NOT NULL,
    approved_price_usd NUMERIC(14,4) NOT NULL,
    discount_usd NUMERIC(14,4) NOT NULL DEFAULT 0,
    external_lab_cost_usd NUMERIC(14,4) NOT NULL DEFAULT 0,
    overhead_allocated_usd NUMERIC(14,4) NOT NULL DEFAULT 0,
    depreciation_allocated_usd NUMERIC(14,4) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','REVERSED')),
    approved_at TIMESTAMPTZ
);

-- Phase 4: Purchasing, Lots & FEFO Inventory
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    name VARCHAR(200) NOT NULL
);

CREATE TABLE IF NOT EXISTS materials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    sku VARCHAR(80) NOT NULL,
    name_ar VARCHAR(200) NOT NULL,
    base_unit VARCHAR(20) NOT NULL,
    reorder_level NUMERIC(14,4) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS goods_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    supplier_id UUID NOT NULL REFERENCES suppliers(id),
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','VOIDED')),
    approved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS lots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    receipt_id UUID NOT NULL REFERENCES goods_receipts(id),
    material_id UUID NOT NULL REFERENCES materials(id),
    lot_number VARCHAR(100) NOT NULL,
    expiry_date DATE NOT NULL,
    is_reserved BOOLEAN NOT NULL DEFAULT FALSE,
    original_currency VARCHAR(3) NOT NULL,
    unit_acquisition_cost_orig NUMERIC(18,8) NOT NULL,
    fx_rate_snapshot NUMERIC(18,8) NOT NULL,
    unit_acquisition_cost_usd NUMERIC(18,8) NOT NULL,
    qty_received NUMERIC(18,6) NOT NULL CHECK (qty_received > 0),
    qty_remaining NUMERIC(18,6) NOT NULL CHECK (qty_remaining >= 0)
);

CREATE TABLE IF NOT EXISTS material_consumptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    execution_id UUID NOT NULL REFERENCES procedure_executions(id),
    lot_id UUID NOT NULL REFERENCES lots(id),
    qty_consumed NUMERIC(18,6) NOT NULL CHECK (qty_consumed > 0),
    cost_usd NUMERIC(18,8) NOT NULL
);

-- Phase 5: FX Snapshots, Invoices, Credit Notes, Refunds & Cost Snapshots
CREATE TABLE IF NOT EXISTS fx_rate_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    base_currency VARCHAR(3) NOT NULL,
    quote_currency VARCHAR(3) NOT NULL,
    rate NUMERIC(18,8) NOT NULL CHECK (rate > 0),
    source VARCHAR(100) NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    execution_id UUID NOT NULL REFERENCES procedure_executions(id),
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    fx_snapshot_id UUID REFERENCES fx_rate_snapshots(id),
    gross_amount NUMERIC(14,4) NOT NULL,
    discount_amount NUMERIC(14,4) NOT NULL DEFAULT 0,
    credit_note_total NUMERIC(14,4) NOT NULL DEFAULT 0,
    paid_total NUMERIC(14,4) NOT NULL DEFAULT 0,
    refund_total NUMERIC(14,4) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE IF NOT EXISTS credit_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    invoice_id UUID NOT NULL REFERENCES patient_invoices(id),
    amount NUMERIC(14,4) NOT NULL CHECK (amount > 0),
    reason TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refunds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    invoice_id UUID NOT NULL REFERENCES patient_invoices(id),
    cash_account_id UUID NOT NULL,
    amount NUMERIC(14,4) NOT NULL CHECK (amount > 0),
    reason TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cost_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    execution_id UUID NOT NULL UNIQUE REFERENCES procedure_executions(id),
    materials_cost_usd NUMERIC(18,8) NOT NULL,
    labor_cost_usd NUMERIC(18,8) NOT NULL,
    external_cost_usd NUMERIC(18,8) NOT NULL,
    overhead_cost_usd NUMERIC(18,8) NOT NULL,
    depreciation_cost_usd NUMERIC(18,8) NOT NULL,
    actual_cost_usd NUMERIC(18,8) NOT NULL,
    net_revenue_usd NUMERIC(18,8) NOT NULL,
    profit_usd NUMERIC(18,8) NOT NULL,
    margin_pct NUMERIC(10,4),
    status VARCHAR(30) NOT NULL DEFAULT 'FINAL' CHECK (status IN ('FINAL','INCOMPLETE_FX','INCOMPLETE_COST'))
);
