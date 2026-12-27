import test from 'node:test';
import assert from 'node:assert/strict';

const { randomForestModel } = await import('../src/ml/randomForestModel.js');
const { clientRandomForest } = await import('../../client/src/services/randomForestClient.js');

const PROFILES = [
  {
    label: 'Pria muda muscle building 4 hari menengah (Upper / Lower)',
    profile: { age: 23, gender: 'male', height: 172, weight: 68, daysPerWeek: 4, fitnessGoal: 'muscle_building', experienceLevel: 'intermediate', fatPercentage: 16.5, waterIntake: 2.5, restingBpm: 64, workoutType: 'strength' }
  },
  {
    label: 'Wanita pemula fat loss batas safety floor 1200 kkal (Full Body)',
    profile: { age: 35, gender: 'female', height: 155, weight: 48, daysPerWeek: 2, fitnessGoal: 'fat_loss', experienceLevel: 'beginner', fatPercentage: 25.0, waterIntake: 1.9, restingBpm: 68, workoutType: 'hiit' }
  },
  {
    label: 'Pria lean lanjutan intensif 5 hari (Push / Pull / Legs)',
    profile: { age: 24, gender: 'male', height: 178, weight: 76, daysPerWeek: 5, fitnessGoal: 'muscle_building', experienceLevel: 'advanced', fatPercentage: 11.5, waterIntake: 3.5, restingBpm: 56, workoutType: 'strength' }
  },
  {
    label: 'Pria dewasa pemula BMI tinggi Cardio 3 hari (Full Body)',
    profile: { age: 42, gender: 'male', height: 170, weight: 96, daysPerWeek: 3, fitnessGoal: 'fat_loss', experienceLevel: 'beginner', fatPercentage: 33.0, waterIntake: 1.8, restingBpm: 76, workoutType: 'cardio' }
  },
  {
    label: 'Wanita menengah maintenance Yoga 4 hari',
    profile: { age: 29, gender: 'female', height: 163, weight: 58, daysPerWeek: 4, fitnessGoal: 'general_fitness', experienceLevel: 'intermediate', fatPercentage: 22.0, waterIntake: 2.4, restingBpm: 62, workoutType: 'yoga' }
  }
];

test('1. Paritas penuh Client (randomForestClient.js) vs Server (randomForestModel.js) untuk Split, Probabilitas & Kohort Kaggle', () => {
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
    assert.deepEqual(
      clientSplit.kaggleCohort,
      serverSplit.kaggleCohort,
      `Referensi kohort Kaggle client vs server harus identik untuk: ${item.label}`
    );
  }
});

test('2. Paritas penuh Client vs Server untuk BMR, TDEE, Safety Floor, Makronutrisi & Kalibrasi Hidrasi/Kalori Sesi Kaggle', () => {
  for (const item of PROFILES) {
    const serverMacro = randomForestModel.predictMacronutrients(item.profile);
    const clientMacro = clientRandomForest.predictMacronutrients(item.profile);

    assert.equal(clientMacro.bmr, serverMacro.bmr, `BMR harus identik: ${item.label}`);
    assert.equal(clientMacro.tdee, serverMacro.tdee, `TDEE harus identik: ${item.label}`);
    assert.equal(clientMacro.targetCalories, serverMacro.targetCalories, `Target kalori harus identik: ${item.label}`);
    assert.equal(clientMacro.proteinPerKg, serverMacro.proteinPerKg, `Rasio protein g/kg harus identik: ${item.label}`);
    assert.equal(clientMacro.hydrationTargetLiters, serverMacro.hydrationTargetLiters, `Target hidrasi harus identik: ${item.label}`);
    assert.equal(clientMacro.macros.protein.grams, serverMacro.macros.protein.grams, `Protein harus identik: ${item.label}`);
    assert.equal(clientMacro.macros.carbs.grams, serverMacro.macros.carbs.grams, `Karbo harus identik: ${item.label}`);
    assert.equal(clientMacro.macros.fat.grams, serverMacro.macros.fat.grams, `Lemak harus identik: ${item.label}`);
    assert.deepEqual(clientMacro.kaggleNutritionReference, serverMacro.kaggleNutritionReference);
  }
});

test('3. Jadwal latihan N hari gym (2 s/d 6 hari) berisi tepat N hari latihan aktif di gym dengan target durasi & kalori sesi Kaggle', () => {
  for (const days of [2, 3, 4, 5, 6]) {
    for (const item of PROFILES) {
      const customProfile = { ...item.profile, daysPerWeek: days };
      const serverSplit = randomForestModel.predictWorkoutSplit(customProfile);
      const clientSplit = clientRandomForest.predictWorkoutSplit(customProfile);

      assert.equal(serverSplit.schedule.length, days, `Server wajib menghasilkan tepat ${days} hari gym`);
      assert.equal(clientSplit.schedule.length, days, `Client wajib menghasilkan tepat ${days} hari gym`);
      assert.equal(serverSplit.scheduleDetails.restDaysOutsideGym, 7 - days);
      assert.equal(clientSplit.scheduleDetails.restDaysOutsideGym, 7 - days);
      assert.deepEqual(clientSplit.schedule, serverSplit.schedule);

      for (const dayItem of serverSplit.schedule) {
        assert.ok(
          Array.isArray(dayItem.exercises) && dayItem.exercises.length >= 4,
          `Setiap hari pilihan gym (${days}x) wajib berisi minimal 4 gerakan nyata di gym, bukan hari istirahat`
        );
        assert.ok(
          !/istirahat/i.test(dayItem.name) && !/istirahat/i.test(dayItem.focus),
          `Tidak boleh ada kartu Istirahat di dalam ${days} hari kunjungan gym`
        );
        assert.ok(dayItem.targetDurationMin >= 45, 'Target durasi menit sesi dari dataset Kaggle harus valid');
        assert.ok(dayItem.estimatedCalories >= 250, 'Estimasi kalori terbakar per sesi dari dataset Kaggle harus valid');
      }
    }
  }
});
