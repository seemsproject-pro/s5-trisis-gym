/**
 * ML Controller — Trisis Gym (Hostinger Node.js Production Runtime)
 * Menyediakan endpoint /api/ml/health, /api/ml/metrics, dan /api/ml/predict
 * sepenuhnya di dalam Express menggunakan model JSON di memori (0% Python runtime).
 */

import { isDbConnected } from '../config/db.js';
import { getModelLoadStatus, getLoadedMetrics } from '../ml/modelLoader.js';
import { validateDirectMlInput } from '../ml/preprocessing.js';
import { predictDirectMlPayload } from '../ml/predictor.js';

export function getMlHealth(req, res) {
  const status = getModelLoadStatus();
  const httpCode = status.modelLoaded ? 200 : 503;

  return res.status(httpCode).json({
    status: status.modelLoaded ? 'ok' : 'degraded',
    service: 'Trisis Gym Node.js ML Inference Engine',
    engine_mode: status.engineMode,
    python_used: false,
    model_loaded: status.modelLoaded,
    n_estimators: status.nEstimators,
    n_features: status.nFeatures,
    metrics_available: status.metricsLoaded,
    database_connected: Boolean(isDbConnected)
  });
}

export function getMlMetrics(req, res) {
  const metrics = getLoadedMetrics();
  if (!metrics) {
    return res.status(503).json({
      success: false,
      message: 'Berkas metrik evaluasi model belum tersedia di server.'
    });
  }
  return res.json(metrics);
}

export function postMlPredict(req, res) {
  try {
    const status = getModelLoadStatus();
    if (!status.modelLoaded) {
      return res.status(503).json({
        success: false,
        code: 'MODEL_NOT_LOADED',
        message: 'Model Random Forest JSON belum berhasil dimuat di server.'
      });
    }

    const validation = validateDirectMlInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        code: validation.code,
        message: validation.message,
        ...(validation.errors ? { errors: validation.errors } : {})
      });
    }

    const prediction = predictDirectMlPayload(req.body);
    return res.json(prediction);
  } catch (err) {
    console.error('[ML Predict Error]:', err?.message || 'Unknown error');
    return res.status(500).json({
      success: false,
      code: 'ML_PREDICTION_ERROR',
      message: 'Gagal memproses prediksi model Random Forest di server.'
    });
  }
}
