import { useEffect, useRef, useState } from 'react';
import { apiService } from '../../services/apiService';
import { wibDateKey } from '../../utils/weeklyProgress';
import { findSession, mergeExercises, upsertLog } from '../../utils/workoutLog';
import { createWorkoutSync } from '../../utils/workoutSync';

const RETRY_MS = 15000;

/** Catatan latihan milik member yang sedang masuk. logs bernilai null selama riwayatnya belum berhasil dimuat. */
export function useWorkouts(userId) {
  const [logs, setLogs] = useState(null);
  const [status, setStatus] = useState('saved');
  const syncRef = useRef(null);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    const sync = createWorkoutSync({
      userId,
      storage: window.localStorage,
      send: async (draft) => {
        if (!draft.partial) return apiService.saveWorkout(draft);
        const saved = findSession(await apiService.fetchWorkouts(), draft);
        return apiService.saveWorkout({ ...draft, exercises: mergeExercises(saved?.exercises || [], draft.exercises) });
      },
      onSaved: (draft, saved) => {
        if (active) setLogs((prev) => prev && upsertLog(prev, saved || { ...draft, exercises: [] }));
      },
      onStatus: (next) => {
        if (active) setStatus(next);
      }
    });
    syncRef.current = sync;

    const refresh = async () => {
      try {
        await sync.flush();
        const rows = await apiService.fetchWorkouts();
        if (active) setLogs(sync.pending().reduce(upsertLog, rows));
      } catch {
        // Riwayat dimuat lagi saat sinyal kembali
      }
    };
    refresh();
    window.addEventListener('online', refresh);
    const retry = setInterval(() => sync.flush(), RETRY_MS);
    return () => {
      active = false;
      window.removeEventListener('online', refresh);
      clearInterval(retry);
      setLogs(null);
    };
  }, [userId]);

  return {
    logs,
    status,
    retry: () => syncRef.current?.flush(),
    openSession(plan) {
      const session = { date: wibDateKey(), sessionName: plan.name || plan.focus };
      const saved = findSession(syncRef.current?.pending(), session) || findSession(logs, session);
      return { ...session, plan, partial: logs === null, saved: saved?.exercises || [], previousLogs: (logs || []).filter((log) => log !== findSession(logs, session)) };
    },
    save(session) {
      setLogs((prev) => prev && upsertLog(prev, session));
      return syncRef.current?.save(session);
    },
    async remove(id) {
      await apiService.deleteWorkout(id);
      setLogs((prev) => prev && prev.filter((log) => log.id !== id));
    }
  };
}
