import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
  console.log('=== Inisialisasi Database Trisis Gym (MySQL) ===');

  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'trisis_gym';

  const adminSeedPassword = String(process.env.ADMIN_SEED_PASSWORD || '').trim();
  const memberSeedPassword = String(process.env.MEMBER_SEED_PASSWORD || '').trim();

  if (!adminSeedPassword || !memberSeedPassword) {
    console.error(
      '[Security Error] Environment variable ADMIN_SEED_PASSWORD dan MEMBER_SEED_PASSWORD wajib diisi sebelum menjalankan db:init.'
    );
    process.exit(1);
  }

  let connection;
  try {
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      multipleStatements: true
    });
    console.log(`[1/4] Terhubung ke MySQL server (${host}:${port})...`);

    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
    console.log(`[2/4] Database \`${dbName}\` siap.`);
    await connection.changeUser({ database: dbName });

    const schemaPath = path.resolve(__dirname, '../../schema.sql');
    if (!fs.existsSync(schemaPath)) {
      throw new Error(`File schema.sql tidak ditemukan di: ${schemaPath}`);
    }
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');

    await connection.query(schemaSql);
    console.log('[3/4] Eksekusi tabel schema.sql berhasil (idempoten).');

    // Update password_hash secara idempoten: hanya ganti jika masih placeholder dummyhash atau FORCE_RESET_SEED_PASSWORDS=true
    const forceReset = process.env.FORCE_RESET_SEED_PASSWORDS === 'true';
    const memberHash = await bcrypt.hash(memberSeedPassword, 12);
    const adminHash = await bcrypt.hash(adminSeedPassword, 12);

    if (forceReset) {
      await connection.query(
        'UPDATE users SET password_hash = ? WHERE email = ?',
        [memberHash, 'budi.santoso@trisisgym.com']
      );
      await connection.query(
        'UPDATE users SET password_hash = ? WHERE email = ?',
        [adminHash, 'admin@trisisgym.com']
      );
    } else {
      await connection.query(
        "UPDATE users SET password_hash = ? WHERE email = ? AND password_hash LIKE '%dummyhash%'",
        [memberHash, 'budi.santoso@trisisgym.com']
      );
      await connection.query(
        "UPDATE users SET password_hash = ? WHERE email = ? AND password_hash LIKE '%dummyhash%'",
        [adminHash, 'admin@trisisgym.com']
      );
    }

    console.log('[4/4] Seed akun terenkripsi bcrypt selesai (kredensial diambil dari environment variable, tidak dicetak ke log).');
    console.log('\n=== Inisialisasi Database Sukses! ===\n');
  } catch (error) {
    console.error('[Error Init Database]:', error.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

initDatabase();
