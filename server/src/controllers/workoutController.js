import { deleteWorkout, listWorkouts, saveWorkout } from '../services/workoutStore.js';
import { shiftDateKey, wibDateKey } from '../utils/dateUtils.js';

const MAX_EXERCISES = 12;
const MAX_SETS = 12;
const MAX_LATE_DAYS = 7;

const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const isBetween = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function readSet(set) {
  if (Number.isInteger(set?.seconds) && isBetween(set.seconds, 1, 4 * 60 * 60)) return { seconds: set.seconds };
  if (isBetween(set?.weight, 0, 500) && Number.isInteger(set?.reps) && isBetween(set.reps, 1, 200)) {
    return { weight: Math.round(set.weight * 100) / 100, reps: set.reps };
  }
  return null;
}

function readExercises(value) {
  if (!Array.isArray(value) || value.length > MAX_EXERCISES) return null;
  const exercises = [];
  for (const item of value) {
    if (!isText(item?.name, 100) || !Array.isArray(item.sets) || item.sets.length < 1 || item.sets.length > MAX_SETS) return null;
    const sets = item.sets.map(readSet);
    const name = item.name.trim();
    if (sets.includes(null) || exercises.some((other) => other.name === name)) return null;
    exercises.push({ name, sets });
  }
  return exercises;
}

/** Tanggal boleh mundur sedikit karena catatan bisa tertahan di HP saat sinyal putus. */
function readDate(value) {
  const today = wibDateKey();
  if (value === undefined) return today;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || shiftDateKey(value, 0) !== value) return null;
  return value <= today && value >= shiftDateKey(today, -MAX_LATE_DAYS) ? value : null;
}

export async function getMyWorkouts(req, res) {
  return res.json({ success: true, data: await listWorkouts(req.user.id) });
}

export async function saveMyWorkout(req, res) {
  const { sessionName } = req.body || {};
  const date = readDate(req.body?.date);
  const exercises = readExercises(req.body?.exercises);
  if (!date || !exercises || !isText(sessionName, 120)) {
    return res.status(400).json({ success: false, message: 'Catatan latihan tidak valid. Cek lagi beban dan repetisinya.' });
  }
  return res.json({ success: true, data: await saveWorkout(req.user.id, { date, sessionName: sessionName.trim(), exercises }) });
}

export async function deleteMyWorkout(req, res) {
  if (!(await deleteWorkout(req.user.id, req.params.id))) {
    return res.status(404).json({ success: false, message: 'Catatan latihan tidak ditemukan.' });
  }
  return res.json({ success: true });
}
