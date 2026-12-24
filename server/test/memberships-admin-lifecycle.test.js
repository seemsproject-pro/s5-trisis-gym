import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { invokeApp, extractSessionCookie } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_lifecycle_${crypto.randomUUID()}.json`);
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

let adminCookie = '';

test.before(async () => {
  localStore.resetCache();
  localStore.get();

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

test('1. POST /api/auth/register menolak password pendek (400), email admin cadangan (403), dan selalu memaksa role member', async () => {
  const shortPass = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Uji Pendek', email: 'pendek@example.com', password: '123' }
  });
  assert.equal(shortPass.status, 400);

  const reservedAdmin = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Attacker', email: 'admin@trisisgym.id', password: 'PasswordKuat123!' }
  });
  assert.equal(reservedAdmin.status, 403);

  const regOk = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Member Baru Uji',
      email: 'member.baru.uji@example.com',
      password: 'PasswordKuat123!',
      role: 'admin' // Upaya eskalasi privilege harus diabaikan server
    }
  });
  assert.equal(regOk.status, 201);
  assert.equal(regOk.json?.user?.role, 'member');
  assert.equal(regOk.json?.user?.hasPaid, false);
  assert.equal(regOk.json?.user?.status, 'Belum Aktif');
  assert.equal(regOk.json?.user?.planId, null);

  // Akun baru yang belum memilih/membayar paket harus ditolak 403 saat mencoba check-in
  const newUserCookie = extractSessionCookie(regOk);
  const tokRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/token',
    headers: { cookie: newUserCookie }
  });
  const blockedCheckIn = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: newUserCookie },
    body: { checkInToken: tokRes.json?.token, notes: 'Coba check-in sebelum pilih paket' }
  });
  assert.equal(blockedCheckIn.status, 403);
  assert.equal(blockedCheckIn.json?.code, 'MEMBERSHIP_INACTIVE');

  // Duplikat email ditolak 409
  const dupReg = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Duplikat', email: 'member.baru.uji@example.com', password: 'PasswordKuat123!' }
  });
  assert.equal(dupReg.status, 409);

  // Logout harus mencabut JWT sehingga sesi lama langsung ditolak 401
  const meBefore = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: newUserCookie }
  });
  assert.equal(meBefore.status, 200);

  const logoutRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/logout',
    headers: { cookie: newUserCookie }
  });
  assert.equal(logoutRes.status, 200);

  const meAfter = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: newUserCookie }
  });
  assert.equal(meAfter.status, 401);
});

test('2. Aktivasi paket demo member (per_visit / bulanan / tahunan) dan pembacaan /api/memberships/my bekerja', async () => {
  const loginRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'budi.santoso@trisisgym.com', password: TEST_MEMBER_PASSWORD }
  });
  const memberCookie = extractSessionCookie(loginRes);

  const actInvalid = await invokeApp(app, {
    method: 'POST',
    url: '/api/memberships/activate',
    headers: { cookie: memberCookie },
    body: { planId: 'paket_fiktif_xyz' }
  });
  assert.equal(actInvalid.status, 400);
  assert.equal(actInvalid.json?.code, 'INVALID_PLAN_ID');

  const actRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/memberships/activate',
    headers: { cookie: memberCookie },
    body: { planId: 'tahunan' }
  });
  assert.equal(actRes.status, 200);
  assert.equal(actRes.json?.data?.planId, 'tahunan');
  assert.equal(actRes.json?.data?.status, 'Aktif');

  const myMemRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/memberships/my',
    headers: { cookie: memberCookie }
  });
  assert.equal(myMemRes.status, 200);
  assert.equal(myMemRes.json?.data?.planId, 'tahunan');
});

test('3. Admin CRUD member (create, duplicate 409, partial update, delete, blokir hapus admin 403)', async () => {
  const createRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/memberships',
    headers: { cookie: adminCookie },
    body: {
      name: 'Rina Uji CRUD',
      email: 'rina.crud@example.com',
      phone: '0812-1111-2222',
      planId: 'bulanan',
      planName: 'Paket Bulanan (Monthly Pass)',
      goal: 'fat_loss'
    }
  });
  assert.equal(createRes.status, 201);
  const createdId = createRes.json?.data?.id;
  assert.ok(createdId);

  // Email duplikat ditolak 409
  const dupCreate = await invokeApp(app, {
    method: 'POST',
    url: '/api/memberships',
    headers: { cookie: adminCookie },
    body: { name: 'Rina Duplikat', email: 'rina.crud@example.com' }
  });
  assert.equal(dupCreate.status, 409);

  // Partial update status tidak boleh menghapus planName/planId
  const partialUpdate = await invokeApp(app, {
    method: 'PUT',
    url: `/api/memberships/${createdId}`,
    headers: { cookie: adminCookie },
    body: { status: 'Kadaluarsa' }
  });
  assert.equal(partialUpdate.status, 200);

  const allRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/memberships/all',
    headers: { cookie: adminCookie }
  });
  const updatedRow = allRes.json?.data?.find((m) => m.id === createdId);
  assert.equal(updatedRow?.status, 'Kadaluarsa');
  assert.equal(updatedRow?.planName, 'Paket Bulanan (Monthly Pass)');

  // Update ID fiktif harus ditolak 404, dan update akun admin harus ditolak 403 (Regresi BUG-01)
  const updMissing = await invokeApp(app, {
    method: 'PUT',
    url: '/api/memberships/usr_tidak_ada_999',
    headers: { cookie: adminCookie },
    body: { status: 'Aktif' }
  });
  assert.equal(updMissing.status, 404);

  const updAdmin = await invokeApp(app, {
    method: 'PUT',
    url: '/api/memberships/usr_admin_001',
    headers: { cookie: adminCookie },
    body: { status: 'Kadaluarsa' }
  });
  assert.equal(updAdmin.status, 403);
  assert.equal(updAdmin.json?.code, 'CANNOT_UPDATE_ADMIN');

  // Percobaan menghapus akun admin wajib ditolak 403
  const delAdmin = await invokeApp(app, {
    method: 'DELETE',
    url: '/api/memberships/usr_admin_001',
    headers: { cookie: adminCookie }
  });
  assert.equal(delAdmin.status, 403);
  assert.equal(delAdmin.json?.code, 'CANNOT_DELETE_ADMIN');

  // Hapus member uji berhasil 200, lalu hapus ulang 404
  const delMember = await invokeApp(app, {
    method: 'DELETE',
    url: `/api/memberships/${createdId}`,
    headers: { cookie: adminCookie }
  });
  assert.equal(delMember.status, 200);

  const delAgain = await invokeApp(app, {
    method: 'DELETE',
    url: `/api/memberships/${createdId}`,
    headers: { cookie: adminCookie }
  });
  assert.equal(delAgain.status, 404);
});

test('4. Admin presensi kasir (/api/checkins/admin) dan pengaturan gym (/api/gym-settings)', async () => {
  const manualRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin',
    headers: { cookie: adminCookie },
    body: { userId: 'usr_m_089', notes: 'Presensi Uji Kasir Admin' }
  });
  assert.equal(manualRes.status, 201);

  const dupManualRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin',
    headers: { cookie: adminCookie },
    body: { userId: 'usr_m_089', notes: 'Duplikat Kasir' }
  });
  assert.equal(dupManualRes.status, 409);

  const allCheckins = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/all',
    headers: { cookie: adminCookie }
  });
  assert.equal(allCheckins.status, 200);
  assert.ok(allCheckins.json?.data?.length >= 1);

  // Update pengaturan gym oleh Admin dan verifikasi di endpoint publik GET /api/gym-settings
  const putSettings = await invokeApp(app, {
    method: 'PUT',
    url: '/api/gym-settings',
    headers: { cookie: adminCookie },
    body: {
      currentOccupancy: 44,
      announcementText: 'Pengumuman Uji Integrasi Backend'
    }
  });
  assert.equal(putSettings.status, 200);

  const getSettings = await invokeApp(app, { method: 'GET', url: '/api/gym-settings' });
  assert.equal(getSettings.status, 200);
  assert.equal(getSettings.json?.data?.currentOccupancy, 44);
  assert.equal(getSettings.json?.data?.announcementText, 'Pengumuman Uji Integrasi Backend');
});

test('5. Admin scan QR langsung ke database (/api/checkins/admin-scan): profil, sisa waktu, kadaluarsa, duplikat, tidak ditemukan', async () => {
  // Buat member baru aktif untuk uji scan QR dinamis "memberId|TRISIS-DYN-..."
  const createActive = await invokeApp(app, {
    method: 'POST',
    url: '/api/memberships',
    headers: { cookie: adminCookie },
    body: {
      name: 'Dika Scan Aktif',
      email: 'dika.scan@example.com',
      phone: '0813-9999-0001',
      planId: 'bulanan',
      planName: 'Paket Bulanan (Monthly Pass)',
      goal: 'muscle_building'
    }
  });
  assert.equal(createActive.status, 201);
  const activeMember = createActive.json?.data;
  assert.ok(activeMember?.memberId);

  // 1) Scan pertama -> 201 ACTIVE, profil + sisa hari terhitung dari DB
  const scanActive = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: `${activeMember.memberId}|TRISIS-DYN-TEST-ABCDEF1234567890` }
  });
  assert.equal(scanActive.status, 201);
  assert.equal(scanActive.json?.scanStatus, 'ACTIVE');
  assert.equal(scanActive.json?.member?.name, 'Dika Scan Aktif');
  assert.equal(scanActive.json?.member?.memberId, activeMember.memberId);
  assert.equal(scanActive.json?.membership?.isActive, true);
  assert.ok(typeof scanActive.json?.membership?.daysRemaining === 'number' && scanActive.json.membership.daysRemaining >= 0);

  // 2) Scan kedua di hari yang sama -> 409 DUPLICATE, tetap tampilkan profil & sisa hari
  const scanDup = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: activeMember.memberId }
  });
  assert.equal(scanDup.status, 409);
  assert.equal(scanDup.json?.scanStatus, 'DUPLICATE');
  assert.equal(scanDup.json?.member?.name, 'Dika Scan Aktif');
  assert.equal(scanDup.json?.membership?.isActive, true);

  // 3) Ubah status menjadi Kadaluarsa -> 403 EXPIRED + profil tetap tampil
  const setExp = await invokeApp(app, {
    method: 'PUT',
    url: `/api/memberships/${activeMember.id}`,
    headers: { cookie: adminCookie },
    body: { status: 'Kadaluarsa' }
  });
  assert.equal(setExp.status, 200);

  const scanExpired = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: activeMember.memberId }
  });
  assert.equal(scanExpired.status, 403);
  assert.equal(scanExpired.json?.scanStatus, 'EXPIRED');
  assert.equal(scanExpired.json?.member?.name, 'Dika Scan Aktif');
  assert.equal(scanExpired.json?.membership?.isExpired, true);

  // 4) QR fiktif -> 404 NOT_FOUND
  const scanMissing = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: 'TRISIS-TIDAK-ADA-999' }
  });
  assert.equal(scanMissing.status, 404);
  assert.equal(scanMissing.json?.scanStatus, 'NOT_FOUND');
});
