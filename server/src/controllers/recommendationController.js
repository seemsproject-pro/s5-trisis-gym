import crypto from 'crypto';
import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { randomForestModel } from '../ml/randomForestModel.js';

function getPythonMlBaseUrl() {
  const raw = String(process.env.PYTHON_ML_URL || '').trim();
  return raw ? raw.replace(/\/+$/, '') : '';
}

async function queryPythonMlPredict(inputFeatures) {
  const baseUrl = getPythonMlBaseUrl();
  if (!baseUrl) return null;

  const res = await fetch(`${baseUrl}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(4000),
    body: JSON.stringify({
      age: inputFeatures.age,
      weight: inputFeatures.weightKg,
      height: inputFeatures.heightCm,
      bmi: inputFeatures.bmi,
      fatPercentage: inputFeatures.fatPercentage,
      waterIntake: inputFeatures.waterIntake,
      restingBpm: inputFeatures.restingBpm,
      experienceLevel: inputFeatures.experienceLevelNum,
      gender: inputFeatures.gender,
      workoutType: inputFeatures.workoutType
    })
  });

  if (!res.ok) {
    throw new Error(`Python ML HTTP ${res.status}`);
  }
  return res.json();
}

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

    // Prediksi dasar + X-Ray pohon keputusan + Baseline Makro Mifflin-St Jeor
    const mlPrediction = randomForestModel.predict(profile);
    let mlEngine = {
      mode: 'node-json-artifact',
      pythonConfigured: Boolean(getPythonMlBaseUrl())
    };

    // Bila microservice Python ML (Railway / Flask) dikonfigurasi, ambil hasil inferensi live dari Python
    if (getPythonMlBaseUrl()) {
      try {
        const py = await queryPythonMlPredict(mlPrediction.workoutSplit.inputFeatures);
        if (py && py.recommended_split) {
          const splitSchedule = randomForestModel.getSplitSchedule(
            py.recommended_split,
            profile?.days_per_week ?? profile?.daysPerWeek,
            mlPrediction.workoutSplit?.inputFeatures?.workoutType
          );
          mlPrediction.workoutSplit = {
            ...mlPrediction.workoutSplit,
            recommendedSplit: py.recommended_split,
            splitName: splitSchedule.displayTitle || `${py.recommended_split} Split (${splitSchedule.frequency})`,
            algorithm: py.algorithm || mlPrediction.workoutSplit.algorithm,
            confidence: py.confidence ?? mlPrediction.workoutSplit.confidence,
            confidenceScore: py.confidence ?? mlPrediction.workoutSplit.confidenceScore,
            probabilities: py.probabilities_pct || mlPrediction.workoutSplit.probabilities,
            treeVotes: py.tree_votes || mlPrediction.workoutSplit.treeVotes,
            description: splitSchedule.description,
            focusNotes: splitSchedule.focusNotes,
            schedule: splitSchedule.days,
            scheduleDetails: splitSchedule
          };
          mlEngine = {
            mode: 'python-microservice-live',
            engineMode: py.engine_mode || 'scikit_learn',
            pythonConfigured: true
          };
        }
      } catch (pyErr) {
        console.warn('[PythonML] Fallback ke artefak pohon JSON di Node.js:', pyErr.message);
        mlEngine = {
          mode: 'node-json-artifact-fallback',
          pythonConfigured: true,
          fallbackReason: pyErr.message
        };
      }
    }

    mlPrediction.mlEngine = mlEngine;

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

export async function getPythonMlHealth(req, res) {
  const baseUrl = getPythonMlBaseUrl();
  if (!baseUrl) {
    return res.json({
      success: true,
      connectedToPython: false,
      mode: 'embedded_json_artifact',
      message: 'PYTHON_ML_URL belum disetel; menggunakan artefak pohon JSON lokal.'
    });
  }

  try {
    const r = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(4000)
    });
    const body = await r.json().catch(() => ({}));
    return res.status(r.ok ? 200 : 502).json({
      success: r.ok,
      connectedToPython: r.ok,
      mode: 'python_microservice_live',
      pythonService: body
    });
  } catch (err) {
    return res.status(200).json({
      success: true,
      connectedToPython: false,
      mode: 'embedded_json_artifact_fallback',
      error: err.message
    });
  }
}

export default {
  calculateWorkoutSplit,
  calculateMacroEstimates,
  getRecommendations,
  getModelMetrics,
  getPythonMlHealth
};
