var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import cookieParser from "cookie-parser";
import path4 from "path";
import * as dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

// src/db/index.ts
import fs from "fs";
import path from "path";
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
  patientInvoices: () => patientInvoices,
  patientMedications: () => patientMedications,
  patientNotificationPreferences: () => patientNotificationPreferences,
  patients: () => patients,
  payments: () => payments,
  permissions: () => permissions,
  prescriptions: () => prescriptions,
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

// src/db/index.ts
var DATA_DIR = path.resolve(
  process.env["DATA_DIR"] || path.join(process.cwd(), "data")
);
var DB_PATH = path.join(DATA_DIR, "clinic.db");
var BACKUPS_DIR = path.join(DATA_DIR, "backups");
var FILES_DIR = path.join(DATA_DIR, "files");
function ensureDataDirectories() {
  for (const dir of [DATA_DIR, BACKUPS_DIR, FILES_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 448 });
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
var sqlite = global._sqliteConn ?? (global._sqliteConn = openSqlite());
var db = global._drizzleDb ?? (global._drizzleDb = drizzle(sqlite, { schema: schema_exports }));
function reopenDatabase() {
  try {
    sqlite.close();
  } catch {
  }
  sqlite = openSqlite();
  db = drizzle(sqlite, { schema: schema_exports });
  global._sqliteConn = sqlite;
  global._drizzleDb = db;
}
async function withTx(fn) {
  const prev = global._txQueue ?? Promise.resolve();
  let release;
  global._txQueue = new Promise((res) => {
    release = res;
  });
  await prev;
  try {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const result = await fn(db);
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
  sqlite.exec(MIGRATION_SQL);
  try {
    sqlite.exec(`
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
  } catch (err) {
    console.warn("FTS5 virtual table unavailable in this SQLite build; falling back to LIKE search:", err);
  }
}

// src/db/backup.ts
import fs2 from "fs";
import path2 from "path";
import crypto2 from "crypto";
import Database2 from "better-sqlite3";
import { desc } from "drizzle-orm";
var MAX_BACKUPS_TO_KEEP = 30;
function computeFileSha256(filePath) {
  const hash = crypto2.createHash("sha256");
  const buf = fs2.readFileSync(filePath);
  hash.update(buf);
  return hash.digest("hex");
}
function safeBackupPath(filename) {
  const base = path2.basename(filename);
  if (!/^clinic-[\w.-]+\.db$/.test(base)) {
    throw new Error("INVALID_BACKUP_FILENAME");
  }
  const resolved = path2.resolve(BACKUPS_DIR, base);
  if (!resolved.startsWith(BACKUPS_DIR + path2.sep)) {
    throw new Error("PATH_TRAVERSAL_BLOCKED");
  }
  return resolved;
}
async function createDatabaseBackup(triggerType = "manual") {
  ensureDataDirectories();
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `clinic-${stamp}-${triggerType}.db`;
  const destPath = path2.join(BACKUPS_DIR, filename);
  await sqlite.backup(destPath);
  let verified = false;
  const checkConn = new Database2(destPath, { readonly: true });
  try {
    verified = isSqliteIntegrityOk(checkConn);
  } finally {
    checkConn.close();
  }
  const stat = fs2.statSync(destPath);
  const sha2562 = computeFileSha256(destPath);
  fs2.writeFileSync(`${destPath}.sha256`, `${sha2562}  ${filename}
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
  const entries = fs2.readdirSync(BACKUPS_DIR).filter((f) => /^clinic-[\w.-]+\.db$/.test(f)).map((f) => ({
    name: f,
    mtime: fs2.statSync(path2.join(BACKUPS_DIR, f)).mtimeMs
  })).sort((a, b) => b.mtime - a.mtime);
  for (const old of entries.slice(MAX_BACKUPS_TO_KEEP)) {
    try {
      fs2.unlinkSync(path2.join(BACKUPS_DIR, old.name));
      const sidecar = path2.join(BACKUPS_DIR, `${old.name}.sha256`);
      if (fs2.existsSync(sidecar)) fs2.unlinkSync(sidecar);
    } catch {
    }
  }
}
async function listBackups() {
  ensureDataDirectories();
  const dbRecords = await db.select().from(backupHistory).orderBy(desc(backupHistory.createdAt)).limit(50);
  const byName = new Map(dbRecords.map((r) => [r.filename, r]));
  const files = fs2.readdirSync(BACKUPS_DIR).filter((f) => /^clinic-[\w.-]+\.db$/.test(f)).map((f) => {
    const full = path2.join(BACKUPS_DIR, f);
    const stat = fs2.statSync(full);
    const rec = byName.get(f);
    return {
      filename: f,
      sizeBytes: stat.size,
      sha256: rec?.sha256 ?? computeFileSha256(full),
      triggerType: rec?.triggerType ?? "manual",
      verified: rec?.verified ?? true,
      createdAt: rec?.createdAt ?? stat.mtime.toISOString()
    };
  }).sort((a, b) => b.createdAt > a.createdAt ? 1 : -1);
  return files;
}
async function restoreDatabaseFromBackup(filename) {
  const sourcePath = safeBackupPath(filename);
  if (!fs2.existsSync(sourcePath)) {
    throw new Error("BACKUP_NOT_FOUND");
  }
  const sidecarPath = `${sourcePath}.sha256`;
  const actualHash = computeFileSha256(sourcePath);
  if (fs2.existsSync(sidecarPath)) {
    const expectedHash = fs2.readFileSync(sidecarPath, "utf8").trim().split(/\s+/)[0];
    if (expectedHash && expectedHash !== actualHash) {
      throw new Error("BACKUP_CHECKSUM_MISMATCH");
    }
  }
  const checkConn = new Database2(sourcePath, { readonly: true });
  let integrityOk = false;
  try {
    integrityOk = isSqliteIntegrityOk(checkConn);
  } finally {
    checkConn.close();
  }
  if (!integrityOk) {
    throw new Error("BACKUP_INTEGRITY_CHECK_FAILED");
  }
  const safety = await createDatabaseBackup("pre_restore");
  try {
    sqlite.pragma("wal_checkpoint(TRUNCATE)");
  } catch {
  }
  try {
    sqlite.close();
  } catch {
  }
  for (const suffix of ["-wal", "-shm"]) {
    const side = `${DB_PATH}${suffix}`;
    if (fs2.existsSync(side)) {
      fs2.unlinkSync(side);
    }
  }
  fs2.copyFileSync(sourcePath, DB_PATH);
  reopenDatabase();
  runMigrations();
  return {
    ok: true,
    preRestoreBackup: safety.filename,
    restoredFrom: path2.basename(sourcePath)
  };
}
var backupIntervalHandle = null;
function startDailyBackupScheduler() {
  if (backupIntervalHandle) return;
  const ensureDailyBackup = async () => {
    try {
      ensureDataDirectories();
      const todayPrefix = `clinic-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}`;
      const existing = fs2.readdirSync(BACKUPS_DIR).some((f) => f.startsWith(todayPrefix) && f.endsWith(".db"));
      if (!existing && fs2.existsSync(DB_PATH) && fs2.statSync(DB_PATH).size > 0) {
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

// src/routes/setup.ts
import crypto5 from "crypto";
import { Router } from "express";
import { and as and2, asc as asc2, desc as desc3, eq as eq5, sql as sql2 } from "drizzle-orm";

// src/db/bootstrap.ts
import { eq as eq2, sql } from "drizzle-orm";

// src/lib/decimal.ts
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

// src/lib/local-auth.ts
import crypto3 from "crypto";
var EPHEMERAL_SECRET = crypto3.randomBytes(32).toString("hex");
function getJwtSecret() {
  return process.env["JWT_SECRET"] || EPHEMERAL_SECRET;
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
  return ROLE_PERMISSIONS[role || "dentist"] || [];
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
    const perms = req.permissions || [];
    if (!perms.includes(permission)) {
      res.status(403).json({
        error: `Forbidden: Missing required permission (${permission})`
      });
      return;
    }
    next();
  };
}

// src/middleware/rateLimit.ts
function createRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  const { windowMs, maxRequests, keyPrefix } = options;
  return (req, res, next) => {
    const now = Date.now();
    if (buckets.size > 2e3) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    const clientIp = typeof req.ip === "string" && req.ip || typeof req.socket?.remoteAddress === "string" && req.socket.remoteAddress || "unknown";
    const key = `${keyPrefix}:${clientIp}`;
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

// src/db/seed-local.ts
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
async function seedFiveSamplePatients(clinicId, branchId, chairId, dentistId) {
  const existingPatients = await db.select({ id: patients.id }).from(patients).where(eq4(patients.clinicId, clinicId)).limit(1);
  if (existingPatients.length > 0) {
    return { seeded: false, patientCount: 0 };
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
        await tx.insert(payments).values({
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
        });
        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: usdCash.id,
          entryType: "payment_in",
          amount: paidStr,
          currencyCode: "USD",
          fxSnapshotId: fxSnap.id,
          reportingAmount: paidStr,
          referenceType: "payment",
          referenceId: inv.id,
          description: `\u062F\u0641\u0639\u0629 \u0641\u0627\u062A\u0648\u0631\u0629 ${invNum}`,
          createdAt: daysAgo(15)
        });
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
if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    runMigrations();
    const [clinic] = await db.select().from(clinics).limit(1);
    if (!clinic) {
      const init = await initializeFirstClinic({
        username: "admin",
        email: "admin@clinic.local",
        password: process.env["SEED_ADMIN_PASSWORD"] || "Dental@2026",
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

// src/routes/setup.ts
var setupRouter = Router();
var authLimiter = createRateLimiter({
  windowMs: 6e4,
  maxRequests: 30,
  keyPrefix: "local-auth"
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
  const sessionId = crypto5.randomUUID();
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
  setSessionCookie(req, res, token, ttlSeconds);
  return { token, expiresAt, sessionId };
}
function sanitizeUser(u) {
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
setupRouter.get("/auth/status", async (_req, res) => {
  try {
    const initialized = await hasAnyClinic();
    res.json({
      initialized,
      needsSetup: !initialized,
      offlineMode: true,
      currencies: [...STATIC_CURRENCIES]
    });
  } catch (error) {
    console.error("Auth status check failed:", error);
    res.status(500).json({ error: "\u0641\u0634\u0644 \u0641\u062D\u0635 \u062D\u0627\u0644\u0629 \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u062D\u0644\u064A\u0629." });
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
    if (!user.isActive) {
      res.status(403).json({ error: "\u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0639\u0637\u0651\u0644. \u0631\u0627\u062C\u0639 \u0645\u062F\u064A\u0631 \u0627\u0644\u0639\u064A\u0627\u062F\u0629." });
      return;
    }
    if (user.lockedUntil && user.lockedUntil > (/* @__PURE__ */ new Date()).toISOString()) {
      res.status(423).json({
        error: "ACCOUNT_LOCKED",
        lockedUntil: user.lockedUntil,
        message: "\u062A\u0645 \u0642\u0641\u0644 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0624\u0642\u062A\u0627\u064B \u0628\u0639\u062F 5 \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u062E\u0627\u0637\u0626\u0629. \u062D\u0627\u0648\u0644 \u0628\u0639\u062F 15 \u062F\u0642\u064A\u0642\u0629."
      });
      return;
    }
    const valid = verifyPassword(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
      const lockedUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 6e4).toISOString() : null;
      await db.update(users).set({ failedLoginAttempts: nextAttempts >= 5 ? 0 : nextAttempts, lockedUntil }).where(eq5(users.id, user.id));
      await appendAuditLog(db, {
        clinicId: user.clinicId,
        actorUserId: user.id,
        actorEmail: user.email,
        action: lockedUntil ? "LOGIN_LOCKED" : "LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        reason: `Failed login attempt ${nextAttempts}`
      });
      res.status(401).json({
        error: lockedUntil ? "\u062A\u0645 \u0642\u0641\u0644 \u0627\u0644\u062D\u0633\u0627\u0628 \u0644\u0645\u062F\u0629 15 \u062F\u0642\u064A\u0642\u0629 \u0628\u0639\u062F 5 \u0645\u062D\u0627\u0648\u0644\u0627\u062A \u062E\u0627\u0637\u0626\u0629." : "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629."
      });
      return;
    }
    await db.update(users).set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: (/* @__PURE__ */ new Date()).toISOString()
    }).where(eq5(users.id, user.id));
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
      await db.update(localSessions).set({ revokedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq5(localSessions.tokenHash, sha256Hex(raw)));
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  }
});
setupRouter.post("/auth/verify-password", authLimiter, requireAuth, async (req, res) => {
  const password = String(req.body?.password ?? "");
  if (!password || password.length > 256) {
    res.status(401).json({ error: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D\u0629." });
    return;
  }
  const [user] = await db.select().from(users).where(eq5(users.id, req.clinicUser.id)).limit(1);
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
  await db.update(users).set({ preferences: updated }).where(and2(eq5(users.id, req.clinicUser.id), eq5(users.clinicId, req.clinicId)));
  res.json({ ok: true, preferences: updated });
});
setupRouter.get("/bootstrap", requireAuth, async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const [clinic] = await db.select().from(clinics).where(eq5(clinics.id, clinicId)).limit(1);
    const clinicBranches = await db.select().from(branches).where(eq5(branches.clinicId, clinicId));
    const clinicChairs = await db.select().from(chairs).where(eq5(chairs.clinicId, clinicId));
    const clinicHours = await db.select().from(workingHours).where(eq5(workingHours.clinicId, clinicId)).orderBy(asc2(workingHours.dayOfWeek));
    const staffRows = await db.select().from(users).where(eq5(users.clinicId, clinicId)).orderBy(asc2(users.createdAt));
    const currencyList = await db.select().from(currencies);
    const activeRates = await db.select().from(exchangeRates).where(and2(eq5(exchangeRates.clinicId, clinicId), eq5(exchangeRates.isActive, true))).orderBy(desc3(exchangeRates.effectiveAt));
    res.json({
      needsSetup: false,
      clinic,
      branches: clinicBranches,
      chairs: clinicChairs,
      workingHours: clinicHours,
      staff: staffRows.map(sanitizeUser),
      currencies: currencyList,
      exchangeRates: activeRates,
      user: req.clinicUser,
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
      const [row] = await tx.update(clinics).set(updates).where(eq5(clinics.id, clinicId)).returning();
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
      const [u] = await tx.update(users).set({ isActive }).where(and2(eq5(users.id, targetId), eq5(users.clinicId, clinicId))).returning();
      if (u && !isActive) {
        await tx.update(localSessions).set({ revokedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq5(localSessions.userId, u.id));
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
import { Router as Router3 } from "express";
import { and as and5, asc as asc4, desc as desc6, eq as eq8, sql as sql3 } from "drizzle-orm";

// src/services/costing.ts
import { and as and3, asc as asc3, desc as desc4, eq as eq6 } from "drizzle-orm";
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
async function captureFxSnapshot(tx, clinicId, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    const [snap2] = await tx.insert(fxRateSnapshots).values({
      clinicId,
      fromCurrency,
      toCurrency,
      rate: "1.000000",
      source: "identity_same_currency"
    }).returning();
    return { snapshotId: snap2.id, rate: "1.000000", source: snap2.source };
  }
  const [activeRate] = await tx.select().from(exchangeRates).where(
    and3(
      eq6(exchangeRates.clinicId, clinicId),
      eq6(exchangeRates.fromCurrency, fromCurrency),
      eq6(exchangeRates.toCurrency, toCurrency),
      eq6(exchangeRates.isActive, true)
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
  return { snapshotId: snap.id, rate: activeRate.rate, source: activeRate.source };
}
async function allocateFefoAndConsume(tx, params) {
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const [material] = await tx.select().from(materials).where(and3(eq6(materials.id, params.materialId), eq6(materials.clinicId, params.clinicId))).limit(1);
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
    await tx.update(lots).set({ remainingBaseQty: newRemaining, status: newStatus }).where(eq6(lots.id, lot.id));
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
      eq6(stockReservations.clinicId, params.clinicId),
      eq6(stockReservations.executionId, params.executionId),
      eq6(stockReservations.materialId, params.materialId),
      eq6(stockReservations.status, "reserved")
    )
  );
  if (cmpDec(remainingToConsume, "0") > 0) {
    if (!params.allowExceptionalOverride || !params.overrideReason?.trim()) {
      throw new Error(
        `INSUFFICIENT_VALID_STOCK: \u0627\u0644\u0645\u0627\u062F\u0629 "${material.nameAr}" \u0644\u0627 \u062A\u0645\u0644\u0643 \u0631\u0635\u064A\u062F\u0627\u064B \u0635\u0627\u0644\u062D\u0627\u064B \u0643\u0627\u0641\u064A\u0627\u064B (\u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0627\u0644\u0645\u0637\u0644\u0648\u0628: ${remainingToConsume} ${material.baseUnitCode}).`
      );
    }
    const [fallbackLot] = await tx.select().from(lots).where(and3(eq6(lots.clinicId, params.clinicId), eq6(lots.materialId, params.materialId))).orderBy(asc3(lots.createdAt)).limit(1);
    if (!fallbackLot) {
      throw new Error(`NO_LOT_FOR_OVERRIDE: \u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u064A \u062F\u0641\u0639\u0629 \u0645\u0633\u062C\u0644\u0629 \u0644\u0644\u0645\u0627\u062F\u0629 "${material.nameAr}".`);
    }
    const newRem = subDec(fallbackLot.remainingBaseQty, remainingToConsume, 4);
    await tx.update(lots).set({ remainingBaseQty: newRem }).where(eq6(lots.id, fallbackLot.id));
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
  const [exec] = await tx.select().from(procedureExecutions).where(and3(eq6(procedureExecutions.clinicId, clinicId), eq6(procedureExecutions.id, executionId))).limit(1);
  if (!exec) throw new Error("Execution not found");
  const consumptions = await tx.select().from(materialConsumptions).where(and3(eq6(materialConsumptions.clinicId, clinicId), eq6(materialConsumptions.executionId, executionId)));
  const staffTimes = await tx.select().from(executionStaffTimes).where(and3(eq6(executionStaffTimes.clinicId, clinicId), eq6(executionStaffTimes.executionId, executionId)));
  const extCases = await tx.select().from(externalServiceCases).where(and3(eq6(externalServiceCases.clinicId, clinicId), eq6(externalServiceCases.executionId, executionId)));
  const materialsCost = sumDec(consumptions.map((c) => c.totalCostReporting), 4);
  let laborCost = sumDec(staffTimes.map((s) => s.totalLaborCost), 4);
  const incompleteReasons = [];
  if (staffTimes.length === 0) {
    const [dentist] = await tx.select().from(users).where(eq6(users.id, exec.dentistId)).limit(1);
    if (dentist && cmpDec(dentist.hourlyRate, "0") > 0) {
      const hours = divDec(exec.durationMinutes, 60, 6);
      laborCost = mulDec(dentist.hourlyRate, hours, 4);
      await tx.insert(executionStaffTimes).values({
        clinicId,
        executionId,
        staffUserId: dentist.id,
        roleLabel: dentist.role,
        minutesWorked: exec.durationMinutes,
        hourlyRateSnapshot: dentist.hourlyRate,
        currencyCode: dentist.hourlyRateCurrency,
        totalLaborCost: laborCost
      });
    } else {
      incompleteReasons.push("Missing dentist hourly rate for labor cost");
    }
  }
  const extFromCases = sumDec(extCases.map((e) => e.reportingCost), 4);
  const externalLabCost = cmpDec(extFromCases, "0") > 0 ? extFromCases : exec.externalLabCost;
  let overheadCost = exec.overheadCost;
  if (cmpDec(overheadCost, "0") === 0) {
    const [policy] = await tx.select().from(overheadPolicies).where(and3(eq6(overheadPolicies.clinicId, clinicId), eq6(overheadPolicies.isActive, true))).limit(1);
    if (policy) {
      overheadCost = policy.allocationBasis === "per_hour" ? mulDec(policy.rateAmount, divDec(exec.durationMinutes, 60, 6), 4) : policy.rateAmount;
      await tx.update(procedureExecutions).set({ overheadCost }).where(eq6(procedureExecutions.id, executionId));
    }
  }
  if (!exec.fxSnapshotId && exec.currencyCode !== "USD") {
    incompleteReasons.push("INCOMPLETE_FX: Missing FX rate snapshot");
  }
  if (consumptions.some((c) => cmpDec(c.unitCostReporting, "0") <= 0)) {
    incompleteReasons.push("INCOMPLETE_COST: Missing lot unit cost");
  }
  const depreciationCost = exec.assetDepreciationCost;
  const totalActualCost = sumDec(
    [materialsCost, laborCost, externalLabCost, overheadCost, depreciationCost],
    4
  );
  const netRevenue = exec.reportingPrice;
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
  const [exec] = await tx.select().from(procedureExecutions).where(and3(eq6(procedureExecutions.id, params.executionId), eq6(procedureExecutions.clinicId, params.clinicId))).limit(1);
  if (!exec) throw new Error("NOT_FOUND:Procedure execution not found");
  if (exec.status === "invoiced") {
    throw new Error("ALREADY_INVOICED:\u0644\u0627 \u064A\u0645\u0643\u0646 \u0639\u0643\u0633 \u0625\u062C\u0631\u0627\u0621 \u0645\u0641\u0648\u062A\u0631 \u0645\u0628\u0627\u0634\u0631\u0629\u061B \u064A\u0631\u062C\u0649 \u0625\u0635\u062F\u0627\u0631 \u0625\u0634\u0639\u0627\u0631 \u062F\u0627\u0626\u0646 \u0623\u0648\u0644\u0627\u064B.");
  }
  if (exec.status !== "approved") {
    throw new Error(`INVALID_STATE:\u064A\u0645\u0643\u0646 \u0639\u0643\u0633 \u0627\u0644\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u0629 \u0641\u0642\u0637 (\u0627\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629: ${exec.status}).`);
  }
  const consumptions = await tx.select().from(materialConsumptions).where(and3(eq6(materialConsumptions.clinicId, params.clinicId), eq6(materialConsumptions.executionId, exec.id)));
  const restoredMovements = [];
  for (const cons of consumptions) {
    const lotRow = sqlite.prepare(`SELECT id, remaining_base_qty, status, unit_cost_reporting FROM lots WHERE id = ? AND clinic_id = ?`).get(cons.lotId, params.clinicId);
    if (!lotRow) continue;
    const restoredQty = addDec(lotRow.remaining_base_qty, cons.quantityBase, 4);
    await tx.update(lots).set({
      remainingBaseQty: restoredQty,
      status: lotRow.status === "depleted" ? "active" : lotRow.status
    }).where(eq6(lots.id, lotRow.id));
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
      eq6(stockReservations.clinicId, params.clinicId),
      eq6(stockReservations.executionId, exec.id),
      eq6(stockReservations.status, "reserved")
    )
  );
  const [updatedExec] = await tx.update(procedureExecutions).set({ status: "reversed" }).where(eq6(procedureExecutions.id, exec.id)).returning();
  if (exec.planItemId) {
    await tx.update(treatmentPlanItems).set({ status: "planned" }).where(eq6(treatmentPlanItems.id, exec.planItemId));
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
import crypto6 from "crypto";
import { and as and4, desc as desc5, eq as eq7 } from "drizzle-orm";
var SENSITIVE_MEDICAL_KEYWORDS = ["diagnosis", "diagnoses", "medication", "prescription", "allerg", "caries", "\u062A\u0634\u062E\u064A\u0635", "\u062F\u0648\u0627\u0621", "\u062D\u0633\u0627\u0633\u064A\u0629"];
async function ensureDefaultReminderTemplate(tx, clinicId) {
  const existing = await tx.select().from(notificationTemplates).where(and4(eq7(notificationTemplates.clinicId, clinicId), eq7(notificationTemplates.code, "APPT_REMINDER_V1"))).limit(1);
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
      eq7(patientNotificationPreferences.clinicId, params.clinicId),
      eq7(patientNotificationPreferences.patientId, params.patientId),
      eq7(patientNotificationPreferences.channel, "whatsapp")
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
      eq7(notificationJobs.clinicId, params.clinicId),
      eq7(notificationJobs.appointmentId, params.appointmentId),
      eq7(notificationJobs.status, "QUEUED")
    )
  );
}
var notificationsRouter = Router2();
notificationsRouter.post("/webhooks/notifications/:provider", async (req, res) => {
  try {
    const secret = process.env["NOTIFICATION_WEBHOOK_SECRET"];
    if (!secret) {
      res.status(503).json({ error: "Notification webhook secret is not configured" });
      return;
    }
    const provided = String(req.header("x-webhook-signature") || "");
    const rawBody = req.rawBody;
    const hmacPayload = rawBody && rawBody.length > 0 ? rawBody : JSON.stringify(req.body);
    const expected = crypto6.createHmac("sha256", secret).update(hmacPayload).digest("hex");
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto6.timingSafeEqual(a, b)) {
      res.status(401).json({ error: "Invalid webhook signature" });
      return;
    }
    const { jobId, status, providerMessageId, responseCode, errorSummary } = req.body;
    if (!jobId || status !== "SENT" && status !== "FAILED") {
      res.status(400).json({ error: "Valid jobId and status (SENT|FAILED) are required" });
      return;
    }
    const updatedJob = await withTx(async (tx) => {
      const [job] = await tx.select().from(notificationJobs).where(eq7(notificationJobs.id, jobId)).limit(1);
      if (!job) return null;
      const nextAttempt = job.attemptCount + 1;
      await tx.update(notificationJobs).set({
        status,
        attemptCount: nextAttempt,
        skipOrCancelReason: errorSummary || null
      }).where(eq7(notificationJobs.id, job.id));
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
          eq7(patientNotificationPreferences.clinicId, clinicId),
          eq7(patientNotificationPreferences.patientId, patientId)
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
        const upcoming = await db.select().from(appointments).where(and4(eq7(appointments.clinicId, clinicId), eq7(appointments.patientId, patientId)));
        const activeIds = new Set(
          upcoming.filter((a) => ["scheduled", "confirmed"].includes(a.status) && new Date(a.startTime) > /* @__PURE__ */ new Date()).map((a) => a.id)
        );
        const jobs = await db.select().from(notificationJobs).where(
          and4(
            eq7(notificationJobs.clinicId, clinicId),
            eq7(notificationJobs.patientId, patientId),
            eq7(notificationJobs.status, "SKIPPED")
          )
        );
        for (const j of jobs) {
          if (activeIds.has(j.appointmentId)) {
            await db.update(notificationJobs).set({ status: "QUEUED", skipOrCancelReason: null }).where(eq7(notificationJobs.id, j.id));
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
    const list = await db.select().from(notificationTemplates).where(eq7(notificationTemplates.clinicId, clinicId));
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
    const jobs = await db.select().from(notificationJobs).where(eq7(notificationJobs.clinicId, clinicId)).orderBy(desc5(notificationJobs.createdAt));
    const logs = await db.select().from(notificationDeliveryLogs).where(eq7(notificationDeliveryLogs.clinicId, clinicId)).orderBy(desc5(notificationDeliveryLogs.occurredAt));
    const prefs = await db.select().from(patientNotificationPreferences).where(eq7(patientNotificationPreferences.clinicId, clinicId));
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
    const [job] = await db.select().from(notificationJobs).where(and4(eq7(notificationJobs.id, jobId), eq7(notificationJobs.clinicId, clinicId))).limit(1);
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
    const hasProvider = Boolean(process.env["WHATSAPP_PROVIDER_URL"]);
    const newStatus = hasProvider ? "SENT" : "QUEUED";
    const [updated] = await db.update(notificationJobs).set({
      attemptCount: nextAttempt,
      status: newStatus,
      skipOrCancelReason: hasProvider ? null : "Queued for WhatsApp provider gateway dispatch"
    }).where(eq7(notificationJobs.id, job.id)).returning();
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

// src/routes/clinical.ts
var clinicalRouter = Router3();
clinicalRouter.use(requireAuth);
clinicalRouter.patch("/clinic", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { name, nameAr, phone, address, addressAr, defaultToothScheme } = req.body;
    const [before] = await db.select().from(clinics).where(eq8(clinics.id, clinicId)).limit(1);
    const [updated] = await db.update(clinics).set({
      ...name ? { name } : {},
      ...nameAr ? { nameAr } : {},
      ...phone !== void 0 ? { phone } : {},
      ...address !== void 0 ? { address } : {},
      ...addressAr !== void 0 ? { addressAr } : {},
      ...defaultToothScheme ? { defaultToothScheme } : {}
    }).where(eq8(clinics.id, clinicId)).returning();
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
    const [chair] = await db.insert(chairs).values({ clinicId, branchId, code, name, nameAr }).returning();
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "CHAIR_CREATED",
      entityType: "chair",
      entityId: chair.id,
      afterState: chair
    });
    res.status(201).json({ chair });
  } catch (error) {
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
    const [before] = await db.select().from(users).where(and5(eq8(users.id, staffId), eq8(users.clinicId, clinicId))).limit(1);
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
      }).where(and5(eq8(users.id, staffId), eq8(users.clinicId, clinicId))).returning();
      if (isActive === false) {
        await tx.update(localSessions).set({ revokedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq8(localSessions.userId, staffId));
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
    const patientList = await db.select().from(patients).where(eq8(patients.clinicId, clinicId)).orderBy(desc6(patients.createdAt));
    const allAllergies = await db.select().from(allergies).where(and5(eq8(allergies.clinicId, clinicId), eq8(allergies.isActive, true)));
    const histories = await db.select().from(medicalHistories).where(eq8(medicalHistories.clinicId, clinicId));
    const enriched = patientList.map((p) => ({
      ...p,
      allergies: allAllergies.filter((a) => a.patientId === p.id),
      medicalHistory: histories.find((h) => h.patientId === p.id) ?? null
    }));
    res.json({ patients: enriched });
  } catch (error) {
    console.error("Fetch patients failed:", error);
    res.status(500).json({ error: "Failed to load patients." });
  }
});
clinicalRouter.post("/patients", requirePermission("patients:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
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
      chronicDiseases
    } = req.body;
    if (!fullNameAr || !phone) {
      res.status(400).json({ error: "Patient Arabic name and phone are required" });
      return;
    }
    const result = await withTx(async (tx) => {
      const countRes = await tx.select({ count: sql3`count(*)` }).from(patients).where(eq8(patients.clinicId, clinicId));
      const nextNum = 1001 + Number(countRes[0]?.count || 0);
      const fileNumber = `PT-${nextNum}`;
      const [patient] = await tx.insert(patients).values({
        clinicId,
        branchId: branchId || req.clinicUser.branchId,
        fileNumber,
        fullName: fullName || fullNameAr,
        fullNameAr,
        phone,
        gender: gender || "male",
        dateOfBirth: dateOfBirth || null,
        address: address || null,
        primaryDentistId: primaryDentistId || null
      }).returning();
      await tx.insert(medicalHistories).values({
        clinicId,
        patientId: patient.id,
        chronicDiseases: chronicDiseases || null,
        updatedBy: req.clinicUser.id
      });
      if (initialAllergy && initialAllergy.trim()) {
        await tx.insert(allergies).values({
          clinicId,
          patientId: patient.id,
          allergen: initialAllergy.trim(),
          severity: "severe"
        });
      }
      await tx.insert(odontograms).values({
        clinicId,
        patientId: patient.id,
        scheme: "FDI",
        dentitionType: "permanent"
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
      return patient;
    });
    res.status(201).json({ patient: result });
  } catch (error) {
    console.error("Create patient failed:", error);
    res.status(500).json({ error: "Failed to create patient record." });
  }
});
clinicalRouter.get("/patients/:id", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const [patient] = await db.select().from(patients).where(and5(eq8(patients.id, patientId), eq8(patients.clinicId, clinicId))).limit(1);
    if (!patient) {
      res.status(404).json({ error: "Patient not found" });
      return;
    }
    const [history] = await db.select().from(medicalHistories).where(and5(eq8(medicalHistories.patientId, patientId), eq8(medicalHistories.clinicId, clinicId))).limit(1);
    const patientAllergies = await db.select().from(allergies).where(and5(eq8(allergies.patientId, patientId), eq8(allergies.clinicId, clinicId)));
    const medications = await db.select().from(patientMedications).where(and5(eq8(patientMedications.patientId, patientId), eq8(patientMedications.clinicId, clinicId)));
    const patientConsents = await db.select().from(consents).where(and5(eq8(consents.patientId, patientId), eq8(consents.clinicId, clinicId)));
    const patientAttachments = await db.select().from(attachments).where(and5(eq8(attachments.patientId, patientId), eq8(attachments.clinicId, clinicId)));
    const [odontogram] = await db.select().from(odontograms).where(and5(eq8(odontograms.patientId, patientId), eq8(odontograms.clinicId, clinicId))).limit(1);
    const findings = odontogram ? await db.select().from(toothFindings).where(and5(eq8(toothFindings.odontogramId, odontogram.id), eq8(toothFindings.clinicId, clinicId))) : [];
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
    console.error("Get patient detail failed:", error);
    res.status(500).json({ error: "Failed to load patient profile." });
  }
});
clinicalRouter.post("/patients/:id/allergies", requirePermission("patients:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const { allergen, severity, reaction } = req.body;
    if (!allergen) {
      res.status(400).json({ error: "Allergen name is required" });
      return;
    }
    const [created] = await db.insert(allergies).values({
      clinicId,
      patientId,
      allergen,
      severity: severity || "moderate",
      reaction: reaction || null
    }).returning();
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "ALLERGY_RECORDED",
      entityType: "allergy",
      entityId: created.id,
      afterState: created
    });
    res.status(201).json({ allergy: created });
  } catch (error) {
    console.error("Add allergy failed:", error);
    res.status(500).json({ error: "Failed to record allergy." });
  }
});
clinicalRouter.patch("/patients/:id/medical", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.id);
    const { bloodType, chronicDiseases, diabetes, hypertension, bleedingDisorder, cardiacCondition } = req.body;
    const [existing] = await db.select().from(medicalHistories).where(and5(eq8(medicalHistories.patientId, patientId), eq8(medicalHistories.clinicId, clinicId))).limit(1);
    let updated;
    if (existing) {
      [updated] = await db.update(medicalHistories).set({
        bloodType: bloodType ?? existing.bloodType,
        chronicDiseases: chronicDiseases ?? existing.chronicDiseases,
        diabetes: diabetes ?? existing.diabetes,
        hypertension: hypertension ?? existing.hypertension,
        bleedingDisorder: bleedingDisorder ?? existing.bleedingDisorder,
        cardiacCondition: cardiacCondition ?? existing.cardiacCondition,
        updatedBy: req.clinicUser.id,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).where(eq8(medicalHistories.id, existing.id)).returning();
    } else {
      [updated] = await db.insert(medicalHistories).values({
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
    }
    res.json({ medicalHistory: updated });
  } catch (error) {
    console.error("Update medical history failed:", error);
    res.status(500).json({ error: "Failed to update medical history." });
  }
});
clinicalRouter.put("/odontograms/:patientId/tooth", requirePermission("clinical:write"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const patientId = String(req.params.patientId);
    const { toothNumber, condition, surfaces, notes, dentitionType } = req.body;
    if (!toothNumber || !condition) {
      res.status(400).json({ error: "toothNumber and condition are required" });
      return;
    }
    let [odo] = await db.select().from(odontograms).where(and5(eq8(odontograms.patientId, patientId), eq8(odontograms.clinicId, clinicId))).limit(1);
    if (!odo) {
      [odo] = await db.insert(odontograms).values({
        clinicId,
        patientId,
        scheme: "FDI",
        dentitionType: dentitionType || "permanent"
      }).returning();
    }
    const [existing] = await db.select().from(toothFindings).where(
      and5(
        eq8(toothFindings.odontogramId, odo.id),
        eq8(toothFindings.toothNumber, toothNumber),
        eq8(toothFindings.clinicId, clinicId)
      )
    ).limit(1);
    let saved;
    if (existing) {
      [saved] = await db.update(toothFindings).set({
        condition,
        surfaces: surfaces ?? [],
        notes: notes ?? null,
        recordedBy: req.clinicUser.id,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).where(eq8(toothFindings.id, existing.id)).returning();
    } else {
      [saved] = await db.insert(toothFindings).values({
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
    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "ODONTOGRAM_TOOTH_UPDATED",
      entityType: "tooth_finding",
      entityId: saved.id,
      beforeState: existing ?? null,
      afterState: saved
    });
    res.json({ finding: saved });
  } catch (error) {
    console.error("Update odontogram failed:", error);
    res.status(500).json({ error: "Failed to update tooth finding." });
  }
});
clinicalRouter.get("/appointments", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const rows = await db.select().from(appointments).where(eq8(appointments.clinicId, clinicId)).orderBy(asc4(appointments.startTime));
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
    if (!patientId || !dentistId || !chairId || !startTime || !endTime || !reason) {
      res.status(400).json({ error: "Missing required appointment fields" });
      return;
    }
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      res.status(400).json({ error: "Invalid start/end time range" });
      return;
    }
    const effectiveBranchId = branchId || req.clinicUser.branchId;
    const checkDay = localDayOfWeek !== void 0 ? Number(localDayOfWeek) : start.getUTCDay();
    const checkStartHHMM = localStartHHMM || start.toISOString().slice(11, 16);
    const checkEndHHMM = localEndHHMM || end.toISOString().slice(11, 16);
    const created = await withTx(async (tx) => {
      const [wh] = await tx.select().from(workingHours).where(
        and5(
          eq8(workingHours.clinicId, clinicId),
          eq8(workingHours.branchId, effectiveBranchId),
          eq8(workingHours.dayOfWeek, checkDay)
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
      return appt;
    });
    res.status(201).json({ appointment: created });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("CONFLICT:")) {
      res.status(409).json({ error: error.message.replace("CONFLICT:", "") });
      return;
    }
    console.error("Create appointment failed:", error);
    res.status(500).json({ error: "Failed to book appointment." });
  }
});
clinicalRouter.patch("/appointments/:id/status", requirePermission("appointments:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const apptId = String(req.params.id);
    const { status, reason } = req.body;
    const [existing] = await db.select().from(appointments).where(and5(eq8(appointments.id, apptId), eq8(appointments.clinicId, clinicId))).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Appointment not found" });
      return;
    }
    const [updated] = await db.update(appointments).set({ status }).where(eq8(appointments.id, apptId)).returning();
    await db.insert(appointmentStatusHistory).values({
      clinicId,
      appointmentId: apptId,
      fromStatus: existing.status,
      toStatus: status,
      changedBy: req.clinicUser.id,
      reason: reason || null
    });
    if (status === "cancelled" || status === "no_show" || status === "completed") {
      await cancelPendingAppointmentReminders(db, {
        clinicId,
        appointmentId: apptId,
        reason: `Appointment transitioned to ${status}`
      });
    }
    res.json({ appointment: updated });
  } catch (error) {
    console.error("Update appointment status failed:", error);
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
      const [appt] = await db.select().from(appointments).where(and5(eq8(appointments.id, apptId), eq8(appointments.clinicId, clinicId))).limit(1);
      if (!appt) {
        res.status(404).json({ error: "Appointment not found" });
        return;
      }
      if (appt.encounterId) {
        const [existingEnc] = await db.select().from(encounters).where(eq8(encounters.id, appt.encounterId)).limit(1);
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
        await tx.update(appointments).set({ encounterId: enc.id, status: "in_chair" }).where(eq8(appointments.id, appt.id));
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
    const encList = await db.select().from(encounters).where(eq8(encounters.clinicId, clinicId)).orderBy(desc6(encounters.startedAt));
    const notes = await db.select().from(clinicalNotes).where(eq8(clinicalNotes.clinicId, clinicId));
    const dx = await db.select().from(diagnoses).where(eq8(diagnoses.clinicId, clinicId));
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
    const [enc] = await db.insert(encounters).values({
      clinicId,
      branchId: branchId || req.clinicUser.branchId,
      patientId,
      dentistId: dentistId || req.clinicUser.id,
      chairId: chairId || null,
      status: "open",
      chiefComplaint: chiefComplaint || null,
      examinationFindings: examinationFindings || null
    }).returning();
    res.status(201).json({ encounter: enc });
  } catch (error) {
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
    const [enc] = await db.select().from(encounters).where(and5(eq8(encounters.id, encounterId), eq8(encounters.clinicId, clinicId))).limit(1);
    if (!enc) {
      res.status(404).json({ error: "Encounter not found" });
      return;
    }
    const note = await withTx(async (tx) => {
      if (existingNoteId) {
        const [prev] = await tx.select().from(clinicalNotes).where(and5(eq8(clinicalNotes.id, existingNoteId), eq8(clinicalNotes.clinicId, clinicId))).limit(1);
        if (!prev) throw new Error("Note not found");
        const nextVer = prev.currentVersion + 1;
        const newStatus = prev.status === "approved" || prev.status === "amended" ? "amended" : approveNow ? "approved" : "draft";
        const [updated] = await tx.update(clinicalNotes).set({
          content,
          currentVersion: nextVer,
          status: newStatus,
          approvedAt: newStatus === "approved" || newStatus === "amended" ? (/* @__PURE__ */ new Date()).toISOString() : null
        }).where(eq8(clinicalNotes.id, existingNoteId)).returning();
        await tx.insert(clinicalNoteVersions).values({
          clinicId,
          clinicalNoteId: updated.id,
          versionNumber: nextVer,
          content,
          authorId: req.clinicUser.id,
          changeReason: changeReason || (prev.status === "approved" ? "Addendum to approved clinical note" : "Draft revision")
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
      return created;
    });
    res.status(201).json({ note });
  } catch (error) {
    console.error("Save clinical note failed:", error);
    res.status(500).json({ error: "Failed to save clinical note." });
  }
});
clinicalRouter.get("/procedure-templates", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const templates = await db.select().from(procedureTemplates).where(eq8(procedureTemplates.clinicId, clinicId));
    const versions = await db.select().from(procedureTemplateVersions).where(eq8(procedureTemplateVersions.clinicId, clinicId)).orderBy(desc6(procedureTemplateVersions.versionNumber));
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
      if (!code?.trim() || !nameAr?.trim() || !defaultPrice || cmpDec(defaultPrice, "0") < 0) {
        res.status(400).json({ error: "code, nameAr, and valid defaultPrice are required" });
        return;
      }
      const created = await withTx(async (tx) => {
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
      const [tpl] = await db.select().from(procedureTemplates).where(and5(eq8(procedureTemplates.id, templateId), eq8(procedureTemplates.clinicId, clinicId))).limit(1);
      if (!tpl) {
        res.status(404).json({ error: "Template not found" });
        return;
      }
      const newVer = await withTx(async (tx) => {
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
        await tx.update(procedureTemplates).set({ currentVersionNumber: nextNum, defaultPrice: defaultPrice || tpl.defaultPrice }).where(eq8(procedureTemplates.id, templateId));
        return ver;
      });
      res.status(201).json({ version: newVer });
    } catch (error) {
      console.error("Create template version failed:", error);
      res.status(500).json({ error: "Failed to create template version." });
    }
  }
);
clinicalRouter.get("/treatment-plans", requirePermission("patients:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const plans = await db.select().from(treatmentPlans).where(eq8(treatmentPlans.clinicId, clinicId)).orderBy(desc6(treatmentPlans.createdAt));
    const items = await db.select().from(treatmentPlanItems).where(eq8(treatmentPlanItems.clinicId, clinicId));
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
      res.status(400).json({ error: "patientId and title are required" });
      return;
    }
    const plan = await withTx(async (tx) => {
      const [createdPlan] = await tx.insert(treatmentPlans).values({
        clinicId,
        patientId,
        dentistId: dentistId || req.clinicUser.id,
        title,
        status: "proposed"
      }).returning();
      if (items && items.length > 0) {
        for (const item of items) {
          const [tpl] = await tx.select().from(procedureTemplates).where(and5(eq8(procedureTemplates.id, item.templateId), eq8(procedureTemplates.clinicId, clinicId))).limit(1);
          if (!tpl) continue;
          const [ver] = await tx.select().from(procedureTemplateVersions).where(
            and5(
              eq8(procedureTemplateVersions.templateId, tpl.id),
              eq8(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber)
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
    console.error("Create treatment plan failed:", error);
    res.status(500).json({ error: "Failed to create treatment plan." });
  }
});
clinicalRouter.get("/executions", requirePermission("clinical:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const execs = await db.select().from(procedureExecutions).where(eq8(procedureExecutions.clinicId, clinicId)).orderBy(desc6(procedureExecutions.createdAt));
    const snapshots = await db.select().from(costSnapshots).where(eq8(costSnapshots.clinicId, clinicId));
    const consumptions = await db.select().from(materialConsumptions).where(eq8(materialConsumptions.clinicId, clinicId));
    const staffTimes = await db.select().from(executionStaffTimes).where(eq8(executionStaffTimes.clinicId, clinicId));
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
      res.status(400).json({ error: "encounterId, patientId, and templateId are required" });
      return;
    }
    const [tpl] = await db.select().from(procedureTemplates).where(and5(eq8(procedureTemplates.id, templateId), eq8(procedureTemplates.clinicId, clinicId))).limit(1);
    if (!tpl) {
      res.status(404).json({ error: "Procedure template not found" });
      return;
    }
    const [ver] = await db.select().from(procedureTemplateVersions).where(
      and5(
        eq8(procedureTemplateVersions.templateId, tpl.id),
        eq8(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber)
      )
    ).limit(1);
    if (!ver) {
      res.status(404).json({ error: "Template version not found" });
      return;
    }
    const execCurrency = currencyCode || tpl.currencyCode || "USD";
    const price = agreedPrice || ver.defaultPrice;
    const created = await withTx(async (tx) => {
      const fx = await captureFxSnapshot(tx, clinicId, execCurrency, "USD");
      if (!fx) {
        throw new Error(`MISSING_FX: \u0644\u0627 \u064A\u0648\u062C\u062F \u0633\u0639\u0631 \u0635\u0631\u0641 \u0646\u0634\u0637 \u0645\u0646 ${execCurrency} \u0625\u0644\u0649 USD`);
      }
      const reportingPrice = mulDec(price, fx.rate, 4);
      const [exec] = await tx.insert(procedureExecutions).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        encounterId,
        patientId,
        planItemId: planItemId || null,
        templateId: tpl.id,
        templateVersionId: ver.id,
        dentistId: dentistId || req.clinicUser.id,
        chairId: chairId || null,
        toothNumber: toothNumber || null,
        status: "draft",
        durationMinutes: Number(durationMinutes) || ver.estimatedMinutes,
        agreedPrice: price,
        currencyCode: execCurrency,
        fxSnapshotId: fx.snapshotId,
        reportingPrice,
        externalLabCost: externalLabCost || "0.0000",
        notes: notes || null
      }).returning();
      return exec;
    });
    res.status(201).json({ execution: created });
  } catch (error) {
    console.error("Create execution failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to create execution." });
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
      const [existingKey] = await db.select().from(idempotencyKeys).where(and5(eq8(idempotencyKeys.clinicId, clinicId), eq8(idempotencyKeys.key, idempotencyKey))).limit(1);
      if (existingKey) {
        res.status(existingKey.statusCode).json(existingKey.responseBody);
        return;
      }
      const result = await withTx(async (tx) => {
        const [exec] = await tx.select().from(procedureExecutions).where(and5(eq8(procedureExecutions.id, executionId), eq8(procedureExecutions.clinicId, clinicId))).limit(1);
        if (!exec) {
          throw new Error("NOT_FOUND:Procedure execution not found");
        }
        if (exec.status !== "draft") {
          throw new Error("ALREADY_APPROVED:\u0647\u0630\u0627 \u0627\u0644\u0625\u062C\u0631\u0627\u0621 \u0645\u0639\u062A\u0645\u062F \u0628\u0627\u0644\u0641\u0639\u0644 \u0648\u0644\u0627 \u064A\u0645\u0643\u0646 \u062E\u0635\u0645 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0644\u0647 \u0645\u0631\u062A\u064A\u0646.");
        }
        const [ver] = await tx.select().from(procedureTemplateVersions).where(eq8(procedureTemplateVersions.id, exec.templateVersionId)).limit(1);
        const effectiveDuration = durationMinutes ? Number(durationMinutes) : exec.durationMinutes;
        const effectiveExtCost = externalLabCost !== void 0 ? externalLabCost : exec.externalLabCost;
        await tx.update(procedureExecutions).set({
          durationMinutes: effectiveDuration,
          externalLabCost: effectiveExtCost,
          status: "approved",
          approvedBy: req.clinicUser.id,
          approvedAt: (/* @__PURE__ */ new Date()).toISOString()
        }).where(eq8(procedureExecutions.id, executionId));
        const itemsToConsume = materialsUsed && materialsUsed.length > 0 ? materialsUsed : (ver?.materialsSpec || []).map((m) => ({ materialId: m.materialId, quantityBase: m.quantityBase }));
        for (const mat of itemsToConsume) {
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
          await tx.update(treatmentPlanItems).set({ status: "completed" }).where(eq8(treatmentPlanItems.id, exec.planItemId));
        }
        const snapshot = await computeExecutionCostSnapshot(tx, clinicId, executionId);
        const [approvedExec] = await tx.select().from(procedureExecutions).where(eq8(procedureExecutions.id, executionId)).limit(1);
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
        const [exec] = await tx.select().from(procedureExecutions).where(and5(eq8(procedureExecutions.id, executionId), eq8(procedureExecutions.clinicId, clinicId))).limit(1);
        if (!exec) throw new Error("NOT_FOUND:Procedure execution not found");
        if (exec.status !== "draft") throw new Error("INVALID_STATE:Reservations apply to draft executions only");
        const [ver] = await tx.select().from(procedureTemplateVersions).where(eq8(procedureTemplateVersions.id, exec.templateVersionId)).limit(1);
        const items = materialsPlanned && materialsPlanned.length > 0 ? materialsPlanned : (ver?.materialsSpec || []).map((m) => ({ materialId: m.materialId, quantityBase: m.quantityBase }));
        const created = [];
        for (const item of items) {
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
      res.status(msg.startsWith("INSUFFICIENT") ? 409 : 400).json({ error: msg.replace(/^[A-Z_]+:/, "") });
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
      const status = msg.startsWith("ALREADY_INVOICED") || msg.startsWith("INVALID_STATE") ? 409 : 400;
      res.status(status).json({ error: msg.replace(/^[A-Z_]+:/, "") });
    }
  }
);

// src/routes/financeInventory.ts
import { Router as Router4 } from "express";
import { and as and6, asc as asc5, desc as desc7, eq as eq9 } from "drizzle-orm";
var financeInventoryRouter = Router4();
financeInventoryRouter.use(requireAuth);
financeInventoryRouter.get("/inventory", requirePermission("inventory:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const materialList = await db.select().from(materials).where(eq9(materials.clinicId, clinicId)).orderBy(asc5(materials.name));
    const lotList = await db.select().from(lots).where(eq9(lots.clinicId, clinicId)).orderBy(asc5(lots.expiryDate));
    const movements = await db.select().from(stockMovements).where(eq9(stockMovements.clinicId, clinicId)).orderBy(desc7(stockMovements.createdAt)).limit(100);
    const supplierList = await db.select().from(suppliers).where(eq9(suppliers.clinicId, clinicId));
    const poList = await db.select().from(purchaseInvoices).where(eq9(purchaseInvoices.clinicId, clinicId)).orderBy(desc7(purchaseInvoices.createdAt));
    const poLines = await db.select().from(purchaseInvoiceLines).where(eq9(purchaseInvoiceLines.clinicId, clinicId));
    const receipts = await db.select().from(goodsReceipts).where(eq9(goodsReceipts.clinicId, clinicId)).orderBy(desc7(goodsReceipts.createdAt));
    const locations = await db.select().from(stockLocations).where(eq9(stockLocations.clinicId, clinicId));
    const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const in30Days = new Date(Date.now() + 30 * 86400 * 1e3).toISOString().slice(0, 10);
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
    res.json({
      materials: enrichedMaterials,
      lots: lotList,
      movements,
      suppliers: supplierList,
      locations,
      purchaseInvoices: poList.map((po) => ({
        ...po,
        lines: poLines.filter((l) => l.purchaseInvoiceId === po.id),
        receipt: receipts.find((r) => r.purchaseInvoiceId === po.id) ?? null
      }))
    });
  } catch (error) {
    console.error("Load inventory failed:", error);
    res.status(500).json({ error: "Failed to load inventory data." });
  }
});
financeInventoryRouter.post("/materials", requirePermission("inventory:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { sku, name, nameAr, category, baseUnitCode, minStockLevel } = req.body;
    if (!sku || !nameAr || !baseUnitCode) {
      res.status(400).json({ error: "SKU, nameAr, and baseUnitCode are required" });
      return;
    }
    const [created] = await db.insert(materials).values({
      clinicId,
      sku,
      name: name || nameAr,
      nameAr,
      category: category || "restorative",
      baseUnitCode,
      minStockLevel: minStockLevel || "5.0000"
    }).returning();
    res.status(201).json({ material: created });
  } catch (error) {
    console.error("Create material failed:", error);
    res.status(500).json({ error: "Failed to create material." });
  }
});
financeInventoryRouter.post("/suppliers", requirePermission("purchasing:manage"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { name, nameAr, phone, email, address } = req.body;
    if (!nameAr?.trim()) {
      res.status(400).json({ error: "Supplier name (Arabic) is required" });
      return;
    }
    const [created] = await db.insert(suppliers).values({
      clinicId,
      name: (name || nameAr).trim(),
      nameAr: nameAr.trim(),
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      address: address?.trim() || null
    }).returning();
    res.status(201).json({ supplier: created });
  } catch (error) {
    console.error("Create supplier failed:", error);
    res.status(500).json({ error: "Failed to create supplier." });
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
      const fx = await captureFxSnapshot(tx, clinicId, currencyCode || "USD", "USD");
      if (!fx) {
        throw new Error(`MISSING_FX: \u0644\u0627 \u064A\u0648\u062C\u062F \u0633\u0639\u0631 \u0635\u0631\u0641 \u0646\u0634\u0637 \u0644\u0644\u0639\u0645\u0644\u0629 ${currencyCode}`);
      }
      let subtotal = "0.0000";
      const preparedLines = lines.map((l) => {
        const totalBase = mulDec(l.quantityPacks, l.baseUnitsPerPack, 4);
        const gross = mulDec(l.quantityPacks, l.unitPricePerPack, 4);
        const disc = l.lineDiscount || "0.0000";
        const lineTotal = subDec(gross, disc, 4);
        subtotal = addDec(subtotal, lineTotal, 4);
        return { ...l, totalBase, lineDiscount: disc, lineTotal };
      });
      const invDiscount = discountAmount || "0.0000";
      const extraCost = shippingAndTax || "0.0000";
      const totalAmount = addDec(subDec(subtotal, invDiscount, 4), extraCost, 4);
      const reportingTotal = mulDec(totalAmount, fx.rate, 4);
      const [po] = await tx.insert(purchaseInvoices).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        supplierId,
        invoiceNumber,
        invoiceDate: invoiceDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        currencyCode: currencyCode || "USD",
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
      const [loc] = await tx.select().from(stockLocations).where(eq9(stockLocations.clinicId, clinicId)).limit(1);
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
      return { po, receipt };
    });
    res.status(201).json(result);
  } catch (error) {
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
        const [gr] = await tx.select().from(goodsReceipts).where(and6(eq9(goodsReceipts.id, receiptId), eq9(goodsReceipts.clinicId, clinicId))).limit(1);
        if (!gr) throw new Error("Goods receipt not found");
        if (gr.status === "approved") throw new Error("Goods receipt is already approved");
        const [po] = await tx.select().from(purchaseInvoices).where(eq9(purchaseInvoices.id, gr.purchaseInvoiceId)).limit(1);
        const lines = await tx.select().from(purchaseInvoiceLines).where(eq9(purchaseInvoiceLines.purchaseInvoiceId, po.id));
        const fx = await captureFxSnapshot(tx, clinicId, po.currencyCode, "USD");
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
          const unitCostReporting = mulDec(unitCostOriginal, fx.rate, 6);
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
            totalCostReporting: mulDec(line.totalBaseUnits, unitCostReporting, 4),
            referenceType: "goods_receipt",
            referenceId: gr.id,
            reason: `Approved receipt ${gr.receiptNumber}`,
            createdBy: req.clinicUser.id
          });
          lotsResult.push(newLot);
        }
        await tx.update(goodsReceipts).set({ status: "approved", approvedBy: req.clinicUser.id, approvedAt: (/* @__PURE__ */ new Date()).toISOString() }).where(eq9(goodsReceipts.id, gr.id));
        await tx.update(purchaseInvoices).set({ status: "received" }).where(eq9(purchaseInvoices.id, po.id));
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
        const [lot] = await tx.select().from(lots).where(and6(eq9(lots.id, lotId), eq9(lots.clinicId, clinicId))).limit(1);
        if (!lot) throw new Error("Lot not found");
        const isOut = movementType !== "adjustment_in";
        if (isOut && cmpDec(lot.remainingBaseQty, quantityBase) < 0) {
          throw new Error("Cannot adjust below 0 remaining quantity");
        }
        const newQty = isOut ? subDec(lot.remainingBaseQty, quantityBase, 4) : addDec(lot.remainingBaseQty, quantityBase, 4);
        const newStatus = cmpDec(newQty, "0") === 0 ? "depleted" : "active";
        await tx.update(lots).set({ remainingBaseQty: newQty, status: newStatus }).where(eq9(lots.id, lotId));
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
        if (!lot) throw new Error("Lot not found");
        const newQty = addDec(lot.remaining_base_qty, quantityBase, 4);
        if (cmpDec(newQty, lot.initial_base_qty) > 0) {
          throw new Error(`\u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0631\u062A\u062C\u0639\u0629 \u062A\u062C\u0639\u0644 \u0631\u0635\u064A\u062F \u0627\u0644\u062F\u0641\u0639\u0629 (${newQty}) \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0633\u062A\u0644\u0645\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 (${lot.initial_base_qty})`);
        }
        const newStatus = lot.status === "depleted" ? "active" : lot.status;
        await tx.update(lots).set({ remainingBaseQty: newQty, status: newStatus }).where(eq9(lots.id, lot.id));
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
      console.error("Stock partial return failed:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Failed to return stock to lot." });
    }
  }
);
financeInventoryRouter.get("/finance", requirePermission("finance:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const invoices = await db.select().from(patientInvoices).where(eq9(patientInvoices.clinicId, clinicId)).orderBy(desc7(patientInvoices.issuedAt));
    const lines = await db.select().from(invoiceLines).where(eq9(invoiceLines.clinicId, clinicId));
    const paymentList = await db.select().from(payments).where(eq9(payments.clinicId, clinicId)).orderBy(desc7(payments.receivedAt));
    const credits = await db.select().from(creditNotes).where(eq9(creditNotes.clinicId, clinicId)).orderBy(desc7(creditNotes.createdAt));
    const refundList = await db.select().from(refunds).where(eq9(refunds.clinicId, clinicId)).orderBy(desc7(refunds.processedAt));
    const expenseList = await db.select().from(expenses).where(eq9(expenses.clinicId, clinicId)).orderBy(desc7(expenses.createdAt));
    const accounts = await db.select().from(cashAccounts).where(eq9(cashAccounts.clinicId, clinicId));
    const rates = await db.select().from(exchangeRates).where(eq9(exchangeRates.clinicId, clinicId)).orderBy(desc7(exchangeRates.effectiveAt));
    const ledger = await db.select().from(cashLedgerEntries).where(eq9(cashLedgerEntries.clinicId, clinicId)).orderBy(desc7(cashLedgerEntries.createdAt)).limit(100);
    const closings = await db.select().from(cashShiftClosings).where(eq9(cashShiftClosings.clinicId, clinicId)).orderBy(desc7(cashShiftClosings.createdAt)).limit(50);
    res.json({
      invoices: invoices.map((inv) => ({
        ...inv,
        lines: lines.filter((l) => l.invoiceId === inv.id)
      })),
      payments: paymentList,
      creditNotes: credits,
      refunds: refundList,
      expenses: expenseList,
      cashAccounts: accounts,
      exchangeRates: rates,
      cashLedger: ledger,
      cashClosings: closings
    });
  } catch (error) {
    console.error("Load finance failed:", error);
    res.status(500).json({ error: "Failed to load financial ledger." });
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
      const execs = [];
      for (const eid of executionIds) {
        const [ex] = await tx.select().from(procedureExecutions).where(and6(eq9(procedureExecutions.id, eid), eq9(procedureExecutions.clinicId, clinicId))).limit(1);
        if (!ex) throw new Error(`Execution not found: ${eid}`);
        if (ex.status !== "approved") {
          throw new Error(`\u064A\u064F\u0645\u0646\u0639 \u0625\u0635\u062F\u0627\u0631 \u0641\u0627\u062A\u0648\u0631\u0629 \u0644\u0625\u062C\u0631\u0627\u0621 \u063A\u064A\u0631 \u0645\u0639\u062A\u0645\u062F \u0645\u0646 \u0627\u0644\u0637\u0628\u064A\u0628 (${eid})`);
        }
        execs.push(ex);
      }
      const invCurrency = currencyCode || execs[0].currencyCode || "USD";
      const fx = await captureFxSnapshot(tx, clinicId, invCurrency, "USD");
      if (!fx) throw new Error(`Missing FX rate for ${invCurrency}`);
      const subtotal = sumDec(
        execs.map((e) => e.agreedPrice),
        4
      );
      const disc = discountAmount || "0.0000";
      const totalAmount = subDec(subtotal, disc, 4);
      const reportingTotal = mulDec(totalAmount, fx.rate, 4);
      const invNum = `INV-${(/* @__PURE__ */ new Date()).getFullYear()}-${String(Date.now()).slice(-4)}`;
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
        await tx.update(procedureExecutions).set({ status: "invoiced" }).where(eq9(procedureExecutions.id, ex.id));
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
    console.error("Issue invoice failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to issue invoice." });
  }
});
financeInventoryRouter.post("/payments", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const idempotencyKey = req.header("Idempotency-Key") || `pay-${Date.now()}-${Math.random()}`;
    const { invoiceId, cashAccountId, amount, paymentMethod, referenceNote } = req.body;
    if (!invoiceId || !cashAccountId || !amount || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "invoiceId, cashAccountId, and positive amount are required" });
      return;
    }
    const [existingKey] = await db.select().from(idempotencyKeys).where(and6(eq9(idempotencyKeys.clinicId, clinicId), eq9(idempotencyKeys.key, idempotencyKey))).limit(1);
    if (existingKey) {
      res.status(existingKey.statusCode).json(existingKey.responseBody);
      return;
    }
    const result = await withTx(async (tx) => {
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq9(patientInvoices.id, invoiceId), eq9(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("Invoice not found");
      const [account] = await tx.select().from(cashAccounts).where(and6(eq9(cashAccounts.id, cashAccountId), eq9(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("Cash account not found");
      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
      if (!fx) throw new Error(`Missing FX rate for ${account.currencyCode}`);
      let creditToInvoiceAmount = amount;
      if (account.currencyCode !== inv.currencyCode) {
        const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
        if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
        creditToInvoiceAmount = mulDec(amount, crossFx.rate, 4);
      }
      if (cmpDec(creditToInvoiceAmount, inv.balanceDue) > 0) {
        throw new Error(`\u0627\u0644\u0645\u0628\u0644\u063A \u0627\u0644\u0645\u062F\u0641\u0648\u0639 \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0639\u0644\u0649 \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 (${inv.balanceDue} ${inv.currencyCode})`);
      }
      const reportingAmount = mulDec(amount, fx.rate, 4);
      const [pay] = await tx.insert(payments).values({
        clinicId,
        branchId: inv.branchId,
        patientId: inv.patientId,
        invoiceId: inv.id,
        cashAccountId: account.id,
        amount,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        paymentMethod: paymentMethod || "cash",
        referenceNote: referenceNote || null,
        receivedBy: req.clinicUser.id
      }).returning();
      const newPaid = addDec(inv.paidAmount, creditToInvoiceAmount, 4);
      const newBalance = subDec(inv.balanceDue, creditToInvoiceAmount, 4);
      const newStatus = cmpDec(newBalance, "0") === 0 ? "paid" : "partially_paid";
      const [updatedInv] = await tx.update(patientInvoices).set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus }).where(eq9(patientInvoices.id, inv.id)).returning();
      const newCashBalance = addDec(account.currentBalance, amount, 4);
      await tx.update(cashAccounts).set({ currentBalance: newCashBalance }).where(eq9(cashAccounts.id, account.id));
      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: "payment_in",
        amount,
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
        endpoint: "/api/v1/payments",
        statusCode: 201,
        responseBody: body
      });
      return body;
    });
    res.status(201).json(result);
  } catch (error) {
    console.error("Record payment failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record payment." });
  }
});
financeInventoryRouter.post("/payments/multi", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const idempotencyKey = req.header("Idempotency-Key") || `mpay-${Date.now()}-${Math.random()}`;
    const { invoiceId, legs } = req.body;
    if (!invoiceId || !legs?.length) {
      res.status(400).json({ error: "invoiceId and at least one payment leg are required" });
      return;
    }
    const [existingKey] = await db.select().from(idempotencyKeys).where(and6(eq9(idempotencyKeys.clinicId, clinicId), eq9(idempotencyKeys.key, idempotencyKey))).limit(1);
    if (existingKey) {
      res.status(existingKey.statusCode).json(existingKey.responseBody);
      return;
    }
    const result = await withTx(async (tx) => {
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq9(patientInvoices.id, invoiceId), eq9(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("Invoice not found");
      let totalCreditToInvoice = "0.0000";
      const createdPayments = [];
      for (const leg of legs) {
        if (!leg.cashAccountId || !leg.amount || cmpDec(leg.amount, "0") <= 0) {
          throw new Error("Each payment leg must have a valid cashAccountId and positive amount");
        }
        const [account] = await tx.select().from(cashAccounts).where(and6(eq9(cashAccounts.id, leg.cashAccountId), eq9(cashAccounts.clinicId, clinicId))).limit(1);
        if (!account) throw new Error(`Cash account not found: ${leg.cashAccountId}`);
        const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
        if (!fx) throw new Error(`Missing FX rate for ${account.currencyCode}`);
        let creditToInv = leg.amount;
        if (account.currencyCode !== inv.currencyCode) {
          const crossFx = await captureFxSnapshot(tx, clinicId, account.currencyCode, inv.currencyCode);
          if (!crossFx) throw new Error(`Missing FX rate between ${account.currencyCode} and ${inv.currencyCode}`);
          creditToInv = mulDec(leg.amount, crossFx.rate, 4);
        }
        totalCreditToInvoice = addDec(totalCreditToInvoice, creditToInv, 4);
        const reportingAmount = mulDec(leg.amount, fx.rate, 4);
        const [pay] = await tx.insert(payments).values({
          clinicId,
          branchId: inv.branchId,
          patientId: inv.patientId,
          invoiceId: inv.id,
          cashAccountId: account.id,
          amount: leg.amount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          paymentMethod: leg.paymentMethod || "cash",
          referenceNote: leg.referenceNote || "Multi-currency split leg",
          receivedBy: req.clinicUser.id
        }).returning();
        await tx.update(cashAccounts).set({ currentBalance: addDec(account.currentBalance, leg.amount, 4) }).where(eq9(cashAccounts.id, account.id));
        await tx.insert(cashLedgerEntries).values({
          clinicId,
          cashAccountId: account.id,
          entryType: "payment_in",
          amount: leg.amount,
          currencyCode: account.currencyCode,
          fxSnapshotId: fx.snapshotId,
          reportingAmount,
          referenceType: "payment",
          referenceId: pay.id,
          description: `Split payment on ${inv.invoiceNumber}`
        });
        createdPayments.push(pay);
      }
      if (cmpDec(totalCreditToInvoice, inv.balanceDue) > 0) {
        throw new Error(`\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0645\u062D\u0648\u0644\u0629 (${totalCreditToInvoice} ${inv.currencyCode}) \u064A\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u0645\u062A\u0628\u0642\u064A (${inv.balanceDue} ${inv.currencyCode})`);
      }
      const newPaid = addDec(inv.paidAmount, totalCreditToInvoice, 4);
      const newBalance = subDec(inv.balanceDue, totalCreditToInvoice, 4);
      const newStatus = cmpDec(newBalance, "0") === 0 ? "paid" : "partially_paid";
      const [updatedInv] = await tx.update(patientInvoices).set({ paidAmount: newPaid, balanceDue: newBalance, status: newStatus }).where(eq9(patientInvoices.id, inv.id)).returning();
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
        endpoint: "/api/v1/payments/multi",
        statusCode: 201,
        responseBody: body
      });
      return body;
    });
    res.status(201).json(result);
  } catch (error) {
    console.error("Multi payment failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record split payment." });
  }
});
financeInventoryRouter.post("/credit-notes", requirePermission("finance:invoice"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { invoiceId, amount, reason } = req.body;
    if (!invoiceId || !amount || !reason?.trim() || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "invoiceId, positive amount, and reason are required" });
      return;
    }
    const cn = await withTx(async (tx) => {
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq9(patientInvoices.id, invoiceId), eq9(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("Invoice not found");
      const fx = await captureFxSnapshot(tx, clinicId, inv.currencyCode, "USD");
      if (!fx) throw new Error("Missing FX rate");
      const reportingAmount = mulDec(amount, fx.rate, 4);
      const creditNum = `CN-${String(Date.now()).slice(-5)}`;
      const [created] = await tx.insert(creditNotes).values({
        clinicId,
        invoiceId: inv.id,
        patientId: inv.patientId,
        creditNumber: creditNum,
        amount,
        currencyCode: inv.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        reason,
        createdBy: req.clinicUser.id
      }).returning();
      const newCreditTotal = addDec(inv.creditNoteTotal, amount, 4);
      const newTotal = subDec(inv.totalAmount, amount, 4);
      const newBalance = subDec(inv.balanceDue, amount, 4);
      await tx.update(patientInvoices).set({
        creditNoteTotal: newCreditTotal,
        totalAmount: cmpDec(newTotal, "0") < 0 ? "0.0000" : newTotal,
        balanceDue: cmpDec(newBalance, "0") < 0 ? "0.0000" : newBalance,
        status: cmpDec(newBalance, "0") <= 0 ? "paid" : inv.status
      }).where(eq9(patientInvoices.id, inv.id));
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
      return created;
    });
    res.status(201).json({ creditNote: cn });
  } catch (error) {
    console.error("Credit note failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to issue credit note." });
  }
});
financeInventoryRouter.post("/refunds", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { invoiceId, cashAccountId, amount, reason } = req.body;
    if (!invoiceId || !cashAccountId || !amount || !reason?.trim() || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "invoiceId, cashAccountId, positive amount, and reason are required" });
      return;
    }
    const refund = await withTx(async (tx) => {
      const [inv] = await tx.select().from(patientInvoices).where(and6(eq9(patientInvoices.id, invoiceId), eq9(patientInvoices.clinicId, clinicId))).limit(1);
      if (!inv) throw new Error("Invoice not found");
      const [account] = await tx.select().from(cashAccounts).where(and6(eq9(cashAccounts.id, cashAccountId), eq9(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("Cash account not found");
      if (cmpDec(account.currentBalance, amount) < 0) {
        throw new Error("\u0631\u0635\u064A\u062F \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0627\u0633\u062A\u0631\u062F\u0627\u062F \u0627\u0644\u0646\u0642\u062F\u064A");
      }
      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
      if (!fx) throw new Error("Missing FX rate");
      const reportingAmount = mulDec(amount, fx.rate, 4);
      const [created] = await tx.insert(refunds).values({
        clinicId,
        patientId: inv.patientId,
        invoiceId: inv.id,
        cashAccountId: account.id,
        amount,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        reason,
        processedBy: req.clinicUser.id
      }).returning();
      await tx.update(cashAccounts).set({ currentBalance: subDec(account.currentBalance, amount, 4) }).where(eq9(cashAccounts.id, account.id));
      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: "refund_out",
        amount: mulDec(amount, "-1", 4),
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
        afterState: created,
        reason
      });
      return created;
    });
    res.status(201).json({ refund });
  } catch (error) {
    console.error("Refund failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to process refund." });
  }
});
financeInventoryRouter.post("/expenses", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { category, description, cashAccountId, amount, expenseDate } = req.body;
    if (!category || !description || !cashAccountId || !amount || cmpDec(amount, "0") <= 0) {
      res.status(400).json({ error: "All expense fields and positive amount are required" });
      return;
    }
    const expense = await withTx(async (tx) => {
      const [account] = await tx.select().from(cashAccounts).where(and6(eq9(cashAccounts.id, cashAccountId), eq9(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("Cash account not found");
      if (cmpDec(account.currentBalance, amount) < 0) {
        throw new Error("\u0631\u0635\u064A\u062F \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0645\u062E\u062A\u0627\u0631 \u063A\u064A\u0631 \u0643\u0627\u0641\u064D \u0644\u062A\u063A\u0637\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u0648\u0641");
      }
      const fx = await captureFxSnapshot(tx, clinicId, account.currencyCode, "USD");
      if (!fx) throw new Error("Missing FX rate");
      const reportingAmount = mulDec(amount, fx.rate, 4);
      const [created] = await tx.insert(expenses).values({
        clinicId,
        branchId: req.clinicUser.branchId,
        category,
        description,
        cashAccountId: account.id,
        amount,
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount,
        expenseDate: expenseDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        status: "posted",
        createdBy: req.clinicUser.id
      }).returning();
      await tx.update(cashAccounts).set({ currentBalance: subDec(account.currentBalance, amount, 4) }).where(eq9(cashAccounts.id, account.id));
      await tx.insert(cashLedgerEntries).values({
        clinicId,
        cashAccountId: account.id,
        entryType: "expense_out",
        amount: mulDec(amount, "-1", 4),
        currencyCode: account.currencyCode,
        fxSnapshotId: fx.snapshotId,
        reportingAmount: mulDec(reportingAmount, "-1", 4),
        referenceType: "expense",
        referenceId: created.id,
        description: `Expense (${category}): ${description}`
      });
      return created;
    });
    res.status(201).json({ expense });
  } catch (error) {
    console.error("Create expense failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to record expense." });
  }
});
financeInventoryRouter.post("/exchange-rates", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { fromCurrency, toCurrency, rate, source } = req.body;
    if (!fromCurrency || !toCurrency || !rate || cmpDec(rate, "0") <= 0) {
      res.status(400).json({ error: "Valid currencies and positive rate are required" });
      return;
    }
    const newRate = await withTx(async (tx) => {
      await tx.update(exchangeRates).set({ isActive: false }).where(
        and6(
          eq9(exchangeRates.clinicId, clinicId),
          eq9(exchangeRates.fromCurrency, fromCurrency),
          eq9(exchangeRates.toCurrency, toCurrency),
          eq9(exchangeRates.isActive, true)
        )
      );
      const [created] = await tx.insert(exchangeRates).values({
        clinicId,
        fromCurrency,
        toCurrency,
        rate,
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
financeInventoryRouter.get("/cash-closings", requirePermission("finance:read"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const closings = await db.select().from(cashShiftClosings).where(eq9(cashShiftClosings.clinicId, clinicId)).orderBy(desc7(cashShiftClosings.createdAt));
    res.json({ closings });
  } catch (error) {
    console.error("Load cash closings failed:", error);
    res.status(500).json({ error: "Failed to load cash shift closings." });
  }
});
financeInventoryRouter.post("/cash-closings", requirePermission("finance:payment"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const { cashAccountId, closingDate, actualCountedCash, varianceReason } = req.body;
    if (!cashAccountId || actualCountedCash === void 0 || actualCountedCash === "" || cmpDec(actualCountedCash, "0") < 0) {
      res.status(400).json({ error: "cashAccountId and non-negative actualCountedCash are required" });
      return;
    }
    const targetDate = closingDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const closing = await withTx(async (tx) => {
      const [account] = await tx.select().from(cashAccounts).where(and6(eq9(cashAccounts.id, cashAccountId), eq9(cashAccounts.clinicId, clinicId))).limit(1);
      if (!account) throw new Error("Cash account not found");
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
    console.error("Submit cash closing failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message.replace(/^[A-Z_]+:/, "") : "Failed to submit cash shift closing." });
  }
});
financeInventoryRouter.post("/cash-closings/:id/approve", requirePermission("finance:fx"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const closingId = String(req.params.id);
    const updated = await withTx(async (tx) => {
      const [existing] = await tx.select().from(cashShiftClosings).where(and6(eq9(cashShiftClosings.id, closingId), eq9(cashShiftClosings.clinicId, clinicId))).limit(1);
      if (!existing) throw new Error("Cash closing record not found");
      if (existing.status === "approved") throw new Error("Cash closing is already approved");
      const [approved] = await tx.update(cashShiftClosings).set({
        status: "approved",
        reviewedBy: req.clinicUser.id,
        approvedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).where(eq9(cashShiftClosings.id, closingId)).returning();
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
    console.error("Approve cash closing failed:", error);
    res.status(400).json({ error: error instanceof Error ? error.message : "Failed to approve cash closing." });
  }
});
financeInventoryRouter.get("/reports", requirePermission("reports:view"), async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const snapshots = await db.select().from(costSnapshots).where(eq9(costSnapshots.clinicId, clinicId)).orderBy(desc7(costSnapshots.calculatedAt));
    const invoices = await db.select().from(patientInvoices).where(eq9(patientInvoices.clinicId, clinicId));
    const allPayments = await db.select().from(payments).where(eq9(payments.clinicId, clinicId));
    const allExpenses = await db.select().from(expenses).where(eq9(expenses.clinicId, clinicId));
    const allExecutions = await db.select().from(procedureExecutions).where(eq9(procedureExecutions.clinicId, clinicId));
    const allMaterials = await db.select().from(materials).where(eq9(materials.clinicId, clinicId));
    const allLots = await db.select().from(lots).where(eq9(lots.clinicId, clinicId));
    const allConsumptions = await db.select().from(materialConsumptions).where(eq9(materialConsumptions.clinicId, clinicId));
    const allPlanItems = await db.select().from(treatmentPlanItems).where(eq9(treatmentPlanItems.clinicId, clinicId));
    const logs = await db.select().from(auditLogs).where(eq9(auditLogs.clinicId, clinicId)).orderBy(desc7(auditLogs.createdAt)).limit(100);
    const totalProductionUSD = sumDec(
      allExecutions.filter((e) => e.status !== "draft" && e.status !== "reversed").map((e) => e.reportingPrice),
      2
    );
    const totalCollectionsUSD = sumDec(
      allPayments.map((p) => p.reportingAmount),
      2
    );
    const totalReceivablesUSD = sumDec(
      invoices.map((i) => i.balanceDue),
      2
    );
    const totalExpensesUSD = sumDec(
      allExpenses.filter((e) => e.status === "posted").map((e) => e.reportingAmount),
      2
    );
    const validExecIds = new Set(
      allExecutions.filter((e) => e.status === "approved" || e.status === "invoiced").map((e) => e.id)
    );
    const validSnapshots = snapshots.filter((s) => validExecIds.has(s.executionId));
    const completeSnapshots = validSnapshots.filter((s) => !s.isIncomplete);
    const totalActualCostUSD = sumDec(
      completeSnapshots.map((s) => s.totalActualCost),
      2
    );
    const totalProfitUSD = sumDec(
      completeSnapshots.map((s) => s.profit),
      2
    );
    const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const inventoryValuationByMaterial = allMaterials.map((m) => {
      const mLots = allLots.filter((l) => l.materialId === m.id && cmpDec(l.remainingBaseQty, "0") > 0);
      const validRemainingQty = sumDec(
        mLots.filter((l) => l.expiryDate >= todayStr && l.status === "active").map((l) => l.remainingBaseQty),
        4
      );
      const valuationUSD = sumDec(
        mLots.map((l) => mulDec(l.remainingBaseQty, l.unitCostReporting, 4)),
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
        totalCostUSD: sumDec(rows.map((r) => r.totalCostReporting), 2)
      };
    }).filter((u) => u.executionCount > 0);
    const totalEstimatedPlanCostUSD = sumDec(
      allPlanItems.map((p) => p.estimatedCost),
      2
    );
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
        incompleteSnapshotCount: validSnapshots.filter((s) => s.isIncomplete).length
      },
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
  return "Asia/Damascus";
}
function resolveServerClinicTimezone() {
  return resolveSafeTimezone(process.env["DEFAULT_CLINIC_TIMEZONE"]?.trim());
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
import fs3 from "fs";
import path3 from "path";
import crypto7 from "crypto";
import { Router as Router6 } from "express";
import { and as and7, desc as desc8, eq as eq10 } from "drizzle-orm";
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
function resolveSafeFilePath(storageKey) {
  const base = path3.resolve(FILES_DIR);
  const full = path3.resolve(base, storageKey);
  if (!full.startsWith(base + path3.sep)) {
    throw new Error("PATH_TRAVERSAL: Invalid attachment path");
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
      const [patient] = await db.select().from(patients).where(and7(eq10(patients.id, patientId), eq10(patients.clinicId, clinicId))).limit(1);
      if (!patient) {
        res.status(404).json({ error: "Patient not found" });
        return;
      }
      const [clinic] = await db.select().from(clinics).where(eq10(clinics.id, clinicId)).limit(1);
      const [history] = await db.select().from(medicalHistories).where(and7(eq10(medicalHistories.patientId, patientId), eq10(medicalHistories.clinicId, clinicId))).limit(1);
      const historyVersions = await db.select().from(medicalHistoryVersions).where(
        and7(
          eq10(medicalHistoryVersions.patientId, patientId),
          eq10(medicalHistoryVersions.clinicId, clinicId)
        )
      ).orderBy(desc8(medicalHistoryVersions.versionNumber));
      const patientAllergies = await db.select().from(allergies).where(and7(eq10(allergies.patientId, patientId), eq10(allergies.clinicId, clinicId)));
      const medications = await db.select().from(patientMedications).where(and7(eq10(patientMedications.patientId, patientId), eq10(patientMedications.clinicId, clinicId)));
      const patientConsents = await db.select().from(consents).where(and7(eq10(consents.patientId, patientId), eq10(consents.clinicId, clinicId))).orderBy(desc8(consents.signedAt));
      const patientAttachments = await db.select().from(attachments).where(and7(eq10(attachments.patientId, patientId), eq10(attachments.clinicId, clinicId))).orderBy(desc8(attachments.createdAt));
      let [odontogram] = await db.select().from(odontograms).where(and7(eq10(odontograms.patientId, patientId), eq10(odontograms.clinicId, clinicId))).limit(1);
      if (!odontogram) {
        [odontogram] = await db.insert(odontograms).values({
          clinicId,
          patientId,
          scheme: clinic?.defaultToothScheme || "FDI",
          dentitionType: "permanent"
        }).returning();
      }
      const findings = await db.select().from(toothFindings).where(and7(eq10(toothFindings.odontogramId, odontogram.id), eq10(toothFindings.clinicId, clinicId)));
      const historyEvents = await db.select().from(toothHistoryEvents).where(
        and7(eq10(toothHistoryEvents.patientId, patientId), eq10(toothHistoryEvents.clinicId, clinicId))
      ).orderBy(desc8(toothHistoryEvents.occurredAt));
      const patientAppointments = await db.select().from(appointments).where(and7(eq10(appointments.patientId, patientId), eq10(appointments.clinicId, clinicId))).orderBy(desc8(appointments.startTime));
      const patientEncounters = await db.select().from(encounters).where(and7(eq10(encounters.patientId, patientId), eq10(encounters.clinicId, clinicId))).orderBy(desc8(encounters.startedAt));
      const notes = await db.select().from(clinicalNotes).where(and7(eq10(clinicalNotes.patientId, patientId), eq10(clinicalNotes.clinicId, clinicId))).orderBy(desc8(clinicalNotes.createdAt));
      const noteIds = new Set(notes.map((n) => n.id));
      const allNoteVersions = await db.select().from(clinicalNoteVersions).where(eq10(clinicalNoteVersions.clinicId, clinicId)).orderBy(desc8(clinicalNoteVersions.versionNumber));
      const noteVersions = allNoteVersions.filter((v) => noteIds.has(v.clinicalNoteId));
      const plans = await db.select().from(treatmentPlans).where(and7(eq10(treatmentPlans.patientId, patientId), eq10(treatmentPlans.clinicId, clinicId))).orderBy(desc8(treatmentPlans.createdAt));
      const planIds = new Set(plans.map((p) => p.id));
      const allPlanItems = await db.select().from(treatmentPlanItems).where(eq10(treatmentPlanItems.clinicId, clinicId));
      const planItems = allPlanItems.filter((i) => planIds.has(i.planId));
      const templates = await db.select().from(procedureTemplates).where(eq10(procedureTemplates.clinicId, clinicId));
      const tplMap = new Map(templates.map((t) => [t.id, t]));
      const executions = await db.select().from(procedureExecutions).where(
        and7(
          eq10(procedureExecutions.patientId, patientId),
          eq10(procedureExecutions.clinicId, clinicId)
        )
      ).orderBy(desc8(procedureExecutions.createdAt));
      const allSnapshots = await db.select().from(costSnapshots).where(eq10(costSnapshots.clinicId, clinicId));
      const snapMap = new Map(allSnapshots.map((s) => [s.executionId, s]));
      const staffRows = await db.select({
        id: users.id,
        fullName: users.fullName,
        fullNameAr: users.fullNameAr,
        role: users.role,
        specialty: users.specialty
      }).from(users).where(eq10(users.clinicId, clinicId));
      const staffMap = new Map(staffRows.map((s) => [s.id, s]));
      const patientPrescriptions = await db.select().from(prescriptions).where(and7(eq10(prescriptions.patientId, patientId), eq10(prescriptions.clinicId, clinicId))).orderBy(desc8(prescriptions.issuedAt));
      const invoices = await db.select().from(patientInvoices).where(
        and7(eq10(patientInvoices.patientId, patientId), eq10(patientInvoices.clinicId, clinicId))
      ).orderBy(desc8(patientInvoices.issuedAt));
      const invIds = new Set(invoices.map((i) => i.id));
      const allLines = await db.select().from(invoiceLines).where(eq10(invoiceLines.clinicId, clinicId));
      const lines = allLines.filter((l) => invIds.has(l.invoiceId));
      const patientPayments = await db.select().from(payments).where(and7(eq10(payments.patientId, patientId), eq10(payments.clinicId, clinicId))).orderBy(desc8(payments.receivedAt));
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
        const [existing] = await tx.select().from(medicalHistories).where(and7(eq10(medicalHistories.patientId, patientId), eq10(medicalHistories.clinicId, clinicId))).limit(1);
        const nextVersion = (existing?.versionNumber || 0) + 1;
        const now = (/* @__PURE__ */ new Date()).toISOString();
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
          [record] = await tx.update(medicalHistories).set(values).where(eq10(medicalHistories.id, existing.id)).returning();
        } else {
          [record] = await tx.insert(medicalHistories).values({ clinicId, patientId, ...values }).returning();
        }
        if (body.bloodType) {
          await tx.update(patients).set({ bloodType: body.bloodType }).where(and7(eq10(patients.id, patientId), eq10(patients.clinicId, clinicId)));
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
      const [created] = await db.insert(patientMedications).values({
        clinicId,
        patientId,
        medicationName: medicationName.trim(),
        dosage: dosage?.trim() || null,
        frequency: frequency?.trim() || null
      }).returning();
      res.status(201).json({ medication: created });
    } catch (error) {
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
        res.status(400).json({ error: "toothNumbers and condition are required" });
        return;
      }
      const whenIso = performedAt && !isNaN(new Date(performedAt).getTime()) ? new Date(performedAt).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
      const result = await withTx(async (tx) => {
        const [patient] = await tx.select().from(patients).where(and7(eq10(patients.id, patientId), eq10(patients.clinicId, clinicId))).limit(1);
        if (!patient) throw new Error("NOT_FOUND: Patient not found");
        const [clinic] = await tx.select().from(clinics).where(eq10(clinics.id, clinicId)).limit(1);
        const [branch] = await tx.select().from(branches).where(eq10(branches.clinicId, clinicId)).limit(1);
        const [chair] = await tx.select().from(chairs).where(eq10(chairs.clinicId, clinicId)).limit(1);
        const branchId = patient.branchId || req.clinicUser.branchId || branch?.id;
        if (!branchId) throw new Error("No branch configured");
        let [odo] = await tx.select().from(odontograms).where(and7(eq10(odontograms.patientId, patientId), eq10(odontograms.clinicId, clinicId))).limit(1);
        if (!odo) {
          [odo] = await tx.insert(odontograms).values({ clinicId, patientId, scheme: clinic?.defaultToothScheme || "FDI", dentitionType: "permanent" }).returning();
        }
        let tpl;
        let ver;
        if (templateId) {
          [tpl] = await tx.select().from(procedureTemplates).where(and7(eq10(procedureTemplates.id, templateId), eq10(procedureTemplates.clinicId, clinicId))).limit(1);
        }
        if (!tpl && createExecution) {
          [tpl] = await tx.select().from(procedureTemplates).where(eq10(procedureTemplates.clinicId, clinicId)).limit(1);
        }
        if (tpl) {
          [ver] = await tx.select().from(procedureTemplateVersions).where(
            and7(
              eq10(procedureTemplateVersions.templateId, tpl.id),
              eq10(procedureTemplateVersions.versionNumber, tpl.currentVersionNumber)
            )
          ).limit(1);
        }
        const effectivePrice = priceUsd && cmpDec(priceUsd, "0") >= 0 ? addDec(priceUsd, "0", 4) : ver?.defaultPrice || tpl?.defaultPrice || "0.0000";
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
              eq10(patientInvoices.clinicId, clinicId),
              eq10(patientInvoices.patientId, patientId),
              eq10(patientInvoices.status, "draft")
            )
          ).limit(1);
          if (existingDraft) {
            draftInvoice = existingDraft;
          } else {
            const invNum = `DRF-${(/* @__PURE__ */ new Date()).getFullYear()}-${crypto7.randomUUID().slice(0, 6).toUpperCase()}`;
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
              const nextSub = addDec(draftInvoice.subtotal, effectivePrice, 4);
              const nextTotal = subDec(nextSub, draftInvoice.discountAmount, 4);
              const nextDue = subDec(nextTotal, draftInvoice.paidAmount, 4);
              [draftInvoice] = await tx.update(patientInvoices).set({
                subtotal: nextSub,
                totalAmount: nextTotal,
                balanceDue: nextDue,
                reportingTotal: nextTotal
              }).where(eq10(patientInvoices.id, draftInvoice.id)).returning();
            }
          }
          const [existingFinding] = await tx.select().from(toothFindings).where(
            and7(
              eq10(toothFindings.odontogramId, odo.id),
              eq10(toothFindings.toothNumber, tn),
              eq10(toothFindings.clinicId, clinicId)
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
            }).where(eq10(toothFindings.id, existingFinding.id)).returning();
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
      const rows = await db.select().from(prescriptions).where(and7(eq10(prescriptions.patientId, patientId), eq10(prescriptions.clinicId, clinicId))).orderBy(desc8(prescriptions.issuedAt));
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
      const [created] = await db.insert(prescriptions).values({
        clinicId,
        patientId,
        dentistId: req.clinicUser.id,
        medications,
        instructions: instructions || null,
        issuedAt: (/* @__PURE__ */ new Date()).toISOString()
      }).returning();
      await appendAuditLog(db, {
        clinicId,
        actorUserId: req.clinicUser.id,
        actorEmail: req.clinicUser.email,
        action: "PRESCRIPTION_ISSUED",
        entityType: "prescription",
        entityId: created.id,
        afterState: created
      });
      res.status(201).json({ prescription: created });
    } catch (error) {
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
      const [patient] = await db.select({ id: patients.id }).from(patients).where(and7(eq10(patients.id, patientId), eq10(patients.clinicId, clinicId))).limit(1);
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
      const safeFileName = path3.basename(fileName).replace(/[^a-zA-Z0-9._\u0600-\u06FF -]/g, "_").slice(0, 120);
      const storageKey = path3.join(clinicId, `${crypto7.randomUUID()}.${ext}`);
      const targetPath = resolveSafeFilePath(storageKey);
      fs3.mkdirSync(path3.dirname(targetPath), { recursive: true, mode: 448 });
      fs3.writeFileSync(targetPath, buffer);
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
      const [att] = await db.select().from(attachments).where(and7(eq10(attachments.id, attachmentId), eq10(attachments.clinicId, clinicId))).limit(1);
      if (!att) {
        res.status(404).json({ error: "Attachment not found" });
        return;
      }
      const fullPath = resolveSafeFilePath(att.storageKey);
      if (!fs3.existsSync(fullPath)) {
        res.status(404).json({ error: "Attachment file missing on local disk" });
        return;
      }
      res.setHeader("Content-Type", att.mimeType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
      res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(att.fileName)}"`);
      fs3.createReadStream(fullPath).pipe(res);
    } catch (error) {
      console.error("Serve attachment failed:", error);
      res.status(403).json({ error: "Access denied" });
    }
  }
);

// src/routes/system.ts
import fs4 from "fs";
import { Router as Router7 } from "express";
import { eq as eq11, sql as sql5 } from "drizzle-orm";
var systemRouter = Router7();
systemRouter.use(requireAuth);
systemRouter.get("/system/info", async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const [clinic] = await db.select().from(clinics).where(eq11(clinics.id, clinicId)).limit(1);
    const dbSizeBytes = fs4.existsSync(DB_PATH) ? fs4.statSync(DB_PATH).size : 0;
    const tableRow = sqlite.prepare("SELECT count(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get();
    const patientRow = sqlite.prepare("SELECT count(*) AS cnt FROM patients WHERE clinic_id = ?").get(clinicId);
    const auditRow = sqlite.prepare("SELECT count(*) AS cnt FROM audit_logs WHERE clinic_id = ?").get(clinicId);
    const backups = await listBackups();
    const journalMode = sqlite.pragma("journal_mode", { simple: true }) || "wal";
    res.json({
      mode: "offline-local-sqlite",
      dbPath: "data/clinic.db",
      dbSizeBytes,
      journalMode,
      integrityOk: isSqliteIntegrityOk(),
      tableCount: tableRow.cnt,
      patientCount: patientRow.cnt,
      auditLogCount: auditRow.cnt,
      backupCount: backups.length,
      lastBackupAt: backups[0]?.createdAt ?? null,
      licenseStatus: clinic?.licenseKey ? "licensed" : "local-evaluation",
      licenseKeyMasked: clinic?.licenseKey ? `****-${clinic.licenseKey.slice(-4)}` : null,
      appVersion: "2.0.0-offline"
    });
  } catch (error) {
    console.error("System info failed:", error);
    res.status(500).json({ error: "Failed to inspect local system info." });
  }
});
systemRouter.get("/system/backups", requirePermission("clinic:manage"), async (_req, res) => {
  try {
    const backups = await listBackups();
    res.json({ backups });
  } catch (error) {
    console.error("List backups failed:", error);
    res.status(500).json({ error: "Failed to list backups." });
  }
});
systemRouter.post("/system/backups", requirePermission("clinic:manage"), async (req, res) => {
  try {
    const record = await createDatabaseBackup("manual");
    await appendAuditLog(db, {
      clinicId: req.clinicId,
      actorUserId: req.clinicUser.id,
      actorEmail: req.clinicUser.email,
      action: "DATABASE_BACKUP_CREATED",
      entityType: "backup",
      entityId: record.filename,
      afterState: record
    });
    res.status(201).json({ backup: record });
  } catch (error) {
    console.error("Create backup failed:", error);
    res.status(500).json({ error: "Failed to create local database backup." });
  }
});
systemRouter.post(
  "/system/backups/:filename/restore",
  requirePermission("clinic:manage"),
  async (req, res) => {
    try {
      const filename = String(req.params.filename);
      const result = await restoreDatabaseFromBackup(filename);
      res.json({ restored: true, ...result });
    } catch (error) {
      console.error("Restore backup failed:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Restore failed." });
    }
  }
);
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
    const [branch] = await db.select().from(branches).where(eq11(branches.clinicId, clinicId)).limit(1);
    const [chair] = await db.select().from(chairs).where(eq11(chairs.clinicId, clinicId)).limit(1);
    if (!branch || !chair) {
      res.status(400).json({ error: "Branch and dental chair must exist before seeding sample patients." });
      return;
    }
    const outcome = await seedFiveSamplePatients(clinicId, branch.id, chair.id, req.clinicUser.id);
    res.json({ ok: true, ...outcome });
  } catch (error) {
    console.error("Sample seed failed:", error);
    res.status(500).json({ error: "Failed to load sample patients." });
  }
});
systemRouter.get("/search", async (req, res) => {
  try {
    const clinicId = req.clinicId;
    const rawQ = String(req.query.q || "").trim();
    if (!rawQ) {
      const recentPatients = sqlite.prepare(
        `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
           FROM patients WHERE clinic_id = ? ORDER BY created_at DESC LIMIT 6`
      ).all(clinicId);
      res.json({ patients: recentPatients, invoices: [], appointments: [], materials: [] });
      return;
    }
    const like = `%${rawQ}%`;
    let patientHits = [];
    const sanitizedFts = rawQ.replace(/["'*():^~-]/g, " ").trim().split(/\s+/).filter(Boolean).map((t) => `"${t}"*`).join(" ");
    if (sanitizedFts) {
      try {
        patientHits = sqlite.prepare(
          `SELECT p.id, p.file_number, p.full_name, p.full_name_ar, p.phone, p.blood_type
             FROM patients_fts f
             JOIN patients p ON p.id = f.patient_id
             WHERE patients_fts MATCH ? AND p.clinic_id = ?
             LIMIT 10`
        ).all(sanitizedFts, clinicId);
      } catch {
      }
    }
    if (patientHits.length === 0) {
      patientHits = sqlite.prepare(
        `SELECT id, file_number, full_name, full_name_ar, phone, blood_type
           FROM patients
           WHERE clinic_id = ?
             AND (full_name_ar LIKE ? OR full_name LIKE ? OR phone LIKE ? OR file_number LIKE ?)
           LIMIT 10`
      ).all(clinicId, like, like, like, like);
    }
    const invoiceHits = sqlite.prepare(
      `SELECT i.id, i.invoice_number, i.total_amount, i.balance_due, i.status, i.patient_id, p.full_name_ar AS patient_name
         FROM patient_invoices i
         JOIN patients p ON p.id = i.patient_id
         WHERE i.clinic_id = ? AND (i.invoice_number LIKE ? OR p.full_name_ar LIKE ?)
         ORDER BY i.issued_at DESC LIMIT 6`
    ).all(clinicId, like, like);
    const apptHits = sqlite.prepare(
      `SELECT a.id, a.reason, a.start_time, a.status, a.patient_id, p.full_name_ar AS patient_name
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         WHERE a.clinic_id = ? AND (a.reason LIKE ? OR p.full_name_ar LIKE ?)
         ORDER BY a.start_time DESC LIMIT 6`
    ).all(clinicId, like, like);
    const materialHits = sqlite.prepare(
      `SELECT id, sku, name, name_ar, category
         FROM materials
         WHERE clinic_id = ? AND (sku LIKE ? OR name LIKE ? OR name_ar LIKE ?)
         LIMIT 6`
    ).all(clinicId, like, like, like);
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
});
systemRouter.post(
  "/patients/import-csv",
  requirePermission("patients:write"),
  async (req, res) => {
    try {
      const clinicId = req.clinicId;
      const { csvText } = req.body;
      if (!csvText || typeof csvText !== "string" || !csvText.trim()) {
        res.status(400).json({ error: "CSV content is empty." });
        return;
      }
      if (csvText.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: "CSV file exceeds maximum allowed size (5 MB)." });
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
        return result;
      };
      const sanitizeTextCell = (val) => {
        const trimmed = val.trim();
        if (/^[=@\t\r]/.test(trimmed)) return `'${trimmed}`;
        return trimmed;
      };
      const lines = csvText.replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        res.status(400).json({ error: "CSV must include header row and at least one patient row." });
        return;
      }
      const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase());
      const idx = (names) => headers.findIndex((h) => names.includes(h));
      const iNameAr = idx(["fullnamear", "full_name_ar", "name_ar", "name", "\u0627\u0644\u0627\u0633\u0645"]);
      const iNameEn = idx(["fullname", "full_name", "name_en"]);
      const iPhone = idx(["phone", "mobile", "tel", "\u0627\u0644\u0647\u0627\u062A\u0641"]);
      const iGender = idx(["gender", "sex", "\u0627\u0644\u062C\u0646\u0633"]);
      const iDob = idx(["dateofbirth", "date_of_birth", "dob", "\u062A\u0627\u0631\u064A\u062E_\u0627\u0644\u0645\u064A\u0644\u0627\u062F"]);
      const iBlood = idx(["bloodtype", "blood_type", "\u0641\u0635\u064A\u0644\u0629_\u0627\u0644\u062F\u0645"]);
      const iAddress = idx(["address", "\u0627\u0644\u0639\u0646\u0648\u0627\u0646"]);
      if (iNameAr < 0 || iPhone < 0) {
        res.status(400).json({
          error: "CSV must contain name/full_name_ar and phone columns."
        });
        return;
      }
      const imported = await withTx(async (tx) => {
        const [branch] = await tx.select().from(branches).where(eq11(branches.clinicId, clinicId)).limit(1);
        const countRes = await tx.select({ count: sql5`count(*)` }).from(patients).where(eq11(patients.clinicId, clinicId));
        let nextNum = 1001 + Number(countRes[0]?.count || 0);
        let added = 0;
        for (let r = 1; r < lines.length && r <= 500; r++) {
          const cols = parseCsvRow(lines[r]);
          const nameAr = sanitizeTextCell(cols[iNameAr] || "");
          const phone = (cols[iPhone] || "").trim().replace(/^=+|^@+/, "");
          if (!nameAr || !phone) continue;
          const fileNumber = `PT-${nextNum++}`;
          const [p] = await tx.insert(patients).values({
            clinicId,
            branchId: req.clinicUser.branchId || branch?.id || null,
            fileNumber,
            fullName: sanitizeTextCell(iNameEn >= 0 && cols[iNameEn] || nameAr),
            fullNameAr: nameAr,
            phone,
            gender: iGender >= 0 && cols[iGender] || "male",
            dateOfBirth: iDob >= 0 && cols[iDob] || null,
            bloodType: iBlood >= 0 && cols[iBlood] || null,
            address: iAddress >= 0 && cols[iAddress] ? sanitizeTextCell(cols[iAddress]) : null
          }).returning();
          await tx.insert(medicalHistories).values({
            clinicId,
            patientId: p.id,
            bloodType: iBlood >= 0 && cols[iBlood] || null,
            updatedBy: req.clinicUser.id
          });
          await tx.insert(odontograms).values({
            clinicId,
            patientId: p.id,
            scheme: "FDI",
            dentitionType: "permanent"
          });
          added++;
        }
        await appendAuditLog(tx, {
          clinicId,
          actorUserId: req.clinicUser.id,
          actorEmail: req.clinicUser.email,
          action: "PATIENTS_CSV_IMPORTED",
          entityType: "patient",
          entityId: clinicId,
          afterState: { importedCount: added }
        });
        return added;
      });
      res.status(201).json({ imported });
    } catch (error) {
      console.error("CSV import failed:", error);
      res.status(500).json({ error: "Failed to import CSV patients." });
    }
  }
);

// src/routes/demo.ts
import { Router as Router8 } from "express";

// src/services/demoSandbox.ts
import crypto8 from "node:crypto";
var DEMO_SESSIONS = /* @__PURE__ */ new Map();
var MAX_DEMO_SESSIONS = 150;
var SESSION_TTL_MS = 4 * 60 * 60 * 1e3;
function pruneDemoSessions() {
  const now = Date.now();
  for (const [id, state] of DEMO_SESSIONS.entries()) {
    if (now - state.lastTouchedAt > SESSION_TTL_MS) {
      DEMO_SESSIONS.delete(id);
    }
  }
  if (DEMO_SESSIONS.size > MAX_DEMO_SESSIONS) {
    const oldest = [...DEMO_SESSIONS.entries()].sort((a, b) => a[1].lastTouchedAt - b[1].lastTouchedAt);
    for (let i = 0; i < oldest.length - MAX_DEMO_SESSIONS; i++) {
      DEMO_SESSIONS.delete(oldest[i][0]);
    }
  }
}
var DEMO_FIRST_NAMES_AR = [
  "\u0623\u062D\u0645\u062F",
  "\u0633\u0627\u0631\u0629",
  "\u0639\u0645\u0631",
  "\u0644\u064A\u0644\u0649",
  "\u062E\u0627\u0644\u062F",
  "\u0646\u0648\u0631",
  "\u064A\u0648\u0633\u0641",
  "\u0631\u0646\u0627",
  "\u0633\u0627\u0645\u064A",
  "\u0645\u0627\u064A\u0627",
  "\u0631\u0627\u0645\u064A",
  "\u062F\u0627\u0646\u0627",
  "\u0637\u0627\u0631\u0642",
  "\u0647\u0628\u0629",
  "\u0643\u0631\u064A\u0645",
  "\u064A\u0627\u0631\u0627",
  "\u0648\u0644\u064A\u062F",
  "\u0632\u064A\u0646\u0628",
  "\u0641\u0627\u062F\u064A",
  "\u0644\u0645\u0649"
];
var DEMO_LAST_NAMES_AR = [
  "\u0627\u0644\u062D\u0633\u0646",
  "\u0627\u0644\u062E\u0637\u064A\u0628",
  "\u0645\u0646\u0635\u0648\u0631",
  "\u0633\u0644\u064A\u0645\u0627\u0646",
  "\u062E\u0648\u0631\u064A",
  "\u0627\u0644\u0646\u062C\u0627\u0631",
  "\u0627\u0644\u0635\u0628\u0627\u063A",
  "\u062D\u0633\u064A\u0646",
  "\u0628\u062F\u0631",
  "\u0627\u0644\u0639\u0644\u064A"
];
var DEMO_FIRST_NAMES_EN = [
  "Ahmad",
  "Sara",
  "Omar",
  "Layla",
  "Khaled",
  "Nour",
  "Youssef",
  "Rana",
  "Sami",
  "Maya",
  "Rami",
  "Dana",
  "Tarek",
  "Heba",
  "Karim",
  "Yara",
  "Walid",
  "Zainab",
  "Fadi",
  "Lama"
];
var DEMO_LAST_NAMES_EN = [
  "Hassan",
  "Khatib",
  "Mansour",
  "Suleiman",
  "Khoury",
  "Najjar",
  "Sabbagh",
  "Hussein",
  "Badr",
  "Al-Ali"
];
function pad2(n) {
  return String(n).padStart(2, "0");
}
function buildDeterministicDemoState(sessionId) {
  const clinicId = `demo-clinic-${sessionId.slice(0, 8)}`;
  const branchId = `demo-branch-main`;
  const now = /* @__PURE__ */ new Date();
  const currentYM = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}`;
  const months = buildMonthSequence(currentYM, 12);
  const staff = [
    {
      id: "demo-doc-1",
      clinicId,
      branchId,
      email: "admin.demo@sandbox.local",
      fullName: "Dr. Tareq Al-Shami",
      fullNameAr: "\u062F. \u0637\u0627\u0631\u0642 \u0627\u0644\u0634\u0627\u0645\u064A",
      role: "clinic_admin",
      specialty: "Restorative & Implants",
      hourlyRate: "35.0000",
      hourlyRateCurrency: "USD",
      isActive: true
    },
    {
      id: "demo-doc-2",
      clinicId,
      branchId,
      email: "endo.demo@sandbox.local",
      fullName: "Dr. Layla Hamdan",
      fullNameAr: "\u062F. \u0644\u064A\u0644\u0649 \u062D\u0645\u062F\u0627\u0646",
      role: "dentist",
      specialty: "Endodontics",
      hourlyRate: "30.0000",
      hourlyRateCurrency: "USD",
      isActive: true
    },
    {
      id: "demo-doc-3",
      clinicId,
      branchId,
      email: "ortho.demo@sandbox.local",
      fullName: "Dr. Mazen Haddad",
      fullNameAr: "\u062F. \u0645\u0627\u0632\u0646 \u062D\u062F\u0627\u062F",
      role: "dentist",
      specialty: "Orthodontics & Surgery",
      hourlyRate: "28.0000",
      hourlyRateCurrency: "USD",
      isActive: true
    }
  ];
  const chairs2 = [
    { id: "demo-chair-1", clinicId, branchId, code: "CH-01", name: "Suite 1 (Main)", nameAr: "\u063A\u0631\u0641\u0629 \u0627\u0644\u0639\u0644\u0627\u062C 1", isActive: true },
    { id: "demo-chair-2", clinicId, branchId, code: "CH-02", name: "Suite 2 (Endo)", nameAr: "\u063A\u0631\u0641\u0629 \u0627\u0644\u0639\u0644\u0627\u062C 2", isActive: true }
  ];
  const exchangeRates3 = [
    {
      id: "demo-fx-usd-syp",
      fromCurrency: "USD",
      toCurrency: "SYP",
      rate: "13500.000000",
      source: "demo_reference",
      effectiveAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
      isActive: true
    },
    {
      id: "demo-fx-syp-usd",
      fromCurrency: "SYP",
      toCurrency: "USD",
      rate: "0.000074",
      source: "demo_reference",
      effectiveAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
      isActive: true
    }
  ];
  const templates = [
    { id: "demo-tpl-rest", code: "REST-COMP", name: "Composite Restoration", nameAr: "\u062D\u0634\u0648\u0629 \u062A\u062C\u0645\u064A\u0644\u064A\u0629 \u0636\u0648\u0626\u064A\u0629", category: "restorative", defaultPrice: "55.0000", currencyCode: "USD", currentVersionNumber: 1 },
    { id: "demo-tpl-endo", code: "ENDO-MOLAR", name: "Root Canal Treatment", nameAr: "\u0639\u0644\u0627\u062C \u062C\u0630\u0648\u0631 \u0648\u0639\u0635\u0628", category: "endodontics", defaultPrice: "140.0000", currencyCode: "USD", currentVersionNumber: 1 },
    { id: "demo-tpl-pros", code: "PROS-ZIRC", name: "Zirconia Crown", nameAr: "\u062A\u0644\u0628\u064A\u0633\u0629 \u0632\u064A\u0631\u0643\u0648\u0646", category: "prosthodontics", defaultPrice: "210.0000", currencyCode: "USD", currentVersionNumber: 1 },
    { id: "demo-tpl-surg", code: "SURG-EXT", name: "Surgical Extraction", nameAr: "\u0642\u0644\u0639 \u062C\u0631\u0627\u062D\u064A", category: "surgery", defaultPrice: "75.0000", currencyCode: "USD", currentVersionNumber: 1 },
    { id: "demo-tpl-prev", code: "PREV-SCAL", name: "Scaling & Polishing", nameAr: "\u062A\u0646\u0638\u064A\u0641 \u0644\u062B\u0629 \u0648\u062A\u0644\u0645\u064A\u0639", category: "preventive", defaultPrice: "40.0000", currencyCode: "USD", currentVersionNumber: 1 },
    { id: "demo-tpl-impl", code: "IMPL-UNIT", name: "Dental Implant", nameAr: "\u0632\u0631\u0627\u0639\u0629 \u0633\u0646 \u062A\u064A\u062A\u0627\u0646\u064A\u0648\u0645", category: "implants", defaultPrice: "480.0000", currencyCode: "USD", currentVersionNumber: 1 },
    { id: "demo-tpl-orth", code: "ORTH-ADJ", name: "Orthodontic Adjustment", nameAr: "\u062C\u0644\u0633\u0629 \u062A\u0642\u0648\u064A\u0645 \u0623\u0633\u0646\u0627\u0646", category: "orthodontics", defaultPrice: "65.0000", currencyCode: "USD", currentVersionNumber: 1 }
  ];
  const patients2 = [];
  for (let i = 0; i < 32; i++) {
    const fnIdx = i % DEMO_FIRST_NAMES_AR.length;
    const lnIdx = i * 3 % DEMO_LAST_NAMES_AR.length;
    patients2.push({
      id: `demo-pat-${pad2(i + 1)}`,
      fileNumber: `D-${1001 + i}`,
      fullName: `${DEMO_FIRST_NAMES_EN[fnIdx]} ${DEMO_LAST_NAMES_EN[lnIdx]}`,
      fullNameAr: `${DEMO_FIRST_NAMES_AR[fnIdx]} ${DEMO_LAST_NAMES_AR[lnIdx]}`,
      phone: `+963 900 100 ${String(100 + i)}`,
      gender: fnIdx % 2 === 0 ? "male" : "female",
      dateOfBirth: `${1978 + i % 24}-${pad2(i % 12 + 1)}-${pad2(i % 27 + 1)}`,
      address: i % 2 === 0 ? "\u062F\u0645\u0634\u0642 - \u0627\u0644\u0645\u0632\u0629 (\u0628\u064A\u0627\u0646\u0627\u062A \u062A\u062C\u0631\u064A\u0628\u064A\u0629)" : "\u062F\u0645\u0634\u0642 - \u0623\u0628\u0648 \u0631\u0645\u0627\u0646\u0629 (\u0628\u064A\u0627\u0646\u0627\u062A \u062A\u062C\u0631\u064A\u0628\u064A\u0629)",
      primaryDentistId: staff[i % staff.length].id,
      allergies: i % 7 === 0 ? [{ id: `demo-alg-${i}`, patientId: `demo-pat-${pad2(i + 1)}`, allergen: "Penicillin", severity: "severe", reaction: "Rash", isActive: true }] : [],
      medicalHistory: null
    });
  }
  const addDays = (days) => {
    const d = /* @__PURE__ */ new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const lots3 = [
    {
      id: "demo-lot-comp-exp",
      materialId: "demo-mat-comp",
      lotNumber: "LOT-CMP-EXP",
      expiryDate: addDays(-12),
      initialBaseQty: "4.0000",
      remainingBaseQty: "1.2000",
      unitCostOriginal: "8.000000",
      currencyCode: "USD",
      unitCostReporting: "8.000000",
      status: "active"
    },
    {
      id: "demo-lot-comp-1",
      materialId: "demo-mat-comp",
      lotNumber: "LOT-CMP-SOON",
      expiryDate: addDays(18),
      initialBaseQty: "24.0000",
      remainingBaseQty: "8.5000",
      unitCostOriginal: "7.500000",
      currencyCode: "USD",
      unitCostReporting: "7.500000",
      status: "active"
    },
    {
      id: "demo-lot-comp-2",
      materialId: "demo-mat-comp",
      lotNumber: "LOT-CMP-2027",
      expiryDate: addDays(290),
      initialBaseQty: "40.0000",
      remainingBaseQty: "40.0000",
      unitCostOriginal: "7.200000",
      currencyCode: "USD",
      unitCostReporting: "7.200000",
      status: "active"
    },
    {
      id: "demo-lot-anes-1",
      materialId: "demo-mat-anes",
      lotNumber: "LOT-ANS-11",
      expiryDate: addDays(22),
      initialBaseQty: "100.0000",
      remainingBaseQty: "22.0000",
      unitCostOriginal: "0.850000",
      currencyCode: "USD",
      unitCostReporting: "0.850000",
      status: "active"
    },
    {
      id: "demo-lot-endo-1",
      materialId: "demo-mat-endo",
      lotNumber: "LOT-END-09",
      expiryDate: addDays(195),
      initialBaseQty: "60.0000",
      remainingBaseQty: "38.0000",
      unitCostOriginal: "2.400000",
      currencyCode: "USD",
      unitCostReporting: "2.400000",
      status: "active"
    },
    {
      id: "demo-lot-impl-1",
      materialId: "demo-mat-impl",
      lotNumber: "LOT-IMP-44",
      expiryDate: addDays(410),
      initialBaseQty: "12.0000",
      remainingBaseQty: "3.0000",
      unitCostOriginal: "145.000000",
      currencyCode: "USD",
      unitCostReporting: "145.000000",
      status: "active"
    }
  ];
  const materials3 = [
    {
      id: "demo-mat-comp",
      sku: "CMP-A2",
      name: "Nano Composite A2",
      nameAr: "\u0643\u0645\u0628\u0648\u0632\u064A\u062A \u062A\u062C\u0645\u064A\u0644\u064A A2",
      category: "restorative",
      baseUnitCode: "g",
      minStockLevel: "15.0000",
      availableValidQty: "48.5000",
      isLowStock: false,
      expiringSoonCount: 1,
      expiredCount: 1,
      lots: lots3.filter((l) => l.materialId === "demo-mat-comp")
    },
    {
      id: "demo-mat-anes",
      sku: "ANS-ART",
      name: "Articaine Carpules",
      nameAr: "\u0623\u0645\u0628\u0648\u0644\u0627\u062A \u062A\u062E\u062F\u064A\u0631 \u0623\u0631\u062A\u064A\u0643\u0627\u0626\u064A\u0646",
      category: "anesthetic",
      baseUnitCode: "cartridge",
      minStockLevel: "30.0000",
      availableValidQty: "22.0000",
      isLowStock: true,
      expiringSoonCount: 1,
      expiredCount: 0,
      lots: lots3.filter((l) => l.materialId === "demo-mat-anes")
    },
    {
      id: "demo-mat-endo",
      sku: "END-GP",
      name: "Gutta Percha & Sealer",
      nameAr: "\u0623\u0642\u0645\u0627\u0639 \u063A\u0648\u062A\u0627 \u0628\u064A\u0631\u0643\u0627",
      category: "endodontic",
      baseUnitCode: "unit",
      minStockLevel: "15.0000",
      availableValidQty: "38.0000",
      isLowStock: false,
      expiringSoonCount: 0,
      expiredCount: 0,
      lots: lots3.filter((l) => l.materialId === "demo-mat-endo")
    },
    {
      id: "demo-mat-impl",
      sku: "IMP-TI",
      name: "Titanium Implant Fixture",
      nameAr: "\u0632\u0631\u0639\u0629 \u062A\u064A\u062A\u0627\u0646\u064A\u0648\u0645 \u0633\u0648\u064A\u0633\u0631\u064A\u0629",
      category: "prosthetic",
      baseUnitCode: "unit",
      minStockLevel: "4.0000",
      availableValidQty: "3.0000",
      isLowStock: true,
      expiringSoonCount: 0,
      expiredCount: 0,
      lots: lots3.filter((l) => l.materialId === "demo-mat-impl")
    }
  ];
  const executions = [];
  const encounters2 = [];
  const appointments2 = [];
  const treatmentPlans2 = [];
  const invoices = [];
  const payments2 = [];
  const expenses2 = [];
  const movements = [];
  const auditLogs2 = [];
  const toothCodes = ["11", "12", "14", "16", "21", "24", "26", "36", "37", "46", "47"];
  const monthlyCategoryMatrix = [
    { restorative: 4, endodontics: 2, preventive: 2, surgery: 1 },
    { restorative: 5, endodontics: 2, preventive: 2, surgery: 1, prosthodontics: 1 },
    { restorative: 5, endodontics: 3, preventive: 3, surgery: 1, orthodontics: 1 },
    { restorative: 6, endodontics: 3, preventive: 2, prosthodontics: 1, surgery: 2 },
    { restorative: 6, endodontics: 3, preventive: 3, implants: 1, orthodontics: 1 },
    { restorative: 7, endodontics: 4, preventive: 3, prosthodontics: 2, surgery: 1 },
    { restorative: 7, endodontics: 3, preventive: 4, prosthodontics: 2, implants: 1, orthodontics: 1 },
    { restorative: 8, endodontics: 4, preventive: 3, surgery: 2, prosthodontics: 2 },
    { restorative: 9, endodontics: 4, preventive: 4, implants: 1, orthodontics: 2, surgery: 1 },
    { restorative: 10, endodontics: 5, preventive: 4, prosthodontics: 2, implants: 2 },
    { restorative: 11, endodontics: 5, preventive: 5, prosthodontics: 3, surgery: 2, orthodontics: 2 },
    { restorative: 8, endodontics: 4, preventive: 3, prosthodontics: 2, implants: 1, surgery: 1 }
  ];
  let execSeq = 1;
  let invSeq = 1;
  let totalUsdCash = "0.0000";
  let totalSypCash = "0.0000";
  months.forEach((ym, mIdx) => {
    const [year, month] = ym.split("-").map(Number);
    const counts = monthlyCategoryMatrix[mIdx] ?? monthlyCategoryMatrix[0];
    expenses2.push({
      id: `demo-exp-rent-${ym}`,
      category: "rent",
      description: `\u0625\u064A\u062C\u0627\u0631 \u0648\u0645\u0635\u0627\u0631\u064A\u0641 \u062A\u0634\u063A\u064A\u0644 \u0634\u0647\u0631 ${ym}`,
      cashAccountId: "demo-cash-usd",
      amount: "420.0000",
      currencyCode: "USD",
      reportingAmount: "420.0000",
      expenseDate: `${ym}-05`,
      status: "posted"
    });
    Object.entries(counts).forEach(([cat, qty]) => {
      const tpl = templates.find((t) => t.category === cat) ?? templates[0];
      for (let i = 0; i < qty; i++) {
        const day = Math.min(26, Math.max(1, execSeq * 3 % 26 + 1));
        const isoDate = new Date(Date.UTC(year, month - 1, day, 9 + i % 7, i % 2 * 30, 0)).toISOString();
        const patient = patients2[(execSeq * 5 + mIdx) % patients2.length];
        const dentist = cat === "endodontics" ? staff[1] : cat === "orthodontics" || cat === "surgery" ? staff[2] : staff[0];
        const encId = `demo-enc-${execSeq}`;
        const execId = `demo-exec-${execSeq}`;
        const tooth = toothCodes[execSeq % toothCodes.length];
        encounters2.push({
          id: encId,
          patientId: patient.id,
          appointmentId: `demo-appt-${execSeq}`,
          dentistId: dentist.id,
          chairId: chairs2[execSeq % chairs2.length].id,
          status: "closed",
          chiefComplaint: tpl.nameAr,
          examinationFindings: `\u0641\u062D\u0635 \u0633\u0631\u064A\u0631\u064A \u062A\u062C\u0631\u064A\u0628\u064A \u2014 \u0627\u0644\u0633\u0646 ${tooth}`,
          startedAt: isoDate,
          notes: []
        });
        appointments2.push({
          id: `demo-appt-${execSeq}`,
          patientId: patient.id,
          dentistId: dentist.id,
          chairId: chairs2[execSeq % chairs2.length].id,
          startTime: isoDate,
          endTime: new Date(new Date(isoDate).getTime() + 45 * 6e4).toISOString(),
          status: "completed",
          reason: tpl.nameAr,
          notes: null,
          encounterId: encId
        });
        const priceUsd = tpl.defaultPrice;
        const matCost = cat === "implants" ? "145.0000" : cat === "prosthodontics" ? "45.0000" : "9.5000";
        const laborCost = mulDec(dentist.hourlyRate, "0.750000", 4);
        const overheadCost = "11.0000";
        const totalCost = sumDec([matCost, laborCost, overheadCost], 4);
        const profit = subDec(priceUsd, totalCost, 4);
        const marginPct = cmpDec(priceUsd, "0") > 0 ? String(Math.round(Number(profit) / Number(priceUsd) * 1e4) / 100) : "0";
        executions.push({
          id: execId,
          encounterId: encId,
          patientId: patient.id,
          planItemId: null,
          templateId: tpl.id,
          templateVersionId: `${tpl.id}-v1`,
          dentistId: dentist.id,
          chairId: chairs2[execSeq % chairs2.length].id,
          toothNumber: tooth,
          status: execSeq % 5 === 0 ? "approved" : "invoiced",
          durationMinutes: 45,
          agreedPrice: priceUsd,
          currencyCode: "USD",
          reportingPrice: priceUsd,
          externalLabCost: cat === "prosthodontics" ? "38.0000" : "0.0000",
          overheadCost,
          approvedAt: isoDate,
          notes: `\u062A\u0646\u0641\u064A\u0630 \u0639\u0644\u0627\u062C\u064A \u062A\u062F\u0631\u064A\u0628\u064A \u2014 ${tpl.nameAr}`,
          costSnapshot: {
            id: `demo-snap-${execSeq}`,
            executionId: execId,
            currencyCode: "USD",
            materialsCost: matCost,
            laborCost,
            externalLabCost: cat === "prosthodontics" ? "38.0000" : "0.0000",
            overheadCost,
            depreciationCost: "0.0000",
            totalActualCost: totalCost,
            netRevenue: priceUsd,
            profit,
            marginPercent: marginPct,
            isIncomplete: false,
            incompleteReason: null
          }
        });
        if (execSeq % 5 !== 0) {
          const isSyp = execSeq % 4 === 0;
          const invCurrency = isSyp ? "SYP" : "USD";
          const invTotal = isSyp ? mulDec(priceUsd, "13500", 0) : priceUsd;
          const paidFull = execSeq % 6 !== 0;
          const paidAmt = paidFull ? invTotal : mulDec(invTotal, "0.5", isSyp ? 0 : 4);
          const balance = subDec(invTotal, paidAmt, isSyp ? 0 : 4);
          const invId = `demo-inv-${invSeq}`;
          invoices.push({
            id: invId,
            patientId: patient.id,
            invoiceNumber: `DEMO-${2026}-${String(invSeq).padStart(4, "0")}`,
            currencyCode: invCurrency,
            subtotal: invTotal,
            discountAmount: "0.0000",
            creditNoteTotal: "0.0000",
            totalAmount: invTotal,
            paidAmount: paidAmt,
            balanceDue: balance,
            reportingTotal: priceUsd,
            status: paidFull ? "paid" : "partial",
            issuedAt: isoDate,
            lines: [
              {
                id: `demo-line-${invSeq}`,
                description: `${tpl.nameAr} (Tooth ${tooth})`,
                quantity: "1",
                unitPrice: invTotal,
                lineTotal: invTotal
              }
            ]
          });
          const repPaid = paidFull ? priceUsd : mulDec(priceUsd, "0.5", 4);
          payments2.push({
            id: `demo-pay-${invSeq}`,
            patientId: patient.id,
            invoiceId: invId,
            cashAccountId: isSyp ? "demo-cash-syp" : "demo-cash-usd",
            amount: paidAmt,
            currencyCode: invCurrency,
            reportingAmount: repPaid,
            paymentMethod: "cash",
            referenceNote: "\u062F\u0641\u0639\u0629 \u062A\u062F\u0631\u064A\u0628\u064A\u0629 (Demo)",
            receivedAt: isoDate
          });
          if (isSyp) {
            totalSypCash = addDec(totalSypCash, paidAmt, 0);
          } else {
            totalUsdCash = addDec(totalUsdCash, paidAmt, 4);
          }
          invSeq += 1;
        }
        execSeq += 1;
      }
    });
  });
  const todayBase = /* @__PURE__ */ new Date();
  [9, 11, 14].forEach((hour, idx) => {
    const start = new Date(Date.UTC(todayBase.getUTCFullYear(), todayBase.getUTCMonth(), todayBase.getUTCDate(), hour, 0, 0));
    appointments2.unshift({
      id: `demo-today-${idx + 1}`,
      patientId: patients2[idx].id,
      dentistId: staff[idx % staff.length].id,
      chairId: chairs2[idx % chairs2.length].id,
      startTime: start.toISOString(),
      endTime: new Date(start.getTime() + 45 * 6e4).toISOString(),
      status: idx === 0 ? "in_chair" : idx === 1 ? "arrived" : "confirmed",
      reason: idx === 0 ? "\u062D\u0634\u0648\u0629 \u062A\u062C\u0645\u064A\u0644\u064A\u0629 \u0636\u0648\u0626\u064A\u0629" : idx === 1 ? "\u0639\u0644\u0627\u062C \u062C\u0630\u0648\u0631 \u0648\u0639\u0635\u0628" : "\u0645\u062A\u0627\u0628\u0639\u0629 \u062A\u0642\u0648\u064A\u0645",
      notes: "\u0645\u0648\u0639\u062F \u062A\u062F\u0631\u064A\u0628\u064A \u0644\u0644\u064A\u0648\u0645",
      encounterId: null
    });
  });
  executions.unshift({
    id: "demo-exec-draft-sample",
    encounterId: "demo-enc-draft",
    patientId: patients2[0].id,
    planItemId: null,
    templateId: templates[0].id,
    templateVersionId: `${templates[0].id}-v1`,
    dentistId: staff[0].id,
    chairId: chairs2[0].id,
    toothNumber: "16",
    status: "draft",
    durationMinutes: 30,
    agreedPrice: "55.0000",
    currencyCode: "USD",
    reportingPrice: "55.0000",
    externalLabCost: "0.0000",
    overheadCost: "0.0000",
    approvedAt: null,
    notes: "\u0645\u0633\u0648\u062F\u0629 \u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u2014 \u0644\u0627 \u062A\u064F\u062D\u062A\u0633\u0628 \u0641\u064A \u0627\u0644\u062A\u062D\u0644\u064A\u0644\u0627\u062A \u062D\u062A\u0649 \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F",
    costSnapshot: null
  });
  treatmentPlans2.push({
    id: "demo-plan-1",
    patientId: patients2[0].id,
    dentistId: staff[0].id,
    title: "\u062E\u0637\u0629 \u0639\u0644\u0627\u062C \u062A\u0631\u0645\u064A\u0645\u064A \u0648\u062A\u0623\u0647\u064A\u0644 (\u062A\u0642\u062F\u064A\u0631\u064A\u0629)",
    status: "proposed",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    items: [
      {
        id: "demo-pitem-1",
        planId: "demo-plan-1",
        templateId: templates[2].id,
        templateVersionId: `${templates[2].id}-v1`,
        toothNumber: "14",
        quantity: "1",
        estimatedUnitPrice: "210.0000",
        estimatedCost: "112.0000",
        currencyCode: "USD",
        status: "planned",
        notes: "\u062A\u0642\u062F\u064A\u0631\u064A \u0641\u0642\u0637 \u2014 \u0644\u0627 \u064A\u062E\u0635\u0645 \u0645\u062E\u0632\u0648\u0646\u0627\u064B"
      }
    ]
  });
  movements.push({
    id: "demo-mov-1",
    materialId: "demo-mat-comp",
    lotId: "demo-lot-comp-1",
    movementType: "consumption",
    quantityBase: "-0.5000",
    unitCostReporting: "7.500000",
    totalCostReporting: "3.7500",
    referenceType: "procedure_execution",
    reason: "\u0627\u0633\u062A\u0647\u0644\u0627\u0643 FEFO \u062A\u062C\u0631\u064A\u0628\u064A",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  auditLogs2.push({
    id: "demo-aud-1",
    actorEmail: "admin.demo@sandbox.local",
    action: "DEMO_SANDBOX_INITIALIZED",
    entityType: "clinic",
    entityId: clinicId,
    reason: "\u0628\u064A\u0626\u0629 \u062A\u062C\u0631\u0628\u0629 \u0645\u0639\u0632\u0648\u0644\u0629 (DEMO MODE) \u0628\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0635\u0637\u0646\u0627\u0639\u064A\u0629 \u063A\u064A\u0631 \u062D\u0642\u064A\u0642\u064A\u0629",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  const cashAccounts2 = [
    { id: "demo-cash-usd", name: "USD Demo Cash Box", nameAr: "\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0631\u0626\u064A\u0633\u064A (USD - \u062A\u062C\u0631\u064A\u0628\u064A)", accountType: "cash", currencyCode: "USD", currentBalance: totalUsdCash },
    { id: "demo-cash-syp", name: "SYP Demo Reception Box", nameAr: "\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 (SYP - \u062A\u062C\u0631\u064A\u0628\u064A)", accountType: "cash", currencyCode: "SYP", currentBalance: totalSypCash }
  ];
  return {
    sessionId,
    createdAt: Date.now(),
    lastTouchedAt: Date.now(),
    clinic: {
      id: clinicId,
      name: "Al-Nour Modern Dental (Demo)",
      nameAr: "\u0639\u064A\u0627\u062F\u0629 \u0627\u0644\u0646\u0648\u0631 \u0627\u0644\u062A\u062E\u0635\u0635\u064A\u0629 (\u0646\u0633\u062E\u0629 \u062A\u062C\u0631\u064A\u0628\u064A\u0629)",
      baseCurrency: "USD",
      reportingCurrency: "USD",
      defaultToothScheme: "FDI",
      phone: "+963 11 000 0000",
      address: "Damascus \u2014 Synthetic Demo Sandbox",
      addressAr: "\u062F\u0645\u0634\u0642 \u2014 \u0628\u064A\u0626\u0629 \u062A\u062C\u0631\u064A\u0628\u064A\u0629 \u0627\u0635\u0637\u0646\u0627\u0639\u064A\u0629 \u0645\u0639\u0632\u0648\u0644\u0629"
    },
    branches: [
      { id: branchId, clinicId, name: "Main Branch (Demo)", nameAr: "\u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A (\u062A\u062C\u0631\u064A\u0628\u064A)", address: "Synthetic Sandbox", phone: "+963 11 000 0000" }
    ],
    chairs: chairs2,
    staff,
    exchangeRates: exchangeRates3,
    patients: patients2,
    appointments: appointments2,
    encounters: encounters2,
    templates,
    treatmentPlans: treatmentPlans2,
    executions,
    materials: materials3,
    lots: lots3,
    movements,
    cashAccounts: cashAccounts2,
    invoices,
    payments: payments2,
    expenses: expenses2,
    auditLogs: auditLogs2
  };
}
function createDemoSession() {
  pruneDemoSessions();
  const sessionId = crypto8.randomUUID();
  const state = buildDeterministicDemoState(sessionId);
  DEMO_SESSIONS.set(sessionId, state);
  return state;
}
function getDemoSession(sessionId) {
  pruneDemoSessions();
  const found = DEMO_SESSIONS.get(sessionId);
  if (!found) return null;
  found.lastTouchedAt = Date.now();
  return found;
}
function resetDemoSession(sessionId) {
  const fresh = buildDeterministicDemoState(sessionId);
  DEMO_SESSIONS.set(sessionId, fresh);
  return fresh;
}
function destroyDemoSession(sessionId) {
  DEMO_SESSIONS.delete(sessionId);
}
function computeDemoReportSummary(state) {
  const approved = state.executions.filter((e) => e.status === "approved" || e.status === "invoiced");
  const totalProductionUSD = sumDec(approved.map((e) => e.reportingPrice), 2);
  const totalActualCostUSD = sumDec(approved.map((e) => e.costSnapshot?.totalActualCost ?? "0"), 2);
  const totalCollectionsUSD = sumDec(state.payments.map((p) => p.reportingAmount), 2);
  const totalExpensesUSD = sumDec(state.expenses.map((x) => x.reportingAmount), 2);
  const totalReceivablesUSD = sumDec(
    state.invoices.filter((inv) => cmpDec(inv.balanceDue, "0") > 0).map((inv) => inv.currencyCode === "USD" ? inv.balanceDue : mulDec(inv.balanceDue, "0.000074", 4)),
    2
  );
  const totalProfitUSD = subDec(totalProductionUSD, totalActualCostUSD, 2);
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const totalInventoryValuationUSD = sumDec(
    state.lots.filter((l) => l.status === "active" && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, "0") > 0).map((l) => mulDec(l.remainingBaseQty, l.unitCostReporting, 4)),
    2
  );
  return {
    totalProductionUSD,
    totalCollectionsUSD,
    totalReceivablesUSD,
    totalExpensesUSD,
    totalActualCostUSD,
    totalProfitUSD,
    totalInventoryValuationUSD,
    totalEstimatedPlanCostUSD: "112.00",
    incompleteSnapshotCount: 0
  };
}
function computeDemoArchivePayload(state, filters) {
  const now = /* @__PURE__ */ new Date();
  const currentYM = `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}`;
  const monthCount = Math.min(Math.max(Number(filters.months) || 12, 2), 24);
  const monthList = buildMonthSequence(currentYM, monthCount);
  const tplMap = new Map(state.templates.map((t) => [t.id, t]));
  const patMap = new Map(state.patients.map((p) => [p.id, p]));
  const docMap = new Map(state.staff.map((s) => [s.id, s]));
  const filtered = state.executions.filter((e) => {
    if (!e.approvedAt) return false;
    if (filters.status === "approved" && e.status !== "approved") return false;
    if (filters.status === "invoiced" && e.status !== "invoiced") return false;
    if (e.status !== "approved" && e.status !== "invoiced") return false;
    const ym = e.approvedAt.slice(0, 7);
    const dStr = e.approvedAt.slice(0, 10);
    if (filters.dateFrom && dStr < filters.dateFrom) return false;
    if (filters.dateTo && dStr > filters.dateTo) return false;
    if (!filters.dateFrom && !filters.dateTo && !monthList.includes(ym)) return false;
    const tpl = tplMap.get(e.templateId);
    if (filters.category && filters.category !== "all" && tpl?.category !== filters.category) return false;
    if (filters.dentistId && filters.dentistId !== "all" && e.dentistId !== filters.dentistId) return false;
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const pat = patMap.get(e.patientId);
      const hay = `${tpl?.name ?? ""} ${tpl?.nameAr ?? ""} ${pat?.fullName ?? ""} ${pat?.fullNameAr ?? ""} ${pat?.fileNumber ?? ""} ${e.toothNumber ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const procSet = new Set(filtered.map((e) => e.id));
  const caseSet = new Set(filtered.map((e) => e.encounterId));
  const patientSet = new Set(filtered.map((e) => e.patientId));
  const catSet = new Set(filtered.map((e) => tplMap.get(e.templateId)?.category ?? "uncategorized"));
  const byMonthCat = /* @__PURE__ */ new Map();
  const byMonthDistinct = /* @__PURE__ */ new Map();
  for (const ym of monthList) {
    byMonthCat.set(ym, {});
    byMonthDistinct.set(ym, { procs: /* @__PURE__ */ new Set(), cases: /* @__PURE__ */ new Set(), pats: /* @__PURE__ */ new Set(), rev: [] });
  }
  for (const e of filtered) {
    const ym = e.approvedAt.slice(0, 7);
    const cat = tplMap.get(e.templateId)?.category ?? "uncategorized";
    const catMap = byMonthCat.get(ym) ?? {};
    catMap[cat] = (catMap[cat] ?? 0) + 1;
    byMonthCat.set(ym, catMap);
    const d = byMonthDistinct.get(ym) ?? { procs: /* @__PURE__ */ new Set(), cases: /* @__PURE__ */ new Set(), pats: /* @__PURE__ */ new Set(), rev: [] };
    d.procs.add(e.id);
    d.cases.add(e.encounterId);
    d.pats.add(e.patientId);
    d.rev.push(e.reportingPrice);
    byMonthDistinct.set(ym, d);
  }
  const catAgg = /* @__PURE__ */ new Map();
  const tplAgg = /* @__PURE__ */ new Map();
  for (const e of filtered) {
    const tpl = tplMap.get(e.templateId);
    const cat = tpl?.category ?? "uncategorized";
    if (!catAgg.has(cat)) catAgg.set(cat, { procs: /* @__PURE__ */ new Set(), cases: /* @__PURE__ */ new Set(), pats: /* @__PURE__ */ new Set(), rev: [] });
    const ca = catAgg.get(cat);
    ca.procs.add(e.id);
    ca.cases.add(e.encounterId);
    ca.pats.add(e.patientId);
    ca.rev.push(e.reportingPrice);
    if (tpl) {
      if (!tplAgg.has(tpl.id)) tplAgg.set(tpl.id, { tpl, procs: /* @__PURE__ */ new Set(), cases: /* @__PURE__ */ new Set(), pats: /* @__PURE__ */ new Set(), rev: [] });
      const ta = tplAgg.get(tpl.id);
      ta.procs.add(e.id);
      ta.cases.add(e.encounterId);
      ta.pats.add(e.patientId);
      ta.rev.push(e.reportingPrice);
    }
  }
  const categories = [...catAgg.entries()].map(([code, v]) => ({
    ...getCategoryMeta(code),
    procedureCount: v.procs.size,
    visitCount: v.cases.size,
    patientCount: v.pats.size,
    revenueUSD: sumDec(v.rev, 4)
  })).sort((a, b) => b.procedureCount - a.procedureCount);
  const series = monthList.map((ym) => {
    const counts = byMonthCat.get(ym) ?? {};
    return {
      month: ym,
      isCurrentMonth: ym === currentYM,
      totalProcedures: Object.values(counts).reduce((a, b) => a + b, 0),
      byCategory: counts,
      ...counts
    };
  });
  const trend = monthList.map((ym, idx) => {
    const cur = byMonthDistinct.get(ym);
    const prev2 = idx > 0 ? byMonthDistinct.get(monthList[idx - 1]) : { procs: /* @__PURE__ */ new Set(), cases: /* @__PURE__ */ new Set(), pats: /* @__PURE__ */ new Set(), rev: [] };
    return {
      month: ym,
      previousMonth: idx > 0 ? monthList[idx - 1] : "",
      isCurrentMonth: ym === currentYM,
      procedureCount: cur.procs.size,
      previousProcedureCount: prev2.procs.size,
      visitCount: cur.cases.size,
      previousVisitCount: prev2.cases.size,
      patientCount: cur.pats.size,
      previousPatientCount: prev2.pats.size,
      revenueUSD: sumDec(cur.rev, 4),
      procedureGrowth: computeGrowthMetric(cur.procs.size, prev2.procs.size),
      visitGrowth: computeGrowthMetric(cur.cases.size, prev2.cases.size)
    };
  });
  const latest = trend[trend.length - 1];
  const prev = trend[trend.length - 2];
  const totalExecCount = procSet.size;
  const treatments = [...tplAgg.values()].map(({ tpl, procs, cases, pats, rev }) => ({
    templateId: tpl.id,
    code: tpl.code,
    name: tpl.name,
    nameAr: tpl.nameAr,
    category: tpl.category,
    categoryMeta: getCategoryMeta(tpl.category),
    procedureCount: procs.size,
    visitCount: cases.size,
    patientCount: pats.size,
    sharePercent: totalExecCount > 0 ? Math.round(procs.size / totalExecCount * 1e3) / 10 : 0,
    totalRevenueUSD: sumDec(rev, 4)
  })).sort((a, b) => b.procedureCount - a.procedureCount);
  const casesRows = filtered.slice().sort((a, b) => (b.approvedAt ?? "").localeCompare(a.approvedAt ?? "")).slice(0, 100).map((e) => {
    const tpl = tplMap.get(e.templateId);
    const pat = patMap.get(e.patientId);
    const doc = docMap.get(e.dentistId);
    return {
      executionId: e.id,
      encounterId: e.encounterId,
      patientId: e.patientId,
      fileNumber: pat?.fileNumber ?? "DEMO",
      patientName: pat?.fullName ?? "Demo Patient",
      patientNameAr: pat?.fullNameAr ?? "\u0645\u0631\u064A\u0636 \u062A\u062C\u0631\u064A\u0628\u064A",
      treatmentCode: tpl?.code ?? "DEMO",
      treatmentName: tpl?.name ?? "Treatment",
      treatmentNameAr: tpl?.nameAr ?? "\u0639\u0644\u0627\u062C",
      category: tpl?.category ?? "restorative",
      categoryMeta: getCategoryMeta(tpl?.category ?? "restorative"),
      toothNumber: e.toothNumber,
      status: e.status,
      durationMinutes: e.durationMinutes,
      reportingPriceUSD: e.reportingPrice,
      currencyCode: e.currencyCode,
      agreedPrice: e.agreedPrice,
      approvedAt: e.approvedAt,
      notes: e.notes,
      dentistName: doc?.fullName ?? "Demo Dentist",
      dentistNameAr: doc?.fullNameAr ?? "\u0637\u0628\u064A\u0628 \u062A\u062C\u0631\u064A\u0628\u064A",
      branchName: "Main Branch (Demo)",
      branchNameAr: "\u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0631\u0626\u064A\u0633\u064A (\u062A\u062C\u0631\u064A\u0628\u064A)"
    };
  });
  const tz = filters.timezone || "Asia/Damascus";
  return {
    summary: {
      timezone: tz,
      timezoneSource: "demo_server_default",
      dateBasis: "demo_approved_at",
      dateBasisNote: "\u0628\u064A\u0627\u0646\u0627\u062A \u062A\u062C\u0631\u064A\u0628\u064A\u0629 \u0645\u0639\u0632\u0648\u0644\u0629 \u0641\u064A \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u2014 \u062A\u064F\u062C\u0645\u0651\u064E\u0639 \u0645\u0624\u0642\u062A\u0627\u064B \u062D\u0633\u0628 \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F \u0644\u062D\u064A\u0646 \u0627\u0639\u062A\u0645\u0627\u062F \u0639\u0645\u0648\u062F performed_at.",
      currentMonth: currentYM,
      previousMonth: prev?.month ?? "",
      kpis: {
        procedureCount: procSet.size,
        visitCount: caseSet.size,
        patientCount: patientSet.size,
        treatmentTypeCount: catSet.size,
        totalRevenueUSD: sumDec(filtered.map((e) => e.reportingPrice), 4),
        topTreatment: categories[0] ? {
          category: categories[0].code,
          ...getCategoryMeta(categories[0].code),
          procedureCount: categories[0].procedureCount,
          visitCount: categories[0].visitCount,
          patientCount: categories[0].patientCount
        } : null,
        momProcedureGrowth: latest?.procedureGrowth ?? computeGrowthMetric(0, 0),
        momVisitGrowth: latest?.visitGrowth ?? computeGrowthMetric(0, 0),
        momPatientGrowth: computeGrowthMetric(latest?.patientCount ?? 0, prev?.patientCount ?? 0)
      },
      classificationAudit: {
        supportedCategories: Object.values(TREATMENT_CATEGORIES),
        activeClinicCategories: state.templates.map((t) => t.category),
        unmappedCategories: [],
        hasClassificationGap: false
      },
      sourceOfTruth: "demo_in_memory_sandbox (isolated from production PostgreSQL public schema)"
    },
    frequency: {
      timezone: tz,
      dateBasis: "demo_approved_at",
      currentMonth: currentYM,
      months: monthList,
      categories,
      series,
      totalProceduresSum: series.reduce((a, b) => a + b.totalProcedures, 0)
    },
    trends: {
      timezone: tz,
      dateBasis: "demo_approved_at",
      currentMonth: currentYM,
      trend,
      qoq: trend.length >= 6 ? {
        currentQuarterVisits: trend.slice(-3).reduce((s, r) => s + r.visitCount, 0),
        previousQuarterVisits: trend.slice(-6, -3).reduce((s, r) => s + r.visitCount, 0),
        growth: computeGrowthMetric(
          trend.slice(-3).reduce((s, r) => s + r.visitCount, 0),
          trend.slice(-6, -3).reduce((s, r) => s + r.visitCount, 0)
        )
      } : null
    },
    treatments,
    cases: {
      rows: casesRows,
      pagination: { page: 1, pageSize: 100, total: filtered.length, totalPages: Math.max(1, Math.ceil(filtered.length / 100)) }
    }
  };
}

// src/routes/demo.ts
var demoRouter = Router8();
var demoRateLimiter = createRateLimiter({
  windowMs: 6e4,
  maxRequests: 120,
  keyPrefix: "demo-sandbox"
});
demoRouter.use("/demo", demoRateLimiter);
function requireDemoSession(req, res, next) {
  const token = req.header("X-Demo-Session") || "";
  if (!token.startsWith("demo_")) {
    res.status(401).json({ error: "DEMO_SESSION_REQUIRED" });
    return;
  }
  const sessionId = token.slice("demo_".length);
  const state = getDemoSession(sessionId);
  if (!state) {
    res.status(404).json({ error: "DEMO_SESSION_EXPIRED" });
    return;
  }
  req.demoSession = state;
  next();
}
demoRouter.post("/demo/session", (_req, res) => {
  const state = createDemoSession();
  res.status(201).json({
    demoToken: `demo_${state.sessionId}`,
    mode: "DEMO_SANDBOX_ISOLATED",
    storageBackend: "in_memory_isolated_map",
    clinic: state.clinic
  });
});
demoRouter.get("/demo/overview", requireDemoSession, (req, res) => {
  const state = req.demoSession;
  res.json({
    mode: "DEMO_SANDBOX_ISOLATED",
    storageBackend: "in_memory_isolated_map",
    bootstrap: {
      needsSetup: false,
      clinic: state.clinic,
      branches: state.branches,
      chairs: state.chairs,
      staff: state.staff,
      exchangeRates: state.exchangeRates,
      user: state.staff[0],
      permissions: [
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
      ]
    },
    patients: state.patients,
    appointments: state.appointments,
    encounters: state.encounters,
    templates: state.templates,
    treatmentPlans: state.treatmentPlans,
    executions: state.executions,
    materials: state.materials,
    lots: state.lots,
    movements: state.movements,
    cashAccounts: state.cashAccounts,
    invoices: state.invoices,
    payments: state.payments,
    expenses: state.expenses,
    auditLogs: state.auditLogs,
    summary: computeDemoReportSummary(state)
  });
});
demoRouter.get("/demo/archive", requireDemoSession, (req, res) => {
  const state = req.demoSession;
  const q = req.query;
  const payload = computeDemoArchivePayload(state, {
    dateFrom: q.dateFrom,
    dateTo: q.dateTo,
    category: q.category,
    dentistId: q.dentistId,
    status: q.status === "approved" || q.status === "invoiced" ? q.status : "all_approved",
    search: q.search,
    timezone: resolveServerClinicTimezone(),
    months: q.months ? Number(q.months) : 12
  });
  res.json(payload);
});
demoRouter.post("/demo/reset", requireDemoSession, (req, res) => {
  const refreshed = resetDemoSession(req.demoSession.sessionId);
  res.json({
    ok: true,
    clinic: refreshed.clinic,
    summary: computeDemoReportSummary(refreshed)
  });
});
demoRouter.delete("/demo/session", requireDemoSession, (req, res) => {
  destroyDemoSession(req.demoSession.sessionId);
  res.json({ ok: true });
});
demoRouter.post("/demo/actions/patient", requireDemoSession, (req, res) => {
  const state = req.demoSession;
  const { fullNameAr, phone } = req.body;
  if (!fullNameAr?.trim() || !phone?.trim()) {
    res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0645\u0637\u0644\u0648\u0628\u0627\u0646" });
    return;
  }
  const id = `demo-pat-${Date.now()}`;
  const fileNumber = `D-${1001 + state.patients.length}`;
  const patient = {
    id,
    fileNumber,
    fullName: fullNameAr.trim(),
    fullNameAr: fullNameAr.trim(),
    phone: phone.trim(),
    gender: "male",
    dateOfBirth: null,
    address: "\u062F\u0645\u0634\u0642 (\u0645\u0631\u064A\u0636 \u062A\u062C\u0631\u064A\u0628\u064A)",
    primaryDentistId: state.staff[0].id,
    allergies: [],
    medicalHistory: null
  };
  state.patients.unshift(patient);
  state.auditLogs.unshift({
    id: `demo-aud-${Date.now()}`,
    actorEmail: state.staff[0].email,
    action: "DEMO_PATIENT_CREATED",
    entityType: "patient",
    entityId: id,
    reason: `\u0625\u0646\u0634\u0627\u0621 \u0645\u0631\u064A\u0636 \u062A\u062C\u0631\u064A\u0628\u064A: ${patient.fullNameAr}`,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  res.status(201).json({ patient });
});
demoRouter.post("/demo/actions/execution", requireDemoSession, (req, res) => {
  const state = req.demoSession;
  const { patientId, templateId, toothNumber } = req.body;
  const pat = state.patients.find((p) => p.id === patientId) ?? state.patients[0];
  const tpl = state.templates.find((t) => t.id === templateId) ?? state.templates[0];
  const doc = state.staff[0];
  const nowIso2 = (/* @__PURE__ */ new Date()).toISOString();
  const id = `demo-exec-${Date.now()}`;
  const encId = `demo-enc-${Date.now()}`;
  const price = tpl.defaultPrice;
  const todayStr = nowIso2.slice(0, 10);
  const compLots = state.lots.filter((l) => l.materialId === "demo-mat-comp" && l.expiryDate >= todayStr && cmpDec(l.remainingBaseQty, "0") > 0).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  if (compLots.length > 0) {
    compLots[0].remainingBaseQty = subDec(compLots[0].remainingBaseQty, "0.5000", 4);
    state.movements.unshift({
      id: `demo-mov-${Date.now()}`,
      materialId: "demo-mat-comp",
      lotId: compLots[0].id,
      movementType: "consumption",
      quantityBase: "-0.5000",
      unitCostReporting: compLots[0].unitCostReporting,
      totalCostReporting: mulDec("0.5000", compLots[0].unitCostReporting, 4),
      referenceType: "procedure_execution",
      reason: `\u062E\u0635\u0645 FEFO \u062A\u062C\u0631\u064A\u0628\u064A \u2014 ${tpl.nameAr}`,
      createdAt: nowIso2
    });
    const compMat = state.materials.find((m) => m.id === "demo-mat-comp");
    if (compMat) {
      compMat.availableValidQty = sumDec(
        compLots.map((l) => l.remainingBaseQty),
        4
      );
    }
  }
  const totalCost = "31.5000";
  const profit = subDec(price, totalCost, 4);
  state.executions.unshift({
    id,
    encounterId: encId,
    patientId: pat.id,
    planItemId: null,
    templateId: tpl.id,
    templateVersionId: `${tpl.id}-v1`,
    dentistId: doc.id,
    chairId: state.chairs[0].id,
    toothNumber: toothNumber || "16",
    status: "approved",
    durationMinutes: 45,
    agreedPrice: price,
    currencyCode: "USD",
    reportingPrice: price,
    externalLabCost: "0.0000",
    overheadCost: "11.0000",
    approvedAt: nowIso2,
    notes: `\u062A\u0646\u0641\u064A\u0630 \u0639\u0644\u0627\u062C\u064A \u062A\u062C\u0631\u064A\u0628\u064A \u0645\u0639\u062A\u0645\u062F \u2014 ${tpl.nameAr}`,
    costSnapshot: {
      id: `demo-snap-${Date.now()}`,
      executionId: id,
      currencyCode: "USD",
      materialsCost: "3.7500",
      laborCost: "16.7500",
      externalLabCost: "0.0000",
      overheadCost: "11.0000",
      depreciationCost: "0.0000",
      totalActualCost: totalCost,
      netRevenue: price,
      profit,
      marginPercent: cmpDec(price, "0") > 0 ? String(Math.round(Number(profit) / Number(price) * 1e4) / 100) : "0",
      isIncomplete: false,
      incompleteReason: null
    }
  });
  const invId = `demo-inv-${Date.now()}`;
  state.invoices.unshift({
    id: invId,
    patientId: pat.id,
    invoiceNumber: `DEMO-LIVE-${state.invoices.length + 1}`,
    currencyCode: "USD",
    subtotal: price,
    discountAmount: "0.0000",
    creditNoteTotal: "0.0000",
    totalAmount: price,
    paidAmount: price,
    balanceDue: "0.0000",
    reportingTotal: price,
    status: "paid",
    issuedAt: nowIso2,
    lines: [{ id: `line-${invId}`, description: tpl.nameAr, quantity: "1", unitPrice: price, lineTotal: price }]
  });
  state.payments.unshift({
    id: `demo-pay-${Date.now()}`,
    patientId: pat.id,
    invoiceId: invId,
    cashAccountId: "demo-cash-usd",
    amount: price,
    currencyCode: "USD",
    reportingAmount: price,
    paymentMethod: "cash",
    referenceNote: "\u062A\u062D\u0635\u064A\u0644 \u0641\u0648\u0631\u064A (\u062A\u062C\u0631\u064A\u0628\u064A)",
    receivedAt: nowIso2
  });
  const usdBox = state.cashAccounts.find((c) => c.id === "demo-cash-usd");
  if (usdBox) usdBox.currentBalance = addDec(usdBox.currentBalance, price, 4);
  state.auditLogs.unshift({
    id: `demo-aud-${Date.now()}`,
    actorEmail: doc.email,
    action: "DEMO_EXECUTION_APPROVED",
    entityType: "procedure_execution",
    entityId: id,
    reason: `\u0627\u0639\u062A\u0645\u0627\u062F \u0625\u062C\u0631\u0627\u0621 \u062A\u062C\u0631\u064A\u0628\u064A + \u062E\u0635\u0645 FEFO + \u0641\u0627\u062A\u0648\u0631\u0629 (${tpl.nameAr})`,
    createdAt: nowIso2
  });
  res.status(201).json({ ok: true, executionId: id });
});

// server.ts
dotenv.config();
async function startServer() {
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
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'"
    );
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "dental-clinic-os",
      mode: "offline-local-sqlite",
      dbPath: DB_PATH,
      integrityOk: isSqliteIntegrityOk()
    });
  });
  app.use("/api/v1", demoRouter);
  app.use("/api/v1", setupRouter);
  app.use("/api/v1", clinicalRouter);
  app.use("/api/v1", financeInventoryRouter);
  app.use("/api/v1", notificationsRouter);
  app.use("/api/v1", archiveRouter);
  app.use("/api/v1", patientFileRouter);
  app.use("/api/v1", systemRouter);
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path4.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path4.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, HOST, () => {
    console.log(`Dental Clinic OS offline server running on http://${HOST}:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Server startup error:", err);
  process.exit(1);
});
