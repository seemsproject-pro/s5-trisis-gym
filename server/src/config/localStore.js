import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { getSeedPassword } from './security.js';
import { wibDateKey } from '../utils/dateUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUNDLED_DATA_FILE = path.resolve(__dirname, '../../data/local_db.json');
const TMP_DATA_FILE = path.join(os.tmpdir(), 'trisis_local_db.json');
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

function getActiveDataFile() {
  if (process.env.LOCAL_DB_FILE) {
    return path.resolve(process.env.LOCAL_DB_FILE);
  }
  return BUNDLED_DATA_FILE;
}

// Ensure directory exists when running locally
if (!IS_SERVERLESS) {
  try {
    const dataDir = path.dirname(getActiveDataFile());
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch {
    // Ignore on read-only filesystem
  }
}

let cache = null;

function applyEnvAdminSeedPassword(data) {
  const explicitAdminPass = String(process.env.ADMIN_SEED_PASSWORD || '').trim();
  if (!explicitAdminPass || !Array.isArray(data?.users)) return data;
  const admin = data.users.find((u) => u.role === 'admin' && u.email === 'admin@trisisgym.com');
  if (admin && (!admin.password_hash || !bcrypt.compareSync(explicitAdminPass, admin.password_hash))) {
    admin.password_hash = bcrypt.hashSync(explicitAdminPass, 10);
  }
  return data;
}

function loadData() {
  if (cache) return cache;
  const targetFile = getActiveDataFile();

  // On serverless, prefer /tmp runtime copy if already modified during warm instance
  if (!process.env.LOCAL_DB_FILE && IS_SERVERLESS && fs.existsSync(TMP_DATA_FILE)) {
    try {
      cache = applyEnvAdminSeedPassword(JSON.parse(fs.readFileSync(TMP_DATA_FILE, 'utf-8')));
      return cache;
    } catch {
      // fallback to bundled file
    }
  }
  if (fs.existsSync(targetFile)) {
    try {
      cache = applyEnvAdminSeedPassword(JSON.parse(fs.readFileSync(targetFile, 'utf-8')));
      return cache;
    } catch {
      // fallback
    }
  }

  // Initial seed: dibaca dari env (ADMIN_SEED_PASSWORD / MEMBER_SEED_PASSWORD) tanpa hardcode plaintext
  const memberHash = bcrypt.hashSync(getSeedPassword('MEMBER_SEED_PASSWORD'), 10);
  const adminHash = bcrypt.hashSync(getSeedPassword('ADMIN_SEED_PASSWORD'), 10);

  cache = {
    users: [
      {
        id: 'usr_admin_001',
        email: 'admin@trisisgym.com',
        password_hash: adminHash,
        full_name: 'Admin Trisis Gym',
        phone: '0811-2233-4455',
        role: 'admin',
        member_id: 'TRISIS-STAFF-001',
        is_active: 1,
        created_at: new Date().toISOString()
      },
      {
        id: 'usr_m_089',
        email: 'budi.santoso@trisisgym.com',
        password_hash: memberHash,
        full_name: 'Budi Santoso',
        phone: '0812-3456-7890',
        role: 'member',
        member_id: 'TRISIS-2026-089',
        is_active: 1,
        created_at: new Date().toISOString()
      }
    ],
    memberships: [
      {
        id: 'mem_001',
        user_id: 'usr_m_089',
        plan_id: 'annual',
        plan_name: 'Annual Regular Pass',
        status: 'active',
        start_date: '2026-01-10',
        end_date: '2027-01-10',
        price_paid: 1950000.00
      }
    ],
    profiles: [
      {
        id: 'prof_001',
        user_id: 'usr_m_089',
        age: 23,
        gender: 'male',
        height_cm: 172.00,
        weight_kg: 68.00,
        target_weight_kg: 72.00,
        fitness_goal: 'muscle_building',
        experience_level: 'intermediate',
        days_per_week: 4,
        medical_notes: 'Tidak ada riwayat cedera kronis',
        updated_at: new Date().toISOString()
      }
    ],
    checkins: [
      {
        id: 'chk_101',
        user_id: 'usr_m_089',
        member_id: 'TRISIS-2026-089',
        checkin_date: '2026-10-11',
        checkin_time: '17:45:00',
        location: 'Trisis Gym — Kasir & Turnstile Utama',
        method: 'QR_SCAN_KASIR',
        notes: 'Sesi latihan dada & trisep'
      }
    ],
    gym_settings: {
      id: 1,
      is_open: 1,
      opening_hours: '06:00 – 22:00 WIB',
      current_crowd_status: 'sore',
      current_occupancy: 38,
      max_capacity: 75,
      announcement_text: 'Pemberitahuan: Sesi kelas Functional & HIIT hari Jumat pukul 16.30 WIB. Silakan daftar di kasir!',
      announcement_active: 1,
      trainer_on_duty: 'Coach Randy (Strength) & Coach Maya (Fitness)'
    }
  };

  saveData(cache);
  return cache;
}

function saveData(data) {
  cache = data;
  const serialized = JSON.stringify(data, null, 2);
  const targetFile = getActiveDataFile();
  if (process.env.LOCAL_DB_FILE || !IS_SERVERLESS) {
    try {
      const dir = path.dirname(targetFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(targetFile, serialized, 'utf-8');
      return;
    } catch {
      // fallback to os.tmpdir() if read-only
    }
  }
  try {
    fs.writeFileSync(TMP_DATA_FILE, serialized, 'utf-8');
  } catch {
    // Keep in memory cache if even tmp is restricted
  }
}

export const localStore = {
  get: loadData,
  save: saveData,
  resetCache() {
    cache = null;
  },
  
  findUserByEmail(email) {
    const data = loadData();
    return data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  },

  findUserById(id) {
    const data = loadData();
    return data.users.find(u => u.id === id);
  },

  findUserByMemberId(code) {
    const data = loadData();
    const target = String(code || '').trim().toLowerCase();
    if (!target) return null;
    return data.users.find(
      (u) =>
        String(u.member_id || '').toLowerCase() === target ||
        String(u.id || '').toLowerCase() === target ||
        String(u.email || '').toLowerCase() === target
    );
  },

  addUser(userObj) {
    const data = loadData();
    data.users.push(userObj);
    saveData(data);
    return userObj;
  },

  getMembershipByUserId(userId) {
    const data = loadData();
    const userMemberships = data.memberships.filter(m => m.user_id === userId);
    if (userMemberships.length === 0) return null;
    return userMemberships[userMemberships.length - 1];
  },

  addMembership(memObj) {
    const data = loadData();
    // Tandai membership lama user ini atau timpa agar tetap satu membership aktif terbaru
    const existingIdx = data.memberships.findIndex(m => m.user_id === memObj.user_id);
    if (existingIdx !== -1) {
      data.memberships[existingIdx] = { ...data.memberships[existingIdx], ...memObj };
    } else {
      data.memberships.push(memObj);
    }
    saveData(data);
    return memObj;
  },

  updateMembership(userId, updates) {
    const data = loadData();
    const indices = data.memberships
      .map((m, i) => (m.user_id === userId ? i : -1))
      .filter(i => i !== -1);
    if (indices.length > 0) {
      const lastIdx = indices[indices.length - 1];
      const cleanUpdates = Object.fromEntries(
        Object.entries(updates || {}).filter(([, v]) => v !== undefined)
      );
      data.memberships[lastIdx] = { ...data.memberships[lastIdx], ...cleanUpdates };
      saveData(data);
      return data.memberships[lastIdx];
    }
    return null;
  },

  removeMembershipsByUserId(userId) {
    const data = loadData();
    data.memberships = data.memberships.filter((m) => m.user_id !== userId);
    saveData(data);
  },

  getProfileByUserId(userId) {
    const data = loadData();
    return data.profiles.find(p => p.user_id === userId);
  },

  setProfile(userId, profileObj) {
    const data = loadData();
    const idx = data.profiles.findIndex(p => p.user_id === userId);
    if (idx !== -1) {
      data.profiles[idx] = { ...data.profiles[idx], ...profileObj, updated_at: new Date().toISOString() };
    } else {
      data.profiles.push({ id: `prof_${Date.now()}`, user_id: userId, ...profileObj, updated_at: new Date().toISOString() });
    }
    saveData(data);
  },

  getCheckIns(userId) {
    const data = loadData();
    if (userId) return data.checkins.filter(c => c.user_id === userId);
    return data.checkins;
  },

  addCheckIn(chkObj) {
    const data = loadData();
    data.checkins.unshift(chkObj);
    saveData(data);
    return chkObj;
  },

  deleteTodayCheckIn(userId, todayDate) {
    const data = loadData();
    data.checkins = data.checkins.filter(c => !(c.user_id === userId && c.checkin_date === todayDate));
    saveData(data);
  },

  deleteCheckInById(checkInId) {
    const data = loadData();
    const before = data.checkins.length;
    data.checkins = data.checkins.filter((c) => c.id !== checkInId);
    if (data.checkins.length !== before) {
      saveData(data);
      return true;
    }
    return false;
  },

  getSettings() {
    const data = loadData();
    return data.gym_settings;
  },

  updateSettings(settings) {
    const data = loadData();
    data.gym_settings = { ...data.gym_settings, ...settings };
    saveData(data);
    return data.gym_settings;
  },

  getAllMembers() {
    const data = loadData();
    const todayKey = wibDateKey();
    return data.users
      .filter(u => u.role === 'member')
      .map(u => {
        const userMems = data.memberships.filter(m => m.user_id === u.id);
        const hasMem = userMems.length > 0;
        const mem = hasMem ? userMems[userMems.length - 1] : {};
        const prof = data.profiles.find(p => p.user_id === u.id) || {};
        const chks = data.checkins.filter(c => c.user_id === u.id);
        const endIso = mem.end_date ? String(mem.end_date).slice(0, 10) : '';
        const isUnpaid = !hasMem || !mem.status || mem.status === 'inactive' || mem.status === 'unpaid';
        const isDateExpired = Boolean(endIso && endIso < todayKey);
        const isActive = !isUnpaid && mem.status === 'active' && !isDateExpired;
        return {
          id: u.id,
          name: u.full_name,
          email: u.email,
          phone: u.phone || '-',
          memberId: u.member_id,
          planName: !isUnpaid ? (mem.plan_name || 'Paket Bulanan (Monthly Pass)') : 'Belum Memiliki Paket',
          planId: !isUnpaid ? (mem.plan_id || 'bulanan') : null,
          status: isUnpaid ? 'Belum Aktif' : isActive ? 'Aktif' : 'Kadaluarsa',
          hasPaid: isActive,
          joinedDate: mem.start_date
            ? new Date(mem.start_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
            : '-',
          validUntil: !isUnpaid && mem.end_date
            ? new Date(mem.end_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
            : '-',
          validUntilIso: !isUnpaid ? endIso : '',
          totalCheckIns: chks.length,
          goal: prof.fitness_goal || 'general_fitness'
        };
      });
  },

  revokeToken(tokenIdentifier) {
    const data = loadData();
    if (!Array.isArray(data.revoked_tokens)) {
      data.revoked_tokens = [];
    }
    if (!data.revoked_tokens.includes(tokenIdentifier)) {
      data.revoked_tokens.push(tokenIdentifier);
      if (data.revoked_tokens.length > 500) {
        data.revoked_tokens = data.revoked_tokens.slice(-500);
      }
      saveData(data);
    }
  },

  isTokenRevoked(tokenIdentifier) {
    const data = loadData();
    return Array.isArray(data.revoked_tokens) && data.revoked_tokens.includes(tokenIdentifier);
  },

  savePaymentTransaction(txObj) {
    const data = loadData();
    if (!Array.isArray(data.payment_transactions)) {
      data.payment_transactions = [];
    }
    const nowIso = new Date().toISOString();
    const idx = data.payment_transactions.findIndex((t) => t.order_id === txObj.order_id);
    if (idx !== -1) {
      const cleanUpdates = Object.fromEntries(
        Object.entries(txObj).filter(([, v]) => v !== undefined)
      );
      data.payment_transactions[idx] = {
        ...data.payment_transactions[idx],
        ...cleanUpdates,
        updated_at: nowIso
      };
      saveData(data);
      return data.payment_transactions[idx];
    }
    const created = {
      created_at: nowIso,
      updated_at: nowIso,
      membership_activated: 0,
      transaction_status: 'pending',
      ...txObj
    };
    data.payment_transactions.unshift(created);
    saveData(data);
    return created;
  },

  getPaymentTransactionByOrderId(orderId) {
    const data = loadData();
    if (!Array.isArray(data.payment_transactions)) return null;
    return data.payment_transactions.find((t) => t.order_id === orderId) || null;
  },

  getPaymentTransactionsByUserId(userId) {
    const data = loadData();
    if (!Array.isArray(data.payment_transactions)) return [];
    return data.payment_transactions.filter((t) => t.user_id === userId);
  },

  getPushDevices() {
    return loadData().push_devices || [];
  },

  savePushDevice(userId, token, maxPerUser) {
    const data = loadData();
    const others = (data.push_devices || []).filter((d) => d.token !== token);
    const mine = others.filter((d) => d.user_id === userId).slice(0, maxPerUser - 1);
    data.push_devices = [
      { user_id: userId, token, updated_at: new Date().toISOString() },
      ...mine,
      ...others.filter((d) => d.user_id !== userId)
    ];
    saveData(data);
  },

  removePushDevice(token, userId = null) {
    const data = loadData();
    data.push_devices = (data.push_devices || []).filter(
      (d) => d.token !== token || (userId && d.user_id !== userId)
    );
    saveData(data);
  },

  getNotificationPreferences(userId) {
    return loadData().notification_preferences?.[userId];
  },

  setNotificationPreferences(userId, preferences) {
    const data = loadData();
    data.notification_preferences = { ...data.notification_preferences, [userId]: preferences };
    saveData(data);
  },

  claimNotification(key, userId) {
    const data = loadData();
    if (data.notification_log?.[key]) return false;
    data.notification_log = { ...data.notification_log, [key]: userId };
    saveData(data);
    return true;
  },

  releaseNotification(key) {
    const data = loadData();
    delete data.notification_log?.[key];
    saveData(data);
  },

  getWorkouts(userId) {
    return (loadData().workout_logs || []).filter((w) => w.user_id === userId);
  },

  saveWorkout(userId, { date, sessionName, exercises }) {
    const data = loadData();
    const logs = data.workout_logs || [];
    const isSame = (w) => w.user_id === userId && w.log_date === date && w.session_name === sessionName;
    const id = logs.find(isSame)?.id || `wrk_${crypto.randomUUID()}`;
    data.workout_logs = logs.filter((w) => !isSame(w));
    if (exercises.length > 0) {
      data.workout_logs.unshift({ id, user_id: userId, log_date: date, session_name: sessionName, exercises });
    }
    saveData(data);
    return exercises.length > 0 ? { id, date, sessionName, exercises } : null;
  },

  deleteWorkout(userId, id) {
    const data = loadData();
    const logs = data.workout_logs || [];
    data.workout_logs = logs.filter((w) => w.id !== id || w.user_id !== userId);
    saveData(data);
    return data.workout_logs.length < logs.length;
  },

  deleteUser(userId) {
    const data = loadData();
    const target = data.users.find(u => u.id === userId);
    if (!target) {
      return { deleted: false, reason: 'NOT_FOUND' };
    }
    if (target.role !== 'member') {
      return { deleted: false, reason: 'FORBIDDEN_ADMIN' };
    }
    data.users = data.users.filter(u => u.id !== userId);
    data.memberships = data.memberships.filter(m => m.user_id !== userId);
    data.profiles = data.profiles.filter(p => p.user_id !== userId);
    data.checkins = data.checkins.filter(c => c.user_id !== userId);
    data.push_devices = (data.push_devices || []).filter(d => d.user_id !== userId);
    delete data.notification_preferences?.[userId];
    data.workout_logs = (data.workout_logs || []).filter(w => w.user_id !== userId);
    if (Array.isArray(data.payment_transactions)) {
      data.payment_transactions = data.payment_transactions.filter(t => t.user_id !== userId);
    }
    saveData(data);
    return { deleted: true };
  }
};

export default localStore;
