/**
 * Preprocessing & Input Validation — Trisis Gym (Node.js Random Forest Engine)
 * Mereplikasi secara presisi validasi input, urutan 13 fitur pra-sesi, imputasi nilai default,
 * serta normalisasi StandardScaler dari pipeline Python scikit-learn tanpa menjalankan Python.
 */

export const FEATURE_NAMES = [
  'Age',
  'Weight (kg)',
  'Height (m)',
  'BMI',
  'Fat_Percentage',
  'Water_Intake (liters)',
  'Resting_BPM',
  'Experience_Level',
  'Gender_Is_Male',
  'Workout_Type_Cardio',
  'Workout_Type_HIIT',
  'Workout_Type_Strength',
  'Workout_Type_Yoga'
];

const VALID_WORKOUT_TYPES = new Set(['cardio', 'hiit', 'strength', 'yoga']);
const VALID_GENDERS = new Set(['male', 'female', 'pria', 'wanita']);
const VALID_EXPERIENCE_TEXTS = new Set([
  '1',
  '1.0',
  '2',
  '2.0',
  '3',
  '3.0',
  'beginner',
  'pemula',
  'intermediate',
  'menengah',
  'advanced',
  'lanjutan'
]);

export function normalizeExperienceLevel(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { num: 2.0, code: 'intermediate', label: 'Menengah (Level 2)' };
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.max(1, Math.min(3, Math.round(raw)));
    if (rounded === 1) return { num: 1.0, code: 'beginner', label: 'Pemula (Level 1)' };
    if (rounded === 3) return { num: 3.0, code: 'advanced', label: 'Lanjutan (Level 3)' };
    return { num: 2.0, code: 'intermediate', label: 'Menengah (Level 2)' };
  }
  const text = String(raw).trim().toLowerCase();
  if (text === '1' || text === '1.0' || text === 'beginner' || text === 'pemula') {
    return { num: 1.0, code: 'beginner', label: 'Pemula (Level 1)' };
  }
  if (text === '3' || text === '3.0' || text === 'advanced' || text === 'lanjutan') {
    return { num: 3.0, code: 'advanced', label: 'Lanjutan (Level 3)' };
  }
  return { num: 2.0, code: 'intermediate', label: 'Menengah (Level 2)' };
}

function parseStrictFiniteNumber(val) {
  if (typeof val === 'boolean' || Array.isArray(val) || (typeof val === 'object' && val !== null)) {
    return { ok: false, value: NaN };
  }
  if (typeof val === 'string' && val.trim() === '') {
    return { ok: false, value: NaN };
  }
  const num = Number(val);
  if (!Number.isFinite(num)) {
    return { ok: false, value: NaN };
  }
  return { ok: true, value: num };
}

/**
 * Validasi ketat payload untuk endpoint publik/internal POST /api/ml/predict
 * Menolak payload kosong, tipe data salah (mis. string huruf pada kolom angka, array, boolean),
 * serta nilai biometrik di luar rentang fisiologis yang wajar.
 */
export function validateDirectMlInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      code: 'INVALID_PAYLOAD_TYPE',
      message: 'Payload permintaan prediksi harus berupa objek JSON yang valid.'
    };
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    return {
      valid: false,
      code: 'EMPTY_ML_INPUT',
      message: 'Data input prediksi tidak boleh kosong. Sertakan minimal usia, berat, dan tinggi badan.'
    };
  }

  const errors = [];

  const checkNumericRange = (rawVal, fieldLabel, min, max) => {
    if (rawVal === undefined || rawVal === null) return;
    const parsed = parseStrictFiniteNumber(rawVal);
    if (!parsed.ok) {
      errors.push(`Kolom ${fieldLabel} harus berupa angka yang valid.`);
      return;
    }
    if (parsed.value < min || parsed.value > max) {
      errors.push(`Nilai ${fieldLabel} harus berada pada rentang ${min} s/d ${max}.`);
    }
  };

  checkNumericRange(body.age, 'age (usia)', 12, 100);
  checkNumericRange(body.weight ?? body.weightKg ?? body.weight_kg, 'weight (berat kg)', 25, 250);

  const rawH = body.height ?? body.heightCm ?? body.height_cm;
  if (rawH !== undefined && rawH !== null) {
    const parsedH = parseStrictFiniteNumber(rawH);
    if (!parsedH.ok) {
      errors.push('Kolom height (tinggi badan) harus berupa angka yang valid.');
    } else {
      const hVal = parsedH.value;
      const validMeters = hVal >= 1.0 && hVal <= 2.5;
      const validCm = hVal >= 100 && hVal <= 250;
      if (!validMeters && !validCm) {
        errors.push('Nilai height (tinggi badan) harus berada pada rentang 100–250 cm (atau 1.0–2.5 m).');
      }
    }
  }

  checkNumericRange(body.bmi, 'bmi', 10, 70);
  checkNumericRange(body.fatPercentage ?? body.fat_percentage, 'fatPercentage', 3, 65);
  checkNumericRange(body.waterIntake ?? body.water_intake, 'waterIntake', 0.5, 10);
  checkNumericRange(body.restingBpm ?? body.resting_bpm, 'restingBpm', 30, 200);

  if (body.gender !== undefined && body.gender !== null) {
    if (typeof body.gender !== 'string' || !VALID_GENDERS.has(body.gender.trim().toLowerCase())) {
      errors.push("Nilai gender harus 'male' atau 'female'.");
    }
  }

  const rawWt = body.workoutType ?? body.workout_type;
  if (rawWt !== undefined && rawWt !== null && rawWt !== '') {
    if (typeof rawWt !== 'string' || !VALID_WORKOUT_TYPES.has(rawWt.trim().toLowerCase())) {
      errors.push("Nilai workoutType harus salah satu dari: 'cardio', 'hiit', 'strength', atau 'yoga'.");
    }
  }

  const rawExp = body.experienceLevel ?? body.experience_level ?? body.experienceLevelNum;
  if (rawExp !== undefined && rawExp !== null && rawExp !== '') {
    if (typeof rawExp === 'number') {
      if (!Number.isFinite(rawExp) || rawExp < 1 || rawExp > 3) {
        errors.push('Nilai experienceLevel numerik harus berada pada rentang 1 s/d 3.');
      }
    } else if (typeof rawExp === 'string') {
      if (!VALID_EXPERIENCE_TEXTS.has(rawExp.trim().toLowerCase())) {
        errors.push("Nilai experienceLevel harus 'beginner'/'pemula' (1), 'intermediate'/'menengah' (2), atau 'advanced'/'lanjutan' (3).");
      }
    } else {
      errors.push('Tipe data experienceLevel tidak valid.');
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      code: 'INVALID_ML_INPUT',
      message: errors[0],
      errors
    };
  }

  return { valid: true };
}

/**
 * Mengonversi objek profil member menjadi 13 fitur pra-sesi dengan urutan identik terhadap ml/train.py & ml/api.py
 */
export function preprocessProfileFeatures(profile = {}, { preserveExplicitBmi = false } = {}) {
  const age = Number(profile?.age) || 25;
  const rawWeight = Number(profile?.weight_kg ?? profile?.weight ?? profile?.weightKg) || 70;
  const rawHeight = Number(profile?.height_cm ?? profile?.height ?? profile?.heightCm) || 170;
  const rawGender = String(profile?.gender || 'male').trim().toLowerCase();
  const gender = rawGender === 'female' || rawGender === 'wanita' ? 'female' : 'male';
  const isMale = gender === 'male';

  const heightM = rawHeight > 3.0 ? rawHeight / 100.0 : rawHeight;
  const computedBmi = heightM > 0 ? parseFloat((rawWeight / (heightM * heightM)).toFixed(2)) : 24.2;
  const explicitBmi = Number(profile?.bmi);
  const bmi =
    preserveExplicitBmi && Number.isFinite(explicitBmi) && explicitBmi > 0
      ? explicitBmi
      : computedBmi;

  let fatPercentage = Number(profile?.fat_percentage ?? profile?.fatPercentage);
  if (!fatPercentage || Number.isNaN(fatPercentage)) {
    const sexVal = isMale ? 1 : 0;
    fatPercentage = parseFloat((1.2 * bmi + 0.23 * age - 10.8 * sexVal - 5.4).toFixed(1));
    fatPercentage = Math.max(8.0, Math.min(45.0, fatPercentage));
  }

  let waterIntake = Number(profile?.water_intake ?? profile?.waterIntake);
  if (!waterIntake || Number.isNaN(waterIntake)) {
    waterIntake = parseFloat((rawWeight * 0.035).toFixed(1));
    waterIntake = Math.max(1.5, Math.min(4.0, waterIntake));
  }

  let restingBpm = Number(profile?.resting_bpm ?? profile?.restingBpm);
  if (!restingBpm || Number.isNaN(restingBpm)) {
    restingBpm = 64;
  }

  const expInfo = normalizeExperienceLevel(
    profile?.experience_level ?? profile?.experienceLevel ?? profile?.experienceLevelNum
  );

  const explicitType = String(profile?.workout_type ?? profile?.workoutType ?? '').trim().toLowerCase();
  const goal = String(profile?.fitness_goal ?? profile?.fitnessGoal ?? 'muscle_building').toLowerCase();
  let workoutType = 'strength';
  if (VALID_WORKOUT_TYPES.has(explicitType)) {
    workoutType = explicitType;
  } else if (goal.includes('loss') || goal.includes('weight')) {
    workoutType = 'hiit';
  } else if (goal.includes('endurance') || goal.includes('cardio')) {
    workoutType = 'cardio';
  } else if (goal.includes('flexibility') || goal.includes('rehab')) {
    workoutType = 'yoga';
  }

  // Urutan wajib 13 fitur pra-sesi:
  // 0: Age, 1: Weight (kg), 2: Height (m), 3: BMI, 4: Fat_Percentage,
  // 5: Water_Intake (liters), 6: Resting_BPM, 7: Experience_Level,
  // 8: Gender_Is_Male, 9..12: Workout_Type_[Cardio, HIIT, Strength, Yoga]
  const featureVector = [
    age,
    rawWeight,
    heightM,
    bmi,
    fatPercentage,
    waterIntake,
    restingBpm,
    expInfo.num,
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
    experienceLevel: expInfo.code,
    experienceLevelNum: expInfo.num,
    experienceLabel: expInfo.label,
    workoutType,
    featureVector
  };
}

/**
 * Menerapkan StandardScaler (x - mean) / scale hanya pada 8 fitur numerik pertama (numeric_scaled_count = 8)
 */
export function scaleFeatureVector(rawVector, scaler, numericScaledCount = 8) {
  const scaled = [...rawVector];
  if (!scaler || !Array.isArray(scaler.mean) || !Array.isArray(scaler.scale)) {
    return scaled;
  }
  const nScaled = Math.min(numericScaledCount, scaler.mean.length, scaler.scale.length, scaled.length);
  for (let i = 0; i < nScaled; i++) {
    const denom = scaler.scale[i] || 1;
    scaled[i] = (scaled[i] - scaler.mean[i]) / denom;
  }
  return scaled;
}
