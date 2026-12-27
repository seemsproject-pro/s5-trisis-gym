import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { invokeApp } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_hostinger_test_${crypto.randomUUID()}.json`);
const TEST_JWT_SECRET = `hostinger_test_jwt_${crypto.randomBytes(24).toString('hex')}`;

process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.ADMIN_SEED_PASSWORD = `Adm_${crypto.randomBytes(8).toString('hex')}!`;
process.env.MEMBER_SEED_PASSWORD = `Mem_${crypto.randomBytes(8).toString('hex')}!`;

const { default: app } = await import('../src/app.js');
const { getModelLoadStatus, getLoadedEnsembleModel } = await import('../src/ml/modelLoader.js');

test.after(() => {
  try {
    if (fs.existsSync(TEST_DB_FILE)) fs.unlinkSync(TEST_DB_FILE);
  } catch {
    // ignore cleanup error
  }
});

test('1. Model JSON Random Forest dimuat satu kali di memori Node.js tanpa Python', () => {
  const status = getModelLoadStatus();
  assert.equal(status.modelLoaded, true);
  assert.equal(status.metricsLoaded, true);
  assert.equal(status.pythonUsed, false);
  assert.equal(status.nEstimators, 100);
  assert.equal(status.nFeatures, 13);

  const refA = getLoadedEnsembleModel();
  const refB = getLoadedEnsembleModel();
  assert.strictEqual(refA, refB, 'Referensi objek model di memori harus identik (dimuat satu kali)');
});

test('2. GET /api/health dan GET /api/ml/health melaporkan status Node.js, model JSON, dan database tanpa membocorkan secret', async () => {
  const healthRes = await invokeApp(app, { method: 'GET', url: '/api/health' });
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.json?.status, 'ok');
  assert.equal(healthRes.json?.server, 'active');
  assert.equal(healthRes.json?.nodeRuntime, true);
  assert.equal(healthRes.json?.pythonUsed, false);
  assert.equal(healthRes.json?.modelLoaded, true);
  assert.equal(healthRes.json?.modelTrees, 100);
  assert.equal(typeof healthRes.json?.databaseConnected, 'boolean');

  const serializedHealth = JSON.stringify(healthRes.json);
  assert.equal(serializedHealth.includes(TEST_JWT_SECRET), false);
  assert.equal(serializedHealth.includes('C:\\'), false);

  const mlHealthRes = await invokeApp(app, { method: 'GET', url: '/api/ml/health' });
  assert.equal(mlHealthRes.status, 200);
  assert.equal(mlHealthRes.json?.status, 'ok');
  assert.equal(mlHealthRes.json?.python_used, false);
  assert.equal(mlHealthRes.json?.model_loaded, true);
  assert.equal(mlHealthRes.json?.n_estimators, 100);
  assert.equal(mlHealthRes.json?.metrics_available, true);
});

test('3. POST /api/ml/predict berhasil memprediksi input valid untuk ketiga kelas split', async () => {
  const samples = [
    {
      label: 'Full Body',
      payload: {
        age: 29,
        weight: 78,
        height: 170,
        fatPercentage: 28.5,
        waterIntake: 2.1,
        restingBpm: 68,
        experienceLevel: 'beginner',
        gender: 'male',
        workoutType: 'cardio'
      }
    },
    {
      label: 'Upper / Lower',
      payload: {
        age: 25,
        weight: 72,
        height: 174,
        fatPercentage: 20.0,
        waterIntake: 2.8,
        restingBpm: 62,
        experienceLevel: 'intermediate',
        gender: 'male',
        workoutType: 'strength'
      }
    },
    {
      label: 'Push / Pull / Legs',
      payload: {
        age: 24,
        weight: 76,
        height: 178,
        fatPercentage: 12.5,
        waterIntake: 3.5,
        restingBpm: 55,
        experienceLevel: 'advanced',
        gender: 'male',
        workoutType: 'strength'
      }
    }
  ];

  for (const sample of samples) {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/ml/predict',
      body: sample.payload
    });
    assert.equal(res.status, 200);
    assert.equal(res.json?.success, true);
    assert.equal(res.json?.python_used, false);
    assert.equal(res.json?.recommended_split, sample.label);
    assert.equal(typeof res.json?.confidence, 'number');
    const totalVotes =
      (res.json?.tree_votes?.fullBody || 0) +
      (res.json?.tree_votes?.upperLower || 0) +
      (res.json?.tree_votes?.ppl || 0);
    assert.equal(totalVotes, 100);
  }
});

test('4. POST /api/ml/predict menolak input kosong, tipe data salah, dan nilai di luar rentang dengan HTTP 400 aman', async () => {
  // Input kosong
  const emptyRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/ml/predict',
    body: {}
  });
  assert.equal(emptyRes.status, 400);
  assert.equal(emptyRes.json?.code, 'EMPTY_ML_INPUT');

  // Tipe data salah
  const badTypes = [
    { age: 'dua_puluh_lima', weight: 70, height: 170 },
    { age: 25, weight: [70], height: 170 },
    { age: 25, weight: 70, height: 170, gender: 123 },
    { age: 25, weight: 70, height: 170, workoutType: 'parkour' },
    { age: 25, weight: 70, height: 170, experienceLevel: 'master_legend' }
  ];

  for (const payload of badTypes) {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/ml/predict',
      body: payload
    });
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, 'INVALID_ML_INPUT');
    assert.equal(res.json?.stack, undefined, 'Tidak boleh mengekspos properti stack');
    assert.equal(/\n\s*at\s+\S+/.test(String(res.json?.message || '')), false, 'Tidak boleh ada stack trace');
  }

  // Nilai di luar rentang fisiologis
  const outOfRange = [
    { age: 5, weight: 70, height: 170 },
    { age: 150, weight: 70, height: 170 },
    { age: 25, weight: 10, height: 170 },
    { age: 25, weight: 70, height: 420 },
    { age: 25, weight: 70, height: 170, fatPercentage: 95 },
    { age: 25, weight: 70, height: 170, waterIntake: -1.5 },
    { age: 25, weight: 70, height: 170, restingBpm: 310 }
  ];

  for (const payload of outOfRange) {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/ml/predict',
      body: payload
    });
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, 'INVALID_ML_INPUT');
  }
});

test('5. GET /api/ml/metrics mengembalikan metrik evaluasi JSON dan endpoint tidak dikenal mengembalikan 404 JSON aman', async () => {
  const metricsRes = await invokeApp(app, { method: 'GET', url: '/api/ml/metrics' });
  assert.equal(metricsRes.status, 200);
  assert.ok(metricsRes.json?.test_set_evaluation);

  const notFoundRes = await invokeApp(app, { method: 'GET', url: '/api/endpoint-tidak-ada' });
  assert.equal(notFoundRes.status, 404);
  assert.equal(notFoundRes.json?.success, false);
});

test('6. Express menyajikan hasil build statis React/Vite (client/dist) dan menangani refresh rute SPA (/login, /admin, /profil)', async () => {
  for (const spaPath of ['/', '/login', '/admin', '/profil']) {
    const res = await invokeApp(app, { method: 'GET', url: spaPath });
    assert.equal(res.status, 200, `Rute SPA ${spaPath} harus mengembalikan HTTP 200`);
    assert.ok(
      String(res.text || '').includes('<div id="root"></div>'),
      `Rute SPA ${spaPath} harus menyajikan index.html React`
    );
  }
});
