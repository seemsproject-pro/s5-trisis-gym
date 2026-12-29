import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../../client/src/features/recommendations/${path}`, import.meta.url), 'utf8');
const view = read('RecommendationsView.jsx');
const workout = read('WorkoutPlan.jsx');
const nutrition = read('NutritionPlan.jsx');
const lab = view.slice(view.indexOf("{activeTab === 'ml_lab' && ("));
const header = view.slice(view.indexOf('<h1'), view.indexOf('TAB 3: LAB'));

test('1. Tab latihan dan nutrisi bebas istilah teknis', () => {
  for (const [name, source] of Object.entries({ workout, nutrition, header })) {
    assert.equal(source.match(/Random Forest|Kaggle|Confidence|IQR|Kohort|TDEE|Dataset|formulaDetails/i)?.[0], undefined, name);
  }
});

test('2. Seluruh info teknis tetap ada di Lab ML', () => {
  for (const text of [
    'evaluationMetrics.accuracy',
    'workoutSplit.confidence',
    'workoutSplit.probabilities',
    'workoutSplit.focusNotes',
    'kaggleCohort.durationIqrMinutes',
    'kaggleNutritionRef.weeklyGymCalories',
    'calEval.mae_kcal',
    'macroEstimates.tdee',
    'macroEstimates.formulaDetails',
    'proteinMultiplierDisplay',
    'setIsEvaluationModalOpen(true)'
  ]) {
    assert.ok(lab.includes(text), `hilang dari Lab ML: ${text}`);
  }
});

test('3. Metode dan batasan rekomendasi tetap disebut di dekat hasilnya', () => {
  assert.match(workout, /model rekomendasi/);
  assert.match(workout, /pelatih/);
  assert.match(nutrition, /Estimasi baseline/);
  assert.match(nutrition, /Mifflin-St Jeor/);
  assert.match(nutrition, /[Bb]ukan pengganti konsultasi ahli gizi/);
});

test('4. Foto program ringan untuk HP', () => {
  const dir = new URL('../../client/public/images/program/', import.meta.url);
  const heavy = fs.readdirSync(dir).filter((file) => fs.statSync(new URL(file, dir)).size > 200 * 1024);
  assert.deepEqual(heavy, []);
});
