# Dental Clinic OS — Full 6-Phase Implementation

نظام تشغيل محاسبي-سريري متكامل لعيادات الأسنان (المرحلة 1 إلى المرحلة 6)، مصمم وفق قواعد الدقة المالية:
- **Database:** PostgreSQL schema (`UUID`, `clinic_id`, `branch_id`, `NUMERIC/DECIMAL` بدون `Float`، قيد منع تعارض المواعيد، وفصل الجداول).
- **Backend:** FastAPI (`app/main.py`) يغطي المراحل 1–5 (المصادقة وRBAC، المواعيد مع كشف التعارض، السجل السريري و`ProcedureExecution`، المخزون و`FEFO` مع قفل صفّي، العملات ولقطات الصرف `USD/SYP`، الفواتير والدفعات و`Credit Note` vs `Refund`، محرك التكلفة والربحية، والتذكير التلقائي `P2 / Opt-in`).
- **Frontend:** واجهة Next.js / React + TypeScript + Tailwind (`RTL/LTR`) متكاملة في `frontend/src/App.tsx` تغطي لوحة اليوم، التقويم، المرضى، الزيارة والمخطط السني `FDI`، التنفيذ، المخزون، المالية، التذكير التلقائي، والتقارير القابلة للتتبع.
- **Tests:** اختبارات حسابية وتكاملية (`tests/test_engine.py`) تتحقق من جميع الاختبارات الستة الإلزامية.

## التشغيل السريع

### 1) تشغيل Backend (FastAPI)
```bash
cd backend
pip install fastapi uvicorn pydantic
uvicorn app.main:app --reload --port 8000
```

### 2) تشغيل الاختبارات الحسابية والمعمارية
```bash
pytest backend/tests/test_engine.py -v
```

### 3) قاعدة البيانات
راجع `database/schema.sql` لتطبيق المخطط الكامل على PostgreSQL.
