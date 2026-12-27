"""
Microservice API Inferensi Model Random Forest (Python Flask / Scikit-Learn)
Studi Kasus: Trisis Gym - Rekomendasi Workout Split & Referensi Dataset Kaggle (n=973)

Berjalan di lokal maupun cloud (Railway / Gunicorn):
  gunicorn api:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60
  atau: python ml/api.py

Endpoint:
  GET  /health
  GET  /metrics
  POST /predict
"""

import os
import json
import numpy as np
from flask import Flask, request, jsonify

try:
    import joblib
except ImportError:
    joblib = None

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PKL_PATH = os.path.join(BASE_DIR, "models", "random_forest_split.pkl")
JSON_MODEL_PATH = os.path.join(BASE_DIR, "models", "random_forest_split.json")
METRICS_PATH = os.path.join(BASE_DIR, "reports", "metrics.json")

model_artifact = None
json_ensemble = None
engine_mode = "uninitialized"


def _normalize_experience_level(raw_val):
    if raw_val is None or raw_val == "":
        return 2.0
    if isinstance(raw_val, (int, float)):
        val = float(raw_val)
        return max(1.0, min(3.0, float(round(val))))
    text = str(raw_val).strip().lower()
    if text in ("1", "1.0", "beginner", "pemula"):
        return 1.0
    if text in ("3", "3.0", "advanced", "lanjutan"):
        return 3.0
    return 2.0


# 1. Prioritaskan artefak asli scikit-learn (.pkl), dengan fallback otomatis ke artefak pohon JSON
if joblib is not None and os.path.exists(PKL_PATH):
    try:
        loaded = joblib.load(PKL_PATH)
        n_feat = len(loaded.get("features", [])) or 13
        n_num = int(loaded.get("numeric_scaled_count", 8))
        test_vec = np.zeros((1, n_feat), dtype=float)
        test_vec[:, :n_num] = loaded["scaler"].transform(test_vec[:, :n_num])
        _ = loaded["model"].predict_proba(test_vec)
        model_artifact = loaded
        engine_mode = "scikit_learn_pkl"
        print(f"[OK] Scikit-Learn PKL model loaded & verified: {PKL_PATH} ({n_feat} features)")
    except Exception as exc:
        print(f"[WARN] PKL load/compat fallback ({exc}); switching to exported tree JSON.")

if os.path.exists(JSON_MODEL_PATH):
    try:
        with open(JSON_MODEL_PATH, "r", encoding="utf-8") as f:
            json_ensemble = json.load(f)
        if model_artifact is None:
            engine_mode = "python_numpy_rf_json"
            print(f"[OK] Python NumPy RF JSON ensemble loaded: {JSON_MODEL_PATH}")
    except Exception as exc:
        print(f"[ERROR] Failed loading JSON model artifact: {exc}")


def _traverse_json_tree(tree, scaled_x):
    node = 0
    left = tree["left"]
    right = tree["right"]
    feature = tree["feature"]
    threshold = tree["threshold"]
    values = tree["values"]

    while left[node] != -1:
        feat_idx = feature[node]
        if np.float32(scaled_x[feat_idx]) <= threshold[node]:
            node = left[node]
        else:
            node = right[node]

    leaf_vals = np.array(values[node][0], dtype=float)
    total = float(np.sum(leaf_vals))
    if total > 0:
        return leaf_vals / total
    return np.array([1.0 / 3.0, 1.0 / 3.0, 1.0 / 3.0], dtype=float)


def _predict_with_json_ensemble(raw_vec_1d):
    classes = json_ensemble.get("classes", ["Full Body", "Upper / Lower", "Push / Pull / Legs"])
    n_num = int(json_ensemble.get("numeric_scaled_count", len(json_ensemble["scaler"]["mean"])))
    mean = np.array(json_ensemble["scaler"]["mean"], dtype=float)
    scale = np.array(json_ensemble["scaler"]["scale"], dtype=float)

    scaled_x = raw_vec_1d.copy()
    scaled_x[:n_num] = (scaled_x[:n_num] - mean) / scale

    trees = json_ensemble["trees"]
    n_trees = len(trees)
    n_classes = len(classes)
    accum = np.zeros(n_classes, dtype=float)
    hard_votes = [0] * n_classes

    for tree in trees:
        probs = _traverse_json_tree(tree, scaled_x)
        accum += probs / n_trees
        win_idx = int(np.argmax(probs))
        hard_votes[win_idx] += 1

    pred_idx = int(np.argmax(accum))
    return classes, pred_idx, accum, hard_votes


@app.route("/", methods=["GET"])
@app.route("/health", methods=["GET"])
@app.route("/api/ml", methods=["GET"])
@app.route("/api/ml/health", methods=["GET"])
def health():
    is_ready = (model_artifact is not None) or (json_ensemble is not None)
    n_trees = 0
    if model_artifact is not None:
        n_trees = int(getattr(model_artifact["model"], "n_estimators", 100))
    elif json_ensemble is not None:
        n_trees = int(json_ensemble.get("n_estimators", len(json_ensemble.get("trees", []))))

    return jsonify({
        "status": "ok" if is_ready else "degraded",
        "service": "Trisis Gym Python ML Inference Engine",
        "engine_mode": engine_mode,
        "model_loaded": is_ready,
        "n_estimators": n_trees,
        "metrics_available": os.path.exists(METRICS_PATH)
    }), (200 if is_ready else 503)


@app.route("/metrics", methods=["GET"])
@app.route("/api/ml/metrics", methods=["GET"])
def get_metrics():
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Metrics file not found"}), 404


@app.route("/predict", methods=["POST"])
@app.route("/api/ml/predict", methods=["POST"])
def predict():
    if model_artifact is None and json_ensemble is None:
        return jsonify({"error": "Model artifact not loaded"}), 500

    data = request.get_json(silent=True) or {}

    # Extract 13 pre-session fitness profile features (Zero Target Leakage)
    age = float(data.get("age", 25))
    weight = float(data.get("weight", data.get("weightKg", 70.0)))
    height = float(data.get("height", data.get("heightCm", 170.0)))
    height_m = height / 100.0 if height > 3.0 else height
    bmi = float(data.get("bmi", round(weight / (height_m ** 2), 2)))
    fat_percentage = float(data.get("fatPercentage", 22.0))
    water_intake = float(data.get("waterIntake", 2.5))
    resting_bpm = float(data.get("restingBpm", 64.0))
    exp_level = _normalize_experience_level(
        data.get("experienceLevel", data.get("experience_level", data.get("experienceLevelNum", 2.0)))
    )

    gender = str(data.get("gender", "male")).strip().lower()
    gender_is_male = 1.0 if gender == "male" else 0.0

    workout_type = str(data.get("workoutType", "strength")).strip().lower()
    wt_cardio = 1.0 if workout_type == "cardio" else 0.0
    wt_hiit = 1.0 if workout_type == "hiit" else 0.0
    wt_strength = 1.0 if workout_type == "strength" else 0.0
    wt_yoga = 1.0 if workout_type == "yoga" else 0.0

    raw_vec = np.array([
        age, weight, height_m, bmi, fat_percentage, water_intake, resting_bpm, exp_level,
        gender_is_male, wt_cardio, wt_hiit, wt_strength, wt_yoga
    ], dtype=float)

    if model_artifact is not None:
        raw_2d = raw_vec.reshape(1, -1)
        scaler = model_artifact["scaler"]
        n_num = int(model_artifact.get("numeric_scaled_count", 8))
        scaled_2d = raw_2d.copy()
        scaled_2d[:, :n_num] = scaler.transform(raw_2d[:, :n_num])

        rf = model_artifact["model"]
        classes = list(model_artifact["classes"])
        probs = rf.predict_proba(scaled_2d)[0]
        pred_idx = int(np.argmax(probs))

        hard_votes = [0] * len(classes)
        for est in rf.estimators_:
            est_probs = est.predict_proba(scaled_2d)[0]
            hard_votes[int(np.argmax(est_probs))] += 1
    else:
        classes, pred_idx, probs, hard_votes = _predict_with_json_ensemble(raw_vec)

    probs_dict = {classes[i]: round(float(probs[i]), 4) for i in range(len(classes))}
    probs_pct = {classes[i]: round(float(probs[i]) * 100.0, 1) for i in range(len(classes))}
    confidence = int(round(float(np.max(probs)) * 100.0))

    vote_map = {classes[i]: int(hard_votes[i]) for i in range(len(classes))}

    return jsonify({
        "success": True,
        "recommended_split": classes[pred_idx],
        "algorithm": "RandomForestClassifier (Python Scikit-Learn 100 Trees)",
        "engine_mode": engine_mode,
        "confidence": confidence,
        "probabilities": probs_dict,
        "probabilities_pct": probs_pct,
        "tree_votes": {
            "fullBody": vote_map.get("Full Body", 0),
            "upperLower": vote_map.get("Upper / Lower", 0),
            "ppl": vote_map.get("Push / Pull / Legs", 0)
        },
        "features_used": {
            "age": age,
            "weight": weight,
            "height_m": round(height_m, 4),
            "bmi": round(bmi, 2),
            "fat_percentage": fat_percentage,
            "water_intake": water_intake,
            "resting_bpm": resting_bpm,
            "experience_level": exp_level,
            "gender": gender,
            "workout_type": workout_type
        }
    })


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "0.0.0.0")
    print(f"Starting Trisis Gym Python ML service on http://{host}:{port} (mode={engine_mode})...")
    app.run(host=host, port=port, debug=False)
