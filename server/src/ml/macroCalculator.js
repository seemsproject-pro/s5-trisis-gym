/**
 * Biometric & Macronutrient Baseline Calculator — Trisis Gym
 * Perhitungan deterministik transparan berbasis:
 * - BMI & Rentang Berat Normal: Standar WHO (BMI 18.5 – 24.9 kg/m^2)
 * - Target Berat Ideal Sistem: Formula Broca (Pria 0.90, Wanita 0.85)
 * - BMR: Persamaan Mifflin-St Jeor
 * - TDEE: Faktor aktivitas berbasis frekuensi latihan mingguan (daysPerWeek)
 * - Safety Floor: Minimum 1400 kkal (Pria) / 1200 kkal (Wanita)
 *
 * Catatan: Modul ini adalah BASELINE deterministik, bukan model regresi ML
 * dan bukan pengganti konsultasi ahli gizi atau tenaga medis klinis.
 */

export function calculateBmi(weightKg, heightCm) {
  const w = Number(weightKg);
  const hCm = Number(heightCm);
  if (!Number.isFinite(w) || !Number.isFinite(hCm) || w <= 0 || hCm <= 0) {
    throw new Error('Berat badan dan tinggi badan harus berupa angka positif.');
  }
  const hM = hCm / 100;
  const bmi = Number((w / (hM * hM)).toFixed(2));

  let category = 'Normal / Ideal';
  if (bmi < 18.5) category = 'Berat Kurang (Underweight)';
  else if (bmi >= 25 && bmi < 30) category = 'Berat Berlebih (Overweight)';
  else if (bmi >= 30) category = 'Obesitas (Obese)';

  return { bmi, category };
}

export function calculateNormalWeightRangeWHO(heightCm) {
  const hCm = Number(heightCm);
  if (!Number.isFinite(hCm) || hCm <= 0) {
    throw new Error('Tinggi badan harus berupa angka positif.');
  }
  const hM = hCm / 100;
  const minKg = Number((18.5 * hM * hM).toFixed(1));
  const maxKg = Number((24.9 * hM * hM).toFixed(1));
  return { minKg, maxKg };
}

export function calculateIdealWeightBroca(heightCm, gender = 'male') {
  const hCm = Number(heightCm);
  if (!Number.isFinite(hCm) || hCm <= 0) {
    throw new Error('Tinggi badan harus berupa angka positif.');
  }
  const isFemale = String(gender || 'male').trim().toLowerCase() === 'female';
  const hM = hCm / 100;

  if (hCm >= 150) {
    return Number(((hCm - 100) * (isFemale ? 0.85 : 0.9)).toFixed(1));
  }
  return Number(((isFemale ? 21.5 : 22.2) * hM * hM).toFixed(1));
}

export function getActivityMultiplier(daysPerWeek) {
  const days = Number(daysPerWeek) || 4;
  if (days <= 2) {
    return { factor: 1.375, label: 'Ringan (1–2 hari/minggu)' };
  }
  if (days <= 4) {
    return { factor: 1.55, label: 'Sedang (3–4 hari/minggu)' };
  }
  return { factor: 1.725, label: 'Aktif / Intensif (5–7 hari/minggu)' };
}

export function calculateMacroEstimates(profile = {}) {
  const age = Number(profile.age) || 25;
  const weight = Number(profile.weight_kg ?? profile.weight) || 70;
  const height = Number(profile.height_cm ?? profile.height) || 170;
  const gender = String(profile.gender || 'male').trim().toLowerCase();
  const isMale = gender !== 'female';
  const daysPerWeek = Number(profile.days_per_week ?? profile.daysPerWeek) || 4;
  const goal = String(profile.fitness_goal || profile.fitnessGoal || 'muscle_building').trim().toLowerCase();

  // 1. BMR Mifflin-St Jeor
  const bmrRaw = 10 * weight + 6.25 * height - 5 * age + (isMale ? 5 : -161);
  const bmr = Math.round(bmrRaw);

  // 2. TDEE berbasis frekuensi latihan mingguan member
  const activity = getActivityMultiplier(daysPerWeek);
  const tdee = Math.round(bmrRaw * activity.factor);

  // 3. Penyesuaian kalori + Safety Floor (1400 kkal pria / 1200 kkal wanita)
  const safetyFloor = isMale ? 1400 : 1200;
  let targetCalories = tdee;
  let proteinPerKg = 1.6;
  let calorieAdjustmentLabel = 'Pemeliharaan (0 kkal)';

  if (goal.includes('loss') || goal.includes('weight') || goal.includes('cut')) {
    targetCalories = Math.max(safetyFloor, Math.round(tdee - 400));
    proteinPerKg = 2.0;
    calorieAdjustmentLabel = `Defisit Moderat (-400 kkal, batas aman minimum ${safetyFloor} kkal)`;
  } else if (goal.includes('muscle') || goal.includes('gain') || goal.includes('hypertrophy') || goal.includes('bulk')) {
    targetCalories = Math.max(safetyFloor, Math.round(tdee + 300));
    proteinPerKg = 1.8;
    calorieAdjustmentLabel = 'Surplus Terkontrol (+300 kkal)';
  } else {
    targetCalories = Math.max(safetyFloor, tdee);
    proteinPerKg = 1.6;
  }

  // 4. Distribusi Makronutrisi (Protein g/kg, Lemak 25%, Karbohidrat sisa kalori min 50g)
  const proteinGrams = Math.round(weight * proteinPerKg);
  const fatGrams = Math.round((targetCalories * 0.25) / 9);
  const remainingCalories = targetCalories - proteinGrams * 4 - fatGrams * 9;
  const carbGrams = Math.max(50, Math.round(remainingCalories / 4));

  const proteinCalories = proteinGrams * 4;
  const fatCalories = fatGrams * 9;
  const carbCalories = carbGrams * 4;
  const totalMacroCalories = proteinCalories + fatCalories + carbCalories;

  const safetyFloorApplied =
    (goal.includes('loss') || goal.includes('weight') || goal.includes('cut')) &&
    Math.round(tdee - 400) < safetyFloor;

  const hydrationBaselineLiters = Math.max(1.5, Math.min(4.5, Number((weight * 0.035).toFixed(1))));

  return {
    method: 'BASELINE (Mifflin-St Jeor)',
    bmr,
    tdee,
    activityFactor: activity.factor,
    activityLabel: activity.label,
    daysPerWeek,
    safetyFloor,
    safetyFloorApplied,
    calorieAdjustmentLabel,
    proteinPerKg,
    hydrationBaselineLiters,
    targetCalories,
    macros: {
      protein: {
        grams: proteinGrams,
        perKg: proteinPerKg,
        calories: proteinCalories,
        percentage: Math.round((proteinCalories / totalMacroCalories) * 100)
      },
      carbs: {
        grams: carbGrams,
        calories: carbCalories,
        percentage: Math.round((carbCalories / totalMacroCalories) * 100)
      },
      fat: {
        grams: fatGrams,
        calories: fatCalories,
        percentage: Math.round((fatCalories / totalMacroCalories) * 100)
      }
    },
    caloriesPerMacro: {
      protein: proteinCalories,
      fats: fatCalories,
      carbs: carbCalories
    },
    formulaDetails: `BMR Mifflin-St Jeor (${bmr} kkal) × faktor aktivitas ${activity.factor} (${daysPerWeek} hari/minggu) = TDEE ${tdee} kkal. ${calorieAdjustmentLabel}.`,
    disclaimer:
      'Estimasi makronutrisi dihitung menggunakan baseline deterministik Mifflin-St Jeor (bukan prediksi regresi ML) dan bukan pengganti konsultasi ahli gizi atau tenaga kesehatan.'
  };
}
