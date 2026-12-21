import test from 'node:test';
import assert from 'node:assert/strict';

const { randomForestModel } = await import('../src/ml/randomForestModel.js');
const { clientRandomForest } = await import('../../client/src/services/randomForestClient.js');

const PROFILES = [
  {
    label: 'Pria muda muscle building 4 hari (default)',
    profile: { age: 23, gender: 'male', height: 172, weight: 68, daysPerWeek: 4, fitnessGoal: 'muscle_building', fatPercentage: 16.5, waterIntake: 2.5, restingBpm: 64, workoutType: 'strength' }
  },
  {
    label: 'Wanita fat loss batas safety floor 1200 kkal',
    profile: { age: 35, gender: 'female', height: 155, weight: 48, daysPerWeek: 2, fitnessGoal: 'fat_loss', fatPercentage: 25.0, waterIntake: 1.9, restingBpm: 68, workoutType: 'hiit' }
  },
  {
    label: 'Pria lean intensif 5 hari PPL',
    profile: { age: 24, gender: 'male', height: 178, weight: 76, daysPerWeek: 5, fitnessGoal: 'muscle_building', fatPercentage: 11.5, waterIntake: 3.5, restingBpm: 56, workoutType: 'strength' }
  },
  {
    label: 'Pria dewasa BMI tinggi Cardio 3 hari',
    profile: { age: 42, gender: 'male', height: 170, weight: 96, daysPerWeek: 3, fitnessGoal: 'fat_loss', fatPercentage: 33.0, waterIntake: 1.8, restingBpm: 76, workoutType: 'cardio' }
  },
  {
    label: 'Wanita maintenance Yoga 4 hari',
    profile: { age: 29, gender: 'female', height: 163, weight: 58, daysPerWeek: 4, fitnessGoal: 'general_fitness', fatPercentage: 22.0, waterIntake: 2.4, restingBpm: 62, workoutType: 'yoga' }
  }
];

test('1. Paritas penuh Client (randomForestClient.js) vs Server (randomForestModel.js) untuk Split & Probabilitas', () => {
  for (const item of PROFILES) {
    const serverSplit = randomForestModel.predictWorkoutSplit(item.profile);
    const clientSplit = clientRandomForest.predictWorkoutSplit(item.profile);

    assert.equal(
      clientSplit.recommendedSplit,
      serverSplit.recommendedSplit,
      `Recommended split client vs server harus sama untuk: ${item.label}`
    );
    assert.deepEqual(
      clientSplit.probabilities,
      serverSplit.probabilities,
      `Distribusi probabilitas client vs server harus identik untuk: ${item.label}`
    );
  }
});

test('2. Paritas penuh Client vs Server untuk BMR, TDEE, Safety Floor, dan Makronutrisi', () => {
  for (const item of PROFILES) {
    const serverMacro = randomForestModel.predictMacronutrients(item.profile);
    const clientMacro = clientRandomForest.predictMacronutrients(item.profile);

    assert.equal(clientMacro.bmr, serverMacro.bmr, `BMR harus identik: ${item.label}`);
    assert.equal(clientMacro.tdee, serverMacro.tdee, `TDEE harus identik: ${item.label}`);
    assert.equal(clientMacro.targetCalories, serverMacro.targetCalories, `Target kalori harus identik: ${item.label}`);
    assert.equal(clientMacro.macros.protein.grams, serverMacro.macros.protein.grams, `Protein harus identik: ${item.label}`);
    assert.equal(clientMacro.macros.carbs.grams, serverMacro.macros.carbs.grams, `Karbo harus identik: ${item.label}`);
    assert.equal(clientMacro.macros.fat.grams, serverMacro.macros.fat.grams, `Lemak harus identik: ${item.label}`);
  }
});
