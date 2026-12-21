"""
Microservice API Inferensi Model Random Forest (Python Flask / Scikit-Learn)
Studi Kasus: Trisis Gym - Rekomendasi Workout Split

Cara menjalankan (opsional):
  python ml/api.py
Endpoint:
  POST http://127.0.0.1:8000/predict
  GET  http://127.0.0.1:8000/metrics
"""

import os
import json
import joblib
import numpy as np
from flask import Flask, request, jsonify

app = Flask(__name__)

# Load model artifact
BASE_DIR = os.path.dirname(__file__)
PKL_PATH = os.path.join(BASE_DIR, "models", "random_forest_split.pkl")
METRICS_PATH = os.path.join(BASE_DIR, "reports", "metrics.json")

model_artifact = None
if os.path.exists(PKL_PATH):
    model_artifact = joblib.load(PKL_PATH)
    print(f"[OK] Model Scikit-Learn loaded from: {PKL_PATH}")
else:
    print(f"[WARNING] Model file {PKL_PATH} not found. Please run train.py first.")

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "service": "Trisis Gym ML Inference Engine",
        "model_loaded": model_artifact is not None
    })

@app.route("/metrics", methods=["GET"])
def get_metrics():
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            return jsonify(json.load(f))
    return jsonify({"error": "Metrics file not found"}), 404

@app.route("/predict", methods=["POST"])
def predict():
    if not model_artifact:
        return jsonify({"error": "Model not loaded"}), 500

    data = request.get_json() or {}
    
    # Extract features according to Scenario A (Honest Registration Features)
    age = float(data.get("age", 25))
    weight = float(data.get("weight", 70.0))
    height = float(data.get("height", 170.0))
    if height > 3.0: # cm to meters
        height = height / 100.0
    bmi = float(data.get("bmi", weight / (height ** 2)))
    fat_percentage = float(data.get("fatPercentage", 22.0))
    water_intake = float(data.get("waterIntake", 2.5))
    resting_bpm = float(data.get("restingBpm", 65.0))
    
    gender = str(data.get("gender", "male")).lower()
    gender_is_male = 1.0 if gender == "male" else 0.0
    
    workout_type = str(data.get("workoutType", "strength")).lower()
    wt_cardio = 1.0 if workout_type == "cardio" else 0.0
    wt_hiit = 1.0 if workout_type == "hiit" else 0.0
    wt_strength = 1.0 if workout_type == "strength" else 0.0
    wt_yoga = 1.0 if workout_type == "yoga" else 0.0

    raw_features = np.array([[
        age, weight, height, bmi, fat_percentage, water_intake, resting_bpm,
        gender_is_male, wt_cardio, wt_hiit, wt_strength, wt_yoga
    ]], dtype=float)

    # Scale numeric features
    scaler = model_artifact["scaler"]
    scaled_features = raw_features.copy()
    scaled_features[:, :7] = scaler.transform(raw_features[:, :7])

    rf = model_artifact["model"]
    pred_idx = rf.predict(scaled_features)[0]
    probs = rf.predict_proba(scaled_features)[0]
    classes = model_artifact["classes"]

    result = {
        "recommended_split": classes[pred_idx],
        "algorithm": "RandomForestClassifier",
        "probabilities": {
            classes[i]: round(float(probs[i]), 4) for i in range(len(classes))
        },
        "features_used": {
            "age": age, "weight": weight, "height_m": height, "bmi": round(bmi, 2),
            "fat_percentage": fat_percentage, "water_intake": water_intake,
            "resting_bpm": resting_bpm, "gender": gender, "workout_type": workout_type
        }
    }
    return jsonify(result)

if __name__ == "__main__":
    print("Starting Trisis Gym ML Flask service on http://127.0.0.1:8000...")
    app.run(host="127.0.0.1", port=8000, debug=False)
