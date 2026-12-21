/**
 * Random Forest Machine Learning Model — Trisis Gym
 * Engine Inferensi Ensemble Decision Trees (Scikit-Learn Export)
 * 
 * - Model: RandomForestClassifier (100 Decision Trees, max_depth=6, class_weight='balanced')
 * - Dataset: Gym Members Exercise Dataset (Kaggle, n=973, 15 kolom)
 * - Fitur Masukan (X): 12 fitur registrasi murni (tanpa kebocoran target & tanpa kolom pasca-sesi)
 * - Target (y): Workout Split ('Full Body', 'Upper / Lower', 'Push / Pull / Legs')
 * - Nutrisi: Baseline Mifflin-St Jeor transparan sesuai SOT
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { calculateMacroEstimates } from './macroCalculator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Baca artefak model terlatih dan metrik nyata (prioritaskan ml/reports & ml/models, fallback ke server/src/ml)
let ensembleModel = null;
let metricsData = null;

function resolveFirstExisting(candidates) {
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

try {
  const modelJsonPath = resolveFirstExisting([
    path.resolve(__dirname, '../../../ml/models/random_forest_split.json'),
    path.join(__dirname, 'random_forest_split.json')
  ]);
  if (modelJsonPath) {
    ensembleModel = JSON.parse(fs.readFileSync(modelJsonPath, 'utf8'));
  }
} catch (err) {
  console.warn('[RandomForestModel] Gagal memuat random_forest_split.json:', err.message);
}

try {
  const metricsJsonPath = resolveFirstExisting([
    path.resolve(__dirname, '../../../ml/reports/metrics.json'),
    path.join(__dirname, 'metrics.json')
  ]);
  if (metricsJsonPath) {
    metricsData = JSON.parse(fs.readFileSync(metricsJsonPath, 'utf8'));
  }
} catch (err) {
  console.warn('[RandomForestModel] Gagal memuat metrics.json:', err.message);
}

export class RandomForestModel {
  constructor() {
    this.model = ensembleModel;
    this.metrics = metricsData;
    this.modelName = 'Random Forest Classifier (100 Decision Trees)';
    this.version = '2.0.0-scikit-learn';
  }

  /**
   * Mengembalikan metrik evaluasi nyata dari berkas metrics.json (tanpa hardcode)
   */
  getEvaluationMetrics() {
    if (this.metrics && this.metrics.test_set_evaluation) {
      const te = this.metrics.test_set_evaluation;
      return {
        accuracy: (te.accuracy * 100).toFixed(1),
        balancedAccuracy: (te.balanced_accuracy * 100).toFixed(1),
        precision: (te.precision_macro * 100).toFixed(1),
        recall: (te.recall_macro * 100).toFixed(1),
        f1Score: (te.f1_macro * 100).toFixed(1),
        weightedF1: (te.f1_weighted * 100).toFixed(1),
        majorityBaseline: te.majority_class_baseline
          ? {
              majorityClass: te.majority_class_baseline.majority_class,
              accuracy: (te.majority_class_baseline.accuracy * 100).toFixed(1),
              f1Macro: (te.majority_class_baseline.f1_macro * 100).toFixed(1),
              accuracyGain: (te.majority_class_baseline.accuracy_gain_vs_baseline * 100).toFixed(1),
              f1Gain: (te.majority_class_baseline.f1_macro_gain_vs_baseline * 100).toFixed(1)
            }
          : null,
        labelDerivation: this.metrics.dataset?.label_derivation || null,
        perClass: te.per_class,
        confusionMatrix: te.confusion_matrix,
        featureImportance: (this.metrics.feature_importances || []).map(f => ({
          feature: f.feature,
          importance: (f.importance * 100).toFixed(1)
        })),
        dataset: this.metrics.dataset,
        modelConfig: this.metrics.model_configuration,
        validation: this.metrics.validation,
        cv5Fold: this.metrics.validation?.cv_5fold,
        featureSelection: this.metrics.feature_selection,
        leakageComparison: this.metrics.leakage_demonstration_comparison,
        metadata: this.metrics.metadata || this.metrics.feature_selection
      };
    }

    // Fallback jika metrics.json belum termuat
    return {
      accuracy: '0.0',
      precision: '0.0',
      recall: '0.0',
      f1Score: '0.0',
      perClass: {},
      confusionMatrix: { labels: [], matrix: [] },
      featureImportance: []
    };
  }

  /**
   * Preprocessing fitur profil member menjadi 12 dimensi vektor input numerik (Skenario A)
   */
  preprocessFeatures(profile) {
    const age = Number(profile.age) || 25;
    const rawWeight = Number(profile.weight_kg || profile.weight) || 70;
    const rawHeight = Number(profile.height_cm || profile.height) || 170;
    const gender = String(profile.gender || 'male').trim().toLowerCase();
    const isMale = gender === 'male';

    // Konversi tinggi badan ke meter
    const heightM = rawHeight > 3.0 ? rawHeight / 100.0 : rawHeight;
    const bmi = heightM > 0 ? parseFloat((rawWeight / (heightM * heightM)).toFixed(2)) : 24.2;

    // Estimasi persentase lemak tubuh jika tidak diinput (Formula Deurenberg Dewasa)
    let fatPercentage = Number(profile.fat_percentage || profile.fatPercentage);
    if (!fatPercentage || isNaN(fatPercentage)) {
      const sexVal = isMale ? 1 : 0;
      fatPercentage = parseFloat((1.20 * bmi + 0.23 * age - 10.8 * sexVal - 5.4).toFixed(1));
      fatPercentage = Math.max(8.0, Math.min(45.0, fatPercentage));
    }

    // Asupan air harian (standar liter berdasarkan berat badan)
    let waterIntake = Number(profile.water_intake || profile.waterIntake);
    if (!waterIntake || isNaN(waterIntake)) {
      waterIntake = parseFloat((rawWeight * 0.035).toFixed(1));
      waterIntake = Math.max(1.5, Math.min(4.0, waterIntake));
    }

    // Resting BPM (detak jantung istirahat)
    let restingBpm = Number(profile.resting_bpm || profile.restingBpm);
    if (!restingBpm || isNaN(restingBpm)) {
      restingBpm = 64;
    }

    // Preferensi tipe latihan
    const explicitType = String(profile.workout_type || profile.workoutType || '').trim().toLowerCase();
    const goal = String(profile.fitness_goal || profile.fitnessGoal || 'muscle_building').toLowerCase();
    let workoutType = 'strength';
    if (['cardio', 'hiit', 'strength', 'yoga'].includes(explicitType)) {
      workoutType = explicitType;
    } else if (goal.includes('loss') || goal.includes('weight')) {
      workoutType = 'hiit';
    } else if (goal.includes('endurance') || goal.includes('cardio')) {
      workoutType = 'cardio';
    } else if (goal.includes('flexibility') || goal.includes('rehab')) {
      workoutType = 'yoga';
    }

    // Vektor fitur 12 dimensi:
    // 0: Age, 1: Weight (kg), 2: Height (m), 3: BMI, 4: Fat_Percentage, 5: Water_Intake (liters), 6: Resting_BPM,
    // 7: Gender_Is_Male, 8: Workout_Type_Cardio, 9: Workout_Type_HIIT, 10: Workout_Type_Strength, 11: Workout_Type_Yoga
    const rawVector = [
      age,
      rawWeight,
      heightM,
      bmi,
      fatPercentage,
      waterIntake,
      restingBpm,
      isMale ? 1.0 : 0.0,
      workoutType === 'cardio' ? 1.0 : 0.0,
      workoutType === 'hiit' ? 1.0 : 0.0,
      workoutType === 'strength' ? 1.0 : 0.0,
      workoutType === 'yoga' ? 1.0 : 0.0
    ];

    let bmiCategory = 'Normal / Ideal';
    if (bmi < 18.5) bmiCategory = 'Berat Kurang (Underweight)';
    else if (bmi >= 25 && bmi < 30) bmiCategory = 'Berat Berlebih (Overweight)';
    else if (bmi >= 30) bmiCategory = 'Obesitas (Obese)';

    return {
      age,
      gender,
      heightCm: Math.round(heightM * 100),
      heightM,
      weightKg: rawWeight,
      bmi,
      bmiCategory,
      fatPercentage,
      waterIntake,
      restingBpm,
      workoutType,
      featureVector: rawVector
    };
  }

  /**
   * Penelusuran satu pohon keputusan biner (Binary Tree Traversal)
   */
  traverseTree(tree, scaledX) {
    let node = 0;
    while (tree.left[node] !== -1) {
      const featIdx = tree.feature[node];
      const threshold = tree.threshold[node];
      if (Math.fround(scaledX[featIdx]) <= threshold) {
        node = tree.left[node];
      } else {
        node = tree.right[node];
      }
    }
    const val = tree.values[node][0];
    const sum = val.reduce((acc, v) => acc + v, 0);
    return sum > 0 ? val.map(v => v / sum) : [0.33, 0.33, 0.34];
  }

  traceTreePath(tree, scaledX, rawX) {
    const featNames = this.model?.features || [
      'Age', 'Weight (kg)', 'Height (m)', 'BMI',
      'Fat_Percentage', 'Water_Intake (liters)', 'Resting_BPM',
      'Gender_Is_Male', 'Workout_Type_Cardio', 'Workout_Type_HIIT',
      'Workout_Type_Strength', 'Workout_Type_Yoga'
    ];
    const classes = this.model?.classes || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs'];
    const mean = this.model?.scaler?.mean || [];
    const scale = this.model?.scaler?.scale || [];

    let node = 0;
    const steps = [];
    while (tree.left[node] !== -1) {
      const featIdx = tree.feature[node];
      const threshold = tree.threshold[node];
      const goLeft = Math.fround(scaledX[featIdx]) <= threshold;
      const realThreshold =
        featIdx < 7 && mean[featIdx] !== undefined && scale[featIdx] !== undefined
          ? parseFloat((threshold * scale[featIdx] + mean[featIdx]).toFixed(2))
          : parseFloat(threshold.toFixed(2));

      steps.push({
        nodeId: node,
        featureIdx: featIdx,
        featureName: featNames[featIdx] || `Feature_${featIdx}`,
        rawValue: parseFloat(Number(rawX[featIdx]).toFixed(2)),
        scaledValue: parseFloat(Number(scaledX[featIdx]).toFixed(3)),
        realThreshold,
        scaledThreshold: parseFloat(threshold.toFixed(3)),
        operator: goLeft ? '≤' : '>',
        branch: goLeft ? 'Cabang Kiri (True)' : 'Cabang Kanan (False)'
      });
      node = goLeft ? tree.left[node] : tree.right[node];
    }

    const val = tree.values[node][0];
    const sum = val.reduce((acc, v) => acc + v, 0);
    const leafProbs = sum > 0 ? val.map(v => v / sum) : [0.33, 0.33, 0.34];
    let winIdx = 0;
    for (let i = 1; i < leafProbs.length; i++) {
      if (leafProbs[i] > leafProbs[winIdx]) winIdx = i;
    }

    return {
      leafNodeId: node,
      depth: steps.length,
      steps,
      predictedClass: classes[winIdx],
      leafConfidence: parseFloat((leafProbs[winIdx] * 100).toFixed(1)),
      leafDistribution: classes.map((c, idx) => ({
        className: c,
        probability: parseFloat((leafProbs[idx] * 100).toFixed(1))
      }))
    };
  }

  /**
   * Prediksi Workout Split dengan Ensemble 100 Pohon Scikit-Learn
   */
  predictWorkoutSplit(profile) {
    const inputFeatures = this.preprocessFeatures(profile);
    const classes = this.model?.classes || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs'];

    let classProbs = [0.33, 0.33, 0.34];
    let hardVotes = [33, 33, 34];
    let winningClass = 'Upper / Lower';
    let sampleTreePaths = [];
    let scaledVector = [...inputFeatures.featureVector];

    if (this.model && this.model.trees && this.model.trees.length > 0) {
      // Scale 7 fitur numerik pertama
      const scaledX = [...inputFeatures.featureVector];
      const mean = this.model.scaler.mean;
      const scale = this.model.scaler.scale;
      for (let i = 0; i < 7; i++) {
        scaledX[i] = (scaledX[i] - mean[i]) / scale[i];
      }
      scaledVector = scaledX.map(v => parseFloat(Number(v).toFixed(4)));

      // Akumulasi voting dari semua pohon
      const nTrees = this.model.n_estimators || this.model.trees.length;
      const nClasses = classes.length;
      const accumulated = new Array(nClasses).fill(0);
      const hardCounts = new Array(nClasses).fill(0);

      this.model.trees.forEach((tree, tIdx) => {
        const p = this.traverseTree(tree, scaledX);
        let tWin = 0;
        for (let c = 0; c < nClasses; c++) {
          accumulated[c] += p[c] / nTrees;
          if (p[c] > p[tWin]) tWin = c;
        }
        hardCounts[tWin] += 1;

        if (tIdx < 5) {
          sampleTreePaths.push({
            treeIndex: tIdx + 1,
            ...this.traceTreePath(tree, scaledX, inputFeatures.featureVector)
          });
        }
      });

      classProbs = accumulated;
      hardVotes = hardCounts;
      let maxIdx = 0;
      for (let c = 1; c < nClasses; c++) {
        if (classProbs[c] > classProbs[maxIdx]) {
          maxIdx = c;
        }
      }
      winningClass = classes[maxIdx];
    }

    // Detail program latihan sesuai split yang terpilih
    const scheduleDetails = this.getSplitSchedule(winningClass);
    const confidenceVal = Math.round((Math.max(...classProbs) * 100));
    const featNames = this.model?.features || [
      'Age', 'Weight (kg)', 'Height (m)', 'BMI',
      'Fat_Percentage', 'Water_Intake (liters)', 'Resting_BPM',
      'Gender_Is_Male', 'Workout_Type_Cardio', 'Workout_Type_HIIT',
      'Workout_Type_Strength', 'Workout_Type_Yoga'
    ];
    const meanArr = this.model?.scaler?.mean || [];
    const scaleArr = this.model?.scaler?.scale || [];

    const featureTable = featNames.map((fName, idx) => ({
      index: idx + 1,
      name: fName,
      rawValue: parseFloat(Number(inputFeatures.featureVector[idx]).toFixed(2)),
      scaledValue: scaledVector[idx],
      trainMean: idx < 7 && meanArr[idx] !== undefined ? parseFloat(meanArr[idx].toFixed(2)) : null,
      trainScale: idx < 7 && scaleArr[idx] !== undefined ? parseFloat(scaleArr[idx].toFixed(2)) : null,
      isNumericScaled: idx < 7
    }));

    return {
      recommendedSplit: winningClass,
      splitName: `${winningClass} Split (${scheduleDetails.frequency})`,
      algorithm: 'RandomForestClassifier (Scikit-Learn 100 Trees)',
      executionMethod: 'MODEL_TRAINED',
      confidence: confidenceVal,
      confidenceScore: confidenceVal,
      description: scheduleDetails.description,
      focusNotes: scheduleDetails.focusNotes,
      probabilities: {
        'Full Body': parseFloat((classProbs[0] * 100).toFixed(1)),
        'Upper / Lower': parseFloat((classProbs[1] * 100).toFixed(1)),
        'Push / Pull / Legs': parseFloat((classProbs[2] * 100).toFixed(1))
      },
      treeVotes: {
        fullBody: hardVotes[0],
        upperLower: hardVotes[1],
        ppl: hardVotes[2]
      },
      sampleTreePaths,
      featureTable,
      schedule: scheduleDetails.days,
      scheduleDetails,
      inputFeatures: {
        ...inputFeatures,
        scaledVector
      }
    };
  }

  /**
   * Detail jadwal dan latihan per split
   */
  getSplitSchedule(splitName) {
    if (splitName === 'Full Body') {
      return {
        frequency: '3 Hari / Minggu',
        description: 'Melatih seluruh kelompok otot utama dalam satu sesi dengan waktu istirahat optimal antar hari latihan.',
        focusNotes: 'Ideal untuk frekuensi 2–3 hari/minggu. Memaksimalkan sintesis protein otot (MPS) secara merata dengan pemulihan sistem saraf pusat yang optimal.',
        days: [
          { day: 1, name: 'Full Body A', focus: 'Full Body A — Quadriceps, Dada, Punggung, Core', exercises: ['Barbell Squat', 'Barbell Bench Press', 'Barbell Bent Over Row', 'Plank'] },
          { day: 2, name: 'Istirahat / Active Recovery', focus: 'Istirahat Aktif — Pemulihan Otot & Mobilitas', exercises: null },
          { day: 3, name: 'Full Body B', focus: 'Full Body B — Hamstrings, Bahu, Lats, Lengan', exercises: ['Romanian Deadlift', 'Dumbbell Shoulder Press', 'Pull-up / Lat Pulldown', 'Barbell Bicep Curl'] },
          { day: 4, name: 'Istirahat', focus: 'Istirahat — Pemulihan Jaringan Otot', exercises: null },
          { day: 5, name: 'Full Body C', focus: 'Full Body C — Kombinasi Compound & Isolasi', exercises: ['Leg Press', 'Incline DB Press', 'Seated Cable Row', 'Triceps Rope Pushdown'] }
        ]
      };
    } else if (splitName === 'Upper / Lower') {
      return {
        frequency: '4 Hari / Minggu',
        description: 'Pembagian latihan tubuh bagian atas (Upper) dan bawah (Lower) untuk volume serta hipertrofi seimbang.',
        focusNotes: 'Keseimbangan terbaik antara volume kerja per kelompok otot dan frekuensi stimulasi 2x seminggu dengan hari pemulihan di tengah pekan.',
        days: [
          { day: 1, name: 'Upper Body A (Power)', focus: 'Upper Body A (Kekuatan) — Dada, Punggung, Bahu', exercises: ['Barbell Bench Press', 'Seated Cable Row', 'Dumbbell Shoulder Press', 'Pull-up / Lat Pulldown'] },
          { day: 2, name: 'Lower Body A (Quad Focus)', focus: 'Lower Body A (Fokus Kaki) — Quadriceps & Hamstrings', exercises: ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Plank'] },
          { day: 3, name: 'Istirahat', focus: 'Istirahat Aktif — Pemulihan Sistem Saraf & Otot', exercises: null },
          { day: 4, name: 'Upper Body B (Hypertrophy)', focus: 'Upper Body B (Hipertrofi) — Dada Atas, Lats, Lengan', exercises: ['Incline DB Press', 'Pull-up / Lat Pulldown', 'Barbell Bicep Curl', 'Triceps Rope Pushdown'] },
          { day: 5, name: 'Lower Body B (Posterior)', focus: 'Lower Body B (Rantai Posterior) — Deadlift & Glutes', exercises: ['Barbell Deadlift', 'Leg Press', 'Romanian Deadlift', 'Plank'] }
        ]
      };
    } else {
      return {
        frequency: '5 Hari / Minggu',
        description: 'Pembagian gerakan fungsional Push (Dorong), Pull (Tarik), dan Legs (Kaki) untuk stimulasi intensif.',
        focusNotes: 'Memisahkan otot sinergis (Push, Pull, Legs) sehingga memungkinkan volume latihan harian tinggi tanpa tumpang tindih kelelahan otot.',
        days: [
          { day: 1, name: 'Push Day A (Chest & Shoulder)', focus: 'Push Day A — Dada, Bahu Depan/Samping, Triceps', exercises: ['Barbell Bench Press', 'Dumbbell Shoulder Press', 'Incline DB Press', 'Triceps Rope Pushdown'] },
          { day: 2, name: 'Pull Day A (Back & Biceps)', focus: 'Pull Day A — Lats, Punggung Tengah, Biceps', exercises: ['Barbell Deadlift', 'Pull-up / Lat Pulldown', 'Seated Cable Row', 'Barbell Bicep Curl'] },
          { day: 3, name: 'Legs Day A (Quad & Core)', focus: 'Legs Day A — Quadriceps, Hamstrings, Core', exercises: ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Plank'] },
          { day: 4, name: 'Push Day B (Hypertrophy)', focus: 'Push Day B — Fokus Dada Atas, Bahu & Trisep', exercises: ['Incline DB Press', 'Barbell Bench Press', 'Dumbbell Shoulder Press', 'Triceps Rope Pushdown'] },
          { day: 5, name: 'Pull Day B (Lats & Arms)', focus: 'Pull Day B — Lebar Punggung & Lengan', exercises: ['Pull-up / Lat Pulldown', 'Seated Cable Row', 'Barbell Bicep Curl', 'Plank'] }
        ]
      };
    }
  }

  /**
   * Estimasi Makronutrisi Berbasis Formula Standar Transparan (Mifflin-St Jeor + Safety Floor)
   * Sesuai SOT PRD.md: Makronutrisi menggunakan baseline transparan, bukan regressor fiktif
   */
  predictMacronutrients(profile) {
    return calculateMacroEstimates(profile);
  }

  /**
   * Prediksi lengkap kombinasi Split dan Makro
   */
  predict(profile) {
    const workoutSplit = this.predictWorkoutSplit(profile);
    const macroEstimates = this.predictMacronutrients(profile);
    const evaluationMetrics = this.getEvaluationMetrics();

    return {
      success: true,
      timestamp: new Date().toISOString(),
      workoutSplit,
      macroEstimates,
      evaluationMetrics
    };
  }
}

export const randomForestModel = new RandomForestModel();
export default randomForestModel;
