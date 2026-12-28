import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JWT } from 'google-auth-library';
import { invokeApp, extractSessionCookie } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_notif_${crypto.randomUUID()}.json`);
const MEMBER_PASSWORD = crypto.randomBytes(12).toString('hex');
const ADMIN_PASSWORD = crypto.randomBytes(12).toString('hex');
const SERVICE_ACCOUNT = JSON.stringify({
  project_id: 'proyek-uji',
  client_email: 'uji@proyek-uji.iam.gserviceaccount.com',
  private_key: 'kunci-uji'
});
process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.ADMIN_SEED_PASSWORD = ADMIN_PASSWORD;
process.env.MEMBER_SEED_PASSWORD = MEMBER_PASSWORD;
process.env.FIREBASE_SERVICE_ACCOUNT = SERVICE_ACCOUNT;

const { default: app } = await import('../src/app.js');
const { localStore } = await import('../src/config/localStore.js');
const { runDailyReminders, notifyCheckIn } = await import('../src/services/notificationService.js');

const MEMBER = 'usr_m_089';
const token = (name) => `${name}:`.padEnd(140, 'x');

// Batas luar: server Google. Semua yang lain memakai kode asli.
const sent = [];
let respond = () => ({ status: 200, body: { name: 'projects/proyek-uji/messages/1' } });
mock.method(JWT.prototype, 'getAccessToken', async () => ({ token: 'akses-uji' }));
mock.method(globalThis, 'fetch', async (url, init) => {
  const { message } = JSON.parse(init.body);
  sent.push({ url: String(url), auth: init.headers.Authorization, ...message });
  const { status, body } = respond(message);
  return new Response(JSON.stringify(body), { status });
});

const unregistered = {
  status: 404,
  body: { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }
};

async function login(email, password) {
  const res = await invokeApp(app, { method: 'POST', url: '/api/auth/login', body: { email, password } });
  assert.equal(res.status, 200);
  return extractSessionCookie(res);
}
const memberCookie = await login('budi.santoso@trisisgym.com', MEMBER_PASSWORD);
const adminCookie = await login('admin@trisisgym.com', ADMIN_PASSWORD);

const call = (cookie, method, url, body) =>
  invokeApp(app, { method, url, headers: { cookie }, body });

async function waitForSent(count) {
  for (let i = 0; i < 50 && sent.length < count; i += 1) await new Promise((r) => setTimeout(r, 10));
  return sent.length;
}

function setMembership(endDate, extra = {}) {
  const data = localStore.get();
  data.memberships = [
    { id: 'mem_uji', user_id: MEMBER, plan_id: 'bulanan', plan_name: 'Paket Bulanan', status: 'active', start_date: '2026-11-01', end_date: endDate, ...extra }
  ];
}
const setLastCheckIn = (date) => {
  localStore.get().checkins = date
    ? [{ id: 'chk_uji', user_id: MEMBER, member_id: 'TRISIS-2026-089', checkin_date: date, checkin_time: '17:00:00' }]
    : [];
};

test.beforeEach(() => {
  sent.length = 0;
  respond = () => ({ status: 200, body: {} });
  process.env.FIREBASE_SERVICE_ACCOUNT = SERVICE_ACCOUNT;
  const data = localStore.get();
  data.push_devices = [];
  data.notification_preferences = {};
  data.notification_log = {};
  setMembership('2027-06-01');
  setLastCheckIn('2026-12-01');
});
test.after(() => fs.rmSync(TEST_DB_FILE, { force: true }));

const register = (value, cookie = memberCookie) => call(cookie, 'POST', '/api/notifications/device', { token: value });

test('1. HP hanya bisa didaftarkan setelah login dan dengan token yang masuk akal', async () => {
  assert.equal((await register(token('a'), '')).status, 401);
  assert.equal((await register('pendek')).status, 400);
  assert.equal((await register(`${token('a')}<script>`)).status, 400);
  assert.equal((await register({ jahat: true })).status, 400);
  assert.equal((await register(token('a'))).status, 200);
  assert.deepEqual(localStore.get().push_devices.map((d) => d.user_id), [MEMBER]);
});

test('2. HP yang dipakai akun lain berpindah pemilik, bukan menerima notifikasi dua akun', async () => {
  await register(token('a'), adminCookie);
  await register(token('a'));
  assert.deepEqual(localStore.get().push_devices.map((d) => d.user_id), [MEMBER]);
});

test('3. Satu akun menyimpan maksimal 5 HP terbaru', async () => {
  for (const name of ['a', 'b', 'c', 'd', 'e', 'f']) await register(token(name));
  const tokens = localStore.get().push_devices.map((d) => d.token);
  assert.equal(tokens.length, 5);
  assert.ok(!tokens.includes(token('a')));
});

test('4. Logout melepas HP milik sendiri saja', async () => {
  await register(token('a'));
  await call(adminCookie, 'POST', '/api/notifications/device/remove', { token: token('a') });
  assert.equal(localStore.get().push_devices.length, 1);
  await call(memberCookie, 'POST', '/api/notifications/device/remove', { token: token('a') });
  assert.equal(localStore.get().push_devices.length, 0);
});

test('5. Scan kasir mengirim notifikasi ke HP member dan tercatat di status hari ini', async () => {
  await register(token('a'));
  const before = await call(memberCookie, 'GET', '/api/checkins/today');
  assert.deepEqual(before.json.data, { checkedIn: false, time: null });

  const scan = await call(adminCookie, 'POST', '/api/checkins/admin-scan', { qrCode: 'TRISIS-2026-089', manual: true });
  assert.equal(scan.status, 201);
  assert.equal(await waitForSent(1), 1);
  assert.equal(sent[0].url, 'https://fcm.googleapis.com/v1/projects/proyek-uji/messages:send');
  assert.equal(sent[0].auth, 'Bearer akses-uji');
  assert.equal(sent[0].token, token('a'));
  assert.equal(sent[0].data.type, 'checkin');
  assert.equal(sent[0].android.priority, 'HIGH');
  assert.match(sent[0].notification.body, /\d{2}:\d{2} WIB/);

  const after = await call(memberCookie, 'GET', '/api/checkins/today');
  assert.equal(after.json.data.checkedIn, true);
  assert.match(after.json.data.time, /^\d{2}:\d{2} WIB$/);

  await call(adminCookie, 'POST', '/api/checkins/admin-scan', { qrCode: 'TRISIS-2026-089', manual: true });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 1, 'scan ganda tidak mengirim lagi');
});

test('6. Presensi manual dari admin juga mengirim notifikasi', async () => {
  await register(token('a'));
  const res = await call(adminCookie, 'POST', '/api/checkins/admin', { userId: MEMBER });
  assert.equal(res.status, 201);
  assert.equal(await waitForSent(1), 1);
});

test('7. Scan tetap berhasil walau Google bermasalah atau Firebase belum dipasang', async () => {
  await register(token('a'));
  respond = () => {
    throw new Error('jaringan putus');
  };
  assert.equal((await call(adminCookie, 'POST', '/api/checkins/admin-scan', { qrCode: 'TRISIS-2026-089', manual: true })).status, 201);
  await waitForSent(1);
  assert.equal(localStore.get().push_devices.length, 1, 'gangguan sementara tidak menghapus HP');

  sent.length = 0;
  setLastCheckIn(null);
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  assert.equal((await call(adminCookie, 'POST', '/api/checkins/admin-scan', { qrCode: 'TRISIS-2026-089', manual: true })).status, 201);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 0);
});

test('8. HP yang sudah menghapus aplikasi dilepas dari daftar', async () => {
  await register(token('a'));
  await register(token('b'));
  respond = (message) => (message.token === token('a') ? unregistered : { status: 200, body: {} });
  await notifyCheckIn(MEMBER, '17.05 WIB');
  assert.deepEqual(localStore.get().push_devices.map((d) => d.token), [token('b')]);
});

const morning = (date) => new Date(`${date}T09:30:00+07:00`);

test('9. Pengingat paket dikirim 3 hari sebelum habis dan di hari terakhir, masing-masing sekali', async () => {
  await register(token('a'));
  setMembership('2026-12-31');
  setLastCheckIn('2026-12-27');

  await runDailyReminders(morning('2026-12-27'));
  assert.equal(sent.length, 0);
  await runDailyReminders(morning('2026-12-28'));
  await runDailyReminders(morning('2026-12-28'));
  await runDailyReminders(morning('2026-12-29'));
  assert.equal(sent.length, 1);
  assert.match(sent[0].notification.body, /3 hari lagi/);
  assert.equal(sent[0].data.type, 'membership');

  await runDailyReminders(morning('2026-12-31'));
  await runDailyReminders(morning('2027-01-01'));
  assert.equal(sent.length, 2);
  assert.match(sent[1].notification.title, /[Hh]ari terakhir/);
});

test('10. Pengingat yang terlewat menyebut sisa hari yang sebenarnya, dan perpanjangan membatalkannya', async () => {
  await register(token('a'));
  setMembership('2026-12-31');
  await runDailyReminders(morning('2026-12-29'));
  assert.match(sent[0].notification.body, /2 hari lagi/);

  sent.length = 0;
  setMembership('2027-01-31');
  setLastCheckIn('2026-12-30');
  await runDailyReminders(morning('2026-12-31'));
  assert.equal(sent.length, 0);
});

test('11. Pengingat latihan dikirim setelah 5 hari absen, sekali per jeda', async () => {
  await register(token('a'));
  setLastCheckIn('2026-12-20');
  await runDailyReminders(morning('2026-12-24'));
  assert.equal(sent.length, 0);
  await runDailyReminders(morning('2026-12-25'));
  await runDailyReminders(morning('2026-12-26'));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].data.type, 'training');

  setLastCheckIn('2026-12-27');
  await runDailyReminders(morning('2027-01-01'));
  assert.equal(sent.length, 2);
});

test('12. Tidak ada pengingat di luar jam 9-20 WIB, untuk paket nonaktif, atau paket sekali datang', async () => {
  await register(token('a'));
  setMembership('2026-12-31');
  await runDailyReminders(new Date('2026-12-31T08:59:00+07:00'));
  await runDailyReminders(new Date('2026-12-31T20:00:00+07:00'));
  setMembership('2026-12-31', { status: 'inactive' });
  await runDailyReminders(morning('2026-12-31'));
  setMembership('2026-12-31', { plan_id: 'per_visit' });
  await runDailyReminders(morning('2026-12-31'));
  assert.equal(sent.length, 0);
});

test('13. Pengingat yang gagal terkirim dicoba lagi berikutnya', async () => {
  await register(token('a'));
  setMembership('2026-12-31');
  respond = () => ({ status: 503, body: {} });
  await runDailyReminders(morning('2026-12-31'));
  respond = () => ({ status: 200, body: {} });
  await runDailyReminders(morning('2026-12-31'));
  await runDailyReminders(morning('2026-12-31'));
  assert.equal(sent.length, 2);
});

test('14. Member bisa mematikan pengingat dan promo tanpa mematikan notifikasi scan', async () => {
  await register(token('a'));
  const initial = await call(memberCookie, 'GET', '/api/notifications/preferences');
  assert.deepEqual(initial.json.data, { configured: true, promo: true, reminder: true });

  assert.equal((await call(memberCookie, 'PUT', '/api/notifications/preferences', { promo: 'tidak' })).status, 400);
  const saved = await call(memberCookie, 'PUT', '/api/notifications/preferences', { promo: false, reminder: false });
  assert.deepEqual(saved.json.data, { configured: true, promo: false, reminder: false });

  setMembership('2026-12-31');
  await runDailyReminders(morning('2026-12-31'));
  const promo = await call(adminCookie, 'POST', '/api/notifications/promo', { title: 'Promo', body: 'Diskon akhir tahun' });
  assert.equal(promo.json.data.total, 0);
  assert.equal(sent.length, 0);

  await notifyCheckIn(MEMBER, '17.05 WIB');
  assert.equal(sent.length, 1);
});

test('15. Promo hanya bisa dikirim admin, isinya divalidasi, dan hasilnya dihitung jujur', async () => {
  await register(token('a'));
  await register(token('b'));
  const promo = { title: 'Promo Akhir Tahun', body: 'Diskon 20% sampai 31 Desember' };
  assert.equal((await call(memberCookie, 'POST', '/api/notifications/promo', promo)).status, 403);
  assert.equal((await call(memberCookie, 'GET', '/api/notifications/promo/audience')).status, 403);
  assert.equal((await call(adminCookie, 'POST', '/api/notifications/promo', { ...promo, title: '  ' })).status, 400);
  assert.equal((await call(adminCookie, 'POST', '/api/notifications/promo', { ...promo, body: 'x'.repeat(181) })).status, 400);
  assert.equal(sent.length, 0);

  const audience = await call(adminCookie, 'GET', '/api/notifications/promo/audience');
  assert.deepEqual(audience.json.data, { configured: true, devices: 2, members: 1 });

  respond = (message) => (message.token === token('a') ? unregistered : { status: 200, body: {} });
  const res = await call(adminCookie, 'POST', '/api/notifications/promo', promo);
  assert.deepEqual(res.json.data, { total: 2, sent: 1, failed: 1 });
  assert.equal(sent[0].notification.title, promo.title);
  assert.equal(sent[0].data.type, 'promo');
});

test('16. Tanpa Firebase, promo ditolak dengan alasan yang jelas', async () => {
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  const res = await call(adminCookie, 'POST', '/api/notifications/promo', { title: 'Promo', body: 'Isi promo' });
  assert.equal(res.status, 503);
  assert.equal(res.json.code, 'PUSH_NOT_CONFIGURED');
  process.env.FIREBASE_SERVICE_ACCOUNT = 'bukan json';
  assert.equal((await call(memberCookie, 'GET', '/api/notifications/preferences')).json.data.configured, false);
});

test('17. Kunci Firebase boleh berupa JSON atau base64', async () => {
  process.env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(SERVICE_ACCOUNT).toString('base64');
  await register(token('a'));
  await notifyCheckIn(MEMBER, '17.05 WIB');
  assert.equal(sent.length, 1);
});

test('18. Menghapus member ikut menghapus HP dan pilihannya', async () => {
  await register(token('a'));
  const data = localStore.get();
  data.users.push({ ...data.users.find((u) => u.id === MEMBER), id: 'usr_hapus', email: 'hapus@contoh.test', member_id: 'TRISIS-UJI-1' });
  data.push_devices.push({ user_id: 'usr_hapus', token: token('h'), updated_at: '2026-12-01' });
  data.notification_preferences.usr_hapus = { promo: false, reminder: true };
  localStore.deleteUser('usr_hapus');
  assert.deepEqual(localStore.get().push_devices.map((d) => d.user_id), [MEMBER]);
  assert.equal(localStore.get().notification_preferences.usr_hapus, undefined);
});
