import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const profile = read('client/src/features/profile/ProfileView.jsx');
const notifications = read('client/src/features/profile/NotificationSettingsCard.jsx');
const admin = read('client/src/features/admin/AdminDashboardView.jsx');
const controller = read('server/src/controllers/profileController.js');

test('1. Profil berupa daftar, bukan kumpulan kotak kecil', () => {
  assert.doesNotMatch(profile, /bg-zinc-950|grid-cols-4|text-\[1[01]px\]/);
  assert.doesNotMatch(notifications, /bg-zinc-950|text-\[1[01]px\]/);
  assert.match(profile, /<dl className="divide-y/);
});

test('2. Urutan bagian: paket, data diri, target latihan, data tubuh, keluar', () => {
  const order = ['Paket membership', 'Data diri', 'Target latihan', 'Data tubuh', 'Keluar dari akun'].map((text) => profile.indexOf(text));
  assert.ok(order.every((position) => position > 0), String(order));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('3. Semua data member tetap tampil', () => {
  for (const field of [
    'user?.memberId', 'user?.planName', 'user?.joinedDate', 'user?.validUntil',
    'general.email', 'general.phone', 'general.emergencyContact', 'general.address',
    'fitness.fitnessGoal', 'fitness.experienceLevel', 'fitness.daysPerWeek', 'fitness.workoutType',
    'fitness.age', 'fitness.gender', 'fitness.height', 'fitness.weight', 'fitness.fatPercentage',
    'fitness.waterIntake', 'fitness.restingBpm', 'fitness.medicalNotes', 'sys.bmiVal', 'sys.minNormalKg'
  ]) {
    assert.ok(profile.includes(field), `hilang: ${field}`);
  }
});

test('4. Data tubuh bawaan sistem tidak ditampilkan seolah isian member', () => {
  assert.match(controller, /fitnessFilled: Boolean\(p\) && !explicitIncomplete/);
  assert.match(profile, /profile\?\.fitnessFilled/);
  assert.match(profile, /Belum diisi/);
});

test('5. Pengaturan admin hanya berisi teks yang masih tampil di Profil', () => {
  assert.doesNotMatch(admin, /profileHeroTitle|profileHeroSubtitle/);
  assert.match(admin, /profileCoachNote/);
  assert.match(profile, /gymSettings\?\.profileCoachNote/);
  assert.match(profile, /showProfileBmiCard !== false/);
});
