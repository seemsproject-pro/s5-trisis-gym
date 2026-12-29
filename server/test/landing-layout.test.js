import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../../client/src/${path}`, import.meta.url), 'utf8');
const landing = read('features/landing/GymLandingView.jsx');
const admin = read('features/admin/AdminDashboardView.jsx');

test('1. Urutan halaman utama: hero, paket, aplikasi, fasilitas, FAQ, lokasi, ajakan bergabung, footer', () => {
  const positions = [
    '<section id="hero"',
    '<section id="paket"',
    '<AppDownloadSection',
    '<section id="fasilitas"',
    '<section id="faq"',
    '<section id="lokasi"',
    'Siap Bergabung di Komunitas',
    'Bottom Copyright Bar'
  ].map((marker) => landing.indexOf(marker));
  assert.ok(positions.every((position) => position >= 0), `ada bagian yang hilang: ${positions}`);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});

test('2. Jam ramai, kalkulator, teks berjalan, dan pengumuman tidak ada lagi di halaman utama', () => {
  assert.doesNotMatch(landing, /simulasi|kalkulator biaya|crowd|marquee|announcement/i);
});

test('3. Panel Admin tidak menawarkan pengaturan untuk bagian yang sudah dihapus', () => {
  assert.doesNotMatch(admin, /crowd|showMarquee|kalkulator|4 Slot Waktu/i);
});
