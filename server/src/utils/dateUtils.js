/**
 * Helper tanggal: "hari ini" selalu memakai zona waktu gym (WIB), apa pun zona waktu server.
 */
const WIB_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

function wibParts(date) {
  return Object.fromEntries(WIB_FORMATTER.formatToParts(date).map((p) => [p.type, p.value]));
}

/** Tanggal WIB (YYYY-MM-DD) */
export function wibDateKey(date = new Date()) {
  const p = wibParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Jam WIB (HH:mm:ss) */
export function wibTime(date = new Date()) {
  const p = wibParts(date);
  return `${p.hour}:${p.minute}:${p.second}`;
}

/** Kolom DATE dari mysql2 (objek Date tengah malam lokal) atau string localStore menjadi YYYY-MM-DD */
export function dbDateKey(val) {
  if (!val) return null;
  if (!(val instanceof Date)) {
    const match = String(val).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftDateKey(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + Number(days || 0))).toISOString().slice(0, 10);
}
