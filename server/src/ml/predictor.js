/**
 * Decision Tree & Random Forest Ensemble Predictor — Trisis Gym (Pure Node.js)
 * Menjalankan traversal 100 pohon keputusan dari berkas JSON dengan operator float32 (Math.fround)
 * agar hasil kelas prediksi dan distribusi probabilitas identik dengan Python scikit-learn.
 */

import { getLoadedEnsembleModel } from './modelLoader.js';
import {
  FEATURE_NAMES,
  preprocessProfileFeatures,
  scaleFeatureVector
} from './preprocessing.js';

/**
 * Traversal satu Decision Tree mengikuti aturan scikit-learn:
 * Jika float32(scaledX[featIdx]) <= threshold -> cabang kiri, selain itu cabang kanan.
 */
export function traverseDecisionTree(tree, scaledX) {
  let node = 0;
  const left = tree.left;
  const right = tree.right;
  const feature = tree.feature;
  const threshold = tree.threshold;
  const values = tree.values;

  while (left[node] !== -1) {
    const featIdx = feature[node];
    if (Math.fround(scaledX[featIdx]) <= threshold[node]) {
      node = left[node];
    } else {
      node = right[node];
    }
  }

  const val = values[node][0];
  const sum = val.reduce((acc, v) => acc + v, 0);
  return sum > 0 ? val.map((v) => v / sum) : [1 / 3, 1 / 3, 1 / 3];
}

/**
 * Melacak jejak keputusan (X-Ray) pada satu pohon untuk transparansi rekomendasi di UI
 */
export function traceDecisionTreePath(tree, scaledX, rawX, model) {
  const nScaled = model?.numeric_scaled_count || model?.scaler?.mean?.length || 8;
  const featNames = model?.features || FEATURE_NAMES;
  const classes = model?.classes || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs'];
  const mean = model?.scaler?.mean || [];
  const scale = model?.scaler?.scale || [];

  let node = 0;
  const steps = [];
  while (tree.left[node] !== -1) {
    const featIdx = tree.feature[node];
    const threshold = tree.threshold[node];
    const goLeft = Math.fround(scaledX[featIdx]) <= threshold;
    const realThreshold =
      featIdx < nScaled && mean[featIdx] !== undefined && scale[featIdx] !== undefined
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
  const leafProbs = sum > 0 ? val.map((v) => v / sum) : [0.33, 0.33, 0.34];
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
 * Menggabungkan probabilitas (soft voting) & suara mayoritas (hard voting) seluruh pohon dalam Random Forest
 */
export function evaluateEnsembleOnVector(rawVector, customModel = null) {
  const model = customModel || getLoadedEnsembleModel();
  if (!model || !Array.isArray(model.trees) || model.trees.length === 0) {
    const err = new Error('Model Random Forest JSON belum tersedia di memori server.');
    err.status = 503;
    throw err;
  }

  const classes = model.classes || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs'];
  const nScaled = model.numeric_scaled_count || model.scaler?.mean?.length || 8;
  const scaledX = scaleFeatureVector(rawVector, model.scaler, nScaled);
  const scaledVectorRounded = scaledX.map((v) => parseFloat(Number(v).toFixed(4)));

  const nTrees = model.n_estimators || model.trees.length;
  const nClasses = classes.length;
  const accumulated = new Array(nClasses).fill(0);
  const hardCounts = new Array(nClasses).fill(0);
  const sampleTreePaths = [];

  model.trees.forEach((tree, tIdx) => {
    const probs = traverseDecisionTree(tree, scaledX);
    let tWin = 0;
    for (let c = 0; c < nClasses; c++) {
      accumulated[c] += probs[c] / nTrees;
      if (probs[c] > probs[tWin]) tWin = c;
    }
    hardCounts[tWin] += 1;

    if (tIdx < 5) {
      sampleTreePaths.push({
        treeIndex: tIdx + 1,
        ...traceDecisionTreePath(tree, scaledX, rawVector, model)
      });
    }
  });

  let maxIdx = 0;
  for (let c = 1; c < nClasses; c++) {
    if (accumulated[c] > accumulated[maxIdx]) {
      maxIdx = c;
    }
  }

  return {
    classes,
    winningIndex: maxIdx,
    winningClass: classes[maxIdx],
    classProbs: accumulated,
    hardVotes: hardCounts,
    scaledX,
    scaledVectorRounded,
    sampleTreePaths,
    nScaled
  };
}

/**
 * Prediksi langsung untuk endpoint POST /api/ml/predict (menggantikan ml/api.py & api/ml.py secara penuh)
 */
export function predictDirectMlPayload(payload = {}) {
  const inputFeatures = preprocessProfileFeatures(payload, { preserveExplicitBmi: true });
  const ensemble = evaluateEnsembleOnVector(inputFeatures.featureVector);

  const probsDict = {};
  const probsPct = {};
  const voteMap = {};
  ensemble.classes.forEach((cls, idx) => {
    probsDict[cls] = parseFloat(ensemble.classProbs[idx].toFixed(4));
    probsPct[cls] = parseFloat((ensemble.classProbs[idx] * 100).toFixed(1));
    voteMap[cls] = ensemble.hardVotes[idx];
  });

  const confidence = Math.round(Math.max(...ensemble.classProbs) * 100);

  return {
    success: true,
    recommended_split: ensemble.winningClass,
    algorithm: 'RandomForestClassifier (Scikit-Learn 100 Trees — Node.js JSON Engine)',
    engine_mode: 'node_json_rf_ensemble',
    python_used: false,
    confidence,
    probabilities: probsDict,
    probabilities_pct: probsPct,
    tree_votes: {
      fullBody: voteMap['Full Body'] || 0,
      upperLower: voteMap['Upper / Lower'] || 0,
      ppl: voteMap['Push / Pull / Legs'] || 0
    },
    features_used: {
      age: inputFeatures.age,
      weight: inputFeatures.weightKg,
      height_m: parseFloat(inputFeatures.heightM.toFixed(4)),
      bmi: parseFloat(inputFeatures.bmi.toFixed(2)),
      fat_percentage: inputFeatures.fatPercentage,
      water_intake: inputFeatures.waterIntake,
      resting_bpm: inputFeatures.restingBpm,
      experience_level: inputFeatures.experienceLevelNum,
      gender: inputFeatures.gender,
      workout_type: inputFeatures.workoutType
    }
  };
}
