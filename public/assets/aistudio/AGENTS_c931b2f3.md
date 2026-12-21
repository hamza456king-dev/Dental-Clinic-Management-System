# AGENTS.md — Dental Clinic OS Engineering Rules
1. Never use floating-point types (`Float`) for currency, quantities, FX rates, or profit margins. Always use `Decimal` / `NUMERIC`.
2. Every operational table is scoped by `clinic_id` (and `branch_id` where applicable).
3. `TreatmentPlanItem` is strictly separated from `ProcedureExecution`. Stock consumption and cost snapshots are anchored to approved executions.
4. Historical FX snapshots (`fx_rate_snapshots`) are immutable; changing current exchange rates never mutates historical transactions.
5. No hard deletes on financial, inventory, or approved clinical records; use reversals (`Reversal`), `CreditNote`, or `Addendum`.
6. `FEFO` lot consumption enforces expiry/reservation checks and `Idempotency-Key` protection.
7. WhatsApp reminders (`P2`) are opt-in, disabled by default, stripped of diagnoses, auto-cancelled on appointment reschedule/cancel, and isolated from accounting.
