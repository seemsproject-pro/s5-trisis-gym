import crypto from 'node:crypto';
import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { dbDateKey } from '../utils/dateUtils.js';

const MAX_DEVICES_PER_USER = 5;
const DEFAULT_PREFERENCES = { promo: true, reminder: true };

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Mendaftarkan HP ke akun; HP yang sebelumnya dipakai akun lain berpindah pemilik. */
export async function saveDevice(userId, token) {
  if (!isDbConnected) return localStore.savePushDevice(userId, token, MAX_DEVICES_PER_USER);
  await pool.query(
    `INSERT INTO push_devices (token_hash, user_id, token) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), updated_at = CURRENT_TIMESTAMP`,
    [hashToken(token), userId, token]
  );
  const [old] = await pool.query(
    'SELECT token_hash FROM push_devices WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100 OFFSET ?',
    [userId, MAX_DEVICES_PER_USER]
  );
  if (old.length > 0) {
    await pool.query('DELETE FROM push_devices WHERE token_hash IN (?)', [old.map((row) => row.token_hash)]);
  }
}

/** Tanpa userId berarti dilepas oleh sistem karena aplikasinya sudah dihapus dari HP. */
export async function removeDevice(token, userId = null) {
  if (!isDbConnected) return localStore.removePushDevice(token, userId);
  if (userId) {
    await pool.query('DELETE FROM push_devices WHERE token_hash = ? AND user_id = ?', [hashToken(token), userId]);
  } else {
    await pool.query('DELETE FROM push_devices WHERE token_hash = ?', [hashToken(token)]);
  }
}

export async function getDeviceTokens(userId) {
  if (!isDbConnected) return localStore.getPushDevices().filter((d) => d.user_id === userId).map((d) => d.token);
  const [rows] = await pool.query('SELECT token FROM push_devices WHERE user_id = ?', [userId]);
  return rows.map((row) => row.token);
}

export async function getPreferences(userId) {
  if (!isDbConnected) return { ...DEFAULT_PREFERENCES, ...localStore.getNotificationPreferences(userId) };
  const [rows] = await pool.query('SELECT promo, reminder FROM notification_preferences WHERE user_id = ?', [userId]);
  if (rows.length === 0) return { ...DEFAULT_PREFERENCES };
  return { promo: Boolean(rows[0].promo), reminder: Boolean(rows[0].reminder) };
}

export async function savePreferences(userId, { promo, reminder }) {
  if (!isDbConnected) return localStore.setNotificationPreferences(userId, { promo, reminder });
  await pool.query(
    `INSERT INTO notification_preferences (user_id, promo, reminder) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE promo = VALUES(promo), reminder = VALUES(reminder)`,
    [userId, promo ? 1 : 0, reminder ? 1 : 0]
  );
}

/** HP milik member aktif yang tidak mematikan promo. */
export async function getPromoDevices() {
  if (isDbConnected) {
    const [rows] = await pool.query(
      `SELECT d.user_id, d.token
       FROM push_devices d
       JOIN users u ON u.id = d.user_id
       LEFT JOIN notification_preferences p ON p.user_id = u.id
       WHERE u.role = 'member' AND u.is_active = 1 AND COALESCE(p.promo, 1) = 1`
    );
    return rows.map((row) => ({ userId: row.user_id, token: row.token }));
  }
  const devices = [];
  for (const { user_id: userId, token } of localStore.getPushDevices()) {
    const user = localStore.findUserById(userId);
    if (user?.role !== 'member' || !user.is_active) continue;
    if ((await getPreferences(userId)).promo) devices.push({ userId, token });
  }
  return devices;
}

/** Member dengan paket berjalan, HP terdaftar, dan pengingat menyala. Paket sekali datang tidak diingatkan. */
export async function getReminderCandidates() {
  if (isDbConnected) {
    const [rows] = await pool.query(
      `SELECT u.id AS user_id, m.id AS membership_id, m.plan_name, m.start_date, m.end_date,
              (SELECT MAX(c.checkin_date) FROM checkins c WHERE c.user_id = u.id) AS last_checkin
       FROM users u
       JOIN memberships m ON m.id = (
         SELECT latest.id FROM memberships latest WHERE latest.user_id = u.id ORDER BY latest.created_at DESC LIMIT 1
       )
       LEFT JOIN notification_preferences p ON p.user_id = u.id
       WHERE u.role = 'member' AND u.is_active = 1
         AND m.status = 'active' AND m.plan_id <> 'per_visit'
         AND COALESCE(p.reminder, 1) = 1
         AND EXISTS (SELECT 1 FROM push_devices d WHERE d.user_id = u.id)`
    );
    return rows.map(toCandidate);
  }
  const candidates = [];
  for (const userId of new Set(localStore.getPushDevices().map((d) => d.user_id))) {
    const user = localStore.findUserById(userId);
    const membership = localStore.getMembershipByUserId(userId);
    if (user?.role !== 'member' || !user.is_active) continue;
    if (membership?.status !== 'active' || membership.plan_id === 'per_visit') continue;
    if (!(await getPreferences(userId)).reminder) continue;
    const dates = localStore.getCheckIns(userId).map((c) => dbDateKey(c.checkin_date)).sort();
    candidates.push(
      toCandidate({ ...membership, membership_id: membership.id, user_id: userId, last_checkin: dates.at(-1) })
    );
  }
  return candidates;
}

function toCandidate(row) {
  return {
    userId: row.user_id,
    membershipId: row.membership_id,
    planName: row.plan_name,
    startDate: dbDateKey(row.start_date),
    endDate: dbDateKey(row.end_date),
    lastCheckIn: dbDateKey(row.last_checkin)
  };
}

/** Menandai pengingat sebagai terkirim. false berarti sudah pernah dikirim, termasuk oleh proses server lain. */
export async function claimReminder(key, userId) {
  if (!isDbConnected) return localStore.claimNotification(key, userId);
  const [result] = await pool.query(
    'INSERT IGNORE INTO notification_log (dedupe_key, user_id) VALUES (?, ?)',
    [key, userId]
  );
  return result.affectedRows === 1;
}

export async function releaseReminder(key) {
  if (!isDbConnected) return localStore.releaseNotification(key);
  await pool.query('DELETE FROM notification_log WHERE dedupe_key = ?', [key]);
}
