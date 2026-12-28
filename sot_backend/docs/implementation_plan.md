# Implementation Plan Backend — Trisis Gym API (Express.js + MySQL Tanpa ORM)

> **Status:** Draft SOT Backend — v1.1  
> **Tanggal:** 30 November 2026  
> **Stack Dikunci:** Node.js (v18+ / v24), Express.js v5, MySQL 8.x via `mysql2/promise` (**tanpa ORM**)  
> **Acuan Kebutuhan:** `docs/prd.md` dan `docs/API_SPECH.md`

---

## 1. Tujuan & Batas Arsitektur

Dokumen ini menetapkan rancangan teknis, struktur folder, pola akses database **MySQL murni tanpa ORM**, skema DDL, strategi keamanan, integrasi Machine Learning, tahapan implementasi, dan strategi pengujian untuk backend Trisis Gym.

### Keputusan Stack yang Dikunci
| Komponen | Pilihan Resmi | Larangan |
| :--- | :--- | :--- |
| Runtime | Node.js (ESM `"type": "module"`) | Tidak migrasi ke TypeScript/NestJS tanpa revisi SOT |
| Framework HTTP | Express.js (`express` `^5.2.x`) | Tidak mengganti framework |
| Driver Database | `mysql2/promise` (Connection Pool + Raw Parameterized SQL) | **Dilarang memakai ORM** (Sequelize, Prisma, TypeORM, Drizzle, Knex) |
| Database Engine | MySQL 8.x (`InnoDB`, `utf8mb4_unicode_ci`) | Tidak memakai NoSQL sebagai primary store |
| Hashing & Auth | `bcryptjs`, `jsonwebtoken`, `google-auth-library` | Tidak menyimpan password plaintext atau fallback `JWT_SECRET` hardcode |
| Test Runner | `node:test` + `node:assert/strict` (bawaan Node.js) | Tidak menumpuk banyak test framework |

---

## 2. Arsitektur Berlapis Tanpa ORM (*Layered Architecture*)

Setiap request HTTP mengalir melalui lapisan dengan tanggung jawab tunggal agar kode tetap bersih, mudah diaudit, dan bebas duplikasi SQL:

```text
HTTP Request
   │
   ▼
[1. Routes Layer]          (src/routes/*.js)
   │  Memetakan URL + HTTP method + middleware (auth, rbac, rateLimit)
   ▼
[2. Middleware Layer]      (src/middleware/*.js)
   │  Security headers, CORS allowlist, Rate Limiter, JWT/Cookie Auth, RBAC adminOnly
   ▼
[3. Controller Layer]      (src/controllers/*.js)
   │  Validasi input request, memanggil service/repository, membentuk respons JSON standar
   ▼
[4. Service / Domain Layer](src/ml/*.js, src/services/*.js)
   │  Aturan bisnis, inferensi Random Forest (JSON trees), kalkulasi Makro Mifflin-St Jeor, proxy Gemini
   ▼
[5. Repository / SQL Layer](src/repositories/*.js + src/config/db.js)
   │  Query SQL murni berparameter (?) via mysql2/promise pool & transaksi eksplisit
   ▼
MySQL 8.x Connection Pool (InnoDB)
```

---

## 3. Struktur Direktori Backend yang Ditargetkan

```text
server/
├── package.json
├── .env.example                       # Daftar nama variabel saja, TANPA nilai rahasia
├── schema.sql                         # Skema DDL penuh 7 tabel MySQL 8.x (idempoten)
├── db/
│   ├── migrations/                    # File migrasi SQL berurutan (001_init.sql, 002_..., dst.)
│   └── seeds/
│       └── seed.js                    # Script seed idempoten membaca ADMIN/MEMBER_SEED_PASSWORD dari env
├── src/
│   ├── server.js                      # Bootstrapping env, validateSecurityConfig(), listen port
│   ├── app.js                         # Instance Express, headers keamanan, CORS, mounting routes, error handler
│   ├── config/
│   │   ├── db.js                      # mysql2/promise Pool, health probe, helper withTransaction()
│   │   ├── security.js                # Validasi ketat JWT_SECRET, HttpOnly cookie helper, Google Client ID
│   │   └── localStore.js              # Fallback demo non-persisten (/tmp) hanya bila MySQL tidak aktif
│   ├── middleware/
│   │   ├── authMiddleware.js          # Ekstraksi cookie/Bearer JWT, cek revocation, query role aktif dari DB
│   │   ├── rateLimitMiddleware.js     # Sliding/fixed window per-IP rate limiter (auth, rec, coach, admin)
│   │   └── validateMiddleware.js      # Validasi allowlist field & rentang input request
│   ├── repositories/                  # Lapisan query SQL murni (mysql2/promise) per domain
│   │   ├── userRepository.js
│   │   ├── membershipRepository.js
│   │   ├── profileRepository.js
│   │   ├── checkinRepository.js
│   │   ├── gymSettingsRepository.js
│   │   └── recommendationRepository.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── profileController.js
│   │   ├── membershipController.js
│   │   ├── checkinController.js
│   │   ├── gymSettingsController.js
│   │   ├── recommendationController.js
│   │   └── coachController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── profileRoutes.js
│   │   ├── membershipRoutes.js
│   │   ├── checkinRoutes.js
│   │   ├── gymSettingsRoutes.js
│   │   ├── recommendationRoutes.js
│   │   └── coachRoutes.js
│   └── ml/
│       ├── randomForestModel.js       # Binary tree traversal 100 pohon dari ml/models/random_forest_split.json
│       └── macroCalculator.js         # Kalkulasi deterministik BMR (Mifflin-St Jeor), TDEE, safety floor, makro
└── test/
    ├── helpers/
    │   └── httpTestClient.js          # Harness in-process Express 5
    ├── auth-rbac.test.js              # Uji login, cookie HttpOnly, 401/403, Google token, rate limit
    ├── checkin-profile.test.js        # Uji validasi profil, anti-duplikasi check-in, isolasi user
    ├── macro-biometric.test.js        # Uji rumus BMR, TDEE, safety floor, BMI, WHO, Broca
    └── ml-parity.test.js              # Uji paritas prediksi JS vs artefak scikit-learn + GET /metrics
```

---

## 4. Standar Pemrograman MySQL Tanpa ORM (`mysql2/promise`)

### 4.1 Konfigurasi Connection Pool (`src/config/db.js`)
- Mendukung konfigurasi lewat URL tunggal (`MYSQL_PUBLIC_URL`, `MYSQL_URL`, `DATABASE_URL`) maupun parameter terpisah (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`).
- Wajib menetapkan `waitForConnections: true`, `connectionLimit: 10`, `queueLimit: 0`, `charset: 'utf8mb4'`, dan `namedPlaceholders: false` (memakai `?` standar).
- Dilarang mengaktifkan `multipleStatements: true` pada connection pool aplikasi (hanya diperbolehkan secara terbatas pada CLI runner migrasi/schema lokal).

### 4.2 Aturan Parameterized Query
Setiap interaksi database **wajib** memakai parameter array pada `pool.execute(sql, params)` atau `pool.query(sql, params)`:

```js
// BENAR — Parameterized SQL (aman dari SQL Injection)
const [rows] = await pool.execute(
  'SELECT id, email, full_name, role, member_id, is_active FROM users WHERE email = ? LIMIT 1',
  [cleanEmail]
);

// SALAH — DILARANG KERAS (rentan SQL Injection)
// await pool.query(`SELECT * FROM users WHERE email = '${cleanEmail}'`);
```

### 4.3 Helper Transaksi Atomik (`withTransaction`)
Untuk operasi yang menulis ke lebih dari 1 tabel (contoh: `POST /api/auth/register`, `POST /api/auth/google` user baru, dan `POST /api/memberships` oleh admin yang mengisi `users` + `memberships` + `profiles`), wajib menggunakan helper transaksi:

```js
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
```

### 4.4 Penanganan Error MySQL
- Error duplikasi unik (`err.code === 'ER_DUP_ENTRY'`) dipetakan secara eksplisit ke HTTP `409 Conflict` (mis. email sudah terdaftar atau check-in harian ganda `uq_user_date`).
- Error koneksi/SQL mentah dicatat ke log internal (`console.error` tanpa mencetak password/secret) dan dikembalikan ke klien sebagai pesan generik HTTP `500` tanpa membocorkan `sqlMessage` maupun `stack`.

---

## 5. Rancangan Skema Database MySQL 8.x (7 Tabel Relasional)

Semua tabel memakai `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`:

1. **`users`**
   - Kolom: `id VARCHAR(64) PK`, `email VARCHAR(191) UNIQUE NOT NULL`, `password_hash VARCHAR(255) NOT NULL`, `full_name VARCHAR(150) NOT NULL`, `phone VARCHAR(40)`, `role ENUM('member','admin') DEFAULT 'member'`, `member_id VARCHAR(50) UNIQUE NOT NULL`, `is_active TINYINT(1) DEFAULT 1`, `created_at`, `updated_at`.
   - Indeks: `idx_users_role (role)`, `idx_users_member_id (member_id)`.
2. **`memberships`**
   - Kolom: `id VARCHAR(64) PK`, `user_id VARCHAR(64) NOT NULL FK`, `plan_id VARCHAR(50) DEFAULT 'bulanan'`, `plan_name VARCHAR(120) NOT NULL`, `status VARCHAR(30) DEFAULT 'active'`, `start_date DATE NOT NULL`, `end_date DATE NOT NULL`, `price_paid DECIMAL(12,2) DEFAULT 0.00`, `notes VARCHAR(255)`, `created_at`, `updated_at`.
   - Indeks: `idx_memberships_user_created (user_id, created_at)`, `idx_memberships_status (status)`.
3. **`profiles`**
   - Kolom: `id VARCHAR(64) PK`, `user_id VARCHAR(64) UNIQUE NOT NULL FK`, `age SMALLINT UNSIGNED`, `gender ENUM('male','female')`, `height_cm DECIMAL(5,2)`, `weight_kg DECIMAL(5,2)`, `target_weight_kg DECIMAL(5,2)`, `fitness_goal VARCHAR(50)`, `experience_level VARCHAR(50)`, `days_per_week TINYINT UNSIGNED`, `medical_notes TEXT`, `created_at`, `updated_at`.
   - Catatan ekspansi migrasi: kolom opsional `fat_percentage`, `water_intake`, `resting_bpm`, `workout_type` dapat ditambahkan melalui migrasi `ALTER TABLE` idempoten bila penyimpanan preferensi/estimasi fisiologis ke MySQL diaktifkan.
4. **`checkins`**
   - Kolom: `id VARCHAR(64) PK`, `user_id VARCHAR(64) NOT NULL FK`, `member_id VARCHAR(50) NOT NULL`, `checkin_date DATE NOT NULL`, `checkin_time TIME NOT NULL`, `location VARCHAR(150) NOT NULL`, `method VARCHAR(50) DEFAULT 'QR_SCAN_KASIR'`, `notes VARCHAR(255)`, `created_at`.
   - Constraint & Indeks: `UNIQUE KEY uq_user_date (user_id, checkin_date)`, `idx_checkins_date (checkin_date)`.
5. **`gym_settings`**
   - Kolom: `id INT AUTO_INCREMENT PK`, `is_open TINYINT(1)`, `opening_hours VARCHAR(100)`, `current_crowd_status VARCHAR(30)`, `current_occupancy INT`, `max_capacity INT`, `announcement_text TEXT`, `announcement_active TINYINT(1)`, `trainer_on_duty VARCHAR(150)`, `cms_json LONGTEXT`, `updated_at`.
6. **`exercises`**
   - Kolom: `id VARCHAR(50) PK`, `name VARCHAR(150)`, `target_muscle VARCHAR(100)`, `category VARCHAR(50)`, `equipment VARCHAR(100)`, `recommended_sets VARCHAR(20)`, `recommended_reps VARCHAR(30)`, `rest_seconds VARCHAR(30)`, `video_url VARCHAR(255)`, `primary_muscles JSON`, `secondary_muscles JSON`, `steps JSON`, `tips TEXT`.
7. **`recommendation_logs`**
   - Kolom: `id VARCHAR(64) PK`, `user_id VARCHAR(64) NOT NULL FK`, `method_used ENUM('BASELINE','RANDOM_FOREST','GEMINI_AI')`, `split_name VARCHAR(100)`, `target_calories INT`, `protein_grams DECIMAL(6,1)`, `carbs_grams DECIMAL(6,1)`, `fat_grams DECIMAL(6,1)`, `created_at`.

### Migrasi & Seed Idempoten
- Skema DDL menggunakan `CREATE TABLE IF NOT EXISTS` dan migrasi kolom memakai pengecekan `INFORMATION_SCHEMA.COLUMNS` sebelum `ALTER TABLE`.
- Script seed (`npm run db:init`) wajib:
  - Membaca `ADMIN_SEED_PASSWORD` dan `MEMBER_SEED_PASSWORD` dari environment variable (menolak berjalan jika kosong).
  - Menggunakan `INSERT IGNORE` / `ON DUPLICATE KEY` dan **tidak menimpa** `password_hash` valid yang sudah ada kecuali `FORCE_RESET_SEED_PASSWORDS=true`.
  - Tidak pernah mencetak password ke stdout/log.

---

## 6. Strategi Keamanan, Sesi, & Deployment

1. **JWT & Cookie `HttpOnly` (`security.js`):**
   - `validateSecurityConfig()` dipanggil pada awal `server.js` dan `api/index.js`; melempar error fatal di produksi bila `JWT_SECRET` kosong, < 16 karakter, atau bernilai default.
   - Cookie sesi: `trisis_session=<jwt>; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400` (+ `; Secure` saat `NODE_ENV=production` atau `VERCEL=1`).
   - `authMiddleware.js` menerima cookie `trisis_session` atau header `Authorization: Bearer <token>`, mengecek daftar pencabutan (`jti`), lalu memverifikasi status aktif & role terbaru langsung ke tabel `users`.
2. **Google OAuth 2.0 Verification:**
   - Menggunakan `OAuth2Client.verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID })` dari `google-auth-library`.
   - Memvalidasi `aud`, `iss` (`accounts.google.com` / `https://accounts.google.com`), `exp`, dan `email_verified === true`.
   - Memblokir total akses ke akun ber-role `admin` atau email admin cadangan (`403 ADMIN_GOOGLE_BLOCKED`).
3. **CORS & Security Headers:**
   - Header wajib: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, serta `Cache-Control: no-store` untuk `/api/auth/*`.
   - CORS hanya mengizinkan `CLIENT_URL`, `ALLOWED_ORIGINS`, origin Vercel aktif, dan localhost saat non-produksi.
4. **Vercel Serverless Packaging (`vercel.json` & `.vercelignore`):**
   - `api/index.js` membungkus Express `app` tanpa memaparkan `err.stack`.
   - `includeFiles` menyertakan `server/src/**`, `server/schema.sql`, `ml/models/random_forest_split.json`, dan `ml/reports/metrics.json`.
   - `.vercelignore` mengecualikan `.env*`, `docs/`, `*.csv`, `*.pkl`, `*.log`.

---

## 7. Tahapan Milestone Backend

| Milestone | Fokus Pekerjaan | Exit Criteria |
| :--- | :--- | :--- |
| **BM-0: Fondasi & Pool MySQL** | Setup `server/`, `.env.example`, `db.js` pool + `withTransaction()`, `security.js`, `GET /api/health`. | Server start terverifikasi; menolak start di produksi tanpa `JWT_SECRET` kuat; health check melaporkan mode storage. |
| **BM-1: Skema SQL & Seed Idempoten** | Migrasi 7 tabel di `schema.sql` / `db/migrations/`, script `db:init` berbasis env tanpa password hardcode. | Menjalankan migrasi & seed 2x berturut-turut pada DB test kosong berhasil tanpa error dan tanpa menimpa data existing. |
| **BM-2: Auth, RBAC, & Rate Limit** | Login/register/logout/me, cookie `HttpOnly`, Google ID Token via `google-auth-library`, `requireAdmin`, `rateLimitMiddleware`. | Seluruh test `auth-rbac.test.js` lulus (401 tanpa token, 403 member ke admin, 401 anti-enumeration, 401/400 Google palsu, 429 rate limit). |
| **BM-3: Repository SQL Murni** | Pisahkan query SQL berparameter ke `src/repositories/*.js` untuk `users`, `memberships`, `profiles`, `checkins`, `gym_settings`, `recommendation_logs`. | 0 interpolasi string SQL; transaksi dipakai pada multi-table insert; isolasi `req.user.id` terverifikasi. |
| **BM-4: Check-In & Admin API** | Implementasi penuh check-in harian anti-duplikasi (`409`), CRUD member admin, kontrol operasional gym. | Test integrasi check-in duplikat & CRUD member lulus. |
| **BM-5: Engine ML, Makro, & Coach Proxy** | Ekstraksi `macroCalculator.js` (Mifflin-St Jeor + safety floor), `randomForestModel.js` membaca `ml/models` & `ml/reports/metrics.json`, proxy `/api/coach`. | Test paritas RF JS vs scikit-learn lulus; test unit makro lulus; `/api/coach` rate-limited dan tidak bocor API key. |
| **BM-6: QA & Audit Akhir** | Jalankan seluruh suite `npm --prefix server test`, audit secret (`git grep`), uji koneksi MySQL lokal/test. | 100% test lulus, 0 secret di repo, seluruh endpoint cocok 100% dengan `docs/API_SPECH.md`. |

---

## 8. Strategi Pengujian Backend (`node:test`)

1. **Unit Test Domain:** `macroCalculator.js` (BMR pria/wanita, TDEE, safety floor `1400`/`1200 kkal`, distribusi protein/karbo/lemak), rumus BMI/WHO/Broca, dan validasi input.
2. **Integration Test Auth & RBAC:** `server/test/auth-rbac.test.js` (in-process Express 5 harness, `JWT_SECRET` prod guard, `401`, `403`, `200`, Google token rejection, `/api/coach`, `429` rate limit).
3. **Integration Test Database & Transaksi (DB Test Terpisah):** Migrasi ulang di database `trisis_gym_test`, verifikasi constraint `uq_user_date` (`409`), rollback transaksi saat error, dan isolasi akses lintas member.
4. **ML Parity Test:** Memastikan output probabilitas & kelas dari `randomForestModel.js` identik dengan prediksi scikit-learn pada vektor uji tetap, serta `GET /api/recommendations/metrics` identik dengan `ml/reports/metrics.json`.

---

## 9. Riwayat Perubahan

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 | 30 November 2026 | Penyusunan Implementation Plan khusus Backend Express.js + MySQL tanpa ORM di folder `sot_backend/`. |
| 1.1 | 28 Desember 2026 | `server/data/local_db.json` tidak lagi dilacak Git maupun disertakan pada paket Vercel karena berisi hash password. |
