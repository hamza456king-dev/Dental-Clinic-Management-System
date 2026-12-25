export type Lang = 'ar' | 'en';

export type NavTab =
  | 'dashboard'
  | 'appointments'
  | 'patients'
  | 'clinical'
  | 'inventory'
  | 'finance'
  | 'archive'
  | 'reports'
  | 'settings';

export interface Clinic {
  id: string;
  name: string;
  nameAr: string;
  baseCurrency: string;
  reportingCurrency: string;
  defaultToothScheme: string;
  phone: string | null;
  address: string | null;
  addressAr: string | null;
  inactivityLockMinutes?: number;
  licenseKey?: string | null;
}

export interface Branch {
  id: string;
  clinicId: string;
  name: string;
  nameAr: string;
  address: string | null;
  phone: string | null;
}

export interface Chair {
  id: string;
  clinicId: string;
  branchId: string;
  code: string;
  name: string;
  nameAr: string;
  isActive: boolean;
}

export interface StaffUser {
  id: string;
  clinicId: string;
  branchId: string | null;
  username?: string | null;
  email: string;
  fullName: string;
  fullNameAr: string;
  role: string;
  specialty: string | null;
  hourlyRate: string;
  hourlyRateCurrency: string;
  isActive: boolean;
  preferences?: {
    odontogramMode?: '3d' | '2d';
    toothScheme?: 'FDI' | 'Universal';
    theme?: 'light' | 'dark';
    fontScale?: 'normal' | 'large';
  };
}

export interface ExchangeRate {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: string;
  source: string;
  effectiveAt: string;
  isActive: boolean;
}

export interface Allergy {
  id: string;
  patientId: string;
  allergen: string;
  severity: string;
  reaction: string | null;
  isActive: boolean;
}

export interface MedicalHistory {
  id: string;
  patientId: string;
  chronicDiseases: string | null;
  bloodType: string | null;
  bleedingDisorder: boolean;
  diabetes: boolean;
  hypertension: boolean;
  cardiacCondition: boolean;
  respiratoryCondition?: boolean;
  bloodThinners?: boolean;
  surgeries?: string | null;
  smokingStatus?: string | null;
  habits?: string | null;
  asaClass?: string | null;
  pregnancyStatus?: string | null;
  versionNumber?: number;
  updatedAt?: string;
}

export interface Patient {
  id: string;
  fileNumber: string;
  fullName: string;
  fullNameAr: string;
  phone: string;
  email?: string | null;
  gender: string;
  dateOfBirth: string | null;
  nationalId?: string | null;
  bloodType?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  address: string | null;
  primaryDentistId: string | null;
  notes?: string | null;
  isSample?: boolean;
  archivedAt?: string | null;
  allergies?: Allergy[];
  medicalHistory?: MedicalHistory | null;
}

export interface ToothFinding {
  id: string;
  toothNumber: string;
  condition: string;
  surfaces: string[];
  status?: string;
  notes: string | null;
  executionId?: string | null;
  recordedAt?: string;
  updatedAt: string;
}

export interface ToothHistoryEvent {
  id: string;
  patientId: string;
  toothNumber: string;
  condition: string;
  surfaces: string[];
  status: string;
  executionId: string | null;
  procedureName: string | null;
  costUsd: string | null;
  notes: string | null;
  occurredAt: string;
}

export interface PatientPrescription {
  id: string;
  patientId: string;
  dentistId: string;
  dentistName?: string;
  medications: Array<{ name: string; dosage: string; frequency: string; duration: string; notes?: string }>;
  instructions: string | null;
  issuedAt: string;
}

export interface PatientAttachment {
  id: string;
  patientId: string;
  toothNumber: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  sha256: string | null;
  category: string;
  notes: string | null;
  capturedAt: string | null;
  createdAt: string;
}

export interface PatientMedication {
  id: string;
  patientId: string;
  medicationName: string;
  dosage: string | null;
  frequency: string | null;
  isActive: boolean;
  recordedAt: string;
}

export interface BackupRecord {
  filename: string;
  sizeBytes: number;
  sha256: string;
  triggerType: string;
  createdAt: string;
  verified: boolean;
}

export interface SystemInfo {
  mode: string;
  dbPath: string;
  dbSizeBytes: number;
  journalMode: string;
  integrityOk: boolean;
  tableCount: number;
  persistenceBackend?: string;
  patientCount: number;
  appointmentCount?: number;
  invoiceCount?: number;
  auditLogCount: number;
  backupCount: number;
  lastBackupAt: string | null;
  licenseStatus: string;
  licenseKeyMasked: string | null;
  appVersion: string;
}

export interface AuditChainVerification {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq?: number;
  reason?: string;
  latestHash?: string | null;
}

export interface Appointment {
  id: string;
  patientId: string;
  dentistId: string;
  chairId: string;
  startTime: string;
  endTime: string;
  status: string;
  reason: string;
  notes: string | null;
  encounterId: string | null;
}

export interface ClinicalNote {
  id: string;
  encounterId: string;
  status: string;
  currentVersion: number;
  content: string;
  createdAt: string;
  approvedAt: string | null;
}

export interface Encounter {
  id: string;
  patientId: string;
  appointmentId: string | null;
  dentistId: string;
  chairId: string | null;
  status: string;
  chiefComplaint: string | null;
  examinationFindings: string | null;
  startedAt: string;
  notes: ClinicalNote[];
}

export interface ProcedureTemplateVersion {
  id: string;
  templateId: string;
  versionNumber: number;
  name: string;
  nameAr: string;
  estimatedMinutes: number;
  defaultPrice: string;
  currencyCode: string;
  estimatedLaborCost: string;
  estimatedExternalCost: string;
  estimatedOverheadCost: string;
  materialsSpec: Array<{ materialId: string; quantityBase: string; unitCode: string }>;
}

export interface ProcedureTemplate {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  category: string;
  defaultPrice: string;
  currencyCode: string;
  currentVersionNumber: number;
  latestVersion?: ProcedureTemplateVersion;
  versions?: ProcedureTemplateVersion[];
}

export interface TreatmentPlanItem {
  id: string;
  planId: string;
  templateId: string;
  templateVersionId: string;
  toothNumber: string | null;
  quantity: string;
  estimatedUnitPrice: string;
  estimatedCost: string;
  currencyCode: string;
  status: string;
  notes: string | null;
}

export interface TreatmentPlan {
  id: string;
  patientId: string;
  dentistId: string;
  title: string;
  status: string;
  createdAt: string;
  items: TreatmentPlanItem[];
}

export interface CostSnapshot {
  id: string;
  executionId: string;
  currencyCode: string;
  materialsCost: string;
  laborCost: string;
  externalLabCost: string;
  overheadCost: string;
  depreciationCost: string;
  totalActualCost: string;
  netRevenue: string;
  profit: string;
  marginPercent: string | null;
  isIncomplete: boolean;
  incompleteReason: string | null;
}

export interface ProcedureExecution {
  id: string;
  encounterId: string;
  patientId: string;
  planItemId: string | null;
  templateId: string;
  templateVersionId: string;
  dentistId: string;
  chairId: string | null;
  toothNumber: string | null;
  status: string;
  durationMinutes: number;
  agreedPrice: string;
  currencyCode: string;
  reportingPrice: string;
  externalLabCost: string;
  overheadCost: string;
  approvedAt: string | null;
  notes: string | null;
  costSnapshot: CostSnapshot | null;
}

export interface MaterialLot {
  id: string;
  materialId: string;
  supplierId?: string | null;
  purchaseDate?: string | null;
  purchaseUnit?: string | null;
  conversionFactor?: string;
  lotNumber: string;
  expiryDate: string;
  initialBaseQty: string;
  remainingBaseQty: string;
  unitCostOriginal: string;
  currencyCode: string;
  unitCostReporting: string;
  status: string;
}

export interface Material {
  id: string;
  sku: string;
  name: string;
  nameAr: string;
  category: string;
  baseUnitCode: string;
  minStockLevel: string;
  availableValidQty: string;
  isLowStock: boolean;
  expiringSoonCount: number;
  expiredCount: number;
  lots: MaterialLot[];
}

export interface StockMovement {
  id: string;
  materialId: string;
  lotId: string;
  movementType: string;
  quantityBase: string;
  unitCostReporting: string;
  totalCostReporting: string;
  referenceType: string;
  reason: string | null;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  nameAr: string;
  phone: string | null;
}

export interface PurchaseInvoice {
  id: string;
  supplierId: string;
  invoiceNumber: string;
  invoiceDate: string;
  currencyCode: string;
  totalAmount: string;
  reportingTotal: string;
  fxRateApplied?: string | null;
  fxRateLabel?: string | null;
  status: string;
  lines: Array<{
    id: string;
    materialId: string;
    packDescription: string;
    quantityPacks: string;
    baseUnitsPerPack: string;
    totalBaseUnits: string;
    lineTotal: string;
    lotNumber: string;
    expiryDate: string;
  }>;
  receipt: {
    id: string;
    receiptNumber: string;
    status: string;
    approvedAt: string | null;
  } | null;
}

export interface CashAccount {
  id: string;
  name: string;
  nameAr: string;
  accountType: string;
  currencyCode: string;
  currentBalance: string | null;
}

export interface PatientInvoice {
  id: string;
  patientId: string;
  invoiceNumber: string;
  currencyCode: string;
  subtotal: string;
  discountAmount: string;
  creditNoteTotal: string;
  totalAmount: string;
  paidAmount: string;
  balanceDue: string;
  reportingTotal: string;
  status: string;
  issuedAt: string;
  lines: Array<{
    id: string;
    description: string;
    quantity: string;
    unitPrice: string;
    lineTotal: string;
  }>;
}

export interface Payment {
  id: string;
  patientId: string;
  invoiceId: string;
  cashAccountId: string;
  amount: string;
  currencyCode: string;
  reportingAmount: string;
  paymentMethod: string;
  referenceNote: string | null;
  receivedAt: string;
}

export interface Expense {
  id: string;
  category: string;
  description: string;
  cashAccountId: string;
  amount: string;
  currencyCode: string;
  reportingAmount: string;
  expenseDate: string;
  status: string;
}

export interface AuditLog {
  id: string;
  chainSeq?: number | null;
  actorEmail: string;
  actorName?: string | null;
  actorNameAr?: string | null;
  actorRole?: string | null;
  isDemo?: boolean;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  createdAt: string;
}

export interface NotificationDeliveryLog {
  id: string;
  jobId: string;
  providerMessageId: string | null;
  attemptNo: number;
  responseCode: string | null;
  errorSummary: string | null;
  occurredAt: string;
}

export interface NotificationJob {
  id: string;
  appointmentId: string;
  patientId: string;
  channel: string;
  templateId: string;
  windowLabel: string;
  scheduledFor: string;
  idempotencyKey: string;
  status: 'QUEUED' | 'SENT' | 'FAILED' | 'CANCELLED' | 'SKIPPED';
  attemptCount: number;
  maxAttempts: number;
  skipOrCancelReason: string | null;
  createdAt: string;
  logs?: NotificationDeliveryLog[];
}

export interface PatientNotificationPreference {
  id: string;
  patientId: string;
  channel: string;
  optInStatus: boolean;
  consentRecordedAt: string | null;
  updatedAt: string;
}

export interface CashShiftClosing {
  id: string;
  branchId: string;
  cashAccountId: string;
  currencyCode: string;
  closingDate: string;
  openingBalance: string;
  cashIn: string;
  cashOut: string;
  cashTransfers: string;
  expectedCash: string;
  actualCountedCash: string;
  variance: string;
  varianceReason: string | null;
  status: 'submitted' | 'approved' | 'reopened';
  submittedBy: string;
  reviewedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface VarianceComponentRow {
  key: 'materials' | 'lab' | 'consumables' | 'time' | 'overhead' | 'total';
  labelAr: string;
  labelEn: string;
  estimatedUSD: string;
  actualUSD: string;
  varianceUSD: string;
  variancePct: string | null;
}

export interface ReportVarianceBreakdown {
  source: 'cost_estimates' | 'treatment_plan_items' | 'none';
  costEstimateCount: number;
  planItemCount: number;
  approvedExecutionCount: number;
  draftExecutionCount: number;
  hasActuals: boolean;
  statusNoteAr: string | null;
  statusNoteEn: string | null;
  components: VarianceComponentRow[];
  total: VarianceComponentRow;
}

export interface ReportSummary {
  totalProductionUSD: string;
  totalCollectionsUSD: string;
  totalReceivablesUSD: string;
  totalExpensesUSD: string;
  totalActualCostUSD: string;
  totalProfitUSD: string;
  totalInventoryValuationUSD?: string;
  totalEstimatedPlanCostUSD?: string;
  totalEstimatedFromCostEstimatorUSD?: string;
  costEstimateCount?: number;
  draftExecutionCount?: number;
  incompleteSnapshotCount?: number;
}

export interface InventoryValuationRow {
  materialId: string;
  sku: string;
  nameAr: string;
  name: string;
  baseUnitCode: string;
  validRemainingQty: string;
  valuationUSD: string;
}

export interface MaterialUsageRow {
  materialId: string;
  nameAr: string;
  name: string;
  baseUnitCode: string;
  executionCount: number;
  totalQuantityBase: string;
  totalCostUSD: string;
}

export interface BootstrapReadyPayload {
  needsSetup?: false;
  clinic: Clinic;
  branches: Branch[];
  chairs: Chair[];
  staff: StaffUser[];
  exchangeRates: ExchangeRate[];
  user: StaffUser;
  permissions: string[];
}

export interface BootstrapNeedsSetupPayload {
  needsSetup: true;
  email: string;
  displayName: string;
}

export type BootstrapPayload = BootstrapReadyPayload;
export type BootstrapResponse = BootstrapReadyPayload | BootstrapNeedsSetupPayload;

// ============================================================================
// Archive & Treatment Analytics + Isolated Demo Interfaces
// ============================================================================

export interface ArchiveCategoryMeta {
  code: string;
  labelAr: string;
  labelEn: string;
  color: string;
}

export interface ArchiveGrowthMetric {
  current: number;
  previous: number;
  delta: number;
  growthPercent: number | null;
  growthStatus: 'increase' | 'decrease' | 'flat' | 'new_activity' | 'no_data';
}

export interface ArchiveSummaryResponse {
  timezone: string;
  timezoneSource: string;
  dateBasis: 'approved_at_interim' | 'demo_approved_at' | 'performed_at';
  dateBasisNote?: string;
  currentMonth: string;
  previousMonth: string;
  kpis: {
    procedureCount: number;
    visitCount: number;
    patientCount: number;
    treatmentTypeCount: number;
    totalRevenueUSD: string;
    topTreatment: (ArchiveCategoryMeta & {
      category: string;
      procedureCount: number;
      visitCount: number;
      patientCount: number;
    }) | null;
    momProcedureGrowth: ArchiveGrowthMetric;
    momVisitGrowth: ArchiveGrowthMetric;
    momPatientGrowth: ArchiveGrowthMetric;
  };
  rangeComparison?: {
    previousProcedures: number;
    deltaProcedures: number;
    growth: ArchiveGrowthMetric;
  } | null;
  classificationAudit: {
    supportedCategories: ArchiveCategoryMeta[];
    activeClinicCategories: string[];
    unmappedCategories: string[];
    hasClassificationGap: boolean;
  };
  sourceOfTruth: string;
}

export interface TreatmentFrequencyCategory extends ArchiveCategoryMeta {
  procedureCount: number;
  visitCount: number;
  patientCount: number;
  revenueUSD: string;
}

export interface TreatmentFrequencyPoint {
  month: string;
  isCurrentMonth: boolean;
  totalProcedures: number;
  byCategory: Record<string, number>;
  [categoryCode: string]: string | number | boolean | Record<string, number>;
}

export interface TreatmentFrequencyResponse {
  timezone: string;
  dateBasis: string;
  currentMonth: string;
  months: string[];
  categories: TreatmentFrequencyCategory[];
  series: TreatmentFrequencyPoint[];
  totalProceduresSum: number;
}

export interface CaseTrendPoint {
  month: string;
  previousMonth: string;
  isCurrentMonth: boolean;
  procedureCount: number;
  previousProcedureCount: number;
  visitCount: number;
  previousVisitCount: number;
  patientCount: number;
  previousPatientCount: number;
  revenueUSD: string;
  procedureGrowth: ArchiveGrowthMetric;
  visitGrowth: ArchiveGrowthMetric;
}

export interface CaseTrendsResponse {
  timezone: string;
  dateBasis: string;
  currentMonth: string;
  trend: CaseTrendPoint[];
  qoq: {
    currentQuarterVisits: number;
    previousQuarterVisits: number;
    growth: ArchiveGrowthMetric;
  } | null;
}

export interface TopTreatmentRow {
  templateId: string;
  code: string;
  name: string;
  nameAr: string;
  category: string;
  categoryMeta: ArchiveCategoryMeta;
  procedureCount: number;
  visitCount: number;
  patientCount: number;
  sharePercent: number;
  totalRevenueUSD: string;
}

export interface ArchiveCaseRow {
  executionId: string;
  encounterId: string;
  patientId: string | null;
  fileNumber: string;
  patientName: string;
  patientNameAr: string;
  treatmentCode: string;
  treatmentName: string;
  treatmentNameAr: string;
  category: string;
  categoryMeta: ArchiveCategoryMeta;
  toothNumber: string | null;
  status: string;
  durationMinutes: number;
  reportingPriceUSD: string;
  currencyCode: string;
  agreedPrice: string;
  approvedAt: string | null;
  notes: string | null;
  dentistName: string;
  dentistNameAr: string;
  branchName: string | null;
  branchNameAr: string | null;
}

export interface ArchiveCasesResponse {
  rows: ArchiveCaseRow[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface DemoArchiveBundle {
  summary: ArchiveSummaryResponse;
  frequency: TreatmentFrequencyResponse;
  trends: CaseTrendsResponse;
  treatments: TopTreatmentRow[];
  cases: ArchiveCasesResponse;
}

export interface DemoOverviewPayload {
  mode: string;
  storageBackend?: string;
  bootstrap: BootstrapReadyPayload;
  patients: Patient[];
  appointments: Appointment[];
  encounters: Encounter[];
  templates: ProcedureTemplate[];
  treatmentPlans: TreatmentPlan[];
  executions: ProcedureExecution[];
  materials: Material[];
  lots: MaterialLot[];
  movements: StockMovement[];
  cashAccounts: CashAccount[];
  invoices: PatientInvoice[];
  payments: Payment[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  summary: ReportSummary;
}


