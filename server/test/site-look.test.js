import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const clientDir = fileURLToPath(new URL('../../client/', import.meta.url));
const read = (file) => fs.readFileSync(path.join(clientDir, file), 'utf8');
const sources = fs
  .readdirSync(path.join(clientDir, 'src'), { recursive: true })
  .filter((file) => file.endsWith('.jsx'))
  .map((file) => ({ file: file.replaceAll('\\', '/'), code: read(path.join('src', file)) }));

const using = (pattern, list = sources) => list.filter(({ code }) => pattern.test(code)).map(({ file }) => file);

test('1. Tidak ada titik berkedip, cahaya, kaca buram, atau tulisan raksasa di latar', () => {
  assert.deepEqual(using(/status-dot-live|glow-ambient|animate-pulse-glow/), []);
  assert.deepEqual(using(/backdrop-blur|drop-shadow|shadow-\[/), []);
  assert.deepEqual(using(/text-\[\d+vw\]/), []);
  const css = read('src/index.css');
  for (const block of ['.card-luxury', '.btn-gold-luxury']) {
    const rule = css.slice(css.indexOf(`\n${block} {`), css.indexOf('}', css.indexOf(`\n${block} {`)));
    assert.ok(rule.length > 10, `${block} tidak ditemukan`);
    assert.doesNotMatch(rule, /gradient|backdrop-filter|box-shadow/, `${block} harus warna polos`);
  }
});

test('2. Tulisan halaman minimal 12 px dan tidak huruf besar semua', () => {
  assert.deepEqual(using(/text-\[(8|9|10|11)px\]/), []);
  assert.deepEqual(using(/tracking-widest|\buppercase\b/), []);
});

test('3. Tebal huruf biasa ikut diunduh supaya isi halaman tidak ikut tebal', () => {
  assert.match(read('index.html'), /Plus\+Jakarta\+Sans:wght@400;500;600;700;800/);
});

test('4. Menu member rapi: tombol keluar cuma di Profil dan menu samping laptop', () => {
  assert.doesNotMatch(read('src/components/Header.jsx'), /header-logout/);
  assert.match(read('src/components/SideNav.jsx'), /sidenav-logout/);
  assert.match(read('src/features/profile/ProfileView.jsx'), /Keluar dari akun/);
});

test('5. Kata teknis tidak tampil ke pengunjung, member, atau kasir', () => {
  const shown = sources.filter(({ file }) => !file.endsWith('GoogleCloudConfigModal.jsx'));
  assert.deepEqual(using(/>[^<>{}]*(MySQL|HMAC|HttpOnly|JWT|RBAC)[^<>{}]*</, shown), []);
});

test('6. Riwayat aktivitas dikelompokkan per hari dengan urutan tetap', async () => {
  const { groupByDay } = await import('../../client/src/utils/activityGroups.js');
  const groups = groupByDay([
    { id: 'a', timestamp: 'Kemarin, 17:45 WIB' },
    { id: 'b', timestamp: 'Kemarin, 08:00 WIB' },
    { id: 'c', timestamp: '10 Okt 2026, 14:20 WIB' },
    { id: 'd' }
  ]);
  assert.deepEqual(
    groups.map(({ day, items }) => [day, items.map(({ id, time }) => [id, time])]),
    [
      ['Kemarin', [['a', '17:45 WIB'], ['b', '08:00 WIB']]],
      ['10 Okt 2026', [['c', '14:20 WIB']]],
      ['Sebelumnya', [['d', '']]]
    ]
  );
});

test('7. Tidak ada emoji hiasan di halaman; hasil scan kasir satu kartu tanpa kotak di dalam kotak', () => {
  const pages = sources.filter(({ file }) => !file.endsWith('GeminiCoachModal.jsx'));
  assert.deepEqual(using(/[\u{1F300}-\u{1FAFF}\u2705\u274C\u26A0]/u, pages), []);
  const card = read('src/components/AdminScanResultCard.jsx');
  assert.doesNotMatch(card, /font-mono|bg-emerald-950|bg-rose-950/);
  for (const text of ['Silakan masuk', 'Boleh masuk, sudah absen hari ini', 'paket sudah berakhir', 'belum bayar paket']) {
    assert.ok(card.includes(text), `Status "${text}" hilang dari hasil scan`);
  }
});
