import crypto from 'node:crypto';
import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { dbDateKey } from '../utils/dateUtils.js';

const MAX_LOGS = 120;

const toLog = (row) => ({
  id: row.id,
  date: dbDateKey(row.log_date),
  sessionName: row.session_name,
  exercises: typeof row.exercises === 'string' ? JSON.parse(row.exercises) : row.exercises
});

/** 120 catatan terakhir milik member, terbaru dulu. */
export async function listWorkouts(userId) {
  if (!isDbConnected) {
    return localStore
      .getWorkouts(userId)
      .map(toLog)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAX_LOGS);
  }
  const [rows] = await pool.query(
    `SELECT id, log_date, session_name, exercises FROM workout_logs
     WHERE user_id = ? ORDER BY log_date DESC, created_at DESC LIMIT ?`,
    [userId, MAX_LOGS]
  );
  return rows.map(toLog);
}

/** Satu catatan per sesi per hari: menyimpan lagi menggantikan isinya, dan tanpa set berarti dihapus. */
export async function saveWorkout(userId, { date, sessionName, exercises }) {
  if (!isDbConnected) return localStore.saveWorkout(userId, { date, sessionName, exercises });
  if (exercises.length === 0) {
    await pool.query('DELETE FROM workout_logs WHERE user_id = ? AND log_date = ? AND session_name = ?', [userId, date, sessionName]);
    return null;
  }
  await pool.query(
    `INSERT INTO workout_logs (id, user_id, log_date, session_name, exercises) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE exercises = VALUES(exercises)`,
    [`wrk_${crypto.randomUUID()}`, userId, date, sessionName, JSON.stringify(exercises)]
  );
  const [rows] = await pool.query(
    'SELECT id FROM workout_logs WHERE user_id = ? AND log_date = ? AND session_name = ?',
    [userId, date, sessionName]
  );
  return { id: rows[0]?.id, date, sessionName, exercises };
}

export async function deleteWorkout(userId, id) {
  if (!isDbConnected) return localStore.deleteWorkout(userId, id);
  const [result] = await pool.query('DELETE FROM workout_logs WHERE id = ? AND user_id = ?', [id, userId]);
  return result.affectedRows > 0;
}
