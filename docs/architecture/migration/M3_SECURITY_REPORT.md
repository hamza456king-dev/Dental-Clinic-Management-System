# Dental Clinic OS — M3 Database Security & Environment Reconciliation Report

> **الحالة الإجمالية (Overall Gate Status): `FAIL / HALTED AT PHASE 0 — CRITICAL ENVIRONMENT GATE TRIGGERED`**
>
> لم يتم تنفيذ أي تعديل على قاعدة البيانات أو ملفات الاتصال أو المخطط أو الأدوار أو سياسات RLS، ولم يتم الاتصال بقاعدة بيانات Cloud SQL أو Production أثناء هذا الفحص، التزاماً حرفياً ببوابة البيئة الحرجة في **PHASE 0**.

---

## 1. Environment Identity

| العنصر | البيئة المذكورة في توجيه M3 | البيئة الفعلية المكتشفة في `/app/applet` | حالة التطابق |
|---|---|---|---|
| **المسار (Workspace)** | مشروع FastAPI / Alembic (`dental_clinic_os_dev`) | `/app/applet` (Google AI Studio React/Express Applet) | غير مطابق |
| **Git Repository / Branch / Commit** | مستودع Git مهيّأ | لا يوجد مجلد `.git` (`fatal: not a git repository`) | غير مطابق / غير متوفر |
| **Backend Stack** | Python + FastAPI + SQLAlchemy | Node.js + Express `4.21.2` + TypeScript (`server.ts`, `tsx`) | غير مطابق |
| **Frontend Stack** | Next.js + React + TypeScript | Vite `8.3.0` + React `19.0.1` + Tailwind CSS `4.3.3` | غير مطابق |
| **ORM / Migrations** | Alembic (`V001_m1_schema.py`, `V002_m2_constraints.py`) | Drizzle ORM `0.45.4` + Drizzle Kit `0.31.11` (لا يوجد مجلد `drizzle/` ولا `alembic.ini`) | غير مطابق |
| **Authentication** | مصادقة محلية/مخصصة مذكورة في M1/M2 | Firebase Authentication (`firebase` `13.5.1` + `firebase-admin` `14.7.0`) | غير مطابق |
| **Database Target** | PostgreSQL `18.6` محلي على `127.0.0.1:55432` باسم `dental_clinic_os_dev` | اتصال Unix Socket غير محلي (`isLoopback: false`, `isUnixSocket: true`) عبر متغيرات `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | غير مطابق |
| **Local PostgreSQL (`55432` / `5432`)** | يعمل محلياً على `127.0.0.1:55432` | لا يوجد خادم PostgreSQL محلي يستمع على `5432` أو `55432`، وأداة `psql` غير مثبّتة | غير متوفر |
| **عدد الجداول (Schema)** | `151` جدولاً | `61` تعريف `pgTable` في `src/db/schema.ts` | غير مطابق |
| **عدد Enums** | `50` Enum | `0` تعريف `pgEnum` في `src/db/schema.ts` (الحالات مخزّنة كنصوص `text`) | غير مطابق |
| **العلاقات (FKs)** | `1,104` FK | `186` تعريف `.references()` في `src/db/schema.ts` | غير مطابق |
| **القيود الفريدة (UNIQUE)** | `131` UNIQUE | `15` تعريف `.unique()` / `uniqueIndex()` في `src/db/schema.ts` | غير مطابق |
| **قيود CHECK** | `111` CHECK | `0` تعريف `check()` في `src/db/schema.ts` (يوجد ملف مرجعي غير منفّذ في `docs/architecture/schema.sql`) | غير مطابق |
| **PostgreSQL RLS** | سياسات RLS وFORCE RLS | `0` سياسات أو مراجع `enableRLS` / `pgPolicy` / `SET LOCAL` / `app.clinic_id` | غير موجود |
| **Alembic Current / History** | M1 (`V001`)، M2 (`V002`) | غير متوفر (لا توجد ملفات Alembic ولا Python) | غير متوفر |
| **حالة PostgreSQL Catalog الحية** | `current_database()`, `current_user`, `inet_server_addr`, `port` | **`NOT TESTED`** — تم حظر الاتصال بـCloud SQL/Production أثناء Phase 0 حسب التوجيه | غير مفحوص عمداً |

### الأدلة المباشرة من ملفات المشروع
- `package.json`: يعرّف مشروع Node/Express/Vite/React/Drizzle/Firebase فقط.
- `server.ts`: خادم Express على المنفذ `3000` يحمّل مسارات `/api/v1` وVite middleware.
- `src/db/index.ts`: ينشئ `pg.Pool` عبر `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` بدون تعيين `app.clinic_id` أو `SET LOCAL`.
- `src/db/drizzle.config.ts`: يضبط Drizzle لـ`./src/db/schema.ts` مع `ssl: false` ويعتمد على `SQL_ADMIN_USER`/`SQL_ADMIN_PASSWORD` (غير مضبوطين في البيئة الحالية: `hasAdminUser: false`).
- `src/lib/firebase-admin.ts` و`firebase-applet-config.json` و`src/middleware/auth.ts`: المصادقة تتم حصرياً عبر Firebase ID Tokens.
- الملفات المرجعية غير المرتبطة بالخادم الفعلي:
  - `docs/architecture/ERD.dbml` (`36` جدول `Table` فقط، `0` أسطر `Ref:`).
  - `docs/architecture/schema.sql` (ملف مرجعي DDL يحتوي `CREATE EXTENSION "btree_gist"` وبعض قيود `CHECK`؛ غير منفّذ عبر Drizzle).
  - `public/assets/aistudio/schema_1ddcc088.sql` (`28` جدول `CREATE TABLE`، `0` سياسات RLS).
  - `public/assets/aistudio/README_3bf92ec1.md`, `main_68e30c84.py`, `test_engine_1b2c3a0c.py` (مرفقات FastAPI سابقة غير مشغّلة).
- **المفقودات غير الموجودة في مساحة العمل:** `V001_m1_schema.py`, `V002_m2_constraints.py`, `Dental_Clinic_OS_ERD_v1.1.dbml`, `OPEN_DECISIONS.md`, `POSTGRESQL_IMPLEMENTATION_SPEC_v1.0.md`, `alembic.ini`, `requirements*.txt`, `pyproject.toml`.

> **ملحوظة حول الأسرار:** لم تُطبع أي قيمة لأي متغير بيئة أو كلمة مرور أو سلسلة اتصال أو رمز مصادقة. تم التحقق من أسماء المتغيرات والقيم المنطقية فقط (`isLoopback`, `isUnixSocket`, `hasAdminUser`).

---

## 2. Database Security Posture (Static Code Review Only)

نظراً لأن الاتصال بقاعدة البيانات محظور في Phase 0، يعكس هذا التقييم الحالة **المثبتة ساكناً في الكود** فقط:

- **ما هو متوفر حالياً في طبقة التطبيق:**
  - التحقق من هوية المستخدم يتم على الخادم عبر Firebase Admin (`verifyIdToken`) مع رفض رموز `demo_` صراحةً برمز `403 DEMO_TOKEN_FORBIDDEN_ON_PRODUCTION` في `src/middleware/auth.ts`.
  - ربط المستخدمين غير المعيّنين يُرفض بـ`403 FORBIDDEN_UNINVITED_USER`، والحسابات المعطّلة (`!isActive`) تُرفض بـ`403`.
  - توجد حماية من تكرار الطلبات (`idempotencyKeys`) وأقفال صفّية (`FOR UPDATE`) في المسارات الحرجة (`clinical.ts`, `financeInventory.ts`, `services/costing.ts`) — إجمالي `45` موضع معاملات/أقفال/تحديد معدل.
  - يوجد محدّد معدل طلبات (`createRateLimiter`) في `src/middleware/rateLimit.ts` مستخدم على `setup.ts` و`demo.ts`.
  - لم يُعثر على `dangerouslySetInnerHTML` أو `innerHTML` أو `eval(` أو `new Function` في `src/` أو `server.ts`.
  - استخدام `sql.raw()` محصور في جدولين/أمرَين ثابتين غير قابلين لحقن مدخلات المستخدم (`src/db/reset-for-production.ts` و`src/tests/verify-db-integration.ts`).

- **الفجوات الأمنية المؤكدة ساكناً (لم تُعالج بسبب إيقاف M3):**
  1. **غياب كامل لـPostgreSQL RLS و`FORCE ROW LEVEL SECURITY`:** العزل بين العيادات يعتمد حالياً على طبقة التطبيق (`where(eq(..., clinicId))`) فقط؛ لا يوجد دفاع مستقل في قاعدة البيانات.
  2. **غياب قيود `CHECK` و`pgEnum` في `src/db/schema.ts`:** التحقق من القيم الموجبة/غير السالبة والحالات يتم في التطبيق فقط، والملف المرجعي `docs/architecture/schema.sql` غير مربوط بأمر Migration.
  3. **غياب سلسلة التجزئة للتدقيق (`Hash Chain`):** لا توجد أعمدة `payload_hash`, `clinic_chain_seq`, `prev_clinic_hash`, `clinic_entry_hash`, `global_chain_seq`, `prev_global_hash`, `global_entry_hash` في `src/db/schema.ts`.
  4. **غياب جدول `service_identities` و`revenue_recognitions`** في المخطط الفعلي (`61` جدولاً مقابل `151` في المرجع التاريخي).
  5. **إعداد `ssl: false`** في `src/db/drizzle.config.ts` (يجب مراجعته للاتصالات الشبكية في الإنتاج؛ اتصال وقت التشغيل يتم عبر Unix socket بدون ضبط `ssl` صريح في `src/db/index.ts`).
  6. **محدّد المعدل في الذاكرة المحلية (`Map`)**: لا يشارك الحالة بين عدة نسخ خادم ولا يوجد `helmet`/رؤوس أمنية صريحة (`Content-Security-Policy`, `Strict-Transport-Security`) أو تقييد CORS صريح في `server.ts`.
  7. **تدقيق التبعيات (`bun audit`):** نتيجة قراءة فقط أظهرت ثغرة متوسطة واحدة (`GHSA-67mh-4wv8-2f99`) في حزمة `esbuild@0.18.20` (عبر `drizzle-kit > esbuild`, `tsx > esbuild`, `vite > esbuild`) تتعلق بخادم التطوير فقط.

---

## 3. PostgreSQL Roles Matrix

| الدور المطلوب في M3 | الحالة الفعلية | الملاحظات |
|---|---|---|
| `Database Object Owner` (`NOLOGIN`, `NOBYPASSRLS`) | **`NOT TESTED`** | لم يتم الاتصال بقاعدة البيانات لفحص `pg_roles` أو `tableowner`. |
| `Migration Role` | **`NOT TESTED`** | متغير `SQL_ADMIN_USER` غير مضبوط في البيئة الحالية (`hasAdminUser: false`). |
| `Application Runtime Role` | **`NOT TESTED`** | التطبيق يتصل عبر `SQL_USER` واحد مشترك في `src/db/index.ts`؛ صلاحياته الفعلية غير مفحوصة لاحترام حظر الاتصال. |
| `Read-only / Reporting Role` | **`NOT TESTED`** | غير معرّف في الكود المحلي. |
| `Service Roles` | **`NOT TESTED`** | غير معرّفة في الكود المحلي. |

---

## 4. Table-by-Table RLS Matrix (61 Tables in `src/db/schema.ts`)

التصنيف مبني حصرياً على وجود عمود `clinic_id` في تعريف `src/db/schema.ts`. حالة RLS الفعلية داخل PostgreSQL هي `NOT TESTED` (مع تأكيد عدم وجود أي تعريف RLS في الكود المصدري).

| # | اسم الجدول | التصنيف المقترح | `clinic_id` | تعريف RLS في الكود | حالة RLS الحية |
|---:|---|---|:---:|:---:|:---:|
| 1 | `clinics` | Tenant Root | Root (`id`) | لا يوجد | `NOT TESTED` |
| 2 | `branches` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 3 | `chairs` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 4 | `working_hours` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 5 | `roles` | Global Reference / Security | لا | لا يوجد | `NOT TESTED` |
| 6 | `permissions` | Global Reference / Security | لا | لا يوجد | `NOT TESTED` |
| 7 | `role_permissions` | Global Reference / Security | لا | لا يوجد | `NOT TESTED` |
| 8 | `users` | User Identity / Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 9 | `user_roles` | Security/Permission | نعم | لا يوجد | `NOT TESTED` |
| 10 | `audit_logs` | Audit (Append-Only Target) | نعم | لا يوجد | `NOT TESTED` |
| 11 | `idempotency_keys` | Clinic-Owned / Infra | نعم | لا يوجد | `NOT TESTED` |
| 12 | `patients` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 13 | `medical_histories` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 14 | `allergies` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 15 | `patient_medications` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 16 | `consents` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 17 | `attachments` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 18 | `appointments` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 19 | `appointment_status_history` | Clinic-Owned / Audit | نعم | لا يوجد | `NOT TESTED` |
| 20 | `encounters` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 21 | `clinical_notes` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 22 | `clinical_note_versions` | Clinic-Owned (PHI / Append-Only) | نعم | لا يوجد | `NOT TESTED` |
| 23 | `diagnoses` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 24 | `vital_signs` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 25 | `odontograms` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 26 | `tooth_findings` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 27 | `procedure_templates` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 28 | `procedure_template_versions` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 29 | `treatment_plans` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 30 | `treatment_plan_items` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 31 | `procedure_executions` | Clinic-Owned (Clinical/Financial) | نعم | لا يوجد | `NOT TESTED` |
| 32 | `execution_staff_times` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 33 | `external_service_cases` | Clinic-Owned (Lab) | نعم | لا يوجد | `NOT TESTED` |
| 34 | `materials` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 35 | `stock_locations` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 36 | `suppliers` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 37 | `purchase_invoices` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 38 | `purchase_invoice_lines` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 39 | `goods_receipts` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 40 | `lots` | Clinic-Owned (Inventory) | نعم | لا يوجد | `NOT TESTED` |
| 41 | `stock_movements` | Clinic-Owned (Append-Only Source of Truth) | نعم | لا يوجد | `NOT TESTED` |
| 42 | `stock_reservations` | Clinic-Owned (Inventory) | نعم | لا يوجد | `NOT TESTED` |
| 43 | `material_consumptions` | Clinic-Owned (Inventory) | نعم | لا يوجد | `NOT TESTED` |
| 44 | `currencies` | Global Reference | لا | لا يوجد | `NOT TESTED` |
| 45 | `exchange_rates` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 46 | `fx_rate_snapshots` | Clinic-Owned (Financial / Immutable) | نعم | لا يوجد | `NOT TESTED` |
| 47 | `patient_invoices` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 48 | `invoice_lines` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 49 | `credit_notes` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 50 | `cash_accounts` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 51 | `payments` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 52 | `refunds` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 53 | `expenses` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 54 | `cash_ledger_entries` | Clinic-Owned (Financial / Append-Only) | نعم | لا يوجد | `NOT TESTED` |
| 55 | `overhead_policies` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 56 | `cash_shift_closings` | Clinic-Owned (Financial) | نعم | لا يوجد | `NOT TESTED` |
| 57 | `cost_snapshots` | Clinic-Owned (Derived / Immutable) | نعم | لا يوجد | `NOT TESTED` |
| 58 | `notification_templates` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 59 | `patient_notification_preferences` | Clinic-Owned (PHI) | نعم | لا يوجد | `NOT TESTED` |
| 60 | `notification_jobs` | Clinic-Owned | نعم | لا يوجد | `NOT TESTED` |
| 61 | `notification_delivery_logs` | Clinic-Owned / Audit | نعم | لا يوجد | `NOT TESTED` |

> **الجداول المذكورة في توجيه M3 وغير الموجودة في `src/db/schema.ts`:** 90 جدولاً إضافياً (منها `service_identities`, `revenue_recognitions`, ومجموعة جداول التعقيم والمحاسبة والـHash Chain من نموذج الـ151 جدولاً).

---

## 5. Policies and Permissions

- **`GRANT` / `REVOKE` على PostgreSQL:** `NOT TESTED` — لم يُنفّذ أي استعلام على قاعدة البيانات الحية.
- **صلاحيات التطبيق (RBAC):** مفروضة في `src/middleware/auth.ts` عبر 5 أدوار (`clinic_admin`, `dentist`, `receptionist`, `inventory_manager`, `accountant`) و16 صلاحية (`clinic:manage` .. `audit:view`).
- **فجوة حد الثقة:** لا توجد سياسات صفّية في PostgreSQL كخط دفاع ثانٍ.

---

## 6. Composite Tenant Isolation

- **في الكود الحالي:** معظم الاستعلامات في `src/routes/*.ts` تطبّق فلترة `clinicId` يدوياً من `req.clinicId`.
- **قيود FK المركّبة (`(clinic_id, id)`):** غير مطبّقة في `src/db/schema.ts` (المرجعيات تستخدم `id` المفرد).
- **اختبارات منع التسرّب عبر DB RLS:** `NOT TESTED` بسبب توقّف Phase 0.

---

## 7. Authentication and Transport Configuration

- **التطوير المحلي (`127.0.0.1:55432` / `pg_hba.conf` / `SCRAM-SHA-256`):** `NOT TESTED` — لا يوجد خادم PostgreSQL محلي في هذه الحاوية.
- **الإنتاج / Cloud SQL (`sslmode=verify-full`):** `NOT TESTED` — لم يتم الاتصال بـCloud SQL؛ ويُلاحظ وجود `ssl: false` صريحاً في `src/db/drizzle.config.ts`.
- **المصادقة الفعلية للتطبيق:** Firebase Auth (وليست مصادقة PG/JWT الخاصة ببيئة FastAPI).

---

## 8. SECURITY DEFINER Review

- لم يُعثر على أي دالة `SECURITY DEFINER` داخل `src/` أو `docs/` (تحقق ساكن).
- مراجعة دوال `pg_proc` الفعلية داخل PostgreSQL: **`NOT TESTED`** (لم يتم الاتصال بقاعدة البيانات).

---

## 9. Audit Protection

- جدول `audit_logs` موجود في `src/db/schema.ts`، لكنه **لا يحتوي** أعمدة سلسلة التجزئة (`payload_hash`, `clinic_chain_seq`, `prev_clinic_hash`, `clinic_entry_hash`, `global_chain_seq`, `prev_global_hash`, `global_entry_hash`).
- لم يتم التحقق من منع `UPDATE`/`DELETE` على مستوى دور التطبيق في PostgreSQL (`NOT TESTED`).
- حد الثقة: حتى مع إضافة Hash Chain لاحقاً، لا يمنع مسؤول قاعدة بيانات متميز من العبث إلا بوجود نسخة تدقيق خارجية غير قابلة للتعديل (WORM / Append-only external sink).

---

## 10. Backup and Restore Results

- **`NOT TESTED`:** لم يُنفّذ `pg_dump` أو Backup مشفّر أو اختبار استعادة، لأن قاعدة `dental_clinic_os_dev` غير موجودة محلياً وأداة `psql`/`pg_dump` غير مثبّتة، والاتصال بـCloud SQL محظور في Phase 0.
- أهداف RPO (`≤ 1h`) وRTO (`≤ 4h`) تبقى **غير مختبرة** حالياً.

---

## 11. Concurrency Tests

- **اختبارات PostgreSQL المتزامنة المطلوبة في Phase 9 (حجز Lot، استهلاك مزدوج، تخصيص دفعة مزدوج، إصدار فاتورة مزدوج، ترحيل قيد مزدوج، تعارض موعد/كرسي، Refund متزامن، Reset تجريبي متزامن):** **`NOT TESTED`** على بيئة الـ151 جدولاً.
- **المثبت مسبقاً في هذه المساحة:** اختبارات الوحدة و`verify-archive-and-demo.ts` فقط (تغطّي عزل Demo، رفض `demo_` بـ`403`، وحسابات الأرشيف/الرياضيات العشرية).
- **ملاحظة:** قيود المنع الهندسي لتداخل المواعيد (`EXCLUDE USING gist`) تتطلب `btree_gist` غير المفعّلة في `src/db/schema.ts`.

---

## 12. Security Test Results & Acceptance Gates (Phase 13)

| # | بوابة القبول (Acceptance Gate) | الحالة | الدليل / السبب |
|---:|---|---|---|
| 1 | تطابق قاعدة البيانات المستهدفة والمشروع | **`FAIL`** | `Express + Drizzle + 61 tables + Firebase` بدلاً من `FastAPI + Alembic + PG 18.6 (127.0.0.1:55432) + 151 tables`. |
| 2 | كل الجداول التشغيلية مصنّفة | **`PASS WITH CONDITIONS`** | صُنّفت جميع الجداول الـ61 الموجودة في `src/db/schema.ts`؛ الـ90 جدولاً المرجعية غير موجودة. |
| 3 | لا توجد جداول حساسة بلا سياسة عزل | **`FAIL`** | `0` سياسات RLS معرّفة في `src/db/schema.ts`. |
| 4 | `app_runtime` ليس مالكاً للجداول | **`NOT TESTED`** | لم يتم الاتصال بقاعدة البيانات. |
| 5 | `app_runtime` ليس `SUPERUSER` | **`NOT TESTED`** | لم يتم الاتصال بقاعدة البيانات. |
| 6 | `app_runtime` لا يمتلك `BYPASSRLS` | **`NOT TESTED`** | لم يتم الاتصال بقاعدة البيانات. |
| 7 | RLS وFORCE RLS مفعّلان حيث يلزم | **`FAIL`** | غير موجودة في الكود (`0` مراجع). |
| 8 | غياب Clinic Context يؤدي إلى رفض الوصول | **`FAIL`** | لا يوجد `SET LOCAL app.clinic_id` في `src/db/index.ts`. |
| 9 | اختبارات Cross-clinic ناجحة على PostgreSQL RLS | **`NOT TESTED`** | متوقفة حتى تحديد مصدر الحقيقة. |
| 10 | لا توجد صلاحيات `CREATE` غير ضرورية | **`NOT TESTED`** | لم يتم الاتصال بقاعدة البيانات. |
| 11 | لا توجد أسرار داخل Git | **`PASS WITH CONDITIONS`** | لا يوجد مستودع `.git` أصلاً؛ فحص الملفات لم يطبع أو يكشف أسراراً. |
| 12 | لا توجد وظائف `SECURITY DEFINER` غير مراجعة | **`NOT TESTED`** | لا يوجد تعريف في الكود؛ `pg_proc` غير مفحوصة. |
| 13 | السجلات المالية والسريرية الحساسة محمية | **`FAIL`** | لا توجد قيود `CHECK` أو `pgEnum` أو حماية Append-only في `src/db/schema.ts`. |
| 14 | Audit Integrity مختبرة | **`FAIL`** | لا توجد أعمدة Hash Chain في `audit_logs`. |
| 15 | الاتصالات المحلية والشبكية آمنة وفق بيئتها | **`NOT TESTED`** | `pg_hba.conf`/`SCRAM`/TLS غير مفحوصة؛ `drizzle.config.ts` يستخدم `ssl: false`. |
| 16 | النسخ الاحتياطية مشفّرة وقابلة للاستعادة | **`NOT TESTED`** | لم يتم أخذ أو استعادة Backup. |
| 17 | اختبارات التزامن المطلوبة منفّذة | **`NOT TESTED`** | غير منفّذة على قاعدة PostgreSQL الحقيقية بعد. |
| 18 | لا توجد Critical Security Findings مفتوحة | **`FAIL`** | تعارض البيئة، غياب RLS وHash Chain وقيود DB `CHECK`. |
| 19 | لا توجد High Findings دون علاج أو قبول مخاطر | **`FAIL`** | غياب فصل الأدوار، غياب `btree_gist` لمنع تداخل المواعيد، `ssl: false` في `drizzle.config.ts`. |
| 20 | جميع النتائج مثبتة بأدلة PostgreSQL الفعلية | **`FAIL`** | لم يتم الاتصال بقاعدة البيانات احتراماً لقاعدة Phase 0. |

> **لم يتم إنشاء أي درجة أمان رقمية (Security Score)** التزاماً بالتوجيه.

---

## 13. Open Risks

- **CRITICAL-01 (Environment Divergence):** تنفيذ أي Migration أو سياسة RLS للـ151 جدولاً داخل هذه المساحة سيضر ببنية Drizzle ذات الـ61 جدولاً أو يفشل كلياً.
- **CRITICAL-02 (No DB-Level Multi-Tenant RLS):** العزل بين العيادات يعتمد حالياً على استعلامات التطبيق فقط؛ أي خلل أو نسيان لشرط `clinicId` أو اختراق للخادم يشكّل خطر تسرب بين العيادات.
- **HIGH-01 (No Append-Only / Audit Hash Chain):** سجل `audit_logs` و`stock_movements` والقيود المالية تفتقر إلى حماية DB-level لمنع التعديل أو الحذف.
- **HIGH-02 (Missing DB Constraints & Overlap Exclusion):** غياب `CHECK` و`pgEnum` و`btree_gist` (`EXCLUDE USING gist`) داخل المخطط الحي.
- **HIGH-03 (Unverified Roles, Backups, Transport TLS):** لم تُتحقق صلاحيات `SQL_USER` أو `pg_hba.conf` أو النسخ الاحتياطية المشفّرة.
- **MEDIUM-01 (In-memory Rate Limiter & Missing Security Headers):** `rateLimit.ts` يعتمد على الذاكرة المحلية، ولا توجد رؤوس أمان HTTP صريحة في `server.ts`.
- **MEDIUM-02 (`esbuild` dev-server advisory):** تحذير `GHSA-67mh-4wv8-2f99` (متوسط، خادم التطوير فقط) من `bun audit` عبر `drizzle-kit > esbuild`.

---

## 14. Deferred Decisions & Required Owner Clarification

قبل أي خطوة تنفيذية في M3، يجب على مالك المشروع حسم **مصدر الحقيقة (Source of Truth)**:

1. **الخيار A — اعتماد مشروع AI Studio الحالي (`Express + Drizzle + 61 tables + Firebase + Cloud SQL`):**
   - تُعاد كتابة خطة M3 بما يتوافق مع الـ61 جدولاً وDrizzle Migrations مع مراجعة صريحة لموافقات المالك على:
     - تفعيل RLS و`FORCE RLS` + `SET LOCAL app.clinic_id` داخل المعاملات.
     - فصل أدوار PostgreSQL (توفير صلاحيات إدارية/Admin لإدارة الأدوار أو تنفيذها عبر Cloud SQL Admin).
     - إضافة قيود `CHECK` (المرجعية في `schema.sql`) وأعمدة Hash Chain لـ`audit_logs` واعتماد `btree_gist` عند الحاجة.
     - استراتيجية Backup مشفّر + TLS في Cloud SQL.

2. **الخيار B — تشغيل M3 على مستودع FastAPI / Alembic (`PostgreSQL 18.6` محلي على `127.0.0.1:55432`، `151` جدولاً):**
   - يجب فتح/إتاحة مستودع Git الفعلي الذي يحتوي `V001_m1_schema.py` و`V002_m2_constraints.py` و`Dental_Clinic_OS_ERD_v1.1.dbml` و`OPEN_DECISIONS.md` و`POSTGRESQL_IMPLEMENTATION_SPEC_v1.0.md` مع اتصال محلي إلى `dental_clinic_os_dev`.

3. **قرارات مفتوحة محفوظة دون مساس:** لم يتم تعديل `OD-001` إلى `OD-048`، ولا `ND-02`، ولم يتم تفعيل `ND-13` إلى `ND-19` أو Offline-First أو `btree_gist`.

---

## 15. Rollback Plan & Change Log

- **التعديلات المنفّذة على قاعدة البيانات:** **لا يوجد (`0`).**
- **التعديلات المنفّذة على ملفات الاتصال أو المخطط أو الترحيل:** **لا يوجد (`0`).**
- **الملفات التي أُنشئت فعلياً في هذا الفحص:**
  - `docs/architecture/migration/M3_SECURITY_REPORT.md` (هذا التقرير فقط).
- **خطة التراجع (Rollback):** يكفي حذف الملف `docs/architecture/migration/M3_SECURITY_REPORT.md` للعودة إلى الحالة السابقة تماماً.
