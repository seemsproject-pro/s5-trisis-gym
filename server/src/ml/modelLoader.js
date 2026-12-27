/**
 * Model Loader — Trisis Gym (Hostinger Production Node.js Runtime)
 * Memuat berkas model JSON Random Forest (100 pohon) dan metrik evaluasi satu kali
 * ke dalam memori menggunakan path relatif lintas-OS yang aman (tanpa Python/joblib/pkl).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedEnsembleModel = null;
let cachedMetricsData = null;
let modelLoadError = null;
let metricsLoadError = null;
let initialized = false;

function resolveFirstExisting(relativeCandidates) {
  for (const relPath of relativeCandidates) {
    const candidate = path.resolve(__dirname, relPath);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function validateEnsembleStructure(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struktur berkas model JSON kosong atau bukan objek.');
  }
  if (!Array.isArray(parsed.trees) || parsed.trees.length === 0) {
    throw new Error('Berkas model JSON tidak memiliki daftar pohon keputusan (trees).');
  }
  if (
    !parsed.scaler ||
    !Array.isArray(parsed.scaler.mean) ||
    !Array.isArray(parsed.scaler.scale) ||
    parsed.scaler.mean.length === 0
  ) {
    throw new Error('Berkas model JSON tidak memiliki parameter normalisasi StandardScaler.');
  }
  return true;
}

export function initModelInMemory() {
  if (initialized) {
    return getModelLoadStatus();
  }
  initialized = true;

  try {
    const modelPath = resolveFirstExisting([
      '../../../ml/models/random_forest_split.json',
      './random_forest_split.json'
    ]);
    if (!modelPath) {
      throw new Error('Berkas random_forest_split.json tidak ditemukan pada direktori deployment.');
    }
    const parsedModel = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
    validateEnsembleStructure(parsedModel);
    cachedEnsembleModel = parsedModel;
    modelLoadError = null;
  } catch (err) {
    cachedEnsembleModel = null;
    modelLoadError = err?.message || 'Gagal memuat berkas model Random Forest JSON.';
    console.error('[ML ModelLoader] Gagal memuat random_forest_split.json:', modelLoadError);
  }

  try {
    const metricsPath = resolveFirstExisting([
      '../../../ml/reports/metrics.json',
      './metrics.json'
    ]);
    if (!metricsPath) {
      throw new Error('Berkas metrics.json tidak ditemukan pada direktori deployment.');
    }
    cachedMetricsData = JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
    metricsLoadError = null;
  } catch (err) {
    cachedMetricsData = null;
    metricsLoadError = err?.message || 'Gagal memuat berkas metrik evaluasi JSON.';
    console.error('[ML ModelLoader] Gagal memuat metrics.json:', metricsLoadError);
  }

  return getModelLoadStatus();
}

export function getLoadedEnsembleModel() {
  if (!initialized) initModelInMemory();
  return cachedEnsembleModel;
}

export function getLoadedMetrics() {
  if (!initialized) initModelInMemory();
  return cachedMetricsData;
}

export function getModelLoadStatus() {
  if (!initialized) initModelInMemory();
  const modelReady = Boolean(cachedEnsembleModel && Array.isArray(cachedEnsembleModel.trees));
  const metricsReady = Boolean(cachedMetricsData && typeof cachedMetricsData === 'object');
  return {
    modelLoaded: modelReady,
    metricsLoaded: metricsReady,
    engineMode: 'node_json_rf_ensemble',
    pythonUsed: false,
    nEstimators: modelReady
      ? Number(cachedEnsembleModel.n_estimators || cachedEnsembleModel.trees.length)
      : 0,
    nFeatures: modelReady ? Number(cachedEnsembleModel.features?.length || 13) : 0,
    classes: modelReady
      ? cachedEnsembleModel.classes || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs']
      : [],
    error: modelReady ? null : 'Model Random Forest JSON belum siap dimuat di server.'
  };
}

// Muat satu kali ke memori saat modul diimpor pertama kali oleh server Node.js
initModelInMemory();
