import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { localStore } from './localStore.js';
import { isProductionEnv } from './security.js';

dotenv.config();

export let isDbConnected = false;
let schemaInitialized = false;

function buildPoolConfig() {
  const connectionUrl =
    process.env.MYSQL_PUBLIC_URL ||
    process.env.MYSQL_URL ||
    process.env.DATABASE_URL ||
    '';

  if (connectionUrl && connectionUrl.startsWith('mysql')) {
    return {
      uri: connectionUrl,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      connectTimeout: 5000
    };
  }

  const host = process.env.MYSQLHOST || process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.MYSQLPORT || process.env.DB_PORT || '3306', 10);
  const user = process.env.MYSQLUSER || process.env.DB_USER || 'root';
  const password = process.env.MYSQLPASSWORD || process.env.DB_PASSWORD || '';
  const database = process.env.MYSQLDATABASE || process.env.DB_NAME || 'trisis_gym';

  return {
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
    connectTimeout: 4000
  };
}

const poolCfg = buildPoolConfig();
export const pool = poolCfg.uri
  ? mysql.createPool(poolCfg.uri)
  : mysql.createPool(poolCfg);

/**
 * Helper transaksi MySQL atomik (tanpa ORM, menggunakan mysql2/promise).
 * Menjamin rollback otomatis bila salah satu query dalam transaksi gagal.
 */
export async function withTransaction(callback) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Terpisah dan tidak melempar galat: notifikasi yang bermasalah tidak boleh membuat seluruh situs mati. */
async function ensureNotificationTables(conn) {
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS push_devices (
        token_hash CHAR(64) NOT NULL,
        user_id VARCHAR(64) NOT NULL,
        token TEXT NOT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (token_hash),
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS notification_preferences (
        user_id VARCHAR(64) NOT NULL,
        promo TINYINT(1) NOT NULL DEFAULT 1,
        reminder TINYINT(1) NOT NULL DEFAULT 1,
        PRIMARY KEY (user_id),
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS notification_log (
        dedupe_key VARCHAR(191) NOT NULL,
        user_id VARCHAR(64) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (dedupe_key),
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (err) {
    console.error('[Database] Tabel notifikasi gagal disiapkan:', err?.code || err?.message);
  }
}

/** Terpisah dan tidak melempar galat, dengan alasan yang sama seperti tabel notifikasi. */
async function ensureWorkoutTable(conn) {
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS workout_logs (
        id VARCHAR(64) NOT NULL,
        user_id VARCHAR(64) NOT NULL,
        log_date DATE NOT NULL,
        session_name VARCHAR(120) NOT NULL,
        exercises LONGTEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_workout_session (user_id, log_date, session_name),
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (err) {
    console.error('[Database] Tabel catatan latihan gagal disiapkan:', err?.code || err?.message);
  }
}

async function ensureSchemaAndSeed(conn) {
  if (schemaInitialized) return;

  await conn.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) NOT NULL,
      email VARCHAR(191) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      full_name VARCHAR(150) NOT NULL,
      phone VARCHAR(40) DEFAULT NULL,
      avatar_url MEDIUMTEXT DEFAULT NULL,
      emergency_contact VARCHAR(150) DEFAULT NULL,
      address VARCHAR(255) DEFAULT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'member',
      member_id VARCHAR(50) NOT NULL UNIQUE,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS memberships (
      id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NOT NULL,
      plan_id VARCHAR(50) NOT NULL DEFAULT 'bulanan',
      plan_name VARCHAR(120) NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      price_paid DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      notes VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS profiles (
      id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NOT NULL UNIQUE,
      age SMALLINT UNSIGNED NOT NULL DEFAULT 23,
      gender VARCHAR(20) NOT NULL DEFAULT 'male',
      height_cm DECIMAL(5, 2) NOT NULL DEFAULT 172.00,
      weight_kg DECIMAL(5, 2) NOT NULL DEFAULT 68.00,
      target_weight_kg DECIMAL(5, 2) DEFAULT 72.00,
      fitness_goal VARCHAR(50) NOT NULL DEFAULT 'muscle_building',
      experience_level VARCHAR(50) NOT NULL DEFAULT 'intermediate',
      days_per_week TINYINT UNSIGNED NOT NULL DEFAULT 4,
      fat_percentage DECIMAL(5, 2) DEFAULT NULL,
      water_intake DECIMAL(4, 2) DEFAULT NULL,
      resting_bpm SMALLINT UNSIGNED DEFAULT 64,
      workout_type VARCHAR(30) DEFAULT 'strength',
      profile_completed TINYINT(1) NOT NULL DEFAULT 1,
      medical_notes TEXT DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS checkins (
      id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NOT NULL,
      member_id VARCHAR(50) NOT NULL,
      checkin_date DATE NOT NULL,
      checkin_time TIME NOT NULL,
      location VARCHAR(150) NOT NULL DEFAULT 'Trisis Gym — Kasir & Turnstile Utama',
      method VARCHAR(50) NOT NULL DEFAULT 'QR_SCAN_KASIR',
      notes VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE KEY uq_user_date (user_id, checkin_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      token_key VARCHAR(191) NOT NULL,
      revoked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (token_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS payment_transactions (
      order_id VARCHAR(80) NOT NULL,
      user_id VARCHAR(64) NOT NULL,
      plan_id VARCHAR(50) NOT NULL,
      plan_name VARCHAR(120) NOT NULL,
      gross_amount INT UNSIGNED NOT NULL,
      duration_days SMALLINT UNSIGNED NOT NULL DEFAULT 30,
      gateway VARCHAR(30) NOT NULL DEFAULT 'midtrans_sandbox',
      snap_token VARCHAR(255) DEFAULT NULL,
      redirect_url VARCHAR(500) DEFAULT NULL,
      payment_type VARCHAR(60) DEFAULT NULL,
      transaction_id VARCHAR(120) DEFAULT NULL,
      transaction_status VARCHAR(40) NOT NULL DEFAULT 'pending',
      fraud_status VARCHAR(40) DEFAULT NULL,
      membership_id VARCHAR(64) DEFAULT NULL,
      membership_activated TINYINT(1) NOT NULL DEFAULT 0,
      paid_at TIMESTAMP NULL DEFAULT NULL,
      raw_response TEXT DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (order_id),
      INDEX idx_payment_user (user_id),
      INDEX idx_payment_status (transaction_status),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS gym_settings (
      id INT NOT NULL AUTO_INCREMENT,
      is_open TINYINT(1) NOT NULL DEFAULT 1,
      opening_hours VARCHAR(100) NOT NULL DEFAULT '07.30 – 21.30 WIB',
      current_crowd_status VARCHAR(30) NOT NULL DEFAULT 'sore',
      current_occupancy INT NOT NULL DEFAULT 38,
      max_capacity INT NOT NULL DEFAULT 75,
      announcement_text TEXT DEFAULT NULL,
      announcement_active TINYINT(1) NOT NULL DEFAULT 1,
      trainer_on_duty VARCHAR(150) DEFAULT 'Coach Randy & Coach Maya',
      cms_json LONGTEXT DEFAULT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS exercises (
      id VARCHAR(50) NOT NULL,
      name VARCHAR(150) NOT NULL,
      target_muscle VARCHAR(100) NOT NULL,
      category VARCHAR(50) NOT NULL,
      equipment VARCHAR(100) NOT NULL,
      recommended_sets VARCHAR(20) NOT NULL DEFAULT '3 - 4 Set',
      recommended_reps VARCHAR(30) NOT NULL DEFAULT '8 - 12 Reps',
      rest_seconds VARCHAR(30) NOT NULL DEFAULT '60 - 90 Detik',
      video_url VARCHAR(255) DEFAULT NULL,
      primary_muscles JSON DEFAULT NULL,
      secondary_muscles JSON DEFAULT NULL,
      steps JSON DEFAULT NULL,
      tips TEXT DEFAULT NULL,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS recommendation_logs (
      id VARCHAR(64) NOT NULL,
      user_id VARCHAR(64) NOT NULL,
      method_used ENUM('BASELINE', 'RANDOM_FOREST', 'GEMINI_AI') NOT NULL DEFAULT 'RANDOM_FOREST',
      split_name VARCHAR(100) NOT NULL,
      target_calories INT NOT NULL,
      protein_grams DECIMAL(6, 1) NOT NULL,
      carbs_grams DECIMAL(6, 1) NOT NULL,
      fat_grams DECIMAL(6, 1) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await ensureNotificationTables(conn);
  await ensureWorkoutTable(conn);

  // Pastikan kolom cms_json tersedia bila tabel sudah dibuat sebelumnya
  try {
    await conn.query('ALTER TABLE gym_settings ADD COLUMN cms_json LONGTEXT DEFAULT NULL');
  } catch {
    // Column already exists
  }

  // Pastikan kolom plan_id, fitness_goal, dan fitur fisiologis profil tersedia secara idempoten
  const alterStatements = [
    "ALTER TABLE memberships MODIFY COLUMN plan_id VARCHAR(50) NOT NULL DEFAULT 'bulanan'",
    "ALTER TABLE memberships MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'active'",
    "ALTER TABLE profiles MODIFY COLUMN fitness_goal VARCHAR(50) NOT NULL DEFAULT 'muscle_building'",
    'ALTER TABLE profiles ADD COLUMN fat_percentage DECIMAL(5, 2) DEFAULT NULL',
    'ALTER TABLE profiles ADD COLUMN water_intake DECIMAL(4, 2) DEFAULT NULL',
    'ALTER TABLE profiles ADD COLUMN resting_bpm SMALLINT UNSIGNED DEFAULT 64',
    "ALTER TABLE profiles ADD COLUMN workout_type VARCHAR(30) DEFAULT 'strength'",
    'ALTER TABLE profiles ADD COLUMN profile_completed TINYINT(1) NOT NULL DEFAULT 1',
    'ALTER TABLE users ADD COLUMN avatar_url MEDIUMTEXT DEFAULT NULL',
    'ALTER TABLE users ADD COLUMN emergency_contact VARCHAR(150) DEFAULT NULL',
    'ALTER TABLE users ADD COLUMN address VARCHAR(255) DEFAULT NULL'
  ];
  for (const sql of alterStatements) {
    try {
      await conn.query(sql);
    } catch {
      // Abaikan bila kolom sudah ada atau sudah sesuai
    }
  }

  // Seed katalog latihan inti (idempoten) agar tabel exercises terisi di MySQL
  const [exCountRows] = await conn.query('SELECT COUNT(*) as cnt FROM exercises');
  if (Number(exCountRows[0]?.cnt || 0) === 0) {
    const coreExercises = [
      ['ex_squat', 'Barbell Squat', 'Quadriceps & Glutes', 'Lower Body', 'Barbell & Squat Rack', '4 Set', '6 - 10 Reps', '90 - 120 Detik', 'Jaga punggung netral dan lutut sejajar ujung kaki.'],
      ['ex_bench', 'Barbell Bench Press', 'Dada (Pectoralis)', 'Push / Upper', 'Flat Bench & Barbell', '4 Set', '8 - 10 Reps', '90 Detik', 'Tarik belikat ke belakang dan turunkan bar terkendali ke garis dada.'],
      ['ex_deadlift', 'Barbell Deadlift', 'Posterior Chain & Punggung Bawah', 'Pull / Lower', 'Barbell', '3 Set', '5 - 8 Reps', '120 Detik', 'Kunci core kuat sebelum mengangkat dan jaga bar dekat tulang kering.'],
      ['ex_row', 'Barbell Bent Over Row', 'Punggung Tengah & Lats', 'Pull / Upper', 'Barbell', '3 - 4 Set', '8 - 12 Reps', '60 - 90 Detik', 'Tarik bar ke arah pusar sambil meremas otot punggung.'],
      ['ex_ohp', 'Dumbbell Shoulder Press', 'Bahu (Deltoid)', 'Push / Upper', 'Dumbbell', '3 Set', '8 - 12 Reps', '60 - 90 Detik', 'Hindari melengkungkan punggung bawah saat mendorong ke atas.'],
      ['ex_pulldown', 'Pull-up / Lat Pulldown', 'Lats (Punggung Lebar)', 'Pull / Upper', 'Cable Machine / Pull-up Bar', '3 - 4 Set', '8 - 12 Reps', '60 - 90 Detik', 'Tarik siku ke bawah menuju pinggang, bukan mengayunkan badan.'],
      ['ex_rdl', 'Romanian Deadlift', 'Hamstrings & Glutes', 'Lower Body', 'Barbell / Dumbbell', '3 Set', '8 - 12 Reps', '90 Detik', 'Dorong pinggul ke belakang (hip hinge) dengan lutut sedikit ditekuk.'],
      ['ex_plank', 'Plank', 'Core & Stabilitas Perut', 'Core', 'Matras', '3 Set', '45 - 60 Detik', '45 Detik', 'Jaga garis lurus dari bahu hingga tumit tanpa menurunkan pinggul.']
    ];
    for (const ex of coreExercises) {
      await conn.query(
        `INSERT IGNORE INTO exercises (id, name, target_muscle, category, equipment, recommended_sets, recommended_reps, rest_seconds, tips)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ex
      );
    }
  }

  // Seed data awal dari localStore jika tabel users masih kosong
  const [userCountRows] = await conn.query('SELECT COUNT(*) as cnt FROM users');
  if (Number(userCountRows[0]?.cnt || 0) === 0) {
    const seed = localStore.get();
    if (Array.isArray(seed?.users)) {
      for (const u of seed.users) {
        await conn.query(
          `INSERT IGNORE INTO users (id, email, password_hash, full_name, phone, role, member_id, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [u.id, u.email, u.password_hash, u.full_name, u.phone || null, u.role || 'member', u.member_id, u.is_active ?? 1]
        );
      }
    }
    if (Array.isArray(seed?.memberships)) {
      for (const m of seed.memberships) {
        await conn.query(
          `INSERT IGNORE INTO memberships (id, user_id, plan_id, plan_name, status, start_date, end_date, price_paid)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [m.id, m.user_id, m.plan_id || 'bulanan', m.plan_name || 'Paket Bulanan', m.status || 'active', m.start_date, m.end_date, m.price_paid || 100000]
        );
      }
    }
    if (Array.isArray(seed?.profiles)) {
      for (const p of seed.profiles) {
        await conn.query(
          `INSERT IGNORE INTO profiles (id, user_id, age, gender, height_cm, weight_kg, target_weight_kg, fitness_goal, experience_level, days_per_week, medical_notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [p.id || `prof_${p.user_id}`, p.user_id, p.age || 23, p.gender || 'male', p.height_cm || 172, p.weight_kg || 68, p.target_weight_kg || 72, p.fitness_goal || 'muscle_building', p.experience_level || 'intermediate', p.days_per_week || 4, p.medical_notes || null]
        );
      }
    }
    if (Array.isArray(seed?.checkins)) {
      for (const c of seed.checkins) {
        await conn.query(
          `INSERT IGNORE INTO checkins (id, user_id, member_id, checkin_date, checkin_time, location, method, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [c.id, c.user_id, c.member_id, c.checkin_date, c.checkin_time, c.location || 'Trisis Gym', c.method || 'QR_SCAN_KASIR', c.notes || null]
        );
      }
    }
    if (seed?.gym_settings) {
      const gs = seed.gym_settings;
      await conn.query(
        `INSERT IGNORE INTO gym_settings (id, is_open, opening_hours, current_crowd_status, current_occupancy, max_capacity, announcement_text, announcement_active, trainer_on_duty, cms_json)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          gs.is_open ?? 1,
          gs.opening_hours || '07.30 – 21.30 WIB',
          gs.current_crowd_status || 'sore',
          gs.current_occupancy ?? 38,
          gs.max_capacity ?? 75,
          gs.announcement_text || '',
          gs.announcement_active ?? 1,
          gs.trainer_on_duty || 'Coach Randy & Coach Maya',
          JSON.stringify(gs)
        ]
      );
    }
  }

  schemaInitialized = true;

  // Sinkronkan password admin di MySQL bila ADMIN_SEED_PASSWORD disetel secara eksplisit di environment
  const explicitAdminPass = String(process.env.ADMIN_SEED_PASSWORD || '').trim();
  if (explicitAdminPass) {
    const adminHash = await bcrypt.hash(explicitAdminPass, 10);
    await conn.query(
      'UPDATE users SET password_hash = ? WHERE email = ? AND role = ?',
      [adminHash, 'admin@trisisgym.com', 'admin']
    );
  }
}

const DB_RETRY_INTERVAL_MS = 10 * 1000;
let initPromise = null;
let initSettled = true;
let lastAttemptAt = 0;

function hasExternalDatabase() {
  return Boolean(
    process.env.MYSQL_PUBLIC_URL ||
    process.env.MYSQL_URL ||
    process.env.DATABASE_URL ||
    process.env.MYSQLHOST ||
    (process.env.DB_HOST && process.env.DB_HOST !== 'localhost' && process.env.DB_HOST !== '127.0.0.1')
  );
}

// Di produksi MySQL wajib, kecuali demo Vercel yang memang tidak dikonfigurasi dengan database
function isDatabaseRequired() {
  return isProductionEnv() && !(process.env.VERCEL && !hasExternalDatabase());
}

export function testConnection() {
  if (initPromise && !initSettled) return initPromise;
  initSettled = false;
  initPromise = connectDatabase().finally(() => {
    initSettled = true;
    lastAttemptAt = Date.now();
  });
  return initPromise;
}

/** true bila request boleh dilayani; menunggu inisialisasi awal dan mencoba ulang bila MySQL wajib */
export async function waitForDatabase() {
  if (isDbConnected || !initPromise) return true;
  const required = isDatabaseRequired();
  if (required && initSettled && Date.now() - lastAttemptAt >= DB_RETRY_INTERVAL_MS) {
    testConnection();
  }
  if (!initSettled) await initPromise;
  return isDbConnected || !required;
}

async function connectDatabase() {
  // Jika berjalan di Vercel tanpa konfigurasi MySQL eksternal (Railway), langsung gunakan LocalStore tanpa menunggu timeout localhost:3306
  const hasExternalDb = hasExternalDatabase();

  if (process.env.VERCEL && !hasExternalDb) {
    isDbConnected = false;
    return false;
  }

  const maxAttempts = hasExternalDb ? 4 : 1;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const conn = await pool.getConnection();
      try {
        await ensureSchemaAndSeed(conn);
      } finally {
        conn.release();
      }
      console.log('[Database] Storage Mode: mysql — Terhubung ke MySQL & 9 tabel skema terverifikasi!');
      isDbConnected = true;
      return true;
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        console.warn(`[Database] Menunggu kesiapan MySQL (percobaan ${attempt}/${maxAttempts}): ${error.code || error.message}`);
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }

  console.warn(`[Database] Storage Mode: tmp-fallback (non-persisten antar instance serverless; hanya untuk demo lokal). Info MySQL: ${lastError?.code || lastError?.message}`);
  isDbConnected = false;
  return false;
}

export default pool;
