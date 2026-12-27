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
const SERVER_METRICS_FILE = path.resolve(__dirname, '../src/ml/metrics.json');
const CLIENT_METRICS_FILE = path.resolve(__dirname, '../../client/src/data/metrics.json');

const { default: app } = await import('../src/app.js');
const { randomForestModel } = await import('../src/ml/randomForestModel.js');

// Referensi keluaran aktual dari scikit-learn (ml/models/random_forest_split.pkl)
// yang dieksekusi langsung melalui Python StandardScaler (8 fitur numerik) + RandomForestClassifier.predict_proba (13 fitur)
const SKLEARN_PARITY_FIXTURES = [
  {
    label: 'Pria lean lanjutan, air 3.5L, Strength (PPL)',
    profile: { age: 24, weight: 76, height: 178, gender: 'male', fatPercentage: 11.5, waterIntake: 3.5, restingBpm: 56, experienceLevel: 'advanced', workoutType: 'Strength' },
    expectedClass: 'Push / Pull / Legs',
    expectedProbsPct: { 'Full Body': 0.0, 'Upper / Lower': 30.8, 'Push / Pull / Legs': 69.2 }
  },
  {
    label: 'Pria pemula BMI tinggi, lemak 33%, Cardio (Full Body)',
    profile: { age: 42, weight: 96, height: 170, gender: 'male', fatPercentage: 33.0, waterIntake: 1.8, restingBpm: 76, experienceLevel: 'beginner', workoutType: 'Cardio' },
    expectedClass: 'Full Body',
    expectedProbsPct: { 'Full Body': 98.1, 'Upper / Lower': 1.9, 'Push / Pull / Legs': 0.0 }
  },
  {
    label: 'Wanita menengah lemak 23%, air 2.6L, HIIT (Upper / Lower)',
    profile: { age: 28, weight: 60, height: 164, gender: 'female', fatPercentage: 23.0, waterIntake: 2.6, restingBpm: 63, experienceLevel: 'intermediate', workoutType: 'HIIT' },
    expectedClass: 'Upper / Lower',
    expectedProbsPct: { 'Full Body': 34.8, 'Upper / Lower': 65.2, 'Push / Pull / Legs': 0.0 }
  },
  {
    label: 'Pria menengah lemak 29.5%, air 2.1L, Yoga (Upper / Lower)',
    profile: { age: 35, weight: 84, height: 172, gender: 'male', fatPercentage: 29.5, waterIntake: 2.1, restingBpm: 68, experienceLevel: 'intermediate', workoutType: 'Yoga' },
    expectedClass: 'Upper / Lower',
    expectedProbsPct: { 'Full Body': 29.0, 'Upper / Lower': 71.0, 'Push / Pull / Legs': 0.0 }
  },
  {
    label: 'Wanita atletis lanjutan lemak 14.5%, air 3.2L, Strength (PPL)',
    profile: { age: 22, weight: 55, height: 165, gender: 'female', fatPercentage: 14.5, waterIntake: 3.2, restingBpm: 58, experienceLevel: 'advanced', workoutType: 'Strength' },
    expectedClass: 'Push / Pull / Legs',
    expectedProbsPct: { 'Full Body': 0.0, 'Upper / Lower': 22.7, 'Push / Pull / Legs': 77.3 }
  }
];

test('1. GET /api/recommendations/metrics sinkron persis dengan ml/reports/metrics.json (0% hardcode)', async () => {
  const rawMetricsText = fs.readFileSync(METRICS_FILE, 'utf8');
  assert.equal(fs.readFileSync(SERVER_METRICS_FILE, 'utf8'), rawMetricsText, 'server/src/ml/metrics.json wajib identik dengan ml/reports/metrics.json');
  assert.equal(fs.readFileSync(CLIENT_METRICS_FILE, 'utf8'), rawMetricsText, 'client/src/data/metrics.json wajib identik dengan ml/reports/metrics.json');

  const rawMetrics = JSON.parse(rawMetricsText);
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

  assert.ok(apiMetrics.majorityBaseline, 'majorityBaseline harus tersedia');
  assert.equal(apiMetrics.majorityBaseline.majorityClass, te.majority_class_baseline.majority_class);
  assert.equal(apiMetrics.majorityBaseline.accuracy, (te.majority_class_baseline.accuracy * 100).toFixed(1));
  assert.match(apiMetrics.labelDerivation || '', /Workout_Frequency/i);

  // Verifikasi benchmark empiris Kaggle (n=973) & model kalori sesi ikut diekspor
  assert.equal(apiMetrics.kaggleBenchmarks?.overall?.sample_count, 973);
  assert.ok(apiMetrics.sessionCalorieModel?.evaluation_test_set?.ridge_calibrated_estimator?.r2 > 0.80);
});

test('2. Paritas Inferensi JS (randomForestModel.js) vs Python scikit-learn (.pkl) identik pada seluruh 3 kelas split', () => {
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
