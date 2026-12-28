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
const { generateCheckInToken } = await import('../src/config/security.js');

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
  const blockedCheckIn = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins',
    headers: { cookie: newUserCookie },
    body: { checkInToken: generateCheckInToken('booth:kasir').token, notes: 'Coba check-in sebelum pilih paket' }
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

test('2. Member tidak bisa mengaktifkan paket sendiri tanpa pembayaran (endpoint /activate sudah dihapus)', async () => {
  const regRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: { name: 'Member Belum Bayar', email: 'belum.bayar@example.com', password: 'PasswordKuat123!' }
  });
  assert.equal(regRes.status, 201);
  const memberCookie = extractSessionCookie(regRes);

  for (const planId of ['per_visit', 'bulanan', 'tahunan']) {
    const actRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/memberships/activate',
      headers: { cookie: memberCookie },
      body: { planId }
    });
    assert.equal(actRes.status, 404);
  }

  // Jalur admin juga wajib menolak akun member
  const adminRoute = await invokeApp(app, {
    method: 'PUT',
    url: `/api/memberships/${regRes.json?.user?.id}`,
    headers: { cookie: memberCookie },
    body: { planId: 'tahunan', status: 'Aktif' }
  });
  assert.equal(adminRoute.status, 403);

  const myMemRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/memberships/my',
    headers: { cookie: memberCookie }
  });
  assert.equal(myMemRes.status, 200);
  assert.equal(myMemRes.json?.data?.planId, null);
  assert.equal(myMemRes.json?.data?.status, 'Belum Aktif');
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

  // 0) QR palsu, kedaluwarsa, milik member lain, atau statis dari kamera -> 401 QR_INVALID
  const subject = `member:${activeMember.id}`;
  const badCodes = [
    `${activeMember.memberId}|TRISIS-DYN-TEST-ABCDEF1234567890`,
    `${activeMember.memberId}|${generateCheckInToken(subject, Date.now() - 5 * 60 * 1000).token}`,
    `${activeMember.memberId}|${generateCheckInToken('member:usr_lain').token}`,
    `${activeMember.memberId}|`,
    activeMember.memberId
  ];
  for (const qrCode of badCodes) {
    const badScan = await invokeApp(app, {
      method: 'POST',
      url: '/api/checkins/admin-scan',
      headers: { cookie: adminCookie },
      body: { qrCode }
    });
    assert.equal(badScan.status, 401, qrCode);
    assert.equal(badScan.json?.scanStatus, 'QR_INVALID');
    assert.equal(badScan.json?.member, undefined);
  }

  // 1) Scan pertama -> 201 ACTIVE, profil + sisa hari terhitung dari DB
  const scanActive = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: `${activeMember.memberId}|${generateCheckInToken(subject).token}` }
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
    body: { qrCode: activeMember.memberId, manual: true }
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
    body: { qrCode: activeMember.memberId, manual: true }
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

test('6. Admin Edit Operasional, Konten, Harga & Layout tersinkron penuh ke Beranda, Profil & Aktivasi Paket', async () => {
  const putCms = await invokeApp(app, {
    method: 'PUT',
    url: '/api/gym-settings',
    headers: { cookie: adminCookie },
    body: {
      isOpen: false,
      openingHours: '08.00 – 22.00 WIB',
      trainerOnDuty: 'Coach Hendra & Coach Nadya',
      currentOccupancy: 52,
      maxCapacity: 80,
      currentCrowdStatus: 'malam',
      crowdMalamTime: '19.00 - 22.00 WIB',
      crowdMalamPercent: 55,
      crowdMalamLabel: 'Ramai Kondusif',
      announcementActive: true,
      announcementText: 'Promo Akhir Tahun Aktif di Kasir!',
      heroTitle: 'Headline Uji Admin CMS',
      whatsappNumber: '0812-9999-8888',
      instagramHandle: '@trisis_bogor_official',
      addressText: 'Jl. Raya Caringin Bogor No. 88',
      pricePerVisit: 30000,
      priceMonthly: 115000,
      priceAnnual: 1100000,
      planMonthlyName: 'Paket Bulanan Promo Admin',
      profileHeroTitle: 'Profil Fisik Member Trisis',
      profileCoachNote: 'Update berat badan tiap pekan.',
      showLocationSection: false,
      showProfileBmiCard: false
    }
  });
  assert.equal(putCms.status, 200);

  // Endpoint publik Beranda & Portal Member menerima seluruh variabel baru
  const pubRes = await invokeApp(app, { method: 'GET', url: '/api/gym-settings' });
  assert.equal(pubRes.status, 200);
  const s = pubRes.json?.data;
  assert.equal(s?.isOpen, false);
  assert.equal(s?.openingHours, '08.00 – 22.00 WIB');
  assert.equal(s?.trainerOnDuty, 'Coach Hendra & Coach Nadya');
  assert.equal(s?.currentOccupancy, 52);
  assert.equal(s?.maxCapacity, 80);
  assert.equal(s?.currentCrowdStatus, 'malam');
  assert.equal(s?.crowdMalamTime, '19.00 - 22.00 WIB');
  assert.equal(s?.crowdMalamPercent, 55);
  assert.equal(s?.heroTitle, 'Headline Uji Admin CMS');
  assert.equal(s?.whatsappNumber, '0812-9999-8888');
  assert.equal(s?.instagramHandle, '@trisis_bogor_official');
  assert.equal(s?.pricePerVisit, 30000);
  assert.equal(s?.priceMonthly, 115000);
  assert.equal(s?.priceAnnual, 1100000);
  assert.equal(s?.planMonthlyName, 'Paket Bulanan Promo Admin');
  assert.equal(s?.profileHeroTitle, 'Profil Fisik Member Trisis');
  assert.equal(s?.showLocationSection, false);
  assert.equal(s?.showProfileBmiCard, false);

  // Paket yang diaktifkan Admin otomatis memakai nama & harga terbaru
  const createRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/memberships',
    headers: { cookie: adminCookie },
    body: { name: 'Member Harga Promo', email: 'harga.promo@example.com', planId: 'bulanan' }
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.json?.data?.planName, 'Paket Bulanan Promo Admin');
  const promoMembership = localStore.getMembershipByUserId(createRes.json?.data?.id);
  assert.equal(Number(promoMembership?.price_paid), 115000);
});

test('7. Admin Edit Member (Belum Aktif -> Aktif + Tanggal -> Scan QR -> Hapus Log Presensi -> Belum Aktif) tersinkron ke Portal Member', async () => {
  // 1) Member daftar akun baru mandiri (status awal: Belum Aktif)
  const regRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Fajar Member Baru',
      email: 'fajar.sync@example.com',
      phone: '081200001111',
      password: 'PasswordKuat123!'
    }
  });
  assert.equal(regRes.status, 201);
  const fajarCookie = extractSessionCookie(regRes);
  const fajarId = regRes.json?.user?.id;
  const fajarMemberId = regRes.json?.user?.memberId;

  // Sebelum diaktifkan Admin, scan QR kasir wajib menolak 403 UNPAID
  const scanBefore = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: fajarMemberId, manual: true }
  });
  assert.equal(scanBefore.status, 403);
  assert.equal(scanBefore.json?.scanStatus, 'UNPAID');

  // 2) Admin mengedit Fajar (mengubah nama, WA, mengaktifkan paket bulanan & set tanggal berlaku kustom)
  const editByAdmin = await invokeApp(app, {
    method: 'PUT',
    url: `/api/memberships/${fajarId}`,
    headers: { cookie: adminCookie },
    body: {
      name: 'Fajar Pratama Sync',
      phone: '081988887777',
      status: 'Aktif',
      planId: 'bulanan',
      planName: 'Paket Bulanan VIP Kasir',
      validUntilDate: '2027-08-17'
    }
  });
  assert.equal(editByAdmin.status, 200);

  // 3) Portal Member (/api/auth/me) langsung membaca nama, WA, paket & status Aktif terbaru dari Admin!
  const meAfterActivate = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: fajarCookie }
  });
  assert.equal(meAfterActivate.status, 200);
  assert.equal(meAfterActivate.json?.user?.name, 'Fajar Pratama Sync');
  assert.equal(meAfterActivate.json?.user?.phone, '081988887777');
  assert.equal(meAfterActivate.json?.user?.status, 'Aktif');
  assert.equal(meAfterActivate.json?.user?.hasPaid, true);
  assert.equal(meAfterActivate.json?.user?.planName, 'Paket Bulanan VIP Kasir');

  // 4) Kasir scan QR Fajar -> langsung 201 ACTIVE dengan tanggal berakhir 2027-08-17
  const scanAfter = await invokeApp(app, {
    method: 'POST',
    url: '/api/checkins/admin-scan',
    headers: { cookie: adminCookie },
    body: { qrCode: fajarMemberId, manual: true }
  });
  assert.equal(scanAfter.status, 201);
  assert.equal(scanAfter.json?.scanStatus, 'ACTIVE');
  assert.equal(scanAfter.json?.membership?.endDateIso, '2027-08-17');
  const createdCheckInId = scanAfter.json?.checkIn?.id;
  assert.ok(createdCheckInId);

  // 5) Portal Member (/api/checkins/my) langsung menampilkan log kehadiran dari Kasir
  const myCheckinsBeforeDel = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/my',
    headers: { cookie: fajarCookie }
  });
  assert.equal(myCheckinsBeforeDel.status, 200);
  assert.equal(myCheckinsBeforeDel.json?.data?.length, 1);

  // 6) Admin menghapus log presensi kasir -> riwayat di Portal Member langsung ikut bersih
  const delLog = await invokeApp(app, {
    method: 'DELETE',
    url: `/api/checkins/admin/${createdCheckInId}`,
    headers: { cookie: adminCookie }
  });
  assert.equal(delLog.status, 200);

  const myCheckinsAfterDel = await invokeApp(app, {
    method: 'GET',
    url: '/api/checkins/my',
    headers: { cookie: fajarCookie }
  });
  assert.equal(myCheckinsAfterDel.json?.data?.length, 0);

  // 7) Admin mengubah status Fajar kembali menjadi 'Belum Aktif' -> Portal Member & Scanner Kasir langsung ikut berubah
  const resetToUnpaid = await invokeApp(app, {
    method: 'PUT',
    url: `/api/memberships/${fajarId}`,
    headers: { cookie: adminCookie },
    body: { status: 'Belum Aktif' }
  });
  assert.equal(resetToUnpaid.status, 200);

  const meUnpaid = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: fajarCookie }
  });
  assert.equal(meUnpaid.json?.user?.status, 'Belum Aktif');
  assert.equal(meUnpaid.json?.user?.hasPaid, false);
});
