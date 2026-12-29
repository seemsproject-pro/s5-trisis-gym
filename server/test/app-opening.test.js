import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../../client/${path}`, import.meta.url), 'utf8');

test('1. Layar pembuka hanya tampil di aplikasi, bukan di web', () => {
  assert.match(read('src/App.jsx'), /\{inApp && <OpeningScreen ready=\{\w+\} \/>\}/);
});

test('2. Layar pembuka menunggu data, tapi tidak pernah menahan member kalau internet lambat', async () => {
  const { openingDelay, OPENING_MIN_MS, OPENING_MAX_MS } = await import('../../client/src/utils/openingTiming.js');
  assert.ok(OPENING_MIN_MS >= 1000 && OPENING_MIN_MS <= 2200, 'animasi selesai tanpa bikin menunggu lama');
  assert.ok(OPENING_MAX_MS <= 5000, 'ada batas tunggu');
  assert.equal(openingDelay({ ready: true, elapsed: 0 }), OPENING_MIN_MS);
  assert.equal(openingDelay({ ready: true, elapsed: OPENING_MIN_MS + 300 }), 0);
  assert.equal(openingDelay({ ready: false, elapsed: 1000 }), OPENING_MAX_MS - 1000);
  assert.equal(openingDelay({ ready: false, elapsed: OPENING_MAX_MS + 1 }), 0);
});

test('3. Warna awal sama dengan layar pembuka Android supaya tidak berkedip', () => {
  // Salinan untuk hosting tidak membawa proyek Android, jadi di sana dipakai warna yang sama secara tertulis
  const configFile = new URL('../../client/capacitor.config.json', import.meta.url);
  const native = fs.existsSync(configFile) ? JSON.parse(fs.readFileSync(configFile, 'utf8')).plugins.SplashScreen.backgroundColor : '#07080C';
  assert.match(read('src/components/OpeningScreen.jsx'), /opening-screen/);
  const css = read('src/index.css');
  const rule = css.slice(css.indexOf('.opening-screen {'), css.indexOf('}', css.indexOf('.opening-screen {')));
  assert.ok(rule.toLowerCase().includes(native.slice(0, 7).toLowerCase()), rule);
});

test('4. Animasi mati kalau HP disetel kurangi gerakan', () => {
  const css = read('src/index.css');
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  for (const name of ['.opening-screen', '.page-enter', '.nav-marker', '.tick-pop']) assert.ok(reduced.includes(name), name);
});
