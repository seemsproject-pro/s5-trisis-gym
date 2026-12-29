import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { invokeApp, extractSessionCookie } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_checkin_${crypto.randomUUID()}.json`);
const TEST_JWT_SECRET = `test_jwt_secret_${crypto.randomBytes(24).toString('hex')}`;
const TEST_ADMIN_PASSWORD = `Adm_${crypto.randomBytes(8).toString('hex')}!`;
const TEST_MEMBER_PASSWORD = `Mem_${crypto.randomBytes(8).toString('hex')}!`;

process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.ADMIN_SEED_PASSWORD = TEST_ADMIN_PASSWORD;
process.env.MEMBER_SEED_PASSWORD = TEST_MEMBER_PASSWORD;
process.env.ALLOW_DEMO_GOOGLE_AUTH = 'false';

const { default: app } = await import('../src/app.js');
const { localStore } = await import('../src/config/localStore.js');
const { wibDateKey } = await import('../src/utils/dateUtils.js');

let memberCookie = '';
let adminCookie = '';

test.before(async () => {
  localStore.resetCache();
  localStore.get();

  const memberLogin = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'budi.santoso@trisisgym.com', password: TEST_MEMBER_PASSWORD }
  });
  assert.equal(memberLogin.status, 200);
  memberCookie = extractSessionCookie(memberLogin);

  const adminLogin = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'admin@trisisgym.com', password: TEST_ADMIN_PASSWORD }
  });
  assert.equal(adminLogin.status, 200);
  adminCookie = extractSessionCookie(adminLogin);
});

test.after(() => {
  try {
    if (fs.existsSync(TEST_DB_FILE)) fs.unlinkSync(TEST_DB_FILE);
  } catch {
    // ignore cleanup error
  }
});

test('1. Token presensi dinamis HMAC 60s diterbitkan untuk member, sedangkan booth-token khusus admin', async () => {
  const memberTokenRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/token',
    headers: { cookie: memberCookie }
  });
  assert.equal(memberTokenRes.status, 200);
  assert.match(memberTokenRes.json?.token || '', /^TRISIS-DYN-[0-9A-Z]+-[0-9A-F]{16}$/);
  assert.equal(memberTokenRes.json?.windowSeconds, 60);
  assert.ok(memberTokenRes.json?.expiresInSeconds >= 1 && memberTokenRes.json?.expiresInSeconds <= 60);

  const memberBoothAttempt = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/booth-token',
    headers: { cookie: memberCookie }
  });
  assert.equal(memberBoothAttempt.status, 403);

  const adminBoothRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/booth-token',
    headers: { cookie: adminCookie }
  });
  assert.equal(adminBoothRes.status, 200);
  assert.match(adminBoothRes.json?.token || '', /^TRISIS-DYN-[0-9A-Z]+-[0-9A-F]{16}$/);
});

test('2. POST /api/checkins menolak token kosong (400) dan token statis/palsu (401)', async () => {
  const missingTokenRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: memberCookie },
    body: { notes: 'Tanpa token' }
  });
  assert.equal(missingTokenRes.status, 400);
  assert.equal(missingTokenRes.json?.code, 'CHECKIN_TOKEN_REQUIRED');

  const forgedStaticRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: memberCookie },
    body: { checkInToken: 'TRISIS-CHECKIN-BOOTH', notes: 'Token statis lama' }
  });
  assert.equal(forgedStaticRes.status, 401);
  assert.equal(forgedStaticRes.json?.code, 'CHECKIN_TOKEN_INVALID');
});

test('3. POST /api/checkins valid menerima token HMAC, mengabaikan userId spoofed, dan menolak duplikat harian (409)', async () => {
  const memberTokenRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/token',
    headers: { cookie: memberCookie }
  });
  const boothTokenRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/booth-token',
    headers: { cookie: adminCookie }
  });
  const validToken = boothTokenRes.json.token;

  // Token milik member sendiri tidak boleh dipakai check-in jarak jauh
  const remoteRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: memberCookie },
    body: { checkInToken: memberTokenRes.json.token }
  });
  assert.equal(remoteRes.status, 401);
  assert.equal(remoteRes.json?.code, 'CHECKIN_TOKEN_INVALID');

  const firstRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: memberCookie },
    body: {
      checkInToken: validToken,
      userId: 'usr_admin_001', // Upaya spoofing harus diabaikan server
      memberId: 'TRISIS-ADMIN-001',
      notes: 'Sesi Latihan Push'
    }
  });
  assert.equal(firstRes.status, 201);
  assert.equal(firstRes.json?.success, true);
  assert.equal(firstRes.json?.checkIn?.memberId, 'TRISIS-2026-089');

  // Riwayat membawa tanggal baku untuk menghitung progres minggu ini di Beranda member
  const historyRes = await invokeApp(app, { method: 'GET', url: '/api/checkins/my', headers: { cookie: memberCookie } });
  assert.equal(historyRes.json?.data?.[0]?.dateKey, wibDateKey());

  // Percobaan kedua di hari yang sama harus ditolak 409 Conflict
  const dupRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: memberCookie },
    body: { checkInToken: validToken, notes: 'Percobaan ganda' }
  });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.json?.alreadyCheckedIn, true);

  // Member tidak bisa menghapus presensinya sendiri
  const resetRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/reset-today',
    headers: { cookie: memberCookie }
  });
  assert.equal(resetRes.status, 404);
});

test('4. PUT /api/profile memvalidasi rentang biometrik (400) dan menyimpan parameter fisiologis (200)', async () => {
  const invalidRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/profile',
    headers: { cookie: memberCookie },
    body: { age: 9, height: 80, weight: 400, daysPerWeek: 9 }
  });
  assert.equal(invalidRes.status, 400);

  const validRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/profile',
    headers: { cookie: memberCookie },
    body: {
      name: 'Budi Santoso Updated',
      phone: '0812-9999-8888',
      age: 26,
      gender: 'male',
      height: 176,
      weight: 72,
      fitnessGoal: 'muscle_building',
      experienceLevel: 'intermediate',
      daysPerWeek: 4,
      fatPercentage: 16.4,
      waterIntake: 2.6,
      restingBpm: 64,
      workoutType: 'Strength'
    }
  });
  assert.equal(validRes.status, 200);
  assert.equal(validRes.json?.success, true);
  assert.equal(validRes.json?.data?.profileCompleted, true);
  assert.equal(validRes.json?.data?.name, 'Budi Santoso Updated');
  assert.equal(validRes.json?.data?.phone, '0812-9999-8888');

  const getRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/profile',
    headers: { cookie: memberCookie }
  });
  assert.equal(getRes.status, 200);
  assert.equal(getRes.json?.data?.name, 'Budi Santoso Updated');
  assert.equal(getRes.json?.data?.phone, '0812-9999-8888');
  assert.equal(getRes.json?.data?.profileCompleted, true);
  assert.equal(getRes.json?.data?.height, 176);
  assert.equal(getRes.json?.data?.weight, 72);
  assert.equal(getRes.json?.data?.fatPercentage, 16.4);
  assert.equal(getRes.json?.data?.waterIntake, 2.6);
  assert.equal(getRes.json?.data?.restingBpm, 64);
  assert.equal(getRes.json?.data?.workoutType, 'strength');

  const meRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: memberCookie }
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json?.user?.name, 'Budi Santoso Updated');
  assert.equal(meRes.json?.user?.phone, '0812-9999-8888');
  assert.equal(meRes.json?.user?.profileCompleted, true);
});

test('5. PUT /api/profile mendukung 2 kategori terpisah (section: general vs fitness) & validasi avatar/email', async () => {
  // Tolak foto SVG/skrip berbahaya (XSS guard)
  const badAvatarRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/profile',
    headers: { cookie: memberCookie },
    body: {
      section: 'general',
      avatarUrl: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pjwvc2NyaXB0Pjwvc3ZnPg=='
    }
  });
  assert.equal(badAvatarRes.status, 400);

  // Tolak ubah email ke email admin cadangan (403)
  const badEmailRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/profile',
    headers: { cookie: memberCookie },
    body: {
      section: 'general',
      email: 'admin@trisisgym.id'
    }
  });
  assert.equal(badEmailRes.status, 403);

  // Simpan kategori Profil Umum (tanpa harus kirim ulang biometrik)
  const sampleAvatar = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA==';
  const genRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/profile',
    headers: { cookie: memberCookie },
    body: {
      section: 'general',
      name: 'Budi Profil Umum',
      email: 'budi.baru@trisisgym.com',
      phone: '0813-4444-5555',
      avatarUrl: sampleAvatar,
      emergencyContact: 'Siti - 0812-0000-1111',
      address: 'Caringin, Kab. Bogor'
    }
  });
  assert.equal(genRes.status, 200);
  assert.equal(genRes.json?.data?.name, 'Budi Profil Umum');
  assert.equal(genRes.json?.data?.email, 'budi.baru@trisisgym.com');
  assert.equal(genRes.json?.data?.avatarUrl, sampleAvatar);
  assert.equal(genRes.json?.data?.emergencyContact, 'Siti - 0812-0000-1111');
  assert.equal(genRes.json?.data?.address, 'Caringin, Kab. Bogor');

  // Simpan kategori Profil Kebugaran secara terpisah (tidak menghapus data Profil Umum)
  const fitRes = await invokeApp(app, {
    method: 'PUT',
    url: '/api/profile',
    headers: { cookie: memberCookie },
    body: {
      section: 'fitness',
      age: 27,
      gender: 'male',
      height: 178,
      weight: 74,
      fitnessGoal: 'fat_loss',
      experienceLevel: 'advanced',
      daysPerWeek: 5,
      workoutType: 'hiit',
      medicalNotes: 'Hindari beban bahu berlebih'
    }
  });
  assert.equal(fitRes.status, 200);
  assert.equal(fitRes.json?.data?.name, 'Budi Profil Umum');
  assert.equal(fitRes.json?.data?.avatarUrl, sampleAvatar);
  assert.equal(fitRes.json?.data?.height, 178);
  assert.equal(fitRes.json?.data?.weight, 74);
  assert.equal(fitRes.json?.data?.medicalNotes, 'Hindari beban bahu berlebih');
});
