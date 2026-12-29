/**
 * Helper & konstanta bersama untuk Halaman Profil (Read-Only) dan Halaman Edit Profil
 */

export const GOAL_LABELS = {
  fat_loss: 'Penurunan Lemak (Fat Loss)',
  muscle_building: 'Pembentukan Otot (Hypertrophy)',
  general_fitness: 'Kebugaran Umum (Maintenance)',
  maintenance: 'Pemeliharaan Kebugaran (Maintenance)'
};

export const EXPERIENCE_LABELS = {
  beginner: 'Pemula',
  intermediate: 'Menengah',
  advanced: 'Lanjutan'
};

export const WORKOUT_TYPE_LABELS = {
  strength: 'Strength (Beban)',
  hiit: 'HIIT (Intensif)',
  cardio: 'Cardio (Stamina)',
  yoga: 'Yoga & Mobility'
};

export const GENDER_LABELS = {
  male: 'Pria',
  female: 'Wanita'
};

export function buildGeneralForm(profile, user) {
  return {
    name: profile?.name || user?.name || '',
    email: profile?.email || user?.email || '',
    phone: profile?.phone || user?.phone || '',
    avatarUrl: profile?.avatarUrl !== undefined ? profile.avatarUrl : (user?.avatarUrl || null),
    emergencyContact:
      profile?.emergencyContact !== undefined
        ? profile.emergencyContact
        : (user?.emergencyContact || ''),
    address: profile?.address !== undefined ? profile.address : (user?.address || '')
  };
}

export function buildFitnessForm(profile) {
  return {
    age: profile?.age || 23,
    gender: profile?.gender || 'male',
    height: profile?.height || 172,
    weight: profile?.weight || 68,
    targetWeight: profile?.targetWeight || 72,
    fatPercentage: profile?.fatPercentage || profile?.fat_percentage || '',
    waterIntake: profile?.waterIntake || profile?.water_intake || '',
    restingBpm: profile?.restingBpm || profile?.resting_bpm || 64,
    workoutType: profile?.workoutType || profile?.workout_type || 'strength',
    daysPerWeek: profile?.daysPerWeek || 4,
    experienceLevel: profile?.experienceLevel || 'intermediate',
    fitnessGoal: profile?.fitnessGoal || 'muscle_building',
    medicalNotes: profile?.medicalNotes || ''
  };
}

export function getInitials(name) {
  const parts = String(name || 'M').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function computeSystemPhysiology(data = {}) {
  const hCm = Number(data.height) || 172;
  const hM = hCm / 100;
  const wK = Number(data.weight) || 68;
  const ageVal = Number(data.age) || 23;
  const isFemale = data.gender === 'female';
  const isMale = !isFemale;
  const bmiNum = hM > 0 ? wK / (hM * hM) : 23;
  const bmiVal = bmiNum.toFixed(1);

  const minNormalKg = Number((18.5 * hM * hM).toFixed(1));
  const maxNormalKg = Number((24.9 * hM * hM).toFixed(1));
  const idealWeight = Number(
    (hCm >= 150
      ? (hCm - 100) * (isFemale ? 0.85 : 0.9)
      : (isFemale ? 21.5 : 22.2) * hM * hM
    ).toFixed(1)
  );
  const diffFromIdeal = Number((idealWeight - wK).toFixed(1));

  let bmiCategory = 'Normal / Ideal';
  let bmiTextColor = 'text-emerald-400';
  let bmiBadgeStyle = 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10';
  let bmiBarColor = 'from-emerald-500 to-emerald-400';
  let systemAdvice = '';

  if (bmiNum < 18.5) {
    bmiCategory = 'Berat Kurang';
    bmiTextColor = 'text-sky-400';
    bmiBadgeStyle = 'text-sky-400 border-sky-500/25 bg-sky-500/10';
    bmiBarColor = 'from-sky-500 to-sky-400';
    const needMin = (minNormalKg - wK).toFixed(1);
    systemAdvice = `Berat Anda ${needMin} kg di bawah batas normal (${minNormalKg} kg). Disarankan surplus kalori bersih menuju target ideal ${idealWeight} kg.`;
  } else if (bmiNum >= 25 && bmiNum < 30) {
    bmiCategory = 'Berat Berlebih';
    bmiTextColor = 'text-amber-400';
    bmiBadgeStyle = 'text-amber-400 border-amber-500/25 bg-amber-500/10';
    bmiBarColor = 'from-amber-500 to-amber-400';
    const excessMax = (wK - maxNormalKg).toFixed(1);
    systemAdvice = `Berat Anda ${excessMax} kg di atas batas atas normal (${maxNormalKg} kg). Disarankan penurunan terukur menuju target ideal ${idealWeight} kg.`;
  } else if (bmiNum >= 30) {
    bmiCategory = 'Obesitas';
    bmiTextColor = 'text-rose-400';
    bmiBadgeStyle = 'text-rose-400 border-rose-500/25 bg-rose-500/10';
    bmiBarColor = 'from-rose-500 to-rose-400';
    systemAdvice = `Disarankan program bertahap menuju rentang normal (${minNormalKg} – ${maxNormalKg} kg) dengan titik ideal ${idealWeight} kg.`;
  } else if (Math.abs(diffFromIdeal) <= 2.0) {
    systemAdvice = `Proporsi tubuh Anda sangat ideal (${wK} kg ≈ titik optimal ${idealWeight} kg). Fokus pada pemeliharaan massa otot.`;
  } else if (diffFromIdeal > 0) {
    systemAdvice = `Berat Anda Normal dan masih memiliki ruang optimal +${diffFromIdeal} kg menuju titik ideal ${idealWeight} kg.`;
  } else {
    systemAdvice = `Berat Anda berada di rentang Normal (${minNormalKg} – ${maxNormalKg} kg) dengan titik ideal di ${idealWeight} kg.`;
  }

  const bmiPct = Math.max(6, Math.min(96, Math.round(((bmiNum - 14) / (38 - 14)) * 100)));

  const estFat = Math.max(
    8,
    Math.min(45, parseFloat((1.2 * bmiNum + 0.23 * ageVal - 10.8 * (isMale ? 1 : 0) - 5.4).toFixed(1)))
  );

  let fatCategory = 'Bugar / Standar';
  if (isMale) {
    if (estFat < 14) fatCategory = 'Atletis';
    else if (estFat <= 20) fatCategory = 'Bugar / Ideal';
    else if (estFat <= 25) fatCategory = 'Rata-rata';
    else fatCategory = 'Di Atas Ideal';
  } else {
    if (estFat < 21) fatCategory = 'Atletis';
    else if (estFat <= 27) fatCategory = 'Bugar / Ideal';
    else if (estFat <= 32) fatCategory = 'Rata-rata';
    else fatCategory = 'Di Atas Ideal';
  }

  const estWater = Math.max(1.5, Math.min(4.0, parseFloat((wK * 0.035).toFixed(1))));
  const waterGlasses = Math.round((estWater * 1000) / 250);

  const exp = data.experienceLevel || 'intermediate';
  const estBpm = exp === 'advanced' ? 58 : exp === 'intermediate' ? 64 : 70;
  const bpmDesc =
    exp === 'advanced'
      ? 'Acuan terlatih (55–62 BPM)'
      : exp === 'intermediate'
      ? 'Acuan bugar aktif (60–68 BPM)'
      : 'Acuan standar pemula (66–74 BPM)';

  const goal = data.fitnessGoal || 'muscle_building';
  const recommendedWorkoutType = goal === 'fat_loss' ? 'hiit' : 'strength';

  return {
    hCm,
    wK,
    bmiVal,
    bmiNum,
    bmiCategory,
    bmiTextColor,
    bmiBadgeStyle,
    bmiBarColor,
    bmiPct,
    minNormalKg,
    maxNormalKg,
    idealWeight,
    diffFromIdeal,
    systemAdvice,
    estFat,
    fatCategory,
    estWater,
    waterGlasses,
    estBpm,
    bpmDesc,
    recommendedWorkoutType
  };
}

export function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Pilih file gambar berformat JPG, PNG, atau WebP.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Ukuran file gambar maksimal 5 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar rusak atau format tidak didukung.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
