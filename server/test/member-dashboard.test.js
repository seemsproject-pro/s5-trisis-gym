import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { summarizeWeek, pickWorkoutSession } from '../../client/src/utils/weeklyProgress.js';

const read = (path) => fs.readFileSync(new URL(`../../client/src/${path}`, import.meta.url), 'utf8');
const visits = (...keys) => keys.map((dateKey) => ({ dateKey }));
const TUESDAY = new Date('2026-12-29T03:00:00Z');

test('1. Progres minggu ini hanya menghitung Senin sampai hari ini, sekali per hari', () => {
  const week = summarizeWeek(
    visits('2026-12-29', '2026-12-28', '2026-12-28', '2026-12-27', '2026-10-11'),
    TUESDAY
  );
  assert.equal(week.count, 2);
  assert.equal(week.trainedToday, true);
  assert.equal(week.todayIndex, 1);
  assert.deepEqual(week.days, [true, true, false, false, false, false, false]);
});

test('2. Pergantian minggu mengikuti jam WIB, termasuk saat pergantian tahun', () => {
  const sundayNight = summarizeWeek(visits('2027-01-03'), new Date('2027-01-03T16:59:00Z'));
  const mondayMidnight = summarizeWeek(visits('2027-01-03'), new Date('2027-01-03T17:00:00Z'));
  const newYear = summarizeWeek(visits('2026-12-31', '2027-01-01'), new Date('2027-01-01T03:00:00Z'));
  assert.deepEqual([sundayNight.count, sundayNight.todayIndex], [1, 6]);
  assert.deepEqual([mondayMidnight.count, mondayMidnight.todayIndex], [0, 0]);
  assert.equal(newYear.count, 2);
});

test('3. Data kosong atau tanpa tanggal tidak dihitung', () => {
  assert.equal(summarizeWeek(undefined, TUESDAY).count, 0);
  assert.equal(summarizeWeek([{ date: '29 Des 2026' }, null], TUESDAY).count, 0);
});

test('4. Latihan hari ini mengikuti jumlah sesi minggu ini', () => {
  const schedule = ['A', 'B', 'C'];
  const pick = (count, trainedToday) => pickWorkoutSession(schedule, { count, trainedToday });
  assert.deepEqual(pick(0, false), { number: 1, plan: 'A', completed: false });
  assert.deepEqual(pick(1, true), { number: 1, plan: 'A', completed: false });
  assert.deepEqual(pick(1, false), { number: 2, plan: 'B', completed: false });
  assert.deepEqual(pick(3, true), { number: 3, plan: 'C', completed: false });
  assert.deepEqual(pick(3, false), { number: 3, plan: 'C', completed: true });
  assert.equal(pickWorkoutSession([], { count: 0, trainedToday: false }), null);
});

test('5. Beranda member ringkas: tanpa istilah teknis, makro, BMI, dan pintasan ganda', () => {
  const dashboard = read('features/dashboard/DashboardView.jsx');
  assert.doesNotMatch(dashboard, /Random Forest|Confidence|Mifflin|TDEE|macroEstimates|bmi|Tips Coach|currentStreak/i);
  const order = ['getTimeGreeting()}', 'Tampilkan QR Masuk Gym', 'Latihan hari ini', 'Minggu ini'].map((text) => dashboard.lastIndexOf(text));
  assert.ok(order.every((position) => position >= 0), `ada bagian yang hilang: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('6. Pengumuman, pilihan paket, dan pengingat profil tetap ada di Beranda member', () => {
  const dashboard = read('features/dashboard/DashboardView.jsx');
  for (const text of ['announcementActive', 'dashboard-choose-plan', 'profileCompleted === false', 'showMemberActivityRing', 'showMemberDigitalPass', 'showMemberWorkoutPreview']) {
    assert.ok(dashboard.includes(text), `hilang: ${text}`);
  }
});

test('7. Panel Admin tidak menawarkan teks dan kartu yang sudah tidak ada di Beranda member', () => {
  assert.doesNotMatch(read('features/admin/AdminDashboardView.jsx'), /dashboardSubtitle|dashboardCoachTip|showMemberMacroPreview/);
});

test('8. Semua gambar lokal yang dipakai tampilan benar-benar ada', () => {
  const src = new URL('../../client/src/', import.meta.url);
  const missing = fs.readdirSync(src, { recursive: true })
    .filter((file) => file.endsWith('.jsx'))
    .flatMap((file) => [...fs.readFileSync(new URL(file.replaceAll('\\', '/'), src), 'utf8').matchAll(/['"](\/[\w./-]+\.(?:jpg|png|webp|svg))['"]/g)].map((match) => match[1]))
    .filter((path) => !fs.existsSync(new URL(`../../client/public${path}`, import.meta.url)));
  assert.deepEqual(missing, []);
});
