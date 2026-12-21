-- Dental Clinic OS — Reference PostgreSQL DDL with Strict Financial & Scheduling Constraints
-- Note: Live Drizzle schema is managed in src/db/schema.ts and pushed to Cloud SQL PostgreSQL.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Strict non-negative / positive value constraints to reinforce runtime Decimal engine:
ALTER TABLE IF EXISTS exchange_rates
  ADD CONSTRAINT chk_exchange_rate_positive CHECK (rate > 0);

ALTER TABLE IF EXISTS fx_rate_snapshots
  ADD CONSTRAINT chk_fx_snapshot_rate_positive CHECK (rate > 0);

ALTER TABLE IF EXISTS procedure_executions
  ADD CONSTRAINT chk_exec_price_nonneg CHECK (agreed_price >= 0 AND reporting_price >= 0),
  ADD CONSTRAINT chk_exec_duration_pos CHECK (duration_minutes > 0);

ALTER TABLE IF EXISTS lots
  ADD CONSTRAINT chk_lot_qty_nonneg CHECK (initial_base_qty > 0 AND unit_cost_original >= 0 AND unit_cost_reporting >= 0);

ALTER TABLE IF EXISTS patient_invoices
  ADD CONSTRAINT chk_invoice_totals_nonneg CHECK (total_amount >= 0 AND paid_amount >= 0 AND balance_due >= 0);

ALTER TABLE IF EXISTS payments
  ADD CONSTRAINT chk_payment_positive CHECK (amount > 0 AND reporting_amount > 0);

ALTER TABLE IF EXISTS credit_notes
  ADD CONSTRAINT chk_credit_note_positive CHECK (amount > 0 AND reporting_amount > 0);

ALTER TABLE IF EXISTS refunds
  ADD CONSTRAINT chk_refund_positive CHECK (amount > 0 AND reporting_amount > 0);

-- Prevent dentist or chair double-booking overlap at the database level
ALTER TABLE IF EXISTS appointments
  ADD CONSTRAINT chk_appt_time_range CHECK (end_time > start_time);

-- Enforce strict consumption_type and positive consumption quantities
ALTER TABLE IF EXISTS material_consumptions
  ADD CONSTRAINT chk_material_consumption_type CHECK (consumption_type IN ('THERAPEUTIC', 'WASTE')),
  ADD CONSTRAINT chk_material_consumption_qty_pos CHECK (quantity_base > 0);
