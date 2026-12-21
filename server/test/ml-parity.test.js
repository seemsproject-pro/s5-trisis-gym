import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { invokeApp } from './helpers/httpTestClient.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_ml_parity_secret_key_32bytes_min';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const METRICS_FILE = path.resolve(__dirname, '../../ml/reports/metrics.json');

const { default: app } = await import('../src/app.js');
const { randomForestModel } = await import('../src/ml/randomForestModel.js');

// Referensi keluaran aktual dari scikit-learn (ml/models/random_forest_split.pkl)
// yang dieksekusi langsung melalui Python StandardScaler + RandomForestClassifier.predict_proba
const SKLEARN_PARITY_FIXTURES = [
  {
    label: 'Pria lean atletis, air 3.5L, Strength (PPL)',
    profile: { age: 24, weight: 76, height: 178, gender: 'male', fatPercentage: 11.5, waterIntake: 3.5, restingBpm: 56, workoutType: 'Strength' },
    expectedClass: 'Push / Pull / Legs',
    expectedProbsPct: { 'Full Body': 3.0, 'Upper / Lower': 35.8, 'Push / Pull / Legs': 61.3 }
  },
  {
    label: 'Pria dewasa BMI tinggi, lemak 33%, Cardio (Full Body)',
    profile: { age: 42, weight: 96, height: 170, gender: 'male', fatPercentage: 33.0, waterIntake: 1.8, restingBpm: 76, workoutType: 'Cardio' },
    expectedClass: 'Full Body',
    expectedProbsPct: { 'Full Body': 59.8, 'Upper / Lower': 39.4, 'Push / Pull / Legs': 0.8 }
  },
  {
    label: 'Wanita aktif lemak 18%, air 2.8L, HIIT',
    profile: { age: 28, weight: 58, height: 162, gender: 'female', fatPercentage: 18.0, waterIntake: 2.8, restingBpm: 65, workoutType: 'HIIT' },
    expectedClass: 'Push / Pull / Legs',
    expectedProbsPct: { 'Full Body': 4.2, 'Upper / Lower': 34.1, 'Push / Pull / Legs': 61.7 }
  },
  {
    label: 'Pria sedang lemak 21%, air 2.5L, Yoga',
    profile: { age: 30, weight: 72, height: 174, gender: 'male', fatPercentage: 21.0, waterIntake: 2.5, restingBpm: 68, workoutType: 'Yoga' },
    expectedClass: 'Full Body',
    expectedProbsPct: { 'Full Body': 59.5, 'Upper / Lower': 40.0, 'Push / Pull / Legs': 0.4 }
  },
  {
    label: 'Wanita atletis lemak 14.5%, air 3.2L, Strength',
    profile: { age: 22, weight: 55, height: 165, gender: 'female', fatPercentage: 14.5, waterIntake: 3.2, restingBpm: 58, workoutType: 'Strength' },
    expectedClass: 'Push / Pull / Legs',
    expectedProbsPct: { 'Full Body': 6.8, 'Upper / Lower': 24.5, 'Push / Pull / Legs': 68.7 }
  }
];

test('1. GET /api/recommendations/metrics sinkron persis dengan ml/reports/metrics.json (tanpa hardcode)', async () => {
  const rawMetrics = JSON.parse(fs.readFileSync(METRICS_FILE, 'utf8'));
  const te = rawMetrics.test_set_evaluation;

  const res = await invokeApp(app, { method: 'GET', url: '/api/recommendations/metrics' });
  assert.equal(res.status, 200);
  assert.equal(res.json?.success, true);

  const apiMetrics = res.json.data;
  assert.equal(apiMetrics.accuracy, (te.accuracy * 100).toFixed(1));
  assert.equal(apiMetrics.balancedAccuracy, (te.balanced_accuracy * 100).toFixed(1));
  assert.equal(apiMetrics.f1Score, (te.f1_macro * 100).toFixed(1));
  assert.equal(apiMetrics.weightedF1, (te.f1_weighted * 100).toFixed(1));
  assert.deepEqual(apiMetrics.confusionMatrix, te.confusion_matrix);

  // Verifikasi majority class baseline & derivasi label ikut diteruskan
  assert.ok(apiMetrics.majorityBaseline, 'majorityBaseline harus tersedia');
  assert.equal(apiMetrics.majorityBaseline.majorityClass, te.majority_class_baseline.majority_class);
  assert.equal(apiMetrics.majorityBaseline.accuracy, (te.majority_class_baseline.accuracy * 100).toFixed(1));
  assert.match(apiMetrics.labelDerivation || '', /Workout_Frequency/i);
});

test('2. Paritas Inferensi JS (randomForestModel.js) vs Python scikit-learn (.pkl) identik pada 5 profil uji', () => {
  for (const fx of SKLEARN_PARITY_FIXTURES) {
    const result = randomForestModel.predictWorkoutSplit(fx.profile);
    assert.equal(
      result.recommendedSplit,
      fx.expectedClass,
      `Prediksi kelas JS harus identik dengan Python untuk: ${fx.label}`
    );

    for (const cls of ['Full Body', 'Upper / Lower', 'Push / Pull / Legs']) {
      const diff = Math.abs(result.probabilities[cls] - fx.expectedProbsPct[cls]);
      assert.ok(
        diff <= 0.15,
        `Selisih probabilitas JS vs Python pada ${fx.label} (${cls}) terlalu besar: JS=${result.probabilities[cls]} vs Py=${fx.expectedProbsPct[cls]}`
      );
    }
  }
});
