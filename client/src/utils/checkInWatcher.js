import { useEffect, useState } from 'react';
import { apiService } from '../services/apiService.js';

const POLL_INTERVAL_MS = 3000;

/** 'already' = sudah presensi sebelum layar QR dibuka, jadi tidak perlu pop-up. */
export function nextCheckInState(current, today) {
  if (current === null) return today.checkedIn ? 'already' : 'waiting';
  return current === 'waiting' && today.checkedIn ? 'success' : current;
}

/**
 * Memantau presensi selama layar QR terbuka. Tidak bergantung pada notifikasi HP,
 * jadi pop-up tetap muncul di web dan saat izin notifikasi dimatikan.
 * @returns {string|null} jam presensi begitu kasir selesai memindai, selain itu null
 */
export function useCheckInWatcher(enabled) {
  const [checkedInAt, setCheckedInAt] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let state = null;
    let timer = null;
    let active = true;

    const poll = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const today = await apiService.fetchCheckInToday();
          if (!active) return;
          state = nextCheckInState(state, today);
          if (state === 'success') setCheckedInAt(today.time);
        } catch {
          // Dicoba lagi pada putaran berikutnya
        }
      }
      if (active && (state === null || state === 'waiting')) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };
    poll();

    return () => {
      active = false;
      clearTimeout(timer);
      setCheckedInAt(null);
    };
  }, [enabled]);

  return checkedInAt;
}
