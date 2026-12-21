import crypto from 'crypto';
import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { randomForestModel } from '../ml/randomForestModel.js';

export function calculateWorkoutSplit(profile) {
  return randomForestModel.predictWorkoutSplit(profile);
}

export function calculateMacroEstimates(profile) {
  return randomForestModel.predictMacronutrients(profile);
}

export async function getRecommendations(req, res) {
  try {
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

    // Prediksi Berbasis Random Forest Ensemble Model (100 Decision Trees Scikit-Learn) + Baseline Makro Mifflin-St Jeor
    const mlPrediction = randomForestModel.predict(profile);

    // Catat log rekomendasi ke tabel recommendation_logs di MySQL secara aman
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
    return res.status(500).json({ success: false, message: 'Gagal menghitung rekomendasi kebugaran Random Forest.' });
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
    return res.status(500).json({ success: false, message: 'Gagal membaca berkas metrik evaluasi.' });
  }
}

export default {
  calculateWorkoutSplit,
  calculateMacroEstimates,
  getRecommendations,
  getModelMetrics
};
