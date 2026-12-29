// Foto gerakan dari Unsplash (Unsplash License, bebas dipakai termasuk komersial).
// Sumber tiap foto: https://unsplash.com/photos/<id pada komentar>
const EXERCISE_PHOTOS = {
  'Barbell Squat': 'squat', // GQNLtr4sOVY
  'Barbell Bench Press': 'bench-press', // Dueawl5Q75s
  'Incline DB Press': 'incline-press', // lLZgDQ47qPU
  'Barbell Deadlift': 'deadlift', // E3wehabi_B4
  'Romanian Deadlift': 'romanian-deadlift', // tBz38YWor3I
  'Pull-up / Lat Pulldown': 'lat-pulldown', // A-fnVvkTqlY
  'Leg Press': 'leg-press', // bWxf0-B_Hao
  'Treadmill Incline Walk / Jogging': 'treadmill', // _cUZkx0wTyM
  'Stationary Bike Interval (DHZ)': 'stationary-bike', // A_ftsTh53lM
  'Kettlebell / Dumbbell Circuit HIIT': 'kettlebell', // nLNOM0asvfI
  'Dynamic Mobility & Yoga Stretch': 'stretching', // 3AdUo5OtXxA
  Plank: 'plank' // XxD_wt6lDpc
};

const toSrc = (file) => `/images/program/${file}.jpg`;

export const REST_DAY_PHOTO = toSrc('stretching');

// Tiap sesi memakai foto gerakan pertamanya yang belum dipakai sesi lain.
export function photosForSchedule(schedule) {
  const used = new Set();
  return schedule.map((plan) => {
    const candidates = (plan.exercises || []).filter((exercise) => EXERCISE_PHOTOS[exercise]);
    const exercise = candidates.find((name) => !used.has(EXERCISE_PHOTOS[name])) || candidates[0] || null;
    const file = EXERCISE_PHOTOS[exercise] || 'cardio';
    used.add(file);
    return { exercise, src: toSrc(file) };
  });
}
