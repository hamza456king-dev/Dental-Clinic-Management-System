import type { AuditLog, Lang, StaffUser } from '../types/clinic.ts';
import { formatDecimalString } from '../lib/decimal.ts';
import { stripInternalUuids } from '../lib/validation.ts';

export const DEFAULT_CLINIC_TIMEZONE = 'Asia/Kuwait';

export const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  // Appointment statuses
  scheduled: { ar: 'مجدول', en: 'Scheduled' },
  confirmed: { ar: 'مؤكد', en: 'Confirmed' },
  arrived: { ar: 'حاضر بالاستقبال', en: 'Arrived' },
  in_chair: { ar: 'على الكرسي', en: 'In Chair' },
  completed: { ar: 'مكتمل', en: 'Completed' },
  cancelled: { ar: 'ملغى', en: 'Cancelled' },
  no_show: { ar: 'لم يحضر', en: 'No Show' },

  // Clinical / execution / plan statuses
  draft: { ar: 'مسودة', en: 'Draft' },
  open: { ar: 'مفتوحة', en: 'Open' },
  closed: { ar: 'مغلقة', en: 'Closed' },
  proposed: { ar: 'مقترحة', en: 'Proposed' },
  planned: { ar: 'مخطط له', en: 'Planned' },
  in_progress: { ar: 'قيد التنفيذ', en: 'In Progress' },
  approved: { ar: 'معتمد', en: 'Approved' },
  invoiced: { ar: 'مفوتر', en: 'Invoiced' },
  reversed: { ar: 'معكوس', en: 'Reversed' },
  current: { ar: 'حالي', en: 'Current' },

  // Inventory & lot statuses
  active: { ar: 'نشط', en: 'Active' },
  expired: { ar: 'منتهي الصلاحية', en: 'Expired' },
  depleted: { ar: 'منتهي الكمية', en: 'Depleted' },
  quarantined: { ar: 'محجور', en: 'Quarantined' },
  posted: { ar: 'مرحّل', en: 'Posted' },
  receipt: { ar: 'استلام شراء', en: 'Receipt' },
  consumption: { ar: 'صرف سريري', en: 'Consumption' },
  reversal: { ar: 'عكس صرف', en: 'Reversal' },
  return: { ar: 'مرتجع', en: 'Return' },
  waste: { ar: 'هدر', en: 'Waste' },
  damage: { ar: 'تلف', en: 'Damage' },
  adjustment: { ar: 'تسوية جردية', en: 'Adjustment' },

  // Invoice & finance statuses
  issued: { ar: 'صادرة', en: 'Issued' },
  partial: { ar: 'مدفوعة جزئياً', en: 'Partially Paid' },
  partially_paid: { ar: 'مدفوعة جزئياً', en: 'Partially Paid' },
  paid: { ar: 'مدفوعة بالكامل', en: 'Paid' },
  void: { ar: 'ملغاة', en: 'Void' },
  refunded: { ar: 'مستردة', en: 'Refunded' },
  submitted: { ar: 'بانتظار الاعتماد', en: 'Submitted' },

  // Tooth conditions
  healthy: { ar: 'سليم', en: 'Healthy' },
  caries: { ar: 'نخر', en: 'Caries' },
  filled: { ar: 'حشوة', en: 'Filled' },
  filling: { ar: 'حشوة', en: 'Filled' },
  crown: { ar: 'تاج', en: 'Crown' },
  bridge: { ar: 'جسر', en: 'Bridge' },
  root_canal: { ar: 'معالجة لبية', en: 'Root Canal' },
  implant: { ar: 'زرعة', en: 'Implant' },
  missing: { ar: 'مفقود', en: 'Missing' },
  fracture: { ar: 'كسر', en: 'Fracture' },
  veneer: { ar: 'فينير', en: 'Veneer' },
  ortho: { ar: 'تقويم', en: 'Orthodontics' },
  extraction: { ar: 'قلع', en: 'Extraction' },

  // Allergy severity
  mild: { ar: 'خفيفة', en: 'Mild' },
  moderate: { ar: 'متوسطة', en: 'Moderate' },
  severe: { ar: 'شديدة', en: 'Severe' },

  // Backup trigger types
  manual: { ar: 'يدوية', en: 'Manual' },
  auto: { ar: 'تلقائية', en: 'Automatic' },
  pre_restore: { ar: 'قبل الاستعادة', en: 'Pre-Restore' },

  // Payment methods
  cash: { ar: 'نقداً', en: 'Cash' },
  card: { ar: 'بطاقة', en: 'Card' },
  transfer: { ar: 'تحويل', en: 'Transfer' },

  // Account types
  cash_box: { ar: 'صندوق نقدي', en: 'Cash Box' },
  bank: { ar: 'حساب بنكي', en: 'Bank Account' },
  pos: { ar: 'نقطة بيع', en: 'POS Terminal' },
  safe: { ar: 'خزنة رئيسية', en: 'Main Safe' },

  // Notification job statuses
  QUEUED: { ar: 'قيد الانتظار', en: 'Queued' },
  SENT: { ar: 'تم الإرسال', en: 'Sent' },
  FAILED: { ar: 'فشل الإرسال', en: 'Failed' },
  CANCELLED: { ar: 'ملغى', en: 'Cancelled' },
  SKIPPED: { ar: 'متجاوز', en: 'Skipped' },
};

export const ROLE_LABELS: Record<string, { ar: string; en: string }> = {
  clinic_admin: { ar: 'مدير العيادة', en: 'Clinic Admin' },
  owner: { ar: 'مالك العيادة', en: 'Owner' },
  admin: { ar: 'مسؤول', en: 'Admin' },
  clinic_manager: { ar: 'مدير عيادة', en: 'Clinic Manager' },
  dentist: { ar: 'طبيب أسنان', en: 'Dentist' },
  assistant: { ar: 'مساعد طبيب', en: 'Dental Assistant' },
  receptionist: { ar: 'استقبال', en: 'Receptionist' },
  inventory_manager: { ar: 'أمين مخزن', en: 'Inventory Manager' },
  accountant: { ar: 'محاسب', en: 'Accountant' },
};

export const ENTITY_TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  patient: { ar: 'مريض', en: 'Patient' },
  appointment: { ar: 'موعد', en: 'Appointment' },
  encounter: { ar: 'زيارة سريرية', en: 'Encounter' },
  procedure_execution: { ar: 'إجراء تنفيذي', en: 'Procedure Execution' },
  procedureexecution: { ar: 'إجراء تنفيذي', en: 'Procedure Execution' },
  procedure_template: { ar: 'قالب إجراء', en: 'Procedure Template' },
  treatment_plan: { ar: 'خطة علاج', en: 'Treatment Plan' },
  treatment_plan_item: { ar: 'بند خطة علاج', en: 'Treatment Plan Item' },
  patient_invoice: { ar: 'فاتورة مريض', en: 'Patient Invoice' },
  invoice: { ar: 'فاتورة', en: 'Invoice' },
  payment: { ar: 'دفعة مالية', en: 'Payment' },
  expense: { ar: 'مصروف', en: 'Expense' },
  credit_note: { ar: 'إشعار دائن', en: 'Credit Note' },
  refund: { ar: 'استرداد نقدي', en: 'Cash Refund' },
  cash_account: { ar: 'صندوق نقدي', en: 'Cash Account' },
  cash_shift_closing: { ar: 'إغلاق وردية صندوق', en: 'Cash Shift Closing' },
  material: { ar: 'مادة مخزنية', en: 'Material' },
  lot: { ar: 'دفعة مخزنية', en: 'Stock Lot' },
  purchase_invoice: { ar: 'فاتورة شراء', en: 'Purchase Invoice' },
  goods_receipt: { ar: 'سند استلام بضاعة', en: 'Goods Receipt' },
  stock_movement: { ar: 'حركة مخزنية', en: 'Stock Movement' },
  clinic: { ar: 'العيادة', en: 'Clinic' },
  branch: { ar: 'فرع العيادة', en: 'Branch' },
  chair: { ar: 'كرسي علاج', en: 'Dental Chair' },
  staff: { ar: 'موظف', en: 'Staff Member' },
  user: { ar: 'مستخدم', en: 'User Account' },
  prescription: { ar: 'وصفة طبية', en: 'Prescription' },
  consent: { ar: 'موافقة خطية', en: 'Consent Form' },
  attachment: { ar: 'مرفق طبي', en: 'Attachment' },
  allergy: { ar: 'حساسية طبية', en: 'Allergy' },
  medical_history: { ar: 'تاريخ طبي', en: 'Medical History' },
  clinical_note: { ar: 'ملاحظة سريرية', en: 'Clinical Note' },
  odontogram: { ar: 'مخطط الأسنان', en: 'Odontogram' },
  tooth_finding: { ar: 'نتيجة فحص سن', en: 'Tooth Finding' },
  price_book_item: { ar: 'بند دفتر الأسعار', en: 'Price Book Item' },
  cost_estimate: { ar: 'تقدير تكلفة', en: 'Cost Estimate' },
  exchange_rate: { ar: 'سعر صرف', en: 'Exchange Rate' },
  notification_job: { ar: 'مهمة إشعار', en: 'Notification Job' },
  notification_preference: { ar: 'تفضيلات الإشعارات', en: 'Notification Preference' },
  database_backup: { ar: 'نسخة احتياطية', en: 'Database Backup' },
  report: { ar: 'تقرير', en: 'Report' },
  audit_log: { ar: 'سجل التدقيق', en: 'Audit Log' },
};

const TIMELINE_TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'الكل', en: 'All' },
  procedure: { ar: 'الإجراءات', en: 'Procedures' },
  appointment: { ar: 'المواعيد', en: 'Appointments' },
  note: { ar: 'الملاحظات', en: 'Notes' },
  prescription: { ar: 'الوصفات', en: 'Prescriptions' },
  attachment: { ar: 'المرفقات', en: 'Attachments' },
  invoice: { ar: 'الفواتير', en: 'Invoices' },
  payment: { ar: 'المدفوعات', en: 'Payments' },
};

export function formatStatusLabel(status: string | null | undefined, lang: Lang): string {
  if (!status) return '—';
  const entry = STATUS_LABELS[status] ?? STATUS_LABELS[status.toLowerCase()];
  if (entry) return entry[lang];
  return lang === 'ar' ? 'غير محدد' : status.replace(/_/g, ' ');
}

export function formatEntityTypeLabel(entityType: string | null | undefined, lang: Lang): string {
  if (!entityType) return '—';
  const key = entityType.trim().toLowerCase();
  const entry = ENTITY_TYPE_LABELS[key] ?? ENTITY_TYPE_LABELS[entityType];
  if (entry) return entry[lang];
  return lang === 'ar' ? 'سجل نظام' : entityType.replace(/_/g, ' ');
}

export function formatRoleLabel(role: string | null | undefined, lang: Lang): string {
  if (!role) return '—';
  const entry = ROLE_LABELS[role] ?? ROLE_LABELS[role.toLowerCase()];
  if (entry) return entry[lang];
  return lang === 'ar' ? 'مستخدم' : role.replace(/_/g, ' ');
}

export function formatTimelineTypeLabel(type: string, lang: Lang): string {
  const entry = TIMELINE_TYPE_LABELS[type];
  return entry ? entry[lang] : type;
}

function clampLongDecimalsInMessage(msg: string): string {
  // Normalize 3-4 decimal monetary literals (e.g. 33.3330 USD or $33.3330) to 2 decimal places
  return msg.replace(/(\d+)\.(\d{3,6})(?=\s*(?:USD|SYP|\$|%|\)|$|[^\d.]))/gi, (_m, intPart: string, fracPart: string) => {
    const num = Number(`${intPart}.${fracPart}`);
    if (!Number.isFinite(num)) return `${intPart}.${fracPart.slice(0, 2)}`;
    return num.toFixed(2);
  });
}

export function localizeApiError(rawError: string | null | undefined, lang: Lang): string {
  if (!rawError) return lang === 'ar' ? 'حدث خطأ غير متوقع.' : 'An unexpected error occurred.';
  const cleaned = clampLongDecimalsInMessage(stripInternalUuids(rawError).trim());
  if (lang === 'en') {
    return cleaned.replace(/(?:^|\s)[A-Z][A-Z0-9_]{2,}:\s*/g, ' ').trim();
  }

  const map: Array<[RegExp, string]> = [
    [/INSUFFICIENT_VALID_STOCK/i, 'المخزون الصالح غير كافٍ لإتمام الصرف (لا يمكن الخصم من دفعات منتهية الصلاحية).'],
    [/Insufficient stock/i, 'المخزون الصالح غير كافٍ لإتمام الصرف.'],
    [/expired lot/i, 'لا يمكن الخصم من دفعة منتهية الصلاحية.'],
    [/EXPIRED_LOT_BLOCKED/i, 'تم منع الصرف من دفعة منتهية الصلاحية.'],
    [/OVERPAYMENT|exceeds balance/i, 'قيمة الدفعة تتجاوز الرصيد المتبقي على الفاتورة.'],
    [/ALREADY_INVOICED/i, 'هذا الإجراء مفوتر مسبقاً ولا يمكن تكرار فوترته.'],
    [/IDEMPOTENCY_CONFLICT/i, 'تعارض في مفتاح منع التكرار: يرجى تحديث الصفحة والمحاولة مجدداً.'],
    [/Forbidden: Missing required permission/i, 'غير مصرح لك بتنفيذ هذا الإجراء أو عرض هذه البيانات.'],
    [/Unauthorized/i, 'انتهت الجلسة. يرجى تسجيل الدخول مجدداً.'],
    [/Network error|Failed to fetch/i, 'تعذر الاتصال بالخادم المحلي.'],
    [/CONFLICT|overlaps/i, 'يوجد تعارض في الموعد لنفس الطبيب أو الكرسي في هذا الوقت.'],
    [/INVALID_TOOTH_NUMBER/i, 'رقم السن غير صالح وفق ترقيم FDI (الأسنان الدائمة 11–48 أو اللبنية 51–85).'],
    [/INVALID_PHONE/i, 'رقم الهاتف غير صالح. استخدم أرقاماً ورمز + ومسافات فقط.'],
    [/NEGATIVE_AMOUNT/i, 'لا يُسمح بالقيم السالبة في المبالغ أو الأسعار.'],
    [/DUPLICATE_PATIENT/i, 'يوجد مريض مسجّل بنفس الاسم ورقم الهاتف.'],
    [/PAST_APPOINTMENT/i, 'وقت الموعد في الماضي. يرجى التأكيد إذا كنت ترغب في تسجيل موعد سابق.'],
    [/INVALID_PRICE/i, 'السعر المدخل غير صالح. يرجى إدخال قيمة رقمية غير سالبة.'],
    [/ACCOUNT_LOCKED/i, 'تم قفل الحساب مؤقتاً بسبب محاولات دخول متكررة خاطئة. حاول بعد قليل.'],
    [/FORBIDDEN_COST_ACCESS/i, 'غير مصرح لك بالوصول إلى دفتر الأسعار والتكاليف والهوامش الداخلية.'],
    [/DEMO_SESSION_REQUIRED/i, 'انتهت جلسة الوضع التجريبي. يرجى إعادة تشغيلها.'],
    [/DEMO_SESSION_EXPIRED/i, 'انتهت صلاحية جلسة الوضع التجريبي. يرجى إعادة فتحها.'],
    [/DEMO_TOKENS_DISABLED/i, 'تم تعطيل رموز الوضع التجريبي على هذا المسار.'],
    [/CLINIC_ALREADY_INITIALIZED/i, 'العيادة مُهيّأة مسبقاً. يرجى تسجيل الدخول أو استخدام بيئة اختبار الجودة المعزولة.'],
    [/CLINIC_NOT_INITIALIZED/i, 'لم يتم تأسيس العيادة المحلية بعد. يرجى إكمال الإعداد الأول.'],
    [/INVALID_BOM_ITEM/i, 'يرجى اختيار مادة صالحة وكمية موجبة لكل بند.'],
    [/QA_TEST_CLINIC_DISABLED/i, 'بيئة اختبار الجودة متاحة فقط في المعاينة المحلية.'],
    [/RATE_LIMIT_EXCEEDED/i, 'تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار قليلاً والمحاولة مجدداً.'],
    [/INVALID_BACKUP_FILENAME/i, 'اسم ملف النسخة الاحتياطية غير صالح.'],
    [/PATH_TRAVERSAL_BLOCKED/i, 'تم رفض المسار غير المسموح به لأسباب أمنية.'],
    [/BACKUP_NOT_FOUND/i, 'ملف النسخة الاحتياطية غير موجود.'],
    [/BACKUP_CHECKSUM_MISMATCH/i, 'فشل التحقق من بصمة SHA-256 للنسخة الاحتياطية.'],
    [/BACKUP_INTEGRITY_CHECK_FAILED/i, 'فشل فحص سلامة ملف النسخة الاحتياطية.'],
  ];

  // Preserve clear Arabic overpayment / invoice-cancel / validation messages with 2-decimal formatted numbers
  if (
    /(?:OVERPAYMENT|INVOICE_HAS_PAYMENTS|INVOICE_ALREADY_VOID|يتجاوز الرصيد المتبقي|يتجاوز المتبقي|يتجاوز المبلغ القابل للاسترداد|لا يمكن إلغاء الفاتورة|ملغاة مسبقاً)/i.test(
      cleaned,
    ) &&
    /[\u0600-\u06FF]/.test(cleaned)
  ) {
    return cleaned.replace(/^[A-Z][A-Z0-9_]{2,}:\s*/i, '').trim();
  }

  for (const [pattern, arText] of map) {
    if (pattern.test(cleaned)) {
      if (/^(?:INSUFFICIENT_VALID_STOCK|PAST_APPOINTMENT|DUPLICATE_PATIENT|INVALID_TOOTH_NUMBER|INVALID_PHONE|NEGATIVE_AMOUNT|INVALID_BOM_ITEM|QA_TEST_CLINIC_DISABLED):\s*/i.test(cleaned)) {
        const stripped = cleaned.replace(/^[A-Z][A-Z0-9_]{2,}:\s*/i, '').trim();
        if (stripped && /[\u0600-\u06FF]/.test(stripped)) return stripped;
      }
      return arText;
    }
  }
  // Always strip any remaining ALL_CAPS_CODE: prefix in Arabic mode
  const withoutCodePrefix = cleaned.replace(/(?:^|\s)[A-Z][A-Z0-9_]{2,}:\s*/g, ' ').trim();
  if (/^[A-Z0-9_]{3,}$/.test(withoutCodePrefix)) {
    return 'تعذر إتمام الطلب. يرجى التحقق من البيانات والمحاولة مجدداً.';
  }
  return withoutCodePrefix;
}

export const AUDIT_ACTION_LABELS: Record<string, { ar: string; en: string }> = {
  ALLERGY_RECORDED: { ar: 'تسجيل حساسية طبية', en: 'Allergy Recorded' },
  APPOINTMENT_BOOKED: { ar: 'حجز موعد جديد', en: 'Appointment Booked' },
  APPOINTMENT_STATUS_UPDATED: { ar: 'تحديث حالة موعد', en: 'Appointment Status Updated' },
  ATTACHMENT_DOWNLOADED: { ar: 'تنزيل مرفق طبي', en: 'Attachment Downloaded' },
  ATTACHMENT_UPLOADED: { ar: 'رفع مرفق طبي', en: 'Attachment Uploaded' },
  CASH_CLOSING_APPROVED: { ar: 'اعتماد إغلاق وردية صندوق', en: 'Cash Closing Approved' },
  CASH_CLOSING_SUBMITTED: { ar: 'تقديم إغلاق وردية صندوق', en: 'Cash Closing Submitted' },
  CASH_SHIFT_CLOSING_APPROVED: { ar: 'اعتماد إغلاق وردية صندوق', en: 'Cash Shift Closing Approved' },
  CASH_SHIFT_CLOSING_SUBMITTED: { ar: 'تقديم إغلاق وردية صندوق', en: 'Cash Shift Closing Submitted' },
  CHAIR_CREATED: { ar: 'إضافة كرسي علاج', en: 'Dental Chair Created' },
  CHART_PROCEDURE_RECORDED: { ar: 'تسجيل إجراء من مخطط الأسنان', en: 'Chart Procedure Recorded' },
  CLINICAL_NOTE_CREATED: { ar: 'إنشاء ملاحظة سريرية', en: 'Clinical Note Created' },
  CLINICAL_NOTE_UPDATED: { ar: 'تحديث ملاحظة سريرية', en: 'Clinical Note Updated' },
  CLINIC_INITIALIZED: { ar: 'تأسيس العيادة المحلية', en: 'Clinic Initialized' },
  CLINIC_LOCAL_RESET: { ar: 'إعادة ضبط البيانات المحلية', en: 'Clinic Local Reset' },
  CLINIC_SETTINGS_UPDATED: { ar: 'تحديث إعدادات العيادة', en: 'Clinic Settings Updated' },
  COST_ESTIMATE_SAVED: { ar: 'حفظ لقطة تكلفة تقديرية', en: 'Cost Estimate Snapshot Saved' },
  CREDIT_NOTE_ISSUED: { ar: 'إصدار إشعار دائن', en: 'Credit Note Issued' },
  DATABASE_BACKUP_CREATED: { ar: 'إنشاء نسخة احتياطية لقاعدة البيانات', en: 'Database Backup Created' },
  DEMO_EXECUTION_APPROVED: { ar: 'اعتماد إجراء تجريبي وخصم FEFO', en: 'Demo Execution Approved (FEFO)' },
  DEMO_PATIENT_CREATED: { ar: 'إنشاء مريض تجريبي', en: 'Demo Patient Created' },
  DEMO_SANDBOX_INITIALIZED: { ar: 'تهيئة البيئة التجريبية المعزولة', en: 'Demo Sandbox Initialized' },
  EXCHANGE_RATE_UPDATED: { ar: 'تحديث سعر الصرف', en: 'Exchange Rate Updated' },
  EXPENSE_RECORDED: { ar: 'قيد مصروف', en: 'Expense Recorded' },
  EXPORT_CSV: { ar: 'تصدير تقرير CSV', en: 'CSV Report Exported' },
  GOODS_RECEIPT_APPROVED: { ar: 'اعتماد استلام بضاعة مخزنية', en: 'Goods Receipt Approved' },
  INVOICE_CANCELLED: { ar: 'إلغاء فاتورة مريض', en: 'Patient Invoice Cancelled' },
  INVOICE_CREATED: { ar: 'إصدار فاتورة مريض', en: 'Patient Invoice Issued' },
  INVOICE_ISSUED: { ar: 'إصدار فاتورة مريض', en: 'Patient Invoice Issued' },
  INVOICE_VOIDED: { ar: 'إلغاء فاتورة مريض', en: 'Patient Invoice Voided' },
  LOGIN_SUCCESS: { ar: 'تسجيل دخول ناجح', en: 'Successful Sign-In' },
  MEDICAL_HISTORY_CREATED: { ar: 'إنشاء التاريخ الطبي للمريض', en: 'Medical History Created' },
  MEDICAL_HISTORY_UPDATED: { ar: 'تحديث التاريخ الطبي للمريض', en: 'Medical History Updated' },
  MEDICAL_HISTORY_VERSIONED: { ar: 'توثيق إصدار للتاريخ الطبي', en: 'Medical History Versioned' },
  MULTI_CURRENCY_PAYMENT_RECORDED: { ar: 'تسجيل دفعة متعددة العملات', en: 'Multi-Currency Payment Recorded' },
  NOTIFICATION_JOB_RETRIED: { ar: 'إعادة محاولة إرسال إشعار', en: 'Notification Job Retried' },
  NOTIFICATION_PREFERENCE_UPDATED: { ar: 'تحديث تفضيلات الإشعارات', en: 'Notification Preferences Updated' },
  ODONTOGRAM_TOOTH_UPDATED: { ar: 'تحديث حالة سن في المخطط', en: 'Odontogram Tooth Updated' },
  PATIENT_ARCHIVED: { ar: 'أرشفة ملف مريض', en: 'Patient Archived' },
  PATIENT_CREATED: { ar: 'إضافة مريض جديد', en: 'Patient Created' },
  PATIENT_FILE_VIEWED: { ar: 'استعراض ملف مريض', en: 'Patient File Viewed' },
  PATIENTS_CSV_IMPORTED: { ar: 'استيراد قائمة مرضى CSV', en: 'Patients CSV Imported' },
  PATIENT_VIEWED: { ar: 'عرض بيانات مريض', en: 'Patient Viewed' },
  PAYMENT_RECORDED: { ar: 'تسجيل دفعة مالية', en: 'Payment Recorded' },
  PRESCRIPTION_ISSUED: { ar: 'إصدار وصفة طبية', en: 'Prescription Issued' },
  PRICE_BOOK_IMPORTED: { ar: 'استيراد جماعي لدفتر الأسعار', en: 'Price Book Imported' },
  PRICE_BOOK_ITEM_CREATED: { ar: 'إضافة بند لدفتر الأسعار', en: 'Price Book Item Created' },
  PRICE_BOOK_ITEM_UPDATED: { ar: 'تحديث سعر في دفتر الأسعار', en: 'Price Book Item Updated' },
  EXECUTION_APPROVED: { ar: 'اعتماد تنفيذ سريري وخصم FEFO', en: 'Execution Approved (FEFO)' },
  EXECUTION_REVERSED: { ar: 'عكس تنفيذ سريري', en: 'Execution Reversed' },
  PROCEDURE_EXECUTION_APPROVED: { ar: 'اعتماد تنفيذ سريري وخصم FEFO', en: 'Procedure Execution Approved (FEFO)' },
  PROCEDURE_EXECUTION_REVERSED: { ar: 'عكس تنفيذ سريري واسترجاع المخزون', en: 'Procedure Execution Reversed' },
  PROCEDURE_TEMPLATE_CREATED: { ar: 'إنشاء قالب إجراء سريري', en: 'Procedure Template Created' },
  PURCHASE_INVOICE_CREATED: { ar: 'تسجيل فاتورة شراء مخزنية', en: 'Purchase Invoice Created' },
  QA_TEST_CLINIC_RESET: { ar: 'تهيئة/إعادة ضبط عيادة اختبار الجودة', en: 'QA Test Clinic Reset' },
  REFUND_ISSUED: { ar: 'استرداد نقدي للمريض', en: 'Cash Refund Issued' },
  REFUND_PROCESSED: { ar: 'تنفيذ استرداد نقدي للمريض', en: 'Cash Refund Processed' },
  REPORT_EXPORTED: { ar: 'تصدير تقرير تحليلي', en: 'Report Exported' },
  SAMPLE_DATA_PURGED: { ar: 'حذف البيانات النموذجية فقط', en: 'Sample Data Purged' },
  SAMPLE_DATA_SEEDED: { ar: 'تحميل بيانات نموذجية تجريبية', en: 'Sample Data Seeded' },
  STAFF_CREATED: { ar: 'إضافة عضو فريق جديد', en: 'Staff Member Created' },
  STAFF_DISABLED: { ar: 'تعطيل حساب موظف', en: 'Staff Account Disabled' },
  STAFF_ENABLED: { ar: 'تفعيل حساب موظف', en: 'Staff Account Enabled' },
  STOCK_PARTIAL_RETURN: { ar: 'إرجاع جزئي للمخزون', en: 'Partial Stock Return' },
  TEMPLATE_BOM_UPDATED: { ar: 'تحديث مواد قالب الإجراء', en: 'Procedure Template BOM Updated' },
  TEST_CHAIN_CHECK: { ar: 'فحص سلسلة التدقيق الرقمي', en: 'Audit Chain Check' },
};

export function formatAuditActionLabel(action: string, lang: Lang): string {
  const entry = AUDIT_ACTION_LABELS[action];
  if (entry) return entry[lang];
  return lang === 'ar' ? 'عملية نظام موثّقة' : action.replace(/_/g, ' ');
}

export function formatAuditId(
  id: string | null | undefined,
  chainSeq?: number | null,
  isDemo = false,
): string {
  if (typeof chainSeq === 'number' && Number.isFinite(chainSeq) && chainSeq > 0) {
    return `${isDemo ? 'DEMO-' : ''}AUD-${String(chainSeq).padStart(4, '0')}`;
  }
  if (!id) return isDemo ? 'DEMO-AUD-0000' : 'AUD-0000';
  if (/^demo-aud-\d+$/i.test(id)) {
    const num = id.replace(/^demo-aud-/i, '');
    return `DEMO-AUD-${num.padStart(4, '0')}`;
  }
  // Stable deterministic short hash from ID (never raw UUID)
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const code = (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
  return `${isDemo ? 'DEMO-' : ''}AUD-${code}`;
}

export function formatAuditActor(
  log: Pick<AuditLog, 'actorEmail' | 'actorName' | 'actorNameAr' | 'actorRole' | 'isDemo'>,
  lang: Lang,
  staff: StaffUser[] = [],
): string {
  const matched = staff.find(
    (s) => s.email.toLowerCase() === (log.actorEmail || '').toLowerCase(),
  );
  const name =
    lang === 'ar'
      ? log.actorNameAr || matched?.fullNameAr || log.actorName || matched?.fullName || log.actorEmail
      : log.actorName || matched?.fullName || log.actorNameAr || matched?.fullNameAr || log.actorEmail;
  const roleKey = log.actorRole || matched?.role || '';
  const roleLabel = roleKey ? formatRoleLabel(roleKey, lang) : '';
  const demoTag =
    log.isDemo || (log.actorEmail || '').endsWith('@sandbox.local')
      ? lang === 'ar'
        ? 'تجريبي'
        : 'Demo'
      : '';

  const parts = [name || (lang === 'ar' ? 'النظام' : 'System')];
  if (roleLabel) parts.push(`(${roleLabel})`);
  if (demoTag) parts.push(lang === 'ar' ? `[${demoTag}]` : `[${demoTag}]`);
  return parts.join(' ');
}

export function formatEntityRef(entityId: string | null | undefined, lang: Lang): string {
  if (!entityId) return '—';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entityId)) {
    return lang === 'ar' ? 'سجل مرتبط' : 'Linked Record';
  }
  return entityId;
}

// Explicit clinic timezone formatting (never silently UTC)
export function formatClinicDateTime(
  iso: string | Date | null | undefined,
  lang: Lang,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!iso) return '—';
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const stamp = `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
    const tzLabel =
      timeZone === 'Asia/Kuwait'
        ? lang === 'ar'
          ? 'توقيت الكويت (UTC+3)'
          : 'Asia/Kuwait (UTC+3)'
        : timeZone;
    return `${stamp} · ${tzLabel}`;
  } catch {
    return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}

export function formatLocalDate(
  iso: string | Date | null | undefined,
  _lang: Lang,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!iso) return '—';
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}

export function formatLocalTime(
  iso: string | Date | null | undefined,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  if (!iso) return '—';
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
}

export function formatLocalDateTime(
  iso: string | Date | null | undefined,
  lang: Lang,
  timeZone = DEFAULT_CLINIC_TIMEZONE,
): string {
  return formatClinicDateTime(iso, lang, timeZone);
}

// Unified clinic currency formatting helper (always 2 decimals for USD/standard currencies)
export function formatClinicMoney(
  amount: string | number | null | undefined,
  currencyCode?: string | null,
  fallbackCurrency = 'USD',
): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const code = (currencyCode || fallbackCurrency || 'USD').toUpperCase();
  try {
    if (code === 'SYP') {
      return `${formatDecimalString(amount, 0, true)} ل.س`;
    }
    if (code === 'USD') {
      return `$${formatDecimalString(amount, 2, true)}`;
    }
    return `${formatDecimalString(amount, 2, true)} ${code}`;
  } catch {
    return `${String(amount)} ${code}`;
  }
}

export function formatIncompleteReason(reason: string | null | undefined, lang: Lang): string {
  if (!reason) return '';
  if (lang === 'en') return reason;
  return reason
    .replace(/Missing dentist hourly rate for labor cost/gi, 'أجر الساعة للطبيب غير محدد لتكلفة العمالة')
    .replace(/Missing FX rate snapshot/gi, 'لقطة سعر الصرف مفقودة')
    .replace(/Missing lot unit cost/gi, 'تكلفة وحدة الدفعة مفقودة')
    .replace(/Missing rate/gi, 'سعر مفقود');
}

