// Animasi barbel selesai dalam 1,3 detik. Kalau internet lambat, aplikasi tetap dibuka setelah batas tunggu.
export const OPENING_MIN_MS = 1700;
export const OPENING_MAX_MS = 4500;

/** Berapa lama lagi (ms) layar pembuka perlu tampil. */
export function openingDelay({ ready, elapsed }) {
  return Math.max(0, (ready ? OPENING_MIN_MS : OPENING_MAX_MS) - elapsed);
}
