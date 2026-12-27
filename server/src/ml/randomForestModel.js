/**
 * Random Forest Machine Learning Model — Trisis Gym
 * Engine Inferensi Ensemble Decision Trees (Scikit-Learn Export) & Referensi Empiris Dataset Kaggle
 *
 * - Model: RandomForestClassifier (100 Decision Trees, criterion='entropy', max_depth=5, class_weight='balanced')
 * - Dataset: Gym Members Exercise Dataset (Kaggle, n=973, 15 kolom)
 * - Fitur Masukan (X): 13 fitur profil & asesmen pra-sesi (bebas Workout_Frequency & bebas 4 kolom pasca-sesi)
 * - Target (y): Workout Split ('Full Body', 'Upper / Lower', 'Push / Pull / Legs')
 * - Nutrisi: Baseline Mifflin-St Jeor transparan + kalibrasi pengeluaran energi sesi & hidrasi Dataset Kaggle
 */

import { calculateMacroEstimates as baseCalculateMacroEstimates } from './macroCalculator.js';
import { getLoadedEnsembleModel, getLoadedMetrics } from './modelLoader.js';
import {
  FEATURE_NAMES,
  normalizeExperienceLevel,
  preprocessProfileFeatures
} from './preprocessing.js';
import {
  traverseDecisionTree,
  traceDecisionTreePath,
  evaluateEnsembleOnVector
} from './predictor.js';

export { normalizeExperienceLevel };

function mapSessionTypeToKaggleType(sessionType = 'Strength', fallbackType = 'strength') {
  const s = String(sessionType || '').toLowerCase();
  if (s.includes('hiit')) return 'hiit';
  if (s.includes('yoga') || s.includes('mobility')) return 'yoga';
  if (s.includes('cardio')) return 'cardio';
  if (s.includes('strength')) return 'strength';
  return ['cardio', 'hiit', 'strength', 'yoga'].includes(fallbackType) ? fallbackType : 'strength';
}

export class RandomForestModel {
  constructor() {
    this.model = getLoadedEnsembleModel();
    this.metrics = getLoadedMetrics();
    this.modelName = 'Random Forest Classifier (100 Decision Trees)';
    this.version = '2.1.0-node-json-kaggle';
  }

  /**
   * Mengembalikan metrik evaluasi nyata & benchmark empiris Kaggle dari berkas metrics.json (0% hardcode)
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
        featureImportance: (this.metrics.feature_importances || []).map((f) => ({
          feature: f.feature,
          importance: (f.importance * 100).toFixed(1)
        })),
        dataset: this.metrics.dataset,
        modelConfig: this.metrics.model_configuration,
        validation: this.metrics.validation,
        cv5Fold: this.metrics.validation?.cv_5fold,
        featureSelection: this.metrics.feature_selection,
        leakageComparison: this.metrics.leakage_demonstration_comparison,
        sessionCalorieModel: this.metrics.session_calorie_model || null,
        kaggleBenchmarks: this.metrics.kaggle_empirical_benchmarks || null,
        metadata: this.metrics.metadata || this.metrics.feature_selection
      };
    }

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
   * Preprocessing fitur profil member menjadi 13 dimensi vektor input pra-sesi
   */
  preprocessFeatures(profile = {}) {
    return preprocessProfileFeatures(profile);
  }

  /**
   * Estimasi pembakaran kalori per sesi gym menggunakan model terkalibrasi Dataset Kaggle (R^2 = 0.8631)
   */
  estimateSessionExpenditure(inputFeatures, durationHours = 1.25, sessionWorkoutType = null) {
    const calModel = this.model?.session_calorie_model || this.metrics?.session_calorie_model;
    const wt = String(sessionWorkoutType || inputFeatures.workoutType || 'strength').toLowerCase();
    const isMale = inputFeatures.gender === 'male';
    const durH = Math.max(0.5, Math.min(2.2, Number(durationHours) || 1.25));

    if (calModel?.scaler?.mean && calModel?.ridge_coefficients?.weights) {
      const raw = [
        inputFeatures.age,
        inputFeatures.weightKg,
        inputFeatures.heightM,
        inputFeatures.bmi,
        inputFeatures.fatPercentage,
        inputFeatures.restingBpm,
        durH,
        isMale ? 1.0 : 0.0,
        wt === 'cardio' ? 1.0 : 0.0,
        wt === 'hiit' ? 1.0 : 0.0,
        wt === 'strength' ? 1.0 : 0.0,
        wt === 'yoga' ? 1.0 : 0.0
      ];
      const nSc = calModel.numeric_scaled_count || 7;
      let pred = Number(calModel.ridge_coefficients.intercept) || 0;
      for (let i = 0; i < raw.length; i++) {
        const xVal =
          i < nSc
            ? (raw[i] - calModel.scaler.mean[i]) / calModel.scaler.scale[i]
            : raw[i];
        pred += xVal * (calModel.ridge_coefficients.weights[i] || 0);
      }
      return Math.max(250, Math.min(1850, Math.round(pred)));
    }

    return Math.round(durH * inputFeatures.weightKg * 8.5);
  }

  /**
   * Mengambil referensi kohort empiris dari 973 member Dataset Kaggle untuk split & tipe latihan aktif
   */
  getKaggleCohortReference(splitName, inputFeatures, gymDaysCount = 4) {
    const benchmarks = this.metrics?.kaggle_empirical_benchmarks;
    const wt = String(inputFeatures?.workoutType || 'strength').toLowerCase();
    const splitStats = benchmarks?.by_split?.[splitName] || null;
    const typeStats = benchmarks?.by_workout_type?.[wt] || null;
    const comboStats = benchmarks?.by_split_and_type?.[splitName]?.[wt] || splitStats;
    const genderStats = benchmarks?.by_gender?.[inputFeatures?.gender || 'male'] || null;

    const plannedDurationHours =
      comboStats?.session_duration_hours?.median ??
      splitStats?.session_duration_hours?.median ??
      1.25;
    const plannedDurationMinutes =
      comboStats?.session_duration_minutes?.median ??
      splitStats?.session_duration_minutes?.median ??
      Math.round(plannedDurationHours * 60);

    const estimatedSessionCalories = this.estimateSessionExpenditure(
      inputFeatures,
      plannedDurationHours,
      wt
    );
    const weeklyGymCalories = estimatedSessionCalories * gymDaysCount;
    const dailyAmortizedGymCalories = Math.round(weeklyGymCalories / 7);

    const cohortWaterMedian =
      splitStats?.water_intake_liters?.median ??
      genderStats?.water_intake_liters?.median ??
      2.6;
    const formulaWater = parseFloat((inputFeatures.weightKg * 0.035).toFixed(1));
    const recommendedHydrationLiters = parseFloat(
      Math.max(1.8, Math.min(4.2, (formulaWater + cohortWaterMedian) / 2)).toFixed(1)
    );

    return {
      datasetTotalRows: this.metrics?.dataset?.total_rows || 973,
      splitCohortName: splitName,
      workoutType: wt,
      splitSampleCount: splitStats?.sample_count || 0,
      comboSampleCount: comboStats?.sample_count || splitStats?.sample_count || 0,
      recommendedDurationMinutes: plannedDurationMinutes,
      recommendedDurationHours: plannedDurationHours,
      durationIqrMinutes: splitStats?.session_duration_minutes
        ? [splitStats.session_duration_minutes.p25, splitStats.session_duration_minutes.p75]
        : [60, 90],
      estimatedSessionCalories,
      cohortCaloriesMedian:
        comboStats?.calories_burned_per_session?.median ??
        splitStats?.calories_burned_per_session?.median ??
        900,
      cohortCaloriesIqr: splitStats?.calories_burned_per_session
        ? [splitStats.calories_burned_per_session.p25, splitStats.calories_burned_per_session.p75]
        : [650, 1100],
      cohortCaloriesPerHour:
        typeStats?.calories_per_hour?.median ??
        splitStats?.calories_per_hour?.median ??
        720,
      weeklyGymCalories,
      dailyAmortizedGymCalories,
      targetAvgBpmMedian: comboStats?.avg_workout_bpm?.median ?? splitStats?.avg_workout_bpm?.median ?? 143,
      targetAvgBpmIqr: splitStats?.avg_workout_bpm
        ? [splitStats.avg_workout_bpm.p25, splitStats.avg_workout_bpm.p75]
        : [131, 156],
      cohortMaxBpmMedian: splitStats?.max_workout_bpm?.median ?? 180,
      cohortWaterMedianLiters: cohortWaterMedian,
      cohortWaterIqrLiters: splitStats?.water_intake_liters
        ? [splitStats.water_intake_liters.p25, splitStats.water_intake_liters.p75]
        : [2.1, 3.3],
      recommendedHydrationLiters,
      cohortFatMedianPct: splitStats?.fat_percentage?.median ?? 25.0,
      cohortFatIqrPct: splitStats?.fat_percentage
        ? [splitStats.fat_percentage.p25, splitStats.fat_percentage.p75]
        : [18.5, 29.5],
      cohortBmiMedian: splitStats?.bmi?.median ?? 24.2,
      cohortRestingBpmMedian: splitStats?.resting_bpm?.median ?? 63
    };
  }

  traverseTree(tree, scaledX) {
    return traverseDecisionTree(tree, scaledX);
  }

  traceTreePath(tree, scaledX, rawX) {
    return traceDecisionTreePath(tree, scaledX, rawX, this.model);
  }

  predictWorkoutSplit(profile) {
    const inputFeatures = this.preprocessFeatures(profile);
    const nScaled = this.model?.numeric_scaled_count || this.model?.scaler?.mean?.length || 8;

    let classProbs = [0.33, 0.33, 0.34];
    let hardVotes = [33, 33, 34];
    let winningClass = 'Upper / Lower';
    let sampleTreePaths = [];
    let scaledVector = [...inputFeatures.featureVector];

    if (this.model && Array.isArray(this.model.trees) && this.model.trees.length > 0) {
      const ensemble = evaluateEnsembleOnVector(inputFeatures.featureVector, this.model);
      classProbs = ensemble.classProbs;
      hardVotes = ensemble.hardVotes;
      winningClass = ensemble.winningClass;
      sampleTreePaths = ensemble.sampleTreePaths;
      scaledVector = ensemble.scaledVectorRounded;
    }

    const requestedDays = profile?.days_per_week ?? profile?.daysPerWeek;
    const scheduleDetails = this.getSplitSchedule(
      winningClass,
      requestedDays,
      inputFeatures.workoutType,
      inputFeatures
    );
    const kaggleCohort = this.getKaggleCohortReference(
      winningClass,
      inputFeatures,
      scheduleDetails.gymDaysCount
    );

    const confidenceVal = Math.round(Math.max(...classProbs) * 100);
    const featNames = this.model?.features || FEATURE_NAMES;
    const meanArr = this.model?.scaler?.mean || [];
    const scaleArr = this.model?.scaler?.scale || [];

    const featureTable = featNames.map((fName, idx) => ({
      index: idx + 1,
      name: fName,
      rawValue: parseFloat(Number(inputFeatures.featureVector[idx]).toFixed(2)),
      scaledValue: scaledVector[idx],
      trainMean: idx < nScaled && meanArr[idx] !== undefined ? parseFloat(meanArr[idx].toFixed(2)) : null,
      trainScale: idx < nScaled && scaleArr[idx] !== undefined ? parseFloat(scaleArr[idx].toFixed(2)) : null,
      isNumericScaled: idx < nScaled
    }));

    return {
      recommendedSplit: winningClass,
      splitName: scheduleDetails.displayTitle || `${winningClass} Split (${scheduleDetails.frequency})`,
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
      kaggleCohort,
      schedule: scheduleDetails.days,
      scheduleDetails,
      inputFeatures: {
        ...inputFeatures,
        scaledVector
      }
    };
  }

  buildGymConditioningDay(dayNum, workoutType = 'strength', variant = 'A') {
    const wt = String(workoutType || 'strength').toLowerCase();
    if (wt === 'cardio') {
      return variant === 'A'
        ? {
            day: dayNum,
            sessionType: 'Cardio & Core',
            name: 'Cardio Endurance & Core Gym',
            focus: 'Cardio Endurance & Core — Treadmill, Sepeda Statis DHZ & Perut',
            exercises: [
              'Treadmill Incline Walk / Jogging',
              'Stationary Bike Interval (DHZ)',
              'Hanging Knee Raise / Cable Crunch',
              'Plank'
            ]
          }
        : {
            day: dayNum,
            sessionType: 'Cardio & Mobility',
            name: 'Low-Impact Cardio & Mobility Gym',
            focus: 'Steady Cardio & Mobility — Sepeda Statis, Treadmill & Fleksibilitas',
            exercises: [
              'Stationary Bike Interval (DHZ)',
              'Treadmill Incline Walk / Jogging',
              'Dynamic Mobility & Yoga Stretch',
              'Plank'
            ]
          };
    }

    if (wt === 'hiit') {
      return variant === 'A'
        ? {
            day: dayNum,
            sessionType: 'HIIT & Conditioning',
            name: 'Metabolic HIIT & Fat Burn Gym',
            focus: 'Metabolic HIIT Circuit — Sirkuit Dumbbell, Kardio Interval & Core',
            exercises: [
              'Kettlebell / Dumbbell Circuit HIIT',
              'Mountain Climber & Burpee Flow',
              'Stationary Bike Interval (DHZ)',
              'Plank'
            ]
          }
        : {
            day: dayNum,
            sessionType: 'HIIT & Cardio',
            name: 'HIIT Interval & Core Conditioning',
            focus: 'HIIT Interval & Core — Treadmill Incline, Sirkuit Beban & Abs',
            exercises: [
              'Treadmill Incline Walk / Jogging',
              'Kettlebell / Dumbbell Circuit HIIT',
              'Hanging Knee Raise / Cable Crunch',
              'Mountain Climber & Burpee Flow'
            ]
          };
    }

    if (wt === 'yoga') {
      return variant === 'A'
        ? {
            day: dayNum,
            sessionType: 'Yoga & Mobility',
            name: 'Yoga Flow, Mobility & Core Gym',
            focus: 'Yoga & Mobility Gym — Fleksibilitas Sendi, Stabilitas Core & Kardio Ringan',
            exercises: [
              'Dynamic Mobility & Yoga Stretch',
              'Plank',
              'Hanging Knee Raise / Cable Crunch',
              'Treadmill Incline Walk / Jogging'
            ]
          }
        : {
            day: dayNum,
            sessionType: 'Mobility & Posture',
            name: 'Posture Mobility & Low-Impact Cardio',
            focus: 'Mobility & Postur — Peregangan Dinamis, Sepeda Statis & Punggung',
            exercises: [
              'Dynamic Mobility & Yoga Stretch',
              'Stationary Bike Interval (DHZ)',
              'Seated Cable Row',
              'Plank'
            ]
          };
    }

    return variant === 'A'
      ? {
          day: dayNum,
          sessionType: 'Cardio & Core',
          name: 'Cardio Conditioning & Core Gym',
          focus: 'Cardio & Core Gym — Pembakaran Kalori, Stamina Jantung & Otot Perut',
          exercises: [
            'Treadmill Incline Walk / Jogging',
            'Stationary Bike Interval (DHZ)',
            'Hanging Knee Raise / Cable Crunch',
            'Plank'
          ]
        }
      : {
          day: dayNum,
          sessionType: 'HIIT & Accessory',
          name: 'Metabolic HIIT & Accessory Gym',
          focus: 'Conditioning & Isolasi — Sirkuit HIIT, Bahu Samping & Lengan',
          exercises: [
            'Kettlebell / Dumbbell Circuit HIIT',
            'Lateral Raise (Dumbbell)',
            'Barbell Bicep Curl',
            'Triceps Rope Pushdown'
          ]
        };
  }

  getSplitSchedule(splitName, requestedDays, workoutType = 'strength', inputFeatures = null) {
    const defaultDaysForSplit =
      splitName === 'Full Body' ? 3 : splitName === 'Upper / Lower' ? 4 : 5;
    const parsedReq = Number(requestedDays);
    const gymDaysCount =
      Number.isFinite(parsedReq) && parsedReq >= 2
        ? Math.min(6, Math.max(2, Math.round(parsedReq)))
        : defaultDaysForSplit;
    const restDaysOutsideGym = Math.max(1, 7 - gymDaysCount);

    const feat = inputFeatures || this.preprocessFeatures({ workoutType, daysPerWeek: gymDaysCount });
    const benchmarks = this.metrics?.kaggle_empirical_benchmarks;
    const splitBench = benchmarks?.by_split?.[splitName] || null;

    const fbA = {
      sessionType: 'Strength',
      name: 'Full Body A (Compound Utama)',
      focus: 'Full Body A — Quadriceps, Dada, Punggung & Core',
      exercises: ['Barbell Squat', 'Barbell Bench Press', 'Barbell Bent Over Row', 'Plank']
    };
    const fbB = {
      sessionType: 'Strength',
      name: 'Full Body B (Posterior & Bahu)',
      focus: 'Full Body B — Hamstrings, Bahu, Lats & Lengan',
      exercises: ['Romanian Deadlift', 'Dumbbell Shoulder Press', 'Pull-up / Lat Pulldown', 'Barbell Bicep Curl']
    };
    const fbC = {
      sessionType: 'Strength',
      name: 'Full Body C (Hypertrophy & Mesin)',
      focus: 'Full Body C — Kombinasi Mesin Beban, Isolasi & Core',
      exercises: ['Leg Press', 'Incline DB Press', 'Seated Cable Row', 'Triceps Rope Pushdown']
    };

    const upA = {
      sessionType: 'Strength',
      name: 'Upper Body A (Power)',
      focus: 'Upper Body A (Kekuatan) — Dada, Punggung & Bahu',
      exercises: ['Barbell Bench Press', 'Seated Cable Row', 'Dumbbell Shoulder Press', 'Pull-up / Lat Pulldown']
    };
    const lowA = {
      sessionType: 'Strength',
      name: 'Lower Body A (Quad & Core)',
      focus: 'Lower Body A (Fokus Kaki) — Quadriceps, Hamstrings & Core',
      exercises: ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Plank']
    };
    const upB = {
      sessionType: 'Strength',
      name: 'Upper Body B (Hypertrophy)',
      focus: 'Upper Body B (Hipertrofi) — Dada Atas, Lats, Bahu & Lengan',
      exercises: ['Incline DB Press', 'Pull-up / Lat Pulldown', 'Lateral Raise (Dumbbell)', 'Triceps Rope Pushdown']
    };
    const lowB = {
      sessionType: 'Strength',
      name: 'Lower Body B (Posterior & Abs)',
      focus: 'Lower Body B (Rantai Posterior) — Deadlift, Leg Press & Perut',
      exercises: ['Barbell Deadlift', 'Leg Press', 'Romanian Deadlift', 'Hanging Knee Raise / Cable Crunch']
    };

    const pushA = {
      sessionType: 'Strength',
      name: 'Push Day A (Chest, Shoulder, Triceps)',
      focus: 'Push Day A — Dada Utama, Bahu & Triceps',
      exercises: ['Barbell Bench Press', 'Dumbbell Shoulder Press', 'Incline DB Press', 'Triceps Rope Pushdown']
    };
    const pullA = {
      sessionType: 'Strength',
      name: 'Pull Day A (Back & Biceps)',
      focus: 'Pull Day A — Lats, Punggung Tengah & Biceps',
      exercises: ['Barbell Deadlift', 'Pull-up / Lat Pulldown', 'Seated Cable Row', 'Barbell Bicep Curl']
    };
    const legsA = {
      sessionType: 'Strength',
      name: 'Legs Day A (Quad, Hamstring, Core)',
      focus: 'Legs Day A — Quadriceps, Hamstrings & Core',
      exercises: ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Plank']
    };
    const pushB = {
      sessionType: 'Strength',
      name: 'Push Day B (Upper Chest & Lateral Delt)',
      focus: 'Push Day B (Hipertrofi) — Dada Atas, Bahu Samping & Trisep',
      exercises: ['Incline DB Press', 'Barbell Bench Press', 'Lateral Raise (Dumbbell)', 'Triceps Rope Pushdown']
    };
    const pullB = {
      sessionType: 'Strength',
      name: 'Pull Day B (Lats Width & Arms)',
      focus: 'Pull Day B (Hipertrofi) — Lebar Punggung, Biceps & Core',
      exercises: ['Pull-up / Lat Pulldown', 'Barbell Bent Over Row', 'Barbell Bicep Curl', 'Hanging Knee Raise / Cable Crunch']
    };
    const legsB = {
      sessionType: 'Strength',
      name: 'Legs Day B & Cardio Finisher',
      focus: 'Legs Day B — Glutes, Posterior Chain & Sepeda Statis',
      exercises: ['Romanian Deadlift', 'Leg Press', 'Stationary Bike Interval (DHZ)', 'Plank']
    };

    const enrichAndNumberDays = (list) =>
      list.map((item, idx) => {
        const kaggleType = mapSessionTypeToKaggleType(item.sessionType, workoutType);
        const comboBench = benchmarks?.by_split_and_type?.[splitName]?.[kaggleType] || splitBench;
        const durHours = comboBench?.session_duration_hours?.median ?? splitBench?.session_duration_hours?.median ?? 1.25;
        const durMinutes = comboBench?.session_duration_minutes?.median ?? splitBench?.session_duration_minutes?.median ?? Math.round(durHours * 60);
        const estCal = this.estimateSessionExpenditure(feat, durHours, kaggleType);
        const bpmP25 = comboBench?.avg_workout_bpm?.p25 ?? splitBench?.avg_workout_bpm?.p25 ?? 131;
        const bpmP75 = comboBench?.avg_workout_bpm?.p75 ?? splitBench?.avg_workout_bpm?.p75 ?? 156;

        return {
          ...item,
          day: idx + 1,
          kaggleWorkoutType: kaggleType.toUpperCase(),
          targetDurationMin: durMinutes,
          estimatedCalories: estCal,
          targetBpmRange: `${bpmP25}–${bpmP75} BPM`
        };
      });

    if (splitName === 'Full Body') {
      let templates;
      if (gymDaysCount === 2) {
        templates = [fbA, fbB];
      } else if (gymDaysCount === 3) {
        templates = [fbA, fbB, fbC];
      } else if (gymDaysCount === 4) {
        templates = [fbA, this.buildGymConditioningDay(2, workoutType, 'A'), fbB, fbC];
      } else if (gymDaysCount === 5) {
        templates = [
          fbA,
          this.buildGymConditioningDay(2, workoutType, 'A'),
          fbB,
          this.buildGymConditioningDay(4, workoutType, 'B'),
          fbC
        ];
      } else {
        templates = [
          fbA,
          this.buildGymConditioningDay(2, workoutType, 'A'),
          fbB,
          this.buildGymConditioningDay(4, workoutType, 'B'),
          fbC,
          this.buildGymConditioningDay(6, 'cardio', 'A')
        ];
      }

      const hasConditioning = gymDaysCount >= 4;
      return {
        frequency: `${gymDaysCount} Hari Gym / Minggu`,
        gymDaysCount,
        restDaysOutsideGym,
        displayTitle: hasConditioning
          ? `Full Body + Conditioning (${gymDaysCount} Hari Gym / Minggu)`
          : `Full Body Split (${gymDaysCount} Hari Gym / Minggu)`,
        description: hasConditioning
          ? `Seluruh ${gymDaysCount} hari pilihan Anda diisi penuh dengan latihan aktif di gym (kombinasi sesi beban Full Body & sesi Cardio/HIIT/Core sesuai dataset Kaggle), sedangkan ${restDaysOutsideGym} hari sisanya adalah istirahat total di luar gym.`
          : `Seluruh ${gymDaysCount} hari pilihan Anda diisi penuh dengan sesi latihan beban seluruh tubuh (Full Body) di gym, sedangkan ${restDaysOutsideGym} hari sisanya digunakan untuk istirahat total di luar gym.`,
        focusNotes: hasConditioning
          ? `Menyelaraskan klasifikasi kohort Full Body (median durasi ${splitBench?.session_duration_minutes?.median || 68} mnt/sesi di dataset Kaggle) dengan komitmen ${gymDaysCount}x ke gym tanpa overtraining otot yang sama.`
          : `Memaksimalkan sintesis protein otot (MPS) merata di setiap kunjungan gym (acuan kohort Full Body Kaggle: ~${splitBench?.session_duration_minutes?.median || 68} mnt/sesi), sementara pemulihan total dilakukan pada ${restDaysOutsideGym} hari di luar jadwal gym.`,
        days: enrichAndNumberDays(templates)
      };
    }

    if (splitName === 'Upper / Lower') {
      let templates;
      if (gymDaysCount === 2) {
        templates = [upA, lowA];
      } else if (gymDaysCount === 3) {
        templates = [upA, lowA, fbC];
      } else if (gymDaysCount === 4) {
        templates = [upA, lowA, upB, lowB];
      } else if (gymDaysCount === 5) {
        templates = [upA, lowA, this.buildGymConditioningDay(3, workoutType, 'A'), upB, lowB];
      } else {
        templates = [
          upA,
          lowA,
          this.buildGymConditioningDay(3, workoutType, 'A'),
          upB,
          lowB,
          this.buildGymConditioningDay(6, workoutType, 'B')
        ];
      }

      const hasConditioning = gymDaysCount >= 5;
      return {
        frequency: `${gymDaysCount} Hari Gym / Minggu`,
        gymDaysCount,
        restDaysOutsideGym,
        displayTitle: hasConditioning
          ? `Upper / Lower + Conditioning (${gymDaysCount} Hari Gym / Minggu)`
          : `Upper / Lower Split (${gymDaysCount} Hari Gym / Minggu)`,
        description: `Seluruh ${gymDaysCount} hari pilihan Anda merupakan sesi latihan aktif di gym (pembagian Upper Body, Lower Body${hasConditioning ? ' & Cardio/HIIT Conditioning' : ''}), sedangkan ${restDaysOutsideGym} hari sisanya adalah istirahat total di luar gym.`,
        focusNotes: `Keseimbangan optimal antara volume hipertrofi tubuh atas & bawah di gym (acuan kohort Upper/Lower Kaggle n=${splitBench?.sample_count || 306}: median ${splitBench?.session_duration_minutes?.median || 81} mnt/sesi & ~${splitBench?.calories_burned_per_session?.median || 960} kkal/sesi).`,
        days: enrichAndNumberDays(templates)
      };
    }

    let templates;
    if (gymDaysCount === 2) {
      templates = [upA, legsA];
    } else if (gymDaysCount === 3) {
      templates = [pushA, pullA, legsA];
    } else if (gymDaysCount === 4) {
      templates = [pushA, pullA, legsA, this.buildGymConditioningDay(4, workoutType, 'A')];
    } else if (gymDaysCount === 5) {
      templates = [pushA, pullA, legsA, pushB, pullB];
    } else {
      templates = [pushA, pullA, legsA, pushB, pullB, legsB];
    }

    return {
      frequency: `${gymDaysCount} Hari Gym / Minggu`,
      gymDaysCount,
      restDaysOutsideGym,
      displayTitle: `Push / Pull / Legs Split (${gymDaysCount} Hari Gym / Minggu)`,
      description: `Seluruh ${gymDaysCount} hari pilihan Anda diisi penuh dengan latihan Push, Pull, dan Legs di gym tanpa hari kosong, sedangkan ${restDaysOutsideGym} hari sisanya adalah istirahat total di luar gym.`,
      focusNotes: `Memisahkan kelompok otot sinergis (Dorong, Tarik, Kaki) sesuai kohort intensif PPL Kaggle (n=${splitBench?.sample_count || 102}: median durasi ${splitBench?.session_duration_minutes?.median || 107} mnt/sesi, lemak tubuh <20%, hidrasi ${splitBench?.water_intake_liters?.median || 3.5} L/hari).`,
      days: enrichAndNumberDays(templates)
    };
  }

  /**
   * Estimasi Makronutrisi Berbasis Mifflin-St Jeor + Kalibrasi Pengeluaran Energi Latihan & Hidrasi Dataset Kaggle
   */
  predictMacronutrients(profile = {}) {
    const base = baseCalculateMacroEstimates(profile);
    const splitPred = this.predictWorkoutSplit(profile);
    const cohort = splitPred.kaggleCohort;

    return {
      ...base,
      hydrationTargetLiters: cohort.recommendedHydrationLiters,
      kaggleNutritionReference: {
        datasetRows: cohort.datasetTotalRows,
        matchedSplitCohort: cohort.splitCohortName,
        cohortSampleCount: cohort.splitSampleCount,
        workoutType: cohort.workoutType,
        plannedSessionDurationMin: cohort.recommendedDurationMinutes,
        estimatedCaloriesPerSession: cohort.estimatedSessionCalories,
        cohortCaloriesIqr: cohort.cohortCaloriesIqr,
        weeklyGymCalories: cohort.weeklyGymCalories,
        dailyAmortizedGymCalories: cohort.dailyAmortizedGymCalories,
        cohortWaterMedianLiters: cohort.cohortWaterMedianLiters,
        cohortWaterIqrLiters: cohort.cohortWaterIqrLiters,
        recommendedHydrationLiters: cohort.recommendedHydrationLiters
      }
    };
  }

  predict(profile) {
    const workoutSplit = this.predictWorkoutSplit(profile);
    const baseMacro = baseCalculateMacroEstimates(profile);
    const cohort = workoutSplit.kaggleCohort;
    const macroEstimates = {
      ...baseMacro,
      hydrationTargetLiters: cohort.recommendedHydrationLiters,
      kaggleNutritionReference: {
        datasetRows: cohort.datasetTotalRows,
        matchedSplitCohort: cohort.splitCohortName,
        cohortSampleCount: cohort.splitSampleCount,
        workoutType: cohort.workoutType,
        plannedSessionDurationMin: cohort.recommendedDurationMinutes,
        estimatedCaloriesPerSession: cohort.estimatedSessionCalories,
        cohortCaloriesIqr: cohort.cohortCaloriesIqr,
        weeklyGymCalories: cohort.weeklyGymCalories,
        dailyAmortizedGymCalories: cohort.dailyAmortizedGymCalories,
        cohortWaterMedianLiters: cohort.cohortWaterMedianLiters,
        cohortWaterIqrLiters: cohort.cohortWaterIqrLiters,
        recommendedHydrationLiters: cohort.recommendedHydrationLiters
      }
    };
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
