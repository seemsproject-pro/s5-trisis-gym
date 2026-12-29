import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clientRandomForest } from '../../client/src/services/randomForestClient.js';
import { photosForSchedule } from '../../client/src/utils/workoutPhotos.js';

const publicDir = new URL('../../client/public', import.meta.url);
const plans = [];
for (const split of ['Full Body', 'Upper / Lower', 'Push / Pull / Legs']) {
  for (const type of ['strength', 'cardio', 'hiit', 'yoga']) {
    for (const days of [2, 3, 4, 5, 6]) {
      plans.push({ label: `${split}, ${type}, ${days} hari`, days: clientRandomForest.getSplitSchedule(split, days, type).days });
    }
  }
}

test('1. Setiap sesi memakai foto dari salah satu gerakannya sendiri', () => {
  for (const { label, days } of plans) {
    photosForSchedule(days).forEach((photo, index) => {
      assert.ok(days[index].exercises.includes(photo.exercise), `${label}: ${days[index].name}`);
      assert.ok(fs.existsSync(new URL(`.${photo.src}`, `${publicDir}/`)), photo.src);
    });
  }
});

test('2. Tidak ada foto kembar dalam satu program mingguan', () => {
  for (const { label, days } of plans) {
    const sources = photosForSchedule(days).map((photo) => photo.src);
    assert.equal(new Set(sources).size, days.length, label);
  }
});

test('3. Gerakan yang belum dikenal tetap mendapat foto', () => {
  const [photo] = photosForSchedule([{ exercises: ['Gerakan baru'] }]);
  assert.ok(fs.existsSync(new URL(`.${photo.src}`, `${publicDir}/`)));
});
