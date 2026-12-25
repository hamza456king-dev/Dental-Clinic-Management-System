import crypto from 'crypto';
import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  index,
} from 'drizzle-orm/sqlite-core';

const uuid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

// ============================================================================
// 1. ORGANIZATION, LOCAL TENANCY, USERS & RBAC (SQLite Offline-First)
//    Preserves all 61 core table names & relations from Dental Clinic OS.
//    Decimal/monetary values are stored as exact TEXT strings for Decimal math.
// ============================================================================

export const clinics = sqliteTable('clinics', {
  id: text('id').primaryKey().$defaultFn(uuid),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  baseCurrency: text('base_currency').notNull().default('USD'),
  reportingCurrency: text('reporting_currency').notNull().default('USD'),
  defaultToothScheme: text('default_tooth_scheme').notNull().default('FDI'),
  phone: text('phone'),
  address: text('address'),
  addressAr: text('address_ar'),
  logoDataUrl: text('logo_data_url'),
  taxRatePercent: text('tax_rate_percent').notNull().default('0.00'),
  licenseKey: text('license_key'),
  inactivityLockMinutes: integer('inactivity_lock_minutes').notNull().default(15),
  timezone: text('timezone').default('Asia/Kuwait'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const branches = sqliteTable('branches', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  address: text('address'),
  phone: text('phone'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const chairs = sqliteTable('chairs', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const workingHours = sqliteTable('working_hours', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  dayOfWeek: integer('day_of_week').notNull(), // 0 = Sunday .. 6 = Saturday
  openTime: text('open_time').notNull(), // HH:MM
  closeTime: text('close_time').notNull(), // HH:MM
  isClosed: integer('is_closed', { mode: 'boolean' }).notNull().default(false),
});

export const roles = sqliteTable('roles', {
  id: text('id').primaryKey().$defaultFn(uuid),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
});

export const permissions = sqliteTable('permissions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
});

export const rolePermissions = sqliteTable('role_permissions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  roleId: text('role_id').references(() => roles.id).notNull(),
  permissionId: text('permission_id').references(() => permissions.id).notNull(),
});

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id),
    firebaseUid: text('firebase_uid').unique(),
    username: text('username').unique(),
    email: text('email').notNull(),
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull(),
    fullNameAr: text('full_name_ar').notNull(),
    role: text('role').notNull().default('dentist'),
    specialty: text('specialty'),
    hourlyRate: text('hourly_rate').notNull().default('20.0000'),
    hourlyRateCurrency: text('hourly_rate_currency').notNull().default('USD'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: text('locked_until'),
    lastLoginAt: text('last_login_at'),
    preferences: text('preferences', { mode: 'json' })
      .$type<{
        odontogramMode?: '3d' | '2d';
        toothScheme?: 'FDI' | 'Universal';
        theme?: 'light' | 'dark';
        fontScale?: 'normal' | 'large';
      }>()
      .default({}),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('users_clinic_email_idx').on(t.clinicId, t.email)],
);

export const userRoles = sqliteTable('user_roles', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  userId: text('user_id').references(() => users.id).notNull(),
  roleId: text('role_id').references(() => roles.id).notNull(),
});

// Local session store for instant logout / revocation / device tracking
export const localSessions = sqliteTable('local_sessions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  userId: text('user_id').references(() => users.id).notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  deviceInfo: text('device_info'),
  ipAddress: text('ip_address'),
  lastActivityAt: text('last_activity_at').notNull().$defaultFn(nowIso),
  expiresAt: text('expires_at').notNull(),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    actorUserId: text('actor_user_id').references(() => users.id),
    actorEmail: text('actor_email').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    beforeState: text('before_state', { mode: 'json' }),
    afterState: text('after_state', { mode: 'json' }),
    reason: text('reason'),
    chainSeq: integer('chain_seq'),
    payloadHash: text('payload_hash'),
    prevHash: text('prev_hash'),
    entryHash: text('entry_hash'),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('audit_clinic_created_idx').on(t.clinicId, t.createdAt)],
);

export const idempotencyKeys = sqliteTable(
  'idempotency_keys',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    key: text('key').notNull(),
    endpoint: text('endpoint').notNull(),
    requestHash: text('request_hash'),
    statusCode: integer('status_code').notNull(),
    responseBody: text('response_body', { mode: 'json' }).notNull(),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('idempotency_clinic_key_idx').on(t.clinicId, t.key)],
);

// ============================================================================
// 2. PATIENTS, APPOINTMENTS & ELECTRONIC DENTAL RECORD (EDR)
// ============================================================================

export const patients = sqliteTable(
  'patients',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id),
    fileNumber: text('file_number').notNull(),
    fullName: text('full_name').notNull(),
    fullNameAr: text('full_name_ar').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    gender: text('gender').notNull().default('male'),
    dateOfBirth: text('date_of_birth'),
    nationalId: text('national_id'),
    address: text('address'),
    bloodType: text('blood_type'),
    emergencyContactName: text('emergency_contact_name'),
    emergencyContactPhone: text('emergency_contact_phone'),
    referralSource: text('referral_source'),
    primaryDentistId: text('primary_dentist_id').references(() => users.id),
    notes: text('notes'),
    isSample: integer('is_sample', { mode: 'boolean' }).notNull().default(false),
    archivedAt: text('archived_at'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('patients_clinic_file_idx').on(t.clinicId, t.fileNumber)],
);

export const medicalHistories = sqliteTable(
  'medical_histories',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    chronicDiseases: text('chronic_diseases'),
    surgeries: text('surgeries'),
    bloodType: text('blood_type'),
    bleedingDisorder: integer('bleeding_disorder', { mode: 'boolean' }).notNull().default(false),
    diabetes: integer('diabetes', { mode: 'boolean' }).notNull().default(false),
    hypertension: integer('hypertension', { mode: 'boolean' }).notNull().default(false),
    cardiacCondition: integer('cardiac_condition', { mode: 'boolean' }).notNull().default(false),
    respiratoryCondition: integer('respiratory_condition', { mode: 'boolean' }).notNull().default(false),
    bloodThinners: integer('blood_thinners', { mode: 'boolean' }).notNull().default(false),
    smokingStatus: text('smoking_status'), // never | former | current
    habits: text('habits'),
    asaClass: text('asa_class'), // ASA I .. V
    pregnancyStatus: text('pregnancy_status'),
    versionNumber: integer('version_number').notNull().default(1),
    updatedBy: text('updated_by').references(() => users.id),
    updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('medical_histories_clinic_patient_idx').on(t.clinicId, t.patientId)],
);

export const medicalHistoryVersions = sqliteTable('medical_history_versions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  versionNumber: integer('version_number').notNull(),
  snapshot: text('snapshot', { mode: 'json' }).notNull(),
  changeNote: text('change_note'),
  recordedBy: text('recorded_by').references(() => users.id),
  recordedAt: text('recorded_at').notNull().$defaultFn(nowIso),
});

export const allergies = sqliteTable('allergies', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  allergen: text('allergen').notNull(),
  severity: text('severity').notNull().default('moderate'),
  reaction: text('reaction'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  recordedAt: text('recorded_at').notNull().$defaultFn(nowIso),
});

export const patientMedications = sqliteTable('patient_medications', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  medicationName: text('medication_name').notNull(),
  dosage: text('dosage'),
  frequency: text('frequency'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  recordedAt: text('recorded_at').notNull().$defaultFn(nowIso),
});

export const consents = sqliteTable('consents', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  title: text('title').notNull(),
  procedureCategory: text('procedure_category').notNull(),
  signedByName: text('signed_by_name').notNull(),
  status: text('status').notNull().default('signed'),
  signedAt: text('signed_at').notNull().$defaultFn(nowIso),
});

export const prescriptions = sqliteTable('prescriptions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  encounterId: text('encounter_id').references(() => encounters.id),
  dentistId: text('dentist_id').references(() => users.id).notNull(),
  medications: text('medications', { mode: 'json' })
    .$type<Array<{ name: string; dosage: string; frequency: string; duration: string; notes?: string }>>()
    .notNull()
    .default([]),
  instructions: text('instructions'),
  issuedAt: text('issued_at').notNull().$defaultFn(nowIso),
});

export const attachments = sqliteTable('attachments', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  encounterId: text('encounter_id').references(() => encounters.id),
  toothNumber: text('tooth_number'),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  storageKey: text('storage_key').notNull(),
  sha256: text('sha256'),
  category: text('category').notNull().default('xray'), // panoramic | periapical | bitewing | intraoral | extraoral | consent | document | xray | photo
  notes: text('notes'),
  capturedAt: text('captured_at'),
  uploadedBy: text('uploaded_by').references(() => users.id),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const appointments = sqliteTable(
  'appointments',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    dentistId: text('dentist_id').references(() => users.id).notNull(),
    chairId: text('chair_id').references(() => chairs.id).notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    status: text('status').notNull().default('scheduled'),
    reason: text('reason').notNull(),
    notes: text('notes'),
    encounterId: text('encounter_id'),
    createdBy: text('created_by').references(() => users.id),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('appointments_clinic_start_idx').on(t.clinicId, t.startTime)],
);

export const appointmentStatusHistory = sqliteTable('appointment_status_history', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  appointmentId: text('appointment_id').references(() => appointments.id).notNull(),
  fromStatus: text('from_status'),
  toStatus: text('to_status').notNull(),
  changedBy: text('changed_by').references(() => users.id),
  reason: text('reason'),
  changedAt: text('changed_at').notNull().$defaultFn(nowIso),
});

export const encounters = sqliteTable('encounters', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  appointmentId: text('appointment_id').references(() => appointments.id),
  dentistId: text('dentist_id').references(() => users.id).notNull(),
  chairId: text('chair_id').references(() => chairs.id),
  status: text('status').notNull().default('open'),
  chiefComplaint: text('chief_complaint'),
  examinationFindings: text('examination_findings'),
  startedAt: text('started_at').notNull().$defaultFn(nowIso),
  closedAt: text('closed_at'),
});

export const clinicalNotes = sqliteTable('clinical_notes', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  encounterId: text('encounter_id').references(() => encounters.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  authorId: text('author_id').references(() => users.id).notNull(),
  status: text('status').notNull().default('draft'),
  currentVersion: integer('current_version').notNull().default(1),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
  approvedAt: text('approved_at'),
});

export const clinicalNoteVersions = sqliteTable('clinical_note_versions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  clinicalNoteId: text('clinical_note_id').references(() => clinicalNotes.id).notNull(),
  versionNumber: integer('version_number').notNull(),
  content: text('content').notNull(),
  authorId: text('author_id').references(() => users.id).notNull(),
  changeReason: text('change_reason'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const diagnoses = sqliteTable('diagnoses', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  encounterId: text('encounter_id').references(() => encounters.id).notNull(),
  toothNumber: text('tooth_number'),
  icdCode: text('icd_code'),
  description: text('description').notNull(),
  recordedBy: text('recorded_by').references(() => users.id),
  recordedAt: text('recorded_at').notNull().$defaultFn(nowIso),
});

export const vitalSigns = sqliteTable('vital_signs', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  encounterId: text('encounter_id').references(() => encounters.id).notNull(),
  bloodPressure: text('blood_pressure'),
  pulse: integer('pulse'),
  temperature: text('temperature'),
  oxygenSat: integer('oxygen_sat'),
  recordedAt: text('recorded_at').notNull().$defaultFn(nowIso),
});

export const odontograms = sqliteTable(
  'odontograms',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    scheme: text('scheme').notNull().default('FDI'),
    dentitionType: text('dentition_type').notNull().default('permanent'),
    updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('odontograms_clinic_patient_idx').on(t.clinicId, t.patientId)],
);

export const toothFindings = sqliteTable('tooth_findings', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  odontogramId: text('odontogram_id').references(() => odontograms.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  toothNumber: text('tooth_number').notNull(),
  condition: text('condition').notNull().default('healthy'),
  surfaces: text('surfaces', { mode: 'json' }).$type<string[]>().notNull().default([]),
  status: text('status').notNull().default('current'), // current | planned | completed
  notes: text('notes'),
  executionId: text('execution_id'),
  recordedBy: text('recorded_by').references(() => users.id),
  recordedAt: text('recorded_at').notNull().$defaultFn(nowIso),
  updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
});

// Immutable history events enabling Historical Odontogram time-slider & Before/After
export const toothHistoryEvents = sqliteTable(
  'tooth_history_events',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    toothNumber: text('tooth_number').notNull(),
    condition: text('condition').notNull(),
    surfaces: text('surfaces', { mode: 'json' }).$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('completed'), // planned | in_progress | completed | current
    executionId: text('execution_id'),
    procedureName: text('procedure_name'),
    costUsd: text('cost_usd'),
    notes: text('notes'),
    recordedBy: text('recorded_by').references(() => users.id),
    occurredAt: text('occurred_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('tooth_history_patient_date_idx').on(t.clinicId, t.patientId, t.occurredAt)],
);

// ============================================================================
// 3. PROCEDURE TEMPLATES (VERSIONED), TREATMENT PLANS & PROCEDURE EXECUTION
// ============================================================================

export const procedureTemplates = sqliteTable(
  'procedure_templates',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    nameAr: text('name_ar').notNull(),
    category: text('category').notNull(),
    defaultPrice: text('default_price').notNull(),
    currencyCode: text('currency_code').notNull().default('USD'),
    currentVersionNumber: integer('current_version_number').notNull().default(1),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('templates_clinic_code_idx').on(t.clinicId, t.code)],
);

export const procedureTemplateVersions = sqliteTable('procedure_template_versions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  templateId: text('template_id').references(() => procedureTemplates.id).notNull(),
  versionNumber: integer('version_number').notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  estimatedMinutes: integer('estimated_minutes').notNull().default(30),
  defaultPrice: text('default_price').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  estimatedLaborCost: text('estimated_labor_cost').notNull().default('0.0000'),
  estimatedExternalCost: text('estimated_external_cost').notNull().default('0.0000'),
  estimatedOverheadCost: text('estimated_overhead_cost').notNull().default('0.0000'),
  materialsSpec: text('materials_spec', { mode: 'json' })
    .$type<Array<{ materialId: string; quantityBase: string; unitCode: string }>>()
    .notNull()
    .default([]),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const treatmentPlans = sqliteTable('treatment_plans', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  dentistId: text('dentist_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('proposed'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const treatmentPlanItems = sqliteTable('treatment_plan_items', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  planId: text('plan_id').references(() => treatmentPlans.id).notNull(),
  templateId: text('template_id').references(() => procedureTemplates.id).notNull(),
  templateVersionId: text('template_version_id').references(() => procedureTemplateVersions.id).notNull(),
  toothNumber: text('tooth_number'),
  surfaces: text('surfaces', { mode: 'json' }).$type<string[]>().notNull().default([]),
  quantity: text('quantity').notNull().default('1.0000'),
  estimatedUnitPrice: text('estimated_unit_price').notNull(),
  estimatedCost: text('estimated_cost').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  status: text('status').notNull().default('planned'),
  notes: text('notes'),
});

export const procedureExecutions = sqliteTable('procedure_executions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  encounterId: text('encounter_id').references(() => encounters.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  planItemId: text('plan_item_id').references(() => treatmentPlanItems.id),
  templateId: text('template_id').references(() => procedureTemplates.id).notNull(),
  templateVersionId: text('template_version_id').references(() => procedureTemplateVersions.id).notNull(),
  dentistId: text('dentist_id').references(() => users.id).notNull(),
  chairId: text('chair_id').references(() => chairs.id),
  toothNumber: text('tooth_number'),
  surfaces: text('surfaces', { mode: 'json' }).$type<string[]>().default([]),
  status: text('status').notNull().default('draft'),
  durationMinutes: integer('duration_minutes').notNull().default(30),
  agreedPrice: text('agreed_price').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id),
  reportingPrice: text('reporting_price').notNull(),
  externalLabCost: text('external_lab_cost').notNull().default('0.0000'),
  overheadCost: text('overhead_cost').notNull().default('0.0000'),
  assetDepreciationCost: text('asset_depreciation_cost').notNull().default('0.0000'),
  approvedBy: text('approved_by').references(() => users.id),
  approvedAt: text('approved_at'),
  performedAt: text('performed_at'),
  notes: text('notes'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const executionStaffTimes = sqliteTable('execution_staff_times', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  executionId: text('execution_id').references(() => procedureExecutions.id).notNull(),
  staffUserId: text('staff_user_id').references(() => users.id).notNull(),
  roleLabel: text('role_label').notNull().default('dentist'),
  minutesWorked: integer('minutes_worked').notNull(),
  hourlyRateSnapshot: text('hourly_rate_snapshot').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  totalLaborCost: text('total_labor_cost').notNull(),
});

export const externalServiceCases = sqliteTable('external_service_cases', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  executionId: text('execution_id').references(() => procedureExecutions.id).notNull(),
  labName: text('lab_name').notNull(),
  caseType: text('case_type').notNull(),
  costAmount: text('cost_amount').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id),
  reportingCost: text('reporting_cost').notNull(),
  status: text('status').notNull().default('ordered'),
});

// ============================================================================
// 4. MATERIALS, PURCHASING, LOTS & FEFO INVENTORY
// ============================================================================

export const materials = sqliteTable(
  'materials',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    nameAr: text('name_ar').notNull(),
    category: text('category').notNull(),
    baseUnitCode: text('base_unit_code').notNull(),
    minStockLevel: text('min_stock_level').notNull().default('5.0000'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('materials_clinic_sku_idx').on(t.clinicId, t.sku)],
);

export const stockLocations = sqliteTable('stock_locations', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
});

export const suppliers = sqliteTable('suppliers', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const purchaseInvoices = sqliteTable('purchase_invoices', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  supplierId: text('supplier_id').references(() => suppliers.id).notNull(),
  invoiceNumber: text('invoice_number').notNull(),
  invoiceDate: text('invoice_date').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id),
  subtotal: text('subtotal').notNull(),
  discountAmount: text('discount_amount').notNull().default('0.0000'),
  shippingAndTax: text('shipping_and_tax').notNull().default('0.0000'),
  totalAmount: text('total_amount').notNull(),
  reportingTotal: text('reporting_total').notNull(),
  status: text('status').notNull().default('posted'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const purchaseInvoiceLines = sqliteTable('purchase_invoice_lines', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  purchaseInvoiceId: text('purchase_invoice_id').references(() => purchaseInvoices.id).notNull(),
  materialId: text('material_id').references(() => materials.id).notNull(),
  packDescription: text('pack_description').notNull(),
  quantityPacks: text('quantity_packs').notNull(),
  baseUnitsPerPack: text('base_units_per_pack').notNull(),
  totalBaseUnits: text('total_base_units').notNull(),
  unitPricePerPack: text('unit_price_per_pack').notNull(),
  lineDiscount: text('line_discount').notNull().default('0.0000'),
  allocatedExtraCost: text('allocated_extra_cost').notNull().default('0.0000'),
  lineTotal: text('line_total').notNull(),
  lotNumber: text('lot_number').notNull(),
  expiryDate: text('expiry_date').notNull(),
});

export const goodsReceipts = sqliteTable('goods_receipts', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  purchaseInvoiceId: text('purchase_invoice_id').references(() => purchaseInvoices.id).notNull(),
  locationId: text('location_id').references(() => stockLocations.id).notNull(),
  receiptNumber: text('receipt_number').notNull(),
  status: text('status').notNull().default('draft'),
  approvedBy: text('approved_by').references(() => users.id),
  approvedAt: text('approved_at'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const lots = sqliteTable(
  'lots',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id).notNull(),
    locationId: text('location_id').references(() => stockLocations.id).notNull(),
    materialId: text('material_id').references(() => materials.id).notNull(),
    supplierId: text('supplier_id').references(() => suppliers.id),
    goodsReceiptId: text('goods_receipt_id').references(() => goodsReceipts.id),
    lotNumber: text('lot_number').notNull(),
    purchaseDate: text('purchase_date'),
    expiryDate: text('expiry_date').notNull(),
    purchaseUnit: text('purchase_unit'),
    conversionFactor: text('conversion_factor').notNull().default('1.0000'),
    initialBaseQty: text('initial_base_qty').notNull(),
    remainingBaseQty: text('remaining_base_qty').notNull(),
    unitCostOriginal: text('unit_cost_original').notNull(),
    currencyCode: text('currency_code').notNull().default('USD'),
    fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id),
    unitCostReporting: text('unit_cost_reporting').notNull(),
    status: text('status').notNull().default('active'),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('lots_fefo_idx').on(t.clinicId, t.materialId, t.status, t.expiryDate)],
);

export const stockMovements = sqliteTable(
  'stock_movements',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id).notNull(),
    materialId: text('material_id').references(() => materials.id).notNull(),
    lotId: text('lot_id').references(() => lots.id).notNull(),
    movementType: text('movement_type').notNull(),
    quantityBase: text('quantity_base').notNull(),
    unitCostReporting: text('unit_cost_reporting').notNull(),
    totalCostReporting: text('total_cost_reporting').notNull(),
    referenceType: text('reference_type').notNull(),
    referenceId: text('reference_id').notNull(),
    reason: text('reason'),
    createdBy: text('created_by').references(() => users.id),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('stock_movements_clinic_created_idx').on(t.clinicId, t.createdAt)],
);

export const stockReservations = sqliteTable(
  'stock_reservations',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    executionId: text('execution_id').references(() => procedureExecutions.id).notNull(),
    materialId: text('material_id').references(() => materials.id).notNull(),
    lotId: text('lot_id').references(() => lots.id).notNull(),
    quantityBase: text('quantity_base').notNull(),
    status: text('status').notNull().default('reserved'),
    createdBy: text('created_by').references(() => users.id),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('stock_res_lot_status_idx').on(t.clinicId, t.lotId, t.status)],
);

export const materialConsumptions = sqliteTable('material_consumptions', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  executionId: text('execution_id').references(() => procedureExecutions.id).notNull(),
  materialId: text('material_id').references(() => materials.id).notNull(),
  lotId: text('lot_id').references(() => lots.id).notNull(),
  stockMovementId: text('stock_movement_id').references(() => stockMovements.id).notNull().unique(),
  consumptionType: text('consumption_type').notNull().default('THERAPEUTIC'),
  quantityBase: text('quantity_base').notNull(),
  unitCostOriginal: text('unit_cost_original').notNull(),
  currencyCode: text('currency_code').notNull(),
  unitCostReporting: text('unit_cost_reporting').notNull(),
  totalCostReporting: text('total_cost_reporting').notNull(),
  isExceptionalOverride: integer('is_exceptional_override', { mode: 'boolean' }).notNull().default(false),
  overrideReason: text('override_reason'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

// ============================================================================
// 5. FINANCE, CURRENCIES, FX SNAPSHOTS & COSTING ENGINE
// ============================================================================

export const currencies = sqliteTable('currencies', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  symbol: text('symbol').notNull(),
  decimalPlaces: integer('decimal_places').notNull().default(2),
});

export const exchangeRates = sqliteTable('exchange_rates', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  fromCurrency: text('from_currency').notNull(),
  toCurrency: text('to_currency').notNull(),
  rate: text('rate').notNull(),
  source: text('source').notNull().default('manual_clinic_rate'),
  effectiveAt: text('effective_at').notNull().$defaultFn(nowIso),
  createdBy: text('created_by').references(() => users.id),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const fxRateSnapshots = sqliteTable('fx_rate_snapshots', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  fromCurrency: text('from_currency').notNull(),
  toCurrency: text('to_currency').notNull(),
  rate: text('rate').notNull(),
  source: text('source').notNull(),
  capturedAt: text('captured_at').notNull().$defaultFn(nowIso),
});

export const patientInvoices = sqliteTable(
  'patient_invoices',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    invoiceNumber: text('invoice_number').notNull(),
    currencyCode: text('currency_code').notNull().default('USD'),
    fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id).notNull(),
    subtotal: text('subtotal').notNull(),
    discountAmount: text('discount_amount').notNull().default('0.0000'),
    creditNoteTotal: text('credit_note_total').notNull().default('0.0000'),
    totalAmount: text('total_amount').notNull(),
    paidAmount: text('paid_amount').notNull().default('0.0000'),
    balanceDue: text('balance_due').notNull(),
    reportingTotal: text('reporting_total').notNull(),
    status: text('status').notNull().default('issued'),
    issuedBy: text('issued_by').references(() => users.id),
    issuedAt: text('issued_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('patient_invoices_clinic_num_idx').on(t.clinicId, t.invoiceNumber)],
);

export const invoiceLines = sqliteTable('invoice_lines', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  invoiceId: text('invoice_id').references(() => patientInvoices.id).notNull(),
  executionId: text('execution_id').references(() => procedureExecutions.id),
  description: text('description').notNull(),
  quantity: text('quantity').notNull().default('1.0000'),
  unitPrice: text('unit_price').notNull(),
  discountAmount: text('discount_amount').notNull().default('0.0000'),
  lineTotal: text('line_total').notNull(),
});

export const creditNotes = sqliteTable('credit_notes', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  invoiceId: text('invoice_id').references(() => patientInvoices.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  creditNumber: text('credit_number').notNull(),
  amount: text('amount').notNull(),
  currencyCode: text('currency_code').notNull(),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text('reporting_amount').notNull(),
  reason: text('reason').notNull(),
  createdBy: text('created_by').references(() => users.id),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const cashAccounts = sqliteTable('cash_accounts', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  accountType: text('account_type').notNull().default('cash'),
  currencyCode: text('currency_code').notNull(),
  currentBalance: text('current_balance').notNull().default('0.0000'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const payments = sqliteTable('payments', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  invoiceId: text('invoice_id').references(() => patientInvoices.id).notNull(),
  cashAccountId: text('cash_account_id').references(() => cashAccounts.id).notNull(),
  amount: text('amount').notNull(),
  currencyCode: text('currency_code').notNull(),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text('reporting_amount').notNull(),
  paymentMethod: text('payment_method').notNull().default('cash'),
  referenceNote: text('reference_note'),
  receivedBy: text('received_by').references(() => users.id),
  receivedAt: text('received_at').notNull().$defaultFn(nowIso),
});

export const refunds = sqliteTable('refunds', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id).notNull(),
  invoiceId: text('invoice_id').references(() => patientInvoices.id).notNull(),
  cashAccountId: text('cash_account_id').references(() => cashAccounts.id).notNull(),
  amount: text('amount').notNull(),
  currencyCode: text('currency_code').notNull(),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text('reporting_amount').notNull(),
  reason: text('reason').notNull(),
  processedBy: text('processed_by').references(() => users.id),
  processedAt: text('processed_at').notNull().$defaultFn(nowIso),
});

export const expenses = sqliteTable('expenses', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  branchId: text('branch_id').references(() => branches.id).notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  cashAccountId: text('cash_account_id').references(() => cashAccounts.id).notNull(),
  amount: text('amount').notNull(),
  currencyCode: text('currency_code').notNull(),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text('reporting_amount').notNull(),
  expenseDate: text('expense_date').notNull(),
  status: text('status').notNull().default('posted'),
  createdBy: text('created_by').references(() => users.id),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const cashLedgerEntries = sqliteTable('cash_ledger_entries', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  cashAccountId: text('cash_account_id').references(() => cashAccounts.id).notNull(),
  entryType: text('entry_type').notNull(),
  amount: text('amount').notNull(),
  currencyCode: text('currency_code').notNull(),
  fxSnapshotId: text('fx_snapshot_id').references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text('reporting_amount').notNull(),
  referenceType: text('reference_type').notNull(),
  referenceId: text('reference_id').notNull(),
  description: text('description').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const overheadPolicies = sqliteTable('overhead_policies', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  name: text('name').notNull(),
  allocationBasis: text('allocation_basis').notNull().default('per_hour'),
  rateAmount: text('rate_amount').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const cashShiftClosings = sqliteTable(
  'cash_shift_closings',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    branchId: text('branch_id').references(() => branches.id).notNull(),
    cashAccountId: text('cash_account_id').references(() => cashAccounts.id).notNull(),
    currencyCode: text('currency_code').notNull(),
    closingDate: text('closing_date').notNull(),
    openingBalance: text('opening_balance').notNull(),
    cashIn: text('cash_in').notNull().default('0.0000'),
    cashOut: text('cash_out').notNull().default('0.0000'),
    cashTransfers: text('cash_transfers').notNull().default('0.0000'),
    expectedCash: text('expected_cash').notNull(),
    actualCountedCash: text('actual_counted_cash').notNull(),
    variance: text('variance').notNull(),
    varianceReason: text('variance_reason'),
    status: text('status').notNull().default('submitted'),
    submittedBy: text('submitted_by').references(() => users.id).notNull(),
    reviewedBy: text('reviewed_by').references(() => users.id),
    approvedAt: text('approved_at'),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [index('cash_closings_clinic_date_idx').on(t.clinicId, t.closingDate)],
);

export const costSnapshots = sqliteTable(
  'cost_snapshots',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    executionId: text('execution_id').references(() => procedureExecutions.id).notNull(),
    currencyCode: text('currency_code').notNull().default('USD'),
    materialsCost: text('materials_cost').notNull(),
    laborCost: text('labor_cost').notNull(),
    externalLabCost: text('external_lab_cost').notNull(),
    overheadCost: text('overhead_cost').notNull(),
    depreciationCost: text('depreciation_cost').notNull(),
    totalActualCost: text('total_actual_cost').notNull(),
    netRevenue: text('net_revenue').notNull(),
    profit: text('profit').notNull(),
    marginPercent: text('margin_percent'),
    isIncomplete: integer('is_incomplete', { mode: 'boolean' }).notNull().default(false),
    incompleteReason: text('incomplete_reason'),
    calculatedAt: text('calculated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('cost_snapshots_execution_idx').on(t.executionId)],
);

// ============================================================================
// 6. OPT-IN APPOINTMENT REMINDERS (OFFLINE-SAFE, DISABLED UNLESS CONFIGURED)
// ============================================================================

export const notificationTemplates = sqliteTable('notification_templates', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  channel: text('channel').notNull().default('whatsapp'),
  code: text('code').notNull(),
  bodyAr: text('body_ar').notNull(),
  bodyEn: text('body_en').notNull(),
  variablesSchema: text('variables_schema', { mode: 'json' })
    .$type<string[]>()
    .notNull()
    .default(['clinic_name', 'date', 'time', 'confirm_code']),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

export const patientNotificationPreferences = sqliteTable(
  'patient_notification_preferences',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    channel: text('channel').notNull().default('whatsapp'),
    optInStatus: integer('opt_in_status', { mode: 'boolean' }).notNull().default(false),
    consentRecordedAt: text('consent_recorded_at'),
    updatedBy: text('updated_by').references(() => users.id),
    updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('patient_notif_pref_idx').on(t.clinicId, t.patientId, t.channel)],
);

export const notificationJobs = sqliteTable(
  'notification_jobs',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    appointmentId: text('appointment_id').references(() => appointments.id).notNull(),
    patientId: text('patient_id').references(() => patients.id).notNull(),
    channel: text('channel').notNull().default('whatsapp'),
    templateId: text('template_id').references(() => notificationTemplates.id).notNull(),
    windowLabel: text('window_label').notNull().default('24h'),
    scheduledFor: text('scheduled_for').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    status: text('status').notNull().default('QUEUED'),
    skipOrCancelReason: text('skip_or_cancel_reason'),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('notif_job_idempotency_idx').on(t.clinicId, t.idempotencyKey)],
);

export const notificationDeliveryLogs = sqliteTable('notification_delivery_logs', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  jobId: text('job_id').references(() => notificationJobs.id).notNull(),
  providerMessageId: text('provider_message_id'),
  attemptNo: integer('attempt_no').notNull(),
  responseCode: text('response_code').notNull(),
  errorSummary: text('error_summary'),
  occurredAt: text('occurred_at').notNull().$defaultFn(nowIso),
});

export const backupHistory = sqliteTable('backup_history', {
  id: text('id').primaryKey().$defaultFn(uuid),
  filename: text('filename').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  sha256: text('sha256').notNull(),
  triggerType: text('trigger_type').notNull().default('manual'), // auto | manual | pre_restore
  verified: integer('verified', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});

// ---------------------------------------------------------------------------
// Price Book & Automatic Treatment Cost Estimation (Local-First)
// ---------------------------------------------------------------------------
export const priceBookItems = sqliteTable(
  'price_book_items',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    nameAr: text('name_ar').notNull(),
    category: text('category').notNull().default('material'), // treatment | material | lab | consumable
    unit: text('unit').notNull().default('unit'),
    packSize: text('pack_size').notNull().default('1'),
    unitsPerPack: text('units_per_pack').notNull().default('1.0000'),
    packPrice: text('pack_price').notNull().default('0.0000'),
    unitCost: text('unit_cost').notNull().default('0.0000'),
    salePrice: text('sale_price'),
    currencyCode: text('currency_code').notNull().default('USD'),
    supplierName: text('supplier_name'),
    effectiveDate: text('effective_date').notNull(),
    materialId: text('material_id').references(() => materials.id),
    isSampleDefault: integer('is_sample_default', { mode: 'boolean' }).notNull().default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    updatedBy: text('updated_by').references(() => users.id),
    createdAt: text('created_at').notNull().$defaultFn(nowIso),
    updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('price_book_clinic_code_idx').on(t.clinicId, t.code)],
);

export const costEstimatorSettings = sqliteTable(
  'cost_estimator_settings',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    chairCostPerHour: text('chair_cost_per_hour').notNull().default('12.0000'),
    dentistCostPerHour: text('dentist_cost_per_hour').notNull().default('25.0000'),
    assistantCostPerHour: text('assistant_cost_per_hour').notNull().default('8.0000'),
    includeChairTime: integer('include_chair_time', { mode: 'boolean' }).notNull().default(true),
    includeStaffTime: integer('include_staff_time', { mode: 'boolean' }).notNull().default(false),
    overheadMode: text('overhead_mode').notNull().default('percent'), // none | percent | fixed
    overheadValue: text('overhead_value').notNull().default('10.0000'),
    defaultTargetMarginPct: text('default_target_margin_pct').notNull().default('45.0000'),
    roundingStep: text('rounding_step').notNull().default('0.0100'),
    updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('cost_est_settings_clinic_idx').on(t.clinicId)],
);

export const costEstimateTemplates = sqliteTable(
  'cost_estimate_templates',
  {
    id: text('id').primaryKey().$defaultFn(uuid),
    clinicId: text('clinic_id').references(() => clinics.id).notNull(),
    code: text('code').notNull(),
    procedureType: text('procedure_type').notNull(), // rct | composite_filling | zirconia_crown | pfm_crown | custom
    name: text('name').notNull(),
    nameAr: text('name_ar').notNull(),
    defaultMinutes: integer('default_minutes').notNull().default(45),
    bomItemsJson: text('bom_items_json').notNull().default('[]'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
  },
  (t) => [uniqueIndex('cost_est_tpl_clinic_code_idx').on(t.clinicId, t.code)],
);

export const costEstimates = sqliteTable('cost_estimates', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  patientId: text('patient_id').references(() => patients.id),
  treatmentPlanId: text('treatment_plan_id').references(() => treatmentPlans.id),
  estimateNumber: text('estimate_number').notNull(),
  title: text('title').notNull(),
  toothNumber: text('tooth_number').notNull(),
  arch: text('arch').notNull(), // upper | lower
  toothType: text('tooth_type').notNull(), // molar | premolar | anterior | primary
  canalsCount: integer('canals_count').notNull().default(1),
  sealerType: text('sealer_type').notNull().default('bioceramic'), // bioceramic | epoxy | zoe
  fillingSurfaces: text('filling_surfaces').notNull().default('MOD'), // O | MO | DO | MOD
  crownType: text('crown_type').notNull().default('zirconia'), // zirconia | pfm | emax | none
  currencyCode: text('currency_code').notNull().default('USD'),
  fxRateSnapshot: text('fx_rate_snapshot').notNull().default('1.000000'),
  directMaterialsCost: text('direct_materials_cost').notNull().default('0.0000'),
  labCost: text('lab_cost').notNull().default('0.0000'),
  consumablesCost: text('consumables_cost').notNull().default('0.0000'),
  chairStaffCost: text('chair_staff_cost').notNull().default('0.0000'),
  overheadCost: text('overhead_cost').notNull().default('0.0000'),
  totalEstimatedCost: text('total_estimated_cost').notNull().default('0.0000'),
  estimatedCostLow: text('estimated_cost_low').notNull().default('0.0000'),
  estimatedCostHigh: text('estimated_cost_high').notNull().default('0.0000'),
  targetMarginPct: text('target_margin_pct').notNull().default('45.0000'),
  suggestedPatientPrice: text('suggested_patient_price').notNull().default('0.0000'),
  approvedPatientPrice: text('approved_patient_price').notNull().default('0.0000'),
  discountAmount: text('discount_amount').notNull().default('0.0000'),
  taxPercent: text('tax_percent').notNull().default('0.0000'),
  taxAmount: text('tax_amount').notNull().default('0.0000'),
  netPatientTotal: text('net_patient_total').notNull().default('0.0000'),
  estimatedProfit: text('estimated_profit').notNull().default('0.0000'),
  estimatedMarginPct: text('estimated_margin_pct').notNull().default('0.0000'),
  assumptionsJson: text('assumptions_json').notNull().default('[]'),
  priceBookSnapshotAt: text('price_book_snapshot_at').notNull(),
  status: text('status').notNull().default('saved'), // draft | saved | approved | executed
  createdBy: text('created_by').references(() => users.id),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
  updatedAt: text('updated_at').notNull().$defaultFn(nowIso),
});

export const costEstimateItems = sqliteTable('cost_estimate_items', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  estimateId: text('estimate_id').references(() => costEstimates.id).notNull(),
  priceBookItemId: text('price_book_item_id').references(() => priceBookItems.id),
  materialId: text('material_id').references(() => materials.id),
  section: text('section').notNull(), // material | lab | consumable | time | overhead
  procedureGroup: text('procedure_group').notNull(), // rct | composite_filling | zirconia_crown | pfm_crown | custom
  name: text('name').notNull(),
  nameAr: text('name_ar').notNull(),
  unit: text('unit').notNull(),
  quantity: text('quantity').notNull(),
  unitCost: text('unit_cost').notNull(),
  lineTotal: text('line_total').notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  originalUnitCost: text('original_unit_cost').notNull(),
  isManualOverride: integer('is_manual_override', { mode: 'boolean' }).notNull().default(false),
  basisNote: text('basis_note'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const ownerClaims = sqliteTable('owner_claims', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  claimedByEmail: text('claimed_by_email').notNull(),
  consumedAt: text('consumed_at').notNull().$defaultFn(nowIso),
});

export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  id: text('id').primaryKey().$defaultFn(uuid),
  clinicId: text('clinic_id').references(() => clinics.id).notNull(),
  userId: text('user_id').references(() => users.id).notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at').notNull().$defaultFn(nowIso),
});



