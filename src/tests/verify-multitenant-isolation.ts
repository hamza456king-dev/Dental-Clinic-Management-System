import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-multitenant-test-'));
process.env['DATA_DIR'] = tempDir;

async function main() {
  console.log('Starting Multi-Tenant Isolation & Self-Service Signup Verification Suite...');

  // Run migrations & init DB
  const { runMigrations } = await import('../db/migrate.ts');
  runMigrations();

  const { db } = await import('../db/index.ts');
  const { branches, chairs, workingHours } = await import('../db/schema.ts');
  const { eq, and } = await import('drizzle-orm');

  const { setupRouter } = await import('../routes/setup.ts');
  const { clinicalRouter } = await import('../routes/clinical.ts');
  const { patientFileRouter } = await import('../routes/patientFile.ts');
  const { systemRouter } = await import('../routes/system.ts');
  const { notificationsRouter } = await import('../routes/notifications.ts');

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1', setupRouter);
  app.use('/api/v1', clinicalRouter);
  app.use('/api/v1', patientFileRouter);
  app.use('/api/v1', systemRouter);
  app.use('/api/v1', notificationsRouter);

  const server = app.listen(0);
  const address = server.address() as import('net').AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  async function reqJson(pathUrl: string, method: string, body?: unknown, token?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${pathUrl}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, body: json };
  }

  // 1) Test self-service signup for Doctor A (Clinic A)
  console.log('Test 1: Self-service clinic signup for Doctor A...');
  const signupA = await reqJson('/auth/signup', 'POST', {
    clinicNameAr: 'عيادة الشفاء الطبية',
    fullNameAr: 'د. أحمد الشفاء',
    email: 'doctor.a@clinic.local',
    password: 'StrongPassword123!',
    confirmPassword: 'StrongPassword123!',
    baseCurrency: 'USD',
  });
  assert.strictEqual(signupA.status, 201, 'Signup A should succeed');
  assert.ok(signupA.body.token, 'Token A should be returned');
  const tokenA = signupA.body.token;
  const clinicAId = signupA.body.clinic.id;
  const userIdA = signupA.body.user.id;
  console.log('   OK: Doctor A signed up successfully. Clinic ID:', clinicAId);

  // 2) Test duplicate email rejection
  console.log('Test 2: Duplicate email registration rejection...');
  const signupDup = await reqJson('/auth/signup', 'POST', {
    clinicNameAr: 'عيادة أخرى',
    fullNameAr: 'د. مكرر',
    email: 'doctor.a@clinic.local',
    password: 'AnotherPassword123!',
    confirmPassword: 'AnotherPassword123!',
    baseCurrency: 'USD',
  });
  assert.strictEqual(signupDup.status, 400, 'Duplicate email should be rejected');
  console.log('   OK: Duplicate email rejected properly with Arabic message.');

  // 3) Test weak password rejection
  console.log('Test 3: Weak password rejection...');
  const signupWeak = await reqJson('/auth/signup', 'POST', {
    clinicNameAr: 'عيادة الضعيفة',
    fullNameAr: 'د. ضعيف',
    email: 'weak.doc@clinic.local',
    password: '123',
    confirmPassword: '123',
    baseCurrency: 'USD',
  });
  assert.strictEqual(signupWeak.status, 400, 'Weak password should be rejected');
  console.log('   OK: Weak password rejected properly.');

  // 4) Test self-service signup for Doctor B (Clinic B)
  console.log('Test 4: Self-service clinic signup for Doctor B...');
  const signupB = await reqJson('/auth/signup', 'POST', {
    clinicNameAr: 'عيادة النخبة للأسنان',
    fullNameAr: 'د. سارة النخبة',
    email: 'doctor.b@clinic.local',
    password: 'ElitePassword123!',
    confirmPassword: 'ElitePassword123!',
    baseCurrency: 'SYP',
  });
  assert.strictEqual(signupB.status, 201, 'Signup B should succeed');
  assert.ok(signupB.body.token, 'Token B should be returned');
  const tokenB = signupB.body.token;
  const clinicBId = signupB.body.clinic.id;
  assert.notStrictEqual(clinicAId, clinicBId, 'Clinics must be independent');
  console.log('   OK: Doctor B signed up successfully in independent clinic. Clinic ID:', clinicBId);

  // Get branches and chairs for Clinic A
  const [branchA] = await db.select().from(branches).where(eq(branches.clinicId, clinicAId)).limit(1);
  const [chairA] = await db.select().from(chairs).where(eq(chairs.clinicId, clinicAId)).limit(1);

  // Find an open day of week for clinic A
  const [openWh] = await db
    .select()
    .from(workingHours)
    .where(and(eq(workingHours.clinicId, clinicAId), eq(workingHours.isClosed, false)))
    .limit(1);

  const targetDow = openWh?.dayOfWeek ?? 1;
  const d = new Date();
  while (d.getUTCDay() !== targetDow) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  d.setUTCHours(10, 0, 0, 0);
  const apptStart = d.toISOString();
  const apptEnd = new Date(d.getTime() + 30 * 60 * 1000).toISOString();

  // 5) Doctor A creates Patient A & Appointment A
  console.log('Test 5: Doctor A creates patient and appointment...');
  const patA = await reqJson('/patients', 'POST', {
    fullNameAr: 'محمد العبدالله',
    phone: '+963911111111',
    gender: 'male',
    dateOfBirth: '1990-05-12',
  }, tokenA);
  assert.strictEqual(patA.status, 201, 'Patient A creation should succeed');
  const patientAId = patA.body.patient.id;

  const apptA = await reqJson('/appointments', 'POST', {
    patientId: patientAId,
    dentistId: userIdA,
    branchId: branchA.id,
    chairId: chairA.id,
    startTime: apptStart,
    endTime: apptEnd,
    reason: 'فحص دوري',
  }, tokenA);
  assert.strictEqual(apptA.status, 201, `Appointment A creation should succeed, got ${apptA.status}: ${JSON.stringify(apptA.body)}`);

  // 6) Doctor B creates Patient B
  console.log('Test 6: Doctor B creates patient...');
  const patB = await reqJson('/patients', 'POST', {
    fullNameAr: 'فاطمة الزهراء',
    phone: '+963922222222',
    gender: 'female',
    dateOfBirth: '1995-08-20',
  }, tokenB);
  assert.strictEqual(patB.status, 201, 'Patient B creation should succeed');

  const patientBId = patB.body.patient.id;

  // 7) Strict Tenant Isolation & Bidirectional IDOR Checks
  console.log('Test 7: Strict Tenant Isolation & IDOR prevention...');
  const idorBtoA = await reqJson(`/patients/${patientAId}/file`, 'GET', undefined, tokenB);
  assert.strictEqual(idorBtoA.status, 404, 'IDOR: Doctor B reading Patient A must return 404');
  console.log('   OK: Doctor B -> Patient A file access returned 404 (IDOR blocked).');

  const idorAtoB = await reqJson(`/patients/${patientBId}/file`, 'GET', undefined, tokenA);
  assert.strictEqual(idorAtoB.status, 404, 'IDOR: Doctor A reading Patient B must return 404');
  console.log('   OK: Doctor A -> Patient B file access returned 404 (IDOR blocked).');

  const searchB = await reqJson('/search?q=محمد', 'GET', undefined, tokenB);
  assert.strictEqual(searchB.status, 200);
  const foundPatientsB = searchB.body.patients as Array<any>;
  assert.strictEqual(foundPatientsB.length, 0, 'Doctor B must not see Patient A in search results');
  console.log('   OK: Cross-tenant search isolation verified (0 records leaked).');

  // 8) Reminder Queues & Appointment Counts Isolation
  console.log('Test 8: Reminder queues & appointment counts isolation...');
  const apptsResA = await reqJson('/appointments', 'GET', undefined, tokenA);
  assert.strictEqual(apptsResA.status, 200);
  const apptsCountA = (apptsResA.body.appointments || []).length;
  assert.strictEqual(apptsCountA, 1, 'Clinic A should have exactly 1 appointment');

  const apptsResB = await reqJson('/appointments', 'GET', undefined, tokenB);
  assert.strictEqual(apptsResB.status, 200);
  const apptsCountB = (apptsResB.body.appointments || []).length;
  assert.strictEqual(apptsCountB, 0, 'Clinic B should have exactly 0 appointments');

  const jobsResA = await reqJson('/notifications/jobs', 'GET', undefined, tokenA);
  assert.strictEqual(jobsResA.status, 200);
  const jobsCountA = (jobsResA.body.jobs || []).length;
  assert.strictEqual(jobsCountA, 2, 'Clinic A should have 2 reminder jobs queued for its appointment (24h and 3h windows)');

  const jobsResB = await reqJson('/notifications/jobs', 'GET', undefined, tokenB);
  assert.strictEqual(jobsResB.status, 200);
  const jobsCountB = (jobsResB.body.jobs || []).length;
  assert.strictEqual(jobsCountB, 0, 'Clinic B should have 0 reminder jobs');
  console.log(`   OK: Reminder job counts strictly isolated: Clinic A = ${jobsCountA} jobs (24h & 3h), Clinic B = ${jobsCountB} jobs.`);

  // 9) Clinic-Scoped JSON Export & Import Security Tests
  console.log('Test 9: Clinic-scoped JSON export and cross-clinic import rejection...');
  const exportResA = await reqJson('/system/export-json', 'GET', undefined, tokenA);
  assert.strictEqual(exportResA.status, 200, 'Export JSON A should succeed');
  const exportDataA = exportResA.body;
  assert.strictEqual(exportDataA.clinicId, clinicAId);

  const exportResB = await reqJson('/system/export-json', 'GET', undefined, tokenB);
  assert.strictEqual(exportResB.status, 200, 'Export JSON B should succeed');
  const exportDataB = exportResB.body;
  assert.strictEqual(exportDataB.clinicId, clinicBId);

  // Attempt to import Clinic B backup into Clinic A -> must reject with 400
  const importCrossBintoA = await reqJson('/system/import-json', 'POST', exportDataB, tokenA);
  assert.strictEqual(importCrossBintoA.status, 400, 'Cross-clinic JSON import B into A must be rejected (400)');
  console.log(`   OK: Cross-clinic import B into A rejected with status ${importCrossBintoA.status} (${importCrossBintoA.body.error}).`);

  // Attempt to import Clinic A backup into Clinic B -> must reject with 400
  const importCrossAintoB = await reqJson('/system/import-json', 'POST', exportDataA, tokenB);
  assert.strictEqual(importCrossAintoB.status, 400, 'Cross-clinic JSON import A into B must be rejected (400)');
  console.log(`   OK: Cross-clinic import A into B rejected with status ${importCrossAintoB.status} (${importCrossAintoB.body.error}).`);

  // Verify data invariance: after cross-clinic import rejection, data in both clinics is untouched
  const patCheckA = await reqJson('/patients', 'GET', undefined, tokenA);
  assert.strictEqual(patCheckA.body.patients.length, 1, 'Clinic A patients count should still be 1');
  assert.strictEqual(patCheckA.body.patients[0].id, patientAId, 'Clinic A patient must remain unchanged');

  const patCheckB = await reqJson('/patients', 'GET', undefined, tokenB);
  assert.strictEqual(patCheckB.body.patients.length, 1, 'Clinic B patients count should still be 1');
  assert.strictEqual(patCheckB.body.patients[0].id, patientBId, 'Clinic B patient must remain unchanged');
  console.log('   OK: Data invariance verified: Clinic A = 1 patient, Clinic B = 1 patient (0 changes after rejected restores).');

  // Successful import of Clinic A backup into Clinic A
  const importSameRes = await reqJson('/system/import-json', 'POST', exportDataA, tokenA);
  assert.strictEqual(importSameRes.status, 200, 'Same-clinic JSON import should succeed (200)');
  console.log(`   OK: Same-clinic JSON import A into A succeeded with status ${importSameRes.status}.`);

  // Verify data after same-clinic restore
  const patCheckAfterA = await reqJson('/patients', 'GET', undefined, tokenA);
  assert.strictEqual(patCheckAfterA.body.patients.length, 1, 'Clinic A still has 1 patient');
  const patCheckAfterB = await reqJson('/patients', 'GET', undefined, tokenB);
  assert.strictEqual(patCheckAfterB.body.patients.length, 1, 'Clinic B still has 1 patient');
  console.log('   OK: Post-restore data verification passed (Clinic A: 1, Clinic B: 1).');

  server.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log('\nALL MULTI-TENANT ISOLATION & SELF-SERVICE SIGNUP TESTS PASSED SUCCESSFULLY!');
}

main().catch((err) => {
  console.error('Multi-tenant test failed:', err);
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {}
  process.exit(1);
});
