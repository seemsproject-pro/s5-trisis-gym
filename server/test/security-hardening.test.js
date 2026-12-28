import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { invokeApp } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_hardening_${crypto.randomUUID()}.json`);
process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.ADMIN_SEED_PASSWORD = crypto.randomBytes(12).toString('hex');
process.env.MEMBER_SEED_PASSWORD = crypto.randomBytes(12).toString('hex');

const { default: app } = await import('../src/app.js');
const { createRateLimiter } = await import('../src/middleware/rateLimitMiddleware.js');
const { createDatabaseGate } = await import('../src/middleware/databaseMiddleware.js');
const { wibDateKey, wibTime, dbDateKey, shiftDateKey } = await import('../src/utils/dateUtils.js');

test.after(() => {
  if (fs.existsSync(TEST_DB_FILE)) fs.unlinkSync(TEST_DB_FILE);
});

const failLogin = (email, xff) =>
  invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'x-forwarded-for': xff },
    body: { email, password: 'salah-terus' }
  });

test('1. Memalsukan awalan X-Forwarded-For tidak melewati lockout per IP', async () => {
  for (let i = 0; i < 5; i++) {
    assert.equal((await failLogin('korban1@example.com', `10.0.0.${i}, 203.0.113.9`)).status, 401);
  }
  assert.equal((await failLogin('korban1@example.com', '10.9.9.9, 203.0.113.9')).status, 429);
});

test('2. Akun terkunci setelah 20 kegagalan walau IP asal berganti-ganti', async () => {
  for (let i = 0; i < 20; i++) {
    assert.equal((await failLogin('korban2@example.com', `198.51.100.${i}`)).status, 401);
  }
  assert.equal((await failLogin('korban2@example.com', '198.51.100.200')).status, 429);
  assert.equal((await failLogin('orang.lain@example.com', '198.51.100.200')).status, 401);
});

test('3. Rate limiter memakai req.ip dan memisahkan pengguna yang sudah login', () => {
  const limiter = createRateLimiter({ max: 1 });
  const hit = (extra) => {
    let status = 200;
    const res = { setHeader() {}, status(c) { status = c; return this; }, json() { return this; } };
    limiter({ headers: {}, ip: '203.0.113.1', baseUrl: '/api', path: '/x', ...extra }, res, () => {});
    return status;
  };
  assert.equal(hit({ headers: { 'x-forwarded-for': '1.1.1.1' } }), 200);
  assert.equal(hit({ headers: { 'x-forwarded-for': '2.2.2.2' } }), 429);
  assert.equal(hit({ user: { id: 'a' } }), 200);
  assert.equal(hit({ user: { id: 'b' } }), 200);
  assert.equal(hit({ user: { id: 'a' } }), 429);
});

test('4. Tanggal presensi mengikuti WIB, bukan UTC', () => {
  const pagi = new Date('2026-12-28T23:30:00Z'); // 06:30 WIB tanggal 29
  assert.equal(wibDateKey(pagi), '2026-12-29');
  assert.equal(wibTime(pagi), '06:30:00');
  assert.equal(wibTime(new Date('2026-12-28T17:00:00Z')), '00:00:00');
  assert.equal(dbDateKey(new Date(2026, 11, 29)), '2026-12-29');
  assert.equal(shiftDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDateKey('2027-01-01', -1), '2026-12-31');
});

test('5. Request ditahan sampai database siap dan ditolak 503 bila tidak tersambung', async () => {
  let release;
  const gate = createDatabaseGate(() => new Promise((r) => { release = r; }));
  let passed = false;
  const pending = gate({}, {}, () => { passed = true; });
  assert.equal(passed, false);
  release(true);
  await pending;
  assert.equal(passed, true);

  let status = 0;
  const res = { setHeader() {}, status(c) { status = c; return this; }, json() { return this; } };
  await createDatabaseGate(async () => false)({}, res, () => assert.fail('tidak boleh lanjut'));
  assert.equal(status, 503);
});
