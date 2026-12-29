const WIB_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});
const DAY_MS = 24 * 60 * 60 * 1000;

/** Tanggal WIB (YYYY-MM-DD) */
export function wibDateKey(date = new Date()) {
  const p = Object.fromEntries(WIB_DATE.formatToParts(date).map((part) => [part.type, part.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Kehadiran minggu berjalan, Senin sampai Minggu waktu WIB. Dua presensi di hari yang sama dihitung satu. */
export function summarizeWeek(checkIns, now = new Date()) {
  const todayKey = wibDateKey(now);
  const todayMs = Date.parse(todayKey);
  const todayIndex = (new Date(todayMs).getUTCDay() + 6) % 7;
  const visited = new Set((checkIns || []).map((item) => item?.dateKey).filter(Boolean));
  const days = Array.from({ length: 7 }, (_, index) => {
    const key = new Date(todayMs + (index - todayIndex) * DAY_MS).toISOString().slice(0, 10);
    return index <= todayIndex && visited.has(key);
  });
  return { days, todayIndex, count: days.filter(Boolean).length, trainedToday: days[todayIndex] };
}

/** Sesi program untuk hari ini: sesi yang sedang dijalani bila sudah presensi, selain itu sesi berikutnya. */
export function pickWorkoutSession(schedule, week) {
  if (!schedule?.length) return null;
  const next = week.trainedToday ? week.count : week.count + 1;
  const number = Math.min(Math.max(next, 1), schedule.length);
  return { number, plan: schedule[number - 1], completed: next > schedule.length };
}
