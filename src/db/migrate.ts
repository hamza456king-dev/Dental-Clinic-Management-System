import { sqlite } from './index.ts';
import { resolveDeploymentConfig } from './deploymentConfig.ts';

export function assertMigrationModeCompatible(env: NodeJS.ProcessEnv = process.env): void {
  const config = resolveDeploymentConfig(env);
  if (config.mode === 'cloud') {
    throw new Error(
      'CLOUD_MIGRATION_REQUIRED: SQLite migrations (src/db/migrate.ts) cannot run under DEPLOYMENT_MODE=cloud. Use PostgreSQL migrations once cloud storage is provisioned.',
    );
  }
}

const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS clinics (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  base_currency TEXT NOT NULL DEFAULT 'USD',
  reporting_currency TEXT NOT NULL DEFAULT 'USD',
  default_tooth_scheme TEXT NOT NULL DEFAULT 'FDI',
  phone TEXT,
  address TEXT,
  address_ar TEXT,
  logo_data_url TEXT,
  tax_rate_percent TEXT NOT NULL DEFAULT '0.00',
  license_key TEXT,
  inactivity_lock_minutes INTEGER NOT NULL DEFAULT 15,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chairs (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS working_hours (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  day_of_week INTEGER NOT NULL,
  open_time TEXT NOT NULL,
  close_time TEXT NOT NULL,
  is_closed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS permissions (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  id TEXT PRIMARY KEY NOT NULL,
  role_id TEXT NOT NULL REFERENCES roles(id),
  permission_id TEXT NOT NULL REFERENCES permissions(id)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT REFERENCES branches(id),
  firebase_uid TEXT UNIQUE,
  username TEXT UNIQUE,
  email TEXT NOT NULL,
  password_hash TEXT,
  full_name TEXT NOT NULL,
  full_name_ar TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'dentist',
  specialty TEXT,
  hourly_rate TEXT NOT NULL DEFAULT '20.0000',
  hourly_rate_currency TEXT NOT NULL DEFAULT 'USD',
  is_active INTEGER NOT NULL DEFAULT 1,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  last_login_at TEXT,
  preferences TEXT DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_clinic_email_idx ON users(clinic_id, email);

CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  role_id TEXT NOT NULL REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS local_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  device_info TEXT,
  ip_address TEXT,
  last_activity_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  actor_user_id TEXT REFERENCES users(id),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before_state TEXT,
  after_state TEXT,
  reason TEXT,
  chain_seq INTEGER,
  payload_hash TEXT,
  prev_hash TEXT,
  entry_hash TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_clinic_created_idx ON audit_logs(clinic_id, created_at);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  key TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  request_hash TEXT,
  status_code INTEGER NOT NULL,
  response_body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idempotency_clinic_key_idx ON idempotency_keys(clinic_id, key);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT REFERENCES branches(id),
  file_number TEXT NOT NULL,
  full_name TEXT NOT NULL,
  full_name_ar TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  gender TEXT NOT NULL DEFAULT 'male',
  date_of_birth TEXT,
  national_id TEXT,
  address TEXT,
  blood_type TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  referral_source TEXT,
  primary_dentist_id TEXT REFERENCES users(id),
  notes TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS patients_clinic_file_idx ON patients(clinic_id, file_number);

CREATE TABLE IF NOT EXISTS medical_histories (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  chronic_diseases TEXT,
  surgeries TEXT,
  blood_type TEXT,
  bleeding_disorder INTEGER NOT NULL DEFAULT 0,
  diabetes INTEGER NOT NULL DEFAULT 0,
  hypertension INTEGER NOT NULL DEFAULT 0,
  cardiac_condition INTEGER NOT NULL DEFAULT 0,
  respiratory_condition INTEGER NOT NULL DEFAULT 0,
  blood_thinners INTEGER NOT NULL DEFAULT 0,
  smoking_status TEXT,
  habits TEXT,
  asa_class TEXT,
  pregnancy_status TEXT,
  version_number INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS medical_histories_clinic_patient_idx ON medical_histories(clinic_id, patient_id);

CREATE TABLE IF NOT EXISTS medical_history_versions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  version_number INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  change_note TEXT,
  recorded_by TEXT REFERENCES users(id),
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS allergies (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  allergen TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'moderate',
  reaction TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS patient_medications (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  medication_name TEXT NOT NULL,
  dosage TEXT,
  frequency TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consents (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  title TEXT NOT NULL,
  procedure_category TEXT NOT NULL,
  signed_by_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'signed',
  signed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  dentist_id TEXT NOT NULL REFERENCES users(id),
  chair_id TEXT NOT NULL REFERENCES chairs(id),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  reason TEXT NOT NULL,
  notes TEXT,
  encounter_id TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS appointments_clinic_start_idx ON appointments(clinic_id, start_time);

CREATE TABLE IF NOT EXISTS appointment_status_history (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  appointment_id TEXT NOT NULL REFERENCES appointments(id),
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by TEXT REFERENCES users(id),
  reason TEXT,
  changed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS encounters (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  appointment_id TEXT REFERENCES appointments(id),
  dentist_id TEXT NOT NULL REFERENCES users(id),
  chair_id TEXT REFERENCES chairs(id),
  status TEXT NOT NULL DEFAULT 'open',
  chief_complaint TEXT,
  examination_findings TEXT,
  started_at TEXT NOT NULL,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  encounter_id TEXT REFERENCES encounters(id),
  dentist_id TEXT NOT NULL REFERENCES users(id),
  medications TEXT NOT NULL DEFAULT '[]',
  instructions TEXT,
  issued_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  encounter_id TEXT REFERENCES encounters(id),
  tooth_number TEXT,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_key TEXT NOT NULL,
  sha256 TEXT,
  category TEXT NOT NULL DEFAULT 'xray',
  notes TEXT,
  captured_at TEXT,
  uploaded_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clinical_notes (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  encounter_id TEXT NOT NULL REFERENCES encounters(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'draft',
  current_version INTEGER NOT NULL DEFAULT 1,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  approved_at TEXT
);

CREATE TABLE IF NOT EXISTS clinical_note_versions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  clinical_note_id TEXT NOT NULL REFERENCES clinical_notes(id),
  version_number INTEGER NOT NULL,
  content TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id),
  change_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS diagnoses (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  encounter_id TEXT NOT NULL REFERENCES encounters(id),
  tooth_number TEXT,
  icd_code TEXT,
  description TEXT NOT NULL,
  recorded_by TEXT REFERENCES users(id),
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vital_signs (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  encounter_id TEXT NOT NULL REFERENCES encounters(id),
  blood_pressure TEXT,
  pulse INTEGER,
  temperature TEXT,
  oxygen_sat INTEGER,
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS odontograms (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  scheme TEXT NOT NULL DEFAULT 'FDI',
  dentition_type TEXT NOT NULL DEFAULT 'permanent',
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS odontograms_clinic_patient_idx ON odontograms(clinic_id, patient_id);

CREATE TABLE IF NOT EXISTS tooth_findings (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  odontogram_id TEXT NOT NULL REFERENCES odontograms(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  tooth_number TEXT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'healthy',
  surfaces TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'current',
  notes TEXT,
  execution_id TEXT,
  recorded_by TEXT REFERENCES users(id),
  recorded_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tooth_history_events (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  tooth_number TEXT NOT NULL,
  condition TEXT NOT NULL,
  surfaces TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'completed',
  execution_id TEXT,
  procedure_name TEXT,
  cost_usd TEXT,
  notes TEXT,
  recorded_by TEXT REFERENCES users(id),
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tooth_history_patient_date_idx ON tooth_history_events(clinic_id, patient_id, occurred_at);

CREATE TABLE IF NOT EXISTS currencies (
  code TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  symbol TEXT NOT NULL,
  decimal_places INTEGER NOT NULL DEFAULT 2
);

CREATE TABLE IF NOT EXISTS exchange_rates (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL,
  rate TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual_clinic_rate',
  effective_at TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS fx_rate_snapshots (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL,
  rate TEXT NOT NULL,
  source TEXT NOT NULL,
  captured_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS procedure_templates (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  default_price TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  current_version_number INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS templates_clinic_code_idx ON procedure_templates(clinic_id, code);

CREATE TABLE IF NOT EXISTS procedure_template_versions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  template_id TEXT NOT NULL REFERENCES procedure_templates(id),
  version_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 30,
  default_price TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  estimated_labor_cost TEXT NOT NULL DEFAULT '0.0000',
  estimated_external_cost TEXT NOT NULL DEFAULT '0.0000',
  estimated_overhead_cost TEXT NOT NULL DEFAULT '0.0000',
  materials_spec TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS treatment_plans (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  dentist_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS treatment_plan_items (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  plan_id TEXT NOT NULL REFERENCES treatment_plans(id),
  template_id TEXT NOT NULL REFERENCES procedure_templates(id),
  template_version_id TEXT NOT NULL REFERENCES procedure_template_versions(id),
  tooth_number TEXT,
  surfaces TEXT NOT NULL DEFAULT '[]',
  quantity TEXT NOT NULL DEFAULT '1.0000',
  estimated_unit_price TEXT NOT NULL,
  estimated_cost TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'planned',
  notes TEXT
);

CREATE TABLE IF NOT EXISTS procedure_executions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  encounter_id TEXT NOT NULL REFERENCES encounters(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  plan_item_id TEXT REFERENCES treatment_plan_items(id),
  template_id TEXT NOT NULL REFERENCES procedure_templates(id),
  template_version_id TEXT NOT NULL REFERENCES procedure_template_versions(id),
  dentist_id TEXT NOT NULL REFERENCES users(id),
  chair_id TEXT REFERENCES chairs(id),
  tooth_number TEXT,
  surfaces TEXT DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  agreed_price TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  fx_snapshot_id TEXT REFERENCES fx_rate_snapshots(id),
  reporting_price TEXT NOT NULL,
  external_lab_cost TEXT NOT NULL DEFAULT '0.0000',
  overhead_cost TEXT NOT NULL DEFAULT '0.0000',
  asset_depreciation_cost TEXT NOT NULL DEFAULT '0.0000',
  approved_by TEXT REFERENCES users(id),
  approved_at TEXT,
  performed_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS execution_staff_times (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  execution_id TEXT NOT NULL REFERENCES procedure_executions(id),
  staff_user_id TEXT NOT NULL REFERENCES users(id),
  role_label TEXT NOT NULL DEFAULT 'dentist',
  minutes_worked INTEGER NOT NULL,
  hourly_rate_snapshot TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  total_labor_cost TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS external_service_cases (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  execution_id TEXT NOT NULL REFERENCES procedure_executions(id),
  lab_name TEXT NOT NULL,
  case_type TEXT NOT NULL,
  cost_amount TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  fx_snapshot_id TEXT REFERENCES fx_rate_snapshots(id),
  reporting_cost TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ordered'
);

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  base_unit_code TEXT NOT NULL,
  min_stock_level TEXT NOT NULL DEFAULT '5.0000',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS materials_clinic_sku_idx ON materials(clinic_id, sku);

CREATE TABLE IF NOT EXISTS stock_locations (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchase_invoices (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  invoice_number TEXT NOT NULL,
  invoice_date TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  fx_snapshot_id TEXT REFERENCES fx_rate_snapshots(id),
  subtotal TEXT NOT NULL,
  discount_amount TEXT NOT NULL DEFAULT '0.0000',
  shipping_and_tax TEXT NOT NULL DEFAULT '0.0000',
  total_amount TEXT NOT NULL,
  reporting_total TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchase_invoice_lines (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  purchase_invoice_id TEXT NOT NULL REFERENCES purchase_invoices(id),
  material_id TEXT NOT NULL REFERENCES materials(id),
  pack_description TEXT NOT NULL,
  quantity_packs TEXT NOT NULL,
  base_units_per_pack TEXT NOT NULL,
  total_base_units TEXT NOT NULL,
  unit_price_per_pack TEXT NOT NULL,
  line_discount TEXT NOT NULL DEFAULT '0.0000',
  allocated_extra_cost TEXT NOT NULL DEFAULT '0.0000',
  line_total TEXT NOT NULL,
  lot_number TEXT NOT NULL,
  expiry_date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goods_receipts (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  purchase_invoice_id TEXT NOT NULL REFERENCES purchase_invoices(id),
  location_id TEXT NOT NULL REFERENCES stock_locations(id),
  receipt_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  approved_by TEXT REFERENCES users(id),
  approved_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lots (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  location_id TEXT NOT NULL REFERENCES stock_locations(id),
  material_id TEXT NOT NULL REFERENCES materials(id),
  supplier_id TEXT REFERENCES suppliers(id),
  goods_receipt_id TEXT REFERENCES goods_receipts(id),
  lot_number TEXT NOT NULL,
  purchase_date TEXT,
  expiry_date TEXT NOT NULL,
  purchase_unit TEXT,
  conversion_factor TEXT NOT NULL DEFAULT '1.0000',
  initial_base_qty TEXT NOT NULL,
  remaining_base_qty TEXT NOT NULL,
  unit_cost_original TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  fx_snapshot_id TEXT REFERENCES fx_rate_snapshots(id),
  unit_cost_reporting TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lots_fefo_idx ON lots(clinic_id, material_id, status, expiry_date);

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  material_id TEXT NOT NULL REFERENCES materials(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  movement_type TEXT NOT NULL,
  quantity_base TEXT NOT NULL,
  unit_cost_reporting TEXT NOT NULL,
  total_cost_reporting TEXT NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  reason TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS stock_movements_clinic_created_idx ON stock_movements(clinic_id, created_at);

CREATE TABLE IF NOT EXISTS stock_reservations (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  execution_id TEXT NOT NULL REFERENCES procedure_executions(id),
  material_id TEXT NOT NULL REFERENCES materials(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  quantity_base TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'reserved',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS stock_res_lot_status_idx ON stock_reservations(clinic_id, lot_id, status);

CREATE TABLE IF NOT EXISTS material_consumptions (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  execution_id TEXT NOT NULL REFERENCES procedure_executions(id),
  material_id TEXT NOT NULL REFERENCES materials(id),
  lot_id TEXT NOT NULL REFERENCES lots(id),
  stock_movement_id TEXT NOT NULL UNIQUE REFERENCES stock_movements(id),
  consumption_type TEXT NOT NULL DEFAULT 'THERAPEUTIC',
  quantity_base TEXT NOT NULL,
  unit_cost_original TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  unit_cost_reporting TEXT NOT NULL,
  total_cost_reporting TEXT NOT NULL,
  is_exceptional_override INTEGER NOT NULL DEFAULT 0,
  override_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS patient_invoices (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  invoice_number TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  fx_snapshot_id TEXT NOT NULL REFERENCES fx_rate_snapshots(id),
  subtotal TEXT NOT NULL,
  discount_amount TEXT NOT NULL DEFAULT '0.0000',
  credit_note_total TEXT NOT NULL DEFAULT '0.0000',
  total_amount TEXT NOT NULL,
  paid_amount TEXT NOT NULL DEFAULT '0.0000',
  balance_due TEXT NOT NULL,
  reporting_total TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued',
  issued_by TEXT REFERENCES users(id),
  issued_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS patient_invoices_clinic_num_idx ON patient_invoices(clinic_id, invoice_number);

CREATE TABLE IF NOT EXISTS invoice_lines (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  invoice_id TEXT NOT NULL REFERENCES patient_invoices(id),
  execution_id TEXT REFERENCES procedure_executions(id),
  description TEXT NOT NULL,
  quantity TEXT NOT NULL DEFAULT '1.0000',
  unit_price TEXT NOT NULL,
  discount_amount TEXT NOT NULL DEFAULT '0.0000',
  line_total TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_notes (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  invoice_id TEXT NOT NULL REFERENCES patient_invoices(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  credit_number TEXT NOT NULL,
  amount TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  fx_snapshot_id TEXT NOT NULL REFERENCES fx_rate_snapshots(id),
  reporting_amount TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cash_accounts (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  account_type TEXT NOT NULL DEFAULT 'cash',
  currency_code TEXT NOT NULL,
  current_balance TEXT NOT NULL DEFAULT '0.0000',
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  invoice_id TEXT NOT NULL REFERENCES patient_invoices(id),
  cash_account_id TEXT NOT NULL REFERENCES cash_accounts(id),
  amount TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  fx_snapshot_id TEXT NOT NULL REFERENCES fx_rate_snapshots(id),
  reporting_amount TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  reference_note TEXT,
  received_by TEXT REFERENCES users(id),
  received_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  invoice_id TEXT NOT NULL REFERENCES patient_invoices(id),
  cash_account_id TEXT NOT NULL REFERENCES cash_accounts(id),
  amount TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  fx_snapshot_id TEXT NOT NULL REFERENCES fx_rate_snapshots(id),
  reporting_amount TEXT NOT NULL,
  reason TEXT NOT NULL,
  processed_by TEXT REFERENCES users(id),
  processed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  cash_account_id TEXT NOT NULL REFERENCES cash_accounts(id),
  amount TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  fx_snapshot_id TEXT NOT NULL REFERENCES fx_rate_snapshots(id),
  reporting_amount TEXT NOT NULL,
  expense_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cash_ledger_entries (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  cash_account_id TEXT NOT NULL REFERENCES cash_accounts(id),
  entry_type TEXT NOT NULL,
  amount TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  fx_snapshot_id TEXT NOT NULL REFERENCES fx_rate_snapshots(id),
  reporting_amount TEXT NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS overhead_policies (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  name TEXT NOT NULL,
  allocation_basis TEXT NOT NULL DEFAULT 'per_hour',
  rate_amount TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS cash_shift_closings (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  branch_id TEXT NOT NULL REFERENCES branches(id),
  cash_account_id TEXT NOT NULL REFERENCES cash_accounts(id),
  currency_code TEXT NOT NULL,
  closing_date TEXT NOT NULL,
  opening_balance TEXT NOT NULL,
  cash_in TEXT NOT NULL DEFAULT '0.0000',
  cash_out TEXT NOT NULL DEFAULT '0.0000',
  cash_transfers TEXT NOT NULL DEFAULT '0.0000',
  expected_cash TEXT NOT NULL,
  actual_counted_cash TEXT NOT NULL,
  variance TEXT NOT NULL,
  variance_reason TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  submitted_by TEXT NOT NULL REFERENCES users(id),
  reviewed_by TEXT REFERENCES users(id),
  approved_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cash_closings_clinic_date_idx ON cash_shift_closings(clinic_id, closing_date);

CREATE TABLE IF NOT EXISTS cost_snapshots (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  execution_id TEXT NOT NULL REFERENCES procedure_executions(id),
  currency_code TEXT NOT NULL DEFAULT 'USD',
  materials_cost TEXT NOT NULL,
  labor_cost TEXT NOT NULL,
  external_lab_cost TEXT NOT NULL,
  overhead_cost TEXT NOT NULL,
  depreciation_cost TEXT NOT NULL,
  total_actual_cost TEXT NOT NULL,
  net_revenue TEXT NOT NULL,
  profit TEXT NOT NULL,
  margin_percent TEXT,
  is_incomplete INTEGER NOT NULL DEFAULT 0,
  incomplete_reason TEXT,
  calculated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS cost_snapshots_execution_idx ON cost_snapshots(execution_id);

CREATE TABLE IF NOT EXISTS notification_templates (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  code TEXT NOT NULL,
  body_ar TEXT NOT NULL,
  body_en TEXT NOT NULL,
  variables_schema TEXT NOT NULL DEFAULT '["clinic_name","date","time","confirm_code"]',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS patient_notification_preferences (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  opt_in_status INTEGER NOT NULL DEFAULT 0,
  consent_recorded_at TEXT,
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS patient_notif_pref_idx ON patient_notification_preferences(clinic_id, patient_id, channel);

CREATE TABLE IF NOT EXISTS notification_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  appointment_id TEXT NOT NULL REFERENCES appointments(id),
  patient_id TEXT NOT NULL REFERENCES patients(id),
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  template_id TEXT NOT NULL REFERENCES notification_templates(id),
  window_label TEXT NOT NULL DEFAULT '24h',
  scheduled_for TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  skip_or_cancel_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS notif_job_idempotency_idx ON notification_jobs(clinic_id, idempotency_key);

CREATE TABLE IF NOT EXISTS notification_delivery_logs (
  id TEXT PRIMARY KEY NOT NULL,
  clinic_id TEXT NOT NULL REFERENCES clinics(id),
  job_id TEXT NOT NULL REFERENCES notification_jobs(id),
  provider_message_id TEXT,
  attempt_no INTEGER NOT NULL,
  response_code TEXT NOT NULL,
  error_summary TEXT,
  occurred_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backup_history (
  id TEXT PRIMARY KEY NOT NULL,
  filename TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  trigger_type TEXT NOT NULL DEFAULT 'manual',
  verified INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
`;

export function runMigrations(): void {
  assertMigrationModeCompatible();

  // Safe pre-check for legacy databases that may already have idempotency_keys without the unique index
  const existingTable = sqlite
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'idempotency_keys'`)
    .get() as { name: string } | undefined;

  if (existingTable) {
    const dupRow = sqlite
      .prepare(
        `SELECT clinic_id, key, COUNT(*) AS cnt
         FROM idempotency_keys
         GROUP BY clinic_id, key
         HAVING COUNT(*) > 1
         LIMIT 1`,
      )
      .get() as { clinic_id: string; key: string; cnt: number } | undefined;
    if (dupRow) {
      throw new Error(
        `Migration aborted: duplicate idempotency_keys found for clinic_id=${dupRow.clinic_id}, key=${dupRow.key} (count=${dupRow.cnt}).`,
      );
    }
  }

  sqlite.exec(MIGRATION_SQL);

  // Safe idempotent column migration for existing databases
  const idemCols = sqlite.prepare(`PRAGMA table_info(idempotency_keys)`).all() as Array<{ name: string }>;
  if (!idemCols.some((c) => c.name === 'request_hash')) {
    sqlite.exec(`ALTER TABLE idempotency_keys ADD COLUMN request_hash TEXT;`);
  }
  const patientCols = sqlite.prepare(`PRAGMA table_info(patients)`).all() as Array<{ name: string }>;
  if (!patientCols.some((c) => c.name === 'is_sample')) {
    sqlite.exec(`ALTER TABLE patients ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!patientCols.some((c) => c.name === 'date_of_birth')) {
    sqlite.exec(`ALTER TABLE patients ADD COLUMN date_of_birth TEXT;`);
  }
  if (!patientCols.some((c) => c.name === 'archived_at')) {
    sqlite.exec(`ALTER TABLE patients ADD COLUMN archived_at TEXT;`);
  }
  sqlite.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS idempotency_clinic_key_idx ON idempotency_keys(clinic_id, key);`,
  );

  // Price Book & Automatic Treatment Cost Estimation tables (idempotent)
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS price_book_items (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'material',
      unit TEXT NOT NULL DEFAULT 'unit',
      pack_size TEXT NOT NULL DEFAULT '1',
      units_per_pack TEXT NOT NULL DEFAULT '1.0000',
      pack_price TEXT NOT NULL DEFAULT '0.0000',
      unit_cost TEXT NOT NULL DEFAULT '0.0000',
      sale_price TEXT,
      currency_code TEXT NOT NULL DEFAULT 'USD',
      supplier_name TEXT,
      effective_date TEXT NOT NULL,
      material_id TEXT REFERENCES materials(id),
      is_sample_default INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS price_book_clinic_code_idx ON price_book_items(clinic_id, code);

    CREATE TABLE IF NOT EXISTS cost_estimator_settings (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      chair_cost_per_hour TEXT NOT NULL DEFAULT '12.0000',
      dentist_cost_per_hour TEXT NOT NULL DEFAULT '25.0000',
      assistant_cost_per_hour TEXT NOT NULL DEFAULT '8.0000',
      include_chair_time INTEGER NOT NULL DEFAULT 1,
      include_staff_time INTEGER NOT NULL DEFAULT 0,
      overhead_mode TEXT NOT NULL DEFAULT 'percent',
      overhead_value TEXT NOT NULL DEFAULT '10.0000',
      default_target_margin_pct TEXT NOT NULL DEFAULT '45.0000',
      rounding_step TEXT NOT NULL DEFAULT '0.0100',
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS cost_est_settings_clinic_idx ON cost_estimator_settings(clinic_id);

    CREATE TABLE IF NOT EXISTS cost_estimate_templates (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      code TEXT NOT NULL,
      procedure_type TEXT NOT NULL,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      default_minutes INTEGER NOT NULL DEFAULT 45,
      bom_items_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS cost_est_tpl_clinic_code_idx ON cost_estimate_templates(clinic_id, code);

    CREATE TABLE IF NOT EXISTS cost_estimates (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      patient_id TEXT REFERENCES patients(id),
      treatment_plan_id TEXT REFERENCES treatment_plans(id),
      estimate_number TEXT NOT NULL,
      title TEXT NOT NULL,
      tooth_number TEXT NOT NULL,
      arch TEXT NOT NULL,
      tooth_type TEXT NOT NULL,
      canals_count INTEGER NOT NULL DEFAULT 1,
      sealer_type TEXT NOT NULL DEFAULT 'bioceramic',
      filling_surfaces TEXT NOT NULL DEFAULT 'MOD',
      crown_type TEXT NOT NULL DEFAULT 'zirconia',
      currency_code TEXT NOT NULL DEFAULT 'USD',
      fx_rate_snapshot TEXT NOT NULL DEFAULT '1.000000',
      direct_materials_cost TEXT NOT NULL DEFAULT '0.0000',
      lab_cost TEXT NOT NULL DEFAULT '0.0000',
      consumables_cost TEXT NOT NULL DEFAULT '0.0000',
      chair_staff_cost TEXT NOT NULL DEFAULT '0.0000',
      overhead_cost TEXT NOT NULL DEFAULT '0.0000',
      total_estimated_cost TEXT NOT NULL DEFAULT '0.0000',
      estimated_cost_low TEXT NOT NULL DEFAULT '0.0000',
      estimated_cost_high TEXT NOT NULL DEFAULT '0.0000',
      target_margin_pct TEXT NOT NULL DEFAULT '45.0000',
      suggested_patient_price TEXT NOT NULL DEFAULT '0.0000',
      approved_patient_price TEXT NOT NULL DEFAULT '0.0000',
      discount_amount TEXT NOT NULL DEFAULT '0.0000',
      tax_percent TEXT NOT NULL DEFAULT '0.0000',
      tax_amount TEXT NOT NULL DEFAULT '0.0000',
      net_patient_total TEXT NOT NULL DEFAULT '0.0000',
      estimated_profit TEXT NOT NULL DEFAULT '0.0000',
      estimated_margin_pct TEXT NOT NULL DEFAULT '0.0000',
      assumptions_json TEXT NOT NULL DEFAULT '[]',
      price_book_snapshot_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'saved',
      created_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cost_estimate_items (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      estimate_id TEXT NOT NULL REFERENCES cost_estimates(id),
      price_book_item_id TEXT REFERENCES price_book_items(id),
      material_id TEXT REFERENCES materials(id),
      section TEXT NOT NULL,
      procedure_group TEXT NOT NULL,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      unit TEXT NOT NULL,
      quantity TEXT NOT NULL,
      unit_cost TEXT NOT NULL,
      line_total TEXT NOT NULL,
      currency_code TEXT NOT NULL DEFAULT 'USD',
      original_unit_cost TEXT NOT NULL,
      is_manual_override INTEGER NOT NULL DEFAULT 0,
      basis_note TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS owner_claims (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      claimed_by_email TEXT NOT NULL,
      consumed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY NOT NULL,
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
  `);

  try {
    sqlite.exec(`ALTER TABLE clinics ADD COLUMN timezone TEXT DEFAULT 'Asia/Kuwait';`);
  } catch {
    // ignore if already exists
  }

  // Full-text search index (FTS5) for lightning-fast Ctrl+K patient search
  ensurePatientFtsTable(sqlite);
}

export function ensurePatientFtsTable(targetSqlite = sqlite): boolean {
  try {
    targetSqlite.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS patients_fts USING fts5(
        patient_id UNINDEXED,
        clinic_id UNINDEXED,
        file_number,
        full_name,
        full_name_ar,
        phone,
        notes,
        tokenize='unicode61'
      );
      CREATE TRIGGER IF NOT EXISTS patients_ai AFTER INSERT ON patients BEGIN
        INSERT INTO patients_fts(patient_id, clinic_id, file_number, full_name, full_name_ar, phone, notes)
        VALUES (new.id, new.clinic_id, new.file_number, new.full_name, new.full_name_ar, new.phone, COALESCE(new.notes, ''));
      END;
      CREATE TRIGGER IF NOT EXISTS patients_ad AFTER DELETE ON patients BEGIN
        DELETE FROM patients_fts WHERE patient_id = old.id;
      END;
      CREATE TRIGGER IF NOT EXISTS patients_au AFTER UPDATE ON patients BEGIN
        DELETE FROM patients_fts WHERE patient_id = old.id;
        INSERT INTO patients_fts(patient_id, clinic_id, file_number, full_name, full_name_ar, phone, notes)
        VALUES (new.id, new.clinic_id, new.file_number, new.full_name, new.full_name_ar, new.phone, COALESCE(new.notes, ''));
      END;
    `);
    return true;
  } catch (err) {
    console.warn('FTS5 virtual table unavailable in this SQLite build; falling back to LIKE search:', err);
    try {
      targetSqlite.exec(`
        DROP TRIGGER IF EXISTS patients_ai;
        DROP TRIGGER IF EXISTS patients_ad;
        DROP TRIGGER IF EXISTS patients_au;
      `);
    } catch {
      // ignore trigger drop error
    }
    return false;
  }
}

export function rebuildPatientFts(): void {
  try {
    sqlite.exec(`DELETE FROM patients_fts;`);
    sqlite.exec(`
      INSERT INTO patients_fts(patient_id, clinic_id, file_number, full_name, full_name_ar, phone, notes)
      SELECT id, clinic_id, file_number, full_name, full_name_ar, phone, COALESCE(notes, '') FROM patients;
    `);
  } catch {
    // ignore if FTS5 not available
  }
}
