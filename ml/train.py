import os
import json
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_recall_fscore_support,
    confusion_matrix,
    classification_report
)
import joblib

# Set random seed
SEED = 42
np.random.seed(SEED)

# 1. Load Dataset
data_path = os.path.join(os.path.dirname(__file__), "..", "gym_members_exercise_tracking.csv")
df = pd.read_csv(data_path)
print(f"Loaded dataset: {df.shape[0]} rows, {df.shape[1]} columns")

# 2. Derive Ground-Truth Workout Split Label from Workout_Frequency
# 2-3 days -> Full Body
# 4 days -> Upper / Lower
# 5 days -> Push / Pull / Legs
def derive_split(days):
    if days <= 3:
        return "Full Body"
    elif days == 4:
        return "Upper / Lower"
    else:
        return "Push / Pull / Legs"

df["Workout_Split"] = [derive_split(d) for d in df["Workout_Frequency (days/week)"]]
class_names = ["Full Body", "Upper / Lower", "Push / Pull / Legs"] # consistent order
class_to_idx = {name: i for i, name in enumerate(class_names)}
y_all = np.array([class_to_idx[s] for s in df["Workout_Split"]], dtype=int)

print("\n--- Ground-Truth Class Distribution ---")
for name in class_names:
    count = int(np.sum(y_all == class_to_idx[name]))
    pct = (count / len(y_all)) * 100
    print(f"  {name:18s}: {count:3d} ({pct:.1f}%)")

# 3. Feature Engineering for Scenario A (Honest Registration Features)
# Features available at member registration before any workout session:
# Demographics: Age, Gender
# Anthropometrics: Weight, Height, BMI, Fat_Percentage
# Baseline health / daily habits: Resting_BPM, Water_Intake
# Member preference: Workout_Type (Cardio, HIIT, Strength, Yoga)
#
# EXCLUDED:
# - Calories_Burned, Avg_BPM, Max_BPM, Session_Duration (Post-workout outcomes)
# - Workout_Frequency (Derivation source of target - would cause 100% target leakage)
# - Experience_Level (High correlation 0.84 with frequency - causes data leakage)

gender_binary = (df["Gender"].astype(str).str.strip().str.lower() == "male").astype(float).values
workout_types = ["Cardio", "HIIT", "Strength", "Yoga"]
wt_onehot = []
for wt in workout_types:
    wt_onehot.append((df["Workout_Type"].astype(str).str.strip().str.lower() == wt.lower()).astype(float).values)
wt_onehot = np.column_stack(wt_onehot)

numeric_feature_names = [
    "Age", "Weight (kg)", "Height (m)", "BMI",
    "Fat_Percentage", "Water_Intake (liters)", "Resting_BPM"
]
X_numeric = df[numeric_feature_names].to_numpy(dtype=float)

# Combine: 7 numeric + 1 gender + 4 workout_type one-hot = 12 features
feature_names_A = numeric_feature_names + ["Gender_Is_Male"] + [f"Workout_Type_{wt}" for wt in workout_types]
X_A = np.column_stack([X_numeric, gender_binary, wt_onehot])

print(f"\nFeature matrix X shape: {X_A.shape}")
print(f"Features: {feature_names_A}")

# 4. Stratified Holdout Split: 80% Train, 20% Test (BEFORE scaling)
indices = np.arange(len(df))
train_idx, test_idx = train_test_split(
    indices, test_size=0.20, random_state=SEED, stratify=y_all
)

X_train_raw, X_test_raw = X_A[train_idx], X_A[test_idx]
y_train, y_test = y_all[train_idx], y_all[test_idx]
print(f"Train samples: {len(train_idx)}, Test samples: {len(test_idx)}")

# Scale ONLY numeric features (indices 0..6) using scaler fit strictly on train set
scaler = StandardScaler()
X_train_scaled = X_train_raw.copy()
X_test_scaled = X_test_raw.copy()
X_train_scaled[:, :7] = scaler.fit_transform(X_train_raw[:, :7])
X_test_scaled[:, :7] = scaler.transform(X_test_raw[:, :7])

# 5. 5-Fold Stratified Cross-Validation on Training Set
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
rf_cv = RandomForestClassifier(
    n_estimators=100,
    max_depth=6,
    min_samples_split=5,
    min_samples_leaf=2,
    class_weight="balanced",
    random_state=SEED
)

scoring = ["accuracy", "balanced_accuracy", "f1_macro", "f1_weighted"]
cv_results = cross_validate(rf_cv, X_train_scaled, y_train, cv=cv, scoring=scoring, return_train_score=True)

# 6. Fit Final Model on Full Training Set and Evaluate on Unseen Test Set
rf_final = RandomForestClassifier(
    n_estimators=100,
    max_depth=6,
    min_samples_split=5,
    min_samples_leaf=2,
    class_weight="balanced",
    random_state=SEED
)
rf_final.fit(X_train_scaled, y_train)

y_pred = rf_final.predict(X_test_scaled)
y_pred_proba = rf_final.predict_proba(X_test_scaled)

# Calculate Test Metrics
test_acc = accuracy_score(y_test, y_pred)
test_bal_acc = balanced_accuracy_score(y_test, y_pred)
p_macro, r_macro, f1_macro, _ = precision_recall_fscore_support(y_test, y_pred, average="macro", zero_division=0)
p_weighted, r_weighted, f1_weighted, _ = precision_recall_fscore_support(y_test, y_pred, average="weighted", zero_division=0)

# Majority-Class Baseline (dihitung langsung dari data latih -> diuji pada test set)
majority_idx = int(np.bincount(y_train).argmax())
y_pred_majority = np.full_like(y_test, fill_value=majority_idx)
majority_acc = accuracy_score(y_test, y_pred_majority)
majority_f1_macro = precision_recall_fscore_support(
    y_test, y_pred_majority, average="macro", zero_division=0
)[2]

# Per-Class Metrics
p_class, r_class, f1_class, support_class = precision_recall_fscore_support(
    y_test, y_pred, labels=[0, 1, 2], zero_division=0
)

per_class_results = {}
for i, name in enumerate(class_names):
    per_class_results[name] = {
        "precision": round(float(p_class[i]), 4),
        "recall": round(float(r_class[i]), 4),
        "f1_score": round(float(f1_class[i]), 4),
        "support": int(support_class[i])
    }

# Confusion Matrix: row = True, col = Predicted
cm = confusion_matrix(y_test, y_pred, labels=[0, 1, 2])

# Feature Importances
importances = rf_final.feature_importances_
feature_importance_list = []
for name, imp in sorted(zip(feature_names_A, importances), key=lambda x: x[1], reverse=True):
    feature_importance_list.append({
        "feature": name,
        "importance": round(float(imp), 4)
    })

# 7. Comparative Scenarios for Academic Honesty (NOTES.md)
# Scenario B: Scenario A + Experience_Level (to document correlation effect)
exp_level = df["Experience_Level"].to_numpy(dtype=float)
X_B_raw = np.column_stack([X_A, exp_level])
X_B_train, X_B_test = X_B_raw[train_idx].copy(), X_B_raw[test_idx].copy()
scaler_B = StandardScaler()
X_B_train[:, [0,1,2,3,4,5,6, 12]] = scaler_B.fit_transform(X_B_train[:, [0,1,2,3,4,5,6, 12]])
X_B_test[:, [0,1,2,3,4,5,6, 12]] = scaler_B.transform(X_B_test[:, [0,1,2,3,4,5,6, 12]])
rf_B = RandomForestClassifier(n_estimators=100, max_depth=6, class_weight="balanced", random_state=SEED)
rf_B.fit(X_B_train, y_train)
y_pred_B = rf_B.predict(X_B_test)
acc_B = accuracy_score(y_test, y_pred_B)
f1_B = precision_recall_fscore_support(y_test, y_pred_B, average="macro", zero_division=0)[2]

# Scenario C: Naive with Workout_Frequency (100% Target Leakage Demonstration)
freq_col = df["Workout_Frequency (days/week)"].to_numpy(dtype=float)
X_C_raw = np.column_stack([X_A, freq_col])
X_C_train, X_C_test = X_C_raw[train_idx].copy(), X_C_raw[test_idx].copy()
rf_C = RandomForestClassifier(n_estimators=100, max_depth=6, class_weight="balanced", random_state=SEED)
rf_C.fit(X_C_train, y_train)
y_pred_C = rf_C.predict(X_C_test)
acc_C = accuracy_score(y_test, y_pred_C)
f1_C = precision_recall_fscore_support(y_test, y_pred_C, average="macro", zero_division=0)[2]

# 8. Export metrics.json
os.makedirs(os.path.join(os.path.dirname(__file__), "reports"), exist_ok=True)
os.makedirs(os.path.join(os.path.dirname(__file__), "models"), exist_ok=True)

metrics_data = {
    "generated_at": pd.Timestamp.now().isoformat(),
    "dataset": {
        "name": "Gym Members Exercise Dataset (Kaggle)",
        "total_rows": int(len(df)),
        "total_columns": int(df.shape[1]),
        "classes": class_names,
        "class_distribution": {name: int(np.sum(y_all == class_to_idx[name])) for name in class_names},
        "label_derivation": "Workout_Split diturunkan dari Workout_Frequency (2-3/4/5)"
    },
    "feature_selection": {
        "primary_scenario": "Scenario A: Tidak ada kebocoran langsung dari kolom sumber label (Workout_Frequency, Experience_Level, dan 4 kolom hasil sesi dikeluarkan dari fitur)",
        "features_included": feature_names_A,
        "features_excluded_session_outcomes": [
            "Calories_Burned", "Avg_BPM", "Max_BPM", "Session_Duration (hours)"
        ],
        "features_excluded_leakage": [
            "Workout_Frequency (days/week)",
            "Experience_Level (high deterministic correlation with frequency)"
        ],
        "note_fitness_goal": "Fitness Goal is NOT present in Kaggle dataset and is excluded from RF input.",
        "note_proxy_label": "Label Workout_Split tetap merupakan proxy turunan dari Workout_Frequency (2-3 -> Full Body, 4 -> Upper/Lower, 5 -> Push/Pull/Legs), bukan ground truth klinis atau kurasi pelatih."
    },
    "model_configuration": {
        "algorithm": "RandomForestClassifier (Scikit-Learn)",
        "n_estimators": 100,
        "max_depth": 6,
        "min_samples_split": 5,
        "min_samples_leaf": 2,
        "class_weight": "balanced",
        "random_state": SEED
    },
    "validation": {
        "method": "5-Fold Stratified Cross-Validation on 80% Train Set + 20% Holdout Stratified Test Set",
        "train_samples": len(train_idx),
        "test_samples": len(test_idx),
        "cv_5fold": {
            "accuracy_mean": round(float(np.mean(cv_results["test_accuracy"])), 4),
            "accuracy_std": round(float(np.std(cv_results["test_accuracy"])), 4),
            "balanced_accuracy_mean": round(float(np.mean(cv_results["test_balanced_accuracy"])), 4),
            "balanced_accuracy_std": round(float(np.std(cv_results["test_balanced_accuracy"])), 4),
            "f1_macro_mean": round(float(np.mean(cv_results["test_f1_macro"])), 4),
            "f1_macro_std": round(float(np.std(cv_results["test_f1_macro"])), 4),
            "fold_scores_accuracy": [round(float(s), 4) for s in cv_results["test_accuracy"]],
            "fold_scores_f1_macro": [round(float(s), 4) for s in cv_results["test_f1_macro"]]
        }
    },
    "test_set_evaluation": {
        "accuracy": round(float(test_acc), 4),
        "balanced_accuracy": round(float(test_bal_acc), 4),
        "precision_macro": round(float(p_macro), 4),
        "recall_macro": round(float(r_macro), 4),
        "f1_macro": round(float(f1_macro), 4),
        "precision_weighted": round(float(p_weighted), 4),
        "recall_weighted": round(float(r_weighted), 4),
        "f1_weighted": round(float(f1_weighted), 4),
        "majority_class_baseline": {
            "majority_class": class_names[majority_idx],
            "accuracy": round(float(majority_acc), 4),
            "f1_macro": round(float(majority_f1_macro), 4),
            "accuracy_gain_vs_baseline": round(float(test_acc - majority_acc), 4),
            "f1_macro_gain_vs_baseline": round(float(f1_macro - majority_f1_macro), 4)
        },
        "per_class": per_class_results,
        "confusion_matrix": {
            "labels": class_names,
            "matrix": cm.tolist()
        }
    },
    "feature_importances": feature_importance_list,
    "leakage_demonstration_comparison": {
        "scenario_A_honest_features": {
            "accuracy": round(float(test_acc), 4),
            "f1_macro": round(float(f1_macro), 4),
            "description": "Model jujur: hanya fitur profil saat mendaftar, tanpa frekuensi & experience level"
        },
        "scenario_B_with_experience_level": {
            "accuracy": round(float(acc_B), 4),
            "f1_macro": round(float(f1_B), 4),
            "description": "Ditambah Experience_Level (terdapat korelasi kuat 0.84 dengan target split)"
        },
        "scenario_C_naive_with_workout_frequency": {
            "accuracy": round(float(acc_C), 4),
            "f1_macro": round(float(f1_C), 4),
            "description": "Target leakage fatal: Workout_Frequency (kolom penentu label) ikut jadi fitur"
        }
    }
}

metrics_file = os.path.join(os.path.dirname(__file__), "reports", "metrics.json")
with open(metrics_file, "w", encoding="utf-8") as f:
    json.dump(metrics_data, f, indent=2)
print(f"\n[OK] Real metrics saved to: {metrics_file}")

# 9. Export Trained Forest into Portable JSON
# Extract each tree's binary split structure for Node.js / Browser inference
forest_trees = []
for est in rf_final.estimators_:
    tr = est.tree_
    tree_repr = {
        "left": tr.children_left.tolist(),
        "right": tr.children_right.tolist(),
        "feature": tr.feature.tolist(),
        "threshold": [float(t) for t in tr.threshold],
        "values": tr.value.tolist() # shape (nodes, 1, 3)
    }
    forest_trees.append(tree_repr)

portable_model = {
    "algorithm": "RandomForestClassifier",
    "classes": class_names,
    "features": feature_names_A,
    "scaler": {
        "mean": [float(m) for m in scaler.mean_],
        "scale": [float(s) for s in scaler.scale_]
    },
    "n_estimators": len(forest_trees),
    "trees": forest_trees
}

model_json_path = os.path.join(os.path.dirname(__file__), "models", "random_forest_split.json")
with open(model_json_path, "w", encoding="utf-8") as f:
    json.dump(portable_model, f)
print(f"[OK] Portable tree ensemble exported to: {model_json_path} ({len(forest_trees)} trees)")

# Save joblib binary
joblib_path = os.path.join(os.path.dirname(__file__), "models", "random_forest_split.pkl")
joblib.dump({"model": rf_final, "scaler": scaler, "features": feature_names_A, "classes": class_names}, joblib_path)
print(f"[OK] Python joblib binary saved to: {joblib_path}")

# Print final summary
print("\n================ FINAL REAL TEST EVALUATION ================")
print(f"Overall Accuracy:        {test_acc:.4f} ({test_acc*100:.1f}%)")
print(f"Balanced Accuracy:       {test_bal_acc:.4f} ({test_bal_acc*100:.1f}%)")
print(f"Macro F1-Score:          {f1_macro:.4f}")
print(f"Weighted F1-Score:       {f1_weighted:.4f}")
print("Per-Class Breakdown:")
for name in class_names:
    pc = per_class_results[name]
    print(f"  {name:18s} -> Precision: {pc['precision']:.4f}, Recall: {pc['recall']:.4f}, F1: {pc['f1_score']:.4f}, Support: {pc['support']}")
print("Confusion Matrix (Rows=True, Cols=Pred):")
print(f"Labels: {class_names}")
print(cm)
print("=============================================================")
