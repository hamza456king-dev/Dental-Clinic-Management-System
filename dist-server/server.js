var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import cookieParser from "cookie-parser";
import path7 from "path";
import * as dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

// src/db/index.ts
import { AsyncLocalStorage } from "node:async_hooks";
import fs2 from "fs";
import path2 from "path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  allergies: () => allergies,
  appointmentStatusHistory: () => appointmentStatusHistory,
  appointments: () => appointments,
  attachments: () => attachments,
  auditLogs: () => auditLogs,
  backupHistory: () => backupHistory,
  branches: () => branches,
  cashAccounts: () => cashAccounts,
  cashLedgerEntries: () => cashLedgerEntries,
  cashShiftClosings: () => cashShiftClosings,
  chairs: () => chairs,
  clinicalNoteVersions: () => clinicalNoteVersions,
  clinicalNotes: () => clinicalNotes,
  clinics: () => clinics,
  consents: () => consents,
  costEstimateItems: () => costEstimateItems,
  costEstimateTemplates: () => costEstimateTemplates,
  costEstimates: () => costEstimates,
  costEstimatorSettings: () => costEstimatorSettings,
  costSnapshots: () => costSnapshots,
  creditNotes: () => creditNotes,
  currencies: () => currencies,
  diagnoses: () => diagnoses,
  encounters: () => encounters,
  exchangeRates: () => exchangeRates,
  executionStaffTimes: () => executionStaffTimes,
  expenses: () => expenses,
  externalServiceCases: () => externalServiceCases,
  fxRateSnapshots: () => fxRateSnapshots,
  goodsReceipts: () => goodsReceipts,
  idempotencyKeys: () => idempotencyKeys,
  invoiceLines: () => invoiceLines,
  localSessions: () => localSessions,
  lots: () => lots,
  materialConsumptions: () => materialConsumptions,
  materials: () => materials,
  medicalHistories: () => medicalHistories,
  medicalHistoryVersions: () => medicalHistoryVersions,
  notificationDeliveryLogs: () => notificationDeliveryLogs,
  notificationJobs: () => notificationJobs,
  notificationTemplates: () => notificationTemplates,
  odontograms: () => odontograms,
  overheadPolicies: () => overheadPolicies,
  ownerClaims: () => ownerClaims,
  passwordResetTokens: () => passwordResetTokens,
  patientInvoices: () => patientInvoices,
  patientMedications: () => patientMedications,
  patientNotificationPreferences: () => patientNotificationPreferences,
  patients: () => patients,
  payments: () => payments,
  permissions: () => permissions,
  prescriptions: () => prescriptions,
  priceBookItems: () => priceBookItems,
  procedureExecutions: () => procedureExecutions,
  procedureTemplateVersions: () => procedureTemplateVersions,
  procedureTemplates: () => procedureTemplates,
  purchaseInvoiceLines: () => purchaseInvoiceLines,
  purchaseInvoices: () => purchaseInvoices,
  refunds: () => refunds,
  rolePermissions: () => rolePermissions,
  roles: () => roles,
  stockLocations: () => stockLocations,
  stockMovements: () => stockMovements,
  stockReservations: () => stockReservations,
  suppliers: () => suppliers,
  toothFindings: () => toothFindings,
  toothHistoryEvents: () => toothHistoryEvents,
  treatmentPlanItems: () => treatmentPlanItems,
  treatmentPlans: () => treatmentPlans,
  userRoles: () => userRoles,
  users: () => users,
  vitalSigns: () => vitalSigns,
  workingHours: () => workingHours
});
import crypto from "crypto";
import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  index
} from "drizzle-orm/sqlite-core";
var uuid = () => crypto.randomUUID();
var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
var clinics = sqliteTable("clinics", {
  id: text("id").primaryKey().$defaultFn(uuid),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  baseCurrency: text("base_currency").notNull().default("USD"),
  reportingCurrency: text("reporting_currency").notNull().default("USD"),
  defaultToothScheme: text("default_tooth_scheme").notNull().default("FDI"),
  phone: text("phone"),
  address: text("address"),
  addressAr: text("address_ar"),
  logoDataUrl: text("logo_data_url"),
  taxRatePercent: text("tax_rate_percent").notNull().default("0.00"),
  licenseKey: text("license_key"),
  inactivityLockMinutes: integer("inactivity_lock_minutes").notNull().default(15),
  timezone: text("timezone").default("Asia/Kuwait"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var branches = sqliteTable("branches", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  address: text("address"),
  phone: text("phone"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var chairs = sqliteTable("chairs", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var workingHours = sqliteTable("working_hours", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  dayOfWeek: integer("day_of_week").notNull(),
  // 0 = Sunday .. 6 = Saturday
  openTime: text("open_time").notNull(),
  // HH:MM
  closeTime: text("close_time").notNull(),
  // HH:MM
  isClosed: integer("is_closed", { mode: "boolean" }).notNull().default(false)
});
var roles = sqliteTable("roles", {
  id: text("id").primaryKey().$defaultFn(uuid),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull()
});
var permissions = sqliteTable("permissions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  code: text("code").notNull().unique(),
  description: text("description").notNull()
});
var rolePermissions = sqliteTable("role_permissions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  roleId: text("role_id").references(() => roles.id).notNull(),
  permissionId: text("permission_id").references(() => permissions.id).notNull()
});
var users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id),
    firebaseUid: text("firebase_uid").unique(),
    username: text("username").unique(),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    fullName: text("full_name").notNull(),
    fullNameAr: text("full_name_ar").notNull(),
    role: text("role").notNull().default("dentist"),
    specialty: text("specialty"),
    hourlyRate: text("hourly_rate").notNull().default("20.0000"),
    hourlyRateCurrency: text("hourly_rate_currency").notNull().default("USD"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: text("locked_until"),
    lastLoginAt: text("last_login_at"),
    preferences: text("preferences", { mode: "json" }).$type().default({}),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("users_clinic_email_idx").on(t.clinicId, t.email)]
);
var userRoles = sqliteTable("user_roles", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  userId: text("user_id").references(() => users.id).notNull(),
  roleId: text("role_id").references(() => roles.id).notNull()
});
var localSessions = sqliteTable("local_sessions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  userId: text("user_id").references(() => users.id).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  deviceInfo: text("device_info"),
  ipAddress: text("ip_address"),
  lastActivityAt: text("last_activity_at").notNull().$defaultFn(nowIso),
  expiresAt: text("expires_at").notNull(),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    actorUserId: text("actor_user_id").references(() => users.id),
    actorEmail: text("actor_email").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeState: text("before_state", { mode: "json" }),
    afterState: text("after_state", { mode: "json" }),
    reason: text("reason"),
    chainSeq: integer("chain_seq"),
    payloadHash: text("payload_hash"),
    prevHash: text("prev_hash"),
    entryHash: text("entry_hash"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("audit_clinic_created_idx").on(t.clinicId, t.createdAt)]
);
var idempotencyKeys = sqliteTable(
  "idempotency_keys",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    key: text("key").notNull(),
    endpoint: text("endpoint").notNull(),
    requestHash: text("request_hash"),
    statusCode: integer("status_code").notNull(),
    responseBody: text("response_body", { mode: "json" }).notNull(),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("idempotency_clinic_key_idx").on(t.clinicId, t.key)]
);
var patients = sqliteTable(
  "patients",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id),
    fileNumber: text("file_number").notNull(),
    fullName: text("full_name").notNull(),
    fullNameAr: text("full_name_ar").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    gender: text("gender").notNull().default("male"),
    dateOfBirth: text("date_of_birth"),
    nationalId: text("national_id"),
    address: text("address"),
    bloodType: text("blood_type"),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactPhone: text("emergency_contact_phone"),
    referralSource: text("referral_source"),
    primaryDentistId: text("primary_dentist_id").references(() => users.id),
    notes: text("notes"),
    isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
    archivedAt: text("archived_at"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("patients_clinic_file_idx").on(t.clinicId, t.fileNumber)]
);
var medicalHistories = sqliteTable(
  "medical_histories",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    chronicDiseases: text("chronic_diseases"),
    surgeries: text("surgeries"),
    bloodType: text("blood_type"),
    bleedingDisorder: integer("bleeding_disorder", { mode: "boolean" }).notNull().default(false),
    diabetes: integer("diabetes", { mode: "boolean" }).notNull().default(false),
    hypertension: integer("hypertension", { mode: "boolean" }).notNull().default(false),
    cardiacCondition: integer("cardiac_condition", { mode: "boolean" }).notNull().default(false),
    respiratoryCondition: integer("respiratory_condition", { mode: "boolean" }).notNull().default(false),
    bloodThinners: integer("blood_thinners", { mode: "boolean" }).notNull().default(false),
    smokingStatus: text("smoking_status"),
    // never | former | current
    habits: text("habits"),
    asaClass: text("asa_class"),
    // ASA I .. V
    pregnancyStatus: text("pregnancy_status"),
    versionNumber: integer("version_number").notNull().default(1),
    updatedBy: text("updated_by").references(() => users.id),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("medical_histories_clinic_patient_idx").on(t.clinicId, t.patientId)]
);
var medicalHistoryVersions = sqliteTable("medical_history_versions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  versionNumber: integer("version_number").notNull(),
  snapshot: text("snapshot", { mode: "json" }).notNull(),
  changeNote: text("change_note"),
  recordedBy: text("recorded_by").references(() => users.id),
  recordedAt: text("recorded_at").notNull().$defaultFn(nowIso)
});
var allergies = sqliteTable("allergies", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  allergen: text("allergen").notNull(),
  severity: text("severity").notNull().default("moderate"),
  reaction: text("reaction"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  recordedAt: text("recorded_at").notNull().$defaultFn(nowIso)
});
var patientMedications = sqliteTable("patient_medications", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  medicationName: text("medication_name").notNull(),
  dosage: text("dosage"),
  frequency: text("frequency"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  recordedAt: text("recorded_at").notNull().$defaultFn(nowIso)
});
var consents = sqliteTable("consents", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  title: text("title").notNull(),
  procedureCategory: text("procedure_category").notNull(),
  signedByName: text("signed_by_name").notNull(),
  status: text("status").notNull().default("signed"),
  signedAt: text("signed_at").notNull().$defaultFn(nowIso)
});
var prescriptions = sqliteTable("prescriptions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  encounterId: text("encounter_id").references(() => encounters.id),
  dentistId: text("dentist_id").references(() => users.id).notNull(),
  medications: text("medications", { mode: "json" }).$type().notNull().default([]),
  instructions: text("instructions"),
  issuedAt: text("issued_at").notNull().$defaultFn(nowIso)
});
var attachments = sqliteTable("attachments", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  encounterId: text("encounter_id").references(() => encounters.id),
  toothNumber: text("tooth_number"),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  storageKey: text("storage_key").notNull(),
  sha256: text("sha256"),
  category: text("category").notNull().default("xray"),
  // panoramic | periapical | bitewing | intraoral | extraoral | consent | document | xray | photo
  notes: text("notes"),
  capturedAt: text("captured_at"),
  uploadedBy: text("uploaded_by").references(() => users.id),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var appointments = sqliteTable(
  "appointments",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    dentistId: text("dentist_id").references(() => users.id).notNull(),
    chairId: text("chair_id").references(() => chairs.id).notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    status: text("status").notNull().default("scheduled"),
    reason: text("reason").notNull(),
    notes: text("notes"),
    encounterId: text("encounter_id"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("appointments_clinic_start_idx").on(t.clinicId, t.startTime)]
);
var appointmentStatusHistory = sqliteTable("appointment_status_history", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  appointmentId: text("appointment_id").references(() => appointments.id).notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  changedBy: text("changed_by").references(() => users.id),
  reason: text("reason"),
  changedAt: text("changed_at").notNull().$defaultFn(nowIso)
});
var encounters = sqliteTable("encounters", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  appointmentId: text("appointment_id").references(() => appointments.id),
  dentistId: text("dentist_id").references(() => users.id).notNull(),
  chairId: text("chair_id").references(() => chairs.id),
  status: text("status").notNull().default("open"),
  chiefComplaint: text("chief_complaint"),
  examinationFindings: text("examination_findings"),
  startedAt: text("started_at").notNull().$defaultFn(nowIso),
  closedAt: text("closed_at")
});
var clinicalNotes = sqliteTable("clinical_notes", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  encounterId: text("encounter_id").references(() => encounters.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  authorId: text("author_id").references(() => users.id).notNull(),
  status: text("status").notNull().default("draft"),
  currentVersion: integer("current_version").notNull().default(1),
  content: text("content").notNull(),
  createdAt: text("created_at").notNull().$defaultFn(nowIso),
  approvedAt: text("approved_at")
});
var clinicalNoteVersions = sqliteTable("clinical_note_versions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  clinicalNoteId: text("clinical_note_id").references(() => clinicalNotes.id).notNull(),
  versionNumber: integer("version_number").notNull(),
  content: text("content").notNull(),
  authorId: text("author_id").references(() => users.id).notNull(),
  changeReason: text("change_reason"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var diagnoses = sqliteTable("diagnoses", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  encounterId: text("encounter_id").references(() => encounters.id).notNull(),
  toothNumber: text("tooth_number"),
  icdCode: text("icd_code"),
  description: text("description").notNull(),
  recordedBy: text("recorded_by").references(() => users.id),
  recordedAt: text("recorded_at").notNull().$defaultFn(nowIso)
});
var vitalSigns = sqliteTable("vital_signs", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  encounterId: text("encounter_id").references(() => encounters.id).notNull(),
  bloodPressure: text("blood_pressure"),
  pulse: integer("pulse"),
  temperature: text("temperature"),
  oxygenSat: integer("oxygen_sat"),
  recordedAt: text("recorded_at").notNull().$defaultFn(nowIso)
});
var odontograms = sqliteTable(
  "odontograms",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    scheme: text("scheme").notNull().default("FDI"),
    dentitionType: text("dentition_type").notNull().default("permanent"),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("odontograms_clinic_patient_idx").on(t.clinicId, t.patientId)]
);
var toothFindings = sqliteTable("tooth_findings", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  odontogramId: text("odontogram_id").references(() => odontograms.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  toothNumber: text("tooth_number").notNull(),
  condition: text("condition").notNull().default("healthy"),
  surfaces: text("surfaces", { mode: "json" }).$type().notNull().default([]),
  status: text("status").notNull().default("current"),
  // current | planned | completed
  notes: text("notes"),
  executionId: text("execution_id"),
  recordedBy: text("recorded_by").references(() => users.id),
  recordedAt: text("recorded_at").notNull().$defaultFn(nowIso),
  updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
});
var toothHistoryEvents = sqliteTable(
  "tooth_history_events",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    toothNumber: text("tooth_number").notNull(),
    condition: text("condition").notNull(),
    surfaces: text("surfaces", { mode: "json" }).$type().notNull().default([]),
    status: text("status").notNull().default("completed"),
    // planned | in_progress | completed | current
    executionId: text("execution_id"),
    procedureName: text("procedure_name"),
    costUsd: text("cost_usd"),
    notes: text("notes"),
    recordedBy: text("recorded_by").references(() => users.id),
    occurredAt: text("occurred_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("tooth_history_patient_date_idx").on(t.clinicId, t.patientId, t.occurredAt)]
);
var procedureTemplates = sqliteTable(
  "procedure_templates",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    nameAr: text("name_ar").notNull(),
    category: text("category").notNull(),
    defaultPrice: text("default_price").notNull(),
    currencyCode: text("currency_code").notNull().default("USD"),
    currentVersionNumber: integer("current_version_number").notNull().default(1),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("templates_clinic_code_idx").on(t.clinicId, t.code)]
);
var procedureTemplateVersions = sqliteTable("procedure_template_versions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  templateId: text("template_id").references(() => procedureTemplates.id).notNull(),
  versionNumber: integer("version_number").notNull(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  estimatedMinutes: integer("estimated_minutes").notNull().default(30),
  defaultPrice: text("default_price").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  estimatedLaborCost: text("estimated_labor_cost").notNull().default("0.0000"),
  estimatedExternalCost: text("estimated_external_cost").notNull().default("0.0000"),
  estimatedOverheadCost: text("estimated_overhead_cost").notNull().default("0.0000"),
  materialsSpec: text("materials_spec", { mode: "json" }).$type().notNull().default([]),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var treatmentPlans = sqliteTable("treatment_plans", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  dentistId: text("dentist_id").references(() => users.id).notNull(),
  title: text("title").notNull(),
  status: text("status").notNull().default("proposed"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var treatmentPlanItems = sqliteTable("treatment_plan_items", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  planId: text("plan_id").references(() => treatmentPlans.id).notNull(),
  templateId: text("template_id").references(() => procedureTemplates.id).notNull(),
  templateVersionId: text("template_version_id").references(() => procedureTemplateVersions.id).notNull(),
  toothNumber: text("tooth_number"),
  surfaces: text("surfaces", { mode: "json" }).$type().notNull().default([]),
  quantity: text("quantity").notNull().default("1.0000"),
  estimatedUnitPrice: text("estimated_unit_price").notNull(),
  estimatedCost: text("estimated_cost").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  status: text("status").notNull().default("planned"),
  notes: text("notes")
});
var procedureExecutions = sqliteTable("procedure_executions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  encounterId: text("encounter_id").references(() => encounters.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  planItemId: text("plan_item_id").references(() => treatmentPlanItems.id),
  templateId: text("template_id").references(() => procedureTemplates.id).notNull(),
  templateVersionId: text("template_version_id").references(() => procedureTemplateVersions.id).notNull(),
  dentistId: text("dentist_id").references(() => users.id).notNull(),
  chairId: text("chair_id").references(() => chairs.id),
  toothNumber: text("tooth_number"),
  surfaces: text("surfaces", { mode: "json" }).$type().default([]),
  status: text("status").notNull().default("draft"),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  agreedPrice: text("agreed_price").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id),
  reportingPrice: text("reporting_price").notNull(),
  externalLabCost: text("external_lab_cost").notNull().default("0.0000"),
  overheadCost: text("overhead_cost").notNull().default("0.0000"),
  assetDepreciationCost: text("asset_depreciation_cost").notNull().default("0.0000"),
  approvedBy: text("approved_by").references(() => users.id),
  approvedAt: text("approved_at"),
  performedAt: text("performed_at"),
  notes: text("notes"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var executionStaffTimes = sqliteTable("execution_staff_times", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  executionId: text("execution_id").references(() => procedureExecutions.id).notNull(),
  staffUserId: text("staff_user_id").references(() => users.id).notNull(),
  roleLabel: text("role_label").notNull().default("dentist"),
  minutesWorked: integer("minutes_worked").notNull(),
  hourlyRateSnapshot: text("hourly_rate_snapshot").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  totalLaborCost: text("total_labor_cost").notNull()
});
var externalServiceCases = sqliteTable("external_service_cases", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  executionId: text("execution_id").references(() => procedureExecutions.id).notNull(),
  labName: text("lab_name").notNull(),
  caseType: text("case_type").notNull(),
  costAmount: text("cost_amount").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id),
  reportingCost: text("reporting_cost").notNull(),
  status: text("status").notNull().default("ordered")
});
var materials = sqliteTable(
  "materials",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    nameAr: text("name_ar").notNull(),
    category: text("category").notNull(),
    baseUnitCode: text("base_unit_code").notNull(),
    minStockLevel: text("min_stock_level").notNull().default("5.0000"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("materials_clinic_sku_idx").on(t.clinicId, t.sku)]
);
var stockLocations = sqliteTable("stock_locations", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull()
});
var suppliers = sqliteTable("suppliers", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var purchaseInvoices = sqliteTable("purchase_invoices", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  supplierId: text("supplier_id").references(() => suppliers.id).notNull(),
  invoiceNumber: text("invoice_number").notNull(),
  invoiceDate: text("invoice_date").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id),
  subtotal: text("subtotal").notNull(),
  discountAmount: text("discount_amount").notNull().default("0.0000"),
  shippingAndTax: text("shipping_and_tax").notNull().default("0.0000"),
  totalAmount: text("total_amount").notNull(),
  reportingTotal: text("reporting_total").notNull(),
  status: text("status").notNull().default("posted"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var purchaseInvoiceLines = sqliteTable("purchase_invoice_lines", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  purchaseInvoiceId: text("purchase_invoice_id").references(() => purchaseInvoices.id).notNull(),
  materialId: text("material_id").references(() => materials.id).notNull(),
  packDescription: text("pack_description").notNull(),
  quantityPacks: text("quantity_packs").notNull(),
  baseUnitsPerPack: text("base_units_per_pack").notNull(),
  totalBaseUnits: text("total_base_units").notNull(),
  unitPricePerPack: text("unit_price_per_pack").notNull(),
  lineDiscount: text("line_discount").notNull().default("0.0000"),
  allocatedExtraCost: text("allocated_extra_cost").notNull().default("0.0000"),
  lineTotal: text("line_total").notNull(),
  lotNumber: text("lot_number").notNull(),
  expiryDate: text("expiry_date").notNull()
});
var goodsReceipts = sqliteTable("goods_receipts", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  purchaseInvoiceId: text("purchase_invoice_id").references(() => purchaseInvoices.id).notNull(),
  locationId: text("location_id").references(() => stockLocations.id).notNull(),
  receiptNumber: text("receipt_number").notNull(),
  status: text("status").notNull().default("draft"),
  approvedBy: text("approved_by").references(() => users.id),
  approvedAt: text("approved_at"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var lots = sqliteTable(
  "lots",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id).notNull(),
    locationId: text("location_id").references(() => stockLocations.id).notNull(),
    materialId: text("material_id").references(() => materials.id).notNull(),
    supplierId: text("supplier_id").references(() => suppliers.id),
    goodsReceiptId: text("goods_receipt_id").references(() => goodsReceipts.id),
    lotNumber: text("lot_number").notNull(),
    purchaseDate: text("purchase_date"),
    expiryDate: text("expiry_date").notNull(),
    purchaseUnit: text("purchase_unit"),
    conversionFactor: text("conversion_factor").notNull().default("1.0000"),
    initialBaseQty: text("initial_base_qty").notNull(),
    remainingBaseQty: text("remaining_base_qty").notNull(),
    unitCostOriginal: text("unit_cost_original").notNull(),
    currencyCode: text("currency_code").notNull().default("USD"),
    fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id),
    unitCostReporting: text("unit_cost_reporting").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("lots_fefo_idx").on(t.clinicId, t.materialId, t.status, t.expiryDate)]
);
var stockMovements = sqliteTable(
  "stock_movements",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id).notNull(),
    materialId: text("material_id").references(() => materials.id).notNull(),
    lotId: text("lot_id").references(() => lots.id).notNull(),
    movementType: text("movement_type").notNull(),
    quantityBase: text("quantity_base").notNull(),
    unitCostReporting: text("unit_cost_reporting").notNull(),
    totalCostReporting: text("total_cost_reporting").notNull(),
    referenceType: text("reference_type").notNull(),
    referenceId: text("reference_id").notNull(),
    reason: text("reason"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("stock_movements_clinic_created_idx").on(t.clinicId, t.createdAt)]
);
var stockReservations = sqliteTable(
  "stock_reservations",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    executionId: text("execution_id").references(() => procedureExecutions.id).notNull(),
    materialId: text("material_id").references(() => materials.id).notNull(),
    lotId: text("lot_id").references(() => lots.id).notNull(),
    quantityBase: text("quantity_base").notNull(),
    status: text("status").notNull().default("reserved"),
    createdBy: text("created_by").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("stock_res_lot_status_idx").on(t.clinicId, t.lotId, t.status)]
);
var materialConsumptions = sqliteTable("material_consumptions", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  executionId: text("execution_id").references(() => procedureExecutions.id).notNull(),
  materialId: text("material_id").references(() => materials.id).notNull(),
  lotId: text("lot_id").references(() => lots.id).notNull(),
  stockMovementId: text("stock_movement_id").references(() => stockMovements.id).notNull().unique(),
  consumptionType: text("consumption_type").notNull().default("THERAPEUTIC"),
  quantityBase: text("quantity_base").notNull(),
  unitCostOriginal: text("unit_cost_original").notNull(),
  currencyCode: text("currency_code").notNull(),
  unitCostReporting: text("unit_cost_reporting").notNull(),
  totalCostReporting: text("total_cost_reporting").notNull(),
  isExceptionalOverride: integer("is_exceptional_override", { mode: "boolean" }).notNull().default(false),
  overrideReason: text("override_reason"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var currencies = sqliteTable("currencies", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  symbol: text("symbol").notNull(),
  decimalPlaces: integer("decimal_places").notNull().default(2)
});
var exchangeRates = sqliteTable("exchange_rates", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  fromCurrency: text("from_currency").notNull(),
  toCurrency: text("to_currency").notNull(),
  rate: text("rate").notNull(),
  source: text("source").notNull().default("manual_clinic_rate"),
  effectiveAt: text("effective_at").notNull().$defaultFn(nowIso),
  createdBy: text("created_by").references(() => users.id),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true)
});
var fxRateSnapshots = sqliteTable("fx_rate_snapshots", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  fromCurrency: text("from_currency").notNull(),
  toCurrency: text("to_currency").notNull(),
  rate: text("rate").notNull(),
  source: text("source").notNull(),
  capturedAt: text("captured_at").notNull().$defaultFn(nowIso)
});
var patientInvoices = sqliteTable(
  "patient_invoices",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    invoiceNumber: text("invoice_number").notNull(),
    currencyCode: text("currency_code").notNull().default("USD"),
    fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id).notNull(),
    subtotal: text("subtotal").notNull(),
    discountAmount: text("discount_amount").notNull().default("0.0000"),
    creditNoteTotal: text("credit_note_total").notNull().default("0.0000"),
    totalAmount: text("total_amount").notNull(),
    paidAmount: text("paid_amount").notNull().default("0.0000"),
    balanceDue: text("balance_due").notNull(),
    reportingTotal: text("reporting_total").notNull(),
    status: text("status").notNull().default("issued"),
    issuedBy: text("issued_by").references(() => users.id),
    issuedAt: text("issued_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("patient_invoices_clinic_num_idx").on(t.clinicId, t.invoiceNumber)]
);
var invoiceLines = sqliteTable("invoice_lines", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  invoiceId: text("invoice_id").references(() => patientInvoices.id).notNull(),
  executionId: text("execution_id").references(() => procedureExecutions.id),
  description: text("description").notNull(),
  quantity: text("quantity").notNull().default("1.0000"),
  unitPrice: text("unit_price").notNull(),
  discountAmount: text("discount_amount").notNull().default("0.0000"),
  lineTotal: text("line_total").notNull()
});
var creditNotes = sqliteTable("credit_notes", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  invoiceId: text("invoice_id").references(() => patientInvoices.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  creditNumber: text("credit_number").notNull(),
  amount: text("amount").notNull(),
  currencyCode: text("currency_code").notNull(),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text("reporting_amount").notNull(),
  reason: text("reason").notNull(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var cashAccounts = sqliteTable("cash_accounts", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  accountType: text("account_type").notNull().default("cash"),
  currencyCode: text("currency_code").notNull(),
  currentBalance: text("current_balance").notNull().default("0.0000"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true)
});
var payments = sqliteTable("payments", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  invoiceId: text("invoice_id").references(() => patientInvoices.id).notNull(),
  cashAccountId: text("cash_account_id").references(() => cashAccounts.id).notNull(),
  amount: text("amount").notNull(),
  currencyCode: text("currency_code").notNull(),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text("reporting_amount").notNull(),
  paymentMethod: text("payment_method").notNull().default("cash"),
  referenceNote: text("reference_note"),
  receivedBy: text("received_by").references(() => users.id),
  receivedAt: text("received_at").notNull().$defaultFn(nowIso)
});
var refunds = sqliteTable("refunds", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id).notNull(),
  invoiceId: text("invoice_id").references(() => patientInvoices.id).notNull(),
  cashAccountId: text("cash_account_id").references(() => cashAccounts.id).notNull(),
  amount: text("amount").notNull(),
  currencyCode: text("currency_code").notNull(),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text("reporting_amount").notNull(),
  reason: text("reason").notNull(),
  processedBy: text("processed_by").references(() => users.id),
  processedAt: text("processed_at").notNull().$defaultFn(nowIso)
});
var expenses = sqliteTable("expenses", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  branchId: text("branch_id").references(() => branches.id).notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  cashAccountId: text("cash_account_id").references(() => cashAccounts.id).notNull(),
  amount: text("amount").notNull(),
  currencyCode: text("currency_code").notNull(),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text("reporting_amount").notNull(),
  expenseDate: text("expense_date").notNull(),
  status: text("status").notNull().default("posted"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var cashLedgerEntries = sqliteTable("cash_ledger_entries", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  cashAccountId: text("cash_account_id").references(() => cashAccounts.id).notNull(),
  entryType: text("entry_type").notNull(),
  amount: text("amount").notNull(),
  currencyCode: text("currency_code").notNull(),
  fxSnapshotId: text("fx_snapshot_id").references(() => fxRateSnapshots.id).notNull(),
  reportingAmount: text("reporting_amount").notNull(),
  referenceType: text("reference_type").notNull(),
  referenceId: text("reference_id").notNull(),
  description: text("description").notNull(),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var overheadPolicies = sqliteTable("overhead_policies", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  name: text("name").notNull(),
  allocationBasis: text("allocation_basis").notNull().default("per_hour"),
  rateAmount: text("rate_amount").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true)
});
var cashShiftClosings = sqliteTable(
  "cash_shift_closings",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    branchId: text("branch_id").references(() => branches.id).notNull(),
    cashAccountId: text("cash_account_id").references(() => cashAccounts.id).notNull(),
    currencyCode: text("currency_code").notNull(),
    closingDate: text("closing_date").notNull(),
    openingBalance: text("opening_balance").notNull(),
    cashIn: text("cash_in").notNull().default("0.0000"),
    cashOut: text("cash_out").notNull().default("0.0000"),
    cashTransfers: text("cash_transfers").notNull().default("0.0000"),
    expectedCash: text("expected_cash").notNull(),
    actualCountedCash: text("actual_counted_cash").notNull(),
    variance: text("variance").notNull(),
    varianceReason: text("variance_reason"),
    status: text("status").notNull().default("submitted"),
    submittedBy: text("submitted_by").references(() => users.id).notNull(),
    reviewedBy: text("reviewed_by").references(() => users.id),
    approvedAt: text("approved_at"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [index("cash_closings_clinic_date_idx").on(t.clinicId, t.closingDate)]
);
var costSnapshots = sqliteTable(
  "cost_snapshots",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    executionId: text("execution_id").references(() => procedureExecutions.id).notNull(),
    currencyCode: text("currency_code").notNull().default("USD"),
    materialsCost: text("materials_cost").notNull(),
    laborCost: text("labor_cost").notNull(),
    externalLabCost: text("external_lab_cost").notNull(),
    overheadCost: text("overhead_cost").notNull(),
    depreciationCost: text("depreciation_cost").notNull(),
    totalActualCost: text("total_actual_cost").notNull(),
    netRevenue: text("net_revenue").notNull(),
    profit: text("profit").notNull(),
    marginPercent: text("margin_percent"),
    isIncomplete: integer("is_incomplete", { mode: "boolean" }).notNull().default(false),
    incompleteReason: text("incomplete_reason"),
    calculatedAt: text("calculated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("cost_snapshots_execution_idx").on(t.executionId)]
);
var notificationTemplates = sqliteTable("notification_templates", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  channel: text("channel").notNull().default("whatsapp"),
  code: text("code").notNull(),
  bodyAr: text("body_ar").notNull(),
  bodyEn: text("body_en").notNull(),
  variablesSchema: text("variables_schema", { mode: "json" }).$type().notNull().default(["clinic_name", "date", "time", "confirm_code"]),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var patientNotificationPreferences = sqliteTable(
  "patient_notification_preferences",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    channel: text("channel").notNull().default("whatsapp"),
    optInStatus: integer("opt_in_status", { mode: "boolean" }).notNull().default(false),
    consentRecordedAt: text("consent_recorded_at"),
    updatedBy: text("updated_by").references(() => users.id),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("patient_notif_pref_idx").on(t.clinicId, t.patientId, t.channel)]
);
var notificationJobs = sqliteTable(
  "notification_jobs",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    appointmentId: text("appointment_id").references(() => appointments.id).notNull(),
    patientId: text("patient_id").references(() => patients.id).notNull(),
    channel: text("channel").notNull().default("whatsapp"),
    templateId: text("template_id").references(() => notificationTemplates.id).notNull(),
    windowLabel: text("window_label").notNull().default("24h"),
    scheduledFor: text("scheduled_for").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    attemptCount: integer("attempt_count").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    status: text("status").notNull().default("QUEUED"),
    skipOrCancelReason: text("skip_or_cancel_reason"),
    createdAt: text("created_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("notif_job_idempotency_idx").on(t.clinicId, t.idempotencyKey)]
);
var notificationDeliveryLogs = sqliteTable("notification_delivery_logs", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  jobId: text("job_id").references(() => notificationJobs.id).notNull(),
  providerMessageId: text("provider_message_id"),
  attemptNo: integer("attempt_no").notNull(),
  responseCode: text("response_code").notNull(),
  errorSummary: text("error_summary"),
  occurredAt: text("occurred_at").notNull().$defaultFn(nowIso)
});
var backupHistory = sqliteTable("backup_history", {
  id: text("id").primaryKey().$defaultFn(uuid),
  filename: text("filename").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  triggerType: text("trigger_type").notNull().default("manual"),
  // auto | manual | pre_restore
  verified: integer("verified", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});
var priceBookItems = sqliteTable(
  "price_book_items",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    nameAr: text("name_ar").notNull(),
    category: text("category").notNull().default("material"),
    // treatment | material | lab | consumable
    unit: text("unit").notNull().default("unit"),
    packSize: text("pack_size").notNull().default("1"),
    unitsPerPack: text("units_per_pack").notNull().default("1.0000"),
    packPrice: text("pack_price").notNull().default("0.0000"),
    unitCost: text("unit_cost").notNull().default("0.0000"),
    salePrice: text("sale_price"),
    currencyCode: text("currency_code").notNull().default("USD"),
    supplierName: text("supplier_name"),
    effectiveDate: text("effective_date").notNull(),
    materialId: text("material_id").references(() => materials.id),
    isSampleDefault: integer("is_sample_default", { mode: "boolean" }).notNull().default(false),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    updatedBy: text("updated_by").references(() => users.id),
    createdAt: text("created_at").notNull().$defaultFn(nowIso),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("price_book_clinic_code_idx").on(t.clinicId, t.code)]
);
var costEstimatorSettings = sqliteTable(
  "cost_estimator_settings",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    chairCostPerHour: text("chair_cost_per_hour").notNull().default("12.0000"),
    dentistCostPerHour: text("dentist_cost_per_hour").notNull().default("25.0000"),
    assistantCostPerHour: text("assistant_cost_per_hour").notNull().default("8.0000"),
    includeChairTime: integer("include_chair_time", { mode: "boolean" }).notNull().default(true),
    includeStaffTime: integer("include_staff_time", { mode: "boolean" }).notNull().default(false),
    overheadMode: text("overhead_mode").notNull().default("percent"),
    // none | percent | fixed
    overheadValue: text("overhead_value").notNull().default("10.0000"),
    defaultTargetMarginPct: text("default_target_margin_pct").notNull().default("45.0000"),
    roundingStep: text("rounding_step").notNull().default("0.0100"),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("cost_est_settings_clinic_idx").on(t.clinicId)]
);
var costEstimateTemplates = sqliteTable(
  "cost_estimate_templates",
  {
    id: text("id").primaryKey().$defaultFn(uuid),
    clinicId: text("clinic_id").references(() => clinics.id).notNull(),
    code: text("code").notNull(),
    procedureType: text("procedure_type").notNull(),
    // rct | composite_filling | zirconia_crown | pfm_crown | custom
    name: text("name").notNull(),
    nameAr: text("name_ar").notNull(),
    defaultMinutes: integer("default_minutes").notNull().default(45),
    bomItemsJson: text("bom_items_json").notNull().default("[]"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
  },
  (t) => [uniqueIndex("cost_est_tpl_clinic_code_idx").on(t.clinicId, t.code)]
);
var costEstimates = sqliteTable("cost_estimates", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  patientId: text("patient_id").references(() => patients.id),
  treatmentPlanId: text("treatment_plan_id").references(() => treatmentPlans.id),
  estimateNumber: text("estimate_number").notNull(),
  title: text("title").notNull(),
  toothNumber: text("tooth_number").notNull(),
  arch: text("arch").notNull(),
  // upper | lower
  toothType: text("tooth_type").notNull(),
  // molar | premolar | anterior | primary
  canalsCount: integer("canals_count").notNull().default(1),
  sealerType: text("sealer_type").notNull().default("bioceramic"),
  // bioceramic | epoxy | zoe
  fillingSurfaces: text("filling_surfaces").notNull().default("MOD"),
  // O | MO | DO | MOD
  crownType: text("crown_type").notNull().default("zirconia"),
  // zirconia | pfm | emax | none
  currencyCode: text("currency_code").notNull().default("USD"),
  fxRateSnapshot: text("fx_rate_snapshot").notNull().default("1.000000"),
  directMaterialsCost: text("direct_materials_cost").notNull().default("0.0000"),
  labCost: text("lab_cost").notNull().default("0.0000"),
  consumablesCost: text("consumables_cost").notNull().default("0.0000"),
  chairStaffCost: text("chair_staff_cost").notNull().default("0.0000"),
  overheadCost: text("overhead_cost").notNull().default("0.0000"),
  totalEstimatedCost: text("total_estimated_cost").notNull().default("0.0000"),
  estimatedCostLow: text("estimated_cost_low").notNull().default("0.0000"),
  estimatedCostHigh: text("estimated_cost_high").notNull().default("0.0000"),
  targetMarginPct: text("target_margin_pct").notNull().default("45.0000"),
  suggestedPatientPrice: text("suggested_patient_price").notNull().default("0.0000"),
  approvedPatientPrice: text("approved_patient_price").notNull().default("0.0000"),
  discountAmount: text("discount_amount").notNull().default("0.0000"),
  taxPercent: text("tax_percent").notNull().default("0.0000"),
  taxAmount: text("tax_amount").notNull().default("0.0000"),
  netPatientTotal: text("net_patient_total").notNull().default("0.0000"),
  estimatedProfit: text("estimated_profit").notNull().default("0.0000"),
  estimatedMarginPct: text("estimated_margin_pct").notNull().default("0.0000"),
  assumptionsJson: text("assumptions_json").notNull().default("[]"),
  priceBookSnapshotAt: text("price_book_snapshot_at").notNull(),
  status: text("status").notNull().default("saved"),
  // draft | saved | approved | executed
  createdBy: text("created_by").references(() => users.id),
  createdAt: text("created_at").notNull().$defaultFn(nowIso),
  updatedAt: text("updated_at").notNull().$defaultFn(nowIso)
});
var costEstimateItems = sqliteTable("cost_estimate_items", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  estimateId: text("estimate_id").references(() => costEstimates.id).notNull(),
  priceBookItemId: text("price_book_item_id").references(() => priceBookItems.id),
  materialId: text("material_id").references(() => materials.id),
  section: text("section").notNull(),
  // material | lab | consumable | time | overhead
  procedureGroup: text("procedure_group").notNull(),
  // rct | composite_filling | zirconia_crown | pfm_crown | custom
  name: text("name").notNull(),
  nameAr: text("name_ar").notNull(),
  unit: text("unit").notNull(),
  quantity: text("quantity").notNull(),
  unitCost: text("unit_cost").notNull(),
  lineTotal: text("line_total").notNull(),
  currencyCode: text("currency_code").notNull().default("USD"),
  originalUnitCost: text("original_unit_cost").notNull(),
  isManualOverride: integer("is_manual_override", { mode: "boolean" }).notNull().default(false),
  basisNote: text("basis_note"),
  sortOrder: integer("sort_order").notNull().default(0)
});
var ownerClaims = sqliteTable("owner_claims", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  claimedByEmail: text("claimed_by_email").notNull(),
  consumedAt: text("consumed_at").notNull().$defaultFn(nowIso)
});
var passwordResetTokens = sqliteTable("password_reset_tokens", {
  id: text("id").primaryKey().$defaultFn(uuid),
  clinicId: text("clinic_id").references(() => clinics.id).notNull(),
  userId: text("user_id").references(() => users.id).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  usedAt: text("used_at"),
  createdAt: text("created_at").notNull().$defaultFn(nowIso)
});

// src/db/deploymentConfig.ts
import fs from "fs";
import path from "path";

// src/lib/env.ts
var DISABLED_SENTINELS = /* @__PURE__ */ new Set(["disabled", "false", "off", "none"]);
function readOptionalEnvValue(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (DISABLED_SENTINELS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}
function getOptionalEnv(name, env = process.env) {
  return readOptionalEnvValue(env[name]);
}

// src/db/deploymentConfig.ts
var VALID_MODES = /* @__PURE__ */ new Set(["local", "electron", "cloud"]);
function parsePositiveInt(raw, fallback) {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`INVALID_MAX_INSTANCES: MAX_INSTANCES must be a positive integer, got "${raw}".`);
  }
  return parsed;
}
function isTruthyFlag(raw) {
  if (!raw) return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}
function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = err.code;
    return code === "EPERM";
  }
}
function resolveDeploymentConfig(env = process.env) {
  const isProduction = env["NODE_ENV"] === "production";
  const isCloudRunRuntime = Boolean(env["K_SERVICE"] || env["CLOUD_RUN_JOB"]);
  const rawMode = env["DEPLOYMENT_MODE"]?.trim().toLowerCase();
  const explicitMode = Boolean(rawMode);
  let mode;
  if (!rawMode) {
    mode = "local";
  } else if (VALID_MODES.has(rawMode)) {
    mode = rawMode;
  } else {
    throw new Error(
      `INVALID_DEPLOYMENT_MODE: "${env["DEPLOYMENT_MODE"]}" is invalid. Expected one of: local, electron, cloud.`
    );
  }
  const maxInstances = parsePositiveInt(env["MAX_INSTANCES"] ?? env["REPLICA_COUNT"], 1);
  const hasDatabaseUrl = Boolean(readOptionalEnvValue(env["DATABASE_URL"]));
  const hasObjectStorageBucket = Boolean(readOptionalEnvValue(env["OBJECT_STORAGE_BUCKET"]));
  const persistentVolumeConfirmed = isTruthyFlag(env["LOCAL_PERSISTENT_VOLUME_CONFIRMED"]);
  const warnings = [];
  if (mode === "local" && !explicitMode && !isProduction && isCloudRunRuntime) {
    warnings.push(
      "Ephemeral Cloud Run runtime detected in development without DEPLOYMENT_MODE; local SQLite storage will not survive redeploys."
    );
  }
  if (mode === "local" || mode === "electron") {
    warnings.push(
      `DEPLOYMENT_MODE=${mode}: single-instance SQLite mode (horizontal scaling is NOT supported).`
    );
  }
  return {
    mode,
    explicitMode,
    isProduction,
    isCloudRunRuntime,
    persistenceBackend: "sqlite-local",
    horizontalScalingSupported: false,
    maxInstances,
    hasDatabaseUrl,
    hasObjectStorageBucket,
    persistentVolumeConfirmed,
    warnings
  };
}
function assertDeploymentConfig(env = process.env) {
  const config2 = resolveDeploymentConfig(env);
  if (config2.mode === "cloud") {
    const missing = [];
    if (!config2.hasDatabaseUrl) missing.push("DATABASE_URL");
    if (!config2.hasObjectStorageBucket) missing.push("OBJECT_STORAGE_BUCKET");
    if (missing.length > 0) {
      throw new Error(
        `CLOUD_CONFIG_MISSING: DEPLOYMENT_MODE=cloud requires ${missing.join(" and ")} to prevent ephemeral data loss.`
      );
    }
    throw new Error(
      "CLOUD_PERSISTENCE_NOT_ENABLED: DEPLOYMENT_MODE=cloud cannot run on the sqlite-local driver (single-process withTx + local disk DATA_DIR). Migrate database to PostgreSQL and attachments/backups to Object Storage before enabling cloud mode."
    );
  }
  if (config2.maxInstances > 1) {
    throw new Error(
      `HORIZONTAL_SCALING_UNSUPPORTED: DEPLOYMENT_MODE=${config2.mode} uses local SQLite with single-process withTx locking and supports MAX_INSTANCES=1 only (got ${config2.maxInstances}).`
    );
  }
  if (config2.isProduction && config2.isCloudRunRuntime) {
    const strictGuard = isTruthyFlag(env["STRICT_PERSISTENCE_GUARD"]);
    if (!config2.explicitMode) {
      if (strictGuard) {
        throw new Error(
          "EPHEMERAL_CLOUD_RUN_BLOCKED: Running in production on Cloud Run without explicit DEPLOYMENT_MODE. Set DEPLOYMENT_MODE=cloud (after PostgreSQL + Object Storage migration) or DEPLOYMENT_MODE=local with LOCAL_PERSISTENT_VOLUME_CONFIRMED=true for single-instance mounted storage."
        );
      }
      config2.warnings.push(
        "Cloud Run production detected without explicit DEPLOYMENT_MODE; starting in single-instance sqlite-local mode. Configure PostgreSQL + Object Storage (or mount persistent single-writer DATA_DIR) before storing real patient data."
      );
    } else if (!config2.persistentVolumeConfirmed) {
      if (strictGuard) {
        throw new Error(
          `EPHEMERAL_STORAGE_RISK: DEPLOYMENT_MODE=${config2.mode} in production on Cloud Run requires LOCAL_PERSISTENT_VOLUME_CONFIRMED=true to confirm DATA_DIR is backed by persistent single-writer storage.`
        );
      }
      config2.warnings.push(
        `DEPLOYMENT_MODE=${config2.mode} in production on Cloud Run without LOCAL_PERSISTENT_VOLUME_CONFIRMED=true; storage may be ephemeral across redeploys.`
      );
    }
  }
  return config2;
}
function acquireInstanceLock(dataDir, options) {
  const lockPath = path.join(path.resolve(dataDir), ".server.lock");
  const myPid = options?.pid ?? process.pid;
  const mode = options?.mode ?? "local";
  fs.mkdirSync(path.dirname(lockPath), { recursive: true, mode: 448 });
  const tryCreate = () => {
    const payload = {
      pid: myPid,
      mode,
      startedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const fd = fs.openSync(lockPath, "wx", 384);
    try {
      fs.writeFileSync(fd, JSON.stringify(payload), "utf8");
    } finally {
      fs.closeSync(fd);
    }
  };
  let acquired = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      tryCreate();
      acquired = true;
      break;
    } catch (err) {
      const code = err.code;
      if (code !== "EEXIST") throw err;
      let existingPid = null;
      try {
        const raw = fs.readFileSync(lockPath, "utf8");
        const parsed = JSON.parse(raw);
        if (typeof parsed.pid === "number" && Number.isInteger(parsed.pid)) {
          existingPid = parsed.pid;
        }
      } catch {
      }
      if (existingPid !== null && existingPid !== myPid && isProcessAlive(existingPid)) {
        throw new Error(
          `INSTANCE_LOCK_CONFLICT: Another live server process (PID ${existingPid}) already holds the local SQLite lock at ${lockPath}. Local SQLite mode supports only one active process per DATA_DIR.`
        );
      }
      try {
        fs.unlinkSync(lockPath);
      } catch (unlinkErr) {
        if (unlinkErr.code !== "ENOENT") {
          throw unlinkErr;
        }
      }
    }
  }
  if (!acquired) {
    throw new Error(`INSTANCE_LOCK_FAILED: Could not acquire single-instance lock at ${lockPath}.`);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    try {
      if (fs.existsSync(lockPath)) {
        const raw = fs.readFileSync(lockPath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed.pid === myPid) {
          fs.unlinkSync(lockPath);
        }
      }
    } catch {
    }
  };
}

// src/db/index.ts
var DEPLOYMENT_CONFIG = resolveDeploymentConfig();
if (DEPLOYMENT_CONFIG.mode === "cloud") {
  throw new Error(
    "CLOUD_PERSISTENCE_NOT_ENABLED: src/db/index.ts is the sqlite-local driver and cannot run under DEPLOYMENT_MODE=cloud."
  );
}
var DATA_DIR = path2.resolve(
  process.env["DATA_DIR"] || path2.join(process.cwd(), "data")
);
var DB_PATH = path2.join(DATA_DIR, "clinic.db");
var BACKUPS_DIR = path2.join(DATA_DIR, "backups");
var FILES_DIR = path2.join(DATA_DIR, "files");
function ensureDataDirectories() {
  for (const dir of [DATA_DIR, BACKUPS_DIR, FILES_DIR]) {
    if (!fs2.existsSync(dir)) {
      fs2.mkdirSync(dir, { recursive: true, mode: 448 });
    }
  }
}
function openSqlite() {
  ensureDataDirectories();
  const conn = new Database(DB_PATH);
  conn.pragma("journal_mode = WAL");
  conn.pragma("synchronous = NORMAL");
  conn.pragma("foreign_keys = ON");
  conn.pragma("busy_timeout = 5000");
  return conn;
}
var txContext = new AsyncLocalStorage();
var sqlite = global._sqliteConn ?? (global._sqliteConn = openSqlite());
var db = global._drizzleDb ?? (global._drizzleDb = drizzle(sqlite, { schema: schema_exports }));
async function withTx(fn) {
  if (resolveDeploymentConfig().mode === "cloud") {
    throw new Error(
      "CLOUD_SQLITE_TX_UNSUPPORTED: withTx uses single-process SQLite serialization and cannot run in DEPLOYMENT_MODE=cloud."
    );
  }
  if (txContext.getStore()?.active) {
    const seq = global._txSavepointCounter = (global._txSavepointCounter ?? 0) + 1;
    const sp = `dcos_sp_${seq}`;
    sqlite.exec(`SAVEPOINT ${sp}`);
    try {
      const result = await fn(db);
      sqlite.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (err) {
      try {
        sqlite.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
        sqlite.exec(`RELEASE SAVEPOINT ${sp}`);
      } catch {
      }
      throw err;
    }
  }
  const prev = global._txQueue ?? Promise.resolve();
  let release;
  global._txQueue = new Promise((res) => {
    release = res;
  });
  await prev;
  try {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const result = await txContext.run({ active: true }, () => fn(db));
      sqlite.exec("COMMIT");
      return result;
    } catch (err) {
      try {
        sqlite.exec("ROLLBACK");
      } catch {
      }
      throw err;
    }
  } finally {
    release();
  }
}
function isSqliteIntegrityOk(conn = sqlite) {
  const row = conn.prepare("PRAGMA integrity_check").get();
  return row?.integrity_check === "ok";
}

// src/db/migrate.ts
function assertMigrationModeCompatible(env = process.env) {
  const config2 = resolveDeploymentConfig(env);
  if (config2.mode === "cloud") {
    throw new Error(
      "CLOUD_MIGRATION_REQUIRED: SQLite migrations (src/db/migrate.ts) cannot run under DEPLOYMENT_MODE=cloud. Use PostgreSQL migrations once cloud storage is provisioned."
    );
  }
}
var MIGRATION_SQL = `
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
function runMigrations() {
  assertMigrationModeCompatible();
  const existingTable = sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'idempotency_keys'`).get();
  if (existingTable) {
    const dupRow = sqlite.prepare(
      `SELECT clinic_id, key, COUNT(*) AS cnt
         FROM idempotency_keys
         GROUP BY clinic_id, key
         HAVING COUNT(*) > 1
         LIMIT 1`
    ).get();
    if (dupRow) {
      throw new Error(
        `Migration aborted: duplicate idempotency_keys found for clinic_id=${dupRow.clinic_id}, key=${dupRow.key} (count=${dupRow.cnt}).`
      );
    }
  }
  sqlite.exec(MIGRATION_SQL);
  const idemCols = sqlite.prepare(`PRAGMA table_info(idempotency_keys)`).all();
  if (!idemCols.some((c) => c.name === "request_hash")) {
    sqlite.exec(`ALTER TABLE idempotency_keys ADD COLUMN request_hash TEXT;`);
  }
  const patientCols = sqlite.prepare(`PRAGMA table_info(patients)`).all();
  if (!patientCols.some((c) => c.name === "is_sample")) {
    sqlite.exec(`ALTER TABLE patients ADD COLUMN is_sample INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!patientCols.some((c) => c.name === "date_of_birth")) {
    sqlite.exec(`ALTER TABLE patients ADD COLUMN date_of_birth TEXT;`);
  }
  if (!patientCols.some((c) => c.name === "archived_at")) {
    sqlite.exec(`ALTER TABLE patients ADD COLUMN archived_at TEXT;`);
  }
  sqlite.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS idempotency_clinic_key_idx ON idempotency_keys(clinic_id, key);`
  );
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
  }
  ensurePatientFtsTable(sqlite);
}
function ensurePatientFtsTable(targetSqlite = sqlite) {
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
    console.warn("FTS5 virtual table unavailable in this SQLite build; falling back to LIKE search:", err);
    try {
      targetSqlite.exec(`
        DROP TRIGGER IF EXISTS patients_ai;
        DROP TRIGGER IF EXISTS patients_ad;
        DROP TRIGGER IF EXISTS patients_au;
      `);
    } catch {
    }
    return false;
  }
}

// src/db/backup.ts
import fs3 from "fs";
import path3 from "path";
import crypto2 from "crypto";
import Database2 from "better-sqlite3";
import { desc } from "drizzle-orm";
var MAX_BACKUPS_TO_KEEP = 30;
function computeFileSha256(filePath) {
  const hash = crypto2.createHash("sha256");
  const buf = fs3.readFileSync(filePath);
  hash.update(buf);
  return hash.digest("hex");
}
async function createDatabaseBackup(triggerType = "manual") {
  ensureDataDirectories();
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `clinic-${stamp}-${triggerType}.db`;
  const destPath = path3.join(BACKUPS_DIR, filename);
  await sqlite.backup(destPath);
  let verified = false;
  const checkConn = new Database2(destPath, { readonly: true });
  try {
    verified = isSqliteIntegrityOk(checkConn);
  } finally {
    checkConn.close();
  }
  const stat = fs3.statSync(destPath);
  const sha2562 = computeFileSha256(destPath);
  fs3.writeFileSync(`${destPath}.sha256`, `${sha2562}  ${filename}
`, "utf8");
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  await db.insert(backupHistory).values({
    filename,
    sizeBytes: stat.size,
    sha256: sha2562,
    triggerType,
    verified,
    createdAt
  });
  pruneOldBackups();
  return { filename, sizeBytes: stat.size, sha256: sha2562, triggerType, verified, createdAt };
}
function pruneOldBackups() {
  ensureDataDirectories();
  const entries = fs3.readdirSync(BACKUPS_DIR).filter((f) => /^clinic-[\w.-]+\.db$/.test(f)).map((f) => ({
    name: f,
    mtime: fs3.statSync(path3.join(BACKUPS_DIR, f)).mtimeMs
  })).sort((a, b) => b.mtime - a.mtime);
  for (const old of entries.slice(MAX_BACKUPS_TO_KEEP)) {
    try {
      fs3.unlinkSync(path3.join(BACKUPS_DIR, old.name));
      const sidecar = path3.join(BACKUPS_DIR, `${old.name}.sha256`);
      if (fs3.existsSync(sidecar)) fs3.unlinkSync(sidecar);
    } catch {
    }
  }
}
var backupIntervalHandle = null;
function startDailyBackupScheduler() {
  if (backupIntervalHandle) return;
  const ensureDailyBackup = async () => {
    try {
      ensureDataDirectories();
      const todayPrefix = `clinic-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}`;
      const existing = fs3.readdirSync(BACKUPS_DIR).some((f) => f.startsWith(todayPrefix) && f.endsWith(".db"));
      if (!existing && fs3.existsSync(DB_PATH) && fs3.statSync(DB_PATH).size > 0) {
        await createDatabaseBackup("auto");
      }
    } catch (err) {
      console.error("Automatic daily backup error:", err);
    }
  };
  void ensureDailyBackup();
  backupIntervalHandle = setInterval(() => {
    void ensureDailyBackup();
  }, 6 * 60 * 60 * 1e3);
}

// src/lib/local-auth.ts
import crypto3 from "crypto";
import fs4 from "fs";
import path4 from "path";
var EPHEMERAL_SECRET = crypto3.randomBytes(32).toString("hex");
var cachedDataDirSecret = null;
function loadOrCreatePersistedJwtSecret(dataDir) {
  const resolvedDir = path4.resolve(dataDir);
  if (cachedDataDirSecret && cachedDataDirSecret.dir === resolvedDir) {
    return cachedDataDirSecret.secret;
  }
  const secretPath = path4.join(resolvedDir, ".jwt_secret");
  fs4.mkdirSync(resolvedDir, { recursive: true, mode: 448 });
  if (fs4.existsSync(secretPath)) {
    const existing = fs4.readFileSync(secretPath, "utf8").trim();
    if (existing.length >= 32) {
      cachedDataDirSecret = { dir: resolvedDir, secret: existing };
      return existing;
    }
  }
  const generated = crypto3.randomBytes(32).toString("hex");
  try {
    const fd = fs4.openSync(secretPath, "wx", 384);
    try {
      fs4.writeFileSync(fd, generated, "utf8");
    } finally {
      fs4.closeSync(fd);
    }
    cachedDataDirSecret = { dir: resolvedDir, secret: generated };
    return generated;
  } catch (err) {
    if (err.code === "EEXIST" && fs4.existsSync(secretPath)) {
      const existing = fs4.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) {
        cachedDataDirSecret = { dir: resolvedDir, secret: existing };
        return existing;
      }
    }
    return EPHEMERAL_SECRET;
  }
}
function resolveJwtSecret(env = process.env) {
  const configured = readOptionalEnvValue(env["JWT_SECRET"]);
  if (configured) {
    if (configured.length < 16) {
      throw new Error("WEAK_JWT_SECRET: JWT_SECRET must be at least 16 characters long.");
    }
    return configured;
  }
  if (env["NODE_ENV"] === "production") {
    if (env["REQUIRE_ENV_JWT_SECRET"] === "true") {
      throw new Error(
        "MISSING_JWT_SECRET: JWT_SECRET environment variable is required when REQUIRE_ENV_JWT_SECRET=true."
      );
    }
    if (env["ALLOW_EPHEMERAL_JWT_SECRET"] !== "true") {
      const dataDir = env["DATA_DIR"] || path4.join(process.cwd(), "data");
      return loadOrCreatePersistedJwtSecret(dataDir);
    }
  }
  return EPHEMERAL_SECRET;
}
function getJwtSecret() {
  return resolveJwtSecret();
}
function hashPassword(password) {
  const salt = crypto3.randomBytes(16).toString("hex");
  const derived = crypto3.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$16384$${salt}$${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const salt = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(n) || !salt || !expectedHex) return false;
  try {
    const derived = crypto3.scryptSync(password, salt, 64, { N: n, r: 8, p: 1 });
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto3.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function base64UrlDecode(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - padded.length % 4) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}
function signJwt(payload, ttlSeconds = 12 * 3600) {
  const now = Math.floor(Date.now() / 1e3);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + ttlSeconds
    })
  );
  const sig = crypto3.createHmac("sha256", getJwtSecret()).update(`${header}.${body}`).digest();
  return `${header}.${body}.${base64UrlEncode(sig)}`;
}
function verifyJwt(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  if (!header || !body || !sig) return null;
  const expectedSig = base64UrlEncode(
    crypto3.createHmac("sha256", getJwtSecret()).update(`${header}.${body}`).digest()
  );
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto3.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (!parsed.sub || !parsed.sid || !parsed.cid || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1e3)) return null;
    return parsed;
  } catch {
    return null;
  }
}
function sha256Hex(input) {
  return crypto3.createHash("sha256").update(input).digest("hex");
}

// src/lib/logger.ts
var REDACTED_KEYS = /* @__PURE__ */ new Set([
  "password",
  "passwordhash",
  "password_hash",
  "token",
  "tokenhash",
  "token_hash",
  "authorization",
  "cookie",
  "set-cookie",
  "secret",
  "jwt",
  "jwt_secret",
  "apikey",
  "api_key",
  "licensekey",
  "license_key",
  "phone",
  "email",
  "actoremail",
  "fullname",
  "full_name",
  "fullnamear",
  "full_name_ar",
  "dateofbirth",
  "date_of_birth",
  "address",
  "chronicdiseases",
  "chronic_diseases",
  "medicalhistory",
  "medical_history",
  "content",
  "notes",
  "rawbody"
]);
function scrubString(input) {
  return input.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]");
}
function scrubValue(value, depth = 0) {
  if (depth > 5) return "[TRUNCATED]";
  if (value === null || value === void 0) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubString(value.message),
      ...process.env["NODE_ENV"] !== "production" && value.stack ? { stack: scrubString(value.stack.split("\n").slice(0, 6).join("\n")) } : {}
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => scrubValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = scrubValue(val, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === "string") {
    return scrubString(value);
  }
  return value;
}
function writeLog(level, event, context) {
  const entry = {
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    level,
    event,
    ...context ? scrubValue(context) : {}
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}
var logger = {
  info: (event, context) => writeLog("info", event, context),
  warn: (event, context) => writeLog("warn", event, context),
  error: (event, err, context) => writeLog("error", event, {
    ...context || {},
    ...err !== void 0 ? { error: err } : {}
  })
};

// src/routes/setup.ts
import crypto6 from "crypto";
import { Router } from "express";
import { and as and2, asc as asc2, desc as desc3, eq as eq6, gt, isNull as isNull2, sql as sql2 } from "drizzle-orm";

// src/db/bootstrap.ts
import { eq as eq2, sql } from "drizzle-orm";

// src/lib/decimal.ts
function getCurrencyDecimals(currencyCode) {
  return currencyCode?.toUpperCase() === "SYP" ? 0 : 2;
}
function roundCurrency(value, currencyCode = "USD") {
  return formatScaled(parseDecimal(value), getCurrencyDecimals(currencyCode));
}
function normalizeCurrencyDb(value, currencyCode = "USD") {
  const rounded = roundCurrency(value, currencyCode);
  return formatScaled(parseDecimal(rounded), 4);
}
function formatPlainCurrency(value, currencyCode = "USD", includeCode = true) {
  const formatted = formatDecimalString(value, getCurrencyDecimals(currencyCode), false);
  return includeCode ? `${formatted} ${currencyCode}` : formatted;
}
var SCALE = 1000000n;
var SCALE_DIGITS = 6;
function parseDecimal(value) {
  if (value === null || value === void 0 || value === "") return 0n;
  const raw = typeof value === "number" ? value.toString() : value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid decimal value: ${raw}`);
  }
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart, fracPart = ""] = unsigned.split(".");
  const paddedFrac = (fracPart + "000000").slice(0, SCALE_DIGITS);
  const roundedExtra = fracPart.length > SCALE_DIGITS && Number(fracPart[SCALE_DIGITS]) >= 5 ? 1n : 0n;
  const scaled = BigInt(intPart) * SCALE + BigInt(paddedFrac) + roundedExtra;
  return negative ? -scaled : scaled;
}
function formatScaled(scaled, decimals = 2) {
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;
  let value = abs;
  if (decimals < SCALE_DIGITS) {
    const factor = 10n ** BigInt(SCALE_DIGITS - decimals);
    const rem = abs % factor;
    value = abs - rem + (rem * 2n >= factor ? factor : 0n);
  }
  const intPart = value / SCALE;
  const fracPart = (value % SCALE).toString().padStart(SCALE_DIGITS, "0");
  const trimmedFrac = decimals > 0 ? `.${fracPart.slice(0, decimals)}` : "";
  return `${negative ? "-" : ""}${intPart.toString()}${trimmedFrac}`;
}
function formatDecimalString(value, decimals = 2, useGrouping = true) {
  if (value === null || value === void 0 || value === "") return "\u2014";
  const scaled = parseDecimal(value);
  const raw = formatScaled(scaled, decimals);
  if (!useGrouping) return raw;
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [intStr, fracStr] = unsigned.split(".");
  const groupedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${groupedInt}${fracStr !== void 0 ? `.${fracStr}` : ""}`;
}
function formatFxRateDisplay(value, maxDecimals = 6, useGrouping = true) {
  if (value === null || value === void 0 || value === "") return "\u2014";
  const scaled = parseDecimal(value);
  const raw = formatScaled(scaled, maxDecimals);
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [intStr, fracStr = ""] = unsigned.split(".");
  const trimmedFrac = fracStr.replace(/0+$/, "");
  const intFormatted = useGrouping ? intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : intStr;
  return `${negative ? "-" : ""}${intFormatted}${trimmedFrac ? `.${trimmedFrac}` : ""}`;
}
function addDec(a, b, decimals = 4) {
  return formatScaled(parseDecimal(a) + parseDecimal(b), decimals);
}
function subDec(a, b, decimals = 4) {
  return formatScaled(parseDecimal(a) - parseDecimal(b), decimals);
}
function mulDec(a, b, decimals = 4) {
  const product = parseDecimal(a) * parseDecimal(b);
  const negative = product < 0n;
  const abs = negative ? -product : product;
  const quotient = (abs + SCALE / 2n) / SCALE;
  return formatScaled(negative ? -quotient : quotient, decimals);
}
function divDec(a, b, decimals = 4) {
  const divisor = parseDecimal(b);
  if (divisor === 0n) {
    throw new Error("Division by zero");
  }
  const dividend = parseDecimal(a);
  const negative = dividend < 0n !== divisor < 0n;
  const absDividend = (dividend < 0n ? -dividend : dividend) * SCALE;
  const absDivisor = divisor < 0n ? -divisor : divisor;
  const quotient = (absDividend + absDivisor / 2n) / absDivisor;
  return formatScaled(negative ? -quotient : quotient, decimals);
}
function cmpDec(a, b) {
  const da = parseDecimal(a);
  const db3 = parseDecimal(b);
  if (da > db3) return 1;
  if (da < db3) return -1;
  return 0;
}
function sumDec(values, decimals = 4) {
  let total = 0n;
  for (const v of values) {
    total += parseDecimal(v);
  }
  return formatScaled(total, decimals);
}
function calculateMarginPercent(profit, netRevenue) {
  if (cmpDec(netRevenue, "0") === 0) {
    return null;
  }
  const ratio = divDec(profit, netRevenue, 6);
  return mulDec(ratio, "100", 2);
}

// src/lib/audit.ts
import crypto4 from "crypto";
import { asc, desc as desc2, eq } from "drizzle-orm";
var GENESIS_HASH = "0".repeat(64);
function canonicalize(value) {
  if (value === null || value === void 0) return "null";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(",")}}`;
}
function sha256(input) {
  return crypto4.createHash("sha256").update(input, "utf8").digest("hex");
}
function computeEntryHash(prevHash, seq, payloadHash, createdAt) {
  return sha256(`${prevHash}|${seq}|${payloadHash}|${createdAt}`);
}
async function appendAuditLog(tx, input) {
  const [prev] = await tx.select({
    chainSeq: auditLogs.chainSeq,
    entryHash: auditLogs.entryHash
  }).from(auditLogs).where(eq(auditLogs.clinicId, input.clinicId)).orderBy(desc2(auditLogs.chainSeq), desc2(auditLogs.createdAt)).limit(1);
  const chainSeq = (prev?.chainSeq ?? 0) + 1;
  const prevHash = prev?.entryHash || GENESIS_HASH;
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  const payloadHash = sha256(
    canonicalize({
      clinicId: input.clinicId,
      actorUserId: input.actorUserId ?? null,
      actorEmail: input.actorEmail,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeState: input.beforeState ?? null,
      afterState: input.afterState ?? null,
      reason: input.reason ?? null
    })
  );
  const entryHash = computeEntryHash(prevHash, chainSeq, payloadHash, createdAt);
  const [inserted] = await tx.insert(auditLogs).values({
    clinicId: input.clinicId,
    actorUserId: input.actorUserId ?? null,
    actorEmail: input.actorEmail,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeState: input.beforeState ?? null,
    afterState: input.afterState ?? null,
    reason: input.reason ?? null,
    chainSeq,
    payloadHash,
    prevHash,
    entryHash,
    createdAt
  }).returning();
  return inserted;
}
async function verifyAuditChain(clinicId) {
  const rows = await db.select().from(auditLogs).where(eq(auditLogs.clinicId, clinicId)).orderBy(asc(auditLogs.chainSeq), asc(auditLogs.createdAt));
  let expectedPrevHash = GENESIS_HASH;
  let expectedSeq = 1;
  let checked = 0;
  for (const row of rows) {
    if (row.chainSeq === null || row.chainSeq === void 0 || !row.entryHash || !row.payloadHash) {
      continue;
    }
    checked += 1;
    if (row.chainSeq !== expectedSeq) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: `Sequence gap detected: expected ${expectedSeq}, found ${row.chainSeq}`,
        verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    if (row.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: "Previous hash mismatch \u2014 chain link broken",
        verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    const recomputedPayload = sha256(
      canonicalize({
        clinicId: row.clinicId,
        actorUserId: row.actorUserId ?? null,
        actorEmail: row.actorEmail,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        beforeState: row.beforeState ?? null,
        afterState: row.afterState ?? null,
        reason: row.reason ?? null
      })
    );
    if (recomputedPayload !== row.payloadHash) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: "Payload hash mismatch \u2014 record content was modified",
        verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    const recomputedEntry = computeEntryHash(row.prevHash, row.chainSeq, row.payloadHash, row.createdAt);
    if (recomputedEntry !== row.entryHash) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: "Entry hash mismatch \u2014 hash signature invalid",
        verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    expectedPrevHash = row.entryHash;
    expectedSeq += 1;
  }
  return {
    valid: true,
    totalChecked: checked,
    brokenAtSeq: null,
    brokenId: null,
    reason: null,
    verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// src/db/bootstrap.ts
var STATIC_CURRENCIES = [
  { code: "USD", name: "US Dollar", nameAr: "\u062F\u0648\u0644\u0627\u0631 \u0623\u0645\u0631\u064A\u0643\u064A", symbol: "$", decimalPlaces: 2 },
  { code: "SYP", name: "Syrian Pound", nameAr: "\u0644\u064A\u0631\u0629 \u0633\u0648\u0631\u064A\u0629", symbol: "\u0644.\u0633", decimalPlaces: 0 }
];
var STATIC_ROLES = [
  { code: "clinic_admin", name: "Clinic Admin", nameAr: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629" },
  { code: "dentist", name: "Dentist", nameAr: "\u0637\u0628\u064A\u0628 \u0623\u0633\u0646\u0627\u0646" },
  { code: "assistant", name: "Dental Assistant", nameAr: "\u0645\u0633\u0627\u0639\u062F \u0637\u0628\u064A\u0628" },
  { code: "receptionist", name: "Receptionist", nameAr: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644" },
  { code: "inventory_manager", name: "Inventory Manager", nameAr: "\u0623\u0645\u064A\u0646 \u0645\u0633\u062A\u0648\u062F\u0639" },
  { code: "accountant", name: "Accountant", nameAr: "\u0645\u062D\u0627\u0633\u0628" }
];
var STATIC_PERMISSIONS = [
  "clinic:manage",
  "appointments:manage",
  "patients:read",
  "patients:write",
  "clinical:read",
  "clinical:write",
  "execution:approve",
  "inventory:read",
  "inventory:manage",
  "purchasing:manage",
  "finance:read",
  "finance:invoice",
  "finance:payment",
  "finance:fx",
  "reports:view",
  "audit:view"
];
async function ensureStaticDictionaries(tx = db) {
  await tx.insert(currencies).values([...STATIC_CURRENCIES]).onConflictDoNothing();
  await tx.insert(roles).values([...STATIC_ROLES]).onConflictDoNothing();
  await tx.insert(permissions).values(STATIC_PERMISSIONS.map((code) => ({ code, description: code }))).onConflictDoNothing();
  const [adminRole] = await tx.select().from(roles).where(eq2(roles.code, "clinic_admin")).limit(1);
  if (adminRole) {
    const allPerms = await tx.select().from(permissions);
    const existingLinks = await tx.select({ permissionId: rolePermissions.permissionId }).from(rolePermissions).where(eq2(rolePermissions.roleId, adminRole.id));
    const linkedSet = new Set(existingLinks.map((l) => l.permissionId));
    const missing = allPerms.filter((p) => !linkedSet.has(p.id));
    if (missing.length > 0) {
      await tx.insert(rolePermissions).values(missing.map((p) => ({ roleId: adminRole.id, permissionId: p.id })));
    }
  }
}
async function hasAnyClinic() {
  const [row] = await db.select({ id: clinics.id }).from(clinics).limit(1);
  return Boolean(row);
}
async function initializeNewIndependentClinic(input) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = (input.username || normalizedEmail.split("@")[0] || "admin").trim().toLowerCase();
  const clinicName = (input.clinicName || input.clinicNameAr).trim();
  const clinicNameAr = (input.clinicNameAr || input.clinicName).trim();
  const branchName = (input.branchName || input.branchNameAr || "Main Branch").trim();
  const branchNameAr = (input.branchNameAr || input.branchName || "\u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A").trim();
  const adminFullName = (input.adminFullName || input.adminFullNameAr).trim();
  const adminFullNameAr = (input.adminFullNameAr || input.adminFullName).trim();
  const hourlyRate = (input.adminHourlyRate || "0").trim() || "0";
  if (!normalizedEmail) throw new Error("\u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0623\u0648 \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0637\u0644\u0648\u0628.");
  if (!input.password || input.password.length < 8 || input.password.length > 256) {
    throw new Error("\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0628\u064A\u0646 8 \u0648256 \u062D\u0631\u0641\u0627\u064B.");
  }
  if (!clinicName || !clinicNameAr) throw new Error("\u0627\u0633\u0645 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0645\u0637\u0644\u0648\u0628.");
  if (!adminFullName || !adminFullNameAr) throw new Error("\u0627\u0633\u0645 \u0627\u0644\u0645\u062F\u064A\u0631 \u0645\u0637\u0644\u0648\u0628.");
  if (cmpDec(input.sypPerUsdRate || "15000", "0") <= 0) {
    throw new Error("\u0633\u0639\u0631 \u0627\u0644\u0635\u0631\u0641 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0635\u0641\u0631.");
  }
  let safeLogoDataUrl = null;
  if (typeof input.logoDataUrl === "string" && input.logoDataUrl.trim()) {
    const trimmedLogo = input.logoDataUrl.trim();
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmedLogo)) {
      throw new Error("\u0635\u064A\u063A\u0629 \u0634\u0639\u0627\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629 (\u0627\u0644\u0645\u0633\u0645\u0648\u062D PNG / JPEG / WEBP \u0641\u0642\u0637).");
    }
    if (trimmedLogo.length > 5e5) {
      throw new Error("\u062D\u062C\u0645 \u0634\u0639\u0627\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D (500KB).");
    }
    safeLogoDataUrl = trimmedLogo;
  }
  return withTx(async (tx) => {
    const existingEmail = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${normalizedEmail}`).limit(1);
    if (existingEmail.length > 0) {
      throw new Error("EMAIL_ALREADY_REGISTERED:\u0647\u0630\u0627 \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0645\u0633\u062C\u0644 \u0645\u0633\u0628\u0642\u0627\u064B\u060C \u064A\u0631\u062C\u0649 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0628\u0631\u064A\u062F \u0622\u062E\u0631 \u0623\u0648 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644.");
    }
    await ensureStaticDictionaries(tx);
    const [clinic] = await tx.insert(clinics).values({
      name: clinicName,
      nameAr: clinicNameAr,
      baseCurrency: input.baseCurrency,
      reportingCurrency: input.reportingCurrency,
      defaultToothScheme: input.defaultToothScheme,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      addressAr: input.addressAr?.trim() || null,
      logoDataUrl: safeLogoDataUrl
    }).returning();
    const [branch] = await tx.insert(branches).values({
      clinicId: clinic.id,
      name: branchName,
      nameAr: branchNameAr,
      address: input.address?.trim() || null,
      phone: input.phone?.trim() || null
    }).returning();
    const [chair] = await tx.insert(chairs).values({
      clinicId: clinic.id,
      branchId: branch.id,
      code: (input.chairCode || "CH-01").trim(),
      name: (input.chairName || "Chair 1").trim(),
      nameAr: (input.chairNameAr || "\u0627\u0644\u0643\u0631\u0633\u064A 1").trim()
    }).returning();
    await tx.insert(workingHours).values([
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 0, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 1, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 2, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 3, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 4, openTime: "09:00", closeTime: "17:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 5, openTime: "00:00", closeTime: "00:00", isClosed: true },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 6, openTime: "09:00", closeTime: "18:00", isClosed: false }
    ]);
    const [adminUser] = await tx.insert(users).values({
      clinicId: clinic.id,
      branchId: branch.id,
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash: hashPassword(input.password),
      fullName: adminFullName,
      fullNameAr: adminFullNameAr,
      role: "clinic_admin",
      hourlyRate,
      hourlyRateCurrency: input.reportingCurrency,
      preferences: { odontogramMode: "3d", toothScheme: input.defaultToothScheme, theme: "light", fontScale: "normal" }
    }).returning();
    const sypRate = input.sypPerUsdRate || "15000";
    const sypToUsd = divDec("1", sypRate, 6);
    const usdToSyp = divDec(sypRate, "1", 6);
    await tx.insert(exchangeRates).values([
      { clinicId: clinic.id, fromCurrency: "USD", toCurrency: "USD", rate: "1.000000", source: "system_base", createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: "SYP", toCurrency: "SYP", rate: "1.000000", source: "system_base", createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: "USD", toCurrency: "SYP", rate: usdToSyp, source: "initial_clinic_setup", createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: "SYP", toCurrency: "USD", rate: sypToUsd, source: "initial_clinic_setup", createdBy: adminUser.id }
    ]);
    await tx.insert(cashAccounts).values([
      { clinicId: clinic.id, branchId: branch.id, name: "USD Main Cash Box", nameAr: "\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0631\u0626\u064A\u0633\u064A (USD)", accountType: "cash", currencyCode: "USD", currentBalance: "0.0000" },
      { clinicId: clinic.id, branchId: branch.id, name: "SYP Reception Cash Box", nameAr: "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 (SYP)", accountType: "cash", currencyCode: "SYP", currentBalance: "0.0000" }
    ]);
    await tx.insert(stockLocations).values({
      clinicId: clinic.id,
      branchId: branch.id,
      name: "Main Dispensary",
      nameAr: "\u0627\u0644\u0645\u0633\u062A\u0648\u062F\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A"
    });
    await tx.insert(overheadPolicies).values({
      clinicId: clinic.id,
      name: "Default Clinic Overhead Policy",
      allocationBasis: "per_hour",
      rateAmount: "0.0000",
      currencyCode: input.reportingCurrency,
      isActive: true
    });
    await appendAuditLog(tx, {
      clinicId: clinic.id,
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      action: "CLINIC_SELF_REGISTERED",
      entityType: "clinic",
      entityId: clinic.id,
      afterState: {
        clinicName: clinic.name,
        clinicNameAr: clinic.nameAr,
        baseCurrency: clinic.baseCurrency
      },
      reason: "Self-service public clinic registration"
    });
    return { clinic, branch, chair, user: adminUser };
  });
}
async function initializeFirstClinic(input) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = (input.username || normalizedEmail.split("@")[0] || "admin").trim().toLowerCase();
  const clinicName = (input.clinicName || input.clinicNameAr).trim();
  const clinicNameAr = (input.clinicNameAr || input.clinicName).trim();
  const branchName = (input.branchName || input.branchNameAr || "Main Branch").trim();
  const branchNameAr = (input.branchNameAr || input.branchName || "\u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A").trim();
  const adminFullName = (input.adminFullName || input.adminFullNameAr).trim();
  const adminFullNameAr = (input.adminFullNameAr || input.adminFullName).trim();
  const hourlyRate = (input.adminHourlyRate || "0").trim() || "0";
  if (!normalizedEmail) throw new Error("\u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0623\u0648 \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0637\u0644\u0648\u0628.");
  if (!input.password || input.password.length < 8 || input.password.length > 256) {
    throw new Error("\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0628\u064A\u0646 8 \u0648256 \u062D\u0631\u0641\u0627\u064B.");
  }
  if (!clinicName || !clinicNameAr) throw new Error("\u0627\u0633\u0645 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0645\u0637\u0644\u0648\u0628.");
  if (!adminFullName || !adminFullNameAr) throw new Error("\u0627\u0633\u0645 \u0627\u0644\u0645\u062F\u064A\u0631 \u0645\u0637\u0644\u0648\u0628.");
  if (cmpDec(input.sypPerUsdRate || "15000", "0") <= 0) {
    throw new Error("\u0633\u0639\u0631 \u0627\u0644\u0635\u0631\u0641 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0635\u0641\u0631.");
  }
  let safeLogoDataUrl = null;
  if (typeof input.logoDataUrl === "string" && input.logoDataUrl.trim()) {
    const trimmedLogo = input.logoDataUrl.trim();
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmedLogo)) {
      throw new Error("\u0635\u064A\u063A\u0629 \u0634\u0639\u0627\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629 (\u0627\u0644\u0645\u0633\u0645\u0648\u062D PNG / JPEG / WEBP \u0641\u0642\u0637).");
    }
    if (trimmedLogo.length > 5e5) {
      throw new Error("\u062D\u062C\u0645 \u0634\u0639\u0627\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D (500KB).");
    }
    safeLogoDataUrl = trimmedLogo;
  }
  return withTx(async (tx) => {
    const existing = await tx.select({ id: clinics.id }).from(clinics).limit(1);
    if (existing.length > 0) {
      throw new Error("CLINIC_ALREADY_INITIALIZED");
    }
    await ensureStaticDictionaries(tx);
    const [clinic] = await tx.insert(clinics).values({
      name: clinicName,
      nameAr: clinicNameAr,
      baseCurrency: input.baseCurrency,
      reportingCurrency: input.reportingCurrency,
      defaultToothScheme: input.defaultToothScheme,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      addressAr: input.addressAr?.trim() || null,
      logoDataUrl: safeLogoDataUrl
    }).returning();
    const [branch] = await tx.insert(branches).values({
      clinicId: clinic.id,
      name: branchName,
      nameAr: branchNameAr,
      address: input.address?.trim() || null,
      phone: input.phone?.trim() || null
    }).returning();
    const [chair] = await tx.insert(chairs).values({
      clinicId: clinic.id,
      branchId: branch.id,
      code: (input.chairCode || "CH-01").trim(),
      name: (input.chairName || "Chair 1").trim(),
      nameAr: (input.chairNameAr || "\u0627\u0644\u0643\u0631\u0633\u064A 1").trim()
    }).returning();
    await tx.insert(workingHours).values([
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 0, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 1, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 2, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 3, openTime: "09:00", closeTime: "18:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 4, openTime: "09:00", closeTime: "17:00", isClosed: false },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 5, openTime: "00:00", closeTime: "00:00", isClosed: true },
      { clinicId: clinic.id, branchId: branch.id, dayOfWeek: 6, openTime: "09:00", closeTime: "18:00", isClosed: false }
    ]);
    const existingEmail = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${normalizedEmail}`).limit(1);
    if (existingEmail.length > 0) throw new Error("USER_ALREADY_ASSIGNED");
    const [adminUser] = await tx.insert(users).values({
      clinicId: clinic.id,
      branchId: branch.id,
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash: hashPassword(input.password),
      fullName: adminFullName,
      fullNameAr: adminFullNameAr,
      role: "clinic_admin",
      hourlyRate,
      hourlyRateCurrency: input.reportingCurrency,
      preferences: { odontogramMode: "3d", toothScheme: input.defaultToothScheme, theme: "light", fontScale: "normal" }
    }).returning();
    const sypRate = input.sypPerUsdRate || "15000";
    const sypToUsd = divDec("1", sypRate, 6);
    const usdToSyp = divDec(sypRate, "1", 6);
    await tx.insert(exchangeRates).values([
      { clinicId: clinic.id, fromCurrency: "USD", toCurrency: "USD", rate: "1.000000", source: "system_base", createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: "SYP", toCurrency: "SYP", rate: "1.000000", source: "system_base", createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: "USD", toCurrency: "SYP", rate: usdToSyp, source: "initial_clinic_setup", createdBy: adminUser.id },
      { clinicId: clinic.id, fromCurrency: "SYP", toCurrency: "USD", rate: sypToUsd, source: "initial_clinic_setup", createdBy: adminUser.id }
    ]);
    await tx.insert(fxRateSnapshots).values([
      { clinicId: clinic.id, fromCurrency: "USD", toCurrency: "USD", rate: "1.000000", source: "system_base" },
      { clinicId: clinic.id, fromCurrency: "SYP", toCurrency: "USD", rate: sypToUsd, source: "initial_clinic_setup" }
    ]);
    await tx.insert(cashAccounts).values([
      { clinicId: clinic.id, branchId: branch.id, name: "USD Main Cash Box", nameAr: "\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0631\u0626\u064A\u0633\u064A (USD)", accountType: "cash", currencyCode: "USD", currentBalance: "0.0000" },
      { clinicId: clinic.id, branchId: branch.id, name: "SYP Reception Cash Box", nameAr: "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 (SYP)", accountType: "cash", currencyCode: "SYP", currentBalance: "0.0000" }
    ]);
    await tx.insert(stockLocations).values({
      clinicId: clinic.id,
      branchId: branch.id,
      name: "Main Dispensary",
      nameAr: "\u0627\u0644\u0645\u0633\u062A\u0648\u062F\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A"
    });
    await tx.insert(overheadPolicies).values({
      clinicId: clinic.id,
      name: "Default Clinic Overhead Policy",
      allocationBasis: "per_hour",
      rateAmount: "0.0000",
      currencyCode: input.reportingCurrency,
      isActive: true
    });
    await tx.insert(notificationTemplates).values({
      clinicId: clinic.id,
      channel: "whatsapp",
      code: "APPT_REMINDER_V1",
      bodyAr: "\u062A\u0630\u0643\u064A\u0631 \u0645\u0646 {{clinic_name}}: \u0644\u062F\u064A\u0643\u0645 \u0645\u0648\u0639\u062F \u064A\u0648\u0645 {{date}} \u0627\u0644\u0633\u0627\u0639\u0629 {{time}}. \u0644\u0644\u062A\u0623\u0643\u064A\u062F \u0623\u0648 \u0627\u0644\u0625\u0644\u063A\u0627\u0621 \u0627\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0631\u0645\u0632 {{confirm_code}}.",
      bodyEn: "Reminder from {{clinic_name}}: Your appointment is on {{date}} at {{time}}. Confirm/cancel code: {{confirm_code}}.",
      variablesSchema: ["clinic_name", "date", "time", "confirm_code"],
      isActive: true
    });
    await appendAuditLog(tx, {
      clinicId: clinic.id,
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      action: "CLINIC_INITIALIZED",
      entityType: "clinic",
      entityId: clinic.id,
      afterState: {
        clinicName: clinic.name,
        clinicNameAr: clinic.nameAr,
        baseCurrency: clinic.baseCurrency,
        reportingCurrency: clinic.reportingCurrency,
        defaultToothScheme: clinic.defaultToothScheme,
        initialChairCode: chair.code
      },
      reason: "First-run offline local clinic setup"
    });
    return { clinic, branch, chair, user: adminUser };
  });
}

// src/middleware/auth.ts
import { and, eq as eq3, isNull } from "drizzle-orm";
var ROLE_PERMISSIONS = {
  clinic_admin: [
    "clinic:manage",
    "appointments:manage",
    "patients:read",
    "patients:write",
    "clinical:read",
    "clinical:write",
    "execution:approve",
    "inventory:read",
    "inventory:manage",
    "purchasing:manage",
    "finance:read",
    "finance:invoice",
    "finance:payment",
    "finance:fx",
    "reports:view",
    "audit:view"
  ],
  dentist: [
    "appointments:manage",
    "patients:read",
    "patients:write",
    "clinical:read",
    "clinical:write",
    "execution:approve",
    "inventory:read",
    "reports:view"
  ],
  assistant: [
    "appointments:manage",
    "patients:read",
    "clinical:read",
    "clinical:write",
    "inventory:read"
  ],
  receptionist: [
    "appointments:manage",
    "patients:read",
    "patients:write",
    "finance:read",
    "finance:invoice",
    "finance:payment"
  ],
  inventory_manager: [
    "inventory:read",
    "inventory:manage",
    "purchasing:manage",
    "reports:view"
  ],
  accountant: [
    "patients:read",
    "inventory:read",
    "purchasing:manage",
    "finance:read",
    "finance:invoice",
    "finance:payment",
    "finance:fx",
    "reports:view",
    "audit:view"
  ]
};
var AUTH_COOKIE_NAME = "dcos_session";
function getPermissionsForRole(role) {
  if (!role || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) {
    return [];
  }
  return ROLE_PERMISSIONS[role];
}
function hasPermission(req, permission) {
  if (!req.clinicId || !req.clinicUser) return false;
  return Boolean(req.permissions?.includes(permission));
}
function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice("Bearer ".length).trim();
    if (bearer) return { token: bearer, fromCookie: false };
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim()) {
    return { token: cookieToken.trim(), fromCookie: true };
  }
  return { token: null, fromCookie: false };
}
async function isRequestAuthenticated(req) {
  const { token } = extractToken(req);
  if (!token || token.startsWith("demo_")) return false;
  const payload = verifyJwt(token);
  if (!payload) return false;
  try {
    const tokenHash = sha256Hex(token);
    const [session] = await db.select({ id: localSessions.id, expiresAt: localSessions.expiresAt }).from(localSessions).where(
      and(
        eq3(localSessions.id, payload.sid),
        eq3(localSessions.tokenHash, tokenHash),
        isNull(localSessions.revokedAt)
      )
    ).limit(1);
    if (!session || session.expiresAt < (/* @__PURE__ */ new Date()).toISOString()) return false;
    const [user] = await db.select({ id: users.id, clinicId: users.clinicId, isActive: users.isActive }).from(users).where(eq3(users.id, payload.sub)).limit(1);
    if (!user || !user.isActive || user.clinicId !== payload.cid) return false;
    return true;
  } catch {
    return false;
  }
}
function passesCsrfCheck(req) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  if (req.headers["x-requested-with"] === "DentalClinicOS") return true;
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(",")[0].trim()) return true;
    } catch {
      return false;
    }
  }
  return false;
}
var requireAuth = async (req, res, next) => {
  const { token, fromCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Missing session" });
    return;
  }
  if (token.startsWith("demo_")) {
    res.status(403).json({ error: "DEMO_TOKENS_DISABLED" });
    return;
  }
  if (fromCookie && !passesCsrfCheck(req)) {
    res.status(403).json({ error: "Forbidden: CSRF verification failed" });
    return;
  }
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({ error: "Unauthorized: Invalid or expired session" });
    return;
  }
  try {
    const tokenHash = sha256Hex(token);
    const [session] = await db.select().from(localSessions).where(
      and(
        eq3(localSessions.id, payload.sid),
        eq3(localSessions.tokenHash, tokenHash),
        isNull(localSessions.revokedAt)
      )
    ).limit(1);
    if (!session || session.expiresAt < (/* @__PURE__ */ new Date()).toISOString()) {
      res.status(401).json({ error: "Unauthorized: Session expired or revoked" });
      return;
    }
    const [user] = await db.select().from(users).where(eq3(users.id, payload.sub)).limit(1);
    if (!user || !user.isActive) {
      res.status(403).json({ error: "Forbidden: Staff account is disabled" });
      return;
    }
    if (payload.cid !== user.clinicId) {
      res.status(401).json({ error: "Unauthorized: Session clinic mismatch" });
      return;
    }
    const [clinic] = await db.select().from(clinics).where(eq3(clinics.id, user.clinicId)).limit(1);
    if (!clinic) {
      res.status(412).json({ error: "CLINIC_NOT_INITIALIZED", needsSetup: true });
      return;
    }
    void db.update(localSessions).set({ lastActivityAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq3(localSessions.id, session.id));
    req.clinicId = clinic.id;
    req.sessionId = session.id;
    req.clinicUser = {
      id: user.id,
      clinicId: user.clinicId,
      branchId: user.branchId,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      fullNameAr: user.fullNameAr,
      role: user.role,
      hourlyRate: user.hourlyRate,
      isActive: user.isActive,
      preferences: user.preferences ?? {}
    };
    req.permissions = getPermissionsForRole(user.role);
    next();
  } catch (error) {
    console.error("Local auth verification error:", error);
    res.status(500).json({ error: "Failed to verify local session" });
  }
};
function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.clinicId || !req.clinicUser) {
      res.status(401).json({ error: "Unauthorized: Missing session context" });
      return;
    }
    if (!hasPermission(req, permission)) {
      res.status(403).json({
        error: `Forbidden: Missing required permission (${permission})`
      });
      return;
    }
    next();
  };
}
function requireAnyPermission(...permissions2) {
  return (req, res, next) => {
    if (!req.clinicId || !req.clinicUser) {
      res.status(401).json({ error: "Unauthorized: Missing session context" });
      return;
    }
    if (permissions2.length === 0 || !permissions2.some((p) => hasPermission(req, p))) {
      res.status(403).json({
        error: `Forbidden: Missing required permission (${permissions2.join(" | ")})`
      });
      return;
    }
    next();
  };
}

// src/middleware/rateLimit.ts
function createRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  const { windowMs, maxRequests, keyPrefix, keyGenerator } = options;
  return (req, res, next) => {
    const now = Date.now();
    if (buckets.size > 2e3) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    const clientIp = typeof req.ip === "string" && req.ip || typeof req.socket?.remoteAddress === "string" && req.socket.remoteAddress || "unknown";
    const key = keyGenerator ? keyGenerator(req) : `${keyPrefix}:${clientIp}`;
    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (current.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1e3));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: "RATE_LIMIT_EXCEEDED",
        message: "Too many authentication or setup attempts. Please wait a moment and try again.",
        retryAfterSeconds: retryAfterSec
      });
      return;
    }
    current.count += 1;
    next();
  };
}

// src/lib/passwordPolicy.ts
function validatePasswordPolicy(password) {
  const minLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password);
  const checksPassed = [minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial].filter(Boolean).length;
  let score = 0;
  if (password.length > 0) {
    if (!minLength || checksPassed <= 2) {
      score = 1;
    } else if (checksPassed === 3) {
      score = 2;
    } else if (checksPassed === 4) {
      score = 3;
    } else {
      score = password.length >= 12 ? 4 : 4;
    }
  }
  let tier = "weak";
  if (score >= 4) tier = "strong";
  else if (score === 3) tier = "good";
  else if (score === 2) tier = "fair";
  const isValid = minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;
  return {
    minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    score,
    tier,
    isValid
  };
}

// src/db/seed-local.ts
import path5 from "node:path";
import { eq as eq4 } from "drizzle-orm";
function daysAgo(days) {
  const d = /* @__PURE__ */ new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}
function futureDate(days) {
  const d = /* @__PURE__ */ new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}
async function seedFiveSamplePatients(clinicId, branchId, chairId, dentistId, options) {
  const { and: and10 } = await import("drizzle-orm");
  if (options?.allowWithRealPatients) {
    const existingSamples = await db.select({ id: patients.id }).from(patients).where(and10(eq4(patients.clinicId, clinicId), eq4(patients.isSample, true))).limit(1);
    if (existingSamples.length > 0) {
      return {
        seeded: false,
        patientCount: 0,
        message: "\u0627\u0644\u0645\u0631\u0636\u0649 \u0627\u0644\u0646\u0645\u0648\u0630\u062C\u064A\u0648\u0646 \u0645\u062D\u0645\u0651\u0644\u0648\u0646 \u0645\u0633\u0628\u0642\u0627\u064B \u0641\u064A \u0627\u0644\u0639\u064A\u0627\u062F\u0629."
      };
    }
  } else {
    const existingPatients = await db.select({ id: patients.id }).from(patients).where(eq4(patients.clinicId, clinicId)).limit(1);
    if (existingPatients.length > 0) {
      return { seeded: false, patientCount: 0 };
    }
  }
  await withTx(async (tx) => {
    const [dentist] = await tx.select().from(users).where(eq4(users.id, dentistId)).limit(1);
    const [location] = await tx.select().from(stockLocations).where(eq4(stockLocations.clinicId, clinicId)).limit(1);
    const [usdCash] = await tx.select().from(cashAccounts).where(eq4(cashAccounts.clinicId, clinicId)).limit(1);
    const [fxSnap] = await tx.insert(fxRateSnapshots).values({ clinicId, fromCurrency: "USD", toCurrency: "USD", rate: "1.000000", source: "sample_seed" }).returning();
    const tplDefs = [
      { code: "COMP-1", name: "Composite Filling", nameAr: "\u062D\u0634\u0648\u0629 \u062A\u062C\u0645\u064A\u0644\u064A\u0629 \u0643\u0648\u0645\u0628\u0648\u0632\u064A\u062A", category: "restorative", price: "65.0000", min: 35 },
      { code: "RCT-1", name: "Root Canal Treatment", nameAr: "\u0639\u0644\u0627\u062C \u0639\u0635\u0628 \u0643\u0627\u0645\u0644", category: "endodontics", price: "180.0000", min: 60 },
      { code: "CRN-ZR", name: "Zirconia Crown", nameAr: "\u062A\u0627\u062C \u0632\u064A\u0631\u0643\u0648\u0646", category: "prosthodontics", price: "260.0000", min: 50 },
      { code: "IMP-TI", name: "Titanium Implant", nameAr: "\u0632\u0631\u0639\u0629 \u062A\u064A\u062A\u0627\u0646\u064A\u0648\u0645", category: "implants", price: "650.0000", min: 75 },
      { code: "SCL-1", name: "Scaling & Polishing", nameAr: "\u062A\u0646\u0638\u064A\u0641 \u062C\u064A\u0631 \u0648\u062A\u0644\u0645\u064A\u0639", category: "preventive", price: "45.0000", min: 30 },
      { code: "EXT-1", name: "Simple Extraction", nameAr: "\u0642\u0644\u0639 \u0633\u0646 \u0628\u0633\u064A\u0637", category: "surgery", price: "55.0000", min: 25 },
      { code: "VEN-1", name: "Ceramic Veneer", nameAr: "\u0639\u062F\u0633\u0629 \u0641\u064A\u0646\u064A\u0631 \u062E\u0632\u0641\u064A\u0629", category: "esthetic", price: "290.0000", min: 45 },
      { code: "PED-FL", name: "Pediatric Filling", nameAr: "\u062D\u0634\u0648\u0629 \u0633\u0646 \u0644\u0628\u0646\u064A", category: "pediatric", price: "40.0000", min: 25 }
    ];
    const tplMap = /* @__PURE__ */ new Map();
    for (const td of tplDefs) {
      const [existing] = await tx.select().from(procedureTemplates).where(eq4(procedureTemplates.code, td.code)).limit(1);
      if (existing) {
        const [ver2] = await tx.select().from(procedureTemplateVersions).where(eq4(procedureTemplateVersions.templateId, existing.id)).limit(1);
        if (ver2) {
          tplMap.set(td.code, { id: existing.id, versionId: ver2.id, price: td.price, nameAr: td.nameAr, min: td.min });
          continue;
        }
      }
      const [tpl] = await tx.insert(procedureTemplates).values({
        clinicId,
        code: td.code,
        name: td.name,
        nameAr: td.nameAr,
        category: td.category,
        defaultPrice: td.price,
        currencyCode: "USD"
      }).returning();
      const [ver] = await tx.insert(procedureTemplateVersions).values({
        clinicId,
        templateId: tpl.id,
        versionNumber: 1,
        name: td.name,
        nameAr: td.nameAr,
        estimatedMinutes: td.min,
        defaultPrice: td.price,
        currencyCode: "USD",
        estimatedLaborCost: "15.0000",
        estimatedExternalCost: td.code === "CRN-ZR" ? "70.0000" : "0.0000",
        estimatedOverheadCost: "8.0000",
        materialsSpec: []
      }).returning();
      tplMap.set(td.code, { id: tpl.id, versionId: ver.id, price: td.price, nameAr: td.nameAr, min: td.min });
    }
    const [supplier] = await tx.insert(suppliers).values({ clinicId, name: "Al-Shifa Dental Supply", nameAr: "\u0627\u0644\u0634\u0641\u0627\u0621 \u0644\u0645\u0633\u062A\u0644\u0632\u0645\u0627\u062A \u0637\u0628 \u0627\u0644\u0623\u0633\u0646\u0627\u0646", phone: "+963-11-5550101" }).returning();
    const matDefs = [
      { sku: "MAT-COMP-A2", name: "Composite A2 Syringe", nameAr: "\u0643\u0648\u0645\u0628\u0648\u0632\u064A\u062A A2", category: "restorative", unit: "g", qty: "40.0000", cost: "3.500000", lot: "CMP-2026-A" },
      { sku: "MAT-ANESTH", name: "Lidocaine Cartridge", nameAr: "\u0623\u0645\u0628\u0648\u0644\u0629 \u062A\u062E\u062F\u064A\u0631 \u0644\u064A\u062F\u0648\u0643\u0627\u0626\u064A\u0646", category: "anesthetic", unit: "cartridge", qty: "120.0000", cost: "0.650000", lot: "LID-2026-B" },
      { sku: "MAT-GLOVES", name: "Nitrile Gloves Box", nameAr: "\u0642\u0641\u0627\u0632\u0627\u062A \u0646\u064A\u062A\u0631\u064A\u0644", category: "sterilization", unit: "pair", qty: "250.0000", cost: "0.180000", lot: "GLV-2026-C" }
    ];
    for (const m of matDefs) {
      const [mat] = await tx.insert(materials).values({ clinicId, sku: m.sku, name: m.name, nameAr: m.nameAr, category: m.category, baseUnitCode: m.unit, minStockLevel: "10.0000" }).returning();
      if (location) {
        const [lot] = await tx.insert(lots).values({
          clinicId,
          branchId,
          locationId: location.id,
          materialId: mat.id,
          supplierId: supplier.id,
          lotNumber: m.lot,
          purchaseDate: daysAgo(45).slice(0, 10),
          expiryDate: futureDate(420).slice(0, 10),
          initialBaseQty: m.qty,
          remainingBaseQty: m.qty,
          unitCostOriginal: m.cost,
          currencyCode: "USD",
          fxSnapshotId: fxSnap.id,
          unitCostReporting: m.cost,
          status: "active"
        }).returning();
        await tx.insert(stockMovements).values({
          clinicId,
          branchId,
          materialId: mat.id,
          lotId: lot.id,
          movementType: "receipt",
          quantityBase: m.qty,
          unitCostReporting: m.cost,
          totalCostReporting: (Number(m.qty) * Number(m.cost)).toFixed(4),
          referenceType: "initial_sample_stock",
          referenceId: lot.id,
          createdBy: dentistId
        });
      }
    }
    const samplePatients = [
      {
        fileNumber: "P-1001",
        fullName: "Ahmad Al-Khatib",
        fullNameAr: "\u0623\u062D\u0645\u062F \u0627\u0644\u062E\u0637\u064A\u0628",
        phone: "+963-944-112233",
        gender: "male",
        dob: "1986-04-12",
        bloodType: "O+",
        address: "\u062F\u0645\u0634\u0642 \u2014 \u0627\u0644\u0645\u0632\u0629",
        emergencyName: "\u0633\u0627\u0645\u064A \u0627\u0644\u062E\u0637\u064A\u0628",
        emergencyPhone: "+963-944-998877",
        history: { diabetes: true, hypertension: true, bloodThinners: true, cardiacCondition: false, bleedingDisorder: false, asaClass: "ASA II", smokingStatus: "former", chronicDiseases: "\u0633\u0643\u0631\u064A \u0646\u0648\u0639 \u062B\u0627\u0646\u064A\u060C \u0627\u0631\u062A\u0641\u0627\u0639 \u0636\u063A\u0637 \u062F\u0645 \u0645\u0636\u0628\u0648\u0637" },
        allergies: [{ allergen: "\u0627\u0644\u0628\u0646\u0633\u0644\u064A\u0646 (Penicillin)", severity: "severe", reaction: "\u0637\u0641\u062D \u062C\u0644\u062F\u064A \u0648\u0635\u0639\u0648\u0628\u0629 \u062A\u0646\u0641\u0633" }],
        meds: [{ name: "Metformin", dosage: "500mg", frequency: "\u0645\u0631\u062A\u064A\u0646 \u064A\u0648\u0645\u064A\u0627\u064B" }, { name: "Aspirin", dosage: "81mg", frequency: "\u0645\u0631\u0629 \u064A\u0648\u0645\u064A\u0627\u064B (\u0645\u0645\u064A\u0639 \u062F\u0645)" }],
        dentition: "permanent",
        findings: [
          { tooth: "16", cond: "root_canal", surfaces: ["O", "M"], status: "completed", code: "RCT-1", days: 180, note: "\u0639\u0644\u0627\u062C \u0639\u0635\u0628 \u0645\u0643\u062A\u0645\u0644 3 \u0623\u0642\u0646\u064A\u0629" },
          { tooth: "16", cond: "crown", surfaces: ["O", "M", "D", "B", "L"], status: "completed", code: "CRN-ZR", days: 140, note: "\u062A\u062B\u0628\u064A\u062A \u062A\u0627\u062C \u0632\u064A\u0631\u0643\u0648\u0646 \u0646\u0647\u0627\u0626\u064A" },
          { tooth: "26", cond: "filling", surfaces: ["O", "D"], status: "completed", code: "COMP-1", days: 95, note: "\u062D\u0634\u0648\u0629 \u0643\u0648\u0645\u0628\u0648\u0632\u064A\u062A A2" },
          { tooth: "36", cond: "implant", surfaces: ["O"], status: "completed", code: "IMP-TI", days: 60, note: "\u0632\u0631\u0639\u0629 \u062A\u064A\u062A\u0627\u0646\u064A\u0648\u0645 \u0628\u0642\u0637\u0631 4.2\u0645\u0645" },
          { tooth: "46", cond: "caries", surfaces: ["O", "B"], status: "planned", code: "COMP-1", days: 10, note: "\u0646\u062E\u0631 \u0639\u0627\u062C\u064A \u0645\u062A\u0648\u0633\u0637 \u064A\u062D\u062A\u0627\u062C \u062D\u0634\u0648\u0629" },
          { tooth: "18", cond: "missing", surfaces: [], status: "current", code: "", days: 200, note: "\u0633\u0646 \u0645\u0641\u0642\u0648\u062F \u0642\u062F\u064A\u0645\u0627\u064B" }
        ]
      },
      {
        fileNumber: "P-1002",
        fullName: "Layla Mansour",
        fullNameAr: "\u0644\u064A\u0644\u0649 \u0645\u0646\u0635\u0648\u0631",
        phone: "+963-933-445566",
        gender: "female",
        dob: "1993-09-25",
        bloodType: "A+",
        address: "\u062F\u0645\u0634\u0642 \u2014 \u0623\u0628\u0648 \u0631\u0645\u0627\u0646\u0629",
        emergencyName: "\u0631\u064A\u0645 \u0645\u0646\u0635\u0648\u0631",
        emergencyPhone: "+963-933-112200",
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: false, bleedingDisorder: false, pregnancyStatus: "\u062D\u0627\u0645\u0644 \u2014 \u0627\u0644\u0634\u0647\u0631 \u0627\u0644\u0631\u0627\u0628\u0639", asaClass: "ASA II", smokingStatus: "never", chronicDiseases: "\u0644\u0627 \u064A\u0648\u062C\u062F" },
        allergies: [{ allergen: "\u0644\u0627\u062A\u0643\u0633 (Latex)", severity: "moderate", reaction: "\u062A\u062D\u0633\u0633 \u062C\u0644\u062F\u064A \u0645\u0648\u0636\u0639\u064A" }],
        meds: [{ name: "Folic Acid", dosage: "5mg", frequency: "\u0645\u0631\u0629 \u064A\u0648\u0645\u064A\u0627\u064B" }],
        dentition: "permanent",
        findings: [
          { tooth: "11", cond: "veneer", surfaces: ["B"], status: "completed", code: "VEN-1", days: 110, note: "\u0639\u062F\u0633\u0629 \u0641\u064A\u0646\u064A\u0631 BL1" },
          { tooth: "21", cond: "veneer", surfaces: ["B"], status: "completed", code: "VEN-1", days: 110, note: "\u0639\u062F\u0633\u0629 \u0641\u064A\u0646\u064A\u0631 BL1" },
          { tooth: "14", cond: "filling", surfaces: ["O"], status: "completed", code: "COMP-1", days: 45, note: "\u062A\u0631\u0645\u064A\u0645 \u062A\u062C\u0645\u064A\u0644\u064A \u0645\u062D\u0627\u0641\u0638" },
          { tooth: "24", cond: "caries", surfaces: ["M", "O"], status: "planned", code: "COMP-1", days: 5, note: "\u0645\u0624\u062C\u0644 \u0644\u0645\u0627 \u0628\u0639\u062F \u0627\u0644\u062B\u0644\u062B \u0627\u0644\u062B\u0627\u0646\u064A \u0644\u0644\u062D\u0645\u0644" }
        ]
      },
      {
        fileNumber: "P-1003",
        fullName: "Omar Haddad",
        fullNameAr: "\u0639\u0645\u0631 \u062D\u062F\u0627\u062F",
        phone: "+963-955-778899",
        gender: "male",
        dob: "1978-01-19",
        bloodType: "B+",
        address: "\u062F\u0645\u0634\u0642 \u2014 \u0627\u0644\u0634\u0639\u0644\u0627\u0646",
        emergencyName: "\u0645\u0627\u0632\u0646 \u062D\u062F\u0627\u062F",
        emergencyPhone: "+963-955-001122",
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: true, bleedingDisorder: false, asaClass: "ASA III", smokingStatus: "current", chronicDiseases: "\u0642\u0635\u0629 \u0642\u0644\u0628\u064A\u0629 \u0645\u0633\u062A\u0642\u0631\u0629 \u2014 \u062F\u0639\u0627\u0645\u0629 \u0642\u0644\u0628\u064A\u0629 2023" },
        allergies: [],
        meds: [{ name: "Clopidogrel", dosage: "75mg", frequency: "\u0645\u0631\u0629 \u064A\u0648\u0645\u064A\u0627\u064B" }],
        dentition: "permanent",
        findings: [
          { tooth: "31", cond: "ortho", surfaces: ["B"], status: "current", code: "", days: 150, note: "\u0645\u062A\u0627\u0628\u0639\u0629 \u062A\u0642\u0648\u064A\u0645 \u062B\u0627\u0628\u062A" },
          { tooth: "32", cond: "ortho", surfaces: ["B"], status: "current", code: "", days: 150, note: "\u0645\u062A\u0627\u0628\u0639\u0629 \u062A\u0642\u0648\u064A\u0645 \u062B\u0627\u0628\u062A" },
          { tooth: "41", cond: "ortho", surfaces: ["B"], status: "current", code: "", days: 150, note: "\u0645\u062A\u0627\u0628\u0639\u0629 \u062A\u0642\u0648\u064A\u0645 \u062B\u0627\u0628\u062A" },
          { tooth: "42", cond: "ortho", surfaces: ["B"], status: "current", code: "", days: 150, note: "\u0645\u062A\u0627\u0628\u0639\u0629 \u062A\u0642\u0648\u064A\u0645 \u062B\u0627\u0628\u062A" },
          { tooth: "25", cond: "fracture", surfaces: ["O", "D"], status: "in_progress", code: "CRN-ZR", days: 12, note: "\u062A\u062D\u0636\u064A\u0631 \u0633\u0646 \u0644\u062A\u0627\u062C \u0632\u064A\u0631\u0643\u0648\u0646" },
          { tooth: "47", cond: "missing", surfaces: [], status: "current", code: "", days: 220, note: "\u0642\u0644\u0639 \u0633\u0627\u0628\u0642 \u0642\u0628\u0644 \u0633\u0646\u062A\u064A\u0646" }
        ]
      },
      {
        fileNumber: "P-1004",
        fullName: "Sara Al-Masri",
        fullNameAr: "\u0633\u0627\u0631\u0629 \u0627\u0644\u0645\u0635\u0631\u064A",
        phone: "+963-966-223344",
        gender: "female",
        dob: "2018-06-03",
        bloodType: "AB+",
        address: "\u062F\u0645\u0634\u0642 \u2014 \u0643\u0641\u0631\u0633\u0648\u0633\u0629",
        emergencyName: "\u0646\u0648\u0631 \u0627\u0644\u0645\u0635\u0631\u064A (\u0627\u0644\u0623\u0645)",
        emergencyPhone: "+963-966-887766",
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: false, bleedingDisorder: false, asaClass: "ASA I", smokingStatus: "never", chronicDiseases: "\u0644\u0627 \u064A\u0648\u062C\u062F" },
        allergies: [],
        meds: [],
        dentition: "primary",
        findings: [
          { tooth: "55", cond: "filling", surfaces: ["O"], status: "completed", code: "PED-FL", days: 30, note: "\u062D\u0634\u0648\u0629 \u063A\u0644\u0627\u0633 \u0623\u064A\u0648\u0646\u0648\u0645\u0631" },
          { tooth: "75", cond: "caries", surfaces: ["O", "D"], status: "planned", code: "PED-FL", days: 4, note: "\u0646\u062E\u0631 \u0633\u0637\u062D\u064A \u0641\u064A \u0627\u0644\u0631\u062D\u0649 \u0627\u0644\u0644\u0628\u0646\u064A\u0629" }
        ]
      },
      {
        fileNumber: "P-1005",
        fullName: "Khaled Darwish",
        fullNameAr: "\u062E\u0627\u0644\u062F \u062F\u0631\u0648\u064A\u0634",
        phone: "+963-991-334455",
        gender: "male",
        dob: "1990-11-28",
        bloodType: "O-",
        address: "\u062F\u0645\u0634\u0642 \u2014 \u0627\u0644\u0645\u0627\u0644\u0643\u064A",
        emergencyName: "\u0637\u0627\u0631\u0642 \u062F\u0631\u0648\u064A\u0634",
        emergencyPhone: "+963-991-665544",
        history: { diabetes: false, hypertension: false, bloodThinners: false, cardiacCondition: false, bleedingDisorder: false, asaClass: "ASA I", smokingStatus: "never", chronicDiseases: "\u0644\u0627 \u064A\u0648\u062C\u062F" },
        allergies: [],
        meds: [],
        dentition: "permanent",
        findings: [
          { tooth: "17", cond: "filling", surfaces: ["O"], status: "completed", code: "COMP-1", days: 200, note: "\u062D\u0634\u0648\u0629 \u0642\u062F\u064A\u0645\u0629 \u0633\u0644\u064A\u0645\u0629" },
          { tooth: "27", cond: "root_canal", surfaces: ["O"], status: "completed", code: "RCT-1", days: 75, note: "\u0639\u0644\u0627\u062C \u0639\u0635\u0628 \u0645\u0643\u062A\u0645\u0644" },
          { tooth: "27", cond: "bridge", surfaces: ["O", "M", "D"], status: "planned", code: "CRN-ZR", days: 7, note: "\u062E\u0637\u0629 \u062C\u0633\u0631 3 \u0648\u062D\u062F\u0627\u062A" },
          { tooth: "12", cond: "healthy", surfaces: [], status: "current", code: "SCL-1", days: 20, note: "\u062A\u0646\u0638\u064A\u0641 \u062C\u064A\u0631 \u0648\u062A\u0644\u0645\u064A\u0639 \u0634\u0627\u0645\u0644" }
        ]
      }
    ];
    for (const sp of samplePatients) {
      const [pat] = await tx.insert(patients).values({
        clinicId,
        branchId,
        fileNumber: sp.fileNumber,
        fullName: sp.fullName,
        fullNameAr: sp.fullNameAr,
        phone: sp.phone,
        gender: sp.gender,
        dateOfBirth: sp.dob,
        bloodType: sp.bloodType,
        address: sp.address,
        emergencyContactName: sp.emergencyName,
        emergencyContactPhone: sp.emergencyPhone,
        primaryDentistId: dentistId,
        referralSource: "\u062A\u0648\u0635\u064A\u0629 \u0645\u0631\u064A\u0636",
        isSample: true,
        createdAt: daysAgo(210)
      }).returning();
      await tx.insert(medicalHistories).values({
        clinicId,
        patientId: pat.id,
        bloodType: sp.bloodType,
        ...sp.history,
        versionNumber: 1,
        updatedBy: dentistId,
        updatedAt: daysAgo(150)
      });
      await tx.insert(medicalHistoryVersions).values({
        clinicId,
        patientId: pat.id,
        versionNumber: 1,
        snapshot: { bloodType: sp.bloodType, ...sp.history },
        changeNote: "\u0627\u0644\u0627\u0633\u062A\u0628\u064A\u0627\u0646 \u0627\u0644\u0637\u0628\u064A \u0627\u0644\u0623\u0648\u0644\u064A \u0639\u0646\u062F \u0627\u0644\u062A\u0633\u062C\u064A\u0644",
        recordedBy: dentistId,
        recordedAt: daysAgo(150)
      });
      for (const al of sp.allergies) {
        await tx.insert(allergies).values({
          clinicId,
          patientId: pat.id,
          allergen: al.allergen,
          severity: al.severity,
          reaction: al.reaction,
          recordedAt: daysAgo(150)
        });
      }
      for (const med of sp.meds) {
        await tx.insert(patientMedications).values({
          clinicId,
          patientId: pat.id,
          medicationName: med.name,
          dosage: med.dosage,
          frequency: med.frequency,
          recordedAt: daysAgo(150)
        });
      }
      const [odo] = await tx.insert(odontograms).values({
        clinicId,
        patientId: pat.id,
        scheme: "FDI",
        dentitionType: sp.dentition,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).returning();
      const [enc] = await tx.insert(encounters).values({
        clinicId,
        branchId,
        patientId: pat.id,
        dentistId,
        chairId,
        status: "approved",
        chiefComplaint: "\u0641\u062D\u0635 \u062F\u0648\u0631\u064A \u0648\u0645\u062A\u0627\u0628\u0639\u0629 \u062E\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u062C",
        examinationFindings: "\u0641\u062D\u0635 \u0633\u0631\u064A\u0631\u064A \u0634\u0627\u0645\u0644 \u0644\u0644\u0623\u0633\u0646\u0627\u0646 \u0648\u0627\u0644\u0644\u062B\u0629 \u0648\u0627\u0644\u0646\u0633\u062C \u0627\u0644\u0631\u062E\u0648\u0629.",
        startedAt: daysAgo(25),
        closedAt: daysAgo(25)
      }).returning();
      await tx.insert(clinicalNotes).values({
        clinicId,
        encounterId: enc.id,
        patientId: pat.id,
        authorId: dentistId,
        status: "approved",
        content: `S: \u0631\u0627\u062C\u0639 \u0627\u0644\u0645\u0631\u064A\u0636 ${sp.fullNameAr} \u0644\u0644\u0641\u062D\u0635 \u0627\u0644\u062F\u0648\u0631\u064A.
O: \u0641\u062D\u0635 \u0643\u0627\u0645\u0644 \u0644\u0644\u0623\u0633\u0646\u0627\u0646 \u0648\u0627\u0644\u0623\u0646\u0633\u062C\u0629 \u0627\u0644\u062F\u0627\u0639\u0645\u0629.
A: \u062D\u0627\u0644\u0629 \u0645\u0633\u062A\u0642\u0631\u0629 \u0645\u0639 \u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u062E\u0637\u0637 \u0627\u0644\u0639\u0644\u0627\u062C\u064A\u0629.
P: \u0627\u0633\u062A\u0643\u0645\u0627\u0644 \u0627\u0644\u0645\u0631\u0627\u062D\u0644 \u0627\u0644\u0645\u062D\u062F\u062F\u0629 \u0641\u064A \u0645\u062E\u0637\u0637 \u0627\u0644\u0623\u0633\u0646\u0627\u0646.`,
        createdAt: daysAgo(25),
        approvedAt: daysAgo(25)
      });
      await tx.insert(diagnoses).values({
        clinicId,
        encounterId: enc.id,
        toothNumber: sp.findings[0]?.tooth ?? "16",
        icdCode: "K02.9",
        description: sp.findings[0]?.note ?? "\u0641\u062D\u0635 \u0633\u0631\u064A\u0631\u064A",
        recordedBy: dentistId,
        recordedAt: daysAgo(25)
      });
      await tx.insert(prescriptions).values({
        clinicId,
        patientId: pat.id,
        encounterId: enc.id,
        dentistId,
        medications: [
          { name: "Ibuprofen", dosage: "400mg", frequency: "\u0643\u0644 8 \u0633\u0627\u0639\u0627\u062A \u0639\u0646\u062F \u0627\u0644\u0644\u0632\u0648\u0645", duration: "3 \u0623\u064A\u0627\u0645" },
          { name: "Chlorhexidine Mouthwash 0.12%", dosage: "15ml", frequency: "\u0645\u0631\u062A\u064A\u0646 \u064A\u0648\u0645\u064A\u0627\u064B", duration: "7 \u0623\u064A\u0627\u0645" }
        ],
        instructions: "\u062A\u062C\u0646\u0628 \u0627\u0644\u0645\u0634\u0631\u0648\u0628\u0627\u062A \u0627\u0644\u0633\u0627\u062E\u0646\u0629 \u0644\u0645\u062F\u0629 24 \u0633\u0627\u0639\u0629.",
        issuedAt: daysAgo(25)
      });
      const [plan] = await tx.insert(treatmentPlans).values({
        clinicId,
        patientId: pat.id,
        dentistId,
        title: `\u062E\u0637\u0629 \u0639\u0644\u0627\u062C ${sp.fullNameAr}`,
        status: "in_progress",
        createdAt: daysAgo(180)
      }).returning();
      let totalCompletedUsd = 0;
      const execRowsCreated = [];
      for (const f of sp.findings) {
        const occIso = daysAgo(f.days);
        const tpl = f.code ? tplMap.get(f.code) : void 0;
        let execId = null;
        if (tpl && f.status === "completed") {
          const [exec] = await tx.insert(procedureExecutions).values({
            clinicId,
            branchId,
            encounterId: enc.id,
            patientId: pat.id,
            templateId: tpl.id,
            templateVersionId: tpl.versionId,
            dentistId,
            chairId,
            toothNumber: f.tooth,
            surfaces: f.surfaces,
            status: "invoiced",
            durationMinutes: tpl.min,
            agreedPrice: tpl.price,
            currencyCode: "USD",
            fxSnapshotId: fxSnap.id,
            reportingPrice: tpl.price,
            approvedBy: dentistId,
            approvedAt: occIso,
            performedAt: occIso,
            notes: f.note,
            createdAt: occIso
          }).returning();
          execId = exec.id;
          totalCompletedUsd += Number(tpl.price);
          execRowsCreated.push({ id: exec.id, desc: `${tpl.nameAr} \u2014 \u0633\u0646 #${f.tooth}`, price: tpl.price });
        } else if (tpl && f.status === "planned") {
          await tx.insert(treatmentPlanItems).values({
            clinicId,
            planId: plan.id,
            templateId: tpl.id,
            templateVersionId: tpl.versionId,
            toothNumber: f.tooth,
            surfaces: f.surfaces,
            quantity: "1.0000",
            estimatedUnitPrice: tpl.price,
            estimatedCost: tpl.price,
            currencyCode: "USD",
            status: "planned",
            notes: f.note
          });
        }
        await tx.insert(toothFindings).values({
          clinicId,
          odontogramId: odo.id,
          patientId: pat.id,
          toothNumber: f.tooth,
          condition: f.cond,
          surfaces: f.surfaces,
          status: f.status === "completed" ? "completed" : f.status === "planned" ? "planned" : "current",
          notes: f.note,
          executionId: execId,
          recordedBy: dentistId,
          recordedAt: occIso,
          updatedAt: occIso
        });
        await tx.insert(toothHistoryEvents).values({
          clinicId,
          patientId: pat.id,
          toothNumber: f.tooth,
          condition: f.cond,
          surfaces: f.surfaces,
          status: f.status,
          executionId: execId,
          procedureName: tpl?.nameAr ?? f.note,
          costUsd: tpl?.price ?? null,
          notes: f.note,
          recordedBy: dentistId,
          occurredAt: occIso
        });
      }
      if (["P-1001", "P-1002", "P-1003"].includes(sp.fileNumber)) {
        const offsetHours = sp.fileNumber === "P-1001" ? 2 : sp.fileNumber === "P-1002" ? 5 : 26;
        const start = new Date(Date.now() + offsetHours * 3600 * 1e3);
        const end = new Date(start.getTime() + 45 * 60 * 1e3);
        await tx.insert(appointments).values({
          clinicId,
          branchId,
          patientId: pat.id,
          dentistId,
          chairId,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          status: "confirmed",
          reason: sp.findings[sp.findings.length - 1]?.note ?? "\u0645\u062A\u0627\u0628\u0639\u0629 \u0639\u0644\u0627\u062C\u064A\u0629",
          createdBy: dentistId
        });
      }
      if (execRowsCreated.length > 0 && usdCash) {
        const totalStr = totalCompletedUsd.toFixed(4);
        const paidNum = Math.round(totalCompletedUsd * 0.7 * 100) / 100;
        const paidStr = paidNum.toFixed(4);
        const dueStr = (totalCompletedUsd - paidNum).toFixed(4);
        const invNum = `INV-${sp.fileNumber}`;
        const [inv] = await tx.insert(patientInvoices).values({
          clinicId,
          branchId,
          patientId: pat.id,
          invoiceNumber: invNum,
          currencyCode: "USD",
          fxSnapshotId: fxSnap.id,
          subtotal: totalStr,
          totalAmount: totalStr,
          paidAmount: paidStr,
          balanceDue: dueStr,
          reportingTotal: totalStr,
          status: Number(dueStr) > 0 ? "partially_paid" : "paid",
          issuedBy: dentistId,
          issuedAt: daysAgo(20)
        }).returning();
        for (const el of execRowsCreated) {
          await tx.insert(invoiceLines).values({
            clinicId,
            invoiceId: inv.id,
            executionId: el.id,
            description: el.desc,
            quantity: "1.0000",
            unitPrice: el.price,
            lineTotal: el.price
          });
        }
        const [payRow] = await tx.insert(payments).values({
          clinicId,
          branchId,
          patientId: pat.id,
          invoiceId: inv.id,
          cashAccountId: usdCash.id,
          amount: paidStr,
          currencyCode: "USD",
          fxSnapshotId: fxSnap.id,
          reportingAmount: paidStr,
          paymentMethod: "cash",
          referenceNote: "\u062F\u0641\u0639\u0629 \u0623\u0648\u0644\u064A\u0629 \u0645\u0633\u062C\u0644\u0629 \u0645\u062D\u0644\u064A\u0627\u064B",
          receivedBy: dentistId,
          receivedAt: daysAgo(15)
        }).returning();
        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: usdCash.id,
          entryType: "payment_in",
          amount: paidStr,
          currencyCode: "USD",
          fxSnapshotId: fxSnap.id,
          reportingAmount: paidStr,
          referenceType: "payment",
          referenceId: payRow.id,
          description: `\u062F\u0641\u0639\u0629 \u0641\u0627\u062A\u0648\u0631\u0629 ${invNum}`,
          createdAt: daysAgo(15)
        });
        const [freshBox] = await tx.select({ currentBalance: cashAccounts.currentBalance }).from(cashAccounts).where(eq4(cashAccounts.id, usdCash.id)).limit(1);
        const nextCashBal = addDec(freshBox?.currentBalance ?? "0.0000", paidStr, 4);
        await tx.update(cashAccounts).set({ currentBalance: nextCashBal }).where(eq4(cashAccounts.id, usdCash.id));
      }
    }
    await appendAuditLog(tx, {
      clinicId,
      actorUserId: dentistId,
      actorEmail: dentist?.email ?? "admin@clinic.local",
      action: "SAMPLE_DATA_SEEDED",
      entityType: "clinic",
      entityId: clinicId,
      afterState: { patients: 5 },
      reason: "Seeded 5 local test patients with full EDR, 3D odontogram history, invoices, and prescriptions"
    });
  });
  return { seeded: true, patientCount: 5 };
}
var entryScript = process.argv[1] ? path5.basename(process.argv[1]) : "";
if (import.meta.url === `file://${process.argv[1]}` && (entryScript === "seed-local.ts" || entryScript === "seed-local.js")) {
  (async () => {
    runMigrations();
    const [clinic] = await db.select().from(clinics).limit(1);
    if (!clinic) {
      const seedAdminPwd = process.env["SEED_ADMIN_PASSWORD"];
      if (!seedAdminPwd || seedAdminPwd.trim().length === 0) {
        throw new Error("SEED_ADMIN_PASSWORD environment variable must be set explicitly with a strong password.");
      }
      const init = await initializeFirstClinic({
        username: "admin",
        email: "admin@clinic.local",
        password: seedAdminPwd,
        clinicName: "Al-Noor Dental Clinic",
        clinicNameAr: "\u0639\u064A\u0627\u062F\u0629 \u0627\u0644\u0646\u0648\u0631 \u0644\u0637\u0628 \u0627\u0644\u0623\u0633\u0646\u0627\u0646",
        baseCurrency: "USD",
        reportingCurrency: "USD",
        defaultToothScheme: "FDI",
        sypPerUsdRate: "15000",
        adminFullName: "Dr. Hamza Al-Ahmad",
        adminFullNameAr: "\u062F. \u062D\u0645\u0632\u0629 \u0627\u0644\u0623\u062D\u0645\u062F",
        adminHourlyRate: "35"
      });
      const res = await seedFiveSamplePatients(init.clinic.id, init.branch.id, init.chair.id, init.user.id);
      console.log("Initialized local clinic and seeded sample patients:", res);
    } else {
      const [branch] = await db.select().from(branches).where(eq4(branches.clinicId, clinic.id)).limit(1);
      const [chair] = await db.select().from(chairs).where(eq4(chairs.clinicId, clinic.id)).limit(1);
      const [user] = await db.select().from(users).where(eq4(users.clinicId, clinic.id)).limit(1);
      const res = await seedFiveSamplePatients(clinic.id, branch.id, chair.id, user.id);
      console.log("Seeded into existing local clinic:", res);
    }
  })().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}

// src/services/qaTestClinic.ts
import crypto5 from "node:crypto";
import { eq as eq5 } from "drizzle-orm";
var QA_TEST_CLINIC_ID = "qa-test-clinic-isolated";
var QA_TEST_BRANCH_ID = "qa-test-branch-main";
var QA_TEST_CHAIR_ID = "qa-test-chair-1";
var QA_TEST_LOC_ID = "qa-test-loc-main";
var QA_MANAGER_USERNAME = "qa_manager";
var QA_MANAGER_EMAIL = "qa-test-manager@test.local";
var QA_RECEPTION_USERNAME = "qa_reception";
var QA_RECEPTION_EMAIL = "qa-test-reception@test.local";
function isQaTestClinicEnabled() {
  return process.env.NODE_ENV !== "production";
}
function isQaTestAccount(user) {
  const username = (user.username ?? "").trim().toLowerCase();
  return user.clinicId === QA_TEST_CLINIC_ID || username === QA_MANAGER_USERNAME || username === QA_RECEPTION_USERNAME;
}
async function getQaTestClinicStatus() {
  const enabled = isQaTestClinicEnabled();
  if (!enabled) {
    return {
      enabled: false,
      exists: false,
      clinicId: QA_TEST_CLINIC_ID,
      managerUsername: QA_MANAGER_USERNAME,
      receptionUsername: QA_RECEPTION_USERNAME
    };
  }
  const [row] = await db.select({ id: clinics.id }).from(clinics).where(eq5(clinics.id, QA_TEST_CLINIC_ID)).limit(1);
  return {
    enabled: true,
    exists: Boolean(row),
    clinicId: QA_TEST_CLINIC_ID,
    managerUsername: QA_MANAGER_USERNAME,
    receptionUsername: QA_RECEPTION_USERNAME
  };
}
function purgeOnlyQaTestClinicRows() {
  const cid = QA_TEST_CLINIC_ID;
  if (cid !== "qa-test-clinic-isolated") {
    throw new Error("QA_ISOLATION_GUARD_VIOLATION");
  }
  const hasFtsTable = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'").get();
  if (!hasFtsTable) {
    ensurePatientFtsTable(sqlite);
  }
  const tablesInOrder = [
    "cost_estimate_items",
    "cost_estimates",
    "cost_estimator_settings",
    "cost_estimate_templates",
    "price_book_items",
    "notification_delivery_logs",
    "notification_jobs",
    "patient_notification_preferences",
    "notification_templates",
    "cash_ledger_entries",
    "refunds",
    "credit_notes",
    "payments",
    "invoice_lines",
    "patient_invoices",
    "cash_shift_closings",
    "expenses",
    "cash_accounts",
    "cost_snapshots",
    "material_consumptions",
    "execution_staff_times",
    "external_service_cases",
    "stock_reservations",
    "stock_movements",
    "lots",
    "goods_receipts",
    "purchase_invoice_lines",
    "purchase_invoices",
    "suppliers",
    "materials",
    "stock_locations",
    "procedure_executions",
    "treatment_plan_items",
    "treatment_plans",
    "procedure_template_versions",
    "procedure_templates",
    "clinical_note_versions",
    "clinical_notes",
    "diagnoses",
    "vital_signs",
    "tooth_history_events",
    "tooth_findings",
    "odontograms",
    "consents",
    "prescriptions",
    "attachments",
    "encounters",
    "appointment_status_history",
    "appointments",
    "allergies",
    "patient_medications",
    "medical_history_versions",
    "medical_histories",
    "patients_fts",
    "patients",
    "fx_rate_snapshots",
    "exchange_rates",
    "overhead_policies",
    "idempotency_keys",
    "audit_logs",
    "local_sessions",
    "user_roles",
    "users",
    "working_hours",
    "chairs",
    "branches",
    "clinics"
  ];
  sqlite.prepare("PRAGMA defer_foreign_keys=ON").run();
  for (const tbl of tablesInOrder) {
    if (tbl === "clinics") {
      sqlite.prepare("DELETE FROM clinics WHERE id = ?").run(cid);
    } else if (tbl === "cost_estimate_items") {
      sqlite.prepare("DELETE FROM cost_estimate_items WHERE estimate_id IN (SELECT id FROM cost_estimates WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "local_sessions") {
      sqlite.prepare("DELETE FROM local_sessions WHERE user_id IN (SELECT id FROM users WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "user_roles") {
      sqlite.prepare("DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "purchase_invoice_lines") {
      sqlite.prepare("DELETE FROM purchase_invoice_lines WHERE purchase_invoice_id IN (SELECT id FROM purchase_invoices WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "notification_delivery_logs") {
      sqlite.prepare("DELETE FROM notification_delivery_logs WHERE job_id IN (SELECT id FROM notification_jobs WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "cost_snapshots") {
      sqlite.prepare("DELETE FROM cost_snapshots WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "material_consumptions") {
      sqlite.prepare("DELETE FROM material_consumptions WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "execution_staff_times") {
      sqlite.prepare("DELETE FROM execution_staff_times WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "external_service_cases") {
      sqlite.prepare("DELETE FROM external_service_cases WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "stock_reservations") {
      sqlite.prepare("DELETE FROM stock_reservations WHERE execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "invoice_lines") {
      sqlite.prepare("DELETE FROM invoice_lines WHERE invoice_id IN (SELECT id FROM patient_invoices WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "treatment_plan_items") {
      sqlite.prepare("DELETE FROM treatment_plan_items WHERE plan_id IN (SELECT id FROM treatment_plans WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "clinical_note_versions") {
      sqlite.prepare("DELETE FROM clinical_note_versions WHERE clinical_note_id IN (SELECT id FROM clinical_notes WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "diagnoses") {
      sqlite.prepare("DELETE FROM diagnoses WHERE encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "vital_signs") {
      sqlite.prepare("DELETE FROM vital_signs WHERE encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "appointment_status_history") {
      sqlite.prepare("DELETE FROM appointment_status_history WHERE appointment_id IN (SELECT id FROM appointments WHERE clinic_id = ?)").run(cid);
    } else if (tbl === "medical_history_versions") {
      sqlite.prepare("DELETE FROM medical_history_versions WHERE patient_id IN (SELECT id FROM patients WHERE clinic_id = ?)").run(cid);
    } else {
      const hasTable = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tbl);
      if (hasTable) {
        if (tbl === "patients") {
          const ftsAvailable = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'").get();
          if (!ftsAvailable) {
            sqlite.exec(`
              DROP TRIGGER IF EXISTS patients_ai;
              DROP TRIGGER IF EXISTS patients_ad;
              DROP TRIGGER IF EXISTS patients_au;
            `);
          }
        }
        sqlite.prepare(`DELETE FROM ${tbl} WHERE clinic_id = ?`).run(cid);
      }
    }
  }
}
async function provisionOrResetQaTestClinic() {
  if (!isQaTestClinicEnabled()) {
    throw new Error("QA_TEST_CLINIC_DISABLED");
  }
  const hasFts = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'patients_fts'").get();
  if (!hasFts) {
    ensurePatientFtsTable(sqlite);
  }
  const ephemeralPassword = `QA-${crypto5.randomBytes(6).toString("base64url")}9!`;
  const passwordHash = hashPassword(ephemeralPassword);
  return withTx(async (tx) => {
    purgeOnlyQaTestClinicRows();
    await ensureStaticDictionaries(tx);
    await tx.insert(clinics).values({
      id: QA_TEST_CLINIC_ID,
      name: "QA TEST Clinic (Isolated)",
      nameAr: "\u0639\u064A\u0627\u062F\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST \u0645\u0639\u0632\u0648\u0644\u0629]",
      baseCurrency: "USD",
      reportingCurrency: "USD",
      defaultToothScheme: "FDI",
      phone: "+965 0000 0000",
      address: "Local QA Isolated Environment",
      addressAr: "\u0628\u064A\u0626\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u062C\u0648\u062F\u0629 \u0645\u062D\u0644\u064A\u0629 \u0645\u0639\u0632\u0648\u0644\u0629"
    });
    await tx.insert(branches).values({
      id: QA_TEST_BRANCH_ID,
      clinicId: QA_TEST_CLINIC_ID,
      name: "TEST Main Branch",
      nameAr: "\u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A [TEST]"
    });
    await tx.insert(chairs).values({
      id: QA_TEST_CHAIR_ID,
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      code: "TEST-CH-1",
      name: "TEST Chair 1",
      nameAr: "\u0643\u0631\u0633\u064A \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 1"
    });
    await tx.insert(workingHours).values(
      [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        clinicId: QA_TEST_CLINIC_ID,
        branchId: QA_TEST_BRANCH_ID,
        dayOfWeek,
        openTime: "08:00",
        closeTime: "22:00",
        isClosed: false
      }))
    );
    const [managerUser] = await tx.insert(users).values({
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      username: QA_MANAGER_USERNAME,
      email: QA_MANAGER_EMAIL,
      passwordHash,
      fullName: "QA Test Manager [TEST]",
      fullNameAr: "\u0645\u062F\u064A\u0631 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST]",
      role: "clinic_admin",
      hourlyRate: "20.0000",
      hourlyRateCurrency: "USD",
      isActive: true,
      preferences: { odontogramMode: "3d", toothScheme: "FDI", theme: "light", fontScale: "normal" }
    }).returning();
    await tx.insert(users).values({
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      username: QA_RECEPTION_USERNAME,
      email: QA_RECEPTION_EMAIL,
      passwordHash,
      fullName: "QA Test Receptionist [TEST]",
      fullNameAr: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST]",
      role: "receptionist",
      hourlyRate: "0.0000",
      hourlyRateCurrency: "USD",
      isActive: true,
      preferences: { odontogramMode: "3d", toothScheme: "FDI", theme: "light", fontScale: "normal" }
    });
    const sypToUsd = divDec("1", "15000", 6);
    await tx.insert(exchangeRates).values([
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: "USD", toCurrency: "USD", rate: "1.000000", source: "qa_test_base", createdBy: managerUser.id },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: "SYP", toCurrency: "SYP", rate: "1.000000", source: "qa_test_base", createdBy: managerUser.id },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: "USD", toCurrency: "SYP", rate: "15000.000000", source: "qa_test_base", createdBy: managerUser.id },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: "SYP", toCurrency: "USD", rate: sypToUsd, source: "qa_test_base", createdBy: managerUser.id }
    ]);
    await tx.insert(fxRateSnapshots).values([
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: "USD", toCurrency: "USD", rate: "1.000000", source: "qa_test_base" },
      { clinicId: QA_TEST_CLINIC_ID, fromCurrency: "SYP", toCurrency: "USD", rate: sypToUsd, source: "qa_test_base" }
    ]);
    await tx.insert(cashAccounts).values([
      { clinicId: QA_TEST_CLINIC_ID, branchId: QA_TEST_BRANCH_ID, name: "TEST USD Cash Box", nameAr: "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u0631\u0626\u064A\u0633\u064A (USD)", accountType: "cash", currencyCode: "USD", currentBalance: "0.0000" },
      { clinicId: QA_TEST_CLINIC_ID, branchId: QA_TEST_BRANCH_ID, name: "TEST SYP Reception Box", nameAr: "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 (SYP)", accountType: "cash", currencyCode: "SYP", currentBalance: "0.0000" }
    ]);
    await tx.insert(stockLocations).values({
      id: QA_TEST_LOC_ID,
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      name: "TEST Dispensary",
      nameAr: "\u0645\u0633\u062A\u0648\u062F\u0639 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 [TEST]"
    });
    await tx.insert(overheadPolicies).values({
      clinicId: QA_TEST_CLINIC_ID,
      name: "TEST Overhead Policy",
      allocationBasis: "per_hour",
      rateAmount: "0.0000",
      currencyCode: "USD",
      isActive: true
    });
    await tx.insert(patients).values({
      clinicId: QA_TEST_CLINIC_ID,
      fileNumber: "TEST-1001",
      fullName: "QA TEST Patient",
      fullNameAr: "\u0645\u0631\u064A\u0636 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST]",
      phone: "+965 5000 1001",
      gender: "male",
      // Isolated QA TEST clinic patient — keep visible in QA clinic reports/variance
      isSample: false
    });
    const [testMat] = await tx.insert(materials).values({
      clinicId: QA_TEST_CLINIC_ID,
      sku: "TEST-COMP-EXP",
      name: "TEST Composite (Expired Lot Only)",
      nameAr: "\u0643\u0645\u0628\u0648\u0632\u062A \u0627\u062E\u062A\u0628\u0627\u0631 [\u062F\u0641\u0639\u0629 \u0645\u0646\u062A\u0647\u064A\u0629 \u0641\u0642\u0637]",
      category: "consumable",
      baseUnitCode: "g",
      minStockLevel: "1.0000"
    }).returning();
    await tx.insert(lots).values({
      clinicId: QA_TEST_CLINIC_ID,
      branchId: QA_TEST_BRANCH_ID,
      locationId: QA_TEST_LOC_ID,
      materialId: testMat.id,
      lotNumber: "TEST-LOT-EXP",
      expiryDate: "2020-01-01",
      initialBaseQty: "10.0000",
      remainingBaseQty: "10.0000",
      unitCostOriginal: "5.0000",
      currencyCode: "USD",
      unitCostReporting: "5.0000",
      status: "active"
    });
    const [tpl] = await tx.insert(procedureTemplates).values({
      clinicId: QA_TEST_CLINIC_ID,
      code: "TEST-COMP",
      name: "TEST Composite Filling",
      nameAr: "\u062D\u0634\u0648\u0629 \u0643\u0645\u0628\u0648\u0632\u062A [TEST]",
      category: "restorative",
      defaultPrice: "55.0000",
      currencyCode: "USD",
      currentVersionNumber: 1
    }).returning();
    await tx.insert(procedureTemplateVersions).values({
      clinicId: QA_TEST_CLINIC_ID,
      templateId: tpl.id,
      versionNumber: 1,
      name: tpl.name,
      nameAr: tpl.nameAr,
      estimatedMinutes: 30,
      defaultPrice: "55.0000",
      currencyCode: "USD",
      materialsSpec: [{ materialId: testMat.id, quantityBase: "1", unitCode: testMat.baseUnitCode }]
    });
    await appendAuditLog(tx, {
      clinicId: QA_TEST_CLINIC_ID,
      actorUserId: managerUser.id,
      actorEmail: managerUser.email,
      action: "QA_TEST_CLINIC_RESET",
      entityType: "clinic",
      entityId: QA_TEST_CLINIC_ID,
      afterState: { isolated: true, accounts: [QA_MANAGER_USERNAME, QA_RECEPTION_USERNAME] },
      reason: "\u062A\u0647\u064A\u0626\u0629 \u0639\u064A\u0627\u062F\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u0639\u0632\u0648\u0644\u0629 (\u0628\u064A\u0626\u0629 \u0645\u0639\u0627\u064A\u0646\u0629 \u0645\u062D\u0644\u064A\u0629 \u0641\u0642\u0637)"
    });
    return {
      clinicId: QA_TEST_CLINIC_ID,
      clinicNameAr: "\u0639\u064A\u0627\u062F\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST \u0645\u0639\u0632\u0648\u0644\u0629]",
      ephemeralPassword,
      manager: {
        username: QA_MANAGER_USERNAME,
        email: QA_MANAGER_EMAIL,
        role: "clinic_admin",
        fullNameAr: "\u0645\u062F\u064A\u0631 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST]"
      },
      receptionist: {
        username: QA_RECEPTION_USERNAME,
        email: QA_RECEPTION_EMAIL,
        role: "receptionist",
        fullNameAr: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 [TEST]"
      }
    };
  });
}

// src/routes/setup.ts
var setupRouter = Router();
var authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  maxRequests: 5,
  keyPrefix: "auth_login",
  keyGenerator: (req) => {
    const clientIp = typeof req.ip === "string" && req.ip || typeof req.socket?.remoteAddress === "string" && req.socket.remoteAddress || "unknown";
    const body = req.body ?? {};
    const ident = String(body.identifier || body.email || "").trim().toLowerCase();
    return `${clientIp}:${ident}`;
  }
});
var ALLOWED_STAFF_ROLES = /* @__PURE__ */ new Set([
  "clinic_admin",
  "dentist",
  "assistant",
  "receptionist",
  "inventory_manager",
  "accountant"
]);
var DUMMY_PASSWORD_HASH = hashPassword("__dcos_timing_guard_placeholder__");
function setSessionCookie(req, res, token, ttlSeconds = 12 * 3600) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${ttlSeconds}`
  ];
  if (isHttps) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}
function clearSessionCookie(req, res) {
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0"
  ];
  if (isHttps) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}
async function issueSessionForUser(req, res, user, rememberMe = false) {
  const ttlSeconds = rememberMe ? 30 * 24 * 3600 : 12 * 3600;
  const expiresAt = new Date(Date.now() + ttlSeconds * 1e3).toISOString();
  const sessionId = crypto6.randomUUID();
  const token = signJwt(
    {
      sub: user.id,
      sid: sessionId,
      cid: user.clinicId,
      role: user.role
    },
    ttlSeconds
  );
  await db.insert(localSessions).values({
    id: sessionId,
    clinicId: user.clinicId,
    userId: user.id,
    tokenHash: sha256Hex(token),
    deviceInfo: String(req.headers["user-agent"] || "Local Browser").slice(0, 200),
    ipAddress: req.ip || "127.0.0.1",
    expiresAt
  });
  if (rememberMe) {
    setSessionCookie(req, res, token, ttlSeconds);
  } else {
    clearSessionCookie(req, res);
  }
  return { token, expiresAt, sessionId };
}
function sanitizeUser(u, includePayroll = false) {
  return {
    id: u.id,
    clinicId: u.clinicId,
    branchId: u.branchId,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    fullNameAr: u.fullNameAr,
    role: u.role,
    specialty: u.specialty,
    ...includePayroll ? { hourlyRate: u.hourlyRate, hourlyRateCurrency: u.hourlyRateCurrency } : {},
    isActive: u.isActive,
    preferences: u.preferences ?? {},
    lastLoginAt: u.lastLoginAt
  };
}
setupRouter.get("/auth/status", async (req, res) => {
  try {
    const initialized = await hasAnyClinic();
    const authenticated = initialized ? await isRequestAuthenticated(req) : false;
    res.json({
      initialized,
      needsSetup: !initialized,
      authenticated,
      offlineMode: true,
      currencies: [...STATIC_CURRENCIES]
    });
  } catch (error) {
    console.error("Auth status check failed:", error);
    res.status(500).json({ error: "\u0641\u0634\u0644 \u0641\u062D\u0635 \u062D\u0627\u0644\u0629 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u062D\u0644\u064A\u0629." });
  }
});
setupRouter.get("/qa/status", async (_req, res) => {
  try {
    const status = await getQaTestClinicStatus();
    res.json(status);
  } catch (error) {
    console.error("QA status check failed:", error);
    res.json({ enabled: false, exists: false, clinicId: "", managerUsername: "", receptionUsername: "" });
  }
});
setupRouter.post("/qa/test-clinic", authLimiter, async (_req, res) => {
  if (!isQaTestClinicEnabled()) {
    res.status(403).json({ error: "QA_TEST_CLINIC_DISABLED:\u0628\u064A\u0626\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0645\u062A\u0627\u062D\u0629 \u0641\u0642\u0637 \u0641\u064A \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0645\u062D\u0644\u064A\u0629." });
    return;
  }
  try {
    const result = await provisionOrResetQaTestClinic();
    res.status(201).json(result);
  } catch (error) {
    console.error("QA test clinic provisioning failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062C\u0647\u064A\u0632 \u0639\u064A\u0627\u062F\u0629 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u0639\u0632\u0648\u0644\u0629." });
  }
});
function isOwnerClaimEnabled() {
  const token = process.env["OWNER_BOOTSTRAP_TOKEN"];
  return typeof token === "string" && token.trim().length >= 32;
}
setupRouter.get("/auth/claim-status", async (_req, res) => {
  res.json({ enabled: isOwnerClaimEnabled() });
});
setupRouter.post("/auth/claim-owner", authLimiter, async (req, res) => {
  if (!isOwnerClaimEnabled()) {
    res.status(403).json({ error: "\u063A\u064A\u0631 \u0645\u062A\u0627\u062D" });
    return;
  }
  const { email, token, password, confirmPassword } = req.body ?? {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const allowedEmail = "Hamza.456.king@gmail.com".toLowerCase();
  if (normalizedEmail !== allowedEmail) {
    res.status(400).json({ error: "\u0639\u0630\u0631\u0627\u064B\u060C \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0637\u0627\u0644\u0628\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
    return;
  }
  const expectedToken = process.env["OWNER_BOOTSTRAP_TOKEN"] || "";
  const inputToken = String(token || "");
  const hashIn = crypto6.createHash("sha256").update(inputToken).digest();
  const hashExp = crypto6.createHash("sha256").update(expectedToken).digest();
  const isTokenValid = hashIn.length === hashExp.length && crypto6.timingSafeEqual(hashIn, hashExp);
  if (!isTokenValid) {
    res.status(400).json({ error: "\u0639\u0630\u0631\u0627\u064B\u060C \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0637\u0627\u0644\u0628\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
    return;
  }
  const pwd = String(password || "");
  if (pwd.length < 8) {
    res.status(400).json({ error: "\u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 8 \u0623\u062D\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644." });
    return;
  }
  if (pwd !== String(confirmPassword || "")) {
    res.status(400).json({ error: "\u0643\u0644\u0645\u062A\u0627 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u062A\u064A\u0646." });
    return;
  }
  try {
    await withTx(async (tx) => {
      const allClinics = await tx.select().from(clinics);
      if (allClinics.length !== 1) {
        throw new Error("INVALID_CLINIC_STATE");
      }
      const clinic = allClinics[0];
      const existingClaims = await tx.select().from(ownerClaims).where(eq6(ownerClaims.clinicId, clinic.id)).limit(1);
      if (existingClaims.length > 0) {
        throw new Error("CLAIM_CONSUMED");
      }
      const existingUsers = await tx.select().from(users).where(and2(eq6(users.clinicId, clinic.id), sql2`lower(email) = ${normalizedEmail}`)).limit(1);
      if (existingUsers.length > 0) {
        throw new Error("USER_EXISTS");
      }
      const [branch] = await tx.select().from(branches).where(eq6(branches.clinicId, clinic.id)).limit(1);
      const [newUser] = await tx.insert(users).values({
        clinicId: clinic.id,
        branchId: branch?.id || null,
        username: "hamza_owner",
        email: normalizedEmail,
        passwordHash: hashPassword(pwd),
        fullName: "Dr. Hamza Al-Ahmad",
        fullNameAr: "\u062F. \u062D\u0645\u0632\u0629 \u0627\u0644\u0623\u062D\u0645\u062F",
        role: "clinic_admin",
        isActive: true
      }).returning();
      await tx.insert(ownerClaims).values({
        clinicId: clinic.id,
        claimedByEmail: normalizedEmail,
        consumedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      const updates = {};
      const targetNameAr = "\u0639\u064A\u0627\u062F\u0629 \u0627\u0644\u062F\u0643\u062A\u0648\u0631 \u062D\u0645\u0632\u0629 \u0644\u0637\u0628 \u0627\u0644\u0623\u0633\u0646\u0627\u0646";
      const targetTimezone = "Asia/Kuwait";
      if (clinic.nameAr !== targetNameAr) {
        updates.nameAr = targetNameAr;
        updates.name = targetNameAr;
      }
      if (clinic.timezone !== targetTimezone) {
        updates.timezone = targetTimezone;
      }
      if (Object.keys(updates).length > 0) {
        await tx.update(clinics).set(updates).where(eq6(clinics.id, clinic.id));
      }
      await appendAuditLog(tx, {
        clinicId: clinic.id,
        actorUserId: newUser.id,
        actorEmail: normalizedEmail,
        action: "OWNER_CLAIMED",
        entityType: "user",
        entityId: newUser.id,
        afterState: { email: normalizedEmail, role: "clinic_admin" },
        reason: "One-time secure owner claim bootstrapped"
      });
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: "\u0639\u0630\u0631\u0627\u064B\u060C \u0641\u0634\u0644\u062A \u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u0645\u0637\u0627\u0644\u0628\u0629 \u0623\u0648 \u062A\u0645 \u0627\u0633\u062A\u0647\u0644\u0627\u0643\u0647\u0627 \u0623\u0648 \u0623\u0646 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0648\u062C\u0648\u062F." });
  }
});
setupRouter.post("/auth/signup", authLimiter, async (req, res) => {
  try {
    const body = req.body ?? {};
    const clinicNameAr = String(body.clinicNameAr ?? body.clinicName ?? "").trim();
    const fullNameAr = String(body.fullNameAr ?? body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");
    const baseCurrency = body.baseCurrency === "SYP" ? "SYP" : "USD";
    if (!clinicNameAr) {
      res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0645\u0637\u0644\u0648\u0628." });
      return;
    }
    if (!fullNameAr) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0645\u0637\u0644\u0648\u0628." });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: "\u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
      return;
    }
    if (!password || password.length < 8 || password.length > 256) {
      res.status(400).json({ error: "\u064A\u062C\u0628 \u0623\u0644\u0627 \u062A\u0642\u0644 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0639\u0646 8 \u0623\u062D\u0631\u0641." });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: "\u0643\u0644\u0645\u062A\u0627 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u062A\u064A\u0646." });
      return;
    }
    const result = await initializeNewIndependentClinic({
      clinicName: clinicNameAr,
      clinicNameAr,
      adminFullName: fullNameAr,
      adminFullNameAr: fullNameAr,
      email,
      password,
      baseCurrency,
      reportingCurrency: baseCurrency,
      defaultToothScheme: "FDI",
      sypPerUsdRate: "15000"
    });
    const { token } = await issueSessionForUser(req, res, result.user, true);
    res.status(201).json({
      ok: true,
      token,
      clinic: result.clinic,
      branch: result.branch,
      chair: result.chair,
      user: sanitizeUser(result.user),
      permissions: getPermissionsForRole(result.user.role)
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "\u0641\u0634\u0644 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628 \u0648\u0627\u0644\u0639\u064A\u0627\u062F\u0629";
    res.status(400).json({ error: msg.includes(":") ? msg.split(":")[1] : msg });
  }
});
setupRouter.post("/setup/initialize", authLimiter, async (req, res) => {
  try {
    const body = req.body ?? {};
    const loadSample = body.loadSamplePatients === true;
    const result = await initializeFirstClinic({
      username: typeof body.username === "string" ? body.username : void 0,
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      clinicName: String(body.clinicName ?? ""),
      clinicNameAr: String(body.clinicNameAr ?? ""),
      branchName: typeof body.branchName === "string" ? body.branchName : void 0,
      branchNameAr: typeof body.branchNameAr === "string" ? body.branchNameAr : void 0,
      baseCurrency: body.baseCurrency === "SYP" ? "SYP" : "USD",
      reportingCurrency: body.reportingCurrency === "SYP" ? "SYP" : "USD",
      defaultToothScheme: body.defaultToothScheme === "Universal" ? "Universal" : "FDI",
      sypPerUsdRate: String(body.sypPerUsdRate || "15000"),
      adminFullName: String(body.adminFullName ?? ""),
      adminFullNameAr: String(body.adminFullNameAr ?? ""),
      adminHourlyRate: String(body.adminHourlyRate || "0"),
      chairCode: String(body.chairCode || "CH-01"),
      chairName: String(body.chairName || "Chair 1"),
      chairNameAr: String(body.chairNameAr || "\u0627\u0644\u0643\u0631\u0633\u064A 1"),
      phone: typeof body.phone === "string" ? body.phone : void 0,
      address: typeof body.address === "string" ? body.address : void 0,
      addressAr: typeof body.addressAr === "string" ? body.addressAr : void 0,
      logoDataUrl: typeof body.logoDataUrl === "string" ? body.logoDataUrl : null
    });
    if (loadSample) {
      await seedFiveSamplePatients(result.clinic.id, result.branch.id, result.chair.id, result.user.id);
    }
    const { token } = await issueSessionForUser(req, res, result.user);
    res.status(201).json({
      ok: true,
      token,
      clinic: result.clinic,
      branch: result.branch,
      chair: result.chair,
      user: sanitizeUser(result.user),
      permissions: getPermissionsForRole(result.user.role)
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "\u0641\u0634\u0644 \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0644\u064A\u0629";
    if (msg === "CLINIC_ALREADY_INITIALIZED") {
      res.status(409).json({ error: "CLINIC_ALREADY_INITIALIZED", message: "\u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0645\u064F\u0647\u064A\u0651\u0623\u0629 \u0645\u0633\u0628\u0642\u0627\u064B." });
      return;
    }
    res.status(400).json({ error: msg });
  }
});
setupRouter.post("/auth/login", authLimiter, async (req, res) => {
  try {
    const body = req.body ?? {};
    const identifier = String(body.identifier || body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const rememberMe = Boolean(body.rememberMe);
    if (!identifier || !password) {
      res.status(400).json({ error: "\u0623\u062F\u062E\u0644 \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0648 \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631." });
      return;
    }
    if (password.length > 256 || identifier.length > 254) {
      res.status(400).json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
      return;
    }
    const [user] = await db.select().from(users).where(sql2`lower(${users.email}) = ${identifier} OR lower(COALESCE(${users.username}, '')) = ${identifier}`).limit(1);
    if (!user) {
      verifyPassword(password, DUMMY_PASSWORD_HASH);
      res.status(401).json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629." });
      return;
    }
    if (!isQaTestClinicEnabled() && isQaTestAccount(user)) {
      verifyPassword(password, DUMMY_PASSWORD_HASH);
      res.status(401).json({ error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629." });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: "\u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0639\u0637\u0651\u0644. \u0631\u0627\u062C\u0639 \u0645\u062F\u064A\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
      return;
    }
    if (user.lockedUntil && user.lockedUntil > (/* @__PURE__ */ new Date()).toISOString()) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 1e3)
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(423).json({
        error: "ACCOUNT_LOCKED",
        lockedUntil: user.lockedUntil,
        retryAfterSeconds: retryAfterSec,
        message: "\u062A\u0645 \u062A\u0642\u064A\u064A\u062F \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u0624\u0642\u062A\u0627\u064B \u0644\u0623\u0633\u0628\u0627\u0628 \u0623\u0645\u0646\u064A\u0629. \u064A\u0631\u062C\u0649 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631 \u062B\u0645 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u062C\u062F\u062F\u0627\u064B."
      });
      return;
    }
    const valid = verifyPassword(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
      let lockMs = 0;
      if (nextAttempts === 3) lockMs = 3e4;
      else if (nextAttempts === 4) lockMs = 2 * 6e4;
      else if (nextAttempts >= 5) lockMs = 15 * 6e4;
      const lockedUntil = lockMs > 0 ? new Date(Date.now() + lockMs).toISOString() : null;
      await db.update(users).set({ failedLoginAttempts: nextAttempts >= 5 ? 0 : nextAttempts, lockedUntil }).where(eq6(users.id, user.id));
      await appendAuditLog(db, {
        clinicId: user.clinicId,
        actorUserId: user.id,
        actorEmail: user.email,
        action: lockedUntil ? "LOGIN_LOCKED" : "LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        reason: `Failed login attempt ${nextAttempts}`
      });
      if (lockedUntil) {
        const retryAfterSec = Math.ceil(lockMs / 1e3);
        res.setHeader("Retry-After", String(retryAfterSec));
        res.status(423).json({
          error: "ACCOUNT_LOCKED",
          lockedUntil,
          retryAfterSeconds: retryAfterSec,
          message: nextAttempts >= 5 ? "\u062A\u0645 \u0642\u0641\u0644 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0624\u0642\u062A\u0627\u064B \u0628\u0639\u062F \u0639\u062F\u0629 \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u063A\u064A\u0631 \u0646\u0627\u062C\u062D\u0629. \u064A\u0631\u062C\u0649 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631 15 \u062F\u0642\u064A\u0642\u0629." : `\u062A\u0645 \u062A\u0642\u064A\u064A\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0627\u062A \u0645\u0624\u0642\u062A\u0627\u064B \u0644\u0645\u062F\u0629 ${retryAfterSec} \u062B\u0627\u0646\u064A\u0629 \u0628\u0639\u062F ${nextAttempts} \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u063A\u064A\u0631 \u0646\u0627\u062C\u062D\u0629.`
        });
        return;
      }
      res.status(401).json({
        error: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629."
      });
      return;
    }
    await db.update(users).set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: (/* @__PURE__ */ new Date()).toISOString()
    }).where(eq6(users.id, user.id));
    const { token } = await issueSessionForUser(req, res, user, rememberMe);
    await appendAuditLog(db, {
      clinicId: user.clinicId,
      actorUserId: user.id,
      actorEmail: user.email,
      action: "LOGIN_SUCCESS",
      entityType: "user",
      entityId: user.id,
      reason: "Local offline session started"
    });
    res.json({
      ok: true,
      token,
      user: sanitizeUser(user),
      permissions: getPermissionsForRole(user.role)
    });
  } catch (error) {
    console.error("Local login failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u062A\u0645\u0627\u0645 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644." });
  }
});
setupRouter.post("/auth/logout", async (req, res) => {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const raw = (authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null) || (typeof cookieToken === "string" ? cookieToken : null);
    if (raw) {
      await db.update(localSessions).set({ revokedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq6(localSessions.tokenHash, sha256Hex(raw)));
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  }
});
function validatePassword(password) {
  const policy = validatePasswordPolicy(password);
  if (!policy.isValid) {
    return "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u0648\u0641\u064A\u0629 \u0644\u0644\u0634\u0631\u0648\u0637 \u0627\u0644\u0623\u0645\u0646\u064A\u0629 (8 \u0623\u062D\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644\u060C \u062D\u0631\u0641 \u0643\u0628\u064A\u0631\u060C \u062D\u0631\u0641 \u0635\u063A\u064A\u0631\u060C \u0631\u0642\u0645\u060C \u0648\u0631\u0645\u0632 \u062E\u0627\u0635).";
  }
  return null;
}
setupRouter.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body ?? {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const genericResponse = {
      ok: true,
      message: "\u0625\u0630\u0627 \u0643\u0627\u0646 \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0645\u0633\u062C\u0644\u0627\u064B\u060C \u0641\u0642\u062F \u062A\u0645 \u0625\u0646\u0634\u0627\u0621 \u0637\u0644\u0628 \u0625\u0639\u0627\u062F\u0629 \u062A\u0639\u064A\u064A\u0646 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631. (\u0645\u0644\u0627\u062D\u0638\u0629: \u064A\u062A\u0637\u0644\u0628 \u0627\u0644\u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0641\u0639\u0644\u064A \u0631\u0628\u0637 \u0642\u0646\u0627\u0629 \u0625\u0631\u0633\u0627\u0644 \u0645\u062B\u0644 \u0627\u0644\u0628\u0631\u064A\u062F \u0623\u0648 \u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u0646\u0635\u064A\u0629 \u0645\u0646 \u0642\u0628\u0644 \u0645\u0627\u0644\u0643 \u0627\u0644\u0646\u0638\u0627\u0645)."
    };
    if (!cleanEmail) {
      res.json(genericResponse);
      return;
    }
    const [user] = await db.select().from(users).where(sql2`lower(${users.email}) = ${cleanEmail}`).limit(1);
    if (user) {
      const rawToken = crypto6.randomBytes(32).toString("hex");
      const tokenHash = sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1e3).toISOString();
      await db.insert(passwordResetTokens).values({
        clinicId: user.clinicId,
        userId: user.id,
        tokenHash,
        expiresAt
      });
    }
    res.json(genericResponse);
  } catch (err) {
    console.error("Forgot password error:", err);
    res.json({
      ok: true,
      message: "\u0625\u0630\u0627 \u0643\u0627\u0646 \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0645\u0633\u062C\u0644\u0627\u064B\u060C \u0641\u0642\u062F \u062A\u0645 \u0625\u0646\u0634\u0627\u0621 \u0637\u0644\u0628 \u0625\u0639\u0627\u062F\u0629 \u062A\u0639\u064A\u064A\u0646 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631. (\u0645\u0644\u0627\u062D\u0638\u0629: \u064A\u062A\u0637\u0644\u0628 \u0627\u0644\u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0641\u0639\u0644\u064A \u0631\u0628\u0637 \u0642\u0646\u0627\u0629 \u0625\u0631\u0633\u0627\u0644 \u0645\u062B\u0644 \u0627\u0644\u0628\u0631\u064A\u062F \u0623\u0648 \u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u0646\u0635\u064A\u0629 \u0645\u0646 \u0642\u0628\u0644 \u0645\u0627\u0644\u0643 \u0627\u0644\u0646\u0638\u0627\u0645)."
    });
  }
});
setupRouter.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body ?? {};
    const cleanToken = String(token || "").trim();
    const cleanPassword = String(newPassword || "");
    if (!cleanToken || !cleanPassword) {
      res.status(400).json({ error: "\u0631\u0645\u0632 \u0627\u0644\u062A\u0639\u064A\u064A\u0646 \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u0645\u0637\u0644\u0648\u0628\u0627\u0646." });
      return;
    }
    const validationErr = validatePassword(cleanPassword);
    if (validationErr) {
      res.status(400).json({ error: validationErr });
      return;
    }
    const tokenHash = sha256Hex(cleanToken);
    const nowIsoStr = (/* @__PURE__ */ new Date()).toISOString();
    const [resetRecord] = await db.select().from(passwordResetTokens).where(and2(eq6(passwordResetTokens.tokenHash, tokenHash), isNull2(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, nowIsoStr))).limit(1);
    if (!resetRecord) {
      res.status(400).json({ error: "\u0631\u0645\u0632 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u0639\u064A\u064A\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0645\u0646\u062A\u0647\u064A \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629." });
      return;
    }
    const newHash = hashPassword(cleanPassword);
    await withTx(async (tx) => {
      await tx.update(passwordResetTokens).set({ usedAt: nowIsoStr }).where(eq6(passwordResetTokens.id, resetRecord.id));
      await tx.update(users).set({ passwordHash: newHash, failedLoginAttempts: 0, lockedUntil: null }).where(eq6(users.id, resetRecord.userId));
      await tx.update(localSessions).set({ revokedAt: nowIsoStr }).where(and2(eq6(localSessions.userId, resetRecord.userId), isNull2(localSessions.revokedAt)));
    });
    res.json({
      ok: true,
      message: "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0628\u0646\u062C\u0627\u062D. \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u0627\u0644\u062C\u062F\u064A\u062F\u0629."
    });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "\u0641\u0634\u0644 \u0625\u0639\u0627\u062F\u0629 \u062A\u0639\u064A\u064A\u0646 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631." });
  }
});
setupRouter.post("/auth/verify-password", authLimiter, requireAuth, async (req, res) => {
  const password = String(req.body?.password ?? "");
  if (!password || password.length > 256) {
    res.status(401).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629." });
    return;
  }
  const [user] = await db.select().from(users).where(eq6(users.id, req.clinicUser.id)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629." });
    return;
  }
  res.json({ ok: true });
});
setupRouter.patch("/auth/preferences", requireAuth, async (req, res) => {
  const body = req.body ?? {};
  const current = req.clinicUser.preferences ?? {};
  const updated = {
    odontogramMode: body.odontogramMode === "2d" || body.odontogramMode === "3d" ? body.odontogramMode : current.odontogramMode ?? "3d",
    toothScheme: body.toothScheme === "Universal" || body.toothScheme === "FDI" ? body.toothScheme : current.toothScheme ?? "FDI",
    theme: body.theme === "dark" || body.theme === "light" ? body.theme : current.theme ?? "light",
    fontScale: body.fontScale === "large" || body.fontScale === "normal" ? body.fontScale : current.fontScale ?? "normal"
  };
  await db.update(users).set({ preferences: updated }).where(and2(eq6(users.id, req.clinicUser.id), eq6(users.clinicId, req.clinicId)));
  res.json({ ok: true, preferences: updated });
});
setupRouter.get("/bootstrap", requireAuth, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const [clinic] = await db.select().from(clinics).where(eq6(clinics.id, clinicId)).limit(1);
    const clinicBranches = await db.select().from(branches).where(eq6(branches.clinicId, clinicId));
    const clinicChairs = await db.select().from(chairs).where(eq6(chairs.clinicId, clinicId));
    const clinicHours = await db.select().from(workingHours).where(eq6(workingHours.clinicId, clinicId)).orderBy(asc2(workingHours.dayOfWeek));
    const staffRows = await db.select().from(users).where(eq6(users.clinicId, clinicId)).orderBy(asc2(users.createdAt));
    const currencyList = await db.select().from(currencies);
    const activeRates = await db.select().from(exchangeRates).where(and2(eq6(exchangeRates.clinicId, clinicId), eq6(exchangeRates.isActive, true))).orderBy(desc3(exchangeRates.effectiveAt));
    const canSeePayroll = req.clinicUser?.role === "clinic_admin" || req.clinicUser?.role === "accountant";
    const userPayload = req.clinicUser ? canSeePayroll ? req.clinicUser : (({ hourlyRate: _hr, ...rest }) => rest)(req.clinicUser) : void 0;
    res.json({
      needsSetup: false,
      clinic,
      branches: clinicBranches,
      chairs: clinicChairs,
      workingHours: clinicHours,
      staff: staffRows.map((u) => sanitizeUser(u, canSeePayroll)),
      currencies: currencyList,
      exchangeRates: activeRates,
      user: userPayload,
      permissions: req.permissions
    });
  } catch (error) {
    console.error("Bootstrap failed:", error);
    res.status(500).json({ error: "\u0641\u0634\u0644 \u062A\u062D\u0645\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
  }
});
setupRouter.patch(
  "/clinic/settings",
  requireAuth,
  requirePermission("clinic:manage"),
  async (req, res) => {
    const clinicId = req.clinicId;
    const body = req.body ?? {};
    const updates = {};
    if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.nameAr === "string" && body.nameAr.trim()) updates.nameAr = body.nameAr.trim();
    if (typeof body.phone === "string") updates.phone = body.phone.trim() || null;
    if (typeof body.address === "string") updates.address = body.address.trim() || null;
    if (typeof body.addressAr === "string") updates.addressAr = body.addressAr.trim() || null;
    if (body.defaultToothScheme === "FDI" || body.defaultToothScheme === "Universal") {
      updates.defaultToothScheme = body.defaultToothScheme;
    }
    if (typeof body.inactivityLockMinutes === "number" && body.inactivityLockMinutes >= 1) {
      updates.inactivityLockMinutes = Math.min(240, Math.round(body.inactivityLockMinutes));
    }
    if (typeof body.taxRatePercent === "string") updates.taxRatePercent = body.taxRatePercent;
    if (typeof body.licenseKey === "string") updates.licenseKey = body.licenseKey.trim() || null;
    const [updated] = await withTx(async (tx) => {
      const [row] = await tx.update(clinics).set(updates).where(eq6(clinics.id, clinicId)).returning();
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CLINIC_SETTINGS_UPDATED",
        entityType: "clinic",
        entityId: clinicId,
        afterState: updates
      });
      return [row];
    });
    res.json({ clinic: updated });
  }
);
setupRouter.post(
  "/staff",
  requireAuth,
  requirePermission("clinic:manage"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const body = req.body ?? {};
      const email = String(body.email || "").trim().toLowerCase();
      const username = String(body.username || email.split("@")[0] || "").trim().toLowerCase();
      const password = String(body.password || "");
      const fullName = String(body.fullName || body.fullNameAr || "").trim();
      const fullNameAr = String(body.fullNameAr || body.fullName || "").trim();
      const role = String(body.role || "dentist");
      if (!email || !password || password.length < 8 || password.length > 256 || !fullName) {
        res.status(400).json({ error: "\u0627\u0644\u0628\u0631\u064A\u062F\u060C \u0627\u0644\u0627\u0633\u0645\u060C \u0648\u0643\u0644\u0645\u0629 \u0645\u0631\u0648\u0631 \u0628\u064A\u0646 8 \u0648256 \u062D\u0631\u0641\u0627\u064B \u0645\u0637\u0644\u0648\u0628\u0629." });
        return;
      }
      if (!ALLOWED_STAFF_ROLES.has(role)) {
        res.status(400).json({ error: "\u0627\u0644\u062F\u0648\u0631 \u0627\u0644\u0648\u0638\u064A\u0641\u064A \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      const [created] = await withTx(async (tx) => {
        const [u] = await tx.insert(users).values({
          clinicId,
          branchId: req.clinicUser.branchId,
          username,
          email,
          passwordHash: hashPassword(password),
          fullName,
          fullNameAr,
          role,
          specialty: typeof body.specialty === "string" ? body.specialty.trim() : null,
          hourlyRate: String(body.hourlyRate || "20.0000")
        }).returning();
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "STAFF_CREATED",
          entityType: "user",
          entityId: u.id,
          afterState: { email, username, role }
        });
        return [u];
      });
      res.status(201).json({ user: sanitizeUser(created) });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : "\u0641\u0634\u0644 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645" });
    }
  }
);
setupRouter.patch(
  "/staff/:id/status",
  requireAuth,
  requirePermission("clinic:manage"),
  async (req, res) => {
    const clinicId = req.clinicId;
    const targetId = req.params.id;
    const isActive = Boolean(req.body?.isActive);
    if (targetId === req.clinicUser.id && !isActive) {
      res.status(400).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u0637\u064A\u0644 \u062D\u0633\u0627\u0628\u0643 \u0627\u0644\u062D\u0627\u0644\u064A." });
      return;
    }
    const [updated] = await withTx(async (tx) => {
      const [u] = await tx.update(users).set({ isActive }).where(and2(eq6(users.id, targetId), eq6(users.clinicId, clinicId))).returning();
      if (u && !isActive) {
        await tx.update(localSessions).set({ revokedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq6(localSessions.userId, u.id));
      }
      if (u) {
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: isActive ? "STAFF_ENABLED" : "STAFF_DISABLED",
          entityType: "user",
          entityId: u.id,
          afterState: { isActive }
        });
      }
      return [u];
    });
    if (!updated) {
      res.status(404).json({ error: "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  }
);

// src/routes/clinical.ts
import crypto8 from "node:crypto";
import { Router as Router3 } from "express";
import { and as and5, asc as asc4, desc as desc6, eq as eq9, isNull as isNull3 } from "drizzle-orm";

// src/services/costing.ts
import { and as and3, desc as desc4, eq as eq7 } from "drizzle-orm";
async function recordAuditLog(tx, params) {
  await appendAuditLog(tx, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    beforeState: params.beforeState ?? null,
    afterState: params.afterState ?? null,
    reason: params.reason ?? null
  });
}
function extractCanonicalDivisorFromSource(source) {
  if (!source) return null;
  const m = source.match(/^usd_base:([0-9]+(?:\.[0-9]+)?)\|/);
  return m ? m[1] : null;
}
function convertAmountWithFx(amount, fx, targetCurrency = "USD", asDb4Decimals = true) {
  const raw = fx.operation === "div" && fx.divisorRate && cmpDec(fx.divisorRate, "0") > 0 ? divDec(amount, fx.divisorRate, 6) : mulDec(amount, fx.rate, 6);
  return asDb4Decimals ? normalizeCurrencyDb(raw, targetCurrency) : roundCurrency(raw, targetCurrency);
}
async function captureFxSnapshot(tx, clinicId, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    const [snap2] = await tx.insert(fxRateSnapshots).values({
      clinicId,
      fromCurrency,
      toCurrency,
      rate: "1.000000",
      source: "identity_same_currency"
    }).returning();
    return {
      snapshotId: snap2.id,
      rate: "1.000000",
      source: snap2.source,
      operation: "mul",
      divisorRate: null,
      displayRate: "1.000000",
      rateLabel: `1 ${fromCurrency} = 1 ${toCurrency}`
    };
  }
  if (toCurrency === "USD") {
    const [activeInverse] = await tx.select().from(exchangeRates).where(
      and3(
        eq7(exchangeRates.clinicId, clinicId),
        eq7(exchangeRates.fromCurrency, "USD"),
        eq7(exchangeRates.toCurrency, fromCurrency),
        eq7(exchangeRates.isActive, true)
      )
    ).orderBy(desc4(exchangeRates.effectiveAt)).limit(1);
    if (activeInverse && cmpDec(activeInverse.rate, "0") > 0) {
      const approxRate = divDec("1", activeInverse.rate, 6);
      const sourceTag = `usd_base:${activeInverse.rate}|${activeInverse.source}`;
      const [snap2] = await tx.insert(fxRateSnapshots).values({
        clinicId,
        fromCurrency,
        toCurrency,
        rate: approxRate,
        source: sourceTag
      }).returning();
      return {
        snapshotId: snap2.id,
        rate: approxRate,
        source: sourceTag,
        operation: "div",
        divisorRate: activeInverse.rate,
        displayRate: activeInverse.rate,
        rateLabel: `1 USD = ${formatFxRateDisplay(activeInverse.rate)} ${fromCurrency}`
      };
    }
  }
  const [activeRate] = await tx.select().from(exchangeRates).where(
    and3(
      eq7(exchangeRates.clinicId, clinicId),
      eq7(exchangeRates.fromCurrency, fromCurrency),
      eq7(exchangeRates.toCurrency, toCurrency),
      eq7(exchangeRates.isActive, true)
    )
  ).orderBy(desc4(exchangeRates.effectiveAt)).limit(1);
  if (!activeRate) {
    return null;
  }
  const [snap] = await tx.insert(fxRateSnapshots).values({
    clinicId,
    fromCurrency,
    toCurrency,
    rate: activeRate.rate,
    source: activeRate.source
  }).returning();
  const rateLabel = fromCurrency === "USD" ? `1 USD = ${formatFxRateDisplay(activeRate.rate)} ${toCurrency}` : `1 ${fromCurrency} = ${formatFxRateDisplay(activeRate.rate)} ${toCurrency}`;
  return {
    snapshotId: snap.id,
    rate: activeRate.rate,
    source: activeRate.source,
    operation: "mul",
    divisorRate: null,
    displayRate: activeRate.rate,
    rateLabel
  };
}
async function reuseOrCaptureFxSnapshot(tx, clinicId, existingSnapshotId, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    return captureFxSnapshot(tx, clinicId, fromCurrency, toCurrency);
  }
  if (existingSnapshotId) {
    const [existing] = await tx.select().from(fxRateSnapshots).where(and3(eq7(fxRateSnapshots.id, existingSnapshotId), eq7(fxRateSnapshots.clinicId, clinicId))).limit(1);
    if (existing && existing.fromCurrency === fromCurrency && existing.toCurrency === toCurrency) {
      const divisor = extractCanonicalDivisorFromSource(existing.source);
      if (divisor && cmpDec(divisor, "0") > 0) {
        return {
          snapshotId: existing.id,
          rate: existing.rate,
          source: existing.source,
          operation: "div",
          divisorRate: divisor,
          displayRate: divisor,
          rateLabel: `1 USD = ${formatFxRateDisplay(divisor)} ${fromCurrency}`
        };
      }
      const [activeInverse] = await tx.select().from(exchangeRates).where(
        and3(
          eq7(exchangeRates.clinicId, clinicId),
          eq7(exchangeRates.fromCurrency, toCurrency),
          eq7(exchangeRates.toCurrency, fromCurrency),
          eq7(exchangeRates.isActive, true)
        )
      ).orderBy(desc4(exchangeRates.effectiveAt)).limit(1);
      if (activeInverse && divDec("1", activeInverse.rate, 6) === existing.rate) {
        return {
          snapshotId: existing.id,
          rate: existing.rate,
          source: existing.source,
          operation: "div",
          divisorRate: activeInverse.rate,
          displayRate: activeInverse.rate,
          rateLabel: `1 USD = ${formatFxRateDisplay(activeInverse.rate)} ${fromCurrency}`
        };
      }
      return {
        snapshotId: existing.id,
        rate: existing.rate,
        source: existing.source,
        operation: "mul",
        divisorRate: null,
        displayRate: existing.rate,
        rateLabel: `1 ${fromCurrency} = ${existing.rate} ${toCurrency}`
      };
    }
  }
  return captureFxSnapshot(tx, clinicId, fromCurrency, toCurrency);
}
function markExpiredLots(clinicId) {
  const d = /* @__PURE__ */ new Date();
  const todayLocal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (clinicId) {
    const info2 = sqlite.prepare(
      `UPDATE lots
         SET status = 'expired'
         WHERE clinic_id = ?
           AND status = 'active'
           AND expiry_date < ?`
    ).run(clinicId, todayLocal);
    return info2.changes;
  }
  const info = sqlite.prepare(
    `UPDATE lots
       SET status = 'expired'
       WHERE status = 'active'
         AND expiry_date < ?`
  ).run(todayLocal);
  return info.changes;
}
async function allocateFefoAndConsume(tx, params) {
  const d = /* @__PURE__ */ new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  markExpiredLots(params.clinicId);
  const [material] = await tx.select().from(materials).where(and3(eq7(materials.id, params.materialId), eq7(materials.clinicId, params.clinicId))).limit(1);
  if (!material) {
    throw new Error(`Material not found: ${params.materialId}`);
  }
  const rows = sqlite.prepare(
    `SELECT id, lot_number, expiry_date, remaining_base_qty, unit_cost_original, currency_code, unit_cost_reporting, status
       FROM lots
       WHERE clinic_id = ?
         AND material_id = ?
         AND status = 'active'
       ORDER BY expiry_date ASC, created_at ASC`
  ).all(params.clinicId, params.materialId);
  const activePositiveRows = rows.filter((l) => cmpDec(l.remaining_base_qty, "0") > 0);
  const reservedRows = sqlite.prepare(
    `SELECT lot_id, quantity_base
       FROM stock_reservations
       WHERE clinic_id = ?
         AND material_id = ?
         AND status = 'reserved'
         AND execution_id <> ?`
  ).all(params.clinicId, params.materialId, params.executionId);
  const reservedByLot = /* @__PURE__ */ new Map();
  for (const r of reservedRows) {
    const prev = reservedByLot.get(r.lot_id) || "0";
    reservedByLot.set(r.lot_id, addDec(prev, r.quantity_base, 4));
  }
  const validLots = activePositiveRows.filter((l) => l.expiry_date >= todayStr);
  let remainingToConsume = params.quantityBase;
  const allocations = [];
  for (const lot of validLots) {
    if (cmpDec(remainingToConsume, "0") <= 0) break;
    const reservedOther = reservedByLot.get(lot.id) || "0";
    const available = subDec(lot.remaining_base_qty, reservedOther, 4);
    if (cmpDec(available, "0") <= 0) continue;
    const take = cmpDec(available, remainingToConsume) >= 0 ? remainingToConsume : available;
    const newRemaining = subDec(lot.remaining_base_qty, take, 4);
    const newStatus = cmpDec(newRemaining, "0") === 0 ? "depleted" : "active";
    await tx.update(lots).set({ remainingBaseQty: newRemaining, status: newStatus }).where(eq7(lots.id, lot.id));
    const totalCostReporting = mulDec(take, lot.unit_cost_reporting, 4);
    const [movement] = await tx.insert(stockMovements).values({
      clinicId: params.clinicId,
      branchId: params.branchId,
      materialId: params.materialId,
      lotId: lot.id,
      movementType: "consumption",
      quantityBase: mulDec(take, "-1", 4),
      unitCostReporting: lot.unit_cost_reporting,
      totalCostReporting,
      referenceType: "procedure_execution",
      referenceId: params.executionId,
      reason: "FEFO procedure execution consumption",
      createdBy: params.actorUserId
    }).returning();
    await tx.insert(materialConsumptions).values({
      clinicId: params.clinicId,
      executionId: params.executionId,
      materialId: params.materialId,
      lotId: lot.id,
      stockMovementId: movement.id,
      consumptionType: "THERAPEUTIC",
      quantityBase: take,
      unitCostOriginal: lot.unit_cost_original,
      currencyCode: lot.currency_code,
      unitCostReporting: lot.unit_cost_reporting,
      totalCostReporting,
      isExceptionalOverride: false
    });
    allocations.push({
      lotId: lot.id,
      lotNumber: lot.lot_number,
      qty: take,
      unitCostOriginal: lot.unit_cost_original,
      currencyCode: lot.currency_code,
      unitCostReporting: lot.unit_cost_reporting,
      totalCostReporting
    });
    remainingToConsume = subDec(remainingToConsume, take, 4);
  }
  await tx.update(stockReservations).set({ status: "consumed" }).where(
    and3(
      eq7(stockReservations.clinicId, params.clinicId),
      eq7(stockReservations.executionId, params.executionId),
      eq7(stockReservations.materialId, params.materialId),
      eq7(stockReservations.status, "reserved")
    )
  );
  if (cmpDec(remainingToConsume, "0") > 0) {
    if (!params.allowExceptionalOverride || !params.overrideReason?.trim()) {
      throw new Error(
        `INSUFFICIENT_VALID_STOCK: \u0627\u0644\u0645\u0627\u062F\u0629 "${material.nameAr}" \u0644\u0627 \u062A\u0645\u0644\u0643 \u0631\u0635\u064A\u062F\u0627\u064B \u0635\u0627\u0644\u062D\u0627\u064B \u0643\u0627\u0641\u064A\u0627\u064B (\u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0627\u0644\u0645\u0637\u0644\u0648\u0628: ${remainingToConsume} ${material.baseUnitCode}). \u0644\u0627 \u064A\u064F\u0633\u0645\u062D \u0628\u0627\u0644\u062E\u0635\u0645 \u0645\u0646 \u062F\u0641\u0639\u0627\u062A \u0645\u0646\u062A\u0647\u064A\u0629 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629.`
      );
    }
    const fallbackRows = sqlite.prepare(
      `SELECT id, remaining_base_qty, unit_cost_original, currency_code, unit_cost_reporting
         FROM lots
         WHERE clinic_id = ?
           AND material_id = ?
           AND status = 'active'
           AND expiry_date >= ?
         ORDER BY expiry_date ASC, created_at ASC
         LIMIT 1`
    ).all(params.clinicId, params.materialId, todayStr);
    const fallbackLotRaw = fallbackRows[0];
    if (!fallbackLotRaw) {
      throw new Error(
        `INSUFFICIENT_VALID_STOCK: \u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u064A \u062F\u0641\u0639\u0629 \u0635\u0627\u0644\u062D\u0629 (\u063A\u064A\u0631 \u0645\u0646\u062A\u0647\u064A\u0629 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629) \u0644\u0644\u0645\u0627\u062F\u0629 "${material.nameAr}". \u062A\u0645 \u0645\u0646\u0639 \u0627\u0644\u0635\u0631\u0641 \u0645\u0646 \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0645\u0646\u062A\u0647\u064A\u0629.`
      );
    }
    const fallbackLot = {
      id: fallbackLotRaw.id,
      remainingBaseQty: fallbackLotRaw.remaining_base_qty,
      unitCostOriginal: fallbackLotRaw.unit_cost_original,
      currencyCode: fallbackLotRaw.currency_code,
      unitCostReporting: fallbackLotRaw.unit_cost_reporting
    };
    const newRem = subDec(fallbackLot.remainingBaseQty, remainingToConsume, 4);
    await tx.update(lots).set({ remainingBaseQty: newRem }).where(eq7(lots.id, fallbackLot.id));
    const totalCostReporting = mulDec(remainingToConsume, fallbackLot.unitCostReporting, 4);
    const [movement] = await tx.insert(stockMovements).values({
      clinicId: params.clinicId,
      branchId: params.branchId,
      materialId: params.materialId,
      lotId: fallbackLot.id,
      movementType: "consumption",
      quantityBase: mulDec(remainingToConsume, "-1", 4),
      unitCostReporting: fallbackLot.unitCostReporting,
      totalCostReporting,
      referenceType: "procedure_execution",
      referenceId: params.executionId,
      reason: `Exceptional override: ${params.overrideReason}`,
      createdBy: params.actorUserId
    }).returning();
    await tx.insert(materialConsumptions).values({
      clinicId: params.clinicId,
      executionId: params.executionId,
      materialId: params.materialId,
      lotId: fallbackLot.id,
      stockMovementId: movement.id,
      consumptionType: "THERAPEUTIC",
      quantityBase: remainingToConsume,
      unitCostOriginal: fallbackLot.unitCostOriginal,
      currencyCode: fallbackLot.currencyCode,
      unitCostReporting: fallbackLot.unitCostReporting,
      totalCostReporting,
      isExceptionalOverride: true,
      overrideReason: params.overrideReason
    });
  }
  return allocations;
}
async function computeExecutionCostSnapshot(tx, clinicId, executionId) {
  const [exec] = await tx.select().from(procedureExecutions).where(and3(eq7(procedureExecutions.clinicId, clinicId), eq7(procedureExecutions.id, executionId))).limit(1);
  if (!exec) throw new Error("Execution not found");
  const consumptions = await tx.select().from(materialConsumptions).where(and3(eq7(materialConsumptions.clinicId, clinicId), eq7(materialConsumptions.executionId, executionId)));
  const staffTimes = await tx.select().from(executionStaffTimes).where(and3(eq7(executionStaffTimes.clinicId, clinicId), eq7(executionStaffTimes.executionId, executionId)));
  const extCases = await tx.select().from(externalServiceCases).where(and3(eq7(externalServiceCases.clinicId, clinicId), eq7(externalServiceCases.executionId, executionId)));
  const materialsCost = normalizeCurrencyDb(sumDec(consumptions.map((c) => c.totalCostReporting), 4), "USD");
  let rawLaborCost = sumDec(staffTimes.map((s) => s.totalLaborCost), 4);
  const incompleteReasons = [];
  if (staffTimes.length === 0) {
    const [dentist] = await tx.select().from(users).where(eq7(users.id, exec.dentistId)).limit(1);
    if (dentist && cmpDec(dentist.hourlyRate, "0") > 0) {
      const hours = divDec(exec.durationMinutes, 60, 6);
      rawLaborCost = normalizeCurrencyDb(mulDec(dentist.hourlyRate, hours, 4), "USD");
      await tx.insert(executionStaffTimes).values({
        clinicId,
        executionId,
        staffUserId: dentist.id,
        roleLabel: dentist.role,
        minutesWorked: exec.durationMinutes,
        hourlyRateSnapshot: dentist.hourlyRate,
        currencyCode: dentist.hourlyRateCurrency,
        totalLaborCost: rawLaborCost
      });
    } else {
      incompleteReasons.push("Missing dentist hourly rate for labor cost");
    }
  }
  const laborCost = normalizeCurrencyDb(rawLaborCost, "USD");
  const extFromCases = sumDec(extCases.map((e) => e.reportingCost), 4);
  const externalLabCost = normalizeCurrencyDb(
    cmpDec(extFromCases, "0") > 0 ? extFromCases : exec.externalLabCost,
    "USD"
  );
  let rawOverheadCost = exec.overheadCost;
  if (cmpDec(rawOverheadCost, "0") === 0) {
    const [policy] = await tx.select().from(overheadPolicies).where(and3(eq7(overheadPolicies.clinicId, clinicId), eq7(overheadPolicies.isActive, true))).limit(1);
    if (policy) {
      rawOverheadCost = normalizeCurrencyDb(
        policy.allocationBasis === "per_hour" ? mulDec(policy.rateAmount, divDec(exec.durationMinutes, 60, 6), 4) : policy.rateAmount,
        "USD"
      );
      await tx.update(procedureExecutions).set({ overheadCost: rawOverheadCost }).where(eq7(procedureExecutions.id, executionId));
    }
  }
  const overheadCost = normalizeCurrencyDb(rawOverheadCost, "USD");
  if (!exec.fxSnapshotId && exec.currencyCode !== "USD") {
    incompleteReasons.push("INCOMPLETE_FX: Missing FX rate snapshot");
  }
  if (consumptions.some((c) => cmpDec(c.unitCostReporting, "0") <= 0)) {
    incompleteReasons.push("INCOMPLETE_COST: Missing lot unit cost");
  }
  const depreciationCost = normalizeCurrencyDb(exec.assetDepreciationCost, "USD");
  const totalActualCost = sumDec(
    [materialsCost, laborCost, externalLabCost, overheadCost, depreciationCost],
    4
  );
  const netRevenue = normalizeCurrencyDb(exec.reportingPrice, "USD");
  const isIncomplete = incompleteReasons.length > 0;
  const profit = subDec(netRevenue, totalActualCost, 4);
  const marginPercent = isIncomplete ? null : calculateMarginPercent(profit, netRevenue);
  const [snapshot] = await tx.insert(costSnapshots).values({
    clinicId,
    executionId,
    currencyCode: "USD",
    materialsCost,
    laborCost,
    externalLabCost,
    overheadCost,
    depreciationCost,
    totalActualCost,
    netRevenue,
    profit,
    marginPercent,
    isIncomplete,
    incompleteReason: isIncomplete ? incompleteReasons.join("; ") : null
  }).returning();
  return snapshot;
}
function computeLotUnitCost(params) {
  const numerator = subDec(addDec(params.lineTotal, params.allocatedExtraCost, 6), params.lineDiscount, 6);
  return divDec(numerator, params.totalBaseUnits, 6);
}
async function reverseExecutionAllocation(tx, params) {
  if (!params.reason?.trim()) {
    throw new Error("REVERSAL_REASON_REQUIRED: \u0633\u0628\u0628 \u0627\u0644\u0639\u0643\u0633 \u0625\u0644\u0632\u0627\u0645\u064A \u0644\u0644\u062A\u062F\u0642\u064A\u0642 \u0627\u0644\u0645\u062D\u0627\u0633\u0628\u064A \u0648\u0627\u0644\u0645\u062E\u0632\u0646\u064A.");
  }
  const [exec] = await tx.select().from(procedureExecutions).where(and3(eq7(procedureExecutions.id, params.executionId), eq7(procedureExecutions.clinicId, params.clinicId))).limit(1);
  if (!exec) throw new Error("NOT_FOUND:Procedure execution not found");
  if (exec.status === "invoiced") {
    throw new Error("ALREADY_INVOICED:\u0644\u0627 \u064A\u0645\u0643\u0646 \u0639\u0643\u0633 \u0625\u062C\u0631\u0627\u0621 \u0645\u0641\u0648\u062A\u0631 \u0645\u0628\u0627\u0634\u0631\u0629\u061B \u064A\u0631\u062C\u0649 \u0625\u0635\u062F\u0627\u0631 \u0625\u0634\u0639\u0627\u0631 \u062F\u0627\u0626\u0646 \u0623\u0648\u0644\u0627\u064B.");
  }
  if (exec.status !== "approved") {
    throw new Error(`INVALID_STATE:\u064A\u0645\u0643\u0646 \u0639\u0643\u0633 \u0627\u0644\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u0629 \u0641\u0642\u0637 (\u0627\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629: ${exec.status}).`);
  }
  const consumptions = await tx.select().from(materialConsumptions).where(and3(eq7(materialConsumptions.clinicId, params.clinicId), eq7(materialConsumptions.executionId, exec.id)));
  const restoredMovements = [];
  for (const cons of consumptions) {
    const lotRow = sqlite.prepare(`SELECT id, remaining_base_qty, status, unit_cost_reporting FROM lots WHERE id = ? AND clinic_id = ?`).get(cons.lotId, params.clinicId);
    if (!lotRow) continue;
    const restoredQty = addDec(lotRow.remaining_base_qty, cons.quantityBase, 4);
    await tx.update(lots).set({
      remainingBaseQty: restoredQty,
      status: lotRow.status === "depleted" ? "active" : lotRow.status
    }).where(eq7(lots.id, lotRow.id));
    const [revMv] = await tx.insert(stockMovements).values({
      clinicId: params.clinicId,
      branchId: exec.branchId,
      materialId: cons.materialId,
      lotId: cons.lotId,
      movementType: "reversal",
      quantityBase: cons.quantityBase,
      unitCostReporting: cons.unitCostReporting,
      totalCostReporting: cons.totalCostReporting,
      referenceType: "procedure_execution_reversal",
      referenceId: exec.id,
      reason: params.reason.trim(),
      createdBy: params.actorUserId
    }).returning();
    restoredMovements.push(revMv);
  }
  await tx.update(stockReservations).set({ status: "released" }).where(
    and3(
      eq7(stockReservations.clinicId, params.clinicId),
      eq7(stockReservations.executionId, exec.id),
      eq7(stockReservations.status, "reserved")
    )
  );
  const [updatedExec] = await tx.update(procedureExecutions).set({ status: "reversed" }).where(eq7(procedureExecutions.id, exec.id)).returning();
  if (exec.planItemId) {
    await tx.update(treatmentPlanItems).set({ status: "planned" }).where(eq7(treatmentPlanItems.id, exec.planItemId));
  }
  await recordAuditLog(tx, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
    action: "PROCEDURE_EXECUTION_REVERSED",
    entityType: "procedure_execution",
    entityId: exec.id,
    beforeState: exec,
    afterState: { execution: updatedExec, restoredMovementsCount: restoredMovements.length },
    reason: params.reason.trim()
  });
  return { execution: updatedExec, restoredMovements, reversedCount: restoredMovements.length };
}

// src/routes/notifications.ts
import { Router as Router2 } from "express";
import crypto7 from "crypto";
import { and as and4, desc as desc5, eq as eq8 } from "drizzle-orm";
var SENSITIVE_MEDICAL_KEYWORDS = ["diagnosis", "diagnoses", "medication", "prescription", "allerg", "caries", "\u062A\u0634\u062E\u064A\u0635", "\u062F\u0648\u0627\u0621", "\u062D\u0633\u0627\u0633\u064A\u0629"];
async function ensureDefaultReminderTemplate(tx, clinicId) {
  const existing = await tx.select().from(notificationTemplates).where(and4(eq8(notificationTemplates.clinicId, clinicId), eq8(notificationTemplates.code, "APPT_REMINDER_V1"))).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }
  const [created] = await tx.insert(notificationTemplates).values({
    clinicId,
    channel: "whatsapp",
    code: "APPT_REMINDER_V1",
    bodyAr: "\u062A\u0630\u0643\u064A\u0631 \u0645\u0646 {{clinic_name}}: \u0644\u062F\u064A\u0643\u0645 \u0645\u0648\u0639\u062F \u064A\u0648\u0645 {{date}} \u0627\u0644\u0633\u0627\u0639\u0629 {{time}}. \u0644\u0644\u062A\u0623\u0643\u064A\u062F \u0623\u0648 \u0627\u0644\u0625\u0644\u063A\u0627\u0621 \u0627\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0631\u0645\u0632 {{confirm_code}}.",
    bodyEn: "Reminder from {{clinic_name}}: Your appointment is on {{date}} at {{time}}. Confirm/cancel code: {{confirm_code}}.",
    variablesSchema: ["clinic_name", "date", "time", "confirm_code"],
    isActive: true
  }).returning();
  return created;
}
async function scheduleAppointmentReminders(tx, params) {
  const template = await ensureDefaultReminderTemplate(tx, params.clinicId);
  const [pref] = await tx.select().from(patientNotificationPreferences).where(
    and4(
      eq8(patientNotificationPreferences.clinicId, params.clinicId),
      eq8(patientNotificationPreferences.patientId, params.patientId),
      eq8(patientNotificationPreferences.channel, "whatsapp")
    )
  ).limit(1);
  const optedIn = Boolean(pref?.optInStatus);
  const windows = [
    { label: "24h", offsetMs: 24 * 3600 * 1e3 },
    { label: "3h", offsetMs: 3 * 3600 * 1e3 }
  ];
  for (const w of windows) {
    const startMs = typeof params.startTime === "string" ? new Date(params.startTime).getTime() : params.startTime.getTime();
    const scheduledFor = new Date(startMs - w.offsetMs).toISOString();
    const idempotencyKey = `appt-${params.appointmentId}-${w.label}`;
    await tx.insert(notificationJobs).values({
      clinicId: params.clinicId,
      appointmentId: params.appointmentId,
      patientId: params.patientId,
      channel: "whatsapp",
      templateId: template.id,
      windowLabel: w.label,
      scheduledFor,
      idempotencyKey,
      status: optedIn ? "QUEUED" : "SKIPPED",
      skipOrCancelReason: optedIn ? null : "Opt-in disabled by default (patient consent required)"
    }).onConflictDoNothing();
  }
}
async function cancelPendingAppointmentReminders(tx, params) {
  await tx.update(notificationJobs).set({
    status: "CANCELLED",
    skipOrCancelReason: params.reason
  }).where(
    and4(
      eq8(notificationJobs.clinicId, params.clinicId),
      eq8(notificationJobs.appointmentId, params.appointmentId),
      eq8(notificationJobs.status, "QUEUED")
    )
  );
}
var notificationsRouter = Router2();
notificationsRouter.post("/webhooks/notifications/:provider", async (req, res) => {
  try {
    const secret = getOptionalEnv("NOTIFICATION_WEBHOOK_SECRET");
    if (!secret) {
      res.status(503).json({ error: "Notification webhook secret is not configured" });
      return;
    }
    const provided = String(req.header("x-webhook-signature") || "");
    const rawBody = req.rawBody;
    const hmacPayload = rawBody && rawBody.length > 0 ? rawBody : JSON.stringify(req.body);
    const expected = crypto7.createHmac("sha256", secret).update(hmacPayload).digest("hex");
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto7.timingSafeEqual(a, b)) {
      res.status(401).json({ error: "Invalid webhook signature" });
      return;
    }
    const { jobId, status, providerMessageId, responseCode, errorSummary } = req.body;
    if (!jobId || status !== "SENT" && status !== "FAILED") {
      res.status(400).json({ error: "Valid jobId and status (SENT|FAILED) are required" });
      return;
    }
    const updatedJob = await withTx(async (tx) => {
      const [job] = await tx.select().from(notificationJobs).where(eq8(notificationJobs.id, jobId)).limit(1);
      if (!job) return null;
      const nextAttempt = job.attemptCount + 1;
      await tx.update(notificationJobs).set({
        status,
        attemptCount: nextAttempt,
        skipOrCancelReason: errorSummary || null
      }).where(eq8(notificationJobs.id, job.id));
      await tx.insert(notificationDeliveryLogs).values({
        clinicId: job.clinicId,
        jobId: job.id,
        providerMessageId: providerMessageId || null,
        attemptNo: nextAttempt,
        responseCode: responseCode || (status === "SENT" ? "200" : "502"),
        errorSummary: errorSummary || null
      });
      await recordAuditLog(tx, {
        clinicId: job.clinicId,
        actorEmail: `webhook:${String(req.params.provider).slice(0, 64)}`,
        action: `NOTIFICATION_${status}`,
        entityType: "notification_job",
        entityId: job.id,
        afterState: { status, responseCode, errorSummary }
      });
      return job;
    });
    if (!updatedJob) {
      res.status(404).json({ error: "Notification job not found" });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error("Notification webhook failed:", error);
    res.status(500).json({ error: "Webhook processing failed" });
  }
});
notificationsRouter.use(requireAuth);
notificationsRouter.get(
  "/patients/:id/notification-preferences",
  requirePermission("patients:read"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const prefs = await db.select().from(patientNotificationPreferences).where(
        and4(
          eq8(patientNotificationPreferences.clinicId, clinicId),
          eq8(patientNotificationPreferences.patientId, patientId)
        )
      );
      res.json({ preferences: prefs });
    } catch (error) {
      console.error("Load notification preferences failed:", error);
      res.status(500).json({ error: "Failed to load preferences" });
    }
  }
);
notificationsRouter.patch(
  "/patients/:id/notification-preferences",
  requirePermission("patients:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const { channel = "whatsapp", optInStatus } = req.body;
      const [patient] = await db.select({ id: patients.id }).from(patients).where(and4(eq8(patients.id, patientId), eq8(patients.clinicId, clinicId))).limit(1);
      if (!patient) {
        res.status(404).json({ error: "Patient not found" });
        return;
      }
      const [saved] = await db.insert(patientNotificationPreferences).values({
        clinicId,
        patientId,
        channel,
        optInStatus: Boolean(optInStatus),
        consentRecordedAt: optInStatus ? (/* @__PURE__ */ new Date()).toISOString() : null,
        updatedBy: req.clinicUser.id,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).onConflictDoUpdate({
        target: [
          patientNotificationPreferences.clinicId,
          patientNotificationPreferences.patientId,
          patientNotificationPreferences.channel
        ],
        set: {
          optInStatus: Boolean(optInStatus),
          consentRecordedAt: optInStatus ? (/* @__PURE__ */ new Date()).toISOString() : null,
          updatedBy: req.clinicUser.id,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      }).returning();
      if (optInStatus) {
        const upcoming = await db.select().from(appointments).where(and4(eq8(appointments.clinicId, clinicId), eq8(appointments.patientId, patientId)));
        const activeIds = new Set(
          upcoming.filter((a) => ["scheduled", "confirmed"].includes(a.status) && new Date(a.startTime) > /* @__PURE__ */ new Date()).map((a) => a.id)
        );
        const jobs = await db.select().from(notificationJobs).where(
          and4(
            eq8(notificationJobs.clinicId, clinicId),
            eq8(notificationJobs.patientId, patientId),
            eq8(notificationJobs.status, "SKIPPED")
          )
        );
        for (const j of jobs) {
          if (activeIds.has(j.appointmentId)) {
            await db.update(notificationJobs).set({ status: "QUEUED", skipOrCancelReason: null }).where(eq8(notificationJobs.id, j.id));
          }
        }
      }
      await recordAuditLog(db, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "NOTIFICATION_PREFERENCE_UPDATED",
        entityType: "patient_notification_preference",
        entityId: saved.id,
        afterState: saved
      });
      res.json({ preference: saved });
    } catch (error) {
      console.error("Update notification preferences failed:", error);
      res.status(500).json({ error: "Failed to update notification preferences" });
    }
  }
);
notificationsRouter.get("/notification-templates", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    await ensureDefaultReminderTemplate(db, clinicId);
    const list = await db.select().from(notificationTemplates).where(eq8(notificationTemplates.clinicId, clinicId));
    res.json({ templates: list });
  } catch (error) {
    console.error("Load templates failed:", error);
    res.status(500).json({ error: "Failed to load templates" });
  }
});
notificationsRouter.post("/notification-templates", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { code, channel = "whatsapp", bodyAr, bodyEn, variablesSchema } = req.body;
    if (!code || !bodyAr || !bodyEn) {
      res.status(400).json({ error: "code, bodyAr, and bodyEn are required" });
      return;
    }
    const combined = `${bodyAr} ${bodyEn}`.toLowerCase();
    if (SENSITIVE_MEDICAL_KEYWORDS.some((kw) => combined.includes(kw))) {
      res.status(400).json({
        error: "\u064A\u064F\u0645\u0646\u0639 \u062A\u0636\u0645\u064A\u0646 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0637\u0628\u064A\u0629 \u0623\u0648 \u062A\u0634\u062E\u064A\u0635\u0627\u062A \u0623\u0648 \u0623\u062F\u0648\u064A\u0629 \u062F\u0627\u062E\u0644 \u0642\u0648\u0627\u0644\u0628 \u0627\u0644\u062A\u0630\u0643\u064A\u0631 \u062D\u0645\u0627\u064A\u0629\u064B \u0644\u062E\u0635\u0648\u0635\u064A\u0629 \u0627\u0644\u0645\u0631\u064A\u0636."
      });
      return;
    }
    const [created] = await db.insert(notificationTemplates).values({
      clinicId,
      channel,
      code,
      bodyAr,
      bodyEn,
      variablesSchema: variablesSchema ?? ["clinic_name", "date", "time", "confirm_code"]
    }).returning();
    res.status(201).json({ template: created });
  } catch (error) {
    console.error("Create template failed:", error);
    res.status(500).json({ error: "Failed to create template" });
  }
});
notificationsRouter.get("/notifications/jobs", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const jobs = await db.select().from(notificationJobs).where(eq8(notificationJobs.clinicId, clinicId)).orderBy(desc5(notificationJobs.createdAt));
    const logs = await db.select().from(notificationDeliveryLogs).where(eq8(notificationDeliveryLogs.clinicId, clinicId)).orderBy(desc5(notificationDeliveryLogs.occurredAt));
    const prefs = await db.select().from(patientNotificationPreferences).where(eq8(patientNotificationPreferences.clinicId, clinicId));
    res.json({
      jobs: jobs.map((j) => ({
        ...j,
        logs: logs.filter((l) => l.jobId === j.id)
      })),
      preferences: prefs
    });
  } catch (error) {
    console.error("Load notification jobs failed:", error);
    res.status(500).json({ error: "Failed to load notification jobs" });
  }
});
notificationsRouter.post("/notifications/jobs/:id/retry", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const jobId = String(req.params.id);
    const [job] = await db.select().from(notificationJobs).where(and4(eq8(notificationJobs.id, jobId), eq8(notificationJobs.clinicId, clinicId))).limit(1);
    if (!job) {
      res.status(404).json({ error: "Notification job not found" });
      return;
    }
    if (job.status === "CANCELLED" || job.status === "SKIPPED") {
      res.status(400).json({ error: "Cannot retry cancelled or skipped reminder job" });
      return;
    }
    if (job.attemptCount >= job.maxAttempts) {
      res.status(400).json({ error: "Maximum retry attempts reached" });
      return;
    }
    const nextAttempt = job.attemptCount + 1;
    const hasProvider = Boolean(getOptionalEnv("WHATSAPP_PROVIDER_URL"));
    const newStatus = hasProvider ? "SENT" : "QUEUED";
    const [updated] = await db.update(notificationJobs).set({
      attemptCount: nextAttempt,
      status: newStatus,
      skipOrCancelReason: hasProvider ? null : "Queued for WhatsApp provider gateway dispatch"
    }).where(eq8(notificationJobs.id, job.id)).returning();
    await db.insert(notificationDeliveryLogs).values({
      clinicId,
      jobId: job.id,
      attemptNo: nextAttempt,
      responseCode: hasProvider ? "200" : "202_QUEUED",
      errorSummary: hasProvider ? null : "Awaiting WhatsApp provider configuration"
    });
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "NOTIFICATION_JOB_RETRIED",
      entityType: "notification_job",
      entityId: job.id,
      afterState: { attemptNo: nextAttempt, status: newStatus }
    });
    res.json({ job: updated });
  } catch (error) {
    console.error("Retry notification job failed:", error);
    res.status(500).json({ error: "Failed to retry notification job" });
  }
});

// src/lib/validation.ts
var PERMANENT_FDI_TEETH = /* @__PURE__ */ new Set([
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48"
]);
var PRIMARY_FDI_TEETH = /* @__PURE__ */ new Set([
  "51",
  "52",
  "53",
  "54",
  "55",
  "61",
  "62",
  "63",
  "64",
  "65",
  "71",
  "72",
  "73",
  "74",
  "75",
  "81",
  "82",
  "83",
  "84",
  "85"
]);
var ALL_VALID_FDI_TEETH = /* @__PURE__ */ new Set([...PERMANENT_FDI_TEETH, ...PRIMARY_FDI_TEETH]);
var TEXT_LIMITS = {
  shortName: 120,
  phone: 32,
  email: 254,
  address: 250,
  reason: 250,
  notes: 2e3,
  title: 200
};
function isValidFdiTooth(tooth, dentitionType) {
  if (!tooth || !tooth.trim()) return false;
  const code = tooth.trim();
  if (dentitionType === "permanent") return PERMANENT_FDI_TEETH.has(code);
  if (dentitionType === "primary") return PRIMARY_FDI_TEETH.has(code);
  return ALL_VALID_FDI_TEETH.has(code);
}
function isValidPhone(phone) {
  if (!phone) return false;
  const trimmed = phone.trim();
  if (trimmed.length > TEXT_LIMITS.phone) return false;
  if (!/^\+?[0-9\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 6 && digits.length <= 16;
}
function normalizePhoneForCompare(phone) {
  return phone.replace(/\D/g, "");
}
function normalizeNameForCompare(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}
function isNonNegativeDecimalString(value, allowZero = true) {
  if (value === null || value === void 0) return false;
  const s = String(value).trim();
  if (!s) return false;
  if (!/^\d+(\.\d{1,6})?$/.test(s)) return false;
  const num = Number(s);
  if (!Number.isFinite(num)) return false;
  return allowZero ? num >= 0 : num > 0;
}
function isWithinLength(value, max) {
  if (!value) return true;
  return value.length <= max;
}
function stripInternalUuids(message) {
  return message.replace(/\(\s*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\s*\)/gi, "").replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "").replace(/\s{2,}/g, " ").trim();
}
function isPastDateTime(isoOrDate, graceMinutes = 5) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return false;
  return d.getTime() < Date.now() - graceMinutes * 6e4;
}
function mapTemplateToToothCondition(categoryOrCodeOrName) {
  const raw = categoryOrCodeOrName.toLowerCase();
  if (raw.includes("implant") || raw.includes("\u0632\u0631\u0639")) return "implant";
  if (raw.includes("extract") || raw.includes("\u0642\u0644\u0639") || raw.includes("\u062E\u0644\u0639")) return "missing";
  if (raw.includes("crown") || raw.includes("\u062A\u0627\u062C") || raw.includes("\u0632\u064A\u0631\u0643\u0648\u0646") || raw.includes("bridge") || raw.includes("\u062C\u0633\u0631")) return "crown";
  if (raw.includes("root_canal") || raw.includes("endodont") || raw.includes("rct") || raw.includes("\u0639\u0635\u0628") || raw.includes("\u0644\u0628")) return "root_canal";
  if (raw.includes("fill") || raw.includes("composite") || raw.includes("restor") || raw.includes("\u062D\u0634\u0648") || raw.includes("\u0643\u0648\u0645\u0628\u0648\u0632\u064A\u062A")) return "filled";
  if (raw.includes("veneer") || raw.includes("\u0641\u064A\u0646\u064A\u0631")) return "crown";
  return null;
}
function getLocalTodayDateStr() {
  const d = /* @__PURE__ */ new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function comparePatientFileNumber(aFile, bFile) {
  const a = (aFile ?? "").trim();
  const b = (bFile ?? "").trim();
  const ma = /^PT-(\d+)$/i.exec(a);
  const mb = /^PT-(\d+)$/i.exec(b);
  if (ma && mb) {
    const diff = Number(ma[1]) - Number(mb[1]);
    if (diff !== 0) return diff;
  }
  return a.localeCompare(b, void 0, { numeric: true, sensitivity: "base" });
}
var VALID_BLOOD_TYPES = /* @__PURE__ */ new Set(["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]);
function validateBloodType(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { valid: true, normalized: null };
  const upper = trimmed.toUpperCase();
  if (VALID_BLOOD_TYPES.has(upper)) {
    return { valid: true, normalized: upper };
  }
  return { valid: false, normalized: null };
}
function validatePatientGender(raw) {
  const trimmed = (raw ?? "").trim().toLowerCase();
  if (!trimmed || trimmed === "male" || trimmed === "m" || trimmed === "\u0630\u0643\u0631") {
    return { valid: true, normalized: "male" };
  }
  if (trimmed === "female" || trimmed === "f" || trimmed === "\u0623\u0646\u062B\u0649" || trimmed === "\u0627\u0646\u062B\u0649") {
    return { valid: true, normalized: "female" };
  }
  return { valid: false, normalized: "male" };
}
function validatePastOrTodayDob(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { valid: true, normalized: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      reason: `\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0628\u0635\u064A\u063A\u0629 YYYY-MM-DD (${trimmed})`
    };
  }
  const [yStr, mStr, dStr] = trimmed.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return {
      valid: false,
      normalized: null,
      reason: `\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D (${trimmed})`
    };
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return {
      valid: false,
      normalized: null,
      reason: `\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u062A\u0642\u0648\u064A\u0645\u064A\u0627\u064B (${trimmed})`
    };
  }
  if (y < 1900) {
    return {
      valid: false,
      normalized: null,
      reason: `\u0633\u0646\u0629 \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 (${trimmed})`
    };
  }
  const today = getLocalTodayDateStr();
  if (trimmed > today) {
    return {
      valid: false,
      normalized: null,
      reason: `\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0641\u064A \u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644 (${trimmed})`
    };
  }
  return { valid: true, normalized: trimmed };
}

// src/lib/dentalConditions.ts
var DENTAL_CONDITIONS = [
  { code: "healthy", ar: "\u0633\u0644\u064A\u0645", en: "Healthy", hex: "#F4F1EA", fill: "bg-white border-[#DCEAF3] text-[#142D4E]" },
  { code: "caries", ar: "\u0646\u062E\u0631", en: "Caries", hex: "#D93B4A", fill: "bg-red-50 border-red-300 text-red-800" },
  { code: "filled", ar: "\u062D\u0634\u0648\u0629", en: "Filled", hex: "#2B8BE0", fill: "bg-[#EBF6FD] border-[#1686D9]/50 text-[#142D4E]" },
  { code: "crown", ar: "\u062A\u0627\u062C", en: "Crown", hex: "#E0A82E", fill: "bg-amber-50 border-amber-300 text-amber-800" },
  { code: "bridge", ar: "\u062C\u0633\u0631", en: "Bridge", hex: "#C98C1A", fill: "bg-amber-100 border-amber-400 text-amber-900" },
  { code: "implant", ar: "\u0632\u0631\u0639\u0629", en: "Implant", hex: "#1CA3BA", fill: "bg-cyan-50 border-[#35B6D2] text-[#142D4E]" },
  { code: "root_canal", ar: "\u0645\u0639\u0627\u0644\u062C\u0629 \u0644\u0628\u064A\u0629", en: "Root Canal", hex: "#8B5CF6", fill: "bg-purple-50 border-purple-300 text-purple-800" },
  { code: "veneer", ar: "\u0641\u064A\u0646\u064A\u0631", en: "Veneer", hex: "#7DD3FC", fill: "bg-sky-50 border-sky-300 text-sky-900" },
  { code: "ortho", ar: "\u062A\u0642\u0648\u064A\u0645", en: "Orthodontics", hex: "#64748B", fill: "bg-slate-100 border-slate-400 text-slate-800" },
  { code: "fracture", ar: "\u0643\u0633\u0631", en: "Fracture", hex: "#EA580C", fill: "bg-orange-50 border-orange-300 text-orange-800" },
  { code: "extraction", ar: "\u0642\u0644\u0639", en: "Extraction", hex: "#94A3B8", fill: "bg-rose-50 border-rose-300 text-rose-800" },
  { code: "missing", ar: "\u0645\u0641\u0642\u0648\u062F", en: "Missing", hex: "#CBD5E1", fill: "bg-slate-200 border-slate-300 text-slate-600" }
];
var DENTAL_CONDITION_MAP = new Map(
  DENTAL_CONDITIONS.map((c) => [c.code, c])
);
var DENTAL_CONDITION_COLOR_MAP = new Map(
  DENTAL_CONDITIONS.map((c) => [c.code, c.hex])
);
function calculateAgeYears(dob, refDate = /* @__PURE__ */ new Date()) {
  if (!dob || !dob.trim()) return null;
  const trimmed = dob.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  let birthYear;
  let birthMonth;
  let birthDay;
  if (dateOnly) {
    birthYear = Number(dateOnly[1]);
    birthMonth = Number(dateOnly[2]);
    birthDay = Number(dateOnly[3]);
    const verify = new Date(Date.UTC(birthYear, birthMonth - 1, birthDay));
    if (verify.getUTCFullYear() !== birthYear || verify.getUTCMonth() !== birthMonth - 1 || verify.getUTCDate() !== birthDay) {
      return null;
    }
  } else {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    birthYear = parsed.getUTCFullYear();
    birthMonth = parsed.getUTCMonth() + 1;
    birthDay = parsed.getUTCDate();
  }
  if (birthYear < 1900) return null;
  const refYear = refDate.getFullYear();
  const refMonth = refDate.getMonth() + 1;
  const refDay = refDate.getDate();
  let age = refYear - birthYear;
  if (refMonth < birthMonth || refMonth === birthMonth && refDay < birthDay) {
    age -= 1;
  }
  if (age < 0) return null;
  return age;
}
var PEDIATRIC_MAX_AGE = 12;
function getDefaultDentitionForDob(dob, refDate) {
  const age = calculateAgeYears(dob, refDate);
  if (age !== null && age < PEDIATRIC_MAX_AGE) {
    return "primary";
  }
  return "permanent";
}

// src/routes/clinical.ts
var clinicalRouter = Router3();
clinicalRouter.use(requireAuth);
function getOptionalIdempotencyKey(raw) {
  const key = (raw ?? "").trim();
  if (!key || key.length > 128) return null;
  return key;
}
function hashClinicalRequest(endpoint, payload) {
  return crypto8.createHash("sha256").update(`${endpoint}:${JSON.stringify(payload)}`).digest("hex");
}
async function checkClinicalIdempotency(tx, clinicId, key, endpoint, requestHash) {
  const [existing] = await tx.select().from(idempotencyKeys).where(and5(eq9(idempotencyKeys.clinicId, clinicId), eq9(idempotencyKeys.key, key))).limit(1);
  if (!existing) return null;
  if (existing.endpoint !== endpoint || existing.requestHash !== null && existing.requestHash !== requestHash) {
    throw new Error("IDEMPOTENCY_CONFLICT:\u0645\u0641\u062A\u0627\u062D \u0645\u0646\u0639 \u0627\u0644\u062A\u0643\u0631\u0627\u0631 \u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0633\u0628\u0642\u0627\u064B \u0644\u0637\u0644\u0628 \u0645\u062E\u062A\u0644\u0641.");
  }
  return { statusCode: existing.statusCode, responseBody: existing.responseBody };
}
clinicalRouter.patch("/clinic", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { name, nameAr, phone, address, addressAr, defaultToothScheme } = req.body;
    const [before] = await db.select().from(clinics).where(eq9(clinics.id, clinicId)).limit(1);
    const [updated] = await db.update(clinics).set({
      ...name ? { name } : {},
      ...nameAr ? { nameAr } : {},
      ...phone !== void 0 ? { phone } : {},
      ...address !== void 0 ? { address } : {},
      ...addressAr !== void 0 ? { addressAr } : {},
      ...defaultToothScheme ? { defaultToothScheme } : {}
    }).where(eq9(clinics.id, clinicId)).returning();
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "CLINIC_SETTINGS_UPDATED",
      entityType: "clinic",
      entityId: clinicId,
      beforeState: before,
      afterState: updated
    });
    res.json({ clinic: updated });
  } catch (error) {
    console.error("Update clinic failed:", error);
    res.status(500).json({ error: "Failed to update clinic settings." });
  }
});
clinicalRouter.post("/chairs", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { branchId, code, name, nameAr } = req.body;
    if (!branchId || !code || !name || !nameAr) {
      res.status(400).json({ error: "Missing required chair fields" });
      return;
    }
    const chair = await withTx(async (tx) => {
      const [branch] = await tx.select({ id: branches.id }).from(branches).where(and5(eq9(branches.id, branchId), eq9(branches.clinicId, clinicId))).limit(1);
      if (!branch) {
        throw new Error("NOT_FOUND:Branch not found");
      }
      const [created] = await tx.insert(chairs).values({ clinicId, branchId, code, name, nameAr }).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CHAIR_CREATED",
        entityType: "chair",
        entityId: created.id,
        afterState: created
      });
      return created;
    });
    res.status(201).json({ chair });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Create chair failed:", error);
    res.status(500).json({ error: "Failed to create dental chair." });
  }
});
var ALLOWED_STAFF_ROLES2 = /* @__PURE__ */ new Set([
  "clinic_admin",
  "dentist",
  "assistant",
  "receptionist",
  "inventory_manager",
  "accountant"
]);
function stripSensitiveUserFields(u) {
  return {
    id: u.id,
    clinicId: u.clinicId,
    branchId: u.branchId,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    fullNameAr: u.fullNameAr,
    role: u.role,
    specialty: u.specialty,
    hourlyRate: u.hourlyRate,
    hourlyRateCurrency: u.hourlyRateCurrency,
    isActive: u.isActive,
    preferences: u.preferences ?? {},
    lastLoginAt: u.lastLoginAt
  };
}
clinicalRouter.patch("/staff/:id", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const staffId = String(req.params.id);
    const { role, hourlyRate, isActive, specialty } = req.body;
    if (role !== void 0 && !ALLOWED_STAFF_ROLES2.has(role)) {
      res.status(400).json({ error: "Invalid staff role." });
      return;
    }
    if (staffId === req.clinicUser.id && isActive === false) {
      res.status(400).json({ error: "\u0644\u0627 \u064A\u0645\u0643\u0646\u0643 \u062A\u0639\u0637\u064A\u0644 \u062D\u0633\u0627\u0628\u0643 \u0627\u0644\u062D\u0627\u0644\u064A." });
      return;
    }
    const [before] = await db.select().from(users).where(and5(eq9(users.id, staffId), eq9(users.clinicId, clinicId))).limit(1);
    if (!before) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    const [updated] = await withTx(async (tx) => {
      const [row] = await tx.update(users).set({
        ...role !== void 0 ? { role } : {},
        ...hourlyRate !== void 0 ? { hourlyRate: String(hourlyRate) } : {},
        ...isActive !== void 0 ? { isActive: Boolean(isActive) } : {},
        ...specialty !== void 0 ? { specialty: specialty ? String(specialty).trim() : null } : {}
      }).where(and5(eq9(users.id, staffId), eq9(users.clinicId, clinicId))).returning();
      if (isActive === false) {
        await tx.update(localSessions).set({ revokedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq9(localSessions.userId, staffId));
      }
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: isActive === false ? "STAFF_DISABLED" : "STAFF_UPDATED",
        entityType: "user",
        entityId: staffId,
        beforeState: stripSensitiveUserFields(before),
        afterState: stripSensitiveUserFields(row)
      });
      return [row];
    });
    res.json({ staff: stripSensitiveUserFields(updated) });
  } catch (error) {
    console.error("Update staff failed:", error);
    res.status(500).json({ error: "Failed to update staff member." });
  }
});
clinicalRouter.get("/patients", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const includeArchived = req.query.includeArchived === "1" || req.query.includeArchived === "true";
    const patientList = await db.select().from(patients).where(
      includeArchived ? eq9(patients.clinicId, clinicId) : and5(eq9(patients.clinicId, clinicId), isNull3(patients.archivedAt))
    ).orderBy(desc6(patients.createdAt));
    const allAllergies = await db.select().from(allergies).where(and5(eq9(allergies.clinicId, clinicId), eq9(allergies.isActive, true)));
    const histories = await db.select().from(medicalHistories).where(eq9(medicalHistories.clinicId, clinicId));
    const enriched = patientList.map((p) => ({
      ...p,
      allergies: allAllergies.filter((a) => a.patientId === p.id),
      medicalHistory: histories.find((h) => h.patientId === p.id) ?? null
    })).sort((a, b) => comparePatientFileNumber(a.fileNumber, b.fileNumber));
    res.json({ patients: enriched });
  } catch (error) {
    console.error("Fetch patients failed:", error);
    res.status(500).json({ error: "Failed to load patients." });
  }
});
clinicalRouter.post("/patients", requirePermission("patients:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const optionalKey = getOptionalIdempotencyKey(req.header("Idempotency-Key"));
    const {
      fullName,
      fullNameAr,
      phone,
      gender,
      dateOfBirth,
      address,
      primaryDentistId,
      branchId,
      initialAllergy,
      chronicDiseases,
      allowDuplicate
    } = req.body;
    if (!fullNameAr?.trim() || !phone?.trim()) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0637\u0644\u0648\u0628\u0627\u0646." });
      return;
    }
    if (!isWithinLength(fullNameAr, TEXT_LIMITS.shortName) || !isWithinLength(fullName, TEXT_LIMITS.shortName)) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 (120 \u062D\u0631\u0641\u0627\u064B)." });
      return;
    }
    if (!isWithinLength(address, TEXT_LIMITS.address) || !isWithinLength(chronicDiseases, TEXT_LIMITS.notes)) {
      res.status(400).json({ error: "\u0623\u062D\u062F \u0627\u0644\u062D\u0642\u0648\u0644 \u0627\u0644\u0646\u0635\u064A\u0629 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D." });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: "INVALID_PHONE:\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D. \u0627\u0633\u062A\u062E\u062F\u0645 \u0623\u0631\u0642\u0627\u0645\u0627\u064B \u0648\u0631\u0645\u0632 + \u0648\u0645\u0633\u0627\u0641\u0627\u062A \u0641\u0642\u0637 (6 \u0625\u0644\u0649 16 \u062E\u0627\u0646\u0629)." });
      return;
    }
    const dobCheck = validatePastOrTodayDob(dateOfBirth);
    if (!dobCheck.valid) {
      res.status(400).json({ error: dobCheck.reason || "\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
      return;
    }
    const genderCheck = validatePatientGender(gender);
    if (gender !== void 0 && gender !== null && String(gender).trim() !== "" && !genderCheck.valid) {
      res.status(400).json({ error: "\u0627\u0644\u062C\u0646\u0633 \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D (male / female)." });
      return;
    }
    const normalizedDob = dobCheck.normalized;
    const normalizedGender = genderCheck.normalized;
    const endpoint = "/api/v1/patients";
    const requestHash = hashClinicalRequest(endpoint, {
      fullName: fullName || null,
      fullNameAr: fullNameAr.trim(),
      phone: phone.trim(),
      gender: normalizedGender,
      dateOfBirth: normalizedDob,
      allowDuplicate: Boolean(allowDuplicate)
    });
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await checkClinicalIdempotency(tx, clinicId, optionalKey, endpoint, requestHash);
        if (replay) return replay;
      }
      if (branchId) {
        const [br] = await tx.select({ id: branches.id }).from(branches).where(and5(eq9(branches.id, branchId), eq9(branches.clinicId, clinicId))).limit(1);
        if (!br) throw new Error("NOT_FOUND:Branch not found");
      }
      if (primaryDentistId) {
        const [dent] = await tx.select({ id: users.id }).from(users).where(and5(eq9(users.id, primaryDentistId), eq9(users.clinicId, clinicId))).limit(1);
        if (!dent) throw new Error("NOT_FOUND:Primary dentist not found");
      }
      if (!allowDuplicate) {
        const normName = normalizeNameForCompare(fullNameAr);
        const normPhone = normalizePhoneForCompare(phone);
        const existingPatients = await tx.select({ id: patients.id, fullNameAr: patients.fullNameAr, phone: patients.phone, fileNumber: patients.fileNumber }).from(patients).where(and5(eq9(patients.clinicId, clinicId), isNull3(patients.archivedAt)));
        const duplicate = existingPatients.find(
          (p) => normalizeNameForCompare(p.fullNameAr) === normName && normalizePhoneForCompare(p.phone) === normPhone
        );
        if (duplicate) {
          throw new Error(`DUPLICATE_PATIENT:\u064A\u0648\u062C\u062F \u0645\u0631\u064A\u0636 \u0645\u0633\u062C\u0651\u0644 \u0628\u0646\u0641\u0633 \u0627\u0644\u0627\u0633\u0645 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 (${duplicate.fileNumber}).`);
        }
      }
      const existingFileRows = await tx.select({ fileNumber: patients.fileNumber }).from(patients).where(eq9(patients.clinicId, clinicId));
      const usedFiles = new Set(existingFileRows.map((r) => r.fileNumber));
      let maxNum = 1e3;
      for (const row of existingFileRows) {
        const m = /^PT-(\d+)$/i.exec(row.fileNumber.trim());
        if (m) {
          const n = Number(m[1]);
          if (Number.isFinite(n) && n > maxNum) maxNum = n;
        }
      }
      let nextNum = Math.max(1001, maxNum + 1);
      while (usedFiles.has(`PT-${nextNum}`)) nextNum++;
      const fileNumber = `PT-${nextNum}`;
      const [patient] = await tx.insert(patients).values({
        clinicId,
        branchId: branchId || req.clinicUser.branchId,
        fileNumber,
        fullName: (fullName || fullNameAr).trim(),
        fullNameAr: fullNameAr.trim(),
        phone: phone.trim(),
        gender: normalizedGender,
        dateOfBirth: normalizedDob,
        address: address?.trim() || null,
        primaryDentistId: primaryDentistId || null,
        isSample: false
      }).returning();
      await tx.insert(medicalHistories).values({
        clinicId,
        patientId: patient.id,
        chronicDiseases: chronicDiseases?.trim() || null,
        updatedBy: req.clinicUser.id
      });
      if (initialAllergy && initialAllergy.trim()) {
        await tx.insert(allergies).values({
          clinicId,
          patientId: patient.id,
          allergen: initialAllergy.trim(),
          severity: "moderate"
        });
      }
      await tx.insert(odontograms).values({
        clinicId,
        patientId: patient.id,
        scheme: "FDI",
        dentitionType: getDefaultDentitionForDob(normalizedDob)
      });
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PATIENT_CREATED",
        entityType: "patient",
        entityId: patient.id,
        afterState: patient
      });
      const body = { patient };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body
        });
      }
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace("NOT_FOUND:", "")) });
      return;
    }
    if (error instanceof Error && error.message.startsWith("DUPLICATE_PATIENT:")) {
      res.status(409).json({
        error: stripInternalUuids(error.message.replace("DUPLICATE_PATIENT:", "")),
        code: "DUPLICATE_PATIENT"
      });
      return;
    }
    if (error instanceof Error && error.message.startsWith("IDEMPOTENCY_CONFLICT:")) {
      res.status(409).json({ error: error.message.replace("IDEMPOTENCY_CONFLICT:", "") });
      return;
    }
    console.error("Create patient failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u064A\u0636." });
  }
});
clinicalRouter.patch("/patients/:id", requirePermission("patients:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const {
      fullName,
      fullNameAr,
      phone,
      gender,
      dateOfBirth,
      address,
      email
    } = req.body;
    if (fullNameAr !== void 0 && !String(fullNameAr).trim()) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0628\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0641\u0627\u0631\u063A\u0627\u064B." });
      return;
    }
    if (fullNameAr !== void 0 && !isWithinLength(String(fullNameAr), TEXT_LIMITS.shortName)) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 (120 \u062D\u0631\u0641\u0627\u064B)." });
      return;
    }
    if (fullName !== void 0 && !isWithinLength(String(fullName), TEXT_LIMITS.shortName)) {
      res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 (120 \u062D\u0631\u0641\u0627\u064B)." });
      return;
    }
    if (phone !== void 0 && !isValidPhone(String(phone))) {
      res.status(400).json({ error: "INVALID_PHONE:\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D. \u0627\u0633\u062A\u062E\u062F\u0645 \u0623\u0631\u0642\u0627\u0645\u0627\u064B \u0648\u0631\u0645\u0632 + \u0648\u0645\u0633\u0627\u0641\u0627\u062A \u0641\u0642\u0637 (6 \u0625\u0644\u0649 16 \u062E\u0627\u0646\u0629)." });
      return;
    }
    if (address !== void 0 && address !== null && !isWithinLength(String(address), TEXT_LIMITS.address)) {
      res.status(400).json({ error: "\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647." });
      return;
    }
    if (email !== void 0 && email !== null && String(email).trim() !== "") {
      const trimmedEmail = String(email).trim();
      if (!isWithinLength(trimmedEmail, TEXT_LIMITS.email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        res.status(400).json({ error: "\u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
    }
    let normalizedDob;
    if (dateOfBirth !== void 0) {
      const dobCheck = validatePastOrTodayDob(dateOfBirth);
      if (!dobCheck.valid) {
        res.status(400).json({ error: dobCheck.reason || "\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
        return;
      }
      normalizedDob = dobCheck.normalized;
    }
    let normalizedGender;
    if (gender !== void 0) {
      const genderCheck = validatePatientGender(gender);
      if (!genderCheck.valid) {
        res.status(400).json({ error: "\u0627\u0644\u062C\u0646\u0633 \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D (male / female)." });
        return;
      }
      normalizedGender = genderCheck.normalized;
    }
    const updated = await withTx(async (tx) => {
      const [existing] = await tx.select().from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!existing) return null;
      const patch = {};
      if (fullNameAr !== void 0) patch["fullNameAr"] = String(fullNameAr).trim();
      if (fullName !== void 0) patch["fullName"] = String(fullName).trim() || existing.fullNameAr;
      if (phone !== void 0) patch["phone"] = String(phone).trim();
      if (normalizedGender !== void 0) patch["gender"] = normalizedGender;
      if (normalizedDob !== void 0) patch["dateOfBirth"] = normalizedDob;
      if (address !== void 0) patch["address"] = address ? String(address).trim() : null;
      if (email !== void 0) patch["email"] = email && String(email).trim() ? String(email).trim() : null;
      if (Object.keys(patch).length === 0) {
        return existing;
      }
      const [next] = await tx.update(patients).set(patch).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).returning();
      if (normalizedDob !== void 0) {
        const findingCount = sqlite.prepare("SELECT count(*) AS cnt FROM tooth_findings WHERE clinic_id = ? AND patient_id = ?").get(clinicId, patientId);
        if (findingCount.cnt === 0) {
          await tx.update(odontograms).set({ dentitionType: getDefaultDentitionForDob(normalizedDob) }).where(and5(eq9(odontograms.clinicId, clinicId), eq9(odontograms.patientId, patientId)));
        }
      }
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PATIENT_UPDATED",
        entityType: "patient",
        entityId: patientId,
        beforeState: existing,
        afterState: next
      });
      return next;
    });
    if (!updated) {
      res.status(404).json({ error: "\u0627\u0644\u0645\u0631\u064A\u0636 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
      return;
    }
    res.json({ patient: updated });
  } catch (error) {
    console.error("Update patient failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u064A\u0636." });
  }
});
clinicalRouter.post("/patients/:id/archive", requirePermission("patients:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const { confirm, reason } = req.body;
    const result = await withTx(async (tx) => {
      const [pat] = await tx.select().from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!pat) throw new Error("NOT_FOUND:\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0631\u064A\u0636.");
      const appts = sqlite.prepare("SELECT count(*) AS cnt FROM appointments WHERE clinic_id = ? AND patient_id = ? AND status NOT IN ('cancelled', 'completed', 'no_show')").get(clinicId, patientId);
      const openInvoices = sqlite.prepare("SELECT count(*) AS cnt FROM patient_invoices WHERE clinic_id = ? AND patient_id = ? AND status NOT IN ('void', 'paid') AND CAST(balance_due AS REAL) > 0").get(clinicId, patientId);
      if (!confirm) {
        return {
          requiresConfirmation: true,
          warnings: {
            upcomingAppointments: Number(appts?.cnt || 0),
            openBalanceInvoices: Number(openInvoices?.cnt || 0)
          }
        };
      }
      const nowIso2 = (/* @__PURE__ */ new Date()).toISOString();
      const [updated] = await tx.update(patients).set({ archivedAt: nowIso2, isActive: false }).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PATIENT_ARCHIVED",
        entityType: "patient",
        entityId: patientId,
        beforeState: pat,
        afterState: updated,
        reason: reason?.trim() || "\u0623\u0631\u0634\u0641\u0629 \u0622\u0645\u0646\u0629 \u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u064A\u0636"
      });
      return { archived: true, patient: updated };
    });
    res.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Archive patient failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0623\u0631\u0634\u0641\u0629 \u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u064A\u0636." });
  }
});
clinicalRouter.get("/patients/:id", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const [patient] = await db.select().from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
    if (!patient) {
      res.status(404).json({ error: "Patient not found" });
      return;
    }
    const [history] = await db.select().from(medicalHistories).where(and5(eq9(medicalHistories.patientId, patientId), eq9(medicalHistories.clinicId, clinicId))).limit(1);
    const patientAllergies = await db.select().from(allergies).where(and5(eq9(allergies.patientId, patientId), eq9(allergies.clinicId, clinicId)));
    const medications = await db.select().from(patientMedications).where(and5(eq9(patientMedications.patientId, patientId), eq9(patientMedications.clinicId, clinicId)));
    const patientConsents = await db.select().from(consents).where(and5(eq9(consents.patientId, patientId), eq9(consents.clinicId, clinicId)));
    const patientAttachments = await db.select().from(attachments).where(and5(eq9(attachments.patientId, patientId), eq9(attachments.clinicId, clinicId)));
    const [odontogram] = await db.select().from(odontograms).where(and5(eq9(odontograms.patientId, patientId), eq9(odontograms.clinicId, clinicId))).limit(1);
    const findings = odontogram ? await db.select().from(toothFindings).where(and5(eq9(toothFindings.odontogramId, odontogram.id), eq9(toothFindings.clinicId, clinicId))) : [];
    await withTx(async (tx) => {
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PATIENT_VIEWED",
        entityType: "patient",
        entityId: patientId,
        afterState: { scope: "patient_detail" }
      });
    });
    res.json({
      patient,
      medicalHistory: history ?? null,
      allergies: patientAllergies,
      medications,
      consents: patientConsents,
      attachments: patientAttachments,
      odontogram: odontogram ?? null,
      toothFindings: findings
    });
  } catch (error) {
    logger.error("get_patient_detail_failed", error, { clinicId: req.clinicId });
    res.status(500).json({ error: "Failed to load patient profile." });
  }
});
clinicalRouter.post("/patients/:id/allergies", requirePermission("patients:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const { allergen, severity, reaction } = req.body;
    if (!allergen || !allergen.trim()) {
      res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u062D\u0633\u0627\u0633\u064A\u0629 \u0645\u0637\u0644\u0648\u0628" });
      return;
    }
    const normAllergen = allergen.trim().toLowerCase().replace(/\s+/g, " ");
    const created = await withTx(async (tx) => {
      const [patient] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!patient) throw new Error("NOT_FOUND:Patient not found");
      const existingAllergies = await tx.select().from(allergies).where(and5(eq9(allergies.patientId, patientId), eq9(allergies.clinicId, clinicId)));
      const duplicate = existingAllergies.find(
        (a) => a.allergen.trim().toLowerCase().replace(/\s+/g, " ") === normAllergen
      );
      if (duplicate) {
        throw new Error("DUPLICATE_ALLERGY:\u0639\u0630\u0631\u0627\u064B\u060C \u0647\u0630\u0647 \u0627\u0644\u062D\u0633\u0627\u0633\u064A\u0629 \u0645\u0633\u062C\u0644\u0629 \u0645\u0633\u0628\u0642\u0627\u064B \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0631\u064A\u0636.");
      }
      const [row] = await tx.insert(allergies).values({
        clinicId,
        patientId,
        allergen: allergen.trim(),
        severity: severity || "moderate",
        reaction: reaction || null
      }).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "ALLERGY_RECORDED",
        entityType: "allergy",
        entityId: row.id,
        afterState: row
      });
      return row;
    });
    res.status(201).json({ allergy: created });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    if (error instanceof Error && error.message.startsWith("DUPLICATE_ALLERGY:")) {
      res.status(409).json({ error: error.message.replace("DUPLICATE_ALLERGY:", "") });
      return;
    }
    console.error("Add allergy failed:", error);
    res.status(500).json({ error: "Failed to record allergy." });
  }
});
clinicalRouter.patch("/patients/:id/medical", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const { bloodType, chronicDiseases, diabetes, hypertension, bleedingDisorder, cardiacCondition } = req.body;
    const updated = await withTx(async (tx) => {
      const [patient] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!patient) throw new Error("NOT_FOUND:Patient not found");
      const [existing] = await tx.select().from(medicalHistories).where(and5(eq9(medicalHistories.patientId, patientId), eq9(medicalHistories.clinicId, clinicId))).limit(1);
      if (existing) {
        const [row2] = await tx.update(medicalHistories).set({
          bloodType: bloodType ?? existing.bloodType,
          chronicDiseases: chronicDiseases ?? existing.chronicDiseases,
          diabetes: diabetes ?? existing.diabetes,
          hypertension: hypertension ?? existing.hypertension,
          bleedingDisorder: bleedingDisorder ?? existing.bleedingDisorder,
          cardiacCondition: cardiacCondition ?? existing.cardiacCondition,
          updatedBy: req.clinicUser.id,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).where(and5(eq9(medicalHistories.id, existing.id), eq9(medicalHistories.clinicId, clinicId))).returning();
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "MEDICAL_HISTORY_UPDATED",
          entityType: "medical_history",
          entityId: row2.id,
          beforeState: {
            patientId,
            diabetes: existing.diabetes,
            hypertension: existing.hypertension,
            bleedingDisorder: existing.bleedingDisorder,
            cardiacCondition: existing.cardiacCondition,
            bloodType: existing.bloodType
          },
          afterState: {
            patientId,
            diabetes: row2.diabetes,
            hypertension: row2.hypertension,
            bleedingDisorder: row2.bleedingDisorder,
            cardiacCondition: row2.cardiacCondition,
            bloodType: row2.bloodType,
            chronicDiseasesChanged: chronicDiseases !== void 0 && chronicDiseases !== existing.chronicDiseases
          }
        });
        return row2;
      }
      const [row] = await tx.insert(medicalHistories).values({
        clinicId,
        patientId,
        bloodType,
        chronicDiseases,
        diabetes: Boolean(diabetes),
        hypertension: Boolean(hypertension),
        bleedingDisorder: Boolean(bleedingDisorder),
        cardiacCondition: Boolean(cardiacCondition),
        updatedBy: req.clinicUser.id
      }).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "MEDICAL_HISTORY_CREATED",
        entityType: "medical_history",
        entityId: row.id,
        afterState: {
          patientId,
          diabetes: row.diabetes,
          hypertension: row.hypertension,
          bleedingDisorder: row.bleedingDisorder,
          cardiacCondition: row.cardiacCondition,
          bloodType: row.bloodType,
          hasChronicDiseases: Boolean(chronicDiseases)
        }
      });
      return row;
    });
    res.json({ medicalHistory: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    logger.error("update_medical_history_failed", error, { clinicId: req.clinicId });
    res.status(500).json({ error: "Failed to update medical history." });
  }
});
clinicalRouter.put("/odontograms/:patientId/tooth", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.patientId);
    const { toothNumber, condition, surfaces, notes, dentitionType } = req.body;
    if (!toothNumber || !condition) {
      res.status(400).json({ error: "\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 \u0648\u0627\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u0633\u0631\u064A\u0631\u064A\u0629 \u0645\u0637\u0644\u0648\u0628\u0627\u0646." });
      return;
    }
    if (!isValidFdiTooth(toothNumber)) {
      res.status(400).json({
        error: "INVALID_TOOTH_NUMBER:\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI (\u0627\u0644\u0623\u0633\u0646\u0627\u0646 \u0627\u0644\u062F\u0627\u0626\u0645\u0629 11\u201348 \u0623\u0648 \u0627\u0644\u0644\u0628\u0646\u064A\u0629 51\u201385).",
        code: "INVALID_TOOTH_NUMBER"
      });
      return;
    }
    if (!isWithinLength(notes, TEXT_LIMITS.notes)) {
      res.status(400).json({ error: "\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0629 \u062A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647." });
      return;
    }
    const saved = await withTx(async (tx) => {
      const [patient] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!patient) throw new Error("NOT_FOUND:Patient not found");
      let [odo] = await tx.select().from(odontograms).where(and5(eq9(odontograms.patientId, patientId), eq9(odontograms.clinicId, clinicId))).limit(1);
      if (!odo) {
        [odo] = await tx.insert(odontograms).values({
          clinicId,
          patientId,
          scheme: "FDI",
          dentitionType: dentitionType || "permanent"
        }).returning();
      }
      const [existing] = await tx.select().from(toothFindings).where(
        and5(
          eq9(toothFindings.odontogramId, odo.id),
          eq9(toothFindings.toothNumber, toothNumber),
          eq9(toothFindings.clinicId, clinicId)
        )
      ).limit(1);
      let row;
      if (existing) {
        [row] = await tx.update(toothFindings).set({
          condition,
          surfaces: surfaces ?? [],
          notes: notes ?? null,
          recordedBy: req.clinicUser.id,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).where(and5(eq9(toothFindings.id, existing.id), eq9(toothFindings.clinicId, clinicId))).returning();
      } else {
        [row] = await tx.insert(toothFindings).values({
          clinicId,
          odontogramId: odo.id,
          patientId,
          toothNumber,
          condition,
          surfaces: surfaces ?? [],
          notes: notes ?? null,
          recordedBy: req.clinicUser.id
        }).returning();
      }
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "ODONTOGRAM_TOOTH_UPDATED",
        entityType: "tooth_finding",
        entityId: row.id,
        beforeState: existing ?? null,
        afterState: row
      });
      return row;
    });
    res.json({ finding: saved });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Update odontogram failed:", error);
    res.status(500).json({ error: "Failed to update tooth finding." });
  }
});
clinicalRouter.get("/appointments", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const rows = await db.select().from(appointments).where(eq9(appointments.clinicId, clinicId)).orderBy(asc4(appointments.startTime));
    res.json({ appointments: rows });
  } catch (error) {
    console.error("Fetch appointments failed:", error);
    res.status(500).json({ error: "Failed to load appointments." });
  }
});
clinicalRouter.post("/appointments", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const {
      branchId,
      patientId,
      dentistId,
      chairId,
      startTime,
      endTime,
      reason,
      notes,
      localDayOfWeek,
      localStartHHMM,
      localEndHHMM
    } = req.body;
    const optionalKey = getOptionalIdempotencyKey(req.header("Idempotency-Key"));
    const allowPast = Boolean(req.body.allowPast);
    if (!patientId || !dentistId || !chairId || !startTime || !endTime || !reason?.trim()) {
      res.status(400).json({ error: "\u062C\u0645\u064A\u0639 \u062D\u0642\u0648\u0644 \u0627\u0644\u0645\u0648\u0639\u062F \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629 \u064A\u062C\u0628 \u062A\u0639\u0628\u0626\u062A\u0647\u0627." });
      return;
    }
    if (!isWithinLength(reason, TEXT_LIMITS.reason) || !isWithinLength(notes, TEXT_LIMITS.notes)) {
      res.status(400).json({ error: "\u0623\u062D\u062F \u0627\u0644\u062D\u0642\u0648\u0644 \u0627\u0644\u0646\u0635\u064A\u0629 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0637\u0648\u0644 \u0627\u0644\u0645\u0633\u0645\u0648\u062D." });
      return;
    }
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      res.status(400).json({ error: "\u0646\u0637\u0627\u0642 \u0648\u0642\u062A \u0627\u0644\u0645\u0648\u0639\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
      return;
    }
    const durationMin = (end.getTime() - start.getTime()) / 6e4;
    if (durationMin < 15) {
      res.status(400).json({ error: "\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u0645\u062F\u0629 \u0627\u0644\u0645\u0648\u0639\u062F \u0647\u0648 15 \u062F\u0642\u064A\u0642\u0629." });
      return;
    }
    if (!allowPast && isPastDateTime(start, 10)) {
      res.status(409).json({
        error: "PAST_APPOINTMENT:\u0648\u0642\u062A \u0627\u0644\u0645\u0648\u0639\u062F \u0641\u064A \u0627\u0644\u0645\u0627\u0636\u064A. \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u0623\u0643\u064A\u062F \u0625\u0630\u0627 \u0643\u0646\u062A \u062A\u0631\u063A\u0628 \u0641\u064A \u062A\u0633\u062C\u064A\u0644 \u0645\u0648\u0639\u062F \u0633\u0627\u0628\u0642.",
        code: "PAST_APPOINTMENT"
      });
      return;
    }
    const endpoint = "/api/v1/appointments";
    const requestHash = hashClinicalRequest(endpoint, { patientId, dentistId, chairId, startTime: start.toISOString(), endTime: end.toISOString(), reason: reason.trim() });
    const effectiveBranchId = branchId || req.clinicUser.branchId;
    const checkDay = localDayOfWeek !== void 0 ? Number(localDayOfWeek) : start.getUTCDay();
    const checkStartHHMM = localStartHHMM || start.toISOString().slice(11, 16);
    const checkEndHHMM = localEndHHMM || end.toISOString().slice(11, 16);
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await checkClinicalIdempotency(tx, clinicId, optionalKey, endpoint, requestHash);
        if (replay) return replay;
      }
      const [br] = await tx.select({ id: branches.id }).from(branches).where(and5(eq9(branches.id, effectiveBranchId), eq9(branches.clinicId, clinicId))).limit(1);
      if (!br) throw new Error("NOT_FOUND:Branch not found");
      const [pat] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!pat) throw new Error("NOT_FOUND:Patient not found");
      const [dent] = await tx.select({ id: users.id }).from(users).where(and5(eq9(users.id, dentistId), eq9(users.clinicId, clinicId))).limit(1);
      if (!dent) throw new Error("NOT_FOUND:Dentist not found");
      const [ch] = await tx.select({ id: chairs.id }).from(chairs).where(and5(eq9(chairs.id, chairId), eq9(chairs.clinicId, clinicId))).limit(1);
      if (!ch) throw new Error("NOT_FOUND:Chair not found");
      const [wh] = await tx.select().from(workingHours).where(
        and5(
          eq9(workingHours.clinicId, clinicId),
          eq9(workingHours.branchId, effectiveBranchId),
          eq9(workingHours.dayOfWeek, checkDay)
        )
      ).limit(1);
      if (wh) {
        if (wh.isClosed) {
          throw new Error("CONFLICT:\u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0645\u063A\u0644\u0642\u0629 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u064A\u0648\u0645 \u0648\u0641\u0642 \u062C\u062F\u0648\u0644 \u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0639\u0645\u0644 \u0627\u0644\u0645\u0639\u062A\u0645\u062F");
        }
        if (checkStartHHMM < wh.openTime || checkEndHHMM > wh.closeTime) {
          throw new Error(`CONFLICT:\u0648\u0642\u062A \u0627\u0644\u0645\u0648\u0639\u062F \u062E\u0627\u0631\u062C \u0633\u0627\u0639\u0627\u062A \u0639\u0645\u0644 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 (${wh.openTime} - ${wh.closeTime})`);
        }
      }
      const conflicts = sqlite.prepare(
        `SELECT id, dentist_id, chair_id, start_time, end_time
           FROM appointments
           WHERE clinic_id = ?
             AND status NOT IN ('cancelled', 'no_show')
             AND start_time < ?
             AND end_time > ?
             AND (dentist_id = ? OR chair_id = ?)`
      ).all(clinicId, end.toISOString(), start.toISOString(), dentistId, chairId);
      if (conflicts.length > 0) {
        const conflict = conflicts[0];
        const reasonMsg = conflict.dentist_id === dentistId ? "\u062A\u0639\u0627\u0631\u0636 \u0641\u064A \u062C\u062F\u0648\u0644 \u0627\u0644\u0637\u0628\u064A\u0628: \u064A\u0648\u062C\u062F \u0645\u0648\u0639\u062F \u0622\u062E\u0631 \u0644\u0644\u0637\u0628\u064A\u0628 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u062A\u0648\u0642\u064A\u062A" : "\u062A\u0639\u0627\u0631\u0636 \u0641\u064A \u0627\u0644\u0643\u0631\u0633\u064A \u0627\u0644\u0633\u0646\u064A: \u0627\u0644\u0643\u0631\u0633\u064A \u0645\u062D\u062C\u0648\u0632 \u0644\u0645\u0648\u0639\u062F \u0622\u062E\u0631 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u062A\u0648\u0642\u064A\u062A";
        throw new Error(`CONFLICT:${reasonMsg}`);
      }
      const [appt] = await tx.insert(appointments).values({
        clinicId,
        branchId: branchId || req.clinicUser.branchId,
        patientId,
        dentistId,
        chairId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        status: "scheduled",
        reason,
        notes: notes || null,
        createdBy: req.clinicUser.id
      }).returning();
      await tx.insert(appointmentStatusHistory).values({
        clinicId,
        appointmentId: appt.id,
        fromStatus: null,
        toStatus: "scheduled",
        changedBy: req.clinicUser.id
      });
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "APPOINTMENT_BOOKED",
        entityType: "appointment",
        entityId: appt.id,
        afterState: appt
      });
      await scheduleAppointmentReminders(tx, {
        clinicId,
        appointmentId: appt.id,
        patientId,
        startTime: start
      });
      const body = { appointment: appt };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body
        });
      }
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace("NOT_FOUND:", "")) });
      return;
    }
    if (error instanceof Error && error.message.startsWith("CONFLICT:")) {
      res.status(409).json({ error: stripInternalUuids(error.message.replace("CONFLICT:", "")) });
      return;
    }
    if (error instanceof Error && error.message.startsWith("IDEMPOTENCY_CONFLICT:")) {
      res.status(409).json({ error: error.message.replace("IDEMPOTENCY_CONFLICT:", "") });
      return;
    }
    console.error("Create appointment failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u062C\u0632 \u0627\u0644\u0645\u0648\u0639\u062F." });
  }
});
clinicalRouter.patch("/appointments/:id/status", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const apptId = String(req.params.id);
    const { status, reason } = req.body;
    const updated = await withTx(async (tx) => {
      const [existing] = await tx.select().from(appointments).where(and5(eq9(appointments.id, apptId), eq9(appointments.clinicId, clinicId))).limit(1);
      if (!existing) {
        throw new Error("NOT_FOUND:Appointment not found");
      }
      const [row] = await tx.update(appointments).set({ status }).where(and5(eq9(appointments.id, apptId), eq9(appointments.clinicId, clinicId))).returning();
      await tx.insert(appointmentStatusHistory).values({
        clinicId,
        appointmentId: apptId,
        fromStatus: existing.status,
        toStatus: status,
        changedBy: req.clinicUser.id,
        reason: reason || null
      });
      if (status === "cancelled" || status === "no_show" || status === "completed") {
        await cancelPendingAppointmentReminders(tx, {
          clinicId,
          appointmentId: apptId,
          reason: `Appointment transitioned to ${status}`
        });
      }
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "APPOINTMENT_STATUS_UPDATED",
        entityType: "appointment",
        entityId: apptId,
        beforeState: { status: existing.status },
        afterState: { status, patientId: existing.patientId },
        reason: reason || void 0
      });
      return row;
    });
    res.json({ appointment: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    logger.error("update_appointment_status_failed", error, { clinicId: req.clinicId });
    res.status(500).json({ error: "Failed to update appointment status." });
  }
});
clinicalRouter.post(
  "/appointments/:id/convert-encounter",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const apptId = String(req.params.id);
      const [appt] = await db.select().from(appointments).where(and5(eq9(appointments.id, apptId), eq9(appointments.clinicId, clinicId))).limit(1);
      if (!appt) {
        res.status(404).json({ error: "Appointment not found" });
        return;
      }
      if (appt.encounterId) {
        const [existingEnc] = await db.select().from(encounters).where(eq9(encounters.id, appt.encounterId)).limit(1);
        res.json({ encounter: existingEnc, alreadyExisted: true });
        return;
      }
      const encounter = await withTx(async (tx) => {
        const [enc] = await tx.insert(encounters).values({
          clinicId,
          branchId: appt.branchId,
          patientId: appt.patientId,
          appointmentId: appt.id,
          dentistId: appt.dentistId,
          chairId: appt.chairId,
          status: "open",
          chiefComplaint: appt.reason
        }).returning();
        await tx.update(appointments).set({ encounterId: enc.id, status: "in_chair" }).where(eq9(appointments.id, appt.id));
        await tx.insert(appointmentStatusHistory).values({
          clinicId,
          appointmentId: appt.id,
          fromStatus: appt.status,
          toStatus: "in_chair",
          changedBy: req.clinicUser.id,
          reason: "Converted to clinical encounter"
        });
        return enc;
      });
      res.status(201).json({ encounter });
    } catch (error) {
      console.error("Convert to encounter failed:", error);
      res.status(500).json({ error: "Failed to convert appointment to encounter." });
    }
  }
);
clinicalRouter.get("/encounters", requirePermission("clinical:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const encList = await db.select().from(encounters).where(eq9(encounters.clinicId, clinicId)).orderBy(desc6(encounters.startedAt));
    const notes = await db.select().from(clinicalNotes).where(eq9(clinicalNotes.clinicId, clinicId));
    const dx = await db.select().from(diagnoses).where(eq9(diagnoses.clinicId, clinicId));
    res.json({
      encounters: encList.map((e) => ({
        ...e,
        notes: notes.filter((n) => n.encounterId === e.id),
        diagnoses: dx.filter((d) => d.encounterId === e.id)
      }))
    });
  } catch (error) {
    console.error("Load encounters failed:", error);
    res.status(500).json({ error: "Failed to load clinical encounters." });
  }
});
clinicalRouter.post("/encounters", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { patientId, dentistId, chairId, chiefComplaint, examinationFindings, branchId } = req.body;
    if (!patientId) {
      res.status(400).json({ error: "patientId is required" });
      return;
    }
    const effectiveBranchId = branchId || req.clinicUser.branchId;
    const effectiveDentistId = dentistId || req.clinicUser.id;
    const enc = await withTx(async (tx) => {
      const [pat] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!pat) throw new Error("NOT_FOUND:Patient not found");
      const [br] = await tx.select({ id: branches.id }).from(branches).where(and5(eq9(branches.id, effectiveBranchId), eq9(branches.clinicId, clinicId))).limit(1);
      if (!br) throw new Error("NOT_FOUND:Branch not found");
      const [dent] = await tx.select({ id: users.id }).from(users).where(and5(eq9(users.id, effectiveDentistId), eq9(users.clinicId, clinicId))).limit(1);
      if (!dent) throw new Error("NOT_FOUND:Dentist not found");
      if (chairId) {
        const [ch] = await tx.select({ id: chairs.id }).from(chairs).where(and5(eq9(chairs.id, chairId), eq9(chairs.clinicId, clinicId))).limit(1);
        if (!ch) throw new Error("NOT_FOUND:Chair not found");
      }
      const [created] = await tx.insert(encounters).values({
        clinicId,
        branchId: effectiveBranchId,
        patientId,
        dentistId: effectiveDentistId,
        chairId: chairId || null,
        status: "open",
        chiefComplaint: chiefComplaint || null,
        examinationFindings: examinationFindings || null
      }).returning();
      return created;
    });
    res.status(201).json({ encounter: enc });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Create encounter failed:", error);
    res.status(500).json({ error: "Failed to create encounter." });
  }
});
clinicalRouter.post("/encounters/:id/notes", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const encounterId = String(req.params.id);
    const { content, approveNow, existingNoteId, changeReason } = req.body;
    if (!content?.trim()) {
      res.status(400).json({ error: "Note content is required" });
      return;
    }
    const [enc] = await db.select().from(encounters).where(and5(eq9(encounters.id, encounterId), eq9(encounters.clinicId, clinicId))).limit(1);
    if (!enc) {
      res.status(404).json({ error: "Encounter not found" });
      return;
    }
    const note = await withTx(async (tx) => {
      if (existingNoteId) {
        const [prev] = await tx.select().from(clinicalNotes).where(
          and5(
            eq9(clinicalNotes.id, existingNoteId),
            eq9(clinicalNotes.clinicId, clinicId),
            eq9(clinicalNotes.encounterId, encounterId)
          )
        ).limit(1);
        if (!prev) throw new Error("NOT_FOUND:Note not found");
        const nextVer = prev.currentVersion + 1;
        const newStatus = prev.status === "approved" || prev.status === "amended" ? "amended" : approveNow ? "approved" : "draft";
        const [updated] = await tx.update(clinicalNotes).set({
          content,
          currentVersion: nextVer,
          status: newStatus,
          approvedAt: newStatus === "approved" || newStatus === "amended" ? (/* @__PURE__ */ new Date()).toISOString() : null
        }).where(eq9(clinicalNotes.id, existingNoteId)).returning();
        await tx.insert(clinicalNoteVersions).values({
          clinicId,
          clinicalNoteId: updated.id,
          versionNumber: nextVer,
          content,
          authorId: req.clinicUser.id,
          changeReason: changeReason || (prev.status === "approved" ? "Addendum to approved clinical note" : "Draft revision")
        });
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "CLINICAL_NOTE_UPDATED",
          entityType: "clinical_note",
          entityId: updated.id,
          beforeState: { status: prev.status, version: prev.currentVersion },
          afterState: {
            encounterId,
            patientId: enc.patientId,
            status: newStatus,
            version: nextVer
          },
          reason: changeReason || void 0
        });
        return updated;
      }
      const [created] = await tx.insert(clinicalNotes).values({
        clinicId,
        encounterId,
        patientId: enc.patientId,
        authorId: req.clinicUser.id,
        status: approveNow ? "approved" : "draft",
        currentVersion: 1,
        content,
        approvedAt: approveNow ? (/* @__PURE__ */ new Date()).toISOString() : null
      }).returning();
      await tx.insert(clinicalNoteVersions).values({
        clinicId,
        clinicalNoteId: created.id,
        versionNumber: 1,
        content,
        authorId: req.clinicUser.id,
        changeReason: approveNow ? "Initial approved note" : "Initial draft"
      });
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CLINICAL_NOTE_CREATED",
        entityType: "clinical_note",
        entityId: created.id,
        afterState: {
          encounterId,
          patientId: enc.patientId,
          status: created.status,
          version: 1
        }
      });
      return created;
    });
    res.status(201).json({ note });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    logger.error("save_clinical_note_failed", error, { clinicId: req.clinicId });
    res.status(500).json({ error: "Failed to save clinical note." });
  }
});
clinicalRouter.get("/procedure-templates", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const templates = await db.select().from(procedureTemplates).where(eq9(procedureTemplates.clinicId, clinicId));
    const versions = await db.select().from(procedureTemplateVersions).where(eq9(procedureTemplateVersions.clinicId, clinicId)).orderBy(desc6(procedureTemplateVersions.versionNumber));
    res.json({
      templates: templates.map((t) => ({
        ...t,
        latestVersion: versions.find((v) => v.templateId === t.id && v.versionNumber === t.currentVersionNumber) ?? versions.find((v) => v.templateId === t.id),
        versions: versions.filter((v) => v.templateId === t.id)
      }))
    });
  } catch (error) {
    console.error("Fetch procedure templates failed:", error);
    res.status(500).json({ error: "Failed to load procedure templates." });
  }
});
clinicalRouter.post(
  "/procedure-templates",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const {
        code,
        name,
        nameAr,
        category,
        defaultPrice,
        currencyCode,
        estimatedMinutes,
        estimatedLaborCost,
        estimatedExternalCost,
        estimatedOverheadCost,
        materialsSpec
      } = req.body;
      if (!code?.trim() || !nameAr?.trim() || !isNonNegativeDecimalString(defaultPrice, true)) {
        res.status(400).json({ error: "NEGATIVE_AMOUNT:\u0627\u0644\u0631\u0645\u0632 \u0648\u0627\u0644\u0627\u0633\u0645 \u0648\u0633\u0639\u0631 \u063A\u064A\u0631 \u0633\u0627\u0644\u0628 \u0645\u0637\u0644\u0648\u0628\u0629." });
        return;
      }
      if (estimatedLaborCost !== void 0 && !isNonNegativeDecimalString(estimatedLaborCost, true) || estimatedExternalCost !== void 0 && !isNonNegativeDecimalString(estimatedExternalCost, true) || estimatedOverheadCost !== void 0 && !isNonNegativeDecimalString(estimatedOverheadCost, true)) {
        res.status(400).json({ error: "NEGATIVE_AMOUNT:\u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u0642\u0627\u0644\u0628 \u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0642\u064A\u0645\u0627\u064B \u0645\u0648\u062C\u0628\u0629 \u0623\u0648 \u0635\u0641\u0631\u0627\u064B." });
        return;
      }
      const created = await withTx(async (tx) => {
        for (const spec of materialsSpec ?? []) {
          const [mat] = await tx.select({ id: materials.id }).from(materials).where(and5(eq9(materials.id, spec.materialId), eq9(materials.clinicId, clinicId))).limit(1);
          if (!mat) throw new Error("NOT_FOUND:Material not found");
        }
        const [tpl] = await tx.insert(procedureTemplates).values({
          clinicId,
          code: code.trim(),
          name: (name || nameAr).trim(),
          nameAr: nameAr.trim(),
          category: category || "restorative",
          defaultPrice,
          currencyCode: currencyCode || "USD",
          currentVersionNumber: 1
        }).returning();
        const [ver] = await tx.insert(procedureTemplateVersions).values({
          clinicId,
          templateId: tpl.id,
          versionNumber: 1,
          name: tpl.name,
          nameAr: tpl.nameAr,
          estimatedMinutes: Number(estimatedMinutes) || 30,
          defaultPrice,
          currencyCode: tpl.currencyCode,
          estimatedLaborCost: estimatedLaborCost || "0.0000",
          estimatedExternalCost: estimatedExternalCost || "0.0000",
          estimatedOverheadCost: estimatedOverheadCost || "0.0000",
          materialsSpec: materialsSpec ?? []
        }).returning();
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "PROCEDURE_TEMPLATE_CREATED",
          entityType: "procedure_template",
          entityId: tpl.id,
          afterState: { template: tpl, version: ver }
        });
        return { ...tpl, latestVersion: ver, versions: [ver] };
      });
      res.status(201).json({ template: created });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Create procedure template failed:", error);
      res.status(500).json({ error: "Failed to create procedure template." });
    }
  }
);
clinicalRouter.post(
  "/procedure-templates/:id/versions",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const templateId = String(req.params.id);
      const { defaultPrice, estimatedMinutes, estimatedLaborCost, estimatedExternalCost, estimatedOverheadCost, materialsSpec } = req.body;
      const [tpl] = await db.select().from(procedureTemplates).where(and5(eq9(procedureTemplates.id, templateId), eq9(procedureTemplates.clinicId, clinicId))).limit(1);
      if (!tpl) {
        res.status(404).json({ error: "Template not found" });
        return;
      }
      const newVer = await withTx(async (tx) => {
        for (const spec of materialsSpec ?? []) {
          const [mat] = await tx.select({ id: materials.id }).from(materials).where(and5(eq9(materials.id, spec.materialId), eq9(materials.clinicId, clinicId))).limit(1);
          if (!mat) throw new Error("NOT_FOUND:Material not found");
        }
        const nextNum = tpl.currentVersionNumber + 1;
        const [ver] = await tx.insert(procedureTemplateVersions).values({
          clinicId,
          templateId,
          versionNumber: nextNum,
          name: tpl.name,
          nameAr: tpl.nameAr,
          estimatedMinutes: Number(estimatedMinutes) || 30,
          defaultPrice: defaultPrice || tpl.defaultPrice,
          currencyCode: tpl.currencyCode,
          estimatedLaborCost: estimatedLaborCost || "10.0000",
          estimatedExternalCost: estimatedExternalCost || "0.0000",
          estimatedOverheadCost: estimatedOverheadCost || "3.0000",
          materialsSpec: materialsSpec ?? []
        }).returning();
        await tx.update(procedureTemplates).set({ currentVersionNumber: nextNum, defaultPrice: defaultPrice || tpl.defaultPrice }).where(eq9(procedureTemplates.id, templateId));
        return ver;
      });
      res.status(201).json({ version: newVer });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Create template version failed:", error);
      res.status(500).json({ error: "Failed to create template version." });
    }
  }
);
clinicalRouter.put(
  "/procedure-templates/:id/bom",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const templateId = String(req.params.id);
      const { materialsSpec } = req.body;
      if (!Array.isArray(materialsSpec)) {
        res.status(400).json({ error: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u0648\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629." });
        return;
      }
      for (const spec of materialsSpec) {
        if (!spec.materialId || !spec.quantityBase || !isNonNegativeDecimalString(spec.quantityBase, false)) {
          res.status(400).json({
            error: "INVALID_BOM_ITEM:\u064A\u062C\u0628 \u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0627\u062F\u0629 \u0635\u0627\u0644\u062D\u0629 \u0648\u0643\u0645\u064A\u0629 \u0645\u0648\u062C\u0628\u0629 \u0644\u0643\u0644 \u0628\u0646\u062F."
          });
          return;
        }
      }
      const updated = await withTx(async (tx) => {
        const [tpl] = await tx.select().from(procedureTemplates).where(and5(eq9(procedureTemplates.id, templateId), eq9(procedureTemplates.clinicId, clinicId))).limit(1);
        if (!tpl) throw new Error("NOT_FOUND:\u0642\u0627\u0644\u0628 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.");
        const normalizedSpec = [];
        for (const spec of materialsSpec) {
          const [mat] = await tx.select({ id: materials.id, baseUnitCode: materials.baseUnitCode }).from(materials).where(and5(eq9(materials.id, spec.materialId), eq9(materials.clinicId, clinicId))).limit(1);
          if (!mat) throw new Error("NOT_FOUND:\u0625\u062D\u062F\u0649 \u0627\u0644\u0645\u0648\u0627\u062F \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u064A \u0645\u062E\u0632\u0648\u0646 \u0627\u0644\u0639\u064A\u0627\u062F\u0629.");
          normalizedSpec.push({
            materialId: mat.id,
            quantityBase: spec.quantityBase,
            unitCode: mat.baseUnitCode
          });
        }
        const [ver] = await tx.select().from(procedureTemplateVersions).where(
          and5(
            eq9(procedureTemplateVersions.templateId, tpl.id),
            eq9(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber),
            eq9(procedureTemplateVersions.clinicId, clinicId)
          )
        ).limit(1);
        if (!ver) throw new Error("NOT_FOUND:\u0625\u0635\u062F\u0627\u0631 \u0642\u0627\u0644\u0628 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.");
        const [savedVer] = await tx.update(procedureTemplateVersions).set({ materialsSpec: normalizedSpec }).where(eq9(procedureTemplateVersions.id, ver.id)).returning();
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "TEMPLATE_BOM_UPDATED",
          entityType: "procedure_template",
          entityId: tpl.id,
          afterState: { versionNumber: savedVer.versionNumber, materialsCount: materialsSpec.length }
        });
        return { template: tpl, version: savedVer };
      });
      res.json(updated);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Update template BOM failed:", error);
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u0648\u0627\u062F \u0627\u0644\u0645\u0631\u062A\u0628\u0637\u0629 \u0628\u0627\u0644\u0625\u062C\u0631\u0627\u0621." });
    }
  }
);
clinicalRouter.get("/treatment-plans", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const plans = await db.select().from(treatmentPlans).where(eq9(treatmentPlans.clinicId, clinicId)).orderBy(desc6(treatmentPlans.createdAt));
    const items = await db.select().from(treatmentPlanItems).where(eq9(treatmentPlanItems.clinicId, clinicId));
    res.json({
      plans: plans.map((p) => ({
        ...p,
        items: items.filter((i) => i.planId === p.id)
      }))
    });
  } catch (error) {
    console.error("Load treatment plans failed:", error);
    res.status(500).json({ error: "Failed to load treatment plans." });
  }
});
clinicalRouter.post("/treatment-plans", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { patientId, dentistId, title, items } = req.body;
    if (!patientId || !title) {
      res.status(400).json({ error: "\u0627\u0644\u0645\u0631\u064A\u0636 \u0648\u0639\u0646\u0648\u0627\u0646 \u062E\u0637\u0629 \u0627\u0644\u0639\u0644\u0627\u062C \u0645\u0637\u0644\u0648\u0628\u0627\u0646." });
      return;
    }
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item.toothNumber && item.toothNumber.trim() !== "" && !isValidFdiTooth(item.toothNumber)) {
          res.status(400).json({
            error: "INVALID_TOOTH_NUMBER:\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI (\u0627\u0644\u0623\u0633\u0646\u0627\u0646 \u0627\u0644\u062F\u0627\u0626\u0645\u0629 11\u201348 \u0648\u0627\u0644\u0644\u0628\u0646\u064A\u0629 51\u201385 \u0636\u0645\u0646 \u0627\u0644\u0646\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0635\u0627\u0644\u062D\u0629 \u0641\u0642\u0637).",
            code: "INVALID_TOOTH_NUMBER"
          });
          return;
        }
      }
    }
    const effectiveDentistId = dentistId || req.clinicUser.id;
    const plan = await withTx(async (tx) => {
      const [pat] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!pat) throw new Error("NOT_FOUND:Patient not found");
      const [dent] = await tx.select({ id: users.id }).from(users).where(and5(eq9(users.id, effectiveDentistId), eq9(users.clinicId, clinicId))).limit(1);
      if (!dent) throw new Error("NOT_FOUND:Dentist not found");
      const [createdPlan] = await tx.insert(treatmentPlans).values({
        clinicId,
        patientId,
        dentistId: effectiveDentistId,
        title,
        status: "proposed"
      }).returning();
      if (items && items.length > 0) {
        for (const item of items) {
          const [tpl] = await tx.select().from(procedureTemplates).where(and5(eq9(procedureTemplates.id, item.templateId), eq9(procedureTemplates.clinicId, clinicId))).limit(1);
          if (!tpl) throw new Error("NOT_FOUND:Procedure template not found");
          const [ver] = await tx.select().from(procedureTemplateVersions).where(
            and5(
              eq9(procedureTemplateVersions.templateId, tpl.id),
              eq9(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber)
            )
          ).limit(1);
          if (!ver) continue;
          const qty = item.quantity || "1.0000";
          const estCost = sumDec([ver.estimatedLaborCost, ver.estimatedExternalCost, ver.estimatedOverheadCost], 4);
          await tx.insert(treatmentPlanItems).values({
            clinicId,
            planId: createdPlan.id,
            templateId: tpl.id,
            templateVersionId: ver.id,
            toothNumber: item.toothNumber || null,
            quantity: qty,
            estimatedUnitPrice: ver.defaultPrice,
            estimatedCost: mulDec(estCost, qty, 4),
            currencyCode: ver.currencyCode,
            status: "planned",
            notes: item.notes || null
          });
        }
      }
      return createdPlan;
    });
    res.status(201).json({ plan });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Create treatment plan failed:", error);
    res.status(500).json({ error: "Failed to create treatment plan." });
  }
});
clinicalRouter.get("/executions", requirePermission("clinical:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const execs = await db.select().from(procedureExecutions).where(eq9(procedureExecutions.clinicId, clinicId)).orderBy(desc6(procedureExecutions.createdAt));
    const snapshots = await db.select().from(costSnapshots).where(eq9(costSnapshots.clinicId, clinicId));
    const consumptions = await db.select().from(materialConsumptions).where(eq9(materialConsumptions.clinicId, clinicId));
    const staffTimes = await db.select().from(executionStaffTimes).where(eq9(executionStaffTimes.clinicId, clinicId));
    res.json({
      executions: execs.map((e) => ({
        ...e,
        costSnapshot: snapshots.find((s) => s.executionId === e.id) ?? null,
        consumptions: consumptions.filter((c) => c.executionId === e.id),
        staffTimes: staffTimes.filter((s) => s.executionId === e.id)
      }))
    });
  } catch (error) {
    console.error("Fetch executions failed:", error);
    res.status(500).json({ error: "Failed to load procedure executions." });
  }
});
clinicalRouter.post("/executions", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const {
      encounterId,
      patientId,
      planItemId,
      templateId,
      dentistId,
      chairId,
      toothNumber,
      durationMinutes,
      agreedPrice,
      currencyCode,
      externalLabCost,
      notes
    } = req.body;
    if (!encounterId || !patientId || !templateId) {
      res.status(400).json({ error: "\u0627\u0644\u0632\u064A\u0627\u0631\u0629 \u0648\u0627\u0644\u0645\u0631\u064A\u0636 \u0648\u0642\u0627\u0644\u0628 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0645\u0637\u0644\u0648\u0628\u0629." });
      return;
    }
    if (toothNumber && !isValidFdiTooth(toothNumber)) {
      res.status(400).json({
        error: "INVALID_TOOTH_NUMBER:\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI (11\u201348 \u0623\u0648 51\u201385).",
        code: "INVALID_TOOTH_NUMBER"
      });
      return;
    }
    if (agreedPrice !== void 0 && agreedPrice !== "" && !isNonNegativeDecimalString(agreedPrice, true)) {
      res.status(400).json({ error: "NEGATIVE_AMOUNT:\u0644\u0627 \u064A\u064F\u0633\u0645\u062D \u0628\u0633\u0639\u0631 \u0625\u062C\u0631\u0627\u0621 \u0633\u0627\u0644\u0628 \u062D\u062A\u0649 \u0641\u064A \u0627\u0644\u0645\u0633\u0648\u062F\u0629." });
      return;
    }
    if (externalLabCost !== void 0 && externalLabCost !== "" && !isNonNegativeDecimalString(externalLabCost, true)) {
      res.status(400).json({ error: "NEGATIVE_AMOUNT:\u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u0645\u062E\u0628\u0631 \u0627\u0644\u062E\u0627\u0631\u062C\u064A \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0633\u0627\u0644\u0628\u0629." });
      return;
    }
    const [tpl] = await db.select().from(procedureTemplates).where(and5(eq9(procedureTemplates.id, templateId), eq9(procedureTemplates.clinicId, clinicId))).limit(1);
    if (!tpl) {
      res.status(404).json({ error: "\u0642\u0627\u0644\u0628 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
      return;
    }
    const [ver] = await db.select().from(procedureTemplateVersions).where(
      and5(
        eq9(procedureTemplateVersions.templateId, tpl.id),
        eq9(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber)
      )
    ).limit(1);
    if (!ver) {
      res.status(404).json({ error: "\u0625\u0635\u062F\u0627\u0631 \u0642\u0627\u0644\u0628 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
      return;
    }
    const execCurrency = currencyCode || tpl.currencyCode || "USD";
    const price = agreedPrice || ver.defaultPrice;
    const effectiveDentistId = dentistId || req.clinicUser.id;
    const effectiveBranchId = req.clinicUser.branchId;
    const optionalKey = getOptionalIdempotencyKey(req.header("Idempotency-Key"));
    const endpoint = "/api/v1/executions";
    const requestHash = hashClinicalRequest(endpoint, {
      encounterId,
      patientId,
      templateId,
      toothNumber: toothNumber || null,
      agreedPrice: price
    });
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await checkClinicalIdempotency(tx, clinicId, optionalKey, endpoint, requestHash);
        if (replay) return replay;
      }
      const [pat] = await tx.select({ id: patients.id }).from(patients).where(and5(eq9(patients.id, patientId), eq9(patients.clinicId, clinicId))).limit(1);
      if (!pat) throw new Error("NOT_FOUND:Patient not found");
      const [enc] = await tx.select({ id: encounters.id, patientId: encounters.patientId, branchId: encounters.branchId }).from(encounters).where(and5(eq9(encounters.id, encounterId), eq9(encounters.clinicId, clinicId))).limit(1);
      if (!enc || enc.patientId !== patientId) {
        throw new Error("NOT_FOUND:Encounter not found for this patient");
      }
      if (planItemId) {
        const [pItem] = await tx.select({ id: treatmentPlanItems.id, planId: treatmentPlanItems.planId }).from(treatmentPlanItems).where(and5(eq9(treatmentPlanItems.id, planItemId), eq9(treatmentPlanItems.clinicId, clinicId))).limit(1);
        if (!pItem) throw new Error("NOT_FOUND:Treatment plan item not found");
        const [parentPlan] = await tx.select({ id: treatmentPlans.id, patientId: treatmentPlans.patientId }).from(treatmentPlans).where(and5(eq9(treatmentPlans.id, pItem.planId), eq9(treatmentPlans.clinicId, clinicId))).limit(1);
        if (!parentPlan || parentPlan.patientId !== patientId) {
          throw new Error("NOT_FOUND:Treatment plan item does not belong to this patient");
        }
      }
      const [dent] = await tx.select({ id: users.id }).from(users).where(and5(eq9(users.id, effectiveDentistId), eq9(users.clinicId, clinicId))).limit(1);
      if (!dent) throw new Error("NOT_FOUND:Dentist not found");
      if (chairId) {
        const [ch] = await tx.select({ id: chairs.id }).from(chairs).where(and5(eq9(chairs.id, chairId), eq9(chairs.clinicId, clinicId))).limit(1);
        if (!ch) throw new Error("NOT_FOUND:Chair not found");
      }
      const fx = await captureFxSnapshot(tx, clinicId, execCurrency, "USD");
      if (!fx) {
        throw new Error(`MISSING_FX: \u0644\u0627 \u064A\u0648\u062C\u062F \u0633\u0639\u0631 \u0635\u0631\u0641 \u0646\u0634\u0637 \u0645\u0646 ${execCurrency} \u0625\u0644\u0649 USD`);
      }
      const normalizedPrice = normalizeCurrencyDb(price, execCurrency);
      const normalizedExternalLab = normalizeCurrencyDb(externalLabCost || "0", "USD");
      const reportingPrice = convertAmountWithFx(normalizedPrice, fx, "USD", true);
      const [exec] = await tx.insert(procedureExecutions).values({
        clinicId,
        branchId: enc.branchId || effectiveBranchId,
        encounterId,
        patientId,
        planItemId: planItemId || null,
        templateId: tpl.id,
        templateVersionId: ver.id,
        dentistId: effectiveDentistId,
        chairId: chairId || null,
        toothNumber: toothNumber || null,
        status: "draft",
        durationMinutes: Number(durationMinutes) || ver.estimatedMinutes,
        agreedPrice: normalizedPrice,
        currencyCode: execCurrency,
        fxSnapshotId: fx.snapshotId,
        reportingPrice,
        externalLabCost: normalizedExternalLab,
        notes: notes || null
      }).returning();
      const body = { execution: exec };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body
        });
      }
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace("NOT_FOUND:", "")) });
      return;
    }
    if (error instanceof Error && error.message.startsWith("IDEMPOTENCY_CONFLICT:")) {
      res.status(409).json({ error: error.message.replace("IDEMPOTENCY_CONFLICT:", "") });
      return;
    }
    console.error("Create execution failed:", error);
    res.status(400).json({ error: stripInternalUuids(error instanceof Error ? error.message : "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0639\u0644\u0627\u062C\u064A.") });
  }
});
clinicalRouter.post(
  "/executions/:id/approve",
  requirePermission("execution:approve"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const executionId = String(req.params.id);
      const idempotencyKey = req.header("Idempotency-Key") || `approve-exec-${executionId}`;
      const { materialsUsed, durationMinutes, externalLabCost, allowExceptionalOverride, overrideReason } = req.body;
      const [existingKey] = await db.select().from(idempotencyKeys).where(and5(eq9(idempotencyKeys.clinicId, clinicId), eq9(idempotencyKeys.key, idempotencyKey))).limit(1);
      if (existingKey) {
        res.status(existingKey.statusCode).json(existingKey.responseBody);
        return;
      }
      const result = await withTx(async (tx) => {
        const [exec] = await tx.select().from(procedureExecutions).where(and5(eq9(procedureExecutions.id, executionId), eq9(procedureExecutions.clinicId, clinicId))).limit(1);
        if (!exec) {
          throw new Error("NOT_FOUND:Procedure execution not found");
        }
        if (exec.status !== "draft") {
          throw new Error("ALREADY_APPROVED:\u0647\u0630\u0627 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0645\u0639\u062A\u0645\u062F \u0628\u0627\u0644\u0641\u0639\u0644 \u0648\u0644\u0627 \u064A\u0645\u0643\u0646 \u062E\u0635\u0645 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0644\u0647 \u0645\u0631\u062A\u064A\u0646.");
        }
        const [ver] = await tx.select().from(procedureTemplateVersions).where(eq9(procedureTemplateVersions.id, exec.templateVersionId)).limit(1);
        const effectiveDuration = durationMinutes ? Number(durationMinutes) : exec.durationMinutes;
        const effectiveExtCost = normalizeCurrencyDb(
          externalLabCost !== void 0 ? externalLabCost : exec.externalLabCost,
          "USD"
        );
        await tx.update(procedureExecutions).set({
          durationMinutes: effectiveDuration,
          externalLabCost: effectiveExtCost,
          status: "approved",
          approvedBy: req.clinicUser.id,
          approvedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).where(eq9(procedureExecutions.id, executionId));
        const itemsToConsume = materialsUsed && materialsUsed.length > 0 ? materialsUsed : (ver?.materialsSpec || []).map((m) => ({ materialId: m.materialId, quantityBase: m.quantityBase }));
        for (const mat of itemsToConsume) {
          const [ownedMat] = await tx.select({ id: materials.id }).from(materials).where(and5(eq9(materials.id, mat.materialId), eq9(materials.clinicId, clinicId))).limit(1);
          if (!ownedMat) {
            throw new Error("NOT_FOUND:Material not found");
          }
          if (cmpDec(mat.quantityBase, "0") > 0) {
            await allocateFefoAndConsume(tx, {
              clinicId,
              branchId: exec.branchId,
              executionId,
              materialId: mat.materialId,
              quantityBase: mat.quantityBase,
              actorUserId: req.clinicUser.id,
              allowExceptionalOverride: Boolean(allowExceptionalOverride),
              overrideReason
            });
          }
        }
        if (exec.planItemId) {
          await tx.update(treatmentPlanItems).set({ status: "completed" }).where(eq9(treatmentPlanItems.id, exec.planItemId));
        }
        if (exec.toothNumber && isValidFdiTooth(exec.toothNumber)) {
          const [tplRow] = await tx.select().from(procedureTemplates).where(and5(eq9(procedureTemplates.id, exec.templateId), eq9(procedureTemplates.clinicId, clinicId))).limit(1);
          const nextCondition = mapTemplateToToothCondition(
            `${tplRow?.category ?? ""} ${tplRow?.code ?? ""} ${tplRow?.name ?? ""} ${tplRow?.nameAr ?? ""}`
          );
          if (nextCondition) {
            let [odo] = await tx.select().from(odontograms).where(and5(eq9(odontograms.patientId, exec.patientId), eq9(odontograms.clinicId, clinicId))).limit(1);
            if (!odo) {
              [odo] = await tx.insert(odontograms).values({
                clinicId,
                patientId: exec.patientId,
                scheme: "FDI",
                dentitionType: ["5", "6", "7", "8"].includes(exec.toothNumber[0]) ? "primary" : "permanent"
              }).returning();
            }
            const [existingFinding] = await tx.select().from(toothFindings).where(
              and5(
                eq9(toothFindings.clinicId, clinicId),
                eq9(toothFindings.odontogramId, odo.id),
                eq9(toothFindings.toothNumber, exec.toothNumber)
              )
            ).limit(1);
            const nowIso2 = (/* @__PURE__ */ new Date()).toISOString();
            if (existingFinding) {
              await tx.update(toothFindings).set({
                condition: nextCondition,
                notes: existingFinding.notes ? `${existingFinding.notes} | \u062A\u0645 \u0627\u0644\u062A\u0646\u0641\u064A\u0630: ${tplRow?.nameAr ?? ""}` : `\u062A\u0645 \u0627\u0644\u062A\u0646\u0641\u064A\u0630: ${tplRow?.nameAr ?? ""}`,
                recordedBy: req.clinicUser.id,
                updatedAt: nowIso2
              }).where(and5(eq9(toothFindings.id, existingFinding.id), eq9(toothFindings.clinicId, clinicId)));
            } else {
              await tx.insert(toothFindings).values({
                clinicId,
                odontogramId: odo.id,
                patientId: exec.patientId,
                toothNumber: exec.toothNumber,
                condition: nextCondition,
                surfaces: [],
                notes: `\u062A\u0645 \u0627\u0644\u062A\u0646\u0641\u064A\u0630: ${tplRow?.nameAr ?? ""}`,
                recordedBy: req.clinicUser.id
              });
            }
            await tx.insert(toothHistoryEvents).values({
              clinicId,
              patientId: exec.patientId,
              toothNumber: exec.toothNumber,
              condition: nextCondition,
              surfaces: existingFinding?.surfaces ?? [],
              status: "completed",
              executionId: exec.id,
              procedureName: tplRow?.nameAr ?? null,
              notes: `\u062A\u062D\u062F\u064A\u062B \u062A\u0644\u0642\u0627\u0626\u064A \u0628\u0639\u062F \u0627\u0639\u062A\u0645\u0627\u062F \u0627\u0644\u0625\u062C\u0631\u0627\u0621: ${tplRow?.nameAr ?? ""}`,
              recordedBy: req.clinicUser.id
            });
          }
        }
        const snapshot = await computeExecutionCostSnapshot(tx, clinicId, executionId);
        const [approvedExec] = await tx.select().from(procedureExecutions).where(eq9(procedureExecutions.id, executionId)).limit(1);
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "PROCEDURE_EXECUTION_APPROVED",
          entityType: "procedure_execution",
          entityId: executionId,
          beforeState: exec,
          afterState: { execution: approvedExec, costSnapshot: snapshot }
        });
        const responseBody = { execution: approvedExec, costSnapshot: snapshot };
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: idempotencyKey,
          endpoint: `/api/v1/executions/${executionId}/approve`,
          statusCode: 200,
          responseBody
        });
        return responseBody;
      });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to approve execution";
      if (msg.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: msg.replace("NOT_FOUND:", "").trim() });
        return;
      }
      if (msg.startsWith("INSUFFICIENT_VALID_STOCK:")) {
        res.status(409).json({ error: msg.replace("INSUFFICIENT_VALID_STOCK:", "").trim(), code: "INSUFFICIENT_VALID_STOCK" });
        return;
      }
      if (msg.startsWith("ALREADY_APPROVED:")) {
        res.status(409).json({ error: msg.replace("ALREADY_APPROVED:", "").trim() });
        return;
      }
      console.error("Approve execution failed:", error);
      res.status(500).json({ error: "Failed to approve procedure execution." });
    }
  }
);
clinicalRouter.post(
  "/executions/:id/reserve",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const executionId = String(req.params.id);
      const { materialsPlanned } = req.body;
      const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      const reservations = await withTx(async (tx) => {
        const [exec] = await tx.select().from(procedureExecutions).where(and5(eq9(procedureExecutions.id, executionId), eq9(procedureExecutions.clinicId, clinicId))).limit(1);
        if (!exec) throw new Error("NOT_FOUND:Procedure execution not found");
        if (exec.status !== "draft") throw new Error("INVALID_STATE:Reservations apply to draft executions only");
        const [ver] = await tx.select().from(procedureTemplateVersions).where(eq9(procedureTemplateVersions.id, exec.templateVersionId)).limit(1);
        const items = materialsPlanned && materialsPlanned.length > 0 ? materialsPlanned : (ver?.materialsSpec || []).map((m) => ({ materialId: m.materialId, quantityBase: m.quantityBase }));
        const created = [];
        for (const item of items) {
          const [ownedMat] = await tx.select({ id: materials.id }).from(materials).where(and5(eq9(materials.id, item.materialId), eq9(materials.clinicId, clinicId))).limit(1);
          if (!ownedMat) throw new Error("NOT_FOUND:Material not found");
          if (cmpDec(item.quantityBase, "0") <= 0) continue;
          const lockedLots = sqlite.prepare(
            `SELECT id, expiry_date, remaining_base_qty
               FROM lots
               WHERE clinic_id = ? AND material_id = ? AND status = 'active' AND CAST(remaining_base_qty AS REAL) > 0
               ORDER BY expiry_date ASC, created_at ASC`
          ).all(clinicId, item.materialId);
          const reservedRows = sqlite.prepare(
            `SELECT lot_id, COALESCE(SUM(CAST(quantity_base AS REAL)), 0) AS reserved_qty
               FROM stock_reservations
               WHERE clinic_id = ? AND material_id = ? AND status = 'reserved'
               GROUP BY lot_id`
          ).all(clinicId, item.materialId);
          const resMap = /* @__PURE__ */ new Map();
          for (const r of reservedRows) {
            resMap.set(r.lot_id, String(r.reserved_qty));
          }
          let need = item.quantityBase;
          for (const lot of lockedLots) {
            if (cmpDec(need, "0") <= 0) break;
            if (lot.expiry_date < todayStr) continue;
            const avail = subDec(lot.remaining_base_qty, resMap.get(lot.id) || "0", 4);
            if (cmpDec(avail, "0") <= 0) continue;
            const take = cmpDec(avail, need) >= 0 ? need : avail;
            const [resRow] = await tx.insert(stockReservations).values({
              clinicId,
              executionId,
              materialId: item.materialId,
              lotId: lot.id,
              quantityBase: take,
              status: "reserved",
              createdBy: req.clinicUser.id
            }).returning();
            created.push(resRow);
            need = subDec(need, take, 4);
          }
          if (cmpDec(need, "0") > 0) {
            throw new Error(`INSUFFICIENT_VALID_STOCK:\u0631\u0635\u064A\u062F \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u062D\u062C\u0632 \u0627\u0644\u0645\u0627\u062F\u0629 (${need})`);
          }
        }
        return created;
      });
      res.status(201).json({ reservations });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to reserve stock";
      const status = msg.startsWith("NOT_FOUND:") ? 404 : msg.startsWith("INSUFFICIENT") ? 409 : 400;
      res.status(status).json({ error: msg.replace(/^[A-Z_]+:/, "") });
    }
  }
);
clinicalRouter.post(
  "/executions/:id/reverse",
  requirePermission("execution:approve"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const executionId = String(req.params.id);
      const { reason } = req.body;
      const reversed = await withTx(async (tx) => {
        return reverseExecutionAllocation(tx, {
          clinicId,
          executionId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          reason
        });
      });
      res.json(reversed);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to reverse execution";
      const status = msg.startsWith("NOT_FOUND:") ? 404 : msg.startsWith("ALREADY_INVOICED") || msg.startsWith("INVALID_STATE") ? 409 : 400;
      res.status(status).json({ error: msg.replace(/^[A-Z_]+:/, "") });
    }
  }
);

// src/routes/financeInventory.ts
import crypto9 from "node:crypto";
import { Router as Router4 } from "express";
import { and as and6, asc as asc5, desc as desc7, eq as eq10 } from "drizzle-orm";
var financeInventoryRouter = Router4();
financeInventoryRouter.use(requireAuth);
function requireIdempotencyKeyHeader(raw) {
  const key = (raw ?? "").trim();
  if (!key || key.length > 128) return null;
  return key;
}
function stableStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const obj = value;
  const keys = Object.keys(obj).filter((k) => obj[k] !== void 0).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}
function hashIdempotencyPayload(endpoint, payload) {
  return crypto9.createHash("sha256").update(`${endpoint}:${stableStringify(payload)}`).digest("hex");
}
function isIdempotencyUniqueError(error) {
  if (!(error instanceof Error)) return false;
  return /UNIQUE constraint failed:\s*idempotency_keys\./i.test(error.message);
}
async function resolveExistingIdempotencyKey(tx, params) {
  const [existing] = await tx.select().from(idempotencyKeys).where(and6(eq10(idempotencyKeys.clinicId, params.clinicId), eq10(idempotencyKeys.key, params.key))).limit(1);
  if (!existing) return null;
  if (existing.endpoint !== params.endpoint || existing.requestHash !== null && existing.requestHash !== params.requestHash) {
    throw new Error("IDEMPOTENCY_CONFLICT:\u0645\u0641\u062A\u0627\u062D \u0639\u062F\u0645 \u0627\u0644\u062A\u0643\u0631\u0627\u0631 (Idempotency-Key) \u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0633\u0628\u0642\u0627\u064B \u0644\u0637\u0644\u0628 \u0645\u062E\u062A\u0644\u0641");
  }
  return { statusCode: existing.statusCode, responseBody: existing.responseBody };
}
financeInventoryRouter.get("/inventory", requirePermission("inventory:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    markExpiredLots(clinicId);
    const materialList = await db.select().from(materials).where(eq10(materials.clinicId, clinicId)).orderBy(asc5(materials.name));
    const lotList = await db.select().from(lots).where(eq10(lots.clinicId, clinicId)).orderBy(asc5(lots.expiryDate));
    const movements = await db.select().from(stockMovements).where(eq10(stockMovements.clinicId, clinicId)).orderBy(desc7(stockMovements.createdAt)).limit(100);
    const supplierList = await db.select().from(suppliers).where(eq10(suppliers.clinicId, clinicId));
    const poList = await db.select().from(purchaseInvoices).where(eq10(purchaseInvoices.clinicId, clinicId)).orderBy(desc7(purchaseInvoices.createdAt));
    const poLines = await db.select().from(purchaseInvoiceLines).where(eq10(purchaseInvoiceLines.clinicId, clinicId));
    const receipts = await db.select().from(goodsReceipts).where(eq10(goodsReceipts.clinicId, clinicId)).orderBy(desc7(goodsReceipts.createdAt));
    const locations = await db.select().from(stockLocations).where(eq10(stockLocations.clinicId, clinicId));
    const snapRows = await db.select().from(fxRateSnapshots).where(eq10(fxRateSnapshots.clinicId, clinicId));
    const activeRates = await db.select().from(exchangeRates).where(and6(eq10(exchangeRates.clinicId, clinicId), eq10(exchangeRates.isActive, true)));
    const snapMap = new Map(snapRows.map((s) => [s.id, s]));
    const activeUsdSyp = activeRates.find((r) => r.fromCurrency === "USD" && r.toCurrency === "SYP")?.rate ?? null;
    const todayStr = getLocalTodayDateStr();
    const soonDate = /* @__PURE__ */ new Date();
    soonDate.setDate(soonDate.getDate() + 30);
    const in30Days = `${soonDate.getFullYear()}-${String(soonDate.getMonth() + 1).padStart(2, "0")}-${String(soonDate.getDate()).padStart(2, "0")}`;
    const enrichedMaterials = materialList.map((m) => {
      const mLots = lotList.filter((l) => l.materialId === m.id);
      const validQty = sumDec(
        mLots.filter((l) => l.status === "active" && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, "0") > 0).map((l) => l.remainingBaseQty),
        4
      );
      const expiringSoonCount = mLots.filter(
        (l) => l.status === "active" && l.expiryDate >= todayStr && l.expiryDate <= in30Days && cmpDec(l.remainingBaseQty, "0") > 0
      ).length;
      const expiredCount = mLots.filter(
        (l) => l.expiryDate < todayStr && cmpDec(l.remainingBaseQty, "0") > 0
      ).length;
      return {
        ...m,
        availableValidQty: validQty,
        isLowStock: cmpDec(validQty, m.minStockLevel) <= 0,
        expiringSoonCount,
        expiredCount,
        lots: mLots
      };
    });
    const enrichedPOs = poList.map((po) => {
      const snap = po.fxSnapshotId ? snapMap.get(po.fxSnapshotId) : void 0;
      let fxRateApplied = null;
      let fxRateLabel = null;
      if (po.currencyCode === "USD") {
        fxRateApplied = "1";
        fxRateLabel = "1 USD = 1 USD";
      } else {
        const canonical = extractCanonicalDivisorFromSource(snap?.source);
        if (canonical && cmpDec(canonical, "0") > 0) {
          fxRateApplied = canonical;
        } else if (cmpDec(po.reportingTotal, "0") > 0 && cmpDec(po.totalAmount, "0") > 0) {
          fxRateApplied = divDec(po.totalAmount, po.reportingTotal, 2);
        } else if (po.currencyCode === "SYP" && activeUsdSyp) {
          fxRateApplied = activeUsdSyp;
        }
        if (fxRateApplied) {
          fxRateLabel = `1 USD = ${formatFxRateDisplay(fxRateApplied)} ${po.currencyCode}`;
        }
      }
      return {
        ...po,
        fxRateApplied,
        fxRateLabel,
        lines: poLines.filter((l) => l.purchaseInvoiceId === po.id),
        receipt: receipts.find((r) => r.purchaseInvoiceId === po.id) ?? null
      };
    });
    res.json({
      materials: enrichedMaterials,
      lots: lotList,
      movements,
      suppliers: supplierList,
      locations,
      purchaseInvoices: enrichedPOs
    });
  } catch (error) {
    console.error("Load inventory failed:", error);
    res.status(500).json({ error: "Failed to load inventory data." });
  }
});
financeInventoryRouter.post("/materials", requirePermission("inventory:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const optionalKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    const { sku, name, nameAr, category, baseUnitCode, minStockLevel } = req.body;
    if (!sku?.trim() || !nameAr?.trim() || !baseUnitCode?.trim()) {
      res.status(400).json({ error: "\u0631\u0645\u0632 \u0627\u0644\u0645\u0627\u062F\u0629 \u0648\u0627\u0633\u0645\u0647\u0627 \u0648\u0627\u0644\u0648\u062D\u062F\u0629 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0645\u0637\u0644\u0648\u0628\u0629." });
      return;
    }
    if (!isWithinLength(nameAr, TEXT_LIMITS.shortName) || !isWithinLength(sku, 64)) {
      res.status(400).json({ error: "\u0637\u0648\u0644 \u0627\u0644\u0646\u0635 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D." });
      return;
    }
    if (minStockLevel !== void 0 && minStockLevel !== "" && !isNonNegativeDecimalString(minStockLevel, true)) {
      res.status(400).json({ error: "NEGATIVE_AMOUNT:\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u0644\u0645\u062E\u0632\u0648\u0646 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0631\u0642\u0645\u0627\u064B \u0645\u0648\u062C\u0628\u0627\u064B \u0623\u0648 \u0635\u0641\u0631\u0627\u064B." });
      return;
    }
    const endpoint = "/api/v1/materials";
    const requestHash = hashIdempotencyPayload(endpoint, { sku, name, nameAr, category, baseUnitCode, minStockLevel });
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await resolveExistingIdempotencyKey(tx, { clinicId, key: optionalKey, endpoint, requestHash });
        if (replay) return replay;
      }
      const [created] = await tx.insert(materials).values({
        clinicId,
        sku: sku.trim(),
        name: (name || nameAr).trim(),
        nameAr: nameAr.trim(),
        category: category || "restorative",
        baseUnitCode: baseUnitCode.trim(),
        minStockLevel: minStockLevel || "5.0000"
      }).returning();
      const body = { material: created };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body
        });
      }
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("IDEMPOTENCY_CONFLICT:")) {
      res.status(409).json({ error: error.message.replace("IDEMPOTENCY_CONFLICT:", "") });
      return;
    }
    console.error("Create material failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0627\u062F\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629." });
  }
});
financeInventoryRouter.post("/suppliers", requirePermission("purchasing:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const optionalKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    const { name, nameAr, phone, email, address } = req.body;
    if (!nameAr?.trim()) {
      res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0648\u0631\u062F \u0645\u0637\u0644\u0648\u0628." });
      return;
    }
    if (phone?.trim() && !isValidPhone(phone)) {
      res.status(400).json({ error: "INVALID_PHONE:\u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0627\u0644\u0645\u0648\u0631\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
      return;
    }
    if (!isWithinLength(nameAr, TEXT_LIMITS.shortName) || !isWithinLength(address, TEXT_LIMITS.address)) {
      res.status(400).json({ error: "\u0637\u0648\u0644 \u0627\u0644\u0646\u0635 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D." });
      return;
    }
    const endpoint = "/api/v1/suppliers";
    const requestHash = hashIdempotencyPayload(endpoint, { name, nameAr, phone, email, address });
    const outcome = await withTx(async (tx) => {
      if (optionalKey) {
        const replay = await resolveExistingIdempotencyKey(tx, { clinicId, key: optionalKey, endpoint, requestHash });
        if (replay) return replay;
      }
      const [created] = await tx.insert(suppliers).values({
        clinicId,
        name: (name || nameAr).trim(),
        nameAr: nameAr.trim(),
        phone: phone?.trim() || null,
        email: email?.trim() || null,
        address: address?.trim() || null
      }).returning();
      const body = { supplier: created };
      if (optionalKey) {
        await tx.insert(idempotencyKeys).values({
          clinicId,
          key: optionalKey,
          endpoint,
          requestHash,
          statusCode: 201,
          responseBody: body
        });
      }
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("IDEMPOTENCY_CONFLICT:")) {
      res.status(409).json({ error: error.message.replace("IDEMPOTENCY_CONFLICT:", "") });
      return;
    }
    console.error("Create supplier failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0648\u0631\u062F." });
  }
});
financeInventoryRouter.post("/purchase-invoices", requirePermission("purchasing:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { supplierId, invoiceNumber, invoiceDate, currencyCode, discountAmount, shippingAndTax, lines } = req.body;
    if (!supplierId || !invoiceNumber || !lines?.length) {
      res.status(400).json({ error: "Supplier, invoice number, and at least 1 line are required" });
      return;
    }
    const result = await withTx(async (tx) => {
      const [sup] = await tx.select({ id: suppliers.id }).from(suppliers).where(and6(eq10(suppliers.id, supplierId), eq10(suppliers.clinicId, clinicId))).limit(1);
      if (!sup) {
        throw new Error("NOT_FOUND:Supplier not found");
      }
      for (const l of lines) {
        const [mat] = await tx.select({ id: materials.id }).from(materials).where(and6(eq10(materials.id, l.materialId), eq10(materials.clinicId, clinicId))).limit(1);
        if (!mat) {
          throw new Error(`NOT_FOUND:Material not found: ${l.materialId}`);
        }
      }
      for (const l of lines) {
        if (!l.expiryDate || Number.isNaN(Date.parse(l.expiryDate))) {
          throw new Error("VALIDATION:\u062A\u0627\u0631\u064A\u062E \u0627\u0646\u062A\u0647\u0627\u0621 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0625\u0644\u0632\u0627\u0645\u064A \u0648\u0635\u0627\u0644\u062D \u0644\u0643\u0644 \u0628\u0646\u062F \u0634\u0631\u0627\u0621");
        }
      }
      const poCurrency = (currencyCode || "USD").toUpperCase();
      const fx = await captureFxSnapshot(tx, clinicId, poCurrency, "USD");
      if (!fx) {
        throw new Error(`MISSING_FX: \u0644\u0627 \u064A\u0648\u062C\u062F \u0633\u0639\u0631 \u0635\u0631\u0641 \u0646\u0634\u0637 \u0644\u0644\u0639\u0645\u0644\u0629 ${poCurrency}`);
      }
      let subtotal = "0.0000";
      const preparedLines = lines.map((l) => {
        const totalBase = mulDec(l.quantityPacks, l.baseUnitsPerPack, 4);
        const gross = mulDec(l.quantityPacks, l.unitPricePerPack, 4);
        const disc = normalizeCurrencyDb(l.lineDiscount || "0", poCurrency);
        const lineTotal = normalizeCurrencyDb(subDec(gross, disc, 4), poCurrency);
        subtotal = addDec(subtotal, lineTotal, 4);
        return { ...l, totalBase, lineDiscount: disc, lineTotal };
      });
      subtotal = normalizeCurrencyDb(subtotal, poCurrency);
      const invDiscount = normalizeCurrencyDb(discountAmount || "0", poCurrency);
      const extraCost = normalizeCurrencyDb(shippingAndTax || "0", poCurrency);
      const totalAmount = normalizeCurrencyDb(addDec(subDec(subtotal, invDiscount, 4), extraCost, 4), poCurrency);
      const reportingTotal = convertAmountWithFx(totalAmount, fx, "USD", true);
      const [po] = await tx.insert(purchaseInvoices).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        supplierId,
        invoiceNumber,
        invoiceDate: invoiceDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        currencyCode: poCurrency,
        fxSnapshotId: fx.snapshotId,
        subtotal,
        discountAmount: invDiscount,
        shippingAndTax: extraCost,
        totalAmount,
        reportingTotal,
        status: "posted"
        // Not received in stock until GoodsReceipt is approved!
      }).returning();
      const lineCount = preparedLines.length;
      const extraPerLine = cmpDec(extraCost, "0") > 0 ? divDec(extraCost, String(lineCount), 4) : "0.0000";
      for (const line of preparedLines) {
        await tx.insert(purchaseInvoiceLines).values({
          clinicId,
          purchaseInvoiceId: po.id,
          materialId: line.materialId,
          packDescription: line.packDescription,
          quantityPacks: line.quantityPacks,
          baseUnitsPerPack: line.baseUnitsPerPack,
          totalBaseUnits: line.totalBase,
          unitPricePerPack: line.unitPricePerPack,
          lineDiscount: line.lineDiscount,
          allocatedExtraCost: extraPerLine,
          lineTotal: line.lineTotal,
          lotNumber: line.lotNumber,
          expiryDate: line.expiryDate
        });
      }
      const [loc] = await tx.select().from(stockLocations).where(eq10(stockLocations.clinicId, clinicId)).limit(1);
      const [receipt] = await tx.insert(goodsReceipts).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        purchaseInvoiceId: po.id,
        locationId: loc.id,
        receiptNumber: `GR-${invoiceNumber}`,
        status: "draft"
      }).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PURCHASE_INVOICE_CREATED",
        entityType: "purchase_invoice",
        entityId: po.id,
        afterState: { po, receipt }
      });
      return {
        po: {
          ...po,
          fxRateApplied: fx.displayRate,
          fxRateLabel: fx.rateLabel
        },
        receipt,
        fxInfo: {
          rateLabel: fx.rateLabel,
          displayRate: fx.displayRate,
          operation: fx.operation
        }
      };
    });
    res.status(201).json(result);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Create purchase invoice failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to create purchase invoice." });
  }
});
financeInventoryRouter.post(
  "/goods-receipts/:id/approve",
  requirePermission("inventory:manage"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const receiptId = String(req.params.id);
      const createdLots = await withTx(async (tx) => {
        const [gr] = await tx.select().from(goodsReceipts).where(and6(eq10(goodsReceipts.id, receiptId), eq10(goodsReceipts.clinicId, clinicId))).limit(1);
        if (!gr) throw new Error("NOT_FOUND:Goods receipt not found");
        if (gr.status === "approved") throw new Error("Goods receipt is already approved");
        const [po] = await tx.select().from(purchaseInvoices).where(and6(eq10(purchaseInvoices.id, gr.purchaseInvoiceId), eq10(purchaseInvoices.clinicId, clinicId))).limit(1);
        if (!po) throw new Error("NOT_FOUND:Purchase invoice not found");
        const lines = await tx.select().from(purchaseInvoiceLines).where(
          and6(
            eq10(purchaseInvoiceLines.purchaseInvoiceId, po.id),
            eq10(purchaseInvoiceLines.clinicId, clinicId)
          )
        );
        const fx = await reuseOrCaptureFxSnapshot(tx, clinicId, po.fxSnapshotId, po.currencyCode, "USD");
        if (!fx) throw new Error("Missing FX rate for goods receipt");
        const lotsResult = [];
        for (const line of lines) {
          const unitCostOriginal = computeLotUnitCost({
            lineTotal: line.lineTotal,
            allocatedExtraCost: line.allocatedExtraCost,
            lineDiscount: "0.0000",
            // lineTotal already subtracted lineDiscount
            totalBaseUnits: line.totalBaseUnits
          });
          const netLineOriginal = addDec(line.lineTotal, line.allocatedExtraCost, 6);
          const lineTotalReporting = lines.length === 1 && cmpDec(po.discountAmount, "0") === 0 ? po.reportingTotal : convertAmountWithFx(netLineOriginal, fx, "USD", true);
          const unitCostReporting = divDec(lineTotalReporting, line.totalBaseUnits, 6);
          const [newLot] = await tx.insert(lots).values({
            clinicId,
            branchId: gr.branchId,
            locationId: gr.locationId,
            materialId: line.materialId,
            goodsReceiptId: gr.id,
            supplierId: po.supplierId,
            purchaseDate: po.invoiceDate,
            purchaseUnit: line.packDescription,
            conversionFactor: line.baseUnitsPerPack,
            lotNumber: line.lotNumber,
            expiryDate: line.expiryDate,
            initialBaseQty: line.totalBaseUnits,
            remainingBaseQty: line.totalBaseUnits,
            unitCostOriginal,
            currencyCode: po.currencyCode,
            fxSnapshotId: fx.snapshotId,
            unitCostReporting,
            status: "active"
          }).returning();
          await tx.insert(stockMovements).values({
            clinicId,
            branchId: gr.branchId,
            materialId: line.materialId,
            lotId: newLot.id,
            movementType: "receipt",
            quantityBase: line.totalBaseUnits,
            unitCostReporting,
            totalCostReporting: normalizeCurrencyDb(lineTotalReporting, "USD"),
            referenceType: "goods_receipt",
            referenceId: gr.id,
            reason: `Approved receipt ${gr.receiptNumber}`,
            createdBy: req.clinicUser.id
          });
          lotsResult.push(newLot);
        }
        await tx.update(goodsReceipts).set({ status: "approved", approvedBy: req.clinicUser.id, approvedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq10(goodsReceipts.id, gr.id));
        await tx.update(purchaseInvoices).set({ status: "received" }).where(eq10(purchaseInvoices.id, po.id));
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "GOODS_RECEIPT_APPROVED",
          entityType: "goods_receipt",
          entityId: gr.id,
          afterState: { lotsCreated: lotsResult.length }
        });
        return lotsResult;
      });
      res.json({ lots: createdLots });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Approve goods receipt failed:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Failed to approve goods receipt." });
    }
  }
);
financeInventoryRouter.post(
  "/stock-movements/adjust",
  requirePermission("inventory:manage"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const { lotId, movementType, quantityBase, reason } = req.body;
      if (!lotId || !movementType || !quantityBase || !reason?.trim()) {
        res.status(400).json({ error: "lotId, movementType, quantityBase, and reason are required" });
        return;
      }
      const movement = await withTx(async (tx) => {
        const [lot] = await tx.select().from(lots).where(and6(eq10(lots.id, lotId), eq10(lots.clinicId, clinicId))).limit(1);
        if (!lot) throw new Error("NOT_FOUND:Lot not found");
        const isOut = movementType !== "adjustment_in";
        if (isOut && cmpDec(lot.remainingBaseQty, quantityBase) < 0) {
          throw new Error("Cannot adjust below 0 remaining quantity");
        }
        const newQty = isOut ? subDec(lot.remainingBaseQty, quantityBase, 4) : addDec(lot.remainingBaseQty, quantityBase, 4);
        const newStatus = cmpDec(newQty, "0") === 0 ? "depleted" : "active";
        await tx.update(lots).set({ remainingBaseQty: newQty, status: newStatus }).where(eq10(lots.id, lotId));
        const signedQty = isOut ? mulDec(quantityBase, "-1", 4) : quantityBase;
        const [mv] = await tx.insert(stockMovements).values({
          clinicId,
          branchId: lot.branchId,
          materialId: lot.materialId,
          lotId: lot.id,
          movementType,
          quantityBase: signedQty,
          unitCostReporting: lot.unitCostReporting,
          totalCostReporting: mulDec(quantityBase, lot.unitCostReporting, 4),
          referenceType: "stock_adjustment",
          referenceId: lot.id,
          reason,
          createdBy: req.clinicUser.id
        }).returning();
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: `STOCK_${movementType.toUpperCase()}`,
          entityType: "lot",
          entityId: lot.id,
          beforeState: { remainingBaseQty: lot.remainingBaseQty },
          afterState: { remainingBaseQty: newQty, reason }
        });
        return mv;
      });
      res.status(201).json({ movement });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Stock adjustment failed:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record stock movement." });
    }
  }
);
financeInventoryRouter.post(
  "/stock-movements/return",
  requirePermission("inventory:manage"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const { lotId, quantityBase, reason } = req.body;
      if (!lotId || !quantityBase || cmpDec(quantityBase, "0") <= 0 || !reason?.trim()) {
        res.status(400).json({ error: "lotId, positive quantityBase, and reason are required" });
        return;
      }
      const movement = await withTx(async (tx) => {
        const lot = sqlite.prepare(
          `SELECT id, branch_id, material_id, lot_number, initial_base_qty, remaining_base_qty, unit_cost_reporting, status
             FROM lots
             WHERE id = ? AND clinic_id = ?`
        ).get(lotId, clinicId);
        if (!lot) throw new Error("NOT_FOUND:Lot not found");
        const newQty = addDec(lot.remaining_base_qty, quantityBase, 4);
        if (cmpDec(newQty, lot.initial_base_qty) > 0) {
          throw new Error(`\u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0631\u062A\u062C\u0639\u0629 \u062A\u062C\u0639\u0644 \u0631\u0635\u064A\u062F \u0627\u0644\u062F\u0641\u0639\u0629 (${newQty}) \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0633\u062A\u0644\u0645\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 (${lot.initial_base_qty})`);
        }
        const newStatus = lot.status === "depleted" ? "active" : lot.status;
        await tx.update(lots).set({ remainingBaseQty: newQty, status: newStatus }).where(eq10(lots.id, lot.id));
        const [mv] = await tx.insert(stockMovements).values({
          clinicId,
          branchId: lot.branch_id,
          materialId: lot.material_id,
          lotId: lot.id,
          movementType: "return_in",
          quantityBase,
          unitCostReporting: lot.unit_cost_reporting,
          totalCostReporting: mulDec(quantityBase, lot.unit_cost_reporting, 4),
          referenceType: "partial_physical_return",
          referenceId: lot.id,
          reason: reason.trim(),
          createdBy: req.clinicUser.id
        }).returning();
        await recordAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "STOCK_PARTIAL_RETURN",
          entityType: "lot",
          entityId: lot.id,
          beforeState: { remainingBaseQty: lot.remaining_base_qty },
          afterState: { remainingBaseQty: newQty, returnedQty: quantityBase },
          reason: reason.trim()
        });
        return mv;
      });
      res.status(201).json({ movement });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Stock partial return failed:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Failed to return stock to lot." });
    }
  }
);
financeInventoryRouter.get("/finance", requirePermission("finance:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const invoices = await db.select().from(patientInvoices).where(eq10(patientInvoices.clinicId, clinicId)).orderBy(desc7(patientInvoices.issuedAt));
    const lines = await db.select().from(invoiceLines).where(eq10(invoiceLines.clinicId, clinicId));
    const paymentList = await db.select().from(payments).where(eq10(payments.clinicId, clinicId)).orderBy(desc7(payments.receivedAt));
    const canViewFullFinance = hasPermission(req, "reports:view") || hasPermission(req, "finance:fx");
    const credits = canViewFullFinance ? await db.select().from(creditNotes).where(eq10(creditNotes.clinicId, clinicId)).orderBy(desc7(creditNotes.createdAt)) : [];
    const refundList = canViewFullFinance ? await db.select().from(refunds).where(eq10(refunds.clinicId, clinicId)).orderBy(desc7(refunds.processedAt)) : [];
    const expenseList = canViewFullFinance ? await db.select().from(expenses).where(eq10(expenses.clinicId, clinicId)).orderBy(desc7(expenses.createdAt)) : [];
    const accounts = await db.select().from(cashAccounts).where(eq10(cashAccounts.clinicId, clinicId));
    const rates = canViewFullFinance ? await db.select().from(exchangeRates).where(eq10(exchangeRates.clinicId, clinicId)).orderBy(desc7(exchangeRates.effectiveAt)) : [];
    const ledger = canViewFullFinance ? await db.select().from(cashLedgerEntries).where(eq10(cashLedgerEntries.clinicId, clinicId)).orderBy(desc7(cashLedgerEntries.createdAt)).limit(100) : [];
    const closings = canViewFullFinance ? await db.select().from(cashShiftClosings).where(eq10(cashShiftClosings.clinicId, clinicId)).orderBy(desc7(cashShiftClosings.createdAt)).limit(50) : [];
    const maskedAccounts = canViewFullFinance ? accounts : accounts.map((acc) => ({
      id: acc.id,
      clinicId: acc.clinicId,
      branchId: acc.branchId,
      name: acc.name,
      nameAr: acc.nameAr,
      accountType: acc.accountType,
      currencyCode: acc.currencyCode,
      currentBalance: null,
      isActive: acc.isActive
    }));
    res.json({
      invoices: invoices.map((inv) => ({
        ...inv,
        lines: lines.filter((l) => l.invoiceId === inv.id)
      })),
      payments: paymentList,
      creditNotes: credits,
      refunds: refundList,
      expenses: expenseList,
      cashAccounts: maskedAccounts,
      exchangeRates: rates,
      cashLedger: ledger,
      cashClosings: closings,
      canManageFinance: canViewFullFinance
    });
  } catch (error) {
    console.error("Load finance failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0633\u062C\u0644 \u0627\u0644\u0645\u0627\u0644\u064A." });
  }
});
financeInventoryRouter.post("/invoices", requirePermission("finance:invoice"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { patientId, executionIds, currencyCode, discountAmount } = req.body;
    if (!patientId || !executionIds?.length) {
      res.status(400).json({ error: "patientId and at least one approved executionId are required" });
      return;
    }
    const invoice = await withTx(async (tx) => {
      const [pat] = await tx.select({ id: patients.id }).from(patients).where(and6(eq10(patients.id, patientId), eq10(patients.clinicId, clinicId))).limit(1);
      if (!pat) throw new Error("NOT_FOUND:Patient not found");
      const uniqueExecutionIds = [...new Set(executionIds)];
      if (uniqueExecutionIds.length !== executionIds.length) {
        throw new Error("VALIDATION:Duplicate executionIds are not allowed in an invoice");
      }
      const execs = [];
      for (const eid of uniqueExecutionIds) {
        const [ex] = await tx.select().from(procedureExecutions).where(and6(eq10(procedureExecutions.id, eid), eq10(procedureExecutions.clinicId, clinicId))).limit(1);
        if (!ex) throw new Error("NOT_FOUND:\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0639\u0644\u0627\u062C\u064A \u0627\u0644\u0645\u062D\u062F\u062F.");
        if (ex.patientId !== patientId) {
          throw new Error("NOT_FOUND:\u0647\u0630\u0627 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0644\u0627 \u064A\u062A\u0628\u0639 \u0644\u0644\u0645\u0631\u064A\u0636 \u0627\u0644\u0645\u062D\u062F\u062F.");
        }
        if (ex.status !== "approved") {
          throw new Error("CONFLICT:\u064A\u064F\u0645\u0646\u0639 \u0625\u0635\u062F\u0627\u0631 \u0641\u0627\u062A\u0648\u0631\u0629 \u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u0639\u062A\u0645\u062F \u0623\u0648 \u0645\u0641\u0648\u062A\u0631 \u0645\u0633\u0628\u0642\u0627\u064B.");
        }
        const existingActiveLine = sqlite.prepare(
          `SELECT il.id, pi.id AS invoiceId, pi.status AS invoiceStatus, pi.patient_id AS invoicePatientId
             FROM invoice_lines il
             JOIN patient_invoices pi ON pi.id = il.invoice_id
             WHERE il.clinic_id = ?
               AND il.execution_id = ?
               AND pi.status NOT IN ('cancelled', 'void')
             LIMIT 1`
        ).get(clinicId, eid);
        if (existingActiveLine && existingActiveLine.invoiceStatus === "draft" && existingActiveLine.invoicePatientId === patientId && uniqueExecutionIds.length === 1) {
          const [issuedDraft] = await tx.update(patientInvoices).set({ status: "issued", issuedBy: req.clinicUser.id }).where(and6(eq10(patientInvoices.id, existingActiveLine.invoiceId), eq10(patientInvoices.clinicId, clinicId), eq10(patientInvoices.status, "draft"))).returning();
          if (issuedDraft) return issuedDraft;
        }
        if (existingActiveLine) {
          throw new Error("CONFLICT:\u0647\u0630\u0627 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0645\u0631\u062A\u0628\u0637 \u0628\u0641\u0627\u062A\u0648\u0631\u0629 \u0641\u0639\u0627\u0644\u0629 \u0645\u0633\u0628\u0642\u0627\u064B.");
        }
        execs.push(ex);
      }
      const invCurrency = currencyCode || execs[0].currencyCode || "USD";
      for (const ex of execs) {
        if (ex.currencyCode !== invCurrency) {
          throw new Error(
            `VALIDATION:\u0644\u0627 \u064A\u0645\u0643\u0646 \u062F\u0645\u062C \u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0628\u0639\u0645\u0644\u0627\u062A \u0645\u062E\u062A\u0644\u0641\u0629 (${ex.currencyCode} != ${invCurrency}) \u062F\u0648\u0646 \u062A\u062D\u0648\u064A\u0644 \u0635\u0631\u0641 \u0635\u0631\u064A\u062D`
          );
        }
      }
      const fx = await captureFxSnapshot(tx, clinicId, invCurrency, "USD");
      if (!fx) throw new Error(`Missing FX rate for ${invCurrency}`);
      const subtotal = normalizeCurrencyDb(
        sumDec(
          execs.map((e) => e.agreedPrice),
          4
        ),
        invCurrency
      );
      const disc = normalizeCurrencyDb(discountAmount || "0", invCurrency);
      if (cmpDec(disc, "0") < 0) {
        throw new Error("VALIDATION:\u0642\u064A\u0645\u0629 \u0627\u0644\u062E\u0635\u0645 \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0633\u0627\u0644\u0628\u0629");
      }
      if (cmpDec(disc, subtotal) > 0) {
        throw new Error("VALIDATION:\u0642\u064A\u0645\u0629 \u0627\u0644\u062E\u0635\u0645 \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u062A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u0641\u0631\u0639\u064A \u0644\u0644\u0641\u0627\u062A\u0648\u0631\u0629");
      }
      const totalAmount = normalizeCurrencyDb(subDec(subtotal, disc, 4), invCurrency);
      const reportingTotal = convertAmountWithFx(totalAmount, fx, "USD", true);
      const countRow = sqlite.prepare("SELECT count(*) AS cnt FROM patient_invoices WHERE clinic_id = ?").get(clinicId);
      const nextSeq = Number(countRow?.cnt || 0) + 1;
      const invNum = `INV-${(/* @__PURE__ */ new Date()).getFullYear()}-${String(nextSeq).padStart(4, "0")}`;
      const [inv] = await tx.insert(patientInvoices).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        patientId,
        invoiceNumber: invNum,
        currencyCode: invCurrency,
        fxSnapshotId: fx.snapshotId,
        subtotal,
        discountAmount: disc,
        creditNoteTotal: "0.0000",
        totalAmount,
        paidAmount: "0.0000",
        balanceDue: totalAmount,
        reportingTotal,
        status: "issued",
        issuedBy: req.clinicUser.id
      }).returning();
      for (const ex of execs) {
        await tx.insert(invoiceLines).values({
          clinicId,
          invoiceId: inv.id,
          executionId: ex.id,
          description: ex.notes || `Clinical Procedure (${ex.toothNumber || "General"})`,
          quantity: "1.0000",
          unitPrice: ex.agreedPrice,
          discountAmount: "0.0000",
          lineTotal: ex.agreedPrice
        });
        await tx.update(procedureExecutions).set({ status: "invoiced" }).where(eq10(procedureExecutions.id, ex.id));
      }
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "INVOICE_ISSUED",
        entityType: "patient_invoice",
        entityId: inv.id,
        afterState: inv
      });
      return inv;
    });
    res.status(201).json({ invoice });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace("NOT_FOUND:", "")) });
      return;
    }
    if (error instanceof Error && error.message.startsWith("CONFLICT:")) {
      res.status(409).json({ error: stripInternalUuids(error.message.replace("CONFLICT:", "")) });
      return;
    }
    if (error instanceof Error && error.message.startsWith("VALIDATION:")) {
      res.status(400).json({ error: stripInternalUuids(error.message.replace("VALIDATION:", "")) });
      return;
    }
    console.error("Issue invoice failed:", error);
    res.status(400).json({ error: stripInternalUuids(error instanceof Error ? error.message : "\u062A\u0639\u0630\u0631 \u0625\u0635\u062F\u0627\u0631 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629.") });
  }
});
financeInventoryRouter.post("/invoices/:id/cancel", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const invoiceId = String(req.params.id);
    const endpoint = `/api/v1/invoices/${invoiceId}/cancel`;
    const idempotencyKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      res.status(400).json({ error: "\u0645\u0641\u062A\u0627\u062D \u0645\u0646\u0639 \u0627\u0644\u062A\u0643\u0631\u0627\u0631 (Idempotency-Key) \u0645\u0637\u0644\u0648\u0628 \u0644\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629." });
      return;
    }
    const { reason } = req.body || {};
    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if (!trimmedReason) {
      res.status(400).json({ error: "\u0633\u0628\u0628 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0625\u0644\u0632\u0627\u0645\u064A \u0644\u0644\u062A\u062F\u0642\u064A\u0642 \u0627\u0644\u0645\u062D\u0627\u0633\u0628\u064A." });
      return;
    }
    if (!isWithinLength(trimmedReason, TEXT_LIMITS.reason)) {
      res.status(400).json({ error: "\u0637\u0648\u0644 \u0633\u0628\u0628 \u0627\u0644\u0625\u0644\u063A\u0627\u0621 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D." });
      return;
    }
    const requestHash = hashIdempotencyPayload(endpoint, { invoiceId, reason: trimmedReason });
    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash
      });
      if (replay) return replay;
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq10(patientInvoices.id, invoiceId), eq10(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) {
        throw new Error("NOT_FOUND:\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0627\u0644\u0645\u062D\u062F\u062F\u0629.");
      }
      if (inv.status === "void" || inv.status === "cancelled") {
        throw new Error("CONFLICT:INVOICE_ALREADY_VOID:\u0647\u0630\u0647 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u0644\u063A\u0627\u0629 \u0645\u0633\u0628\u0642\u0627\u064B \u0648\u0644\u0627 \u064A\u0645\u0643\u0646 \u0625\u0644\u063A\u0627\u0624\u0647\u0627 \u0645\u0631\u062A\u064A\u0646.");
      }
      const normalizedPaid = normalizeCurrencyDb(inv.paidAmount, inv.currencyCode);
      const invPayments = await tx.select({ amount: payments.amount, currencyCode: payments.currencyCode }).from(payments).where(and6(eq10(payments.clinicId, clinicId), eq10(payments.invoiceId, inv.id)));
      const invRefunds = await tx.select({ amount: refunds.amount }).from(refunds).where(and6(eq10(refunds.clinicId, clinicId), eq10(refunds.invoiceId, inv.id)));
      const sameCurrencyPaid = sumDec(
        invPayments.filter((p) => p.currencyCode === inv.currencyCode).map((p) => p.amount),
        4
      );
      const totalRefunded = sumDec(invRefunds.map((r) => r.amount), 4);
      const netSameCurrPaid = subDec(sameCurrencyPaid, totalRefunded, 4);
      if (cmpDec(normalizedPaid, "0") > 0 || invPayments.every((p) => p.currencyCode === inv.currencyCode) && cmpDec(netSameCurrPaid, "0") > 0) {
        const displayPaid = cmpDec(normalizedPaid, "0") > 0 ? normalizedPaid : netSameCurrPaid;
        throw new Error(
          `CONFLICT:INVOICE_HAS_PAYMENTS:\u0644\u0627 \u064A\u0645\u0643\u0646 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0644\u0623\u0646\u0647\u0627 \u062A\u062D\u062A\u0648\u064A \u0639\u0644\u0649 \u0645\u0628\u0627\u0644\u063A \u0645\u062F\u0641\u0648\u0639\u0629 (${formatPlainCurrency(displayPaid, inv.currencyCode)} \u0645\u0646 \u0623\u0635\u0644 ${formatPlainCurrency(inv.totalAmount, inv.currencyCode)}\u060C \u0627\u0644\u0645\u062A\u0628\u0642\u064A ${formatPlainCurrency(inv.balanceDue, inv.currencyCode)}). \u064A\u0631\u062C\u0649 \u0627\u0633\u062A\u0631\u062F\u0627\u062F \u0627\u0644\u0645\u0628\u0644\u063A \u0627\u0644\u0645\u062F\u0641\u0648\u0639 \u0623\u0648 \u062A\u0633\u0648\u064A\u062A\u0647 \u0623\u0648\u0644\u0627\u064B.`
        );
      }
      const [updatedInv] = await tx.update(patientInvoices).set({
        status: "void",
        balanceDue: "0.0000"
      }).where(and6(eq10(patientInvoices.id, inv.id), eq10(patientInvoices.clinicId, clinicId))).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "INVOICE_CANCELLED",
        entityType: "patient_invoice",
        entityId: inv.id,
        beforeState: {
          invoiceNumber: inv.invoiceNumber,
          status: inv.status,
          totalAmount: inv.totalAmount,
          paidAmount: inv.paidAmount,
          balanceDue: inv.balanceDue
        },
        afterState: {
          invoiceNumber: updatedInv.invoiceNumber,
          status: updatedInv.status,
          totalAmount: updatedInv.totalAmount,
          paidAmount: updatedInv.paidAmount,
          balanceDue: updatedInv.balanceDue,
          inventoryReversalPerformed: false
        },
        reason: trimmedReason
      });
      const body = { invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 200,
        responseBody: body
      });
      return { statusCode: 200, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: stripInternalUuids(error.message.replace("NOT_FOUND:", "")) });
      return;
    }
    if (error instanceof Error && (error.message.startsWith("CONFLICT:") || error.message.startsWith("IDEMPOTENCY_CONFLICT:"))) {
      res.status(409).json({
        error: stripInternalUuids(
          error.message.replace(/^(?:CONFLICT:|IDEMPOTENCY_CONFLICT:)(?:[A-Z_]+:)?/, "")
        )
      });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: "\u062A\u0639\u0627\u0631\u0636 \u0641\u064A \u0645\u0641\u062A\u0627\u062D \u0645\u0646\u0639 \u0627\u0644\u062A\u0643\u0631\u0627\u0631. \u064A\u0631\u062C\u0649 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629." });
      return;
    }
    console.error("Cancel invoice failed:", error);
    res.status(400).json({ error: stripInternalUuids(error instanceof Error ? error.message : "\u062A\u0639\u0630\u0631 \u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629.") });
  }
});
financeInventoryRouter.post("/payments", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const endpoint = "/api/v1/payments";
    const idempotencyKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      res.status(400).json({ error: "Idempotency-Key header is required (1-128 characters)." });
      return;
    }
    const { invoiceId, cashAccountId, amount, paymentMethod, referenceNote } = req.body;
    if (!invoiceId || !cashAccountId || !amount || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "invoiceId, cashAccountId, and positive amount are required" });
      return;
    }
    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      cashAccountId,
      amount,
      paymentMethod: paymentMethod || "cash",
      referenceNote: referenceNote || null
    });
    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash
      });
      if (replay) return replay;
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq10(patientInvoices.id, invoiceId), eq10(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("NOT_FOUND:Invoice not found");
      if (inv.status === "cancelled" || inv.status === "void") {
        throw new Error("CONFLICT:\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u0633\u062C\u064A\u0644 \u062F\u0641\u0639\u0629 \u0639\u0644\u0649 \u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u0644\u063A\u0627\u0629");
      }
      if (inv.status === "paid" || cmpDec(inv.balanceDue, "0") <= 0) {
        throw new Error("CONFLICT:\u0647\u0630\u0647 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u062F\u0641\u0648\u0639\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u0645\u0633\u0628\u0642\u0627\u064B");
      }
      const [account] = await tx.select().from(cashAccounts).where(and6(eq10(cashAccounts.id, cashAccountId), eq10(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("NOT_FOUND:Cash account not found");
      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
      if (!fx) throw new Error(`Missing FX rate for ${account.currencyCode}`);
      const normalizedAmount = normalizeCurrencyDb(amount, account.currencyCode);
      if (cmpDec(normalizedAmount, "0") <= 0) {
        throw new Error("VALIDATION:\u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0628\u0644\u063A \u0627\u0644\u062F\u0641\u0639\u0629 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0635\u0641\u0631 \u0648\u0641\u0642 \u062F\u0642\u0629 \u0627\u0644\u0639\u0645\u0644\u0629");
      }
      let creditToInvoiceAmount = normalizedAmount;
      if (account.currencyCode !== inv.currencyCode) {
        const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
        if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
        creditToInvoiceAmount = convertAmountWithFx(normalizedAmount, crossFx, inv.currencyCode, true);
      }
      const effectiveBalanceDue = normalizeCurrencyDb(inv.balanceDue, inv.currencyCode);
      if (cmpDec(creditToInvoiceAmount, effectiveBalanceDue) > 0) {
        throw new Error(
          `OVERPAYMENT:\u0627\u0644\u0645\u0628\u0644\u063A \u0627\u0644\u0645\u062F\u0641\u0648\u0639 (${formatPlainCurrency(creditToInvoiceAmount, inv.currencyCode)}) \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0639\u0644\u0649 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 (${formatPlainCurrency(inv.balanceDue, inv.currencyCode)})`
        );
      }
      const reportingAmount = convertAmountWithFx(normalizedAmount, fx, "USD", true);
      const [pay] = await tx.insert(payments).values({
        clinicId,
        branchId: inv.branchId,
        patientId: inv.patientId,
        invoiceId: inv.id,
        cashAccountId: account.id,
        amount: normalizedAmount,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        paymentMethod: paymentMethod || "cash",
        referenceNote: referenceNote || null,
        receivedBy: req.clinicUser.id
      }).returning();
      const rawNewBalance = subDec(effectiveBalanceDue, creditToInvoiceAmount, 4);
      const newBalance = cmpDec(rawNewBalance, "0") <= 0 ? "0.0000" : normalizeCurrencyDb(rawNewBalance, inv.currencyCode);
      const settledDelta = subDec(inv.balanceDue, newBalance, 4);
      const newPaid = normalizeCurrencyDb(addDec(inv.paidAmount, settledDelta, 4), inv.currencyCode);
      const newStatus = cmpDec(newBalance, "0") === 0 ? "paid" : "partially_paid";
      const [updatedInv] = await tx.update(patientInvoices).set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus }).where(eq10(patientInvoices.id, inv.id)).returning();
      const newCashBalance = normalizeCurrencyDb(addDec(account.currentBalance, normalizedAmount, 4), account.currencyCode);
      await tx.update(cashAccounts).set({ currentBalance: newCashBalance }).where(eq10(cashAccounts.id, account.id));
      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: "payment_in",
        amount: normalizedAmount,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        referenceType: "payment",
        referenceId: pay.id,
        description: `Payment on ${inv.invoiceNumber}`
      });
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PAYMENT_RECORDED",
        entityType: "payment",
        entityId: pay.id,
        afterState: { payment: pay, newBalanceDue: newBalance }
      });
      const body = { payment: pay, invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body
      });
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    if (error instanceof Error && (error.message.startsWith("CONFLICT:") || error.message.startsWith("IDEMPOTENCY_CONFLICT:"))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, "") });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: "Duplicate Idempotency-Key conflict. Please retry." });
      return;
    }
    console.error("Record payment failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record payment." });
  }
});
financeInventoryRouter.post("/payments/multi", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const endpoint = "/api/v1/payments/multi";
    const idempotencyKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      res.status(400).json({ error: "Idempotency-Key header is required (1-128 characters)." });
      return;
    }
    const { invoiceId, legs } = req.body;
    if (!invoiceId || !legs?.length) {
      res.status(400).json({ error: "invoiceId and at least one payment leg are required" });
      return;
    }
    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      legs: legs.map((leg) => ({
        cashAccountId: leg.cashAccountId,
        amount: leg.amount,
        paymentMethod: leg.paymentMethod || "cash",
        referenceNote: leg.referenceNote || "Multi-currency split leg"
      }))
    });
    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash
      });
      if (replay) return replay;
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq10(patientInvoices.id, invoiceId), eq10(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("NOT_FOUND:Invoice not found");
      if (inv.status === "cancelled" || inv.status === "void") {
        throw new Error("CONFLICT:\u0644\u0627 \u064A\u0645\u0643\u0646 \u062A\u0633\u062C\u064A\u0644 \u062F\u0641\u0639\u0629 \u0639\u0644\u0649 \u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u0644\u063A\u0627\u0629");
      }
      if (inv.status === "paid" || cmpDec(inv.balanceDue, "0") <= 0) {
        throw new Error("CONFLICT:\u0647\u0630\u0647 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u062F\u0641\u0648\u0639\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u0645\u0633\u0628\u0642\u0627\u064B");
      }
      let totalCreditToInvoice = "0.0000";
      const createdPayments = [];
      for (const leg of legs) {
        if (!leg.cashAccountId || !leg.amount || cmpDec(leg.amount, "0") <= 0) {
          throw new Error("Each payment leg must have a valid cashAccountId and positive amount");
        }
        const [account] = await tx.select().from(cashAccounts).where(and6(eq10(cashAccounts.id, leg.cashAccountId), eq10(cashAccounts.clinicId, clinicId))).limit(1);
        if (!account) throw new Error(`NOT_FOUND:Cash account not found: ${leg.cashAccountId}`);
        const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
        if (!fx) throw new Error(`Missing FX rate for ${account.currencyCode}`);
        const legAmount = normalizeCurrencyDb(leg.amount, account.currencyCode);
        if (cmpDec(legAmount, "0") <= 0) {
          throw new Error("Each payment leg must have a positive normalized amount");
        }
        let creditToInv = legAmount;
        if (account.currencyCode !== inv.currencyCode) {
          const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
          if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
          creditToInv = convertAmountWithFx(legAmount, crossFx, inv.currencyCode, true);
        }
        totalCreditToInvoice = addDec(totalCreditToInvoice, creditToInv, 4);
        const reportingAmount = convertAmountWithFx(legAmount, fx, "USD", true);
        const [pay] = await tx.insert(payments).values({
          clinicId,
          branchId: inv.branchId,
          patientId: inv.patientId,
          invoiceId: inv.id,
          cashAccountId: account.id,
          amount: legAmount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          paymentMethod: leg.paymentMethod || "cash",
          referenceNote: leg.referenceNote || "Multi-currency split leg",
          receivedBy: req.clinicUser.id
        }).returning();
        await tx.update(cashAccounts).set({ currentBalance: normalizeCurrencyDb(addDec(account.currentBalance, legAmount, 4), account.currencyCode) }).where(eq10(cashAccounts.id, account.id));
        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: account.id,
          entryType: "payment_in",
          amount: legAmount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          referenceType: "payment",
          referenceId: pay.id,
          description: `Split payment on ${inv.invoiceNumber}`
        });
        createdPayments.push(pay);
      }
      const effectiveBalanceDue = normalizeCurrencyDb(inv.balanceDue, inv.currencyCode);
      if (cmpDec(totalCreditToInvoice, effectiveBalanceDue) > 0) {
        throw new Error(
          `OVERPAYMENT:\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0645\u062D\u0648\u0644\u0629 (${formatPlainCurrency(totalCreditToInvoice, inv.currencyCode)}) \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0645\u062A\u0628\u0642\u064A (${formatPlainCurrency(inv.balanceDue, inv.currencyCode)})`
        );
      }
      const rawNewBalance = subDec(effectiveBalanceDue, totalCreditToInvoice, 4);
      const newBalance = cmpDec(rawNewBalance, "0") <= 0 ? "0.0000" : normalizeCurrencyDb(rawNewBalance, inv.currencyCode);
      const settledDelta = subDec(inv.balanceDue, newBalance, 4);
      const newPaid = normalizeCurrencyDb(addDec(inv.paidAmount, settledDelta, 4), inv.currencyCode);
      const newStatus = cmpDec(newBalance, "0") === 0 ? "paid" : "partially_paid";
      const [updatedInv] = await tx.update(patientInvoices).set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus }).where(eq10(patientInvoices.id, inv.id)).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "MULTI_CURRENCY_PAYMENT_RECORDED",
        entityType: "patient_invoice",
        entityId: inv.id,
        afterState: { legsCount: createdPayments.length, totalCreditToInvoice, newBalanceDue: newBalance }
      });
      const body = { payments: createdPayments, invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body
      });
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    if (error instanceof Error && (error.message.startsWith("CONFLICT:") || error.message.startsWith("IDEMPOTENCY_CONFLICT:"))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, "") });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: "Duplicate Idempotency-Key conflict. Please retry." });
      return;
    }
    console.error("Multi payment failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record split payment." });
  }
});
financeInventoryRouter.post("/credit-notes", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const endpoint = "/api/v1/credit-notes";
    const idempotencyKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      res.status(400).json({ error: "Idempotency-Key header is required (1-128 characters)." });
      return;
    }
    const { invoiceId, amount, reason } = req.body;
    if (!invoiceId || !amount || !reason?.trim() || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "invoiceId, positive amount, and reason are required" });
      return;
    }
    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      amount,
      reason: reason.trim()
    });
    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash
      });
      if (replay) return replay;
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq10(patientInvoices.id, invoiceId), eq10(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("NOT_FOUND:Invoice not found");
      if (inv.status === "cancelled" || inv.status === "void") {
        throw new Error("CONFLICT:\u0644\u0627 \u064A\u0645\u0643\u0646 \u0625\u0635\u062F\u0627\u0631 \u0625\u0634\u0639\u0627\u0631 \u062F\u0627\u0626\u0646 \u0639\u0644\u0649 \u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u0644\u063A\u0627\u0629");
      }
      const normalizedCredit = normalizeCurrencyDb(amount, inv.currencyCode);
      const effectiveBalanceDue = normalizeCurrencyDb(inv.balanceDue, inv.currencyCode);
      if (cmpDec(normalizedCredit, effectiveBalanceDue) > 0) {
        throw new Error(
          `VALIDATION:\u0642\u064A\u0645\u0629 \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u062F\u0627\u0626\u0646 (${formatPlainCurrency(normalizedCredit, inv.currencyCode)}) \u062A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062A\u0628\u0642\u064A (${formatPlainCurrency(inv.balanceDue, inv.currencyCode)})`
        );
      }
      const fx = await captureFxSnapshot(tx, clinicId, inv.currencyCode, "USD");
      if (!fx) throw new Error("Missing FX rate");
      const reportingAmount = convertAmountWithFx(normalizedCredit, fx, "USD", true);
      const creditNum = `CN-${String(Date.now()).slice(-5)}`;
      const [created] = await tx.insert(creditNotes).values({
        clinicId,
        invoiceId: inv.id,
        patientId: inv.patientId,
        creditNumber: creditNum,
        amount: normalizedCredit,
        currencyCode: inv.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        reason,
        createdBy: req.clinicUser.id
      }).returning();
      const newCreditTotal = normalizeCurrencyDb(addDec(inv.creditNoteTotal, normalizedCredit, 4), inv.currencyCode);
      const newTotal = normalizeCurrencyDb(subDec(inv.totalAmount, normalizedCredit, 4), inv.currencyCode);
      const rawBalance = subDec(effectiveBalanceDue, normalizedCredit, 4);
      const newBalance = cmpDec(rawBalance, "0") <= 0 ? "0.0000" : normalizeCurrencyDb(rawBalance, inv.currencyCode);
      await tx.update(patientInvoices).set({
        creditNoteTotal: newCreditTotal,
        totalAmount: cmpDec(newTotal, "0") < 0 ? "0.0000" : newTotal,
        balanceDue: newBalance,
        status: cmpDec(newBalance, "0") <= 0 ? "paid" : inv.status
      }).where(eq10(patientInvoices.id, inv.id));
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CREDIT_NOTE_ISSUED",
        entityType: "credit_note",
        entityId: created.id,
        afterState: created,
        reason
      });
      const body = { creditNote: created };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body
      });
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    if (error instanceof Error && (error.message.startsWith("CONFLICT:") || error.message.startsWith("IDEMPOTENCY_CONFLICT:"))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, "") });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: "Duplicate Idempotency-Key conflict. Please retry." });
      return;
    }
    if (error instanceof Error && error.message.startsWith("VALIDATION:")) {
      res.status(400).json({ error: error.message.replace("VALIDATION:", "") });
      return;
    }
    console.error("Credit note failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to issue credit note." });
  }
});
financeInventoryRouter.post("/refunds", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const endpoint = "/api/v1/refunds";
    const idempotencyKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      res.status(400).json({ error: "Idempotency-Key header is required (1-128 characters)." });
      return;
    }
    const { invoiceId, cashAccountId, amount, reason } = req.body;
    if (!invoiceId || !cashAccountId || !amount || !reason?.trim() || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "invoiceId, cashAccountId, positive amount, and reason are required" });
      return;
    }
    const requestHash = hashIdempotencyPayload(endpoint, {
      invoiceId,
      cashAccountId,
      amount,
      reason: reason.trim()
    });
    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash
      });
      if (replay) return replay;
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq10(patientInvoices.id, invoiceId), eq10(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("NOT_FOUND:Invoice not found");
      if (inv.status === "cancelled" || inv.status === "void") {
        throw new Error("CONFLICT:\u0644\u0627 \u064A\u0645\u0643\u0646 \u0625\u062C\u0631\u0627\u0621 \u0627\u0633\u062A\u0631\u062F\u0627\u062F \u0639\u0644\u0649 \u0641\u0627\u062A\u0648\u0631\u0629 \u0645\u0644\u063A\u0627\u0629");
      }
      const [account] = await tx.select().from(cashAccounts).where(and6(eq10(cashAccounts.id, cashAccountId), eq10(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("NOT_FOUND:Cash account not found");
      if (account.currencyCode !== inv.currencyCode) {
        throw new Error(
          `VALIDATION:\u0639\u0645\u0644\u0629 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 (${account.currencyCode}) \u0644\u0627 \u062A\u0637\u0627\u0628\u0642 \u0639\u0645\u0644\u0629 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 (${inv.currencyCode})`
        );
      }
      const invPayments = await tx.select({ amount: payments.amount, currencyCode: payments.currencyCode }).from(payments).where(and6(eq10(payments.clinicId, clinicId), eq10(payments.invoiceId, inv.id)));
      const invRefunds = await tx.select({ amount: refunds.amount }).from(refunds).where(and6(eq10(refunds.clinicId, clinicId), eq10(refunds.invoiceId, inv.id)));
      const totalPaidLedger = sumDec(
        invPayments.filter((p) => p.currencyCode === inv.currencyCode).map((p) => p.amount),
        4
      );
      const totalRefundedSoFar = sumDec(
        invRefunds.map((r) => r.amount),
        4
      );
      const refundableByLedger = subDec(totalPaidLedger, totalRefundedSoFar, 4);
      const maxRefundable = invPayments.every((p) => p.currencyCode === inv.currencyCode) && cmpDec(refundableByLedger, inv.paidAmount) < 0 ? refundableByLedger : inv.paidAmount;
      const normalizedRefund = normalizeCurrencyDb(amount, inv.currencyCode);
      const effectiveMaxRefundable = normalizeCurrencyDb(cmpDec(maxRefundable, "0") < 0 ? "0" : maxRefundable, inv.currencyCode);
      if (cmpDec(effectiveMaxRefundable, "0") <= 0 || cmpDec(normalizedRefund, effectiveMaxRefundable) > 0) {
        throw new Error(
          `VALIDATION:\u0645\u0628\u0644\u063A \u0627\u0644\u0627\u0633\u062A\u0631\u062F\u0627\u062F (${formatPlainCurrency(normalizedRefund, inv.currencyCode)}) \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0645\u0628\u0644\u063A \u0627\u0644\u0642\u0627\u0628\u0644 \u0644\u0644\u0627\u0633\u062A\u0631\u062F\u0627\u062F (${formatPlainCurrency(effectiveMaxRefundable, inv.currencyCode)})`
        );
      }
      if (cmpDec(account.currentBalance, normalizedRefund) < 0) {
        throw new Error("VALIDATION:\u0631\u0635\u064A\u062F \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0627\u0633\u062A\u0631\u062F\u0627\u062F \u0627\u0644\u0646\u0642\u062F\u064A");
      }
      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
      if (!fx) throw new Error("Missing FX rate");
      const reportingAmount = convertAmountWithFx(normalizedRefund, fx, "USD", true);
      const [created] = await tx.insert(refunds).values({
        clinicId,
        patientId: inv.patientId,
        invoiceId: inv.id,
        cashAccountId: account.id,
        amount: normalizedRefund,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        reason,
        processedBy: req.clinicUser.id
      }).returning();
      await tx.update(cashAccounts).set({ currentBalance: normalizeCurrencyDb(subDec(account.currentBalance, normalizedRefund, 4), account.currencyCode) }).where(eq10(cashAccounts.id, account.id));
      const newPaidAmount = normalizeCurrencyDb(subDec(inv.paidAmount, normalizedRefund, 4), inv.currencyCode);
      const newBalanceDue = normalizeCurrencyDb(addDec(inv.balanceDue, normalizedRefund, 4), inv.currencyCode);
      const newStatus = cmpDec(newPaidAmount, "0") <= 0 ? "issued" : "partially_paid";
      const [updatedInv] = await tx.update(patientInvoices).set({
        paidAmount: cmpDec(newPaidAmount, "0") < 0 ? "0.0000" : newPaidAmount,
        balanceDue: newBalanceDue,
        status: newStatus
      }).where(and6(eq10(patientInvoices.id, inv.id), eq10(patientInvoices.clinicId, clinicId))).returning();
      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: "refund_out",
        amount: mulDec(normalizedRefund, "-1", 4),
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount: mulDec(reportingAmount, "-1", 4),
        referenceType: "refund",
        referenceId: created.id,
        description: `Cash refund for ${inv.invoiceNumber}: ${reason}`
      });
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "REFUND_PROCESSED",
        entityType: "refund",
        entityId: created.id,
        afterState: { refund: created, invoice: updatedInv },
        reason
      });
      const body = { refund: created, invoice: updatedInv };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body
      });
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    if (error instanceof Error && (error.message.startsWith("CONFLICT:") || error.message.startsWith("IDEMPOTENCY_CONFLICT:"))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, "") });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: "Duplicate Idempotency-Key conflict. Please retry." });
      return;
    }
    if (error instanceof Error && error.message.startsWith("VALIDATION:")) {
      res.status(400).json({ error: error.message.replace("VALIDATION:", "") });
      return;
    }
    console.error("Refund failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to process refund." });
  }
});
financeInventoryRouter.post("/expenses", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const endpoint = "/api/v1/expenses";
    const idempotencyKey = requireIdempotencyKeyHeader(req.header("Idempotency-Key"));
    if (!idempotencyKey) {
      res.status(400).json({ error: "Idempotency-Key header is required (1-128 characters)." });
      return;
    }
    const { category, description, cashAccountId, amount, expenseDate } = req.body;
    if (!category || !description || !cashAccountId || !amount || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "All expense fields and positive amount are required" });
      return;
    }
    const requestHash = hashIdempotencyPayload(endpoint, {
      category,
      description,
      cashAccountId,
      amount,
      expenseDate: expenseDate || null
    });
    const outcome = await withTx(async (tx) => {
      const replay = await resolveExistingIdempotencyKey(tx, {
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash
      });
      if (replay) return replay;
      const [account] = await tx.select().from(cashAccounts).where(and6(eq10(cashAccounts.id, cashAccountId), eq10(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("NOT_FOUND:Cash account not found");
      const normalizedExp = normalizeCurrencyDb(amount, account.currencyCode);
      if (cmpDec(account.currentBalance, normalizedExp) < 0) {
        throw new Error("\u0631\u0635\u064A\u062F \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0645\u062E\u062A\u0627\u0631 \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u062A\u063A\u0637\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u0648\u0641");
      }
      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
      if (!fx) throw new Error("Missing FX rate");
      const reportingAmount = convertAmountWithFx(normalizedExp, fx, "USD", true);
      const [created] = await tx.insert(expenses).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        category,
        description,
        cashAccountId: account.id,
        amount: normalizedExp,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        expenseDate: expenseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        status: "posted",
        createdBy: req.clinicUser.id
      }).returning();
      await tx.update(cashAccounts).set({ currentBalance: normalizeCurrencyDb(subDec(account.currentBalance, normalizedExp, 4), account.currencyCode) }).where(eq10(cashAccounts.id, account.id));
      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: "expense_out",
        amount: mulDec(normalizedExp, "-1", 4),
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount: mulDec(reportingAmount, "-1", 4),
        referenceType: "expense",
        referenceId: created.id,
        description: `Expense (${category}): ${description}`
      });
      const body = { expense: created };
      await tx.insert(idempotencyKeys).values({
        clinicId,
        key: idempotencyKey,
        endpoint,
        requestHash,
        statusCode: 201,
        responseBody: body
      });
      return { statusCode: 201, responseBody: body };
    });
    res.status(outcome.statusCode).json(outcome.responseBody);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    if (error instanceof Error && (error.message.startsWith("CONFLICT:") || error.message.startsWith("IDEMPOTENCY_CONFLICT:"))) {
      res.status(409).json({ error: error.message.replace(/^[A-Z_]+:/, "") });
      return;
    }
    if (isIdempotencyUniqueError(error)) {
      res.status(409).json({ error: "Duplicate Idempotency-Key conflict. Please retry." });
      return;
    }
    console.error("Create expense failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record expense." });
  }
});
financeInventoryRouter.post("/exchange-rates", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { fromCurrency, toCurrency, rate, source } = req.body;
    const cleanRate = typeof rate === "string" ? rate.trim().replace(/,/g, "") : String(rate ?? "").trim();
    if (!fromCurrency || !toCurrency || !cleanRate || !/^\d+(\.\d+)?$/.test(cleanRate) || cmpDec(cleanRate, "0") <= 0) {
      res.status(400).json({ error: "\u0627\u0644\u0639\u0645\u0644\u0627\u062A \u0648\u0633\u0639\u0631 \u0627\u0644\u0635\u0631\u0641 \u0627\u0644\u0645\u0648\u062C\u0628 \u0645\u0637\u0644\u0648\u0628\u0629 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D." });
      return;
    }
    const newRate = await withTx(async (tx) => {
      await tx.update(exchangeRates).set({ isActive: false }).where(
        and6(
          eq10(exchangeRates.clinicId, clinicId),
          eq10(exchangeRates.fromCurrency, fromCurrency),
          eq10(exchangeRates.toCurrency, toCurrency),
          eq10(exchangeRates.isActive, true)
        )
      );
      const [created] = await tx.insert(exchangeRates).values({
        clinicId,
        fromCurrency,
        toCurrency,
        rate: cleanRate,
        source: source || "manual_clinic_rate",
        createdBy: req.clinicUser.id,
        isActive: true
      }).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "EXCHANGE_RATE_UPDATED",
        entityType: "exchange_rate",
        entityId: created.id,
        afterState: created,
        reason: "New rate applied going forward; historical snapshots remain unchanged."
      });
      return created;
    });
    res.status(201).json({ exchangeRate: newRate });
  } catch (error) {
    console.error("Update exchange rate failed:", error);
    res.status(500).json({ error: "Failed to update exchange rate." });
  }
});
financeInventoryRouter.get("/cash-closings", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const closings = await db.select().from(cashShiftClosings).where(eq10(cashShiftClosings.clinicId, clinicId)).orderBy(desc7(cashShiftClosings.createdAt));
    res.json({ closings });
  } catch (error) {
    console.error("Load cash closings failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0625\u063A\u0644\u0627\u0642\u0627\u062A \u0627\u0644\u0635\u0646\u062F\u0648\u0642." });
  }
});
financeInventoryRouter.post("/cash-closings", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { cashAccountId, closingDate, actualCountedCash, varianceReason } = req.body;
    if (!cashAccountId || actualCountedCash === void 0 || actualCountedCash === "" || cmpDec(actualCountedCash, "0") < 0) {
      res.status(400).json({ error: "cashAccountId and non-negative actualCountedCash are required" });
      return;
    }
    const targetDate = closingDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const closing = await withTx(async (tx) => {
      const [account] = await tx.select().from(cashAccounts).where(and6(eq10(cashAccounts.id, cashAccountId), eq10(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("NOT_FOUND:Cash account not found");
      const dayEntries = sqlite.prepare(
        `SELECT entry_type, amount
           FROM cash_ledger_entries
           WHERE clinic_id = ?
             AND cash_account_id = ?
             AND substr(created_at, 1, 10) = ?`
      ).all(clinicId, account.id, targetDate);
      let cashIn = "0.0000";
      let cashOut = "0.0000";
      for (const row of dayEntries) {
        if (cmpDec(row.amount, "0") >= 0) {
          cashIn = addDec(cashIn, row.amount, 4);
        } else {
          cashOut = addDec(cashOut, mulDec(row.amount, "-1", 4), 4);
        }
      }
      const netDay = subDec(cashIn, cashOut, 4);
      const expectedCash = account.currentBalance;
      const openingBalance = subDec(expectedCash, netDay, 4);
      const variance = subDec(actualCountedCash, expectedCash, 4);
      if (cmpDec(variance, "0") !== 0 && !varianceReason?.trim()) {
        throw new Error("VARIANCE_REASON_REQUIRED: \u064A\u062C\u0628 \u0625\u062F\u062E\u0627\u0644 \u0633\u0628\u0628 \u0627\u0644\u0641\u0631\u0642 \u0639\u0646\u062F \u0639\u062F\u0645 \u062A\u0637\u0627\u0628\u0642 \u0627\u0644\u062C\u0631\u062F \u0627\u0644\u0641\u0639\u0644\u064A \u0645\u0639 \u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062A\u0648\u0642\u0639");
      }
      const [created] = await tx.insert(cashShiftClosings).values({
        clinicId,
        branchId: account.branchId,
        cashAccountId: account.id,
        currencyCode: account.currencyCode,
        closingDate: targetDate,
        openingBalance,
        cashIn,
        cashOut,
        cashTransfers: "0.0000",
        expectedCash,
        actualCountedCash,
        variance,
        varianceReason: varianceReason?.trim() || null,
        status: "submitted",
        submittedBy: req.clinicUser.id
      }).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CASH_SHIFT_CLOSING_SUBMITTED",
        entityType: "cash_shift_closing",
        entityId: created.id,
        afterState: created,
        reason: varianceReason?.trim() || "Balanced daily closing"
      });
      return created;
    });
    res.status(201).json({ closing });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Submit cash closing failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message.replace(/^[A-Z_]+:/, "") : "Failed to submit cash shift closing." });
  }
});
financeInventoryRouter.post("/cash-closings/:id/approve", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const closingId = String(req.params.id);
    const updated = await withTx(async (tx) => {
      const [existing] = await tx.select().from(cashShiftClosings).where(and6(eq10(cashShiftClosings.id, closingId), eq10(cashShiftClosings.clinicId, clinicId))).limit(1);
      if (!existing) throw new Error("NOT_FOUND:Cash closing record not found");
      if (existing.status === "approved") throw new Error("Cash closing is already approved");
      const [approved] = await tx.update(cashShiftClosings).set({
        status: "approved",
        reviewedBy: req.clinicUser.id,
        approvedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).where(eq10(cashShiftClosings.id, closingId)).returning();
      await recordAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CASH_SHIFT_CLOSING_APPROVED",
        entityType: "cash_shift_closing",
        entityId: approved.id,
        beforeState: existing,
        afterState: approved
      });
      return approved;
    });
    res.json({ closing: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    console.error("Approve cash closing failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to approve cash closing." });
  }
});
financeInventoryRouter.get("/reports", requirePermission("reports:view"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    markExpiredLots(clinicId);
    const snapshots = await db.select().from(costSnapshots).where(eq10(costSnapshots.clinicId, clinicId)).orderBy(desc7(costSnapshots.calculatedAt));
    const invoices = await db.select().from(patientInvoices).where(eq10(patientInvoices.clinicId, clinicId));
    const allPayments = await db.select().from(payments).where(eq10(payments.clinicId, clinicId));
    const allExpenses = await db.select().from(expenses).where(eq10(expenses.clinicId, clinicId));
    const allExecutions = await db.select().from(procedureExecutions).where(eq10(procedureExecutions.clinicId, clinicId));
    const allMaterials = await db.select().from(materials).where(eq10(materials.clinicId, clinicId));
    const allLots = await db.select().from(lots).where(eq10(lots.clinicId, clinicId));
    const allConsumptions = await db.select().from(materialConsumptions).where(eq10(materialConsumptions.clinicId, clinicId));
    const allPlanItems = await db.select().from(treatmentPlanItems).where(eq10(treatmentPlanItems.clinicId, clinicId));
    const allCostEstimates = await db.select().from(costEstimates).where(eq10(costEstimates.clinicId, clinicId));
    const logs = hasPermission(req, "audit:view") ? await db.select().from(auditLogs).where(eq10(auditLogs.clinicId, clinicId)).orderBy(desc7(auditLogs.createdAt)).limit(100) : [];
    const samplePatientRows = await db.select({ id: patients.id }).from(patients).where(and6(eq10(patients.clinicId, clinicId), eq10(patients.isSample, true)));
    const samplePatientIds = new Set(samplePatientRows.map((p) => p.id));
    const realExecutions = allExecutions.filter((e) => !samplePatientIds.has(e.patientId));
    const realPayments = allPayments.filter((p) => !samplePatientIds.has(p.patientId));
    const allRefunds = await db.select().from(refunds).where(eq10(refunds.clinicId, clinicId));
    const realRefunds = allRefunds.filter((r) => !samplePatientIds.has(r.patientId));
    const realInvoices = invoices.filter((i) => !samplePatientIds.has(i.patientId));
    const realSampleExecIds = new Set(
      allExecutions.filter((e) => samplePatientIds.has(e.patientId)).map((e) => e.id)
    );
    const realPlanItems = allPlanItems.filter((item) => {
      const parentExec = realSampleExecIds.size > 0 ? allExecutions.find((e) => e.planItemId === item.id) : void 0;
      return !parentExec || !samplePatientIds.has(parentExec.patientId);
    });
    const totalProductionUSD = sumDec(
      realExecutions.filter((e) => e.status !== "draft" && e.status !== "reversed").map((e) => e.reportingPrice),
      2
    );
    const totalCollectionsUSD = sumDec(
      [...realPayments.map((p) => p.reportingAmount), ...realRefunds.map((r) => String(r.reportingAmount).startsWith("-") ? String(r.reportingAmount).slice(1) : `-${r.reportingAmount}`)],
      2
    );
    const activeRates = await db.select().from(exchangeRates).where(and6(eq10(exchangeRates.clinicId, clinicId), eq10(exchangeRates.isActive, true)));
    const rateToUsdMap = /* @__PURE__ */ new Map();
    const usdToCurrencyMap = /* @__PURE__ */ new Map();
    for (const r of activeRates) {
      if (r.toCurrency === "USD") rateToUsdMap.set(r.fromCurrency, r.rate);
      if (r.fromCurrency === "USD") usdToCurrencyMap.set(r.toCurrency, r.rate);
    }
    const totalReceivablesUSD = sumDec(
      realInvoices.filter((i) => i.status !== "void" && i.status !== "cancelled" && cmpDec(i.balanceDue, "0") > 0).map((i) => {
        if (i.currencyCode === "USD") return roundCurrency(i.balanceDue, "USD");
        if (cmpDec(i.totalAmount, "0") > 0 && cmpDec(i.reportingTotal, "0") > 0) {
          const ratio = divDec(i.reportingTotal, i.totalAmount, 8);
          return roundCurrency(mulDec(i.balanceDue, ratio, 4), "USD");
        }
        const inverse = usdToCurrencyMap.get(i.currencyCode);
        if (inverse && cmpDec(inverse, "0") > 0) {
          return roundCurrency(divDec(i.balanceDue, inverse, 4), "USD");
        }
        const rate = rateToUsdMap.get(i.currencyCode);
        return rate ? roundCurrency(mulDec(i.balanceDue, rate, 4), "USD") : "0.00";
      }),
      2
    );
    const totalExpensesUSD = sumDec(
      allExpenses.filter((e) => e.status === "posted").map((e) => roundCurrency(e.reportingAmount, "USD")),
      2
    );
    const validExecIds = new Set(
      realExecutions.filter((e) => e.status === "approved" || e.status === "invoiced").map((e) => e.id)
    );
    const validSnapshots = snapshots.filter((s) => validExecIds.has(s.executionId)).map((s) => {
      const m = normalizeCurrencyDb(s.materialsCost, "USD");
      const l = normalizeCurrencyDb(s.laborCost, "USD");
      const e = normalizeCurrencyDb(s.externalLabCost, "USD");
      const o = normalizeCurrencyDb(s.overheadCost, "USD");
      const d = normalizeCurrencyDb(s.depreciationCost, "USD");
      const cost = sumDec([m, l, e, o, d], 4);
      const rev = normalizeCurrencyDb(s.netRevenue, "USD");
      const profit = subDec(rev, cost, 4);
      return {
        ...s,
        materialsCost: m,
        laborCost: l,
        externalLabCost: e,
        overheadCost: o,
        depreciationCost: d,
        totalActualCost: cost,
        netRevenue: rev,
        profit,
        marginPercent: s.isIncomplete ? null : calculateMarginPercent(profit, rev)
      };
    });
    const completeSnapshots = validSnapshots.filter((s) => !s.isIncomplete);
    const totalActualCostUSD = sumDec(
      completeSnapshots.map((s) => s.totalActualCost),
      2
    );
    const totalProfitUSD = sumDec(
      completeSnapshots.map((s) => s.profit),
      2
    );
    const todayStr = getLocalTodayDateStr();
    const inventoryValuationByMaterial = allMaterials.map((m) => {
      const mValidLots = allLots.filter(
        (l) => l.materialId === m.id && l.status === "active" && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, "0") > 0
      );
      const validRemainingQty = sumDec(
        mValidLots.map((l) => l.remainingBaseQty),
        4
      );
      const valuationUSD = sumDec(
        mValidLots.map((l) => roundCurrency(mulDec(l.remainingBaseQty, l.unitCostReporting, 4), "USD")),
        2
      );
      return {
        materialId: m.id,
        sku: m.sku,
        nameAr: m.nameAr,
        name: m.name,
        baseUnitCode: m.baseUnitCode,
        validRemainingQty,
        valuationUSD
      };
    });
    const totalInventoryValuationUSD = sumDec(
      inventoryValuationByMaterial.map((v) => v.valuationUSD),
      2
    );
    const approvedConsumptions = allConsumptions.filter((c) => validExecIds.has(c.executionId));
    const materialUsageByApprovedExecutions = allMaterials.map((m) => {
      const rows = approvedConsumptions.filter((c) => c.materialId === m.id);
      return {
        materialId: m.id,
        nameAr: m.nameAr,
        name: m.name,
        baseUnitCode: m.baseUnitCode,
        executionCount: new Set(rows.map((r) => r.executionId)).size,
        totalQuantityBase: sumDec(rows.map((r) => r.quantityBase), 4),
        totalCostUSD: sumDec(rows.map((r) => roundCurrency(r.totalCostReporting, "USD")), 2)
      };
    }).filter((u) => u.executionCount > 0);
    const realCostEstimates = allCostEstimates.filter((ce) => !ce.patientId || !samplePatientIds.has(ce.patientId));
    const draftExecutionCount = realExecutions.filter((e) => e.status === "draft").length;
    const planItemsEstimatedUSD = sumDec(
      realPlanItems.map((p) => p.estimatedCost),
      2
    );
    const totalEstimatedFromCostEstimatorUSD = sumDec(
      realCostEstimates.map((ce) => ce.totalEstimatedCost),
      2
    );
    const totalEstimatedPlanCostUSD = cmpDec(planItemsEstimatedUSD, "0") > 0 ? planItemsEstimatedUSD : totalEstimatedFromCostEstimatorUSD;
    const pctVar = (est, act) => {
      if (cmpDec(est, "0") <= 0) return null;
      return mulDec(divDec(subDec(act, est, 4), est, 6), "100", 1);
    };
    const varianceSource = realCostEstimates.length > 0 ? "cost_estimates" : realPlanItems.length > 0 ? "treatment_plan_items" : "none";
    const estMaterials = varianceSource === "cost_estimates" ? sumDec(realCostEstimates.map((ce) => ce.directMaterialsCost), 2) : varianceSource === "treatment_plan_items" ? planItemsEstimatedUSD : "0.00";
    const estLab = varianceSource === "cost_estimates" ? sumDec(realCostEstimates.map((ce) => ce.labCost), 2) : "0.00";
    const estConsumables = varianceSource === "cost_estimates" ? sumDec(realCostEstimates.map((ce) => ce.consumablesCost), 2) : "0.00";
    const estTime = varianceSource === "cost_estimates" ? sumDec(realCostEstimates.map((ce) => ce.chairStaffCost), 2) : "0.00";
    const estOverhead = varianceSource === "cost_estimates" ? sumDec(realCostEstimates.map((ce) => ce.overheadCost), 2) : "0.00";
    const estTotal = varianceSource === "cost_estimates" ? sumDec([estMaterials, estLab, estConsumables, estTime, estOverhead], 2) : varianceSource === "treatment_plan_items" ? planItemsEstimatedUSD : "0.00";
    const actMaterials = sumDec(completeSnapshots.map((s) => s.materialsCost), 2);
    const actLab = sumDec(completeSnapshots.map((s) => s.externalLabCost), 2);
    const actConsumables = "0.00";
    const actTime = sumDec(completeSnapshots.map((s) => s.laborCost), 2);
    const actOverhead = sumDec(
      completeSnapshots.flatMap((s) => [s.overheadCost, s.depreciationCost]),
      2
    );
    const actTotal = sumDec([actMaterials, actLab, actConsumables, actTime, actOverhead], 2);
    const hasActuals = completeSnapshots.length > 0;
    let statusNoteAr = null;
    let statusNoteEn = null;
    if (!hasActuals && (varianceSource !== "none" || draftExecutionCount > 0)) {
      if (draftExecutionCount > 0) {
        statusNoteAr = `\u064A\u0648\u062C\u062F ${draftExecutionCount} \u0625\u062C\u0631\u0627\u0621 \u0642\u064A\u062F \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0644\u0645 \u064A\u064F\u0639\u062A\u0645\u062F \u0628\u0639\u062F (\u0642\u062F \u064A\u0643\u0648\u0646 \u0645\u062D\u062C\u0648\u0628\u0627\u064B \u0628\u0633\u0628\u0628 \u0646\u0641\u0627\u062F \u0623\u0648 \u0627\u0646\u062A\u0647\u0627\u0621 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u0641\u0642 \u0642\u0627\u0639\u062F\u0629 FEFO). \u064A\u0639\u0631\u0636 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A\u0629 \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0641\u0639\u0644\u064A \u0627\u0644\u0645\u0633\u062C\u0651\u0644 \u062D\u062A\u0649 \u0627\u0644\u0622\u0646.`;
        statusNoteEn = `${draftExecutionCount} draft execution(s) are not yet approved (may be blocked by expired/insufficient stock under FEFO). Showing estimated costs vs actual-so-far.`;
      } else {
        statusNoteAr = "\u062A\u0648\u062C\u062F \u062A\u0642\u062F\u064A\u0631\u0627\u062A \u0623\u0648 \u062E\u0637\u0637 \u0639\u0644\u0627\u062C\u064A\u0629 \u0645\u062D\u0641\u0648\u0638\u0629 \u0648\u0644\u0643\u0646 \u0644\u0645 \u064A\u064F\u0639\u062A\u0645\u062F \u062A\u0646\u0641\u064A\u0630 \u0623\u064A \u0625\u062C\u0631\u0627\u0621 \u0633\u0631\u064A\u0631\u064A \u0628\u0639\u062F. \u064A\u0639\u0631\u0636 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A\u0629 \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0641\u0639\u0644\u064A \u0627\u0644\u0645\u0633\u062C\u0651\u0644 \u062D\u062A\u0649 \u0627\u0644\u0622\u0646 ($0.00).";
        statusNoteEn = "Saved estimates or treatment plans exist, with no approved executions yet. Showing estimated costs vs actual-so-far ($0.00).";
      }
    }
    const varianceBreakdown = {
      source: varianceSource,
      costEstimateCount: realCostEstimates.length,
      planItemCount: realPlanItems.length,
      approvedExecutionCount: validExecIds.size,
      draftExecutionCount,
      hasActuals,
      statusNoteAr,
      statusNoteEn,
      components: [
        {
          key: "materials",
          labelAr: "\u0627\u0644\u0645\u0648\u0627\u062F \u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0629",
          labelEn: "Direct Materials",
          estimatedUSD: estMaterials,
          actualUSD: actMaterials,
          varianceUSD: subDec(actMaterials, estMaterials, 2),
          variancePct: pctVar(estMaterials, actMaterials)
        },
        {
          key: "lab",
          labelAr: "\u0623\u062C\u0631 \u0627\u0644\u0645\u062E\u0628\u0631",
          labelEn: "External Lab",
          estimatedUSD: estLab,
          actualUSD: actLab,
          varianceUSD: subDec(actLab, estLab, 2),
          variancePct: pctVar(estLab, actLab)
        },
        {
          key: "consumables",
          labelAr: "\u0627\u0644\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A",
          labelEn: "Consumables",
          estimatedUSD: estConsumables,
          actualUSD: actConsumables,
          varianceUSD: subDec(actConsumables, estConsumables, 2),
          variancePct: pctVar(estConsumables, actConsumables)
        },
        {
          key: "time",
          labelAr: "\u0648\u0642\u062A \u0627\u0644\u0643\u0631\u0633\u064A \u0648\u0627\u0644\u0643\u0627\u062F\u0631",
          labelEn: "Chair & Staff Time",
          estimatedUSD: estTime,
          actualUSD: actTime,
          varianceUSD: subDec(actTime, estTime, 2),
          variancePct: pctVar(estTime, actTime)
        },
        {
          key: "overhead",
          labelAr: "\u0627\u0644\u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u062A\u0634\u063A\u064A\u0644\u064A\u0629",
          labelEn: "Overhead",
          estimatedUSD: estOverhead,
          actualUSD: actOverhead,
          varianceUSD: subDec(actOverhead, estOverhead, 2),
          variancePct: pctVar(estOverhead, actOverhead)
        }
      ],
      total: {
        key: "total",
        labelAr: "\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A",
        labelEn: "Total",
        estimatedUSD: estTotal,
        actualUSD: actTotal,
        varianceUSD: subDec(actTotal, estTotal, 2),
        variancePct: pctVar(estTotal, actTotal)
      }
    };
    res.json({
      summary: {
        totalProductionUSD,
        totalCollectionsUSD,
        totalReceivablesUSD,
        totalExpensesUSD,
        totalActualCostUSD,
        totalProfitUSD,
        totalInventoryValuationUSD,
        totalEstimatedPlanCostUSD,
        totalEstimatedFromCostEstimatorUSD,
        costEstimateCount: realCostEstimates.length,
        draftExecutionCount,
        incompleteSnapshotCount: validSnapshots.filter((s) => s.isIncomplete).length
      },
      varianceBreakdown,
      inventoryValuationByMaterial,
      materialUsageByApprovedExecutions,
      profitabilitySnapshots: validSnapshots,
      auditLogs: logs
    });
  } catch (error) {
    console.error("Load reports failed:", error);
    res.status(500).json({ error: "Failed to generate reports." });
  }
});
financeInventoryRouter.post("/reports/export-log", requirePermission("reports:view"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { format = "csv", rowCount = 0 } = req.body;
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "REPORT_EXPORTED",
      entityType: "cost_snapshot_report",
      entityId: clinicId,
      afterState: { format, rowCount },
      reason: `User exported profitability report (${format})`
    });
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error("Report export audit log failed:", error);
    res.status(500).json({ error: "Failed to record export audit log." });
  }
});

// src/routes/archive.ts
import { Router as Router5 } from "express";

// src/services/archiveAnalytics.ts
var ALLOWED_TIMEZONES = /* @__PURE__ */ new Set([
  "Asia/Kuwait",
  "Asia/Damascus",
  "UTC",
  "Asia/Riyadh",
  "Asia/Beirut",
  "Asia/Amman",
  "Asia/Dubai",
  "Europe/Berlin",
  "Europe/Istanbul"
]);
function resolveSafeTimezone(input) {
  if (input && ALLOWED_TIMEZONES.has(input)) return input;
  return "Asia/Kuwait";
}
function resolveServerClinicTimezone() {
  return resolveSafeTimezone(getOptionalEnv("DEFAULT_CLINIC_TIMEZONE") ?? void 0);
}
var TREATMENT_CATEGORIES = {
  restorative: { code: "restorative", labelAr: "\u0627\u0644\u0637\u0628 \u0627\u0644\u062A\u0631\u0645\u064A\u0645\u064A \u0648\u0627\u0644\u062D\u0634\u0648\u0627\u062A", labelEn: "Restorative Dentistry", color: "#1686D9" },
  endodontics: { code: "endodontics", labelAr: "\u0639\u0644\u0627\u062C \u0627\u0644\u062C\u0630\u0648\u0631 \u0648\u0627\u0644\u0639\u0635\u0628", labelEn: "Endodontics", color: "#35B6D2" },
  prosthodontics: { code: "prosthodontics", labelAr: "\u0627\u0644\u062A\u0631\u0643\u064A\u0628\u0627\u062A \u0648\u0627\u0644\u062A\u064A\u062C\u0627\u0646", labelEn: "Prosthodontics", color: "#142D4E" },
  surgery: { code: "surgery", labelAr: "\u062C\u0631\u0627\u062D\u0629 \u0627\u0644\u0641\u0645 \u0648\u0627\u0644\u0642\u0644\u0639", labelEn: "Oral Surgery", color: "#D9535D" },
  preventive: { code: "preventive", labelAr: "\u0627\u0644\u0648\u0642\u0627\u064A\u0629 \u0648\u0627\u0644\u062A\u0646\u0638\u064A\u0641", labelEn: "Preventive Dentistry", color: "#20A67A" },
  implants: { code: "implants", labelAr: "\u0632\u0631\u0627\u0639\u0629 \u0627\u0644\u0623\u0633\u0646\u0627\u0646", labelEn: "Dental Implants", color: "#6366F1" },
  orthodontics: { code: "orthodontics", labelAr: "\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0623\u0633\u0646\u0627\u0646", labelEn: "Orthodontics", color: "#E7A33E" },
  periodontics: { code: "periodontics", labelAr: "\u0623\u0645\u0631\u0627\u0636 \u0627\u0644\u0644\u062B\u0629", labelEn: "Periodontics", color: "#0E9F8E" },
  esthetic: { code: "esthetic", labelAr: "\u062A\u062C\u0645\u064A\u0644 \u0627\u0644\u0623\u0633\u0646\u0627\u0646", labelEn: "Esthetic Dentistry", color: "#8B5CF6" },
  pediatric: { code: "pediatric", labelAr: "\u0637\u0628 \u0623\u0633\u0646\u0627\u0646 \u0627\u0644\u0623\u0637\u0641\u0627\u0644", labelEn: "Pediatric Dentistry", color: "#EC4899" },
  diagnostic: { code: "diagnostic", labelAr: "\u0627\u0644\u062A\u0634\u062E\u064A\u0635 \u0648\u0627\u0644\u0623\u0634\u0639\u0629", labelEn: "Diagnostic & Imaging", color: "#0EA5E9" }
};
function getCategoryMeta(code) {
  return TREATMENT_CATEGORIES[code] ?? {
    code: code || "uncategorized",
    labelAr: code ? `\u062A\u0635\u0646\u064A\u0641 (${code})` : "\u063A\u064A\u0631 \u0645\u0635\u0646\u0641",
    labelEn: code || "Uncategorized",
    color: "#6D8295"
  };
}
function computeGrowthMetric(current, previous) {
  const delta = current - previous;
  if (current === 0 && previous === 0) {
    return { current, previous, delta: 0, growthPercent: null, growthStatus: "no_data" };
  }
  if (previous === 0 && current > 0) {
    return { current, previous, delta, growthPercent: null, growthStatus: "new_activity" };
  }
  const pct = Math.round((current - previous) / previous * 1e3) / 10;
  return {
    current,
    previous,
    delta,
    growthPercent: pct,
    growthStatus: delta > 0 ? "increase" : delta < 0 ? "decrease" : "flat"
  };
}
function buildMonthSequence(endYearMonth, count) {
  const [yStr, mStr] = endYearMonth.split("-");
  let y = Number(yStr);
  let m = Number(mStr);
  const out = [];
  for (let i = 0; i < count; i++) {
    out.unshift(`${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return out;
}
function getDatePartsInTz(iso, tz) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const fallback = iso.slice(0, 10);
    return { date: fallback, ym: fallback.slice(0, 7) };
  }
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = fmt.formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? iso.slice(0, 4);
  const m = parts.find((p) => p.type === "month")?.value ?? iso.slice(5, 7);
  const day = parts.find((p) => p.type === "day")?.value ?? iso.slice(8, 10);
  return { date: `${y}-${m}-${day}`, ym: `${y}-${m}` };
}
function getCurrentYearMonthInTz(tz) {
  return getDatePartsInTz((/* @__PURE__ */ new Date()).toISOString(), tz).ym;
}
function loadFilteredArchiveRows(filters, overrideRange) {
  const tz = resolveSafeTimezone(filters.timezone);
  const raw = sqlite.prepare(
    `SELECT
        pe.id AS execution_id,
        pe.encounter_id AS encounter_id,
        pe.patient_id AS patient_id,
        p.file_number AS file_number,
        p.full_name AS patient_name,
        p.full_name_ar AS patient_name_ar,
        pt.id AS template_id,
        pt.code AS treatment_code,
        pt.name AS treatment_name,
        pt.name_ar AS treatment_name_ar,
        pt.category AS category,
        pe.tooth_number AS tooth_number,
        pe.status AS status,
        pe.duration_minutes AS duration_minutes,
        pe.reporting_price AS reporting_price_usd,
        pe.currency_code AS currency_code,
        pe.agreed_price AS agreed_price,
        pe.approved_at AS approved_at,
        pe.performed_at AS performed_at,
        pe.notes AS notes,
        pe.dentist_id AS dentist_id,
        u.full_name AS dentist_name,
        u.full_name_ar AS dentist_name_ar,
        pe.branch_id AS branch_id,
        b.name AS branch_name,
        b.name_ar AS branch_name_ar
      FROM procedure_executions pe
      INNER JOIN procedure_templates pt ON pt.id = pe.template_id AND pt.clinic_id = pe.clinic_id
      INNER JOIN patients p ON p.id = pe.patient_id AND p.clinic_id = pe.clinic_id
      INNER JOIN users u ON u.id = pe.dentist_id AND u.clinic_id = pe.clinic_id
      LEFT JOIN branches b ON b.id = pe.branch_id AND b.clinic_id = pe.clinic_id
      WHERE pe.clinic_id = ?
        AND pe.approved_at IS NOT NULL
        AND pe.status IN ('approved', 'invoiced')`
  ).all(filters.clinicId);
  const fromDate = overrideRange ? overrideRange.from : filters.dateFrom;
  const toDate = overrideRange ? overrideRange.to : filters.dateTo;
  const search = filters.search?.trim().toLowerCase() ?? "";
  return raw.map((r) => {
    const refIso = r.performed_at || r.approved_at;
    const parts = getDatePartsInTz(refIso, tz);
    return { ...r, localDate: parts.date, localYM: parts.ym };
  }).filter((r) => {
    if (filters.status === "approved" && r.status !== "approved") return false;
    if (filters.status === "invoiced" && r.status !== "invoiced") return false;
    if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) && r.localDate < fromDate) return false;
    if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) && r.localDate > toDate) return false;
    if (filters.category && filters.category !== "all" && r.category !== filters.category) return false;
    if (filters.dentistId && filters.dentistId !== "all" && r.dentist_id !== filters.dentistId) return false;
    if (filters.branchId && filters.branchId !== "all" && r.branch_id !== filters.branchId) return false;
    if (search) {
      const hay = `${r.treatment_name} ${r.treatment_name_ar} ${r.patient_name} ${r.patient_name_ar} ${r.file_number} ${r.tooth_number ?? ""}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}
function distinctCounts(rows) {
  return {
    procedureCount: new Set(rows.map((r) => r.execution_id)).size,
    visitCount: new Set(rows.map((r) => r.encounter_id)).size,
    patientCount: new Set(rows.map((r) => r.patient_id)).size,
    treatmentTypeCount: new Set(rows.map((r) => r.category)).size,
    totalRevenueUSD: sumDec(rows.map((r) => r.reporting_price_usd), 4)
  };
}
function shiftDateString(dateStr, daysDelta) {
  const d = /* @__PURE__ */ new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + daysDelta);
  return d.toISOString().slice(0, 10);
}
async function getArchiveSummary(filters) {
  const tz = resolveSafeTimezone(filters.timezone);
  const currentYM = getCurrentYearMonthInTz(tz);
  const months = Math.min(Math.max(Number(filters.months) || 12, 1), 36);
  const periodMonths = buildMonthSequence(currentYM, months);
  const rows = loadFilteredArchiveRows(filters);
  const k = distinctCounts(rows);
  const byCat = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }
  const topEntry = [...byCat.entries()].map(([category, list]) => ({ category, ...distinctCounts(list) })).sort((a, b) => b.procedureCount - a.procedureCount || a.category.localeCompare(b.category))[0];
  const [latestYM, prevYM] = [periodMonths[periodMonths.length - 1], periodMonths[periodMonths.length - 2] ?? ""];
  const allRowsNoDate = loadFilteredArchiveRows({ ...filters, dateFrom: void 0, dateTo: void 0 });
  const curM = distinctCounts(allRowsNoDate.filter((r) => r.localYM === latestYM));
  const prvM = distinctCounts(allRowsNoDate.filter((r) => r.localYM === prevYM));
  const templateCats = sqlite.prepare(`SELECT DISTINCT category FROM procedure_templates WHERE clinic_id = ?`).all(filters.clinicId).map((r) => r.category);
  const unmappedCategories = templateCats.filter((c) => !TREATMENT_CATEGORIES[c]);
  let rangeComparison = null;
  if (filters.dateFrom && filters.dateTo) {
    const startMs = (/* @__PURE__ */ new Date(`${filters.dateFrom}T00:00:00Z`)).getTime();
    const endMs = (/* @__PURE__ */ new Date(`${filters.dateTo}T00:00:00Z`)).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      const spanDays = Math.round((endMs - startMs) / 864e5) + 1;
      const prevRows = loadFilteredArchiveRows(filters, {
        from: shiftDateString(filters.dateFrom, -spanDays),
        to: shiftDateString(filters.dateFrom, -1)
      });
      const prevCount = distinctCounts(prevRows).procedureCount;
      rangeComparison = {
        previousProcedures: prevCount,
        deltaProcedures: k.procedureCount - prevCount,
        growth: computeGrowthMetric(k.procedureCount, prevCount)
      };
    }
  }
  return {
    timezone: tz,
    timezoneSource: "server_default_interim",
    dateBasis: "approved_at_interim",
    dateBasisNote: "\u064A\u064F\u0639\u062A\u0645\u062F performed_at \u0639\u0646\u062F \u062A\u0648\u0641\u0631\u0647 \u0623\u0648 approved_at \u0644\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0634\u0647\u0631.",
    currentMonth: latestYM,
    previousMonth: prevYM,
    kpis: {
      ...k,
      topTreatment: topEntry ? {
        category: topEntry.category,
        ...getCategoryMeta(topEntry.category),
        procedureCount: topEntry.procedureCount,
        visitCount: topEntry.visitCount,
        patientCount: topEntry.patientCount
      } : null,
      momProcedureGrowth: computeGrowthMetric(curM.procedureCount, prvM.procedureCount),
      momVisitGrowth: computeGrowthMetric(curM.visitCount, prvM.visitCount),
      momPatientGrowth: computeGrowthMetric(curM.patientCount, prvM.patientCount)
    },
    rangeComparison,
    classificationAudit: {
      supportedCategories: Object.values(TREATMENT_CATEGORIES),
      activeClinicCategories: templateCats,
      unmappedCategories,
      hasClassificationGap: unmappedCategories.length > 0
    },
    sourceOfTruth: "SQLite local procedure_executions (status IN approved, invoiced)"
  };
}
async function getTreatmentFrequency(filters) {
  const tz = resolveSafeTimezone(filters.timezone);
  const currentYM = getCurrentYearMonthInTz(tz);
  const months = Math.min(Math.max(Number(filters.months) || 12, 1), 36);
  const monthList = filters.dateFrom && filters.dateTo ? buildMonthsBetween(filters.dateFrom.slice(0, 7), filters.dateTo.slice(0, 7), currentYM) : buildMonthSequence(currentYM, months);
  const effectiveRange = filters.dateFrom || filters.dateTo ? void 0 : { from: `${monthList[0]}-01`, to: getEndOfMonthStr(currentYM) };
  const rows = loadFilteredArchiveRows(filters, effectiveRange);
  const bucketsByMonth = /* @__PURE__ */ new Map();
  for (const ym of monthList) bucketsByMonth.set(ym, {});
  const byCat = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const mEntry = bucketsByMonth.get(r.localYM) ?? {};
    mEntry[r.category] = (mEntry[r.category] ?? 0) + 1;
    bucketsByMonth.set(r.localYM, mEntry);
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }
  const categories = [...byCat.entries()].map(([cat, list]) => {
    const c = distinctCounts(list);
    return {
      ...getCategoryMeta(cat),
      procedureCount: c.procedureCount,
      visitCount: c.visitCount,
      patientCount: c.patientCount,
      revenueUSD: c.totalRevenueUSD
    };
  }).sort((a, b) => b.procedureCount - a.procedureCount);
  const series = monthList.map((ym) => {
    const counts = bucketsByMonth.get(ym) ?? {};
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      month: ym,
      isCurrentMonth: ym === currentYM,
      totalProcedures: total,
      byCategory: counts,
      ...counts
    };
  });
  return {
    timezone: tz,
    dateBasis: "approved_at_interim",
    currentMonth: currentYM,
    months: monthList,
    categories,
    series,
    totalProceduresSum: series.reduce((a, b) => a + b.totalProcedures, 0)
  };
}
async function getCaseTrends(filters) {
  const tz = resolveSafeTimezone(filters.timezone);
  const currentYM = getCurrentYearMonthInTz(tz);
  const months = Math.min(Math.max(Number(filters.months) || 12, 2), 36);
  const monthList = filters.dateFrom && filters.dateTo ? buildMonthsBetween(filters.dateFrom.slice(0, 7), filters.dateTo.slice(0, 7), currentYM) : buildMonthSequence(currentYM, months);
  const earliestWithPrev = buildMonthSequence(monthList[0], 2)[0];
  const rows = loadFilteredArchiveRows(filters, {
    from: `${earliestWithPrev}-01`,
    to: filters.dateTo || getEndOfMonthStr(currentYM)
  });
  const byMonth = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const list = byMonth.get(r.localYM) ?? [];
    list.push(r);
    byMonth.set(r.localYM, list);
  }
  const trend = monthList.map((ym) => {
    const prevYM = buildMonthSequence(ym, 2)[0];
    const cur = distinctCounts(byMonth.get(ym) ?? []);
    const prv = distinctCounts(byMonth.get(prevYM) ?? []);
    return {
      month: ym,
      previousMonth: prevYM,
      isCurrentMonth: ym === currentYM,
      procedureCount: cur.procedureCount,
      previousProcedureCount: prv.procedureCount,
      visitCount: cur.visitCount,
      previousVisitCount: prv.visitCount,
      patientCount: cur.patientCount,
      previousPatientCount: prv.patientCount,
      revenueUSD: cur.totalRevenueUSD,
      procedureGrowth: computeGrowthMetric(cur.procedureCount, prv.procedureCount),
      visitGrowth: computeGrowthMetric(cur.visitCount, prv.visitCount)
    };
  });
  let qoq = null;
  if (trend.length >= 6) {
    const curSum = trend.slice(-3).reduce((s, r) => s + r.visitCount, 0);
    const prevSum = trend.slice(-6, -3).reduce((s, r) => s + r.visitCount, 0);
    qoq = {
      currentQuarterVisits: curSum,
      previousQuarterVisits: prevSum,
      growth: computeGrowthMetric(curSum, prevSum)
    };
  }
  return { timezone: tz, dateBasis: "approved_at_interim", currentMonth: currentYM, trend, qoq };
}
async function getTopTreatmentsTable(filters) {
  const rows = loadFilteredArchiveRows(filters);
  const byTpl = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const list = byTpl.get(r.template_id) ?? [];
    list.push(r);
    byTpl.set(r.template_id, list);
  }
  const totalExecs = rows.length;
  return [...byTpl.values()].map((list) => {
    const sample = list[0];
    const c = distinctCounts(list);
    return {
      templateId: sample.template_id,
      code: sample.treatment_code,
      name: sample.treatment_name,
      nameAr: sample.treatment_name_ar,
      category: sample.category,
      categoryMeta: getCategoryMeta(sample.category),
      procedureCount: c.procedureCount,
      visitCount: c.visitCount,
      patientCount: c.patientCount,
      sharePercent: totalExecs > 0 ? Math.round(c.procedureCount / totalExecs * 1e3) / 10 : 0,
      totalRevenueUSD: c.totalRevenueUSD
    };
  }).sort((a, b) => b.procedureCount - a.procedureCount || Number(b.totalRevenueUSD) - Number(a.totalRevenueUSD));
}
async function getArchiveCasesTable(filters, options) {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(Math.max(1, options.pageSize || 20), 100);
  const dir = options.sortDir === "asc" ? 1 : -1;
  const all = loadFilteredArchiveRows(filters).sort((a, b) => {
    if (options.sortBy === "category") return a.category.localeCompare(b.category) * dir;
    if (options.sortBy === "price") return (Number(a.reporting_price_usd) - Number(b.reporting_price_usd)) * dir;
    if (options.sortBy === "status") return a.status.localeCompare(b.status) * dir;
    return a.approved_at.localeCompare(b.approved_at) * dir;
  });
  const total = all.length;
  const sliced = all.slice((page - 1) * pageSize, page * pageSize);
  return {
    rows: sliced.map((r) => ({
      executionId: r.execution_id,
      encounterId: r.encounter_id,
      patientId: options.canReadPatients ? r.patient_id : null,
      fileNumber: options.canReadPatients ? r.file_number : "RESTRICTED",
      patientName: options.canReadPatients ? r.patient_name : "Restricted",
      patientNameAr: options.canReadPatients ? r.patient_name_ar : "\u0645\u062D\u0645\u064A \u0628\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629",
      treatmentCode: r.treatment_code,
      treatmentName: r.treatment_name,
      treatmentNameAr: r.treatment_name_ar,
      category: r.category,
      categoryMeta: getCategoryMeta(r.category),
      toothNumber: r.tooth_number,
      status: r.status,
      durationMinutes: Number(r.duration_minutes ?? 0),
      reportingPriceUSD: addDec(r.reporting_price_usd, "0", 4),
      currencyCode: r.currency_code,
      agreedPrice: addDec(r.agreed_price, "0", 4),
      approvedAt: r.approved_at,
      notes: options.canReadPatients ? r.notes : null,
      dentistName: r.dentist_name,
      dentistNameAr: r.dentist_name_ar,
      branchName: r.branch_name,
      branchNameAr: r.branch_name_ar
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize))
    }
  };
}
function buildMonthsBetween(startYM, endYM, capYM) {
  const safeEnd = endYM > capYM ? capYM : endYM;
  if (startYM > safeEnd) return [safeEnd];
  const [sy, sm] = startYM.split("-").map(Number);
  const [ey, em] = safeEnd.split("-").map(Number);
  const out = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || y === ey && m <= em) && guard < 60) {
    out.push(`${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m === 13) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return out;
}
function getEndOfMonthStr(ym) {
  const [y, m] = ym.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${String(lastDay).padStart(2, "0")}`;
}

// src/routes/archive.ts
var archiveRouter = Router5();
archiveRouter.use(requireAuth);
function parseFilters(req) {
  const q = req.query;
  const statusRaw = q.status;
  const status = statusRaw === "approved" || statusRaw === "invoiced" ? statusRaw : "all_approved";
  return {
    clinicId: req.clinicId,
    dateFrom: q.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(q.dateFrom) ? q.dateFrom : void 0,
    dateTo: q.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(q.dateTo) ? q.dateTo : void 0,
    category: q.category || void 0,
    dentistId: q.dentistId || void 0,
    branchId: q.branchId || void 0,
    status,
    search: q.search || void 0,
    // Security & reporting accuracy: official report timezone is ALWAYS server-authoritative.
    timezone: resolveServerClinicTimezone(),
    months: q.months ? Number(q.months) : 12
  };
}
archiveRouter.get("/archive/summary", requirePermission("reports:view"), async (req, res) => {
  try {
    const data = await getArchiveSummary(parseFilters(req));
    res.json(data);
  } catch (error) {
    console.error("Archive summary failed:", error);
    res.status(500).json({ error: "Failed to load archive analytics summary." });
  }
});
archiveRouter.get("/archive/treatment-frequency", requirePermission("reports:view"), async (req, res) => {
  try {
    const data = await getTreatmentFrequency(parseFilters(req));
    res.json(data);
  } catch (error) {
    console.error("Treatment frequency failed:", error);
    res.status(500).json({ error: "Failed to load monthly treatment frequency." });
  }
});
archiveRouter.get("/archive/case-trends", requirePermission("reports:view"), async (req, res) => {
  try {
    const data = await getCaseTrends(parseFilters(req));
    res.json(data);
  } catch (error) {
    console.error("Case trends failed:", error);
    res.status(500).json({ error: "Failed to load case growth trends." });
  }
});
archiveRouter.get("/archive/treatments", requirePermission("reports:view"), async (req, res) => {
  try {
    const rows = await getTopTreatmentsTable(parseFilters(req));
    res.json({ treatments: rows });
  } catch (error) {
    console.error("Archive treatments table failed:", error);
    res.status(500).json({ error: "Failed to load treatment analytics table." });
  }
});
archiveRouter.get("/archive/cases", requirePermission("reports:view"), async (req, res) => {
  try {
    const q = req.query;
    const canReadPatients = (req.permissions ?? []).includes("patients:read");
    const data = await getArchiveCasesTable(parseFilters(req), {
      page: Number(q.page) || 1,
      pageSize: Number(q.pageSize) || 20,
      sortBy: q.sortBy,
      sortDir: q.sortDir === "asc" ? "asc" : "desc",
      canReadPatients
    });
    res.json(data);
  } catch (error) {
    console.error("Archive cases table failed:", error);
    res.status(500).json({ error: "Failed to load archive case detail table." });
  }
});

// src/routes/patientFile.ts
import fs5 from "fs";
import path6 from "path";
import crypto10 from "crypto";
import { Router as Router6 } from "express";
import { and as and7, desc as desc8, eq as eq11 } from "drizzle-orm";
var patientFileRouter = Router6();
patientFileRouter.use(requireAuth);
var ALLOWED_MIME_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf"
};
function verifyMagicBytes(buf, mime) {
  if (buf.length < 8) return false;
  if (mime === "image/png") {
    return buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71;
  }
  if (mime === "image/jpeg") {
    return buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
  }
  if (mime === "image/webp") {
    return buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP";
  }
  if (mime === "application/pdf") {
    return buf.slice(0, 5).toString("ascii") === "%PDF-";
  }
  return false;
}
function resolveSafeFilePath(storageKey, baseDir = FILES_DIR) {
  const base = path6.resolve(baseDir);
  if (!fs5.existsSync(base)) {
    fs5.mkdirSync(base, { recursive: true, mode: 448 });
  }
  const realBase = fs5.realpathSync(base);
  const full = path6.resolve(realBase, storageKey);
  if (!full.startsWith(realBase + path6.sep)) {
    throw new Error("PATH_TRAVERSAL: Invalid attachment path");
  }
  let probe = full;
  while (!fs5.existsSync(probe)) {
    const parent = path6.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const realProbe = fs5.realpathSync(probe);
  if (realProbe !== realBase && !realProbe.startsWith(realBase + path6.sep)) {
    throw new Error("SYMLINK_ESCAPE: Attachment path resolves outside storage root");
  }
  return full;
}
patientFileRouter.get(
  "/patients/:id/file",
  requirePermission("patients:read"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const [patient] = await db.select().from(patients).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId))).limit(1);
      if (!patient) {
        res.status(404).json({ error: "Patient not found" });
        return;
      }
      const [clinic] = await db.select().from(clinics).where(eq11(clinics.id, clinicId)).limit(1);
      const [history] = await db.select().from(medicalHistories).where(and7(eq11(medicalHistories.patientId, patientId), eq11(medicalHistories.clinicId, clinicId))).limit(1);
      const historyVersions = await db.select().from(medicalHistoryVersions).where(
        and7(
          eq11(medicalHistoryVersions.patientId, patientId),
          eq11(medicalHistoryVersions.clinicId, clinicId)
        )
      ).orderBy(desc8(medicalHistoryVersions.versionNumber));
      const patientAllergies = await db.select().from(allergies).where(and7(eq11(allergies.patientId, patientId), eq11(allergies.clinicId, clinicId)));
      const medications = await db.select().from(patientMedications).where(and7(eq11(patientMedications.patientId, patientId), eq11(patientMedications.clinicId, clinicId)));
      const patientConsents = await db.select().from(consents).where(and7(eq11(consents.patientId, patientId), eq11(consents.clinicId, clinicId))).orderBy(desc8(consents.signedAt));
      const patientAttachments = await db.select().from(attachments).where(and7(eq11(attachments.patientId, patientId), eq11(attachments.clinicId, clinicId))).orderBy(desc8(attachments.createdAt));
      let [odontogram] = await db.select().from(odontograms).where(and7(eq11(odontograms.patientId, patientId), eq11(odontograms.clinicId, clinicId))).limit(1);
      if (!odontogram) {
        [odontogram] = await db.insert(odontograms).values({
          clinicId,
          patientId,
          scheme: clinic?.defaultToothScheme || "FDI",
          dentitionType: "permanent"
        }).returning();
      }
      const findings = await db.select().from(toothFindings).where(and7(eq11(toothFindings.odontogramId, odontogram.id), eq11(toothFindings.clinicId, clinicId)));
      const historyEvents = await db.select().from(toothHistoryEvents).where(
        and7(eq11(toothHistoryEvents.patientId, patientId), eq11(toothHistoryEvents.clinicId, clinicId))
      ).orderBy(desc8(toothHistoryEvents.occurredAt));
      const patientAppointments = await db.select().from(appointments).where(and7(eq11(appointments.patientId, patientId), eq11(appointments.clinicId, clinicId))).orderBy(desc8(appointments.startTime));
      const patientEncounters = await db.select().from(encounters).where(and7(eq11(encounters.patientId, patientId), eq11(encounters.clinicId, clinicId))).orderBy(desc8(encounters.startedAt));
      const notes = await db.select().from(clinicalNotes).where(and7(eq11(clinicalNotes.patientId, patientId), eq11(clinicalNotes.clinicId, clinicId))).orderBy(desc8(clinicalNotes.createdAt));
      const noteIds = new Set(notes.map((n) => n.id));
      const allNoteVersions = await db.select().from(clinicalNoteVersions).where(eq11(clinicalNoteVersions.clinicId, clinicId)).orderBy(desc8(clinicalNoteVersions.versionNumber));
      const noteVersions = allNoteVersions.filter((v) => noteIds.has(v.clinicalNoteId));
      const plans = await db.select().from(treatmentPlans).where(and7(eq11(treatmentPlans.patientId, patientId), eq11(treatmentPlans.clinicId, clinicId))).orderBy(desc8(treatmentPlans.createdAt));
      const planIds = new Set(plans.map((p) => p.id));
      const allPlanItems = await db.select().from(treatmentPlanItems).where(eq11(treatmentPlanItems.clinicId, clinicId));
      const planItems = allPlanItems.filter((i) => planIds.has(i.planId));
      const templates = await db.select().from(procedureTemplates).where(eq11(procedureTemplates.clinicId, clinicId));
      const tplMap = new Map(templates.map((t) => [t.id, t]));
      const executions = await db.select().from(procedureExecutions).where(
        and7(
          eq11(procedureExecutions.patientId, patientId),
          eq11(procedureExecutions.clinicId, clinicId)
        )
      ).orderBy(desc8(procedureExecutions.createdAt));
      const allSnapshots = await db.select().from(costSnapshots).where(eq11(costSnapshots.clinicId, clinicId));
      const snapMap = new Map(allSnapshots.map((s) => [s.executionId, s]));
      const staffRows = await db.select({
        id: users.id,
        fullName: users.fullName,
        fullNameAr: users.fullNameAr,
        role: users.role,
        specialty: users.specialty
      }).from(users).where(eq11(users.clinicId, clinicId));
      const staffMap = new Map(staffRows.map((s) => [s.id, s]));
      const patientPrescriptions = await db.select().from(prescriptions).where(and7(eq11(prescriptions.patientId, patientId), eq11(prescriptions.clinicId, clinicId))).orderBy(desc8(prescriptions.issuedAt));
      const invoices = await db.select().from(patientInvoices).where(
        and7(eq11(patientInvoices.patientId, patientId), eq11(patientInvoices.clinicId, clinicId))
      ).orderBy(desc8(patientInvoices.issuedAt));
      const invIds = new Set(invoices.map((i) => i.id));
      const allLines = await db.select().from(invoiceLines).where(eq11(invoiceLines.clinicId, clinicId));
      const lines = allLines.filter((l) => invIds.has(l.invoiceId));
      const patientPayments = await db.select().from(payments).where(and7(eq11(payments.patientId, patientId), eq11(payments.clinicId, clinicId))).orderBy(desc8(payments.receivedAt));
      let totalBilled = "0.0000";
      let totalPaid = "0.0000";
      let totalBalanceDue = "0.0000";
      for (const inv of invoices) {
        if (inv.status === "void") continue;
        totalBilled = addDec(totalBilled, inv.reportingTotal || inv.totalAmount, 4);
        totalBalanceDue = addDec(totalBalanceDue, inv.balanceDue, 4);
      }
      for (const p of patientPayments) {
        totalPaid = addDec(totalPaid, p.reportingAmount || p.amount, 4);
      }
      const timeline = [];
      for (const a of patientAppointments) {
        const doc = staffMap.get(a.dentistId);
        timeline.push({
          id: `appt-${a.id}`,
          type: "appointment",
          date: a.startTime,
          title: `\u0645\u0648\u0639\u062F: ${a.reason}`,
          titleEn: `Appointment: ${a.reason}`,
          subtitle: a.notes || void 0,
          status: a.status,
          doctorName: doc?.fullNameAr || doc?.fullName
        });
      }
      for (const n of notes) {
        const doc = staffMap.get(n.authorId);
        let contentObj = {};
        try {
          contentObj = typeof n.content === "string" ? JSON.parse(n.content) : n.content;
        } catch {
          contentObj = { note: n.content };
        }
        timeline.push({
          id: `note-${n.id}`,
          type: "note",
          date: n.approvedAt || n.createdAt,
          title: `\u0645\u0644\u0627\u062D\u0638\u0629 \u0633\u0631\u064A\u0631\u064A\u0629 (\u0627\u0644\u0625\u0635\u062F\u0627\u0631 ${n.currentVersion})`,
          titleEn: `Clinical Note (v${n.currentVersion})`,
          subtitle: String(contentObj?.assessment || contentObj?.subjective || contentObj?.note || "") || void 0,
          status: n.status,
          doctorName: doc?.fullNameAr || doc?.fullName,
          details: contentObj
        });
      }
      for (const ex of executions) {
        const tpl = tplMap.get(ex.templateId);
        const doc = staffMap.get(ex.dentistId);
        timeline.push({
          id: `exec-${ex.id}`,
          type: "procedure",
          date: ex.performedAt || ex.approvedAt || ex.createdAt,
          title: tpl ? tpl.nameAr : "\u0625\u062C\u0631\u0627\u0621 \u0633\u0646\u064A",
          titleEn: tpl ? tpl.name : "Dental Procedure",
          subtitle: ex.notes || void 0,
          toothNumber: ex.toothNumber,
          status: ex.status,
          amount: ex.reportingPrice || ex.agreedPrice,
          doctorName: doc?.fullNameAr || doc?.fullName,
          details: {
            surfaces: ex.surfaces,
            durationMinutes: ex.durationMinutes,
            costSnapshot: snapMap.get(ex.id) ?? null
          }
        });
      }
      for (const rx of patientPrescriptions) {
        const doc = staffMap.get(rx.dentistId);
        timeline.push({
          id: `rx-${rx.id}`,
          type: "prescription",
          date: rx.issuedAt,
          title: `\u0648\u0635\u0641\u0629 \u0637\u0628\u064A\u0629 (${rx.medications?.length || 0} \u0623\u062F\u0648\u064A\u0629)`,
          titleEn: `Prescription (${rx.medications?.length || 0} items)`,
          subtitle: rx.instructions || void 0,
          doctorName: doc?.fullNameAr || doc?.fullName,
          details: { medications: rx.medications }
        });
      }
      for (const att of patientAttachments) {
        timeline.push({
          id: `att-${att.id}`,
          type: "attachment",
          date: att.capturedAt || att.createdAt,
          title: `\u0645\u0631\u0641\u0642: ${att.fileName}`,
          titleEn: `Attachment: ${att.fileName}`,
          subtitle: att.notes || att.category,
          toothNumber: att.toothNumber,
          status: att.category
        });
      }
      for (const inv of invoices) {
        timeline.push({
          id: `inv-${inv.id}`,
          type: "invoice",
          date: inv.issuedAt,
          title: `\u0641\u0627\u062A\u0648\u0631\u0629 ${inv.invoiceNumber}`,
          titleEn: `Invoice ${inv.invoiceNumber}`,
          status: inv.status,
          amount: inv.totalAmount,
          details: { balanceDue: inv.balanceDue, currencyCode: inv.currencyCode }
        });
      }
      for (const pay of patientPayments) {
        timeline.push({
          id: `pay-${pay.id}`,
          type: "payment",
          date: pay.receivedAt,
          title: `\u062F\u0641\u0639\u0629 \u0645\u0627\u0644\u064A\u0629 (${pay.paymentMethod})`,
          titleEn: `Payment (${pay.paymentMethod})`,
          amount: pay.amount,
          details: { currencyCode: pay.currencyCode, reference: pay.referenceNote }
        });
      }
      for (const ev of historyEvents) {
        timeline.push({
          id: `th-${ev.id}`,
          type: "tooth_event",
          date: ev.occurredAt,
          title: `\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0633\u0646 ${ev.toothNumber}: ${ev.procedureName || ev.condition}`,
          titleEn: `Tooth ${ev.toothNumber}: ${ev.procedureName || ev.condition}`,
          subtitle: ev.notes || void 0,
          toothNumber: ev.toothNumber,
          status: ev.status,
          amount: ev.costUsd || void 0
        });
      }
      for (const hv of historyVersions) {
        timeline.push({
          id: `mh-${hv.id}`,
          type: "medical_update",
          date: hv.recordedAt,
          title: `\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0637\u0628\u064A (v${hv.versionNumber})`,
          titleEn: `Medical History Updated (v${hv.versionNumber})`,
          subtitle: hv.changeNote || void 0
        });
      }
      timeline.sort((a, b) => b.date > a.date ? 1 : b.date < a.date ? -1 : 0);
      await withTx(async (tx) => {
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "PATIENT_FILE_VIEWED",
          entityType: "patient",
          entityId: patientId,
          afterState: { scope: "patient_file_9tab" }
        });
      });
      res.json({
        patient,
        clinic: clinic ? {
          id: clinic.id,
          name: clinic.name,
          nameAr: clinic.nameAr,
          phone: clinic.phone,
          address: clinic.address,
          addressAr: clinic.addressAr,
          defaultToothScheme: clinic.defaultToothScheme
        } : null,
        summary: {
          totalBilled,
          totalPaid,
          balanceDue: totalBalanceDue,
          visitCount: patientEncounters.length,
          completedProcedures: executions.filter((e) => e.status === "approved").length,
          upcomingAppointments: patientAppointments.filter(
            (a) => ["scheduled", "confirmed"].includes(a.status) && a.startTime >= (/* @__PURE__ */ new Date()).toISOString()
          ).length,
          lastVisitDate: patientEncounters[0]?.startedAt ?? null
        },
        medicalHistory: history ?? null,
        medicalHistoryVersions: historyVersions,
        allergies: patientAllergies,
        medications,
        consents: patientConsents,
        attachments: patientAttachments,
        odontogram,
        toothFindings: findings,
        toothHistoryEvents: historyEvents,
        appointments: patientAppointments,
        encounters: patientEncounters,
        clinicalNotes: notes.map((n) => ({
          ...n,
          authorName: staffMap.get(n.authorId)?.fullNameAr || staffMap.get(n.authorId)?.fullName || "",
          versions: noteVersions.filter((v) => v.clinicalNoteId === n.id)
        })),
        treatmentPlans: plans.map((p) => ({
          ...p,
          items: planItems.filter((i) => i.planId === p.id).map((i) => ({
            ...i,
            templateName: tplMap.get(i.templateId)?.name || "",
            templateNameAr: tplMap.get(i.templateId)?.nameAr || ""
          }))
        })),
        procedureExecutions: executions.map((ex) => ({
          ...ex,
          templateName: tplMap.get(ex.templateId)?.name || "",
          templateNameAr: tplMap.get(ex.templateId)?.nameAr || "",
          templateCategory: tplMap.get(ex.templateId)?.category || "",
          dentistName: staffMap.get(ex.dentistId)?.fullNameAr || staffMap.get(ex.dentistId)?.fullName || "",
          costSnapshot: snapMap.get(ex.id) ?? null
        })),
        prescriptions: patientPrescriptions.map((rx) => ({
          ...rx,
          dentistName: staffMap.get(rx.dentistId)?.fullNameAr || staffMap.get(rx.dentistId)?.fullName || ""
        })),
        invoices: invoices.map((inv) => ({
          ...inv,
          lines: lines.filter((l) => l.invoiceId === inv.id)
        })),
        payments: patientPayments,
        timeline,
        templates,
        staff: staffRows
      });
    } catch (error) {
      console.error("Patient file aggregation failed:", error);
      res.status(500).json({ error: "Failed to load comprehensive patient file." });
    }
  }
);
patientFileRouter.post(
  "/patients/:id/medical-history",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const body = req.body;
      const saved = await withTx(async (tx) => {
        const [patient] = await tx.select({ id: patients.id }).from(patients).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId))).limit(1);
        if (!patient) throw new Error("NOT_FOUND:Patient not found");
        const [existing] = await tx.select().from(medicalHistories).where(and7(eq11(medicalHistories.patientId, patientId), eq11(medicalHistories.clinicId, clinicId))).limit(1);
        const nextVersion = (existing?.versionNumber || 0) + 1;
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const bt = body.bloodType;
        if (bt && !["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(bt)) throw new Error("VALIDATION:\u0641\u0635\u064A\u0644\u0629 \u0627\u0644\u062F\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629");
        const values = {
          bloodType: body.bloodType ?? existing?.bloodType ?? null,
          chronicDiseases: body.chronicDiseases ?? existing?.chronicDiseases ?? null,
          surgeries: body.surgeries ?? existing?.surgeries ?? null,
          diabetes: body.diabetes ?? existing?.diabetes ?? false,
          hypertension: body.hypertension ?? existing?.hypertension ?? false,
          bleedingDisorder: body.bleedingDisorder ?? existing?.bleedingDisorder ?? false,
          cardiacCondition: body.cardiacCondition ?? existing?.cardiacCondition ?? false,
          respiratoryCondition: body.respiratoryCondition ?? existing?.respiratoryCondition ?? false,
          bloodThinners: body.bloodThinners ?? existing?.bloodThinners ?? false,
          smokingStatus: body.smokingStatus ?? existing?.smokingStatus ?? null,
          habits: body.habits ?? existing?.habits ?? null,
          asaClass: body.asaClass ?? existing?.asaClass ?? null,
          pregnancyStatus: body.pregnancyStatus ?? existing?.pregnancyStatus ?? null,
          versionNumber: nextVersion,
          updatedBy: req.clinicUser.id,
          updatedAt: now
        };
        let record;
        if (existing) {
          [record] = await tx.update(medicalHistories).set(values).where(eq11(medicalHistories.id, existing.id)).returning();
        } else {
          [record] = await tx.insert(medicalHistories).values({ clinicId, patientId, ...values }).returning();
        }
        if (body.bloodType) {
          await tx.update(patients).set({ bloodType: body.bloodType }).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId)));
        }
        await tx.insert(medicalHistoryVersions).values({
          clinicId,
          patientId,
          versionNumber: nextVersion,
          snapshot: record,
          changeNote: body.changeNote || "Clinical medical history update",
          recordedBy: req.clinicUser.id,
          recordedAt: now
        });
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "MEDICAL_HISTORY_VERSIONED",
          entityType: "medical_history",
          entityId: record.id,
          beforeState: existing ?? null,
          afterState: record
        });
        return record;
      });
      res.json({ medicalHistory: saved });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Medical history update failed:", error);
      res.status(500).json({ error: "Failed to update medical history." });
    }
  }
);
patientFileRouter.post(
  "/patients/:id/medications",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const { medicationName, dosage, frequency } = req.body;
      if (!medicationName?.trim()) {
        res.status(400).json({ error: "Medication name is required" });
        return;
      }
      const created = await withTx(async (tx) => {
        const [patient] = await tx.select({ id: patients.id }).from(patients).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId))).limit(1);
        if (!patient) throw new Error("NOT_FOUND:Patient not found");
        const [row] = await tx.insert(patientMedications).values({
          clinicId,
          patientId,
          medicationName: medicationName.trim(),
          dosage: dosage?.trim() || null,
          frequency: frequency?.trim() || null
        }).returning();
        return row;
      });
      res.status(201).json({ medication: created });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Add medication failed:", error);
      res.status(500).json({ error: "Failed to add medication." });
    }
  }
);
patientFileRouter.post(
  "/patients/:id/chart-procedure",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const {
        toothNumbers,
        condition,
        surfaces = [],
        status = "completed",
        templateId,
        priceUsd,
        notes,
        createExecution = true,
        addToDraftInvoice = true,
        performedAt
      } = req.body;
      if (!Array.isArray(toothNumbers) || toothNumbers.length === 0 || !condition) {
        res.status(400).json({ error: "\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u0623\u0633\u0646\u0627\u0646 \u0648\u0627\u0644\u062D\u0627\u0644\u0629 \u0645\u0637\u0644\u0648\u0628\u0629." });
        return;
      }
      for (const tn of toothNumbers) {
        if (!isValidFdiTooth(tn)) {
          res.status(400).json({
            error: `INVALID_TOOTH_NUMBER:\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 (${tn}) \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI (\u0627\u0644\u062F\u0627\u0626\u0645\u0629 11\u201348 \u0648\u0627\u0644\u0644\u0628\u0646\u064A\u0629 51\u201385 \u0636\u0645\u0646 \u0627\u0644\u0646\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0635\u0627\u0644\u062D\u0629 \u0641\u0642\u0637).`,
            code: "INVALID_TOOTH_NUMBER"
          });
          return;
        }
      }
      const whenIso = performedAt && !isNaN(new Date(performedAt).getTime()) ? new Date(performedAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
      const result = await withTx(async (tx) => {
        const [patient] = await tx.select().from(patients).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId))).limit(1);
        if (!patient) throw new Error("NOT_FOUND: Patient not found");
        const [clinic] = await tx.select().from(clinics).where(eq11(clinics.id, clinicId)).limit(1);
        const [branch] = await tx.select().from(branches).where(eq11(branches.clinicId, clinicId)).limit(1);
        const [chair] = await tx.select().from(chairs).where(eq11(chairs.clinicId, clinicId)).limit(1);
        const branchId = patient.branchId || req.clinicUser.branchId || branch?.id;
        if (!branchId) throw new Error("No branch configured");
        let [odo] = await tx.select().from(odontograms).where(and7(eq11(odontograms.patientId, patientId), eq11(odontograms.clinicId, clinicId))).limit(1);
        if (!odo) {
          [odo] = await tx.insert(odontograms).values({ clinicId, patientId, scheme: clinic?.defaultToothScheme || "FDI", dentitionType: "permanent" }).returning();
        }
        let tpl;
        let ver;
        if (templateId) {
          [tpl] = await tx.select().from(procedureTemplates).where(and7(eq11(procedureTemplates.id, templateId), eq11(procedureTemplates.clinicId, clinicId))).limit(1);
          if (!tpl) throw new Error("NOT_FOUND: Procedure template not found");
        }
        if (!tpl && createExecution) {
          [tpl] = await tx.select().from(procedureTemplates).where(eq11(procedureTemplates.clinicId, clinicId)).limit(1);
        }
        if (tpl) {
          [ver] = await tx.select().from(procedureTemplateVersions).where(
            and7(
              eq11(procedureTemplateVersions.templateId, tpl.id),
              eq11(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber)
            )
          ).limit(1);
        }
        if (priceUsd !== void 0 && priceUsd !== null && priceUsd !== "" && !(typeof priceUsd === "string" && /^\d+(\.\d{1,2})?$/.test(priceUsd.trim()))) {
          throw new Error("VALIDATION:\u0627\u0644\u0633\u0639\u0631 \u0644\u0627 \u064A\u0645\u0643\u0646 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0633\u0627\u0644\u0628\u0627\u064B \u0623\u0648 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D");
        }
        const effectivePrice = normalizeCurrencyDb(
          priceUsd && cmpDec(priceUsd, "0") >= 0 ? priceUsd : ver?.defaultPrice || tpl?.defaultPrice || "0",
          "USD"
        );
        let encounterId = null;
        if (createExecution && tpl && ver) {
          const [enc] = await tx.insert(encounters).values({
            clinicId,
            branchId,
            patientId,
            dentistId: req.clinicUser.id,
            chairId: chair?.id || null,
            status: status === "completed" ? "completed" : "open",
            chiefComplaint: `Dental chart update (${toothNumbers.join(", ")})`,
            startedAt: whenIso,
            closedAt: status === "completed" ? whenIso : null
          }).returning();
          encounterId = enc.id;
        }
        const updatedFindings = [];
        const createdExecutions = [];
        const createdHistory = [];
        const fx = createExecution ? await captureFxSnapshot(tx, clinicId, "USD", "USD") : null;
        let draftInvoice;
        if (addToDraftInvoice && createExecution && cmpDec(effectivePrice, "0") > 0 && fx) {
          const [existingDraft] = await tx.select().from(patientInvoices).where(
            and7(
              eq11(patientInvoices.clinicId, clinicId),
              eq11(patientInvoices.patientId, patientId),
              eq11(patientInvoices.status, "draft")
            )
          ).limit(1);
          if (existingDraft) {
            draftInvoice = existingDraft;
          } else {
            const invNum = `DRF-${(/* @__PURE__ */ new Date()).getFullYear()}-${crypto10.randomUUID().slice(0, 6).toUpperCase()}`;
            [draftInvoice] = await tx.insert(patientInvoices).values({
              clinicId,
              branchId,
              patientId,
              invoiceNumber: invNum,
              currencyCode: "USD",
              fxSnapshotId: fx.snapshotId,
              subtotal: "0.0000",
              discountAmount: "0.0000",
              creditNoteTotal: "0.0000",
              totalAmount: "0.0000",
              paidAmount: "0.0000",
              balanceDue: "0.0000",
              reportingTotal: "0.0000",
              status: "draft",
              issuedBy: req.clinicUser.id,
              issuedAt: whenIso
            }).returning();
          }
        }
        for (const tn of toothNumbers) {
          let executionId = null;
          if (createExecution && encounterId && tpl && ver && fx) {
            const [exec] = await tx.insert(procedureExecutions).values({
              clinicId,
              branchId,
              encounterId,
              patientId,
              templateId: tpl.id,
              templateVersionId: ver.id,
              dentistId: req.clinicUser.id,
              chairId: chair?.id || null,
              toothNumber: tn,
              surfaces,
              status: status === "completed" ? "approved" : "draft",
              durationMinutes: ver.estimatedMinutes || 30,
              agreedPrice: effectivePrice,
              currencyCode: "USD",
              fxSnapshotId: fx.snapshotId,
              reportingPrice: mulDec(effectivePrice, fx.rate, 4),
              externalLabCost: "0.0000",
              approvedBy: status === "completed" ? req.clinicUser.id : null,
              approvedAt: status === "completed" ? whenIso : null,
              performedAt: whenIso,
              notes: notes || null
            }).returning();
            executionId = exec.id;
            createdExecutions.push(exec);
            if (draftInvoice && cmpDec(effectivePrice, "0") > 0) {
              const descText = `${tpl.nameAr} \u2014 Tooth ${tn}${surfaces.length ? ` (${surfaces.join("/")})` : ""}`;
              await tx.insert(invoiceLines).values({
                clinicId,
                invoiceId: draftInvoice.id,
                executionId: exec.id,
                description: descText,
                quantity: "1.0000",
                unitPrice: effectivePrice,
                discountAmount: "0.0000",
                lineTotal: effectivePrice
              });
              const nextSub = normalizeCurrencyDb(addDec(draftInvoice.subtotal, effectivePrice, 4), "USD");
              const nextTotal = normalizeCurrencyDb(subDec(nextSub, draftInvoice.discountAmount, 4), "USD");
              const nextDue = normalizeCurrencyDb(subDec(nextTotal, draftInvoice.paidAmount, 4), "USD");
              [draftInvoice] = await tx.update(patientInvoices).set({
                subtotal: nextSub,
                totalAmount: nextTotal,
                balanceDue: nextDue,
                reportingTotal: nextTotal
              }).where(eq11(patientInvoices.id, draftInvoice.id)).returning();
            }
          }
          const [existingFinding] = await tx.select().from(toothFindings).where(
            and7(
              eq11(toothFindings.odontogramId, odo.id),
              eq11(toothFindings.toothNumber, tn),
              eq11(toothFindings.clinicId, clinicId)
            )
          ).limit(1);
          let savedFinding;
          if (existingFinding) {
            [savedFinding] = await tx.update(toothFindings).set({
              condition,
              surfaces,
              status,
              notes: notes ?? existingFinding.notes,
              executionId: executionId ?? existingFinding.executionId,
              recordedBy: req.clinicUser.id,
              updatedAt: whenIso
            }).where(eq11(toothFindings.id, existingFinding.id)).returning();
          } else {
            [savedFinding] = await tx.insert(toothFindings).values({
              clinicId,
              odontogramId: odo.id,
              patientId,
              toothNumber: tn,
              condition,
              surfaces,
              status,
              notes: notes || null,
              executionId,
              recordedBy: req.clinicUser.id,
              recordedAt: whenIso,
              updatedAt: whenIso
            }).returning();
          }
          updatedFindings.push(savedFinding);
          const [ev] = await tx.insert(toothHistoryEvents).values({
            clinicId,
            patientId,
            toothNumber: tn,
            condition,
            surfaces,
            status,
            executionId,
            procedureName: tpl?.nameAr || condition,
            costUsd: cmpDec(effectivePrice, "0") > 0 ? effectivePrice : null,
            notes: notes || null,
            recordedBy: req.clinicUser.id,
            occurredAt: whenIso
          }).returning();
          createdHistory.push(ev);
        }
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "CHART_PROCEDURE_RECORDED",
          entityType: "odontogram",
          entityId: odo.id,
          afterState: {
            patientId,
            toothNumbers,
            condition,
            status,
            executionCount: createdExecutions.length,
            draftInvoiceId: draftInvoice?.id ?? null
          }
        });
        return {
          findings: updatedFindings,
          executions: createdExecutions,
          historyEvents: createdHistory,
          draftInvoice: draftInvoice ?? null
        };
      });
      res.status(201).json(result);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "").trim() });
        return;
      }
      console.error("Chart procedure failed:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to save chart procedure." });
    }
  }
);
patientFileRouter.get(
  "/patients/:id/prescriptions",
  requirePermission("patients:read"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const rows = await db.select().from(prescriptions).where(and7(eq11(prescriptions.patientId, patientId), eq11(prescriptions.clinicId, clinicId))).orderBy(desc8(prescriptions.issuedAt));
      res.json({ prescriptions: rows });
    } catch (error) {
      console.error("List prescriptions failed:", error);
      res.status(500).json({ error: "Failed to load prescriptions." });
    }
  }
);
patientFileRouter.post(
  "/patients/:id/prescriptions",
  requirePermission("clinical:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const { medications, instructions } = req.body;
      if (!Array.isArray(medications) || medications.length === 0) {
        res.status(400).json({ error: "At least one medication is required." });
        return;
      }
      const created = await withTx(async (tx) => {
        const [patient] = await tx.select({ id: patients.id }).from(patients).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId))).limit(1);
        if (!patient) throw new Error("NOT_FOUND:Patient not found");
        const [row] = await tx.insert(prescriptions).values({
          clinicId,
          patientId,
          dentistId: req.clinicUser.id,
          medications,
          instructions: instructions || null,
          issuedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).returning();
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "PRESCRIPTION_ISSUED",
          entityType: "prescription",
          entityId: row.id,
          afterState: row
        });
        return row;
      });
      res.status(201).json({ prescription: created });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
        res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
        return;
      }
      console.error("Create prescription failed:", error);
      res.status(500).json({ error: "Failed to issue prescription." });
    }
  }
);
patientFileRouter.post(
  "/patients/:id/attachments",
  requirePermission("patients:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const patientId = String(req.params.id);
      const { fileName, mimeType, dataBase64, category = "xray", toothNumber, notes, capturedAt } = req.body;
      if (!fileName || !mimeType || !dataBase64) {
        res.status(400).json({ error: "fileName, mimeType, and dataBase64 are required" });
        return;
      }
      const [patient] = await db.select({ id: patients.id }).from(patients).where(and7(eq11(patients.id, patientId), eq11(patients.clinicId, clinicId))).limit(1);
      if (!patient) {
        res.status(404).json({ error: "Patient not found" });
        return;
      }
      const ext = ALLOWED_MIME_EXT[mimeType];
      if (!ext) {
        res.status(400).json({ error: "\u0646\u0648\u0639 \u0627\u0644\u0645\u0644\u0641 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645. \u0627\u0644\u0645\u0633\u0645\u0648\u062D: PNG, JPG, WEBP, PDF" });
        return;
      }
      const cleanBase64 = dataBase64.includes(",") ? dataBase64.split(",")[1] : dataBase64;
      const buffer = Buffer.from(cleanBase64, "base64");
      if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) {
        res.status(400).json({ error: "File size must be between 1 byte and 12 MB." });
        return;
      }
      if (!verifyMagicBytes(buffer, mimeType)) {
        res.status(400).json({ error: "File content signature does not match declared MIME type." });
        return;
      }
      const digest = sha256Hex(buffer);
      const safeFileName = path6.basename(fileName).replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, "_").slice(0, 120);
      const storageKey = path6.join(clinicId, `${crypto10.randomUUID()}.${ext}`);
      const targetPath = resolveSafeFilePath(storageKey);
      fs5.mkdirSync(path6.dirname(targetPath), { recursive: true, mode: 448 });
      if (toothNumber && !isValidFdiTooth(String(toothNumber))) {
        res.status(400).json({ error: "Invalid tooth" });
        return;
      }
      fs5.writeFileSync(targetPath, buffer);
      const [created] = await db.insert(attachments).values({
        clinicId,
        patientId,
        toothNumber: toothNumber || null,
        fileName: safeFileName,
        mimeType,
        sizeBytes: buffer.length,
        storageKey,
        sha256: digest,
        category,
        notes: notes || null,
        capturedAt: capturedAt || (/* @__PURE__ */ new Date()).toISOString(),
        uploadedBy: req.clinicUser.id
      }).returning();
      await appendAuditLog(db, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "ATTACHMENT_UPLOADED",
        entityType: "attachment",
        entityId: created.id,
        afterState: { fileName: safeFileName, mimeType, sha256: digest, sizeBytes: buffer.length, category }
      });
      res.status(201).json({ attachment: created });
    } catch (error) {
      console.error("Upload attachment failed:", error);
      res.status(500).json({ error: "Failed to store local attachment." });
    }
  }
);
patientFileRouter.get(
  "/attachments/:id/file",
  requirePermission("patients:read"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const attachmentId = String(req.params.id);
      const [att] = await db.select().from(attachments).where(and7(eq11(attachments.id, attachmentId), eq11(attachments.clinicId, clinicId))).limit(1);
      if (!att) {
        res.status(404).json({ error: "Attachment not found" });
        return;
      }
      const fullPath = resolveSafeFilePath(att.storageKey);
      if (!fs5.existsSync(fullPath)) {
        res.status(404).json({ error: "Attachment file missing on local disk" });
        return;
      }
      await withTx(async (tx) => {
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "ATTACHMENT_DOWNLOADED",
          entityType: "attachment",
          entityId: attachmentId,
          afterState: {
            patientId: att.patientId,
            category: att.category,
            mimeType: att.mimeType
          }
        });
      });
      res.setHeader("Content-Type", att.mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
      res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(att.fileName)}"`);
      fs5.createReadStream(fullPath).pipe(res);
    } catch (error) {
      logger.error("serve_attachment_failed", error, { clinicId: req.clinicId });
      res.status(403).json({ error: "Access denied" });
    }
  }
);

// src/routes/system.ts
import crypto11 from "node:crypto";
import { Router as Router7 } from "express";
import { and as and8, eq as eq12 } from "drizzle-orm";
var systemRouter = Router7();
systemRouter.use(requireAuth);
systemRouter.get("/system/info", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const [clinic] = await db.select().from(clinics).where(eq12(clinics.id, clinicId)).limit(1);
    const patientRow = sqlite.prepare("SELECT count(*) AS cnt FROM patients WHERE clinic_id = ?").get(clinicId);
    const auditRow = sqlite.prepare("SELECT count(*) AS cnt FROM audit_logs WHERE clinic_id = ?").get(clinicId);
    const appointmentRow = sqlite.prepare("SELECT count(*) AS cnt FROM appointments WHERE clinic_id = ?").get(clinicId);
    const invoiceRow = sqlite.prepare("SELECT count(*) AS cnt FROM patient_invoices WHERE clinic_id = ?").get(clinicId);
    const tableRow = sqlite.prepare("SELECT count(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get();
    const samplePayload = JSON.stringify({ clinicId, patientCount: patientRow.cnt, auditCount: auditRow.cnt });
    const dbSizeBytes = Buffer.byteLength(samplePayload, "utf8") + patientRow.cnt * 600 + auditRow.cnt * 300;
    const journalMode = sqlite.pragma("journal_mode", { simple: true }) || "wal";
    res.json({
      mode: "offline-local-sqlite-scoped",
      dbPath: "data/clinic.db",
      dbSizeBytes,
      journalMode,
      integrityOk: isSqliteIntegrityOk(),
      tableCount: tableRow.cnt,
      persistenceBackend: "sqlite-local",
      patientCount: patientRow.cnt,
      appointmentCount: appointmentRow.cnt,
      invoiceCount: invoiceRow.cnt,
      auditLogCount: auditRow.cnt,
      backupCount: 1,
      lastBackupAt: clinic?.createdAt ?? null,
      licenseStatus: clinic?.licenseKey ? "licensed" : "local-evaluation",
      licenseKeyMasked: clinic?.licenseKey ? `****-${clinic.licenseKey.slice(-4)}` : null,
      appVersion: "2.0.0-offline"
    });
  } catch (error) {
    console.error("System info failed:", error);
    res.status(500).json({ error: "Failed to inspect local system info." });
  }
});
systemRouter.get("/system/export-json", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const clinicRow = sqlite.prepare("SELECT * FROM clinics WHERE id = ?").get(clinicId);
    const branchRows = sqlite.prepare("SELECT * FROM branches WHERE clinic_id = ?").all(clinicId);
    const chairRows = sqlite.prepare("SELECT * FROM chairs WHERE clinic_id = ?").all(clinicId);
    const whRows = sqlite.prepare("SELECT * FROM working_hours WHERE clinic_id = ?").all(clinicId);
    const userRows = sqlite.prepare("SELECT id, clinic_id, branch_id, username, email, full_name, full_name_ar, role, specialty, hourly_rate, is_active, created_at FROM users WHERE clinic_id = ?").all(clinicId);
    const patientRows = sqlite.prepare("SELECT * FROM patients WHERE clinic_id = ?").all(clinicId);
    const medHistRows = sqlite.prepare("SELECT * FROM medical_histories WHERE clinic_id = ?").all(clinicId);
    const apptRows = sqlite.prepare("SELECT * FROM appointments WHERE clinic_id = ?").all(clinicId);
    const invoiceRows = sqlite.prepare("SELECT * FROM patient_invoices WHERE clinic_id = ?").all(clinicId);
    const invoiceLineRows = sqlite.prepare("SELECT * FROM invoice_lines WHERE clinic_id = ?").all(clinicId);
    const paymentRows = sqlite.prepare("SELECT * FROM payments WHERE clinic_id = ?").all(clinicId);
    const cashAccRows = sqlite.prepare("SELECT * FROM cash_accounts WHERE clinic_id = ?").all(clinicId);
    const cashLedgerRows = sqlite.prepare("SELECT * FROM cash_ledger_entries WHERE clinic_id = ?").all(clinicId);
    const materialRows = sqlite.prepare("SELECT * FROM materials WHERE clinic_id = ?").all(clinicId);
    const templateRows = sqlite.prepare("SELECT * FROM procedure_templates WHERE clinic_id = ?").all(clinicId);
    const planRows = sqlite.prepare("SELECT * FROM treatment_plans WHERE clinic_id = ?").all(clinicId);
    const planItemRows = sqlite.prepare("SELECT * FROM treatment_plan_items WHERE clinic_id = ?").all(clinicId);
    const execRows = sqlite.prepare("SELECT * FROM procedure_executions WHERE clinic_id = ?").all(clinicId);
    const exportData = {
      exportVersion: "2.0",
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      clinicId,
      tables: {
        clinics: [clinicRow],
        branches: branchRows,
        chairs: chairRows,
        working_hours: whRows,
        users: userRows,
        patients: patientRows,
        medical_histories: medHistRows,
        appointments: apptRows,
        patient_invoices: invoiceRows,
        invoice_lines: invoiceLineRows,
        payments: paymentRows,
        cash_accounts: cashAccRows,
        cash_ledger_entries: cashLedgerRows,
        materials: materialRows,
        procedure_templates: templateRows,
        treatment_plans: planRows,
        treatment_plan_items: planItemRows,
        procedure_executions: execRows
      }
    };
    await appendAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "CLINIC_JSON_EXPORTED",
      entityType: "clinic",
      entityId: clinicId,
      afterState: { exportedAt: exportData.exportedAt }
    });
    res.json(exportData);
  } catch (error) {
    console.error("JSON export failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u0635\u062F\u064A\u0631 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
  }
});
systemRouter.post("/system/import-json", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const body = req.body;
    if (!body || !body.clinicId || !body.tables) {
      res.status(400).json({ error: "\u0645\u0644\u0641 JSON \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0628\u064A\u0627\u0646\u0627\u062A\u0647 \u0646\u0627\u0642\u0635\u0629." });
      return;
    }
    if (body.clinicId !== clinicId) {
      res.status(400).json({ error: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0641\u064A \u0645\u0644\u0641 \u0627\u0644\u0646\u0633\u062E\u0629 \u0644\u0627 \u064A\u062A\u0637\u0627\u0628\u0642 \u0645\u0639 \u0639\u064A\u0627\u062F\u0629 \u062C\u0644\u0633\u062A\u0643 \u0627\u0644\u062D\u0627\u0644\u064A\u0629. \u062A\u064F\u0631\u0641\u0636 \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0639\u064A\u0627\u062F\u0629 \u0623\u062E\u0631\u0649 \u062D\u0645\u0627\u064A\u0629\u064B \u0644\u0644\u0639\u0632\u0644." });
      return;
    }
    const safetyBackup = await createDatabaseBackup("pre_restore");
    await withTx(async (tx) => {
      const tables = body.tables;
      const scopedTables = [
        "procedure_executions",
        "treatment_plan_items",
        "treatment_plans",
        "procedure_templates",
        "materials",
        "cash_ledger_entries",
        "cash_accounts",
        "payments",
        "invoice_lines",
        "patient_invoices",
        "appointments",
        "medical_histories",
        "patients",
        "chairs",
        "branches"
      ];
      for (const tbl of scopedTables) {
        try {
          sqlite.prepare(`DELETE FROM ${tbl} WHERE clinic_id = ?`).run(clinicId);
        } catch {
        }
      }
      for (const [tbl, rows] of Object.entries(tables)) {
        if (!Array.isArray(rows) || rows.length === 0) continue;
        if (tbl === "clinics") continue;
        const sampleRow = rows[0];
        if (!sampleRow || typeof sampleRow !== "object" || !("clinic_id" in sampleRow)) continue;
        const filteredRows = rows.filter((r) => r.clinic_id === clinicId);
        if (filteredRows.length === 0) continue;
        const cols = Object.keys(filteredRows[0]);
        if (cols.length === 0) continue;
        const colList = cols.map((c) => `"${c}"`).join(", ");
        const placeholders = cols.map(() => "?").join(", ");
        const stmt = sqlite.prepare(`INSERT OR REPLACE INTO "${tbl}" (${colList}) VALUES (${placeholders})`);
        for (const row of filteredRows) {
          const vals = cols.map((c) => row[c] !== void 0 ? row[c] : null);
          try {
            stmt.run(...vals);
          } catch (e) {
            console.error(`Import row failed for table ${tbl}:`, e);
          }
        }
      }
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CLINIC_JSON_IMPORTED",
        entityType: "clinic",
        entityId: clinicId,
        afterState: { safetyBackup: safetyBackup.filename }
      });
    });
    res.json({ ok: true, safetyBackup: safetyBackup.filename });
  } catch (error) {
    console.error("JSON import failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "\u062A\u0639\u0630\u0631 \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
  }
});
systemRouter.get("/audit/verify", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const result = await verifyAuditChain(req.clinicId);
    res.json(result);
  } catch (error) {
    console.error("Audit verify failed:", error);
    res.status(500).json({ error: "Failed to verify audit hash chain." });
  }
});
systemRouter.post("/system/seed-sample", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const [branch] = await db.select().from(branches).where(eq12(branches.clinicId, clinicId)).limit(1);
    const [chair] = await db.select().from(chairs).where(eq12(chairs.clinicId, clinicId)).limit(1);
    if (!branch || !chair) {
      res.status(400).json({ error: "Branch and dental chair must exist before seeding sample patients." });
      return;
    }
    const outcome = await seedFiveSamplePatients(clinicId, branch.id, chair.id, req.clinicUser.id, {
      allowWithRealPatients: true
    });
    res.json({ ok: true, ...outcome });
  } catch (error) {
    console.error("Sample seed failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0646\u0645\u0648\u0630\u062C\u064A\u0629." });
  }
});
systemRouter.post("/system/sample-data/purge", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { confirm } = req.body;
    if (confirm !== "DELETE_SAMPLE_DATA") {
      res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062D\u0630\u0641 \u0627\u0644\u0635\u0631\u064A\u062D \u0642\u0628\u0644 \u0645\u0633\u062D \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0646\u0645\u0648\u0630\u062C\u064A\u0629." });
      return;
    }
    const purgedCount = await withTx(async (tx) => {
      const sampleRows = sqlite.prepare("SELECT id FROM patients WHERE clinic_id = ? AND is_sample = 1").all(clinicId);
      if (sampleRows.length === 0) return 0;
      const ids = sampleRows.map((r) => r.id);
      const placeholders = ids.map(() => "?").join(",");
      sqlite.prepare(`DELETE FROM cash_ledger_entries WHERE clinic_id = ? AND reference_type = 'refund' AND reference_id IN (SELECT id FROM refunds WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM refunds WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM credit_notes WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cash_ledger_entries WHERE clinic_id = ? AND reference_type = 'payment' AND (reference_id IN (SELECT id FROM payments WHERE clinic_id = ? AND patient_id IN (${placeholders})) OR reference_id IN (SELECT id FROM patient_invoices WHERE clinic_id = ? AND patient_id IN (${placeholders})))`).run(clinicId, clinicId, ...ids, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM payments WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM invoice_lines WHERE clinic_id = ? AND invoice_id IN (SELECT id FROM patient_invoices WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patient_invoices WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cost_snapshots WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM material_consumptions WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM execution_staff_times WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM stock_reservations WHERE clinic_id = ? AND execution_id IN (SELECT id FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM procedure_executions WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cost_estimate_items WHERE estimate_id IN (SELECT id FROM cost_estimates WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM cost_estimates WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM treatment_plan_items WHERE clinic_id = ? AND plan_id IN (SELECT id FROM treatment_plans WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM treatment_plans WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM clinical_note_versions WHERE clinic_id = ? AND clinical_note_id IN (SELECT id FROM clinical_notes WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders})))`).run(clinicId, clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM clinical_notes WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM diagnoses WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM vital_signs WHERE clinic_id = ? AND encounter_id IN (SELECT id FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM tooth_history_events WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM tooth_findings WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM odontograms WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM consents WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM prescriptions WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM attachments WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM encounters WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM notification_delivery_logs WHERE clinic_id = ? AND job_id IN (SELECT id FROM notification_jobs WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM notification_jobs WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patient_notification_preferences WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM appointment_status_history WHERE clinic_id = ? AND appointment_id IN (SELECT id FROM appointments WHERE clinic_id = ? AND patient_id IN (${placeholders}))`).run(clinicId, clinicId, ...ids);
      sqlite.prepare(`DELETE FROM appointments WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM allergies WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patient_medications WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM medical_history_versions WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM medical_histories WHERE clinic_id = ? AND patient_id IN (${placeholders})`).run(clinicId, ...ids);
      sqlite.prepare(`DELETE FROM patients WHERE clinic_id = ? AND is_sample = 1`).run(clinicId);
      const cashRows = sqlite.prepare("SELECT id FROM cash_accounts WHERE clinic_id = ?").all(clinicId);
      for (const acc of cashRows) {
        const ledgerSum = sqlite.prepare("SELECT COALESCE(SUM(CAST(amount AS REAL)), 0) AS total FROM cash_ledger_entries WHERE clinic_id = ? AND cash_account_id = ?").get(clinicId, acc.id);
        sqlite.prepare("UPDATE cash_accounts SET current_balance = ? WHERE id = ? AND clinic_id = ?").run(Number(ledgerSum.total || 0).toFixed(4), acc.id, clinicId);
      }
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "SAMPLE_DATA_PURGED",
        entityType: "clinic",
        entityId: clinicId,
        afterState: { purgedPatients: ids.length }
      });
      return ids.length;
    });
    res.json({ ok: true, purgedPatients: purgedCount });
  } catch (error) {
    console.error("Purge sample data failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0630\u0641 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0646\u0645\u0648\u0630\u062C\u064A\u0629." });
  }
});
systemRouter.post("/system/reset-clinic", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { confirm } = req.body;
    if (confirm !== "RESET_LOCAL_CLINIC") {
      res.status(400).json({ error: "\u064A\u062C\u0628 \u0643\u062A\u0627\u0628\u0629 RESET_LOCAL_CLINIC \u0644\u0644\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0646\u0647\u0627\u0626\u064A \u0642\u0628\u0644 \u0625\u0639\u0627\u062F\u0629 \u062A\u0639\u064A\u064A\u0646 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
      return;
    }
    const safetyBackup = await createDatabaseBackup("pre_restore");
    await withTx(async (tx) => {
      const scopedTables = [
        "refunds",
        "credit_notes",
        "cash_ledger_entries",
        "cash_shift_closings",
        "payments",
        "invoice_lines",
        "patient_invoices",
        "expenses",
        "cost_snapshots",
        "material_consumptions",
        "execution_staff_times",
        "procedure_executions",
        "treatment_plan_items",
        "treatment_plans",
        "clinical_note_versions",
        "clinical_notes",
        "diagnoses",
        "vital_signs",
        "encounters",
        "notification_delivery_logs",
        "notification_jobs",
        "patient_notification_preferences",
        "appointment_status_history",
        "appointments",
        "tooth_history_events",
        "tooth_findings",
        "odontograms",
        "consents",
        "prescriptions",
        "attachments",
        "allergies",
        "patient_medications",
        "medical_history_versions",
        "medical_histories",
        "patients",
        "stock_movements",
        "stock_reservations",
        "lots",
        "goods_receipts",
        "purchase_invoice_lines",
        "purchase_invoices"
      ];
      for (const tbl of scopedTables) {
        try {
          sqlite.prepare(`DELETE FROM ${tbl} WHERE clinic_id = ?`).run(clinicId);
        } catch {
        }
      }
      sqlite.prepare("UPDATE cash_accounts SET current_balance = ? WHERE clinic_id = ?").run("0.0000", clinicId);
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "CLINIC_LOCAL_RESET",
        entityType: "clinic",
        entityId: clinicId,
        afterState: { safetyBackup: safetyBackup.filename }
      });
    });
    res.json({ ok: true, safetyBackup });
  } catch (error) {
    console.error("Reset clinic failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0639\u0627\u062F\u0629 \u062A\u0639\u064A\u064A\u0646 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
  }
});
var SEARCH_CATEGORY_PERMISSIONS = {
  patients: "patients:read",
  invoices: "finance:read",
  appointments: "appointments:manage",
  materials: "inventory:read"
};
var ALL_SEARCH_CATEGORIES = [
  "patients",
  "invoices",
  "appointments",
  "materials"
];
function isSearchCategory(value) {
  return Object.prototype.hasOwnProperty.call(SEARCH_CATEGORY_PERMISSIONS, value);
}
systemRouter.get(
  "/search",
  requireAnyPermission("patients:read", "finance:read", "appointments:manage", "inventory:read"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const rawQ = String(req.query.q || "").trim();
      const rawTypesParam = String(req.query.types ?? req.query.scope ?? "").trim();
      let selectedCategories;
      if (rawTypesParam) {
        const requested = rawTypesParam.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
        if (requested.length === 0) {
          res.status(400).json({ error: "Invalid search types filter." });
          return;
        }
        const invalid = requested.filter((t) => !isSearchCategory(t));
        if (invalid.length > 0) {
          res.status(400).json({ error: `Invalid search category: ${invalid.join(", ")}` });
          return;
        }
        const typedRequested = Array.from(new Set(requested));
        const forbidden = typedRequested.filter(
          (category) => !hasPermission(req, SEARCH_CATEGORY_PERMISSIONS[category])
        );
        if (forbidden.length > 0) {
          const needed = forbidden.map((c) => SEARCH_CATEGORY_PERMISSIONS[c]).join(", ");
          res.status(403).json({
            error: `Forbidden: Missing required permission (${needed})`
          });
          return;
        }
        selectedCategories = typedRequested;
      } else {
        selectedCategories = ALL_SEARCH_CATEGORIES.filter(
          (category) => hasPermission(req, SEARCH_CATEGORY_PERMISSIONS[category])
        );
      }
      const canPatients = selectedCategories.includes("patients");
      const canInvoices = selectedCategories.includes("invoices");
      const canAppointments = selectedCategories.includes("appointments");
      const canMaterials = selectedCategories.includes("materials");
      if (!rawQ) {
        const recentPatients = canPatients ? sqlite.prepare(
          `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
                 FROM patients WHERE clinic_id = ? ORDER BY created_at DESC LIMIT 6`
        ).all(clinicId) : [];
        res.json({ patients: recentPatients, invoices: [], appointments: [], materials: [] });
        return;
      }
      const like = `%${rawQ}%`;
      const qDigits = normalizePhoneForCompare(rawQ);
      const patientHitsMap = /* @__PURE__ */ new Map();
      if (canPatients) {
        const sanitizedFts = rawQ.replace(/["'*():^~-]/g, " ").trim().split(/\s+/).filter(Boolean).map((t) => `"${t}"*`).join(" ");
        if (sanitizedFts) {
          try {
            const ftsRows = sqlite.prepare(
              `SELECT p.id, p.file_number, p.full_name, p.full_name_ar, p.phone, p.blood_type
                 FROM patients_fts f
                 JOIN patients p ON p.id = f.patient_id
                 WHERE patients_fts MATCH ? AND p.clinic_id = ? AND p.archived_at IS NULL
                 LIMIT 15`
            ).all(sanitizedFts, clinicId);
            for (const row of ftsRows) patientHitsMap.set(row.id, row);
          } catch {
          }
        }
        const likeRows = sqlite.prepare(
          `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
             FROM patients
             WHERE clinic_id = ? AND archived_at IS NULL
               AND (full_name_ar LIKE ? OR full_name LIKE ? OR phone LIKE ? OR file_number LIKE ?)
             LIMIT 15`
        ).all(clinicId, like, like, like, like);
        for (const row of likeRows) {
          if (!patientHitsMap.has(row.id)) patientHitsMap.set(row.id, row);
        }
        if (qDigits.length >= 3) {
          const phoneDigitsLike = `%${qDigits}%`;
          const normPhoneRows = sqlite.prepare(
            `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
               FROM patients
               WHERE clinic_id = ? AND archived_at IS NULL
                 AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '') LIKE ?
               LIMIT 15`
          ).all(clinicId, phoneDigitsLike);
          for (const row of normPhoneRows) {
            if (!patientHitsMap.has(row.id)) patientHitsMap.set(row.id, row);
          }
        }
      }
      const patientHits = Array.from(patientHitsMap.values()).sort((a, b) => comparePatientFileNumber(a.file_number, b.file_number)).slice(0, 15);
      const invoiceHits = canInvoices ? sqlite.prepare(
        `SELECT i.id, i.invoice_number, i.total_amount, i.balance_due, i.status, i.patient_id, p.full_name_ar AS patient_name
               FROM patient_invoices i
               JOIN patients p ON p.id = i.patient_id AND p.clinic_id = ?
               WHERE i.clinic_id = ? AND (i.invoice_number LIKE ? OR p.full_name_ar LIKE ?)
               ORDER BY i.issued_at DESC LIMIT 6`
      ).all(clinicId, clinicId, like, like) : [];
      const apptHits = canAppointments ? sqlite.prepare(
        `SELECT a.id, a.reason, a.start_time, a.status, a.patient_id, p.full_name_ar AS patient_name
               FROM appointments a
               JOIN patients p ON p.id = a.patient_id AND p.clinic_id = ?
               WHERE a.clinic_id = ? AND (a.reason LIKE ? OR p.full_name_ar LIKE ?)
               ORDER BY a.start_time DESC LIMIT 6`
      ).all(clinicId, clinicId, like, like) : [];
      const materialHits = canMaterials ? sqlite.prepare(
        `SELECT id, sku, name, name_ar, category
               FROM materials
               WHERE clinic_id = ? AND (sku LIKE ? OR name LIKE ? OR name_ar LIKE ?)
               LIMIT 6`
      ).all(clinicId, like, like, like) : [];
      res.json({
        patients: patientHits,
        invoices: invoiceHits,
        appointments: apptHits,
        materials: materialHits
      });
    } catch (error) {
      console.error("Global search failed:", error);
      res.status(500).json({ error: "Search failed." });
    }
  }
);
systemRouter.post(
  "/patients/import-csv",
  requirePermission("patients:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const optionalKeyRaw = (req.header("Idempotency-Key") ?? "").trim();
      const optionalKey = optionalKeyRaw && optionalKeyRaw.length <= 128 ? optionalKeyRaw : null;
      const { csvText } = req.body;
      if (!csvText || typeof csvText !== "string" || !csvText.trim()) {
        res.status(400).json({ error: "\u0645\u062D\u062A\u0648\u0649 \u0645\u0644\u0641 CSV \u0641\u0627\u0631\u063A." });
        return;
      }
      if (csvText.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: "\u064A\u062A\u062C\u0627\u0648\u0632 \u062D\u062C\u0645 \u0645\u0644\u0641 CSV \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 (5 \u0645\u064A\u063A\u0627\u0628\u0627\u064A\u062A)." });
        return;
      }
      const parseCsvRow = (line) => {
        const result = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (inQuotes) {
            if (ch === '"' && line[i + 1] === '"') {
              cur += '"';
              i++;
            } else if (ch === '"') {
              inQuotes = false;
            } else {
              cur += ch;
            }
          } else if (ch === '"') {
            inQuotes = true;
          } else if (ch === ",") {
            result.push(cur.trim());
            cur = "";
          } else {
            cur += ch;
          }
        }
        result.push(cur.trim());
        return { cols: result, unterminatedQuotes: inQuotes };
      };
      const sanitizeTextCell = (val) => {
        const trimmed = val.trim();
        if (/^[=@\t\r]/.test(trimmed)) return `'${trimmed}`;
        return trimmed;
      };
      const rawLines = csvText.replace(/^\uFEFF/, "").split(/\r?\n/);
      const nonEmptyLines = [];
      for (let i = 0; i < rawLines.length; i++) {
        const trimmed = rawLines[i].trim();
        if (trimmed) {
          nonEmptyLines.push({ rowNumber: i + 1, text: trimmed });
        }
      }
      if (nonEmptyLines.length < 2) {
        res.status(400).json({ error: "\u064A\u062C\u0628 \u0623\u0646 \u064A\u062D\u062A\u0648\u064A \u0645\u0644\u0641 CSV \u0639\u0644\u0649 \u0633\u0637\u0631 \u0627\u0644\u0639\u0646\u0627\u0648\u064A\u0646 \u0648\u0635\u0641 \u0645\u0631\u064A\u0636 \u0648\u0627\u062D\u062F \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644." });
        return;
      }
      if (nonEmptyLines.length - 1 > 500) {
        res.status(400).json({ error: "\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0641\u064A \u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629 \u0647\u0648 500 \u0635\u0641." });
        return;
      }
      const headerParse = parseCsvRow(nonEmptyLines[0].text);
      if (headerParse.unterminatedQuotes) {
        res.status(400).json({ error: "\u0633\u0637\u0631 \u0639\u0646\u0627\u0648\u064A\u0646 CSV \u064A\u062D\u062A\u0648\u064A \u0639\u0644\u0649 \u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0642\u062A\u0628\u0627\u0633 \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644\u0629." });
        return;
      }
      const headers = headerParse.cols.map((h) => h.trim().toLowerCase());
      const idx = (names) => headers.findIndex((h) => names.includes(h));
      const iNameAr = idx(["full_name_ar", "fullnamear", "name_ar", "name", "\u0627\u0644\u0627\u0633\u0645"]);
      const iNameEn = idx(["full_name", "fullname", "name_en"]);
      const iPhone = idx(["phone", "mobile", "tel", "\u0627\u0644\u0647\u0627\u062A\u0641"]);
      const iGender = idx(["gender", "sex", "\u0627\u0644\u062C\u0646\u0633"]);
      const iDob = idx(["date_of_birth", "dob", "dateofbirth", "\u062A\u0627\u0631\u064A\u062E_\u0627\u0644\u0645\u064A\u0644\u0627\u062F"]);
      const iBlood = idx(["blood_type", "bloodtype", "\u0641\u0635\u064A\u0644\u0629_\u0627\u0644\u062F\u0645"]);
      const iAddress = idx(["address", "\u0627\u0644\u0639\u0646\u0648\u0627\u0646"]);
      if (iNameAr < 0 || iPhone < 0) {
        res.status(400).json({
          error: "\u064A\u062C\u0628 \u0623\u0646 \u064A\u062A\u0636\u0645\u0646 \u0645\u0644\u0641 CSV \u0639\u0645\u0648\u062F\u064A \u0627\u0644\u0627\u0633\u0645 (full_name_ar \u0623\u0648 name) \u0648\u0627\u0644\u0647\u0627\u062A\u0641 (phone)."
        });
        return;
      }
      const endpoint = "/api/v1/patients/import-csv";
      const requestHash = crypto11.createHash("sha256").update(`${endpoint}:${csvText.replace(/^\uFEFF/, "")}`).digest("hex");
      const outcome = await withTx(async (tx) => {
        if (optionalKey) {
          const [existingIdem] = await tx.select().from(idempotencyKeys).where(and8(eq12(idempotencyKeys.clinicId, clinicId), eq12(idempotencyKeys.key, optionalKey))).limit(1);
          if (existingIdem) {
            if (existingIdem.endpoint !== endpoint || existingIdem.requestHash !== null && existingIdem.requestHash !== requestHash) {
              throw new Error("IDEMPOTENCY_CONFLICT:\u0645\u0641\u062A\u0627\u062D \u0645\u0646\u0639 \u0627\u0644\u062A\u0643\u0631\u0627\u0631 \u0645\u0633\u062A\u062E\u062F\u0645 \u0645\u0633\u0628\u0642\u0627\u064B \u0644\u0637\u0644\u0628 \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0645\u062E\u062A\u0644\u0641.");
            }
            return {
              statusCode: existingIdem.statusCode,
              responseBody: existingIdem.responseBody
            };
          }
        }
        const [branch] = await tx.select().from(branches).where(eq12(branches.clinicId, clinicId)).limit(1);
        const existingRows = await tx.select({
          fileNumber: patients.fileNumber,
          phone: patients.phone,
          archivedAt: patients.archivedAt
        }).from(patients).where(eq12(patients.clinicId, clinicId));
        const usedFileNumbers = /* @__PURE__ */ new Set();
        const existingPhones = /* @__PURE__ */ new Set();
        let maxNum = 1e3;
        for (const existing of existingRows) {
          usedFileNumbers.add(existing.fileNumber);
          const m = /^PT-(\d+)$/i.exec(existing.fileNumber.trim());
          if (m) {
            const n = Number(m[1]);
            if (Number.isFinite(n) && n > maxNum) maxNum = n;
          }
          if (!existing.archivedAt) {
            const norm = normalizePhoneForCompare(existing.phone);
            if (norm) existingPhones.add(norm);
          }
        }
        let nextNum = Math.max(1001, maxNum + 1);
        const seenPhonesInFile = /* @__PURE__ */ new Set();
        const rejectedRows = [];
        const importedPatients = [];
        for (let i = 1; i < nonEmptyLines.length; i++) {
          const { rowNumber, text: text2 } = nonEmptyLines[i];
          const parsed = parseCsvRow(text2);
          const rowReasons = [];
          if (parsed.unterminatedQuotes) {
            rowReasons.push('\u062A\u0646\u0633\u064A\u0642 \u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u0627\u0642\u062A\u0628\u0627\u0633 (") \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644');
            rejectedRows.push({ rowNumber, reasons: rowReasons, reasonText: rowReasons.join("\u061B ") });
            continue;
          }
          if (parsed.cols.length !== headers.length) {
            rowReasons.push(
              `\u0639\u062F\u062F \u0627\u0644\u0623\u0639\u0645\u062F\u0629 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D (\u0627\u0644\u0645\u062A\u0648\u0642\u0639 ${headers.length} \u0648\u0627\u0644\u0645\u0648\u062C\u0648\u062F ${parsed.cols.length})`
            );
            rejectedRows.push({ rowNumber, reasons: rowReasons, reasonText: rowReasons.join("\u061B ") });
            continue;
          }
          const cols = parsed.cols;
          const rawNameAr = (cols[iNameAr] ?? "").trim();
          const rawNameEn = iNameEn >= 0 ? (cols[iNameEn] ?? "").trim() : "";
          const rawPhone = (cols[iPhone] ?? "").trim();
          const rawGender = iGender >= 0 ? (cols[iGender] ?? "").trim() : "";
          const rawDob = iDob >= 0 ? (cols[iDob] ?? "").trim() : "";
          const rawBlood = iBlood >= 0 ? (cols[iBlood] ?? "").trim() : "";
          const rawAddress = iAddress >= 0 ? (cols[iAddress] ?? "").trim() : "";
          if (!rawNameAr) {
            rowReasons.push("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0645\u0637\u0644\u0648\u0628");
          } else if (!isWithinLength(rawNameAr, TEXT_LIMITS.shortName)) {
            rowReasons.push("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 (120 \u062D\u0631\u0641\u0627\u064B)");
          }
          if (rawNameEn && !isWithinLength(rawNameEn, TEXT_LIMITS.shortName)) {
            rowReasons.push("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 (120 \u062D\u0631\u0641\u0627\u064B)");
          }
          if (rawAddress && !isWithinLength(rawAddress, TEXT_LIMITS.address)) {
            rowReasons.push("\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 (250 \u062D\u0631\u0641\u0627\u064B)");
          }
          let normPhone = "";
          if (!rawPhone) {
            rowReasons.push("\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0637\u0644\u0648\u0628");
          } else if (/^[=@\t\r]/.test(rawPhone) || !isValidPhone(rawPhone)) {
            rowReasons.push(`\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D (${rawPhone})`);
          } else {
            normPhone = normalizePhoneForCompare(rawPhone);
            if (existingPhones.has(normPhone)) {
              rowReasons.push(`\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0643\u0631\u0631 \u0648\u0645\u0648\u062C\u0648\u062F \u0645\u0633\u0628\u0642\u0627\u064B \u0641\u064A \u0627\u0644\u0639\u064A\u0627\u062F\u0629 (${rawPhone})`);
            } else if (seenPhonesInFile.has(normPhone)) {
              rowReasons.push(`\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0643\u0631\u0631 \u062F\u0627\u062E\u0644 \u0645\u0644\u0641 CSV (${rawPhone})`);
            }
          }
          const genderCheck = validatePatientGender(rawGender);
          if (!genderCheck.valid) {
            rowReasons.push(`\u0642\u064A\u0645\u0629 \u0627\u0644\u062C\u0646\u0633 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629 (${rawGender})\u061B \u0627\u0644\u0645\u0633\u0645\u0648\u062D: male/female`);
          }
          const dobCheck = validatePastOrTodayDob(rawDob);
          if (!dobCheck.valid) {
            rowReasons.push(dobCheck.reason || `\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D (${rawDob})`);
          }
          const bloodCheck = validateBloodType(rawBlood);
          if (!bloodCheck.valid) {
            rowReasons.push(`\u0641\u0635\u064A\u0644\u0629 \u0627\u0644\u062F\u0645 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 (${rawBlood})\u061B \u0627\u0644\u0645\u0633\u0645\u0648\u062D: O\xB1, A\xB1, B\xB1, AB\xB1 \u0641\u0642\u0637`);
          }
          if (rowReasons.length > 0) {
            rejectedRows.push({
              rowNumber,
              reasons: rowReasons,
              reasonText: rowReasons.join("\u061B ")
            });
            continue;
          }
          seenPhonesInFile.add(normPhone);
          existingPhones.add(normPhone);
          while (usedFileNumbers.has(`PT-${nextNum}`)) nextNum++;
          const fileNumber = `PT-${nextNum++}`;
          usedFileNumbers.add(fileNumber);
          const safeNameAr = sanitizeTextCell(rawNameAr);
          const safeNameEn = sanitizeTextCell(rawNameEn || rawNameAr);
          const [p] = await tx.insert(patients).values({
            clinicId,
            branchId: req.clinicUser.branchId || branch?.id || null,
            fileNumber,
            fullName: safeNameEn,
            fullNameAr: safeNameAr,
            phone: rawPhone,
            gender: genderCheck.normalized,
            dateOfBirth: dobCheck.normalized,
            bloodType: bloodCheck.normalized,
            address: rawAddress ? sanitizeTextCell(rawAddress) : null,
            isSample: false
          }).returning();
          await tx.insert(medicalHistories).values({
            clinicId,
            patientId: p.id,
            bloodType: bloodCheck.normalized,
            updatedBy: req.clinicUser.id
          });
          await tx.insert(odontograms).values({
            clinicId,
            patientId: p.id,
            scheme: "FDI",
            dentitionType: "permanent"
          });
          importedPatients.push({
            id: p.id,
            fileNumber: p.fileNumber,
            fullNameAr: p.fullNameAr,
            phone: p.phone
          });
        }
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "PATIENTS_CSV_IMPORTED",
          entityType: "patient",
          entityId: clinicId,
          afterState: {
            importedCount: importedPatients.length,
            rejectedCount: rejectedRows.length
          }
        });
        const statusCode = importedPatients.length > 0 ? 201 : 200;
        const responseBody = {
          imported: importedPatients.length,
          rejected: rejectedRows.length,
          totalRows: nonEmptyLines.length - 1,
          rejectedRows,
          importedPatients
        };
        if (optionalKey) {
          await tx.insert(idempotencyKeys).values({
            clinicId,
            key: optionalKey,
            endpoint,
            requestHash,
            statusCode,
            responseBody
          });
        }
        return { statusCode, responseBody };
      });
      res.status(outcome.statusCode).json(outcome.responseBody);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("IDEMPOTENCY_CONFLICT:")) {
        res.status(409).json({ error: error.message.replace("IDEMPOTENCY_CONFLICT:", "") });
        return;
      }
      console.error("CSV import failed:", error);
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u0636\u0649 \u0645\u0646 \u0645\u0644\u0641 CSV." });
    }
  }
);

// src/routes/costEstimator.ts
import { Router as Router8 } from "express";
import { and as and9, desc as desc9, eq as eq13 } from "drizzle-orm";

// src/lib/costEstimator.ts
function inferToothAnatomy(rawTooth) {
  const cleaned = String(rawTooth ?? "").trim();
  if (!isValidFdiTooth(cleaned)) {
    return {
      valid: false,
      toothNumber: cleaned,
      arch: "upper",
      toothType: "molar",
      defaultCanals: 1,
      labelAr: "\u0631\u0642\u0645 \u0633\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI",
      labelEn: "Invalid FDI tooth number"
    };
  }
  const q = Number(cleaned[0]);
  const pos = Number(cleaned[1]);
  const arch = q === 1 || q === 2 || q === 5 || q === 6 ? "upper" : "lower";
  const isPrimary = q >= 5 && q <= 8;
  if (isPrimary) {
    return {
      valid: true,
      toothNumber: cleaned,
      arch,
      toothType: "primary",
      defaultCanals: pos >= 4 ? 3 : 1,
      labelAr: arch === "upper" ? "\u0633\u0646 \u0644\u0628\u0646\u064A \u0639\u0644\u0648\u064A" : "\u0633\u0646 \u0644\u0628\u0646\u064A \u0633\u0641\u0644\u064A",
      labelEn: arch === "upper" ? "Upper primary tooth" : "Lower primary tooth"
    };
  }
  if (pos >= 6) {
    return {
      valid: true,
      toothNumber: cleaned,
      arch,
      toothType: "molar",
      defaultCanals: arch === "upper" ? 3 : 3,
      labelAr: arch === "upper" ? pos === 7 ? "\u0631\u062D\u0649 \u062B\u0627\u0646\u064A\u0629 \u0639\u0644\u0648\u064A\u0629" : pos === 6 ? "\u0631\u062D\u0649 \u0623\u0648\u0644\u0649 \u0639\u0644\u0648\u064A\u0629" : "\u0636\u0631\u0633 \u0639\u0642\u0644 \u0639\u0644\u0648\u064A" : pos === 7 ? "\u0631\u062D\u0649 \u062B\u0627\u0646\u064A\u0629 \u0633\u0641\u0644\u064A\u0629" : pos === 6 ? "\u0631\u062D\u0649 \u0623\u0648\u0644\u0649 \u0633\u0641\u0644\u064A\u0629" : "\u0636\u0631\u0633 \u0639\u0642\u0644 \u0633\u0641\u0644\u064A",
      labelEn: arch === "upper" ? pos === 7 ? "Upper second molar" : pos === 6 ? "Upper first molar" : "Upper third molar" : pos === 7 ? "Lower second molar" : pos === 6 ? "Lower first molar" : "Lower third molar"
    };
  }
  if (pos === 4 || pos === 5) {
    return {
      valid: true,
      toothNumber: cleaned,
      arch,
      toothType: "premolar",
      defaultCanals: arch === "upper" && pos === 4 ? 2 : 1,
      labelAr: arch === "upper" ? "\u0636\u0627\u062D\u0643 \u0639\u0644\u0648\u064A" : "\u0636\u0627\u062D\u0643 \u0633\u0641\u0644\u064A",
      labelEn: arch === "upper" ? "Upper premolar" : "Lower premolar"
    };
  }
  return {
    valid: true,
    toothNumber: cleaned,
    arch,
    toothType: "anterior",
    defaultCanals: 1,
    labelAr: arch === "upper" ? "\u0633\u0646 \u0623\u0645\u0627\u0645\u064A \u0639\u0644\u0648\u064A" : "\u0633\u0646 \u0623\u0645\u0627\u0645\u064A \u0633\u0641\u0644\u064A",
    labelEn: arch === "upper" ? "Upper anterior tooth" : "Lower anterior tooth"
  };
}
function surfaceMultiplier(surfaces) {
  switch (surfaces) {
    case "O":
      return 1;
    case "MO":
    case "DO":
      return 2;
    case "MOD":
      return 3;
    default:
      return 1;
  }
}
var DEFAULT_PRICE_BOOK_SEEDS = [
  // RCT Materials
  { code: "PB-ENDO-FILE", name: "Rotary Endodontic File", nameAr: "\u0645\u0628\u0631\u062F \u0631\u0648\u062A\u0627\u0631\u064A \u0644\u0639\u0644\u0627\u062C \u0627\u0644\u0639\u0635\u0628", category: "material", unit: "\u0645\u0644\u0641/\u0642\u0646\u0627\u0629", packSize: "6 files/pack", unitsPerPack: "6", packPrice: "18.00" },
  { code: "PB-ENDO-IRR", name: "Irrigation Solutions (NaOCl/EDTA)", nameAr: "\u0645\u062D\u0627\u0644\u064A\u0644 \u0625\u0631\u0648\u0627\u0621 \u0648\u063A\u0633\u064A\u0644 \u0623\u0642\u0646\u064A\u0629", category: "material", unit: "\u0642\u0646\u0627\u0629", packSize: "100 ml", unitsPerPack: "20", packPrice: "10.00" },
  { code: "PB-ENDO-GP", name: "Gutta-Percha Cones", nameAr: "\u0623\u0642\u0645\u0627\u0639 \u063A\u0648\u062A\u0627\u0628\u064A\u0631\u0643\u0627", category: "material", unit: "\u0642\u0646\u0627\u0629", packSize: "60 cones", unitsPerPack: "60", packPrice: "12.00" },
  { code: "PB-SEAL-BIO", name: "Bioceramic Sealer", nameAr: "\u0628\u0627\u064A\u0648 \u0633\u064A\u0631\u0627\u0645\u064A\u0643 \u0633\u064A\u0644\u0631", category: "material", unit: "\u062C\u0631\u0639\u0629 \u0642\u0646\u0627\u0629", packSize: "1 syringe (20 doses)", unitsPerPack: "20", packPrice: "60.00" },
  { code: "PB-SEAL-EPX", name: "Epoxy Resin Sealer", nameAr: "\u0633\u064A\u0644\u0631 \u0625\u064A\u0628\u0648\u0643\u0633\u064A (\u0628\u062F\u064A\u0644)", category: "material", unit: "\u062C\u0631\u0639\u0629 \u0642\u0646\u0627\u0629", packSize: "1 tube (30 doses)", unitsPerPack: "30", packPrice: "30.00" },
  { code: "PB-SEAL-ZOE", name: "ZOE Root Sealer", nameAr: "\u0633\u064A\u0644\u0631 \u0623\u0643\u0633\u064A\u062F \u0627\u0644\u0632\u0646\u0643 \u0648\u0627\u0644\u0623\u0648\u062C\u064A\u0646\u0648\u0644", category: "material", unit: "\u062C\u0631\u0639\u0629 \u0642\u0646\u0627\u0629", packSize: "1 bottle (40 doses)", unitsPerPack: "40", packPrice: "16.00" },
  { code: "PB-ENDO-PP", name: "Paper Points", nameAr: "\u0646\u0642\u0627\u0637 \u0648\u0631\u0642\u064A\u0629 \u062A\u062C\u0641\u064A\u0641", category: "material", unit: "\u0645\u062C\u0645\u0648\u0639\u0629 \u0642\u0646\u0627\u0629", packSize: "100 points", unitsPerPack: "25", packPrice: "5.00" },
  { code: "PB-TMP-FILL", name: "Temporary Filling", nameAr: "\u062D\u0634\u0648\u0629 \u0645\u0624\u0642\u062A\u0629", category: "material", unit: "\u062A\u0637\u0628\u064A\u0642", packSize: "1 jar (40 apps)", unitsPerPack: "40", packPrice: "12.00" },
  { code: "PB-RUB-DAM", name: "Rubber Dam & Isolation", nameAr: "\u0639\u0627\u0632\u0644 \u0645\u0637\u0627\u0637\u064A \u0648\u0623\u062F\u0648\u0627\u062A \u0639\u0632\u0644", category: "consumable", unit: "\u0637\u0642\u0645", packSize: "36 sheets", unitsPerPack: "36", packPrice: "18.00" },
  // Composite Filling Materials
  { code: "PB-COMP-SYR", name: "Nanohybrid Composite Resin", nameAr: "\u062D\u0634\u0648\u0629 \u0643\u0645\u0628\u0648\u0632\u062A \u062A\u062C\u0645\u064A\u0644\u064A\u0629", category: "material", unit: "\u0633\u0637\u062D", packSize: "4g syringe (~16 surfaces)", unitsPerPack: "16", packPrice: "32.00" },
  { code: "PB-COMP-BOND", name: "Etch & Bonding System", nameAr: "\u0625\u062A\u0634 \u0648\u0628\u0648\u0646\u062F\u0646\u063A", category: "material", unit: "\u0633\u0637\u062D", packSize: "1 kit (40 apps)", unitsPerPack: "40", packPrice: "40.00" },
  { code: "PB-COMP-MATX", name: "Matrix Band & Wedge", nameAr: "\u0645\u0635\u0641\u0648\u0641\u0629 \u0648\u0648\u062A\u062F \u062A\u0634\u0631\u064A\u062D\u064A", category: "consumable", unit: "\u0637\u0642\u0645", packSize: "50 sets", unitsPerPack: "50", packPrice: "20.00" },
  { code: "PB-COMP-POL", name: "Finishing & Polishing Discs", nameAr: "\u0623\u0642\u0631\u0627\u0635 \u062A\u0634\u0637\u064A\u0628 \u0648\u062A\u0644\u0645\u064A\u0639", category: "consumable", unit: "\u0637\u0642\u0645", packSize: "30 sets", unitsPerPack: "30", packPrice: "15.00" },
  // Crown & Prosthodontic Lab Fees (Editable examples; Zirconia lab fee = $25 as requested)
  { code: "PB-LAB-ZIRC", name: "Zirconia Crown Lab Fee", nameAr: "\u0623\u062C\u0631 \u0645\u062E\u0628\u0631 \u062A\u0627\u062C \u0632\u064A\u0631\u0643\u0648\u0646", category: "lab", unit: "\u0648\u062D\u062F\u0629", packSize: "1 crown", unitsPerPack: "1", packPrice: "25.00", supplierName: "\u0645\u062E\u0628\u0631 \u0627\u0641\u062A\u0631\u0627\u0636\u064A (\u0642\u0627\u0628\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644)" },
  { code: "PB-LAB-PFM", name: "Metal-Ceramic (PFM) Lab Fee", nameAr: "\u0623\u062C\u0631 \u0645\u062E\u0628\u0631 \u062A\u0627\u062C \u0645\u0639\u062F\u0646-\u062E\u0632\u0641", category: "lab", unit: "\u0648\u062D\u062F\u0629", packSize: "1 crown", unitsPerPack: "1", packPrice: "15.00", supplierName: "\u0645\u062E\u0628\u0631 \u0627\u0641\u062A\u0631\u0627\u0636\u064A (\u0642\u0627\u0628\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644)" },
  { code: "PB-CRN-IMP", name: "Impression / Digital Scan", nameAr: "\u0637\u0628\u0639\u0629 \u0633\u064A\u0644\u064A\u0643\u0648\u0646 / \u0645\u0633\u062D \u0631\u0642\u0645\u064A", category: "material", unit: "\u0637\u0628\u0639\u0629", packSize: "1 kit (20 imp)", unitsPerPack: "20", packPrice: "40.00" },
  { code: "PB-CRN-TEMP", name: "Temporary Crown", nameAr: "\u062A\u0627\u062C \u0645\u0624\u0642\u062A", category: "material", unit: "\u0648\u062D\u062F\u0629", packSize: "1 kit (25 crowns)", unitsPerPack: "25", packPrice: "25.00" },
  { code: "PB-CRN-CEM", name: "Resin Luting Cement", nameAr: "\u0625\u0633\u0645\u0646\u062A \u062A\u062B\u0628\u064A\u062A \u0646\u0647\u0627\u0626\u064A", category: "material", unit: "\u062A\u0637\u0628\u064A\u0642", packSize: "1 syringe (15 caps)", unitsPerPack: "15", packPrice: "30.00" },
  // General visit consumables
  { code: "PB-GEN-PPE", name: "PPE, Sterilization & Anesthetic", nameAr: "\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A \u0639\u0627\u0645\u0629 \u0648\u062A\u0639\u0642\u064A\u0645 \u0648\u062A\u062E\u062F\u064A\u0631", category: "consumable", unit: "\u0632\u064A\u0627\u0631\u0629", packSize: "1 pack (50 kits)", unitsPerPack: "50", packPrice: "75.00" }
];
function roundToStep(value, step) {
  const num = Number(value);
  const st = Number(step);
  if (!Number.isFinite(num)) return "0.00";
  if (!Number.isFinite(st) || st <= 0) return num.toFixed(2);
  return (Math.ceil(num / st) * st).toFixed(2);
}
function findPb(priceBook, code) {
  return priceBook.find((i) => i.code === code && i.isActive);
}
function resolveUnitCostInClinicCurrency(item, clinicCurrency, fxMap) {
  if (!item) return { unitCost: "0.0000" };
  const raw = item.unitCost || (cmpDec(item.unitsPerPack, "0") > 0 ? divDec(item.packPrice, item.unitsPerPack, 4) : "0.0000");
  if (item.currencyCode === clinicCurrency) {
    return { unitCost: raw };
  }
  const rate = fxMap?.[`${item.currencyCode}_${clinicCurrency}`];
  if (rate && cmpDec(rate, "0") > 0) {
    return {
      unitCost: mulDec(raw, rate, 4),
      note: `\u0645\u062D\u0648\u0651\u0644 \u0645\u0646 ${item.currencyCode} \u0628\u0633\u0639\u0631 \u0635\u0631\u0641 ${rate}`
    };
  }
  return { unitCost: raw, note: `\u0627\u0644\u0639\u0645\u0644\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 ${item.currencyCode} (\u0644\u0645 \u064A\u062A\u0648\u0641\u0631 \u0633\u0639\u0631 \u0635\u0631\u0641 \u0645\u0633\u062C\u0644)` };
}
function generateDefaultEstimateLines(input) {
  const lines = [];
  const canals = Math.max(1, Math.min(6, Math.round(Number(input.canalsCount) || 1)));
  const surfMult = surfaceMultiplier(input.fillingSurfaces);
  const pushFromPb = (key, code, section, procedureGroup, qty, basisNote, fallbackName, fallbackNameAr, fallbackUnit) => {
    const pb = findPb(input.priceBook, code);
    const resolved = resolveUnitCostInClinicCurrency(pb, input.currencyCode, input.fxRateToClinicCurrency);
    lines.push({
      key,
      priceBookItemId: pb?.id ?? null,
      materialId: pb?.materialId ?? null,
      section,
      procedureGroup,
      name: pb?.name ?? fallbackName,
      nameAr: pb?.nameAr ?? fallbackNameAr,
      unit: pb?.unit ?? fallbackUnit,
      quantity: qty,
      unitCost: resolved.unitCost,
      originalUnitCost: resolved.unitCost,
      currencyCode: input.currencyCode,
      isManualOverride: false,
      basisNote: resolved.note ? `${basisNote} \xB7 ${resolved.note}` : basisNote
    });
  };
  if (input.includeRct) {
    pushFromPb("rct-file", "PB-ENDO-FILE", "material", "rct", String(canals), `\u0644\u0643\u0644 \u0642\u0646\u0627\u0629 (${canals})`, "Rotary Endodontic File", "\u0645\u0628\u0631\u062F \u0631\u0648\u062A\u0627\u0631\u064A \u0644\u0639\u0644\u0627\u062C \u0627\u0644\u0639\u0635\u0628", "\u0645\u0644\u0641/\u0642\u0646\u0627\u0629");
    pushFromPb("rct-irr", "PB-ENDO-IRR", "material", "rct", String(canals), `\u0644\u0643\u0644 \u0642\u0646\u0627\u0629 (${canals})`, "Irrigation Solutions", "\u0645\u062D\u0627\u0644\u064A\u0644 \u0625\u0631\u0648\u0627\u0621 \u0648\u063A\u0633\u064A\u0644 \u0623\u0642\u0646\u064A\u0629", "\u0642\u0646\u0627\u0629");
    pushFromPb("rct-gp", "PB-ENDO-GP", "material", "rct", String(canals), `\u0644\u0643\u0644 \u0642\u0646\u0627\u0629 (${canals})`, "Gutta-Percha Cones", "\u0623\u0642\u0645\u0627\u0639 \u063A\u0648\u062A\u0627\u0628\u064A\u0631\u0643\u0627", "\u0642\u0646\u0627\u0629");
    const sealerCode = input.sealerType === "bioceramic" ? "PB-SEAL-BIO" : input.sealerType === "epoxy" ? "PB-SEAL-EPX" : "PB-SEAL-ZOE";
    const sealerNameAr = input.sealerType === "bioceramic" ? "\u0628\u0627\u064A\u0648 \u0633\u064A\u0631\u0627\u0645\u064A\u0643 \u0633\u064A\u0644\u0631" : input.sealerType === "epoxy" ? "\u0633\u064A\u0644\u0631 \u0625\u064A\u0628\u0648\u0643\u0633\u064A" : "\u0633\u064A\u0644\u0631 ZOE";
    pushFromPb("rct-sealer", sealerCode, "material", "rct", String(canals), `\u0633\u064A\u0644\u0631 \u062D\u0633\u0628 \u0627\u0644\u0642\u0646\u0648\u0627\u062A (${canals})`, "Root Canal Sealer", sealerNameAr, "\u062C\u0631\u0639\u0629 \u0642\u0646\u0627\u0629");
    pushFromPb("rct-pp", "PB-ENDO-PP", "material", "rct", String(canals), `\u0644\u0643\u0644 \u0642\u0646\u0627\u0629 (${canals})`, "Paper Points", "\u0646\u0642\u0627\u0637 \u0648\u0631\u0642\u064A\u0629 \u062A\u062C\u0641\u064A\u0641", "\u0645\u062C\u0645\u0648\u0639\u0629 \u0642\u0646\u0627\u0629");
    pushFromPb("rct-tmp", "PB-TMP-FILL", "material", "rct", "1", "\u0643\u0645\u064A\u0629 \u062B\u0627\u0628\u062A\u0629 \u0644\u0644\u0639\u0644\u0627\u062C", "Temporary Filling", "\u062D\u0634\u0648\u0629 \u0645\u0624\u0642\u062A\u0629", "\u062A\u0637\u0628\u064A\u0642");
    pushFromPb("rct-dam", "PB-RUB-DAM", "consumable", "rct", "1", "\u0645\u0633\u062A\u0647\u0644\u0643 \u0639\u0632\u0644 \u062B\u0627\u0628\u062A", "Rubber Dam & Isolation", "\u0639\u0627\u0632\u0644 \u0645\u0637\u0627\u0637\u064A \u0648\u0623\u062F\u0648\u0627\u062A \u0639\u0632\u0644", "\u0637\u0642\u0645");
  }
  if (input.includeFilling) {
    pushFromPb("fill-comp", "PB-COMP-SYR", "material", "composite_filling", String(surfMult), `\u062D\u0633\u0628 \u0627\u0644\u0623\u0633\u0637\u062D ${input.fillingSurfaces} (${surfMult})`, "Composite Resin", "\u062D\u0634\u0648\u0629 \u0643\u0645\u0628\u0648\u0632\u062A \u062A\u062C\u0645\u064A\u0644\u064A\u0629", "\u0633\u0637\u062D");
    pushFromPb("fill-bond", "PB-COMP-BOND", "material", "composite_filling", String(surfMult), `\u0628\u0648\u0646\u062F\u0646\u063A \u0648\u0625\u062A\u0634 (${surfMult} \u0633\u0637\u062D)`, "Etch & Bonding", "\u0625\u062A\u0634 \u0648\u0628\u0648\u0646\u062F\u0646\u063A", "\u0633\u0637\u062D");
    if (surfMult >= 2) {
      pushFromPb("fill-matx", "PB-COMP-MATX", "consumable", "composite_filling", "1", `\u062D\u0634\u0648\u0629 \u0645\u062A\u0639\u062F\u062F\u0629 \u0627\u0644\u0623\u0633\u0637\u062D (${input.fillingSurfaces})`, "Matrix Band & Wedge", "\u0645\u0635\u0641\u0648\u0641\u0629 \u0648\u0648\u062A\u062F \u062A\u0634\u0631\u064A\u062D\u064A", "\u0637\u0642\u0645");
    }
    pushFromPb("fill-pol", "PB-COMP-POL", "consumable", "composite_filling", "1", "\u062A\u0634\u0637\u064A\u0628 \u0648\u062A\u0644\u0645\u064A\u0639 \u062B\u0627\u0628\u062A", "Finishing & Polishing", "\u0623\u0642\u0631\u0627\u0635 \u062A\u0634\u0637\u064A\u0628 \u0648\u062A\u0644\u0645\u064A\u0639", "\u0637\u0642\u0645");
  }
  if (input.crownType === "zirconia" || input.crownType === "pfm") {
    const isZirc = input.crownType === "zirconia";
    pushFromPb(
      "crn-lab",
      isZirc ? "PB-LAB-ZIRC" : "PB-LAB-PFM",
      "lab",
      isZirc ? "zirconia_crown" : "pfm_crown",
      "1",
      "\u0623\u062C\u0631 \u0645\u062E\u0628\u0631 \u062E\u0627\u0631\u062C\u064A \u0645\u0646\u0641\u0635\u0644 \u0639\u0646 \u0627\u0644\u0645\u0648\u0627\u062F",
      isZirc ? "Zirconia Crown Lab Fee" : "PFM Crown Lab Fee",
      isZirc ? "\u0623\u062C\u0631 \u0645\u062E\u0628\u0631 \u062A\u0627\u062C \u0632\u064A\u0631\u0643\u0648\u0646" : "\u0623\u062C\u0631 \u0645\u062E\u0628\u0631 \u062A\u0627\u062C \u0645\u0639\u062F\u0646-\u062E\u0632\u0641",
      "\u0648\u062D\u062F\u0629"
    );
    pushFromPb("crn-imp", "PB-CRN-IMP", "material", isZirc ? "zirconia_crown" : "pfm_crown", "1", "\u0637\u0628\u0639\u0629 \u0623\u0648 \u0645\u0633\u062D \u0631\u0642\u0645\u064A", "Impression / Scan", "\u0637\u0628\u0639\u0629 \u0633\u064A\u0644\u064A\u0643\u0648\u0646 / \u0645\u0633\u062D \u0631\u0642\u0645\u064A", "\u0637\u0628\u0639\u0629");
    pushFromPb("crn-tmp", "PB-CRN-TEMP", "material", isZirc ? "zirconia_crown" : "pfm_crown", "1", "\u062A\u0627\u062C \u0645\u0624\u0642\u062A", "Temporary Crown", "\u062A\u0627\u062C \u0645\u0624\u0642\u062A", "\u0648\u062D\u062F\u0629");
    pushFromPb("crn-cem", "PB-CRN-CEM", "material", isZirc ? "zirconia_crown" : "pfm_crown", "1", "\u0625\u0633\u0645\u0646\u062A \u062A\u062B\u0628\u064A\u062A \u0646\u0647\u0627\u0626\u064A", "Resin Cement", "\u0625\u0633\u0645\u0646\u062A \u062A\u062B\u0628\u064A\u062A \u0646\u0647\u0627\u0626\u064A", "\u062A\u0637\u0628\u064A\u0642");
  }
  if (lines.length > 0) {
    pushFromPb("gen-ppe", "PB-GEN-PPE", "consumable", "custom", "1", "\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A \u062A\u0639\u0642\u064A\u0645 \u0648\u0648\u0642\u0627\u064A\u0629 \u0639\u0627\u0645\u0629 \u0644\u0644\u062C\u0644\u0633\u0629", "PPE & Sterilization", "\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A \u0639\u0627\u0645\u0629 \u0648\u062A\u0639\u0642\u064A\u0645 \u0648\u062A\u062E\u062F\u064A\u0631", "\u0632\u064A\u0627\u0631\u0629");
  }
  return lines;
}
function calculateCostEstimate(input) {
  const tooth = inferToothAnatomy(input.toothNumber);
  const rawLines = input.manualLinesOverride ?? generateDefaultEstimateLines(input);
  const lines = rawLines.map((l) => {
    const qtySafe = cmpDec(l.quantity || "0", "0") >= 0 ? l.quantity || "0" : "0";
    const costSafe = cmpDec(l.unitCost || "0", "0") >= 0 ? l.unitCost || "0" : "0";
    return {
      ...l,
      quantity: qtySafe,
      unitCost: costSafe,
      lineTotal: mulDec(qtySafe, costSafe, 2)
    };
  });
  const directMaterialsCost = sumDec(
    lines.filter((l) => l.section === "material").map((l) => l.lineTotal),
    2
  );
  const labCost = sumDec(
    lines.filter((l) => l.section === "lab").map((l) => l.lineTotal),
    2
  );
  const consumablesCost = sumDec(
    lines.filter((l) => l.section === "consumable").map((l) => l.lineTotal),
    2
  );
  const mins = input.chairMinutes ?? (input.includeRct ? 60 : 0) + (input.includeFilling ? 30 : 0) + (input.crownType !== "none" ? 45 : 0);
  const hours = divDec(String(Math.max(0, mins)), "60", 6);
  let chairStaffCost = "0.00";
  if (mins > 0) {
    const parts = [];
    if (input.settings.includeChairTime) {
      parts.push(mulDec(hours, input.settings.chairCostPerHour || "0", 4));
    }
    if (input.settings.includeStaffTime) {
      parts.push(mulDec(hours, input.settings.dentistCostPerHour || "0", 4));
      parts.push(mulDec(hours, input.settings.assistantCostPerHour || "0", 4));
    }
    chairStaffCost = sumDec(parts, 2);
  }
  const baseSubtotal = sumDec([directMaterialsCost, labCost, consumablesCost, chairStaffCost], 2);
  let overheadCost = "0.00";
  if (input.settings.overheadMode === "percent") {
    const pct = divDec(input.settings.overheadValue || "0", "100", 6);
    overheadCost = mulDec(baseSubtotal, pct, 2);
  } else if (input.settings.overheadMode === "fixed") {
    overheadCost = addDec(input.settings.overheadValue || "0", "0", 2);
  }
  const totalEstimatedCost = sumDec([baseSubtotal, overheadCost], 2);
  const variableCost = sumDec([directMaterialsCost, consumablesCost], 2);
  const spread = mulDec(variableCost, "0.10", 2);
  const estimatedCostLow = cmpDec(subDec(totalEstimatedCost, spread, 2), "0") >= 0 ? subDec(totalEstimatedCost, spread, 2) : "0.00";
  const estimatedCostHigh = addDec(totalEstimatedCost, spread, 2);
  const marginPctInput = input.targetMarginPct ?? input.settings.defaultTargetMarginPct ?? "45";
  const clampedMargin = cmpDec(marginPctInput, "95") > 0 ? "95" : cmpDec(marginPctInput, "0") < 0 ? "0" : addDec(marginPctInput, "0", 1);
  const divisorDec = subDec("1", divDec(clampedMargin, "100", 6), 6);
  const safeDivisor = cmpDec(divisorDec, "0.05") < 0 ? "0.050000" : divisorDec;
  const rawSuggested = divDec(totalEstimatedCost, safeDivisor, 4);
  const roundToDollar = input.roundToDollar === true;
  const suggestedPatientPrice = roundToDollar ? roundToStep(rawSuggested, "1") : addDec(rawSuggested, "0", 2);
  const approvedPatientPrice = input.approvedPatientPrice !== void 0 && input.approvedPatientPrice.trim() !== "" ? addDec(input.approvedPatientPrice, "0", 2) : suggestedPatientPrice;
  const discountAmount = input.discountAmount && cmpDec(input.discountAmount, "0") > 0 ? addDec(input.discountAmount, "0", 2) : "0.00";
  const afterDiscount = cmpDec(subDec(approvedPatientPrice, discountAmount, 2), "0") >= 0 ? subDec(approvedPatientPrice, discountAmount, 2) : "0.00";
  const taxPctStr = input.taxPercent && cmpDec(input.taxPercent, "0") > 0 ? addDec(input.taxPercent, "0", 2) : "0.00";
  const taxAmount = mulDec(afterDiscount, divDec(taxPctStr, "100", 6), 2);
  const netPatientTotal = addDec(afterDiscount, taxAmount, 2);
  const estimatedProfit = subDec(afterDiscount, totalEstimatedCost, 2);
  const estimatedMarginPct = cmpDec(afterDiscount, "0") > 0 ? mulDec(divDec(estimatedProfit, afterDiscount, 6), "100", 1) : "0.0";
  const marginNum = Number(clampedMargin);
  const assumptions = [
    roundToDollar ? `\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 \u0627\u0644\u0645\u0637\u0628\u0642\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0645\u0642\u062A\u0631\u062D: \u062A\u0642\u0631\u064A\u0628 \u0627\u062E\u062A\u064A\u0627\u0631\u064A \u0644\u0623\u0639\u0644\u0649 \u062F\u0648\u0644\u0627\u0631 (${input.currencyCode})` : `\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 \u0627\u0644\u0645\u0637\u0628\u0642\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0645\u0642\u062A\u0631\u062D: \u062A\u0642\u0631\u064A\u0628 \u062F\u0642\u064A\u0642 \u0644\u0623\u0642\u0631\u0628 \u0633\u0646\u062A (0.01 ${input.currencyCode})`,
    "\u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0629 \u0641\u064A \u062F\u0641\u062A\u0631 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0623\u0645\u062B\u0644\u0629 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062A\u0639\u062F\u064A\u0644 \u0648\u0644\u064A\u0633\u062A \u0623\u0633\u0639\u0627\u0631 \u0633\u0648\u0642 \u0645\u0644\u0632\u0645\u0629.",
    "\u0627\u0644\u0636\u0631\u064A\u0628\u0629 \u0648\u0627\u0644\u062E\u0635\u0645 \u0628\u0646\u0648\u062F \u0645\u0646\u0641\u0635\u0644\u0629 \u062A\u0645\u0627\u0645\u0627\u064B \u0639\u0646 \u0627\u0644\u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A\u0629 \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629.",
    "\u0623\u062C\u0631 \u0627\u0644\u0645\u062E\u0628\u0631 \u0645\u0641\u0635\u0648\u0644 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u0639\u0646 \u0643\u0644\u0641\u0629 \u0627\u0644\u0645\u0648\u0627\u062F \u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0629 \u0648\u0627\u0644\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A \u0627\u0644\u0639\u0627\u0645\u0629.",
    "\u0645\u062F\u0649 \u0627\u0644\u062A\u0643\u0644\u0641\u0629 (\u0645\u0646\u062E\u0641\u0636\u2013\u0645\u0631\u062A\u0641\u0639) \u064A\u0637\u0628\u0651\u0642 \u0647\u0627\u0645\u0634 \xB110% \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0627\u062F \u0648\u0627\u0644\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A \u0627\u0644\u0645\u062A\u063A\u064A\u0631\u0629 \u0641\u0642\u0637."
  ];
  if (input.includeRct) {
    assumptions.push(`\u0633\u062D\u0628 \u0627\u0644\u0639\u0635\u0628 \u0645\u062D\u0633\u0648\u0628 \u0639\u0644\u0649 \u0623\u0633\u0627\u0633 ${input.canalsCount} \u0642\u0646\u0627\u0629 \u0628\u0646\u0648\u0639 \u0633\u064A\u0644\u0631: ${input.sealerType === "bioceramic" ? "\u0628\u0627\u064A\u0648 \u0633\u064A\u0631\u0627\u0645\u064A\u0643" : input.sealerType === "epoxy" ? "\u0625\u064A\u0628\u0648\u0643\u0633\u064A" : "ZOE"}.`);
  }
  if (input.includeFilling) {
    assumptions.push(`\u062D\u0634\u0648\u0629 \u0627\u0644\u0643\u0645\u0628\u0648\u0632\u062A \u0645\u062D\u0633\u0648\u0628\u0629 \u0639\u0644\u0649 \u0623\u0633\u0627\u0633 ${surfaceMultiplier(input.fillingSurfaces)} \u0633\u0637\u062D (${input.fillingSurfaces}).`);
  }
  return {
    tooth,
    lines,
    directMaterialsCost,
    labCost,
    consumablesCost,
    chairStaffCost,
    overheadCost,
    totalEstimatedCost,
    estimatedCostLow,
    estimatedCostHigh,
    targetMarginPct: marginNum.toFixed(1),
    suggestedPatientPrice,
    approvedPatientPrice,
    discountAmount,
    taxPercent: taxPctStr,
    taxAmount,
    netPatientTotal,
    estimatedProfit,
    estimatedMarginPct,
    currencyCode: input.currencyCode,
    assumptions
  };
}

// src/routes/costEstimator.ts
var costEstimatorRouter = Router8();
costEstimatorRouter.use(requireAuth);
function requireCostAccess(req, res, next) {
  const role = req.clinicUser?.role;
  if (role === "clinic_admin" || role === "dentist" || role === "accountant") {
    next();
    return;
  }
  res.status(403).json({
    error: "\u063A\u064A\u0631 \u0645\u0635\u0631\u062D \u0644\u0643 \u0628\u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u062F\u0641\u062A\u0631 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0648\u0627\u0644\u062A\u0643\u0627\u0644\u064A\u0641 \u0648\u0627\u0644\u0647\u0648\u0627\u0645\u0634 \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629.",
    code: "FORBIDDEN_COST_ACCESS"
  });
}
async function getClinicCurrency(clinicId) {
  const [clinic] = await db.select({ reportingCurrency: clinics.reportingCurrency, baseCurrency: clinics.baseCurrency }).from(clinics).where(eq13(clinics.id, clinicId)).limit(1);
  return clinic?.reportingCurrency || clinic?.baseCurrency || "USD";
}
async function ensureDefaultPriceBookAndSettings(clinicId) {
  const clinicCurrency = await getClinicCurrency(clinicId);
  const existingPb = await db.select().from(priceBookItems).where(eq13(priceBookItems.clinicId, clinicId));
  if (existingPb.length === 0) {
    const today = getLocalTodayDateStr();
    const existingMats = await db.select().from(materials).where(eq13(materials.clinicId, clinicId));
    for (const seed of DEFAULT_PRICE_BOOK_SEEDS) {
      const unitCost = cmpDec(seed.unitsPerPack, "0") > 0 ? divDec(seed.packPrice, seed.unitsPerPack, 4) : seed.packPrice;
      const matchedMat = existingMats.find(
        (m) => m.nameAr.includes("\u0643\u0645\u0628\u0648\u0632\u062A") && seed.code === "PB-COMP-SYR"
      );
      await db.insert(priceBookItems).values({
        clinicId,
        code: seed.code,
        name: seed.name,
        nameAr: seed.nameAr,
        category: seed.category,
        unit: seed.unit,
        packSize: seed.packSize,
        unitsPerPack: seed.unitsPerPack,
        packPrice: seed.packPrice,
        unitCost,
        salePrice: seed.salePrice ?? null,
        currencyCode: clinicCurrency,
        supplierName: seed.supplierName ?? null,
        effectiveDate: today,
        materialId: matchedMat?.id ?? null,
        isSampleDefault: true,
        isActive: true
      }).onConflictDoNothing();
    }
  }
  let [settingsRow] = await db.select().from(costEstimatorSettings).where(eq13(costEstimatorSettings.clinicId, clinicId)).limit(1);
  if (!settingsRow) {
    [settingsRow] = await db.insert(costEstimatorSettings).values({ clinicId }).returning();
  }
  const pbRows = await db.select().from(priceBookItems).where(eq13(priceBookItems.clinicId, clinicId));
  return {
    clinicCurrency,
    priceBook: pbRows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      nameAr: r.nameAr,
      category: r.category,
      unit: r.unit,
      packSize: r.packSize,
      unitsPerPack: r.unitsPerPack,
      packPrice: r.packPrice,
      unitCost: r.unitCost,
      salePrice: r.salePrice,
      currencyCode: r.currencyCode,
      supplierName: r.supplierName,
      effectiveDate: r.effectiveDate,
      materialId: r.materialId,
      isSampleDefault: r.isSampleDefault,
      isActive: r.isActive
    })),
    settings: {
      chairCostPerHour: settingsRow.chairCostPerHour,
      dentistCostPerHour: settingsRow.dentistCostPerHour,
      assistantCostPerHour: settingsRow.assistantCostPerHour,
      includeChairTime: settingsRow.includeChairTime,
      includeStaffTime: settingsRow.includeStaffTime,
      overheadMode: settingsRow.overheadMode,
      overheadValue: settingsRow.overheadValue,
      defaultTargetMarginPct: settingsRow.defaultTargetMarginPct,
      roundingStep: settingsRow.roundingStep
    }
  };
}
async function loadFxMap(clinicId) {
  const rows = await db.select().from(exchangeRates).where(and9(eq13(exchangeRates.clinicId, clinicId), eq13(exchangeRates.isActive, true)));
  const map = {};
  for (const r of rows) {
    map[`${r.fromCurrency}_${r.toCurrency}`] = r.rate;
  }
  return map;
}
costEstimatorRouter.get("/price-book", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const data = await ensureDefaultPriceBookAndSettings(clinicId);
    res.json(data);
  } catch (error) {
    console.error("Load price book failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u062F\u0641\u062A\u0631 \u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
  }
});
costEstimatorRouter.post("/price-book", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const body = req.body;
    if (!body.code?.trim() || !body.nameAr?.trim() || !body.packPrice?.trim()) {
      res.status(400).json({ error: "\u0627\u0644\u0631\u0645\u0632 \u0648\u0627\u0644\u0627\u0633\u0645 \u0648\u0633\u0639\u0631 \u0627\u0644\u0639\u0628\u0648\u0629 \u0645\u0637\u0644\u0648\u0628\u0629." });
      return;
    }
    if (!isNonNegativeDecimalString(body.packPrice, true) || !isNonNegativeDecimalString(body.unitsPerPack || "1", false)) {
      res.status(400).json({ error: "\u0633\u0639\u0631 \u0627\u0644\u0639\u0628\u0648\u0629 \u0648\u0639\u062F\u062F \u0627\u0644\u0648\u062D\u062F\u0627\u062A \u064A\u062C\u0628 \u0623\u0646 \u062A\u0643\u0648\u0646 \u0642\u064A\u0645\u0627\u064B \u0635\u062D\u064A\u062D\u0629 \u063A\u064A\u0631 \u0633\u0627\u0644\u0628\u0629." });
      return;
    }
    const clinicCurrency = await getClinicCurrency(clinicId);
    const unitsPerPack = body.unitsPerPack?.trim() || "1";
    const unitCost = divDec(body.packPrice.trim(), unitsPerPack, 4);
    const effectiveDate = body.effectiveDate?.trim() || getLocalTodayDateStr();
    const created = await withTx(async (tx) => {
      const [row] = await tx.insert(priceBookItems).values({
        clinicId,
        code: body.code.trim().toUpperCase(),
        name: (body.name || body.nameAr).trim(),
        nameAr: body.nameAr.trim(),
        category: body.category || "material",
        unit: body.unit?.trim() || "\u0648\u062D\u062F\u0629",
        packSize: body.packSize?.trim() || "1",
        unitsPerPack,
        packPrice: body.packPrice.trim(),
        unitCost,
        salePrice: body.salePrice?.trim() || null,
        currencyCode: clinicCurrency,
        supplierName: body.supplierName?.trim() || null,
        effectiveDate,
        materialId: body.materialId || null,
        isSampleDefault: false,
        isActive: true,
        updatedBy: req.clinicUser.id
      }).returning();
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PRICE_BOOK_ITEM_CREATED",
        entityType: "price_book",
        entityId: row.code,
        afterState: { nameAr: row.nameAr, packPrice: row.packPrice, unitCost: row.unitCost, currency: row.currencyCode }
      });
      return row;
    });
    res.status(201).json({ item: created });
  } catch (error) {
    console.error("Create price book item failed:", error);
    res.status(400).json({ error: "\u062A\u0639\u0630\u0631 \u0625\u0636\u0627\u0641\u0629 \u0628\u0646\u062F \u062F\u0641\u062A\u0631 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 (\u062A\u0623\u0643\u062F \u0645\u0646 \u0639\u062F\u0645 \u062A\u0643\u0631\u0627\u0631 \u0627\u0644\u0631\u0645\u0632)." });
  }
});
costEstimatorRouter.put("/price-book/:id", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const id = String(req.params.id);
    const body = req.body;
    const updated = await withTx(async (tx) => {
      const [existing] = await tx.select().from(priceBookItems).where(and9(eq13(priceBookItems.id, id), eq13(priceBookItems.clinicId, clinicId))).limit(1);
      if (!existing) throw new Error("NOT_FOUND:\u0627\u0644\u0628\u0646\u062F \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.");
      const packPrice = body.packPrice !== void 0 ? body.packPrice.trim() : existing.packPrice;
      const unitsPerPack = body.unitsPerPack !== void 0 ? body.unitsPerPack.trim() : existing.unitsPerPack;
      if (!isNonNegativeDecimalString(packPrice, true) || !isNonNegativeDecimalString(unitsPerPack, false)) {
        throw new Error("INVALID:\u0642\u064A\u0645 \u0627\u0644\u0633\u0639\u0631 \u0648\u0627\u0644\u0648\u062D\u062F\u0627\u062A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629.");
      }
      const unitCost = divDec(packPrice, unitsPerPack, 4);
      const [saved] = await tx.update(priceBookItems).set({
        nameAr: body.nameAr?.trim() ?? existing.nameAr,
        name: body.name?.trim() ?? existing.name,
        category: body.category ?? existing.category,
        unit: body.unit?.trim() ?? existing.unit,
        packSize: body.packSize?.trim() ?? existing.packSize,
        unitsPerPack,
        packPrice,
        unitCost,
        salePrice: body.salePrice === void 0 ? existing.salePrice : body.salePrice,
        supplierName: body.supplierName === void 0 ? existing.supplierName : body.supplierName,
        effectiveDate: body.effectiveDate ?? existing.effectiveDate,
        materialId: body.materialId === void 0 ? existing.materialId : body.materialId,
        isSampleDefault: false,
        isActive: body.isActive ?? existing.isActive,
        updatedBy: req.clinicUser.id,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).where(and9(eq13(priceBookItems.id, id), eq13(priceBookItems.clinicId, clinicId))).returning();
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PRICE_BOOK_ITEM_UPDATED",
        entityType: "price_book",
        entityId: saved.code,
        beforeState: { packPrice: existing.packPrice, unitCost: existing.unitCost, supplierName: existing.supplierName },
        afterState: { packPrice: saved.packPrice, unitCost: saved.unitCost, supplierName: saved.supplierName },
        reason: `\u062A\u0639\u062F\u064A\u0644 \u0633\u0639\u0631 "${saved.nameAr}" \u0645\u0646 ${existing.unitCost} \u0625\u0644\u0649 ${saved.unitCost} ${saved.currencyCode}`
      });
      return saved;
    });
    res.json({ item: updated });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("NOT_FOUND:")) {
      res.status(404).json({ error: error.message.replace("NOT_FOUND:", "") });
      return;
    }
    res.status(400).json({ error: error instanceof Error ? error.message.replace("INVALID:", "") : "\u062A\u0639\u0630\u0631 \u062A\u062D\u062F\u064A\u062B \u0628\u0646\u062F \u062F\u0641\u062A\u0631 \u0627\u0644\u0623\u0633\u0639\u0627\u0631." });
  }
});
costEstimatorRouter.put("/cost-estimator/settings", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    await ensureDefaultPriceBookAndSettings(clinicId);
    const body = req.body;
    const [saved] = await db.update(costEstimatorSettings).set({
      ...body.chairCostPerHour !== void 0 ? { chairCostPerHour: body.chairCostPerHour } : {},
      ...body.dentistCostPerHour !== void 0 ? { dentistCostPerHour: body.dentistCostPerHour } : {},
      ...body.assistantCostPerHour !== void 0 ? { assistantCostPerHour: body.assistantCostPerHour } : {},
      ...body.includeChairTime !== void 0 ? { includeChairTime: Boolean(body.includeChairTime) } : {},
      ...body.includeStaffTime !== void 0 ? { includeStaffTime: Boolean(body.includeStaffTime) } : {},
      ...body.overheadMode !== void 0 ? { overheadMode: body.overheadMode } : {},
      ...body.overheadValue !== void 0 ? { overheadValue: body.overheadValue } : {},
      ...body.defaultTargetMarginPct !== void 0 ? { defaultTargetMarginPct: body.defaultTargetMarginPct } : {},
      ...body.roundingStep !== void 0 ? { roundingStep: body.roundingStep } : {},
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    }).where(eq13(costEstimatorSettings.clinicId, clinicId)).returning();
    res.json({ settings: saved });
  } catch (error) {
    console.error("Update estimator settings failed:", error);
    res.status(400).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0645\u062D\u0631\u0643 \u0627\u0644\u062A\u0643\u0644\u0641\u0629." });
  }
});
costEstimatorRouter.post("/price-book/import", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const clinicCurrency = await getClinicCurrency(clinicId);
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0628\u0646\u0648\u062F \u0635\u0627\u0644\u062D\u0629 \u0644\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F." });
      return;
    }
    const today = getLocalTodayDateStr();
    let count = 0;
    await withTx(async (tx) => {
      for (const item of items) {
        if (!item.code?.trim() || !item.nameAr?.trim() || !isNonNegativeDecimalString(item.packPrice, true)) continue;
        const upp = item.unitsPerPack?.trim() && isNonNegativeDecimalString(item.unitsPerPack, false) ? item.unitsPerPack.trim() : "1";
        const uc = divDec(item.packPrice.trim(), upp, 4);
        const code = item.code.trim().toUpperCase();
        const [existing] = await tx.select({ id: priceBookItems.id }).from(priceBookItems).where(and9(eq13(priceBookItems.clinicId, clinicId), eq13(priceBookItems.code, code))).limit(1);
        if (existing) {
          await tx.update(priceBookItems).set({
            nameAr: item.nameAr.trim(),
            name: (item.name || item.nameAr).trim(),
            category: item.category || "material",
            unit: item.unit?.trim() || "\u0648\u062D\u062F\u0629",
            unitsPerPack: upp,
            packPrice: item.packPrice.trim(),
            unitCost: uc,
            supplierName: item.supplierName?.trim() || null,
            isSampleDefault: false,
            updatedBy: req.clinicUser.id,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          }).where(eq13(priceBookItems.id, existing.id));
        } else {
          await tx.insert(priceBookItems).values({
            clinicId,
            code,
            name: (item.name || item.nameAr).trim(),
            nameAr: item.nameAr.trim(),
            category: item.category || "material",
            unit: item.unit?.trim() || "\u0648\u062D\u062F\u0629",
            packSize: upp,
            unitsPerPack: upp,
            packPrice: item.packPrice.trim(),
            unitCost: uc,
            currencyCode: clinicCurrency,
            supplierName: item.supplierName?.trim() || null,
            effectiveDate: today,
            isSampleDefault: false,
            isActive: true,
            updatedBy: req.clinicUser.id
          });
        }
        count += 1;
      }
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PRICE_BOOK_IMPORTED",
        entityType: "price_book",
        entityId: "bulk-import",
        afterState: { importedCount: count }
      });
    });
    res.json({ ok: true, importedCount: count });
  } catch (error) {
    console.error("Import price book failed:", error);
    res.status(400).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0623\u0633\u0639\u0627\u0631." });
  }
});
costEstimatorRouter.post("/cost-estimates/calculate", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const body = req.body;
    if (!isValidFdiTooth(body.toothNumber)) {
      res.status(400).json({
        error: "INVALID_TOOTH_NUMBER:\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI (\u0627\u0644\u062F\u0627\u0626\u0645\u0629 11\u201348 \u0648\u0627\u0644\u0644\u0628\u0646\u064A\u0629 51\u201385 \u0641\u0642\u0637).",
        code: "INVALID_TOOTH_NUMBER"
      });
      return;
    }
    const { priceBook, settings, clinicCurrency } = await ensureDefaultPriceBookAndSettings(clinicId);
    const fxMap = await loadFxMap(clinicId);
    const estimate = calculateCostEstimate({
      toothNumber: body.toothNumber,
      includeRct: Boolean(body.includeRct),
      includeFilling: Boolean(body.includeFilling),
      crownType: body.crownType ?? "none",
      canalsCount: Number(body.canalsCount) || 1,
      sealerType: body.sealerType ?? "bioceramic",
      fillingSurfaces: body.fillingSurfaces ?? "MOD",
      chairMinutes: body.chairMinutes,
      currencyCode: clinicCurrency,
      fxRateToClinicCurrency: fxMap,
      priceBook,
      settings,
      manualLinesOverride: body.manualLinesOverride,
      targetMarginPct: body.targetMarginPct,
      roundToDollar: Boolean(body.roundToDollar),
      approvedPatientPrice: body.approvedPatientPrice,
      discountAmount: body.discountAmount,
      taxPercent: body.taxPercent
    });
    const todayStr = getLocalTodayDateStr();
    const stockWarnings = [];
    for (const line of estimate.lines) {
      if (!line.materialId) continue;
      const matLots = await db.select().from(lots).where(and9(eq13(lots.clinicId, clinicId), eq13(lots.materialId, line.materialId)));
      const validQty = sumDec(
        matLots.filter((l) => l.status === "active" && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, "0") > 0).map((l) => l.remainingBaseQty),
        4
      );
      const hasExpired = matLots.some((l) => l.expiryDate < todayStr && cmpDec(l.remainingBaseQty, "0") > 0);
      if (cmpDec(validQty, line.quantity) < 0) {
        stockWarnings.push({
          nameAr: line.nameAr,
          requiredQty: line.quantity,
          availableValidQty: validQty,
          expiredOnly: cmpDec(validQty, "0") === 0 && hasExpired
        });
      }
    }
    res.json({ estimate, stockWarnings });
  } catch (error) {
    console.error("Calculate cost estimate failed:", error);
    res.status(400).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0633\u0627\u0628 \u0627\u0644\u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A\u0629." });
  }
});
costEstimatorRouter.get("/cost-estimates", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const rows = await db.select().from(costEstimates).where(eq13(costEstimates.clinicId, clinicId)).orderBy(desc9(costEstimates.createdAt));
    const items = await db.select().from(costEstimateItems).where(eq13(costEstimateItems.clinicId, clinicId));
    res.json({
      estimates: rows.map((e) => ({
        ...e,
        assumptions: JSON.parse(e.assumptionsJson || "[]"),
        items: items.filter((i) => i.estimateId === e.id).sort((a, b) => a.sortOrder - b.sortOrder)
      }))
    });
  } catch (error) {
    console.error("List cost estimates failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u0627\u062A \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629." });
  }
});
costEstimatorRouter.post("/cost-estimates", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const body = req.body;
    if (!isValidFdiTooth(body.toothNumber)) {
      res.status(400).json({
        error: "INVALID_TOOTH_NUMBER:\u0631\u0642\u0645 \u0627\u0644\u0633\u0646 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0648\u0641\u0642 \u062A\u0631\u0642\u064A\u0645 FDI (\u0627\u0644\u062F\u0627\u0626\u0645\u0629 11\u201348 \u0648\u0627\u0644\u0644\u0628\u0646\u064A\u0629 51\u201385 \u0641\u0642\u0637).",
        code: "INVALID_TOOTH_NUMBER"
      });
      return;
    }
    const { priceBook, settings, clinicCurrency } = await ensureDefaultPriceBookAndSettings(clinicId);
    const fxMap = await loadFxMap(clinicId);
    const calc = calculateCostEstimate({
      toothNumber: body.toothNumber,
      includeRct: Boolean(body.includeRct),
      includeFilling: Boolean(body.includeFilling),
      crownType: body.crownType ?? "none",
      canalsCount: Number(body.canalsCount) || 1,
      sealerType: body.sealerType ?? "bioceramic",
      fillingSurfaces: body.fillingSurfaces ?? "MOD",
      chairMinutes: body.chairMinutes,
      currencyCode: clinicCurrency,
      fxRateToClinicCurrency: fxMap,
      priceBook,
      settings,
      manualLinesOverride: body.manualLinesOverride,
      targetMarginPct: body.targetMarginPct,
      roundToDollar: Boolean(body.roundToDollar),
      approvedPatientPrice: body.approvedPatientPrice,
      discountAmount: body.discountAmount,
      taxPercent: body.taxPercent
    });
    const saved = await withTx(async (tx) => {
      const existing = await tx.select({ id: costEstimates.id }).from(costEstimates).where(eq13(costEstimates.clinicId, clinicId));
      const estNumber = `EST-${(/* @__PURE__ */ new Date()).getFullYear()}-${String(existing.length + 1).padStart(4, "0")}`;
      const snapshotAt = (/* @__PURE__ */ new Date()).toISOString();
      const [header] = await tx.insert(costEstimates).values({
        clinicId,
        patientId: body.patientId || null,
        treatmentPlanId: body.treatmentPlanId || null,
        estimateNumber: estNumber,
        title: body.title?.trim() || `\u062A\u0642\u062F\u064A\u0631 \u0639\u0644\u0627\u062C ${calc.tooth.labelAr} (${calc.tooth.toothNumber})`,
        toothNumber: calc.tooth.toothNumber,
        arch: calc.tooth.arch,
        toothType: calc.tooth.toothType,
        canalsCount: Number(body.canalsCount) || 1,
        sealerType: body.sealerType ?? "bioceramic",
        fillingSurfaces: body.fillingSurfaces ?? "MOD",
        crownType: body.crownType ?? "none",
        currencyCode: calc.currencyCode,
        fxRateSnapshot: "1.000000",
        directMaterialsCost: calc.directMaterialsCost,
        labCost: calc.labCost,
        consumablesCost: calc.consumablesCost,
        chairStaffCost: calc.chairStaffCost,
        overheadCost: calc.overheadCost,
        totalEstimatedCost: calc.totalEstimatedCost,
        estimatedCostLow: calc.estimatedCostLow,
        estimatedCostHigh: calc.estimatedCostHigh,
        targetMarginPct: calc.targetMarginPct,
        suggestedPatientPrice: calc.suggestedPatientPrice,
        approvedPatientPrice: calc.approvedPatientPrice,
        discountAmount: calc.discountAmount,
        taxPercent: calc.taxPercent,
        taxAmount: calc.taxAmount,
        netPatientTotal: calc.netPatientTotal,
        estimatedProfit: calc.estimatedProfit,
        estimatedMarginPct: calc.estimatedMarginPct,
        assumptionsJson: JSON.stringify(calc.assumptions),
        priceBookSnapshotAt: snapshotAt,
        status: "saved",
        createdBy: req.clinicUser.id
      }).returning();
      const itemRows = [];
      for (let i = 0; i < calc.lines.length; i++) {
        const l = calc.lines[i];
        const [ins] = await tx.insert(costEstimateItems).values({
          clinicId,
          estimateId: header.id,
          priceBookItemId: l.priceBookItemId || null,
          materialId: l.materialId || null,
          section: l.section,
          procedureGroup: l.procedureGroup,
          name: l.name,
          nameAr: l.nameAr,
          unit: l.unit,
          quantity: l.quantity,
          unitCost: l.unitCost,
          lineTotal: l.lineTotal,
          currencyCode: l.currencyCode,
          originalUnitCost: l.originalUnitCost,
          isManualOverride: Boolean(l.isManualOverride),
          basisNote: l.basisNote || null,
          sortOrder: i
        }).returning();
        itemRows.push(ins);
      }
      await appendAuditLog(tx, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "COST_ESTIMATE_SAVED",
        entityType: "cost_estimate",
        entityId: estNumber,
        afterState: {
          title: header.title,
          toothNumber: header.toothNumber,
          totalEstimatedCost: header.totalEstimatedCost,
          approvedPatientPrice: header.approvedPatientPrice
        }
      });
      return { ...header, assumptions: calc.assumptions, items: itemRows };
    });
    res.status(201).json({ estimate: saved });
  } catch (error) {
    console.error("Save cost estimate failed:", error);
    res.status(400).json({ error: "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0644\u0642\u0637\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0631." });
  }
});
costEstimatorRouter.get(
  "/cost-estimates/:id/patient-print",
  requirePermission("patients:read"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const id = String(req.params.id);
      const [header] = await db.select().from(costEstimates).where(and9(eq13(costEstimates.id, id), eq13(costEstimates.clinicId, clinicId))).limit(1);
      if (!header) {
        res.status(404).json({ error: "\u0627\u0644\u062A\u0642\u062F\u064A\u0631 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
        return;
      }
      const items = await db.select({ procedureGroup: costEstimateItems.procedureGroup }).from(costEstimateItems).where(and9(eq13(costEstimateItems.estimateId, header.id), eq13(costEstimateItems.clinicId, clinicId)));
      const groups = [...new Set(items.map((i) => i.procedureGroup))];
      const groupLabelsAr = {
        rct: "\u0639\u0644\u0627\u062C \u0627\u0644\u062C\u0630\u0648\u0631 \u0648\u0633\u062D\u0628 \u0627\u0644\u0639\u0635\u0628",
        composite_filling: "\u062D\u0634\u0648\u0629 \u0643\u0645\u0628\u0648\u0632\u062A \u062A\u062C\u0645\u064A\u0644\u064A\u0629",
        zirconia_crown: "\u062A\u0644\u0628\u064A\u0633\u0629 \u062A\u0627\u062C \u0632\u064A\u0631\u0643\u0648\u0646",
        pfm_crown: "\u062A\u0644\u0628\u064A\u0633\u0629 \u062A\u0627\u062C \u0645\u0639\u062F\u0646-\u062E\u0632\u0641",
        custom: "\u0631\u0639\u0627\u064A\u0629 \u0648\u062A\u0639\u0642\u064A\u0645 \u0639\u0627\u0645"
      };
      res.json({
        quote: {
          estimateNumber: header.estimateNumber,
          title: header.title,
          toothNumber: header.toothNumber,
          currencyCode: header.currencyCode,
          patientPrice: header.approvedPatientPrice,
          discountAmount: header.discountAmount,
          taxPercent: header.taxPercent,
          taxAmount: header.taxAmount,
          netPatientTotal: header.netPatientTotal,
          createdAt: header.createdAt,
          treatmentItems: groups.filter((g) => g !== "custom").map((g) => ({ code: g, labelAr: groupLabelsAr[g] || g }))
        }
      });
    } catch (error) {
      console.error("Patient print quote failed:", error);
      res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u062A\u062C\u0647\u064A\u0632 \u0639\u0631\u0636 \u0633\u0639\u0631 \u0627\u0644\u0645\u0631\u064A\u0636." });
    }
  }
);
costEstimatorRouter.get("/cost-estimates/:id/variance", requireCostAccess, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const id = String(req.params.id);
    const executionId = String(req.query.executionId || "");
    const [header] = await db.select().from(costEstimates).where(and9(eq13(costEstimates.id, id), eq13(costEstimates.clinicId, clinicId))).limit(1);
    if (!header) {
      res.status(404).json({ error: "\u0627\u0644\u062A\u0642\u062F\u064A\u0631 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
      return;
    }
    const estItems = await db.select().from(costEstimateItems).where(and9(eq13(costEstimateItems.estimateId, header.id), eq13(costEstimateItems.clinicId, clinicId)));
    const actualRows = executionId ? await db.select().from(materialConsumptions).where(and9(eq13(materialConsumptions.clinicId, clinicId), eq13(materialConsumptions.executionId, executionId))) : [];
    const [execRow] = executionId ? await db.select().from(procedureExecutions).where(and9(eq13(procedureExecutions.id, executionId), eq13(procedureExecutions.clinicId, clinicId))).limit(1) : [void 0];
    const comparisons = estItems.filter((i) => i.materialId).map((i) => {
      const matched = actualRows.filter((a) => a.materialId === i.materialId);
      const actualQty = sumDec(matched.map((m) => m.quantityBase), 4);
      const actualCost = sumDec(matched.map((m) => m.totalCostReporting), 2);
      return {
        nameAr: i.nameAr,
        unit: i.unit,
        estimatedQty: i.quantity,
        actualQty,
        qtyVariance: subDec(actualQty, i.quantity, 4),
        estimatedCost: i.lineTotal,
        actualCost,
        costVariance: subDec(actualCost, i.lineTotal, 2)
      };
    });
    const totalActualMaterialsCost = sumDec(actualRows.map((a) => a.totalCostReporting), 2);
    const pctVar = (est, act) => {
      if (cmpDec(est, "0") <= 0) return null;
      return mulDec(divDec(subDec(act, est, 4), est, 6), "100", 1);
    };
    const [snapRow] = executionId ? await db.select().from(costSnapshots).where(and9(eq13(costSnapshots.clinicId, clinicId), eq13(costSnapshots.executionId, executionId))).limit(1) : [void 0];
    const actMaterials = snapRow?.materialsCost ?? totalActualMaterialsCost;
    const actLab = snapRow?.externalLabCost ?? execRow?.externalLabCost ?? "0.00";
    const actConsumables = "0.00";
    const actTime = snapRow?.laborCost ?? "0.00";
    const actOverhead = snapRow?.overheadCost ?? execRow?.overheadCost ?? "0.00";
    const actTotal = snapRow?.totalActualCost ?? sumDec([actMaterials, actLab, actConsumables, actTime, actOverhead], 2);
    const components = [
      {
        key: "materials",
        labelAr: "\u0627\u0644\u0645\u0648\u0627\u062F \u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0629",
        labelEn: "Direct Materials",
        estimatedUSD: header.directMaterialsCost,
        actualUSD: actMaterials,
        varianceUSD: subDec(actMaterials, header.directMaterialsCost, 2),
        variancePct: pctVar(header.directMaterialsCost, actMaterials)
      },
      {
        key: "lab",
        labelAr: "\u0623\u062C\u0631 \u0627\u0644\u0645\u062E\u0628\u0631",
        labelEn: "External Lab",
        estimatedUSD: header.labCost,
        actualUSD: actLab,
        varianceUSD: subDec(actLab, header.labCost, 2),
        variancePct: pctVar(header.labCost, actLab)
      },
      {
        key: "consumables",
        labelAr: "\u0627\u0644\u0645\u0633\u062A\u0647\u0644\u0643\u0627\u062A",
        labelEn: "Consumables",
        estimatedUSD: header.consumablesCost,
        actualUSD: actConsumables,
        varianceUSD: subDec(actConsumables, header.consumablesCost, 2),
        variancePct: pctVar(header.consumablesCost, actConsumables)
      },
      {
        key: "time",
        labelAr: "\u0648\u0642\u062A \u0627\u0644\u0643\u0631\u0633\u064A \u0648\u0627\u0644\u0643\u0627\u062F\u0631",
        labelEn: "Chair & Staff Time",
        estimatedUSD: header.chairStaffCost,
        actualUSD: actTime,
        varianceUSD: subDec(actTime, header.chairStaffCost, 2),
        variancePct: pctVar(header.chairStaffCost, actTime)
      },
      {
        key: "overhead",
        labelAr: "\u0627\u0644\u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u062A\u0634\u063A\u064A\u0644\u064A\u0629",
        labelEn: "Overhead",
        estimatedUSD: header.overheadCost,
        actualUSD: actOverhead,
        varianceUSD: subDec(actOverhead, header.overheadCost, 2),
        variancePct: pctVar(header.overheadCost, actOverhead)
      }
    ];
    const totalRow = {
      key: "total",
      labelAr: "\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A",
      labelEn: "Total",
      estimatedUSD: header.totalEstimatedCost,
      actualUSD: actTotal,
      varianceUSD: subDec(actTotal, header.totalEstimatedCost, 2),
      variancePct: pctVar(header.totalEstimatedCost, actTotal)
    };
    const statusNoteAr = !execRow ? "\u0644\u0627 \u064A\u0648\u062C\u062F \u062A\u0646\u0641\u064A\u0630 \u0633\u0631\u064A\u0631\u064A \u0645\u0639\u062A\u0645\u062F \u0645\u0631\u062A\u0628\u0637 \u0628\u0639\u062F (\u0642\u062F \u064A\u0643\u0648\u0646 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0642\u064A\u062F \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0623\u0648 \u0645\u062D\u062C\u0648\u0628\u0627\u064B \u0628\u0633\u0628\u0628 \u0646\u0641\u0627\u062F/\u0627\u0646\u062A\u0647\u0627\u0621 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u0641\u0642 \u0642\u0627\u0639\u062F\u0629 FEFO). \u064A\u0639\u0631\u0636 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A\u0629 \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0641\u0639\u0644\u064A \u0627\u0644\u0645\u0633\u062C\u0651\u0644 \u062D\u062A\u0649 \u0627\u0644\u0622\u0646." : execRow.status === "draft" ? "\u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0645\u062E\u062A\u0627\u0631 \u0645\u0627 \u064A\u0632\u0627\u0644 \u0641\u064A \u062D\u0627\u0644\u0629 \u0645\u0633\u0648\u062F\u0629 \u0648\u0644\u0645 \u064A\u064F\u0639\u062A\u0645\u062F \u062E\u0635\u0645\u0647 \u0627\u0644\u0645\u062E\u0632\u0646\u064A \u0628\u0639\u062F (FEFO). \u064A\u0639\u0631\u0636 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u0641\u0639\u0644\u064A \u0627\u0644\u0645\u0633\u062C\u0651\u0644 \u062D\u062A\u0649 \u0627\u0644\u0622\u0646." : null;
    res.json({
      estimateNumber: header.estimateNumber,
      executionId: execRow?.id ?? null,
      estimatedDirectMaterials: header.directMaterialsCost,
      actualDirectMaterials: totalActualMaterialsCost,
      totalMaterialsVariance: subDec(totalActualMaterialsCost, header.directMaterialsCost, 2),
      components,
      total: totalRow,
      statusNoteAr,
      statusNoteEn: !execRow ? "No approved clinical execution linked yet (may still be draft or blocked by FEFO expired stock). Showing estimate vs actual-so-far." : execRow.status === "draft" ? "Selected execution is still in draft without FEFO deduction yet. Showing actual-so-far." : null,
      items: comparisons
    });
  } catch (error) {
    console.error("Cost variance failed:", error);
    res.status(500).json({ error: "\u062A\u0639\u0630\u0631 \u0627\u062D\u062A\u0633\u0627\u0628 \u0627\u0646\u062D\u0631\u0627\u0641 \u0627\u0644\u0641\u0639\u0644\u064A \u0639\u0646 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A." });
  }
});

// server.ts
dotenv.config();
var releaseInstanceLock = null;
async function startServer() {
  const deploymentConfig = assertDeploymentConfig();
  resolveJwtSecret();
  for (const warning of deploymentConfig.warnings) {
    logger.warn("deployment_warning", { message: warning });
  }
  if (process.env["DISABLE_INSTANCE_LOCK"] !== "true") {
    releaseInstanceLock = acquireInstanceLock(DATA_DIR, { mode: deploymentConfig.mode });
    const cleanupLock = () => {
      if (releaseInstanceLock) {
        releaseInstanceLock();
        releaseInstanceLock = null;
      }
    };
    process.once("exit", cleanupLock);
    process.once("SIGINT", () => {
      cleanupLock();
      process.exit(0);
    });
    process.once("SIGTERM", () => {
      cleanupLock();
      process.exit(0);
    });
  }
  runMigrations();
  startDailyBackupScheduler();
  const app = express();
  const PORT = Number(process.env["PORT"] || 3e3);
  const HOST = process.env["BIND_HOST"] || "0.0.0.0";
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  app.use(cookieParser());
  const largeJsonParser = express.json({ limit: "16mb" });
  app.use("/api/v1/patients/:id/attachments", largeJsonParser);
  app.use("/api/v1/patients/import-csv", largeJsonParser);
  app.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buf) => {
        if (req.originalUrl?.startsWith("/api/v1/webhooks/")) {
          req.rawBody = Buffer.from(buf);
        }
      }
    })
  );
  const isProd = process.env["NODE_ENV"] === "production";
  const scriptSrc = isProd ? "script-src 'self'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  const styleSrc = isProd ? "style-src 'self' 'unsafe-inline'" : "style-src 'self' 'unsafe-inline'";
  const connectSrc = isProd ? "connect-src 'self'" : "connect-src 'self' ws: wss:";
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
    if (isHttps) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    res.setHeader(
      "Content-Security-Policy",
      `default-src 'self'; ${scriptSrc}; ${styleSrc}; img-src 'self' data: blob:; font-src 'self' data:; ${connectSrc}; object-src 'none'; base-uri 'self'`
    );
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "dental-clinic-os",
      mode: "offline-local-sqlite",
      deploymentMode: deploymentConfig.mode,
      persistenceBackend: deploymentConfig.persistenceBackend,
      horizontalScalingSupported: deploymentConfig.horizontalScalingSupported,
      integrityOk: isSqliteIntegrityOk()
    });
  });
  function csrfProtectionMiddleware(req, res, next) {
    const method = req.method.toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      next();
      return;
    }
    if (req.headers["x-requested-with"] === "DentalClinicOS") {
      next();
      return;
    }
    const origin = req.headers.origin;
    const referer = req.headers.referer;
    const host = req.headers["x-forwarded-host"] || req.headers.host || "";
    const checkSource = origin || referer;
    if (!checkSource) {
      res.status(403).json({ error: "Forbidden: Missing Origin or Referer header (CSRF protection)" });
      return;
    }
    try {
      const sourceUrl = new URL(checkSource);
      const sourceHost = sourceUrl.host;
      const cleanHost = host.split(",")[0].trim();
      if (sourceHost === cleanHost || sourceHost.endsWith(".run.app") || sourceHost === "localhost" || sourceHost.startsWith("localhost:") || sourceHost === "127.0.0.1" || sourceHost.startsWith("127.0.0.1:")) {
        next();
        return;
      }
      res.status(403).json({ error: "Forbidden: Origin or Referer does not match host (CSRF protection)" });
    } catch {
      res.status(403).json({ error: "Forbidden: Invalid Origin or Referer URL" });
    }
  }
  app.use("/api/v1", csrfProtectionMiddleware);
  app.use("/api/v1", setupRouter);
  app.use("/api/v1", clinicalRouter);
  app.use("/api/v1", financeInventoryRouter);
  app.use("/api/v1", notificationsRouter);
  app.use("/api/v1", archiveRouter);
  app.use("/api/v1", patientFileRouter);
  app.use("/api/v1", systemRouter);
  app.use("/api/v1", costEstimatorRouter);
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path7.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path7.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, HOST, () => {
    logger.info("server_started", {
      host: HOST,
      port: PORT,
      deploymentMode: deploymentConfig.mode,
      persistenceBackend: deploymentConfig.persistenceBackend
    });
  });
}
startServer().catch((err) => {
  if (releaseInstanceLock) {
    releaseInstanceLock();
    releaseInstanceLock = null;
  }
  logger.error("server_startup_error", err);
  process.exit(1);
});
