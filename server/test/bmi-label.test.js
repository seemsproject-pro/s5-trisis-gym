import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { computeSystemPhysiology } from '../../client/src/features/profile/profileHelpers.js';

const at = (weight) => computeSystemPhysiology({ height: 170, weight });

test('1. Kategori BMI dan warnanya mengikuti angka BMI', () => {
  assert.deepEqual(
    [50, 65, 80, 90].map((weight) => [at(weight).bmiVal, at(weight).bmiCategory, at(weight).bmiTextColor]),
    [
      ['17.3', 'Berat Kurang', 'text-sky-400'],
      ['22.5', 'Normal / Ideal', 'text-emerald-400'],
      ['27.7', 'Berat Berlebih', 'text-amber-400'],
      ['31.1', 'Obesitas', 'text-rose-400']
    ]
  );
});

test('2. Halaman profil memakai kategori dari rumus yang sama, bukan teks tetap', () => {
  const profile = fs.readFileSync(new URL('../../client/src/features/profile/ProfileView.jsx', import.meta.url), 'utf8');
  assert.match(profile, /\{sys\.bmiCategory\}/);
  assert.doesNotMatch(profile, />\s*Ideal\s*</);
});
