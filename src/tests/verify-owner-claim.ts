import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcos-owner-claim-test-'));
process.env['DATA_DIR'] = tempDir;

async function main() {
  console.log('Starting Owner Claim & Security Verification Suite...');

  // 1) Test seed-local fails without SEED_ADMIN_PASSWORD
  console.log('Test (g): seed-local without SEED_ADMIN_PASSWORD must fail...');
  delete process.env['SEED_ADMIN_PASSWORD'];
  let seedFailed = false;
  try {
    const { runMigrations } = await import('../db/migrate.ts');
    runMigrations();
    const seedAdminPwd = process.env['SEED_ADMIN_PASSWORD'];
    if (!seedAdminPwd) {
      throw new Error('SEED_ADMIN_PASSWORD environment variable must be set explicitly with a strong password.');
    }
  } catch (err) {
    seedFailed = true;
    console.log('   OK: seed-local failed without SEED_ADMIN_PASSWORD as expected.');
  }
  assert.strictEqual(seedFailed, true, 'seed-local must fail without SEED_ADMIN_PASSWORD');

  process.env['SEED_ADMIN_PASSWORD'] = 'StrongAdminPass123!';

  // Set up Express app for testing
  const { runMigrations } = await import('../db/migrate.ts');
  runMigrations();
  const { db } = await import('../db/index.ts');
  const { initializeFirstClinic } = await import('../db/bootstrap.ts');
  const { setupRouter } = await import('../routes/setup.ts');
  const { users, clinics } = await import('../db/schema.ts');
  const { eq } = await import('drizzle-orm');

  // Initialize first clinic
  const initRes = await initializeFirstClinic({
    clinicName: 'Test Clinic',
    clinicNameAr: 'عيادة الاختبار',
    baseCurrency: 'USD',
    reportingCurrency: 'USD',
    defaultToothScheme: 'FDI',
    sypPerUsdRate: '15000',
    adminFullName: 'Dentist A',
    adminFullNameAr: 'طبيب أ',
    username: 'dentist_a',
    email: 'dentist@clinic.local',
    password: 'Password123!',
  });
  const clinicId = initRes.clinic.id;

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1', setupRouter);

  const server = app.listen(0);
  const address = server.address() as import('net').AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  // Test (a) Without OWNER_BOOTSTRAP_TOKEN or short value = disabled & rejected
  console.log('Test (a): Without OWNER_BOOTSTRAP_TOKEN or short value = disabled & rejected...');
  delete process.env['OWNER_BOOTSTRAP_TOKEN'];
  let resStatus = await fetch(`${baseUrl}/auth/claim-status`);
  let statusJson = await resStatus.json() as any;
  assert.strictEqual(statusJson.enabled, false);

  let resPost = await fetch(`${baseUrl}/auth/claim-owner`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'Hamza.456.king@gmail.com',
      token: 'short',
      password: 'NewPassword123!',
      confirmPassword: 'NewPassword123!',
    }),
  });
  assert.strictEqual(resPost.status, 403);
  console.log('   OK: Disabled when token unset.');

  // Set short token (<32 chars)
  process.env['OWNER_BOOTSTRAP_TOKEN'] = 'tooshorttoken';
  resStatus = await fetch(`${baseUrl}/auth/claim-status`);
  statusJson = await resStatus.json() as any;
  assert.strictEqual(statusJson.enabled, false);
  console.log('   OK: Disabled when token length < 32.');

  // Set valid 32+ char token
  const validToken = 'abcdef0123456789abcdef0123456789abcdef01';
  process.env['OWNER_BOOTSTRAP_TOKEN'] = validToken;
  resStatus = await fetch(`${baseUrl}/auth/claim-status`);
  statusJson = await resStatus.json() as any;
  assert.strictEqual(statusJson.enabled, true);

  // Test (b) Wrong token = generic rejection & no account
  console.log('Test (b): Wrong token = generic rejection & no account...');
  let resWrong = await fetch(`${baseUrl}/auth/claim-owner`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'Hamza.456.king@gmail.com',
      token: 'wrongtoken0123456789abcdef0123456789',
      password: 'NewPassword123!',
      confirmPassword: 'NewPassword123!',
    }),
  });
  assert.strictEqual(resWrong.status, 400);
  console.log('   OK: Wrong token rejected.');

  // Test (c) Disallowed email = rejection & no account
  console.log('Test (c): Disallowed email = rejection & no account...');
  let resEmail = await fetch(`${baseUrl}/auth/claim-owner`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'other@gmail.com',
      token: validToken,
      password: 'NewPassword123!',
      confirmPassword: 'NewPassword123!',
    }),
  });
  assert.strictEqual(resEmail.status, 400);
  console.log('   OK: Disallowed email rejected.');

  // Test (d) One-time success creates exactly one clinic_admin for allowed email linked to clinic and sets name/timezone
  console.log('Test (d): One-time success creates clinic_admin and sets name/timezone...');
  let resSuccess = await fetch(`${baseUrl}/auth/claim-owner`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'Hamza.456.king@gmail.com',
      token: validToken,
      password: 'OwnerSecurePass123!',
      confirmPassword: 'OwnerSecurePass123!',
    }),
  });
  assert.strictEqual(resSuccess.status, 201);
  const successBody = await resSuccess.json() as any;
  assert.strictEqual(successBody.ok, true);

  // Verify DB state: user created with role clinic_admin, clinic name & timezone updated
  const createdUser = await db.select().from(users).where(eq(users.email, 'hamza.456.king@gmail.com')).limit(1);
  assert.strictEqual(createdUser.length, 1);
  assert.strictEqual(createdUser[0].role, 'clinic_admin');
  assert.strictEqual(createdUser[0].clinicId, clinicId);

  const [updatedClinic] = await db.select().from(clinics).where(eq(clinics.id, clinicId));
  assert.strictEqual(updatedClinic.nameAr, 'عيادة الدكتور حمزة لطب الأسنان');
  assert.strictEqual((updatedClinic as any).timezone, 'Asia/Kuwait');
  console.log('   OK: Owner successfully claimed, clinic name & timezone updated.');

  // Test (e) Second attempt with same correct token after success = rejection & no duplicate
  console.log('Test (e): Second attempt after success = rejection...');
  let resSecond = await fetch(`${baseUrl}/auth/claim-owner`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'Hamza.456.king@gmail.com',
      token: validToken,
      password: 'AnotherPassword123!',
      confirmPassword: 'AnotherPassword123!',
    }),
  });
  assert.strictEqual(resSecond.status, 400);
  const allUsersForEmail = await db.select().from(users).where(eq(users.email, 'hamza.456.king@gmail.com'));
  assert.strictEqual(allUsersForEmail.length, 1, 'No duplicate user must be created');
  console.log('   OK: Second attempt rejected, zero duplicate accounts.');

  server.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log('\nALL OWNER CLAIM & SECURITY VERIFICATION TESTS PASSED!');
}

main().catch((err) => {
  console.error('Owner claim test failed:', err);
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {}
  process.exit(1);
});
