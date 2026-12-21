import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBmi,
  calculateNormalWeightRangeWHO,
  calculateIdealWeightBroca,
  getActivityMultiplier,
  calculateMacroEstimates
} from '../src/ml/macroCalculator.js';

test('1. calculateBmi menghitung BMI dan kategori WHO dengan tepat', () => {
  assert.deepEqual(calculateBmi(70, 175), { bmi: 22.86, category: 'Normal / Ideal' });
  assert.deepEqual(calculateBmi(50, 175), { bmi: 16.33, category: 'Berat Kurang (Underweight)' });
  assert.deepEqual(calculateBmi(82, 175), { bmi: 26.78, category: 'Berat Berlebih (Overweight)' });
  assert.deepEqual(calculateBmi(100, 175), { bmi: 32.65, category: 'Obesitas (Obese)' });
  assert.throws(() => calculateBmi(0, 175));
  assert.throws(() => calculateBmi(70, -10));
});

test('2. Rentang berat normal WHO dan target berat ideal Broca akurat', () => {
  // 175 cm -> 1.75^2 = 3.0625 -> min 56.7 kg, max 76.3 kg
  assert.deepEqual(calculateNormalWeightRangeWHO(175), { minKg: 56.7, maxKg: 76.3 });
  // Pria 175 cm -> (175 - 100) * 0.9 = 67.5 kg
  assert.equal(calculateIdealWeightBroca(175, 'male'), 67.5);
  // Wanita 160 cm -> (160 - 100) * 0.85 = 51.0 kg
  assert.equal(calculateIdealWeightBroca(160, 'female'), 51.0);
});

test('3. Faktor aktivitas TDEE dinamis mengikuti frekuensi latihan mingguan (daysPerWeek)', () => {
  assert.equal(getActivityMultiplier(2).factor, 1.375);
  assert.equal(getActivityMultiplier(3).factor, 1.55);
  assert.equal(getActivityMultiplier(4).factor, 1.55);
  assert.equal(getActivityMultiplier(5).factor, 1.725);
  assert.equal(getActivityMultiplier(6).factor, 1.725);
});

test('4. calculateMacroEstimates (Pria 25 th, 70 kg, 175 cm, 4 hari, muscle_building) sesuai hitungan manual Mifflin-St Jeor', () => {
  const res = calculateMacroEstimates({
    age: 25,
    weight: 70,
    height: 175,
    gender: 'male',
    daysPerWeek: 4,
    fitnessGoal: 'muscle_building'
  });

  // BMR = 10*70 + 6.25*175 - 5*25 + 5 = 1673.75 -> 1674
  assert.equal(res.bmr, 1674);
  // TDEE = round(1673.75 * 1.55) = 2594
  assert.equal(res.tdee, 2594);
  assert.equal(res.activityFactor, 1.55);
  // Surplus +300 -> 2894
  assert.equal(res.targetCalories, 2894);
  assert.equal(res.safetyFloorApplied, false);
  // Protein = round(70 * 1.8) = 126g, Fat = round(2894*0.25/9) = 80g, Carbs = round((2894 - 504 - 720)/4) = 418g
  assert.equal(res.macros.protein.grams, 126);
  assert.equal(res.macros.fat.grams, 80);
  assert.equal(res.macros.carbs.grams, 418);
  assert.match(res.method, /BASELINE/i);
  assert.match(res.disclaimer, /bukan pengganti konsultasi ahli gizi/i);
});

test('5. Safety floor 1200 kkal (Wanita) dan 1400 kkal (Pria) mencegah defisit kalori ekstrem', () => {
  const femaleLoss = calculateMacroEstimates({
    age: 35,
    weight: 48,
    height: 155,
    gender: 'female',
    daysPerWeek: 2,
    fitnessGoal: 'fat_loss'
  });
  // BMR = 1112.75, TDEE = 1530, 1530 - 400 = 1130 -> clamp 1200
  assert.equal(femaleLoss.bmr, 1113);
  assert.equal(femaleLoss.tdee, 1530);
  assert.equal(femaleLoss.targetCalories, 1200);
  assert.equal(femaleLoss.safetyFloor, 1200);
  assert.equal(femaleLoss.safetyFloorApplied, true);

  const maleLoss = calculateMacroEstimates({
    age: 60,
    weight: 50,
    height: 160,
    gender: 'male',
    daysPerWeek: 2,
    fitnessGoal: 'fat_loss'
  });
  // BMR = 1205, TDEE = 1657, 1657 - 400 = 1257 -> clamp 1400
  assert.equal(maleLoss.bmr, 1205);
  assert.equal(maleLoss.tdee, 1657);
  assert.equal(maleLoss.targetCalories, 1400);
  assert.equal(maleLoss.safetyFloor, 1400);
  assert.equal(maleLoss.safetyFloorApplied, true);
});
