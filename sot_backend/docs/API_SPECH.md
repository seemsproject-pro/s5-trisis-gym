# API Specification — Trisis Gym Backend (`API_SPECH.md`)

> **Status:** Draft SOT Backend — v1.2 (Selaras dengan perbaikan keamanan 28 Desember 2026)  
> **Tanggal:** 1 Desember 2026  
> **Base Path:** `/api` (Lokal: `http://localhost:5000/api` | Produksi: `https://client-nine-lake-10.vercel.app/api`)  
> **Format Data:** `application/json; charset=utf-8`  
> **Arsitektur:** Express.js 5 + MySQL 8.x (`mysql2/promise`, tanpa ORM)

---

## 1. Konvensi Global API

### 1.1 Mekanisme Autentikasi
Backend mendukung dua jalur pengiriman token JWT (diperiksa berurutan oleh `authMiddleware.js`):
1. **Cookie `HttpOnly` (Utama untuk Browser):** `Cookie: trisis_session=<jwt>` — otomatis dikirim browser dengan `fetch(..., { credentials: 'include' })`.
2. **Header Bearer (Untuk API Client / Pengujian):** `Authorization: Bearer <jwt>`.

### 1.2 Format Respons Standar
- **Sukses:**
  ```json
  {
    "success": true,
    "message": "Pesan ringkas berbahasa Indonesia (opsional pada GET)",
    "data": {}
  }
  ```
- **Error:**
  ```json
  {
    "success": false,
    "code": "KODE_ERROR_OPSIONAL",
    "message": "Pesan kesalahan ramah pengguna tanpa stack trace atau detail SQL."
  }
  ```

### 1.3 Kode Status HTTP
| Status | Makna |
| :---: | :--- |
| `200` | Permintaan berhasil diproses |
| `201` | Resource baru berhasil dibuat (`register`, `createMember`, `check-in`) |
| `400` | Input request tidak valid / field wajib kosong |
| `401` | Tidak terautentikasi (token hilang, kedaluwarsa, dicabut, atau kredensial login salah) |
| `403` | Terautentikasi tetapi tidak berwenang (bukan `admin`, akun nonaktif, membership belum aktif/kedaluwarsa, atau login Google untuk admin) |
| `404` | Endpoint atau data tidak ditemukan |
| `409` | Konflik integritas data (email duplikat atau check-in ganda di tanggal yang sama) |
| `429` | Melebihi batas laju request (*Rate Limited*), disertai header `Retry-After` |
| `503` | Database belum/tidak tersambung di produksi (`DATABASE_UNAVAILABLE`, header `Retry-After`) atau Midtrans belum dikonfigurasi |
| `500` | Kesalahan internal server (tanpa membocorkan stack trace di produksi) |

### 1.4 Kebijakan Rate Limiting
| Kelompok Endpoint | Window | Batas Default (`env` override) | Header Respons |
| :--- | :---: | :---: | :--- |
| `/api/auth/login`, `/register`, `/google` | 10 menit | 60 req (`RATE_LIMIT_AUTH_MAX`) + lockout 5 gagal per `IP:email` & 20 gagal per akun | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After` |
| `/api/recommendations`, `/generate` | 1 menit | 30 req (`RATE_LIMIT_REC_MAX`) | idem |
| `/api/coach` | 1 menit | 15 req (`RATE_LIMIT_COACH_MAX`) | idem |
| Seluruh endpoint Admin | 1 menit | 60 req (`RATE_LIMIT_ADMIN_MAX`) | idem |

IP client diambil dari `req.ip` sesuai jumlah proxy tepercaya (`TRUST_PROXY_HOPS`, default `1`); header `X-Forwarded-For` tidak dibaca langsung. Request yang sudah terautentikasi dihitung per user.

---

## 2. Ringkasan Daftar Endpoint (33 Endpoint)

| No | Method | Endpoint | Akses | Rate Limit |
| :-: | :---: | :--- | :---: | :---: |
| 1 | `GET` | `/api/health` | Publik | — |
| 2 | `POST` | `/api/auth/login` | Publik | `authRateLimiter` |
| 3 | `POST` | `/api/auth/register` | Publik | `authRateLimiter` |
| 4 | `POST` | `/api/auth/google` | Publik | `authRateLimiter` |
| 5 | `POST` | `/api/auth/logout` | Publik / Auth | — |
| 6 | `GET` | `/api/auth/me` | Member / Admin | — |
| 7 | `GET` | `/api/profile` | Member / Admin | — |
| 8 | `PUT` | `/api/profile` | Member / Admin | — |
| 9 | `GET` | `/api/memberships/my` | Member / Admin | — |
| 10 | `GET` | `/api/memberships/all` | **Admin Only** | `adminRateLimiter` |
| 11 | `POST` | `/api/memberships` | **Admin Only** | `adminRateLimiter` |
| 12 | `PUT` | `/api/memberships/:id` | **Admin Only** | `adminRateLimiter` |
| 13 | `DELETE` | `/api/memberships/:id` | **Admin Only** | `adminRateLimiter` |
| 14 | `GET` | `/api/checkins/token` | Member / Admin | — |
| 15 | `GET` | `/api/checkins/booth-token` | **Admin Only** | `adminRateLimiter` |
| 16 | `POST` | `/api/checkins` | Member / Admin | — |
| 17 | `GET` | `/api/checkins/my` | Member / Admin | — |
| 18 | `GET` | `/api/checkins/all` | **Admin Only** | `adminRateLimiter` |
| 19 | `POST` | `/api/checkins/admin` | **Admin Only** | `adminRateLimiter` |
| 20 | `POST` | `/api/checkins/admin-scan` | **Admin Only** | `adminRateLimiter` |
| 21 | `DELETE` | `/api/checkins/admin/:id` | **Admin Only** | `adminRateLimiter` |
| 22 | `GET` | `/api/payments/midtrans/config` | Member / Admin | — |
| 23 | `POST` | `/api/payments/midtrans/create-transaction` | Member / Admin | — |
| 24 | `POST` | `/api/payments/midtrans/verify` | Member / Admin | — |
| 25 | `POST` | `/api/payments/midtrans/notification` | Midtrans (signature SHA-512) | — |
| 26 | `GET` | `/api/payments/my-transactions` | Member / Admin | — |
| 27 | `GET` | `/api/gym-settings` | Publik | — |
| 28 | `PUT` | `/api/gym-settings` | **Admin Only** | `adminRateLimiter` |
| 29 | `GET` | `/api/recommendations` | Member / Admin | `recommendationRateLimiter` |
| 30 | `POST` | `/api/recommendations/generate` | Member / Admin | `recommendationRateLimiter` |
| 31 | `GET` | `/api/recommendations/metrics` | Publik | — |
| 32 | `GET` | `/api/coach/status` | Member / Admin | — |
| 33 | `POST` | `/api/coach` | Member / Admin | `coachRateLimiter` |

---

## 3. Spesifikasi Detail Per Modul

### 3.1 Sistem & Kesehatan Layanan

#### `GET /api/health`
- **Akses:** Publik
- **Response `200 OK`:**
  ```json
  {
    "status": "ok",
    "message": "Backend API Trisis Gym Berjalan Normal",
    "storage": "mysql",
    "database": "mysql_connected",
    "timestamp": "2026-11-30T12:00:00.000Z"
  }
  ```
  *(Nilai `storage`: `"mysql"` saat MySQL aktif, atau `"tmp-fallback"` pada mode demo lokal/serverless tanpa MySQL.)*

---

### 3.2 Modul Autentikasi (`/api/auth`)

#### `POST /api/auth/login`
- **Akses:** Publik (`authRateLimiter` + brute-force lockout per 10 menit: 5 gagal per `IP:email` dan 20 gagal per akun dari IP mana pun)
- **Request Body:**
  ```json
  {
    "email": "member@example.com",
    "password": "<kata_sandi>"
  }
  ```
- **Response `200 OK`:** Menyertakan header `Set-Cookie: trisis_session=<jwt>; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400` (+ `; Secure` di produksi).
  ```json
  {
    "success": true,
    "message": "Autentikasi berhasil.",
    "token": "<jwt_token>",
    "user": {
      "id": "usr_m_089",
      "name": "Budi Santoso",
      "email": "budi.santoso@trisisgym.com",
      "phone": "0812-3456-7890",
      "role": "member",
      "memberId": "TRISIS-2026-089",
      "planId": "annual",
      "planName": "Annual Regular Pass",
      "status": "Aktif",
      "hasPaid": true,
      "validUntil": "10 Jan 2027",
      "joinedDate": "10 Jan 2026"
    }
  }
  ```
- **Error:**
  - `400`: Email atau kata sandi kosong.
  - `401`: `{ "success": false, "message": "Email atau kata sandi tidak valid." }` *(pesan generik anti-enumeration)*.
  - `403`: Akun dinonaktifkan (`is_active = 0`).
  - `429`: Terlalu banyak percobaan gagal.

#### `POST /api/auth/register`
- **Akses:** Publik (`authRateLimiter`)
- **Aturan SQL:** Menulis ke `users` dan `profiles` dalam satu transaksi atomik. `role` selalu di-hardcode `'member'`; email admin cadangan ditolak `403`. **Tidak langsung mengaktifkan paket** — akun baru berstatus `Belum Aktif` (`hasPaid: false`, `planId: null`); pemilihan paket & pembayaran dilakukan setelah login melalui `POST /api/payments/midtrans/create-transaction`.
- **Request Body:**
  ```json
  {
    "name": "Andi Pratama",
    "email": "andi@example.com",
    "password": "<min_6_karakter>",
    "phone": "0812-3456-7890",
    "gender": "male",
    "goal": "muscle_building",
    "age": 22,
    "height": 172,
    "weight": 68,
    "daysPerWeek": 4,
    "experienceLevel": "intermediate"
  }
  ```
- **Response `201 Created`:** Set `HttpOnly` cookie + `{ success: true, message, token, user }`.
- **Error:** `400` (validasi format/panjang password), `403` (email admin cadangan), `409` (email sudah terdaftar).

#### `POST /api/auth/google`
- **Akses:** Publik (`authRateLimiter`)
- **Aturan Keamanan:** Wajib menerima `credential` (Google OIDC ID Token asli dari Google Identity Services). Diverifikasi kriptografis via `google-auth-library` (`aud`, `iss`, `exp`, `email_verified === true`). **Akun ber-role `admin` selalu ditolak `403`.**
- **Request Body:**
  ```json
  {
    "credential": "<google_id_token_jwt>"
  }
  ```
- **Response `200 OK`:** Set `HttpOnly` cookie + `{ success: true, authMethod: "GOOGLE_VERIFIED", isNewUser: true | false, token, user }`. Akun Google baru dimulai dengan `hasPaid: false`, `status: "Belum Aktif"`, dan `profileCompleted: false` sehingga diarahkan melengkapi profil di `PUT /api/profile`.
- **Error:** `400` (`GOOGLE_CREDENTIAL_REQUIRED`), `401` (`INVALID_GOOGLE_TOKEN`), `403` (`ADMIN_GOOGLE_BLOCKED` atau akun nonaktif).

#### `POST /api/auth/logout`
- **Akses:** Publik / Terautentikasi
- **Perilaku:** Mencabut `token` dan `jti` yang ditemukan pada cookie/Bearer, lalu mengirim `Set-Cookie: trisis_session=; Max-Age=0`.
- **Response `200 OK`:** `{ "success": true, "message": "Sesi berhasil diakhiri dan token keamanan telah dicabut." }`

#### `GET /api/auth/me`
- **Akses:** Terautentikasi (`authenticateToken`)
- **Response `200 OK`:** `{ "success": true, "user": { ... } }`
- **Error:** `401` (`TOKEN_MISSING`, `TOKEN_REVOKED`, `INVALID_TOKEN`), `403` (`ACCOUNT_DISABLED`), `404` (`Pengguna tidak ditemukan`).

---

### 3.3 Modul Profil Kebugaran (`/api/profile`)

#### `GET /api/profile`
- **Akses:** Terautentikasi (`user_id` diambil eksklusif dari `req.user.id`)
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "age": 23,
      "gender": "male",
      "height": 172,
      "weight": 68,
      "targetWeight": 64.8,
      "fitnessGoal": "muscle_building",
      "experienceLevel": "intermediate",
      "daysPerWeek": 4,
      "fatPercentage": 16.7,
      "waterIntake": 2.4,
      "restingBpm": 68,
      "workoutType": "Strength",
      "medicalNotes": "",
      "lastUpdated": "30 Nov 2026"
    }
  }
  ```

#### `PUT /api/profile`
- **Akses:** Terautentikasi (`user_id` diambil eksklusif dari `req.user.id`)
- **Kategori Pembaruan (`section`):** Mendukung `'general'` (Profil Umum: `name`, `email`, `phone`, `avatarUrl`, `emergencyContact`, `address`), `'fitness'` (Profil Kebugaran: biometrik, target, frekuensi, catatan medis), atau `'all'` (default).
- **Aturan SQL:** Transaksi atomik (`withTransaction`) pada `users` (`full_name`, `email`, `phone`, `avatar_url`, `emergency_contact`, `address`) dan upsert `profiles` (`fat_percentage`, `water_intake`, `resting_bpm`, `workout_type`, `profile_completed = 1`, `medical_notes`). Jika `email` diubah, cookie `HttpOnly` JWT diterbitkan ulang.
- **Validasi Server (`400` / `403` / `409`):** `name` (min 2 karakter), `email` (format valid, tolak email admin cadangan `403`, tolak duplikat `409`), `phone` (min 8 digit bila diisi), `avatarUrl` (wajib data URL `jpeg/png/webp` atau `https://`, maks ~180 KB, tolak SVG/XSS `400`), `age` (`14–90`), `height` (`120–230` cm), `weight` (`35–250` kg), `daysPerWeek` (`1–7`), `fatPercentage` (`5–55`%), `waterIntake` (`1–6` L), `restingBpm` (`40–120`), `workoutType` (`strength` | `hiit` | `cardio` | `yoga`).
- **Request Body:**
  ```json
  {
    "age": 23,
    "gender": "male",
    "height": 175,
    "weight": 70,
    "targetWeight": 67.5,
    "fitnessGoal": "muscle_building",
    "experienceLevel": "intermediate",
    "daysPerWeek": 4,
    "fatPercentage": 16.5,
    "waterIntake": 2.5,
    "restingBpm": 68,
    "workoutType": "Strength",
    "medicalNotes": ""
  }
  ```
- **Response `200 OK`:** `{ "success": true, "message": "Profil kebugaran berhasil diperbarui.", "data": { ... } }`
- **Error:** `400` (nilai di luar rentang valid), `401`.

---

### 3.4 Modul Keanggotaan & Manajemen Member (`/api/memberships`)

#### `GET /api/memberships/my`
- **Akses:** Terautentikasi
- **Response `200 OK`:** `{ "success": true, "data": { "id", "planId", "planName", "status", "startDate", "validUntil" } }` *(jika belum memiliki paket, mengembalikan `status: "Belum Aktif"`, `planName: "Belum Memiliki Paket"`, tanpa klaim aktif fiktif)*.

#### `GET /api/memberships/all` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Aturan SQL:** `LEFT JOIN` antara `users` (`role = 'member'`), `memberships`, `profiles`, dan agregasi jumlah `checkins`.
- **Response `200 OK`:** `{ "success": true, "data": [ { "id", "name", "email", "phone", "memberId", "planName", "planId", "status", "joinedDate", "validUntil", "totalCheckIns", "goal" } ] }`

#### `POST /api/memberships` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Aturan SQL:** Transaksi atomik (`users` + `memberships` + `profiles`). Password awal dibaca dari `req.body.password` atau env `MEMBER_SEED_PASSWORD` lalu di-hash bcrypt.
- **Request Body:** `{ "name": "Rina Putri", "email": "rina@example.com", "phone": "0812-...", "planId": "reguler", "planName": "Paket Bulanan Reguler", "goal": "fat_loss" }`
- **Response `201 Created`:** `{ "success": true, "message": "Member baru berhasil ditambahkan.", "data": { ... } }`
- **Error:** `400` (nama kosong), `409` (email/memberId sudah terdaftar).

#### `PUT /api/memberships/:id` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Aturan SQL:** Transaksi atomik dengan `COALESCE(?, col)` sehingga pembaruan parsial (mis. hanya mengubah `status`) tidak menimpa field `plan_name`/`plan_id`.
- **Request Body:** `{ "name", "phone", "planId", "planName", "status": "Aktif" | "Kadaluarsa" }`
- **Response `200 OK`:** `{ "success": true, "message": "Data member berhasil diperbarui." }`
- **Error:** `404` (member tidak ditemukan).

#### `DELETE /api/memberships/:id` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Aturan SQL:** Memeriksa peran target terlebih dahulu; jika target adalah `admin` ditolak `403` (`CANNOT_DELETE_ADMIN`), jika tidak ditemukan `404`, jika valid menjalankan `DELETE FROM users WHERE id = ? AND role = 'member'` (relasi turunan dibersihkan oleh `ON DELETE CASCADE`).
- **Response `200 OK`:** `{ "success": true, "message": "Member berhasil dihapus." }`
- **Error:** `403` (`CANNOT_DELETE_ADMIN`), `404` (member tidak ditemukan).

---

### 3.5 Modul Presensi & Check-In (`/api/checkins`)

#### `GET /api/checkins/token`
- **Akses:** Terautentikasi (`authenticateToken`)
- **Perilaku:** Menerbitkan token presensi dinamis **HMAC-SHA256** (`TRISIS-DYN-<bucket36>-<16hex>`) yang terikat pada `member:<userId>` dan berganti otomatis setiap **60 detik** (`windowSeconds: 60`, `mode: "HMAC_60S_DYNAMIC"`).
- **Response `200 OK`:** `{ "success": true, "mode": "HMAC_60S_DYNAMIC", "token": "TRISIS-DYN-...", "bucket": 29569400, "expiresInSeconds": 42, "validUntil": "...", "windowSeconds": 60 }`

#### `GET /api/checkins/booth-token` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Perilaku:** Menerbitkan token booth kasir dinamis HMAC-SHA256 60 detik (`subject: "booth:kasir"`) untuk ditampilkan di layar Panel Admin Presensi.
- **Response `200 OK`:** `{ "success": true, "mode": "HMAC_60S_BOOTH", "token": "TRISIS-DYN-...", "bucket": 29569400, "expiresInSeconds": 42, "validUntil": "...", "windowSeconds": 60 }`

#### `POST /api/checkins`
- **Akses:** Terautentikasi (`user_id` & `member_id` diambil eksklusif dari `req.user`)
- **Validasi Server:**
  1. Memverifikasi `req.body.checkInToken` menggunakan HMAC-SHA256 (`crypto.timingSafeEqual`) terhadap subjek `"booth:kasir"` pada jendela 60 detik berjalan (toleransi 1 bucket batas waktu); kosong -> `400` (`CHECKIN_TOKEN_REQUIRED`), tidak valid/kedaluwarsa -> `401` (`CHECKIN_TOKEN_INVALID`). Token milik member (`/checkins/token`) ditolak di sini; token itu hanya sah bila dipindai kasir lewat `/checkins/admin-scan`.
  2. Memeriksa status `memberships` aktif dan `end_date` belum lewat menurut tanggal WIB; bila tidak -> `403` (`MEMBERSHIP_INACTIVE` / `MEMBERSHIP_EXPIRED`).
  3. Memeriksa duplikasi pada tanggal hari ini (`uq_user_date`); bila sudah ada -> `409 Conflict` (`alreadyCheckedIn: true`).
- **Request Body:** `{ "checkInToken": "TRISIS-DYN-...", "notes": "Chest & Triceps Day", "location": "Trisis Gym — Kasir & Turnstile Utama" }`
- **Response `201 Created`:**
  ```json
  {
    "success": true,
    "message": "Presensi check-in berhasil dicatat!",
    "checkIn": {
      "id": "chk_uuid",
      "memberId": "TRISIS-2026-089",
      "date": "30 Nov 2026",
      "time": "17.30 WIB",
      "location": "Trisis Gym — Kasir & Turnstile Utama",
      "notes": "Chest & Triceps Day"
    }
  }
  ```

#### `GET /api/checkins/my`
- **Akses:** Terautentikasi (hanya mengembalikan data milik `req.user.id`, diurutkan terbaru ke terlama).
- **Response `200 OK`:** `{ "success": true, "data": [ { "id", "memberId", "date", "time", "location", "method", "notes" } ] }`

#### `GET /api/checkins/all` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Response `200 OK`:** `{ "success": true, "data": [ { "id", "memberId", "memberName", "date", "time", "location", "method", "notes" } ] }` (maks. 100 entri terbaru).

#### `POST /api/checkins/admin` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Request Body:** `{ "userId": "usr_m_089", "notes": "Presensi Kasir Pintu Masuk", "method": "MANUAL_KASIR" }`
- **Response `201 Created`:** `{ "success": true, "message": "...", "checkIn": { ... } }`
- **Error:** `400` (`userId` kosong), `404` (member tidak ditemukan), `409` (member sudah check-in hari ini).

#### `POST /api/checkins/admin-scan` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Request Body:** `{ "qrCode": "<memberId>|TRISIS-DYN-...", "notes": "...", "manual": false }`
- **Perilaku:** QR dari kamera wajib membawa token member yang masih berlaku. ID member atau email tanpa token hanya diterima bila `manual: true` (diketik kasir).
- **Response:** `201` (`ACTIVE`, presensi tercatat), `401` (`QR_INVALID`), `403` (`EXPIRED` / `UNPAID`), `404` (`NOT_FOUND`), `409` (`DUPLICATE`); nilai tersebut ada pada field `scanStatus`.

#### `DELETE /api/checkins/admin/:id` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Perilaku:** Menghapus satu log presensi. Member tidak dapat menghapus presensinya sendiri.

---

### 3.5a Modul Pembayaran Midtrans (`/api/payments`)

Satu-satunya jalur bagi member untuk mengaktifkan atau memperpanjang paket; admin tetap dapat mengubah paket lewat `/api/memberships`.

- **`GET /midtrans/config`:** konfigurasi publik Snap, tanpa Server Key.
- **`POST /midtrans/create-transaction`:** body `{ "planId": "per_visit" | "bulanan" | "tahunan" }`; harga dan durasi ditentukan server.
- **`POST /midtrans/verify`:** memeriksa status transaksi langsung ke Midtrans.
- **`POST /midtrans/notification`:** webhook Midtrans; signature SHA-512 tidak valid ditolak `401` (`INVALID_MIDTRANS_SIGNATURE`).
- **`GET /my-transactions`:** riwayat transaksi milik `req.user.id`.

**Aturan status:** pembayaran terkonfirmasi mengaktifkan paket tepat satu kali. Status `refund`, `chargeback`, dan `cancel` menarik kembali hari dari pembayaran tersebut dan bersifat final. `partial_refund` tidak mengubah masa aktif.

---

### 3.6 Modul Pengaturan Operasional & CMS Gym (`/api/gym-settings`)

#### `GET /api/gym-settings`
- **Akses:** Publik
- **Response `200 OK`:** `{ "success": true, "data": { "isOpen", "openingHours", "currentCrowdStatus", "currentOccupancy", "maxCapacity", "announcementText", "announcementActive", "trainerOnDuty", "pricePerVisit", "priceMonthly", "priceAnnual", ... } }`

#### `PUT /api/gym-settings` *(Admin Only)*
- **Akses:** `authenticateToken` + `requireAdmin` + `adminRateLimiter`
- **Request Body:** Subset atau penuh field operasional & CMS (`isOpen`, `openingHours`, `currentOccupancy`, `maxCapacity`, `announcementText`, `announcementActive`, harga paket, dsb.).
- **Response `200 OK`:** `{ "success": true, "message": "Pengaturan operasional gym berhasil diperbarui.", "data": { ... } }`

---

### 3.7 Modul Rekomendasi ML & Makronutrisi (`/api/recommendations`)

#### `GET /api/recommendations` & `POST /api/recommendations/generate`
- **Akses:** `authenticateToken` + `recommendationRateLimiter`
- **Perilaku:** Mengambil profil milik `req.user.id` dari DB, menjalankan inferensi 100 pohon Random Forest (`random_forest_split.json`) dan kalkulasi makronutrisi baseline transparan (Mifflin-St Jeor).
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "success": true,
      "timestamp": "2026-11-30T12:00:00.000Z",
      "workoutSplit": {
        "recommendedSplit": "Full Body",
        "splitName": "Full Body Split (3 Hari / Minggu)",
        "algorithm": "RandomForestClassifier (Scikit-Learn 100 Trees)",
        "executionMethod": "MODEL_TRAINED",
        "confidence": 58,
        "probabilities": { "Full Body": 58.2, "Upper / Lower": 31.4, "Push / Pull / Legs": 10.4 },
        "treeVotes": { "fullBody": 62, "upperLower": 29, "ppl": 9 },
        "sampleTreePaths": [],
        "featureTable": [],
        "schedule": []
      },
      "macroEstimates": {
        "method": "BASELINE (Mifflin-St Jeor)",
        "bmr": 1645,
        "tdee": 2385,
        "targetCalories": 2685,
        "macros": {
          "protein": { "grams": 136, "calories": 544, "percentage": 20 },
          "carbs": { "grams": 367, "calories": 1468, "percentage": 55 },
          "fat": { "grams": 75, "calories": 675, "percentage": 25 }
        },
        "disclaimer": "Estimasi nutrisi dihitung berbasis formula ilmiah Mifflin-St Jeor..."
      },
      "evaluationMetrics": { "...": "dibaca langsung dari ml/reports/metrics.json" }
    }
  }
  ```

#### `GET /api/recommendations/metrics`
- **Akses:** Publik
- **Perilaku:** Membaca file `ml/reports/metrics.json` secara langsung tanpa angka hardcode.
- **Response `200 OK`:** `{ "success": true, "data": { "accuracy", "balancedAccuracy", "precision", "recall", "f1Score", "weightedF1", "majorityBaseline", "labelDerivation", "perClass", "confusionMatrix", "featureImportance", "dataset", "modelConfig", "validation", "cv5Fold", "leakageComparison" } }`

---

### 3.8 Modul Proxy Coach AI (`/api/coach`)

#### `GET /api/coach/status`
- **Akses:** `authenticateToken`
- **Response `200 OK`:** `{ "success": true, "configured": false, "mode": "SMART_FALLBACK" }` *(tidak pernah mengembalikan nilai `GEMINI_API_KEY`)*.

#### `POST /api/coach`
- **Akses:** `authenticateToken` + `coachRateLimiter`
- **Request Body (Mode Chat):**
  ```json
  {
    "mode": "chat",
    "question": "Berapa jeda istirahat ideal antar set?",
    "profile": {},
    "workoutSplit": {},
    "macroEstimates": {},
    "history": []
  }
  ```
- **Request Body (Mode Analyze):** `{ "mode": "analyze", "profile": {}, "workoutSplit": {}, "macroEstimates": {} }`
- **Response `200 OK`:**
  - Mode `chat`: `{ "success": true, "source": "GEMINI" | "FALLBACK", "reply": "..." }`
  - Mode `analyze`: `{ "success": true, "source": "GEMINI" | "FALLBACK", "text": "..." }`
- **Error:** `400` (pertanyaan kosong atau > 1000 karakter), `401`, `429` (`RATE_LIMITED`).

---

## 4. Riwayat Perubahan

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 | 30 November 2026 | Penyusunan spesifikasi lengkap REST API backend (`API_SPECH.md`) di folder `sot_backend/docs/`. |
| 1.1 | 1 Desember 2026 | Menambahkan endpoint token presensi HMAC 60 detik (`/checkins/token`, `/checkins/booth-token`), field fisiologis pada `/profile`, serta `majorityBaseline` pada `/recommendations/metrics` (total 28 endpoint). |
| 1.2 | 28 Desember 2026 | Perbaikan keamanan atas persetujuan pemilik proyek: menghapus `/memberships/activate` dan `/checkins/reset-today`; `POST /checkins` hanya menerima token booth; mendokumentasikan `/checkins/admin-scan`, `DELETE /checkins/admin/:id`, dan modul `/payments`; memperbarui batas login dan status `503` (total 33 endpoint). |
