import crypto from 'crypto';
import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { randomForestModel } from '../ml/randomForestModel.js';
import { getModelLoadStatus } from '../ml/modelLoader.js';

export function calculateWorkoutSplit(profile) {
  return randomForestModel.predictWorkoutSplit(profile);
}

export function calculateMacroEstimates(profile) {
  return randomForestModel.predictMacronutrients(profile);
}

export async function getRecommendations(req, res) {
  try {
    const modelStatus = getModelLoadStatus();
    if (!modelStatus.modelLoaded) {
      return res.status(503).json({
        success: false,
        code: 'MODEL_NOT_LOADED',
        message: 'Model Random Forest JSON belum siap di server.'
      });
    }

    const userId = req.user?.id;
    let profile = null;

    if (isDbConnected && userId) {
      const [rows] = await pool.query('SELECT * FROM profiles WHERE user_id = ? LIMIT 1', [userId]);
      if (rows && rows.length > 0) profile = rows[0];
    } else if (userId) {
      profile = localStore.getProfileByUserId(userId);
    }

    if (!profile) {
      profile = {
        weight_kg: 68,
        height_cm: 172,
        age: 23,
        gender: 'male',
        fitness_goal: 'muscle_building',
        days_per_week: 4,
        experience_level: 'intermediate'
      };
    }

    // Prediksi langsung dari model JSON 100 pohon di memori Node.js (0% Python runtime di production)
    const mlPrediction = randomForestModel.predict(profile);
    mlPrediction.mlEngine = {
      mode: 'node-json-artifact',
      engineMode: modelStatus.engineMode,
      pythonConfigured: false,
      pythonUsed: false,
      nEstimators: modelStatus.nEstimators
    };

    // Catat log rekomendasi ke tabel recommendation_logs di MySQL menggunakan parameterized query
    if (isDbConnected && userId) {
      try {
        const logId = `rec_${crypto.randomUUID()}`;
        await pool.query(
          `INSERT INTO recommendation_logs
             (id, user_id, method_used, split_name, target_calories, protein_grams, carbs_grams, fat_grams)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            logId,
            userId,
            'RANDOM_FOREST',
            mlPrediction.workoutSplit?.recommendedSplit || 'Full Body',
            mlPrediction.macroEstimates?.targetCalories || 2200,
            mlPrediction.macroEstimates?.macros?.protein?.grams || 0,
            mlPrediction.macroEstimates?.macros?.carbs?.grams || 0,
            mlPrediction.macroEstimates?.macros?.fat?.grams || 0
          ]
        );
      } catch (logErr) {
        console.warn('[RecommendationLog] Gagal menyimpan log rekomendasi:', logErr.message);
      }
    }

    return res.json({
      success: true,
      data: mlPrediction
    });
  } catch (error) {
    console.error('getRecommendations error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghitung rekomendasi kebugaran Random Forest.'
    });
  }
}

export function getModelMetrics(req, res) {
  try {
    const metrics = randomForestModel.getEvaluationMetrics();
    return res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    console.error('getModelMetrics error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal membaca berkas metrik evaluasi.'
    });
  }
}

export function getPythonMlHealth(req, res) {
  const status = getModelLoadStatus();
  return res.status(status.modelLoaded ? 200 : 503).json({
    success: status.modelLoaded,
    connectedToPython: false,
    pythonUsed: false,
    mode: 'embedded_json_artifact',
    modelLoaded: status.modelLoaded,
    nEstimators: status.nEstimators,
    message: status.modelLoaded
      ? 'Inferensi Random Forest berjalan native di Node.js menggunakan model JSON di memori (tanpa Python).'
      : 'Model Random Forest JSON belum berhasil dimuat.'
  });
}

export default {
  calculateWorkoutSplit,
  calculateMacroEstimates,
  getRecommendations,
  getModelMetrics,
  getPythonMlHealth
};
