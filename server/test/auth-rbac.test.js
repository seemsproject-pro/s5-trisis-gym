import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { invokeApp, extractSessionCookie } from './helpers/httpTestClient.js';

// Siapkan environment uji terisolasi (tidak menyentuh database produksi maupun server/data/local_db.json)
const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_db_${crypto.randomUUID()}.json`);
const TEST_JWT_SECRET = `test_jwt_secret_${crypto.randomBytes(24).toString('hex')}`;
const TEST_ADMIN_PASSWORD = `Adm_${crypto.randomBytes(8).toString('hex')}!`;
const TEST_MEMBER_PASSWORD = `Mem_${crypto.randomBytes(8).toString('hex')}!`;

process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.ADMIN_SEED_PASSWORD = TEST_ADMIN_PASSWORD;
process.env.MEMBER_SEED_PASSWORD = TEST_MEMBER_PASSWORD;
process.env.ALLOW_DEMO_GOOGLE_AUTH = 'false';
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.RATE_LIMIT_REC_MAX = '5';

const { default: app } = await import('../src/app.js');
const { getJwtSecret } = await import('../src/config/security.js');
const { localStore } = await import('../src/config/localStore.js');

test.before(() => {
  localStore.resetCache();
  localStore.get(); // Memicu inisialisasi seed terisolasi di TEST_DB_FILE
});

test.after(() => {
  try {
    if (fs.existsSync(TEST_DB_FILE)) fs.unlinkSync(TEST_DB_FILE);
  } catch {
    // ignore cleanup error
  }
});

test('1. Konfigurasi JWT_SECRET di produksi menolak nilai kosong atau default', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = '';
    assert.throws(() => getJwtSecret(), /JWT_SECRET wajib diisi/);

    process.env.JWT_SECRET = 'trisis_gym_secret_jwt_key_bogor_2026';
    assert.throws(() => getJwtSecret(), /JWT_SECRET wajib diisi/);

    process.env.JWT_SECRET = TEST_JWT_SECRET;
    assert.equal(getJwtSecret(), TEST_JWT_SECRET);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    process.env.JWT_SECRET = prevSecret;
  }
});

test('2. Akses endpoint terlindungi tanpa token ditolak dengan 401', async () => {
  const endpoints = [
    { method: 'GET', url: '/api/auth/me' },
    { method: 'GET', url: '/api/profile' },
    { method: 'GET', url: '/api/memberships/all' },
    { method: 'GET', url: '/api/checkins/all' },
    { method: 'POST', url: '/api/recommendations/generate', body: {} },
    { method: 'POST', url: '/api/coach', body: { question: 'halo' } }
  ];

  for (const ep of endpoints) {
    const res = await invokeApp(app, ep);
    assert.equal(res.status, 401, `Endpoint ${ep.method} ${ep.url} harus mengembalikan 401 tanpa token`);
  }
});

test('3. Login salah (password salah & email tidak terdaftar) ditolak 401 dengan pesan generik', async () => {
  const wrongPassRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: {
      email: 'budi.santoso@trisisgym.com',
      password: 'WrongPassword999!'
    }
  });
  assert.equal(wrongPassRes.status, 401);

  const unknownEmailRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: {
      email: 'tidak.terdaftar@example.com',
      password: 'WrongPassword999!'
    }
  });
  assert.equal(unknownEmailRes.status, 401);
  assert.equal(wrongPassRes.json?.message, unknownEmailRes.json?.message);
});

test('4. Login benar (member) menerbitkan HttpOnly cookie dan akses adminOnly ditolak 403', async () => {
  const loginRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: {
      email: 'budi.santoso@trisisgym.com',
      password: TEST_MEMBER_PASSWORD
    }
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.json?.success, true);
  assert.equal(loginRes.json?.user?.role, 'member');
  assert.match(loginRes.setCookie, /trisis_session=/);
  assert.match(loginRes.setCookie, /HttpOnly/i);

  const cookieHeader = extractSessionCookie(loginRes);

  // Akses endpoint member menggunakan HttpOnly cookie berhasil
  const meRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: cookieHeader }
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json?.user?.email, 'budi.santoso@trisisgym.com');

  // Akses endpoint adminOnly oleh member wajib ditolak 403
  const adminMembersRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/memberships/all',
    headers: { cookie: cookieHeader }
  });
  assert.equal(adminMembersRes.status, 403);

  const adminSettingsRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/gym-settings',
    headers: { cookie: cookieHeader },
    body: { currentOccupancy: 50 }
  });
  assert.equal(adminSettingsRes.status, 403);

  const adminCheckinsRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/all',
    headers: { cookie: cookieHeader }
  });
  assert.equal(adminCheckinsRes.status, 403);
});

test('5. Login benar (admin) diizinkan mengakses endpoint adminOnly', async () => {
  const loginRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: {
      email: 'admin@trisisgym.com',
      password: TEST_ADMIN_PASSWORD
    }
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.json?.user?.role, 'admin');

  const cookieHeader = extractSessionCookie(loginRes);
  const membersRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/memberships/all',
    headers: { cookie: cookieHeader }
  });
  assert.equal(membersRes.status, 200);
  assert.equal(membersRes.json?.success, true);
  assert.ok(Array.isArray(membersRes.json?.data));
});

test('6. POST /api/auth/google hanya menerima Google ID Token asli (menolak email mentah, demoMode, dan token palsu)', async () => {
  // Upaya kirim email admin mentah tanpa credential
  const rawAdminRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/google',
    body: { email: 'admin@trisisgym.com', name: 'Attacker' }
  });
  assert.equal(rawAdminRes.status, 400);

  // Upaya kirim payload simulasi demoMode tanpa Google ID token wajib ditolak 400
  const demoAttemptRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/google',
    body: { demoMode: true, email: 'member.demo@gmail.com', name: 'Demo' }
  });
  assert.equal(demoAttemptRes.status, 400);

  // Upaya kirim JWT palsu yang ditandatangani sembarangan sebagai credential Google
  const forgedToken = jwt.sign(
    { email: 'admin@trisisgym.com', email_verified: true, aud: process.env.GOOGLE_CLIENT_ID },
    'attacker_secret'
  );
  const forgedRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/google',
    body: { credential: forgedToken }
  });
  assert.equal(forgedRes.status, 401);
});

test('7. Endpoint /api/coach (server proxy) dan rate limit /api/recommendations/generate bekerja', async () => {
  const loginRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: {
      email: 'budi.santoso@trisisgym.com',
      password: TEST_MEMBER_PASSWORD
    }
  });
  const cookieHeader = extractSessionCookie(loginRes);

  // Coach AI via backend proxy
  const coachRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/coach',
    headers: { cookie: cookieHeader },
    body: { mode: 'chat', question: 'Berapa jeda istirahat ideal?' }
  });
  assert.equal(coachRes.status, 200);
  assert.equal(coachRes.json?.success, true);
  assert.ok(typeof coachRes.json?.reply === 'string' && coachRes.json.reply.length > 0);

  // Rate limit pada POST /api/recommendations/generate (RATE_LIMIT_REC_MAX=5)
  let got429 = false;
  for (let i = 0; i < 6; i++) {
    const recRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/recommendations/generate',
      headers: { cookie: cookieHeader },
      body: {}
    });
    if (i < 5) {
      assert.equal(recRes.status, 200);
    } else if (recRes.status === 429) {
      got429 = true;
    }
  }
  assert.equal(got429, true, 'Permintaan ke-6 pada /api/recommendations/generate harus dibatasi dengan HTTP 429');
});
