/** Aturan catat latihan: set berisi { weight, reps } untuk gerakan beban, atau { seconds } untuk gerakan berdurasi. */
const SECONDS = ['Plank', 'Kettlebell / Dumbbell Circuit HIIT', 'Mountain Climber & Burpee Flow'];
const MINUTES = ['Treadmill Incline Walk / Jogging', 'Stationary Bike Interval (DHZ)', 'Dynamic Mobility & Yoga Stretch'];
const MAX_WEIGHT = 500;
const MAX_AMOUNT = { reps: 200, seconds: 3600, minutes: 240 };

export const UNIT_LABELS = { reps: 'Repetisi', seconds: 'Detik', minutes: 'Menit' };

export function unitOf(name) {
  if (SECONDS.includes(name)) return 'seconds';
  return MINUTES.includes(name) ? 'minutes' : 'reps';
}

export function parseNumber(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

const formatNumber = (value) => value.toLocaleString('id-ID', { maximumFractionDigits: 2 });

export function formatDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDuration(seconds) {
  return seconds >= 60 && seconds % 60 === 0 ? `${seconds / 60} menit` : `${seconds} detik`;
}

export function formatSet(set) {
  const text = set.seconds ? formatDuration(set.seconds) : set.weight > 0 ? `${formatNumber(set.weight)} kg × ${set.reps}` : `${set.reps} repetisi`;
  // Spasi yang tidak terpotong, supaya satu set tidak terbelah ke dua baris
  return text.replaceAll(' ', '\u00a0');
}

/** Jeda antar set dalam detik; 0 untuk kardio yang memang tidak punya jeda. */
export function restSecondsOf(info) {
  const match = String(info?.restSeconds || '').match(/^(\d+)[^\d]*(?:\d+)?\s*Detik/i);
  return match ? Number(match[1]) : 0;
}

export function lastPerformance(logs, name) {
  for (const log of logs || []) {
    const sets = log.exercises.find((exercise) => exercise.name === name)?.sets;
    if (sets) return { date: log.date, sets };
  }
  return null;
}

function toRow(set, unit, done) {
  const plain = (value) => String(value).replace('.', ',');
  if (unit === 'reps') return { weight: set.weight > 0 ? plain(set.weight) : '', amount: String(set.reps ?? ''), done };
  return { weight: '', amount: plain(unit === 'minutes' ? (set.seconds || 0) / 60 : set.seconds || ''), done };
}

/** Baris set untuk satu gerakan: yang sudah tersimpan hari ini dulu, sisanya diisi dari latihan terakhir. */
export function startRows({ info, unit, saved = [], previous = [] }) {
  const target = unit === 'minutes' ? 1 : Math.min(Number.parseInt(info?.recommendedSets, 10) || 3, 6);
  return Array.from({ length: Math.max(target, saved.length) }, (_, index) => {
    if (saved[index]) return toRow(saved[index], unit, true);
    const guess = previous[index] || previous.at(-1);
    return guess ? toRow(guess, unit, false) : { weight: '', amount: '', done: false };
  });
}

/** null berarti isiannya belum bisa dicatat. */
export function readSet(row, unit) {
  const amount = parseNumber(row.amount);
  if (!amount || amount > MAX_AMOUNT[unit]) return null;
  if (unit === 'minutes') return { seconds: Math.round(amount * 60) };
  if (!Number.isInteger(amount)) return null;
  if (unit === 'seconds') return { seconds: amount };
  const weight = String(row.weight).trim() === '' ? 0 : parseNumber(row.weight);
  return weight === null || weight > MAX_WEIGHT ? null : { weight, reps: amount };
}

export function toExercises(items) {
  return items
    .map(({ name, rows }) => ({
      name,
      sets: rows.filter((row) => row.done).map((row) => readSet(row, unitOf(name))).filter(Boolean)
    }))
    .filter(({ sets }) => sets.length > 0);
}

const score = (set) => (set.seconds ? [set.seconds, 0] : [set.weight, set.reps]);
const isBetter = (a, b) => score(a)[0] > score(b)[0] || (score(a)[0] === score(b)[0] && score(a)[1] > score(b)[1]);

export function bestSet(sets) {
  return sets.reduce((best, set) => (!best || isBetter(set, best) ? set : best), null);
}

/** Gerakan yang melewati semua catatan sebelumnya. Catatan pertama belum dihitung rekor. */
export function findRecords(exercises, previousLogs) {
  return exercises.flatMap(({ name, sets }) => {
    const before = bestSet((previousLogs || []).flatMap((log) => log.exercises.find((item) => item.name === name)?.sets || []));
    const now = bestSet(sets);
    return before && isBetter(now, before) ? [{ name, set: now }] : [];
  });
}

export function summarize(exercises) {
  const sets = exercises.flatMap((exercise) => exercise.sets);
  return { setCount: sets.length, volume: sets.reduce((total, set) => total + (set.weight || 0) * (set.reps || 0), 0) };
}

export function describeWorkout(exercises) {
  const { setCount, volume } = summarize(exercises);
  const parts = [`${exercises.length} gerakan`, `${setCount} set`];
  if (volume > 0) parts.push(`total ${formatNumber(volume)} kg`);
  return parts.join(' • ');
}

/** Hasil terbaik tiap latihan per gerakan, dari lama ke baru. Gerakan yang terakhir dilatih ada di atas. */
export function progressByExercise(logs) {
  const names = [...new Set((logs || []).flatMap((log) => log.exercises.map((exercise) => exercise.name)))];
  return names.map((name) => {
    const entries = logs
      .flatMap((log) => log.exercises.filter((item) => item.name === name).map(({ sets }) => ({ date: log.date, sets })))
      .reverse();
    const all = entries.flatMap((entry) => entry.sets);
    const measure = all.some((set) => set.weight > 0) ? 'kg' : all.some((set) => set.seconds) ? 'detik' : 'repetisi';
    const valueOf = { kg: (set) => set.weight, detik: (set) => set.seconds, repetisi: (set) => set.reps }[measure];
    const points = entries
      .map(({ date, sets }) => ({ date, best: bestSet(sets.filter((set) => valueOf(set) > 0)) }))
      .filter(({ best }) => best)
      .map(({ date, best }) => ({ date, best, value: valueOf(best) }));
    return { name, measure, points };
  });
}

export function formatValue(value, measure) {
  return measure === 'detik' ? formatDuration(value) : `${formatNumber(value)} ${measure}`;
}

export function describeChange({ measure, points }) {
  if (points.length < 2) return 'Baru sekali dicatat';
  const change = points.at(-1).value - points[0].value;
  const since = formatDate(points[0].date);
  if (change === 0) return `Sama seperti ${since}`;
  return `${change > 0 ? 'Naik' : 'Turun'} ${formatValue(Math.abs(change), measure)} sejak ${since}`;
}

/** Catatan server yang belum sempat terlihat di HP tidak boleh tertimpa: gerakan yang tidak ada di HP dipertahankan. */
export function mergeExercises(saved, current) {
  return [...saved.filter((item) => !current.some((other) => other.name === item.name)), ...current];
}

export function mergeActivities(activities, logs) {
  const workouts = (logs || []).map((log) => ({
    id: `workout_${log.id}`,
    type: 'WORKOUT',
    dateKey: log.date,
    title: log.sessionName,
    description: describeWorkout(log.exercises),
    timestamp: formatDate(log.date),
    log
  }));
  return [...activities, ...workouts].sort((a, b) => (b.dateKey || '').localeCompare(a.dateKey || ''));
}

const isSameSession = (a, b) => a.date === b.date && a.sessionName === b.sessionName;

export const findSession = (logs, session) => (logs || []).find((log) => isSameSession(log, session));

/** Menaruh catatan sesi ke daftar; tanpa gerakan berarti catatannya hilang. */
export function upsertLog(logs, session) {
  const others = logs.filter((log) => !isSameSession(log, session));
  if (session.exercises.length === 0) return others;
  const id = session.id || findSession(logs, session)?.id;
  const { date, sessionName, exercises } = session;
  return [{ id, date, sessionName, exercises }, ...others].sort((a, b) => b.date.localeCompare(a.date));
}
