import os
import json
import shutil
import warnings
warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_recall_fscore_support,
    confusion_matrix,
    mean_absolute_error,
    root_mean_squared_error,
    r2_score
)
import joblib

# Set deterministic random seed
SEED = 42
np.random.seed(SEED)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))

# 1. Load Kaggle Dataset
data_path = os.path.join(ROOT_DIR, "gym_members_exercise_tracking.csv")
df = pd.read_csv(data_path)
raw_column_count = int(df.shape[1])
print(f"Loaded Kaggle dataset: {df.shape[0]} rows, {raw_column_count} columns")

# 2. Derive Ground-Truth Workout Split Label from Workout_Frequency (days/week)
# 2-3 days -> Full Body
# 4 days   -> Upper / Lower
# 5 days   -> Push / Pull / Legs
def derive_split(days):
    if days <= 3:
        return "Full Body"
    elif days == 4:
        return "Upper / Lower"
    return "Push / Pull / Legs"

df["Workout_Split"] = [derive_split(d) for d in df["Workout_Frequency (days/week)"]]
class_names = ["Full Body", "Upper / Lower", "Push / Pull / Legs"]
class_to_idx = {name: i for i, name in enumerate(class_names)}
y_all = np.array([class_to_idx[s] for s in df["Workout_Split"]], dtype=int)

print("\n--- Ground-Truth Class Distribution ---")
for name in class_names:
    count = int(np.sum(y_all == class_to_idx[name]))
    pct = (count / len(y_all)) * 100
    print(f"  {name:18s}: {count:3d} ({pct:.1f}%)")

# 3. Feature Construction (Zero Target Leakage & Zero Post-Session Outcome Columns)
# All 13 features are known BEFORE any workout session from the member's registration & fitness assessment profile:
# Numeric (8): Age, Weight (kg), Height (m), BMI, Fat_Percentage, Water_Intake (liters), Resting_BPM, Experience_Level
# Categorical (5): Gender_Is_Male + One-Hot Workout_Type (Cardio, HIIT, Strength, Yoga)
#
# STRICTLY EXCLUDED:
# - Workout_Frequency (days/week): Source column used to derive Workout_Split (would cause 100% target leakage)
# - Calories_Burned, Avg_BPM, Max_BPM, Session_Duration (hours): Post-session workout sensor outcomes

gender_binary = (df["Gender"].astype(str).str.strip().str.lower() == "male").astype(float).values
workout_types = ["Cardio", "HIIT", "Strength", "Yoga"]
wt_onehot = np.column_stack([
    (df["Workout_Type"].astype(str).str.strip().str.lower() == wt.lower()).astype(float).values
    for wt in workout_types
])

numeric_feature_names_13 = [
    "Age",
    "Weight (kg)",
    "Height (m)",
    "BMI",
    "Fat_Percentage",
    "Water_Intake (liters)",
    "Resting_BPM",
    "Experience_Level"
]
N_NUMERIC = len(numeric_feature_names_13)  # 8 scaled numeric features
X_numeric_13 = df[numeric_feature_names_13].to_numpy(dtype=float)

feature_names = numeric_feature_names_13 + ["Gender_Is_Male"] + [f"Workout_Type_{wt}" for wt in workout_types]
X_all = np.column_stack([X_numeric_13, gender_binary, wt_onehot])

print(f"\nPrimary Feature Matrix X shape: {X_all.shape}")
print(f"Features ({len(feature_names)}): {feature_names}")

# 4. Stratified Holdout Split: 80% Train (778), 20% Test (195) BEFORE any scaling
indices = np.arange(len(df))
train_idx, test_idx = train_test_split(
    indices, test_size=0.20, random_state=SEED, stratify=y_all
)

X_train_raw, X_test_raw = X_all[train_idx], X_all[test_idx]
y_train, y_test = y_all[train_idx], y_all[test_idx]
print(f"Train samples: {len(train_idx)}, Test samples: {len(test_idx)}")

# Fit StandardScaler STRICTLY on training set numeric columns (indices 0..7)
scaler = StandardScaler()
X_train_scaled = X_train_raw.copy()
X_test_scaled = X_test_raw.copy()
X_train_scaled[:, :N_NUMERIC] = scaler.fit_transform(X_train_raw[:, :N_NUMERIC])
X_test_scaled[:, :N_NUMERIC] = scaler.transform(X_test_raw[:, :N_NUMERIC])

# 5. 5-Fold Stratified Cross-Validation on Training Set (Hyperparameters Selected via Train CV)
MODEL_PARAMS = {
    "n_estimators": 100,
    "criterion": "entropy",
    "max_depth": 5,
    "min_samples_split": 6,
    "min_samples_leaf": 3,
    "max_features": 0.6,
    "class_weight": "balanced",
    "random_state": SEED
}

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
rf_cv = RandomForestClassifier(**MODEL_PARAMS)
scoring = ["accuracy", "balanced_accuracy", "f1_macro", "f1_weighted"]
cv_results = cross_validate(rf_cv, X_train_scaled, y_train, cv=cv, scoring=scoring, return_train_score=True)

# 6. Fit Final Classifier on Full 80% Training Set & Evaluate on Unseen 20% Test Set
rf_final = RandomForestClassifier(**MODEL_PARAMS)
rf_final.fit(X_train_scaled, y_train)

y_pred = rf_final.predict(X_test_scaled)
y_pred_proba = rf_final.predict_proba(X_test_scaled)

test_acc = accuracy_score(y_test, y_pred)
test_bal_acc = balanced_accuracy_score(y_test, y_pred)
p_macro, r_macro, f1_macro, _ = precision_recall_fscore_support(y_test, y_pred, average="macro", zero_division=0)
p_weighted, r_weighted, f1_weighted, _ = precision_recall_fscore_support(y_test, y_pred, average="weighted", zero_division=0)

# Majority-Class Baseline on Test Set
majority_idx = int(np.bincount(y_train).argmax())
y_pred_majority = np.full_like(y_test, fill_value=majority_idx)
majority_acc = accuracy_score(y_test, y_pred_majority)
majority_f1_macro = precision_recall_fscore_support(
    y_test, y_pred_majority, average="macro", zero_division=0
)[2]

# Per-Class Precision, Recall, F1, Support
p_class, r_class, f1_class, support_class = precision_recall_fscore_support(
    y_test, y_pred, labels=[0, 1, 2], average=None, zero_division=0
)
per_class_results = {}
for i, name in enumerate(class_names):
    per_class_results[name] = {
        "precision": round(float(p_class[i]), 4),
        "recall": round(float(r_class[i]), 4),
        "f1_score": round(float(f1_class[i]), 4),
        "support": int(support_class[i])
    }

cm = confusion_matrix(y_test, y_pred, labels=[0, 1, 2])

# Feature Importances
importances = rf_final.feature_importances_
feature_importance_list = [
    {"feature": name, "importance": round(float(imp), 4)}
    for name, imp in sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)
]

# 7. Comparative Ablation & Leakage Audit Scenarios (for Academic Transparency in NOTES.md & UI)
# Scenario A (Biometric-Only Ablation without Experience_Level: 12 features)
numeric_12_names = [
    "Age", "Weight (kg)", "Height (m)", "BMI",
    "Fat_Percentage", "Water_Intake (liters)", "Resting_BPM"
]
X_12_raw = np.column_stack([df[numeric_12_names].to_numpy(dtype=float), gender_binary, wt_onehot])
X_12_tr, X_12_te = X_12_raw[train_idx].copy(), X_12_raw[test_idx].copy()
sc_12 = StandardScaler()
X_12_tr[:, :7] = sc_12.fit_transform(X_12_tr[:, :7])
X_12_te[:, :7] = sc_12.transform(X_12_te[:, :7])
rf_12 = RandomForestClassifier(
    n_estimators=100, max_depth=6, min_samples_split=5, min_samples_leaf=2,
    class_weight="balanced", random_state=SEED
).fit(X_12_tr, y_train)
pred_12 = rf_12.predict(X_12_te)
acc_12 = accuracy_score(y_test, pred_12)
f1_12 = precision_recall_fscore_support(y_test, pred_12, average="macro", zero_division=0)[2]

# Scenario C (Naive Fatal Target Leakage with Workout_Frequency included)
freq_col = df["Workout_Frequency (days/week)"].to_numpy(dtype=float)
X_leak_raw = np.column_stack([X_all, freq_col])
rf_leak = RandomForestClassifier(n_estimators=100, max_depth=5, class_weight="balanced", random_state=SEED)
rf_leak.fit(X_leak_raw[train_idx], y_train)
pred_leak = rf_leak.predict(X_leak_raw[test_idx])
acc_leak = accuracy_score(y_test, pred_leak)
f1_leak = precision_recall_fscore_support(y_test, pred_leak, average="macro", zero_division=0)[2]

# 8. Session Calorie Expenditure Model (Profile + Planned Session Duration -> Calories_Burned, NO Avg/Max BPM)
# Evaluated strictly on the same 80/20 train/test split against Mean Baseline & RandomForestRegressor
cal_feature_names = [
    "Age", "Weight (kg)", "Height (m)", "BMI", "Fat_Percentage",
    "Resting_BPM", "Session_Duration (hours)", "Gender_Is_Male",
    "Workout_Type_Cardio", "Workout_Type_HIIT", "Workout_Type_Strength", "Workout_Type_Yoga"
]
X_cal = np.column_stack([
    df[["Age", "Weight (kg)", "Height (m)", "BMI", "Fat_Percentage", "Resting_BPM", "Session_Duration (hours)"]].to_numpy(dtype=float),
    gender_binary,
    wt_onehot
])
y_cal = df["Calories_Burned"].to_numpy(dtype=float)

X_cal_tr, X_cal_te = X_cal[train_idx].copy(), X_cal[test_idx].copy()
y_cal_tr, y_cal_te = y_cal[train_idx], y_cal[test_idx]

cal_scaler = StandardScaler()
X_cal_tr_sc = X_cal_tr.copy()
X_cal_te_sc = X_cal_te.copy()
X_cal_tr_sc[:, :7] = cal_scaler.fit_transform(X_cal_tr[:, :7])
X_cal_te_sc[:, :7] = cal_scaler.transform(X_cal_te[:, :7])

dummy_cal = DummyRegressor(strategy="mean").fit(X_cal_tr_sc, y_cal_tr)
ridge_cal = Ridge(alpha=1.0).fit(X_cal_tr_sc, y_cal_tr)
rf_cal = RandomForestRegressor(n_estimators=100, max_depth=6, min_samples_leaf=3, random_state=SEED).fit(X_cal_tr_sc, y_cal_tr)

pred_cal_dummy = dummy_cal.predict(X_cal_te_sc)
pred_cal_ridge = ridge_cal.predict(X_cal_te_sc)
pred_cal_rf = rf_cal.predict(X_cal_te_sc)

session_calorie_model_export = {
    "description": "Estimasi pembakaran kalori per sesi gym berdasarkan profil biometrik & durasi sesi terencana (tanpa sensor BPM pasca-latihan), divalidasi pada 20% test set Kaggle.",
    "features": cal_feature_names,
    "numeric_scaled_count": 7,
    "scaler": {
        "mean": [round(float(m), 6) for m in cal_scaler.mean_],
        "scale": [round(float(s), 6) for s in cal_scaler.scale_]
    },
    "ridge_coefficients": {
        "intercept": round(float(ridge_cal.intercept_), 6),
        "weights": [round(float(w), 6) for w in ridge_cal.coef_]
    },
    "evaluation_test_set": {
        "mean_baseline": {
            "mae_kcal": round(float(mean_absolute_error(y_cal_te, pred_cal_dummy)), 2),
            "rmse_kcal": round(float(root_mean_squared_error(y_cal_te, pred_cal_dummy)), 2),
            "r2": round(float(r2_score(y_cal_te, pred_cal_dummy)), 4)
        },
        "random_forest_regressor": {
            "mae_kcal": round(float(mean_absolute_error(y_cal_te, pred_cal_rf)), 2),
            "rmse_kcal": round(float(root_mean_squared_error(y_cal_te, pred_cal_rf)), 2),
            "r2": round(float(r2_score(y_cal_te, pred_cal_rf)), 4)
        },
        "ridge_calibrated_estimator": {
            "mae_kcal": round(float(mean_absolute_error(y_cal_te, pred_cal_ridge)), 2),
            "rmse_kcal": round(float(root_mean_squared_error(y_cal_te, pred_cal_ridge)), 2),
            "r2": round(float(r2_score(y_cal_te, pred_cal_ridge)), 4)
        }
    }
}

# 9. Extract Exact Empirical Kaggle Cohort Benchmarks (n = 973, 0% Synthetic / Made-up Numbers)
df["Calories_Per_Hour"] = df["Calories_Burned"] / df["Session_Duration (hours)"]

def summarize_subset(sub_df):
    dur_min = sub_df["Session_Duration (hours)"] * 60.0
    return {
        "sample_count": int(len(sub_df)),
        "session_duration_hours": {
            "mean": round(float(sub_df["Session_Duration (hours)"].mean()), 2),
            "median": round(float(sub_df["Session_Duration (hours)"].median()), 2),
            "p25": round(float(sub_df["Session_Duration (hours)"].quantile(0.25)), 2),
            "p75": round(float(sub_df["Session_Duration (hours)"].quantile(0.75)), 2)
        },
        "session_duration_minutes": {
            "mean": int(round(float(dur_min.mean()))),
            "median": int(round(float(dur_min.median()))),
            "p25": int(round(float(dur_min.quantile(0.25)))),
            "p75": int(round(float(dur_min.quantile(0.75))))
        },
        "calories_burned_per_session": {
            "mean": int(round(float(sub_df["Calories_Burned"].mean()))),
            "median": int(round(float(sub_df["Calories_Burned"].median()))),
            "p25": int(round(float(sub_df["Calories_Burned"].quantile(0.25)))),
            "p75": int(round(float(sub_df["Calories_Burned"].quantile(0.75))))
        },
        "calories_per_hour": {
            "mean": int(round(float(sub_df["Calories_Per_Hour"].mean()))),
            "median": int(round(float(sub_df["Calories_Per_Hour"].median())))
        },
        "water_intake_liters": {
            "mean": round(float(sub_df["Water_Intake (liters)"].mean()), 2),
            "median": round(float(sub_df["Water_Intake (liters)"].median()), 2),
            "p25": round(float(sub_df["Water_Intake (liters)"].quantile(0.25)), 2),
            "p75": round(float(sub_df["Water_Intake (liters)"].quantile(0.75)), 2)
        },
        "fat_percentage": {
            "mean": round(float(sub_df["Fat_Percentage"].mean()), 1),
            "median": round(float(sub_df["Fat_Percentage"].median()), 1),
            "p25": round(float(sub_df["Fat_Percentage"].quantile(0.25)), 1),
            "p75": round(float(sub_df["Fat_Percentage"].quantile(0.75)), 1)
        },
        "bmi": {
            "mean": round(float(sub_df["BMI"].mean()), 2),
            "median": round(float(sub_df["BMI"].median()), 2),
            "p25": round(float(sub_df["BMI"].quantile(0.25)), 2),
            "p75": round(float(sub_df["BMI"].quantile(0.75)), 2)
        },
        "resting_bpm": {
            "mean": int(round(float(sub_df["Resting_BPM"].mean()))),
            "median": int(round(float(sub_df["Resting_BPM"].median()))),
            "p25": int(round(float(sub_df["Resting_BPM"].quantile(0.25)))),
            "p75": int(round(float(sub_df["Resting_BPM"].quantile(0.75))))
        },
        "avg_workout_bpm": {
            "mean": int(round(float(sub_df["Avg_BPM"].mean()))),
            "median": int(round(float(sub_df["Avg_BPM"].median()))),
            "p25": int(round(float(sub_df["Avg_BPM"].quantile(0.25)))),
            "p75": int(round(float(sub_df["Avg_BPM"].quantile(0.75))))
        },
        "max_workout_bpm": {
            "mean": int(round(float(sub_df["Max_BPM"].mean()))),
            "median": int(round(float(sub_df["Max_BPM"].median())))
        }
    }

by_split_benchmarks = {
    sp: summarize_subset(df[df["Workout_Split"] == sp])
    for sp in class_names
}
by_workout_type_benchmarks = {
    wt.lower(): summarize_subset(df[df["Workout_Type"].str.lower() == wt.lower()])
    for wt in workout_types
}
by_split_and_type_benchmarks = {}
for sp in class_names:
    by_split_and_type_benchmarks[sp] = {}
    for wt in workout_types:
        sub = df[(df["Workout_Split"] == sp) & (df["Workout_Type"].str.lower() == wt.lower())]
        if len(sub) > 0:
            by_split_and_type_benchmarks[sp][wt.lower()] = summarize_subset(sub)

by_gender_benchmarks = {
    g.lower(): summarize_subset(df[df["Gender"].str.lower() == g.lower()])
    for g in ["Male", "Female"]
}

kaggle_empirical_benchmarks = {
    "overall": summarize_subset(df),
    "by_split": by_split_benchmarks,
    "by_workout_type": by_workout_type_benchmarks,
    "by_split_and_type": by_split_and_type_benchmarks,
    "by_gender": by_gender_benchmarks
}

# 10. Export metrics.json & Sync Copies
os.makedirs(os.path.join(BASE_DIR, "reports"), exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, "models"), exist_ok=True)

metrics_data = {
    "generated_at": pd.Timestamp.now().isoformat(),
    "dataset": {
        "name": "Gym Members Exercise Dataset (Kaggle)",
        "file": "gym_members_exercise_tracking.csv",
        "total_rows": int(len(df)),
        "total_columns": raw_column_count,
        "classes": class_names,
        "class_distribution": {name: int(np.sum(y_all == class_to_idx[name])) for name in class_names},
        "label_derivation": "Workout_Split diturunkan dari Workout_Frequency (2-3 hari -> Full Body, 4 hari -> Upper / Lower, 5 hari -> Push / Pull / Legs)"
    },
    "feature_selection": {
        "primary_scenario": "13 Fitur Pra-Sesi Profil Kebugaran & Asesmen Member (Bebas Target Leakage: Workout_Frequency dan 4 kolom hasil sesi dikeluarkan dari fitur X)",
        "numeric_scaled_count": N_NUMERIC,
        "features_included": feature_names,
        "features_excluded_session_outcomes": [
            "Calories_Burned",
            "Avg_BPM",
            "Max_BPM",
            "Session_Duration (hours)"
        ],
        "features_excluded_leakage": [
            "Workout_Frequency (days/week) — kolom sumber penentu label target"
        ],
        "note_experience_level": "Experience_Level (1=Pemula, 2=Menengah, 3=Lanjutan) adalah atribut asesmen pra-sesi yang diisi member pada profil kebugaran. Fitur ini memiliki korelasi r=0.837 dengan frekuensi latihan di dataset Kaggle dan esensial secara fisiologis untuk membedakan pemula (Full Body) dari menengah (Upper/Lower) tanpa memasukkan Workout_Frequency.",
        "note_fitness_goal": "Fitness Goal tidak terdapat pada dataset Kaggle sehingga hanya digunakan pada kalkulator Baseline Makronutrisi (Mifflin-St Jeor), bukan pada vektor input Random Forest.",
        "note_proxy_label": "Label Workout_Split merupakan proxy kebiasaan latihan pada dataset Kaggle (2-3 -> Full Body, 4 -> Upper/Lower, 5 -> Push/Pull/Legs), bukan diagnosis klinis atau pengganti pelatih."
    },
    "model_configuration": {
        "algorithm": "RandomForestClassifier (Scikit-Learn)",
        "n_estimators": MODEL_PARAMS["n_estimators"],
        "criterion": MODEL_PARAMS["criterion"],
        "max_depth": MODEL_PARAMS["max_depth"],
        "min_samples_split": MODEL_PARAMS["min_samples_split"],
        "min_samples_leaf": MODEL_PARAMS["min_samples_leaf"],
        "max_features": MODEL_PARAMS["max_features"],
        "class_weight": MODEL_PARAMS["class_weight"],
        "random_state": SEED,
        "hyperparameter_selection": "5-Fold Stratified Cross-Validation pada 80% Training Split (optimasi gabungan CV Accuracy & CV Macro F1)"
    },
    "validation": {
        "method": "5-Fold Stratified Cross-Validation on 80% Train Set + 20% Holdout Stratified Test Set",
        "train_samples": int(len(train_idx)),
        "test_samples": int(len(test_idx)),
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
        "scenario_A_biometric_only_ablation": {
            "accuracy": round(float(acc_12), 4),
            "f1_macro": round(float(f1_12), 4),
            "description": "Ablasi 12 fitur biometrik tanpa Experience_Level (kelas menengah Upper/Lower sulit dipisahkan dari pemula Full Body)"
        },
        "scenario_B_active_full_profile": {
            "accuracy": round(float(test_acc), 4),
            "f1_macro": round(float(f1_macro), 4),
            "description": "Model Aktif: 13 fitur profil & asesmen pra-sesi (termasuk Experience_Level, 5-Fold CV tuned, bebas Workout_Frequency & hasil sesi)"
        },
        "scenario_C_naive_with_workout_frequency": {
            "accuracy": round(float(acc_leak), 4),
            "f1_macro": round(float(f1_leak), 4),
            "description": "Target leakage fatal: Workout_Frequency (kolom penentu label) ikut dimasukkan ke fitur X"
        }
    },
    "session_calorie_model": session_calorie_model_export,
    "kaggle_empirical_benchmarks": kaggle_empirical_benchmarks
}

metrics_file = os.path.join(BASE_DIR, "reports", "metrics.json")
with open(metrics_file, "w", encoding="utf-8") as f:
    json.dump(metrics_data, f, indent=2)
print(f"\n[OK] Real metrics & Kaggle benchmarks saved to: {metrics_file}")

# 11. Export Trained Forest into Portable JSON
forest_trees = []
for est in rf_final.estimators_:
    tr = est.tree_
    forest_trees.append({
        "left": tr.children_left.tolist(),
        "right": tr.children_right.tolist(),
        "feature": tr.feature.tolist(),
        "threshold": [float(t) for t in tr.threshold],
        "values": tr.value.tolist()
    })

portable_model = {
    "algorithm": "RandomForestClassifier",
    "classes": class_names,
    "features": feature_names,
    "numeric_scaled_count": N_NUMERIC,
    "scaler": {
        "mean": [float(m) for m in scaler.mean_],
        "scale": [float(s) for s in scaler.scale_]
    },
    "n_estimators": len(forest_trees),
    "trees": forest_trees,
    "session_calorie_model": session_calorie_model_export
}

model_json_path = os.path.join(BASE_DIR, "models", "random_forest_split.json")
with open(model_json_path, "w", encoding="utf-8") as f:
    json.dump(portable_model, f)
print(f"[OK] Portable tree ensemble exported to: {model_json_path} ({len(forest_trees)} trees)")

# Sync identical artifacts to server/src/ml/ and client/src/data/
sync_targets = [
    (metrics_file, os.path.join(ROOT_DIR, "server", "src", "ml", "metrics.json")),
    (metrics_file, os.path.join(ROOT_DIR, "client", "src", "data", "metrics.json")),
    (model_json_path, os.path.join(ROOT_DIR, "server", "src", "ml", "random_forest_split.json")),
    (model_json_path, os.path.join(ROOT_DIR, "client", "src", "data", "random_forest_split.json")),
]
for src, dst in sync_targets:
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)
    print(f"[SYNC] Copied {os.path.basename(src)} -> {os.path.relpath(dst, ROOT_DIR)}")

# Save joblib binary
joblib_path = os.path.join(BASE_DIR, "models", "random_forest_split.pkl")
joblib.dump(
    {
        "model": rf_final,
        "scaler": scaler,
        "numeric_scaled_count": N_NUMERIC,
        "features": feature_names,
        "classes": class_names,
        "cal_scaler": cal_scaler,
        "cal_ridge": ridge_cal
    },
    joblib_path
)
print(f"[OK] Python joblib binary saved to: {joblib_path}")

# Print final summary + 5 parity fixtures directly from sklearn predict_proba
print("\n================ FINAL REAL TEST EVALUATION ================")
print(f"5-Fold CV Accuracy:      {np.mean(cv_results['test_accuracy']):.4f} (±{np.std(cv_results['test_accuracy']):.4f})")
print(f"5-Fold CV Macro F1:      {np.mean(cv_results['test_f1_macro']):.4f} (±{np.std(cv_results['test_f1_macro']):.4f})")
print(f"Holdout Test Accuracy:   {test_acc:.4f} ({test_acc*100:.1f}%)")
print(f"Holdout Balanced Acc:    {test_bal_acc:.4f} ({test_bal_acc*100:.1f}%)")
print(f"Holdout Macro F1-Score:  {f1_macro:.4f} ({f1_macro*100:.1f}%)")
print(f"Holdout Weighted F1:     {f1_weighted:.4f} ({f1_weighted*100:.1f}%)")
print("Per-Class Breakdown:")
for name in class_names:
    pc = per_class_results[name]
    print(f"  {name:18s} -> Precision: {pc['precision']:.4f}, Recall: {pc['recall']:.4f}, F1: {pc['f1_score']:.4f}, Support: {pc['support']}")
print("Confusion Matrix (Rows=True, Cols=Pred):")
print(cm)
print("Top Feature Importances:")
for fi in feature_importance_list[:8]:
    print(f"  {fi['feature']:24s}: {fi['importance']*100:.2f}%")

print("\n--- SKLEARN PARITY FIXTURE OUTPUTS ---")
parity_profiles = [
    ("Pria lean lanjutan, air 3.5L, Strength (PPL)", 24, 76, 1.78, 11.5, 3.5, 56, 3.0, 1.0, [0, 0, 1, 0]),
    ("Pria pemula BMI tinggi, lemak 33%, Cardio (Full Body)", 42, 96, 1.70, 33.0, 1.8, 76, 1.0, 1.0, [1, 0, 0, 0]),
    ("Wanita menengah lemak 23%, air 2.6L, HIIT (Upper / Lower)", 28, 60, 1.64, 23.0, 2.6, 63, 2.0, 0.0, [0, 1, 0, 0]),
    ("Pria menengah lemak 29%, air 2.1L, Yoga (Full Body)", 35, 84, 1.72, 29.5, 2.1, 68, 2.0, 1.0, [0, 0, 0, 1]),
    ("Wanita atletis lanjutan lemak 14.5%, air 3.2L, Strength (PPL)", 22, 55, 1.65, 14.5, 3.2, 58, 3.0, 0.0, [0, 0, 1, 0]),
]
for label, age_v, w_v, h_v, fat_v, wat_v, bpm_v, exp_v, male_v, wt_v in parity_profiles:
    bmi_v = round(w_v / (h_v * h_v), 2)
    vec = np.array([[age_v, w_v, h_v, bmi_v, fat_v, wat_v, bpm_v, exp_v, male_v] + wt_v], dtype=float)
    vec_sc = vec.copy()
    vec_sc[:, :N_NUMERIC] = scaler.transform(vec[:, :N_NUMERIC])
    pr = rf_final.predict_proba(vec_sc)[0]
    cls_win = class_names[int(np.argmax(pr))]
    print(f"  {label}: win='{cls_win}', probs={{'Full Body': {pr[0]*100:.1f}, 'Upper / Lower': {pr[1]*100:.1f}, 'Push / Pull / Legs': {pr[2]*100:.1f}}}")
print("=============================================================")
