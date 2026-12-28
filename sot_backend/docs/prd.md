# PRD Backend — Trisis Gym API (Express.js + MySQL Tanpa ORM)

> **Status:** Draft SOT Backend — v1.1  
> **Tanggal:** 30 November 2026  
> **Cakupan:** Layanan Backend REST API Trisis Gym Member & Admin App  
> **Stack Dikunci:** Node.js + Express.js + MySQL 8.x (`mysql2/promise`, **tanpa ORM**)  
> **Dokumen Pendamping:** `docs/implementation_plan.md`, `docs/API_SPECH.md`, `../agent.md`

---

## 1. Tujuan Dokumen & Pembagian Sumber Kebenaran (SOT)

Dokumen ini menetapkan kebutuhan produk, batas lingkup, aktor, kebutuhan fungsional, kebutuhan non-fungsional, entitas data, dan kriteria penerimaan khusus untuk **Backend API Trisis Gym**.

- **`docs/prd.md`** (dokumen ini): sumber kebenaran untuk **apa** yang harus disediakan oleh backend, aturan bisnis, batas keamanan, dan kriteria penerimaan.
- **`docs/implementation_plan.md`**: sumber kebenaran untuk **bagaimana** backend dibangun (arsitektur berlapis tanpa ORM, skema SQL MySQL, pola query berparameter, migrasi, seeding, dan strategi testing).
- **`docs/API_SPECH.md`**: sumber kebenaran untuk **kontrak endpoint HTTP** (method, URL, header, payload request/response, kode status, dan rate limit).
- **`agent.md`**: kontrak perilaku, larangan keras, gerbang persetujuan, dan Definition of Done bagi AI agent maupun developer.

---

## 2. Ringkasan Layanan Backend

**Trisis Gym Backend API** adalah server REST API berbasis **Node.js + Express.js** dengan penyimpanan relasional **MySQL (`mysql2/promise`) tanpa ORM** yang melayani aplikasi web mobile-first Trisis Gym (Member & Pengelola/Admin).

Tanggung jawab inti backend:
1. Menjadi **sumber otoritas tunggal** (*single authority*) untuk autentikasi, verifikasi sesi, otorisasi peran (RBAC), dan kepemilikan data.
2. Menyimpan dan mengelola data pengguna, paket keanggotaan, profil biometrik, presensi harian, serta pengaturan operasional gym di MySQL melalui query SQL berparameter (*prepared/parameterized statements*).
3. Menjalankan inferensi rekomendasi **Workout Split** dari artefak model Random Forest terlatih (`random_forest_split.json`) dan menyalurkan metrik evaluasi asli dari `ml/reports/metrics.json` tanpa angka hardcode.
4. Menyediakan kalkulasi target **Makronutrisi** secara deterministik dan transparan (persamaan Mifflin-St Jeor).
5. Bertindak sebagai proxy aman untuk layanan **Coach AI** (`/api/coach`) agar kunci API eksternal tidak pernah terekspos ke browser klien.

---

## 3. Aktor & Matriks Hak Akses (RBAC)

| Aktor | Deskripsi | Hak Akses Backend |
| :--- | :--- | :--- |
| **Publik (Anonim)** | Pengunjung landing page sebelum login | Membaca `/api/health`, `/api/gym-settings`, `/api/recommendations/metrics`; menjalankan `/api/auth/login`, `/api/auth/register`, `/api/auth/google`. |
| **Member (`role = 'member'`)** | Pengguna terautentikasi | Membaca/mengubah profil sendiri, membaca membership sendiri, melakukan check-in harian & membaca riwayat sendiri, meminta rekomendasi split/makro, dan mengakses `/api/coach`. **Ditolak (`403`)** pada seluruh endpoint admin. |
| **Admin (`role = 'admin'`)** | Staf/pengelola Trisis Gym | Seluruh hak dasar + manajemen member (CRUD `/api/memberships/*`), pemantauan & input presensi kasir (`/api/checkins/all`, `/api/checkins/admin`), serta pembaruan pengaturan operasional & CMS gym (`PUT /api/gym-settings`). |

---

## 4. Batas Scope & Non-Goals Backend

### Termasuk dalam Scope Backend
- Autentikasi Email/Password (`bcryptjs` + JWT dalam cookie `HttpOnly` dan dukungan `Bearer` token) serta verifikasi kriptografis **Google ID Token** (`google-auth-library`) khusus member.
- CRUD Profil Kebugaran member, status membership, presensi harian dengan aturan anti-duplikasi harian (`UNIQUE(user_id, checkin_date)`), dan panel administrasi member/operasional.
- Inferensi Random Forest in-memory dari berkas JSON ekspor Scikit-Learn dan pembacaan `metrics.json` langsung dari disk.
- Proxy server-side `/api/coach` dengan fallback *Smart Knowledge Base* ketika `GEMINI_API_KEY` tidak dikonfigurasi.
- Pengelolaan skema database MySQL murni (SQL DDL & migrasi idempoten) **tanpa ORM**.

### Di Luar Scope (Non-Goals)
- Penggunaan ORM (*Sequelize, Prisma, TypeORM, Drizzle, Knex, Mongoose*) — dikunci memakai **raw SQL berparameter via `mysql2/promise`**.
- Integrasi payment gateway produksi (Midtrans live webhook/settlement perbankan) dan integrasi hardware turnstile IoT fisik.
- Sinkronisasi POS/CRM eksternal gym tanpa izin tertulis pemilik gym.
- Pelatihan ulang model Machine Learning dari request HTTP pengguna (training hanya dijalankan offline di pipeline `ml/train.py`).
- Diagnosis medis, resep diet klinis, atau klaim pengganti pelatih/ahli gizi profesional.

---

## 5. Kebutuhan Fungsional Backend (Functional Requirements)

### 5.1 Autentikasi, Sesi, & Otorisasi (`BE-AUTH`)
- **BE-AUTH-01 (Must):** Menyediakan `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, dan `GET /api/auth/me`.
- **BE-AUTH-02 (Must):** Password wajib di-hash dengan `bcryptjs` (cost factor minimal `10–12`); dilarang keras menyimpan atau mencetak password plaintext.
- **BE-AUTH-03 (Must):** Kegagalan login akibat email tidak terdaftar maupun password salah wajib mengembalikan pesan kesalahan generik yang identik (`401`) agar tidak terjadi *user enumeration*.
- **BE-AUTH-04 (Must):** Sesi diterbitkan melalui JWT bertanda tangan `JWT_SECRET` (dari environment) dan dikirim via cookie `HttpOnly`, `SameSite=Lax`, `Path=/` (dan `Secure` di produksi). Logout mencabut token (`jti` revocation) dan menghapus cookie.
- **BE-AUTH-05 (Must):** `POST /api/auth/google` wajib memverifikasi Google ID Token secara kriptografis menggunakan `google-auth-library` (memeriksa `aud`, `iss`, `exp`, dan `email_verified === true`). Jalur Google **dilarang keras** mengizinkan login, pembuatan, atau penimpaan akun ber-role `admin` (wajib ditolak `403`).
- **BE-AUTH-06 (Must):** Identitas pemilik resource (`user_id`, `member_id`, `role`) wajib dibaca dari database berdasarkan sesi JWT terverifikasi (`req.user`), tidak pernah dipercaya dari body atau query client.

### 5.2 Profil Kebugaran (`BE-PROF`)
- **BE-PROF-01 (Must):** Member dapat membaca (`GET /api/profile`) dan memperbarui (`PUT /api/profile`) data antropometri dan preferensi miliknya (`age`, `gender`, `height`, `weight`, `targetWeight`, `fitnessGoal`, `experienceLevel`, `daysPerWeek`, `medicalNotes`, serta kolom fisiologis bila diaktifkan di migrasi).
- **BE-PROF-02 (Must):** Server wajib memvalidasi tipe dan rentang nilai numerik (mis. usia `14–90`, tinggi `120–230 cm`, berat `35–250 kg`, frekuensi `1–7 hari/minggu`) sebelum menulis ke MySQL.

### 5.3 Keanggotaan & Manajemen Member (`BE-MEM`)
- **BE-MEM-01 (Must):** Member dapat membaca paket aktif miliknya (`GET /api/memberships/my`) dan mengaktifkan/memperpanjang paket hanya melalui pembayaran Midtrans yang terverifikasi server (`/api/payments/midtrans/*`). Tidak ada endpoint aktivasi paket tanpa pembayaran untuk member.
- **BE-MEM-02 (Must):** Admin dapat membaca daftar seluruh member beserta ringkasan paket & jumlah presensi (`GET /api/memberships/all`), menambah member baru (`POST /api/memberships`), mengubah data/status/paket member (`PUT /api/memberships/:id`), dan menghapus member (`DELETE /api/memberships/:id`).
- **BE-MEM-03 (Must):** Penambahan member baru (baik lewat `/register` maupun admin) yang menyentuh tabel `users`, `memberships`, dan `profiles` wajib dijalankan secara atomik menggunakan transaksi MySQL (`BEGIN` / `COMMIT` / `ROLLBACK`).

### 5.4 Presensi & Riwayat Kehadiran (`BE-CHECK`)
- **BE-CHECK-01 (Must):** Member dengan status membership aktif (dan belum kedaluwarsa) dapat mencatat presensi harian dengan token meja kasir (`POST /api/checkins`) atau QR dinamis yang dipindai kasir (`POST /api/checkins/admin-scan`), dan membaca riwayat miliknya (`GET /api/checkins/my`).
- **BE-CHECK-02 (Must):** Aturan pencegahan check-in duplikat pada hari yang sama wajib ditegakkan di level database (`UNIQUE KEY uq_user_date (user_id, checkin_date)`) dan mengembalikan HTTP `409 Conflict` bila terjadi duplikasi.
- **BE-CHECK-03 (Must):** Admin dapat melihat log kehadiran seluruh member (`GET /api/checkins/all`) dan mencatat presensi manual kasir (`POST /api/checkins/admin`).
- **BE-CHECK-04 (Should):** Mekanisme validasi token presensi (statis berlabel simulasi atau HMAC dinamis 60 detik) mengikuti keputusan final arsitektur presensi pemilik proyek.

### 5.5 Rekomendasi Workout Split, Makronutrisi, & Metrik ML (`BE-REC`)
- **BE-REC-01 (Must):** `GET /api/recommendations` dan `POST /api/recommendations/generate` (terautentikasi + rate-limited) menghasilkan rekomendasi Workout Split dari model Random Forest terlatih (`random_forest_split.json`) beserta distribusi probabilitas, voting 100 pohon, jejak 5 pohon contoh, dan estimasi makronutrisi baseline transparan (Mifflin-St Jeor).
- **BE-REC-02 (Must):** `GET /api/recommendations/metrics` membaca file `ml/reports/metrics.json` langsung dari eksekusi pipeline Python tanpa angka hardcode, termasuk akurasi, balanced accuracy, precision/recall/F1 per kelas, confusion matrix, 5-fold CV, dan baseline pembanding.
- **BE-REC-03 (Should):** Pencatatan histori rekomendasi ke tabel `recommendation_logs` menyimpan metode aktual (`BASELINE` / `RANDOM_FOREST`) dan timestamp server.

### 5.6 Proxy Coach AI (`BE-COACH`)
- **BE-COACH-01 (Must):** `GET /api/coach/status` dan `POST /api/coach` (terautentikasi + rate-limited) menjadi satu-satunya jalur komunikasi ke Google Gemini API menggunakan `GEMINI_API_KEY` khusus di environment server.
- **BE-COACH-02 (Must):** Apabila `GEMINI_API_KEY` belum disetel atau panggilan eksternal gagal, endpoint tetap merespons dengan *Smart Knowledge Base* fallback (`source: "FALLBACK"`) tanpa error crash dan tanpa membocorkan konfigurasi server.

### 5.7 Pengaturan Operasional & CMS Gym (`BE-SET`)
- **BE-SET-01 (Must):** `GET /api/gym-settings` (publik) mengembalikan status buka/tutup, jam operasional, kepadatan/okupansi saat ini, kapasitas maksimal, pengumuman aktif, dan variabel katalog/konten beranda.
- **BE-SET-02 (Must):** `PUT /api/gym-settings` (khusus `admin`) memperbarui konfigurasi operasional & CMS di tabel `gym_settings`.

---

## 6. Kebutuhan Non-Fungsional Backend (NFR)

- **NFR-SQL-01 (Anti SQL Injection):** 100% query MySQL wajib menggunakan placeholder parameter (`?`) dari `mysql2/promise`. Dilarang keras menggabungkan input pengguna ke string SQL via template literal.
- **NFR-SEC-01 (Rahasia Environment):** Server **wajib menolak start** di lingkungan produksi (`NODE_ENV=production` / `VERCEL=1`) jika `JWT_SECRET` kosong, < 16 karakter, atau memakai nilai default contoh. Password seed wajib dibaca dari `ADMIN_SEED_PASSWORD` / `MEMBER_SEED_PASSWORD`.
- **NFR-SEC-02 (Rate Limiting & CORS):** Endpoint `/api/auth/*`, `/api/recommendations/*`, `/api/coach`, dan seluruh endpoint admin wajib dilindungi rate limiter (`429 Too Many Requests`). CORS hanya mengizinkan origin dalam allowlist eksplisit bersama `credentials: true`.
- **NFR-SEC-03 (Error & Log Aman):** Response error produksi tidak boleh membocorkan `err.stack`, query SQL, nama kolom internal, atau kredensial. Log server tidak boleh mencetak password, JWT, atau connection string database.
- **NFR-REL-01 (Kesehatan Layanan):** `GET /api/health` mengembalikan status layanan dan mode penyimpanan aktif (`storage: "mysql" | "tmp-fallback"`). Mode `/tmp` didokumentasikan secara eksplisit hanya sebagai fallback demo non-persisten.
- **NFR-TEST-01 (Keterujian):** Seluruh aturan inti (auth, RBAC, validasi SQL, anti-duplikasi check-in, kalkulasi makro, pembacaan `metrics.json`, dan paritas inferensi RF) wajib dapat diuji otomatis menggunakan `node:test` pada database test/terisolasi.

---

## 7. Entitas Data Konseptual (MySQL 8.x)

| Tabel | Peran Utama | Integritas Kunci |
| :--- | :--- | :--- |
| `users` | Akun member & admin (`email`, `password_hash`, `role`, `member_id`, `is_active`) | `PK(id)`, `UNIQUE(email)`, `UNIQUE(member_id)` |
| `memberships` | Riwayat & status paket keanggotaan member | `PK(id)`, `FK(user_id -> users.id ON DELETE CASCADE)` |
| `profiles` | Data antropometri, tujuan kebugaran, frekuensi, pengalaman | `PK(id)`, `UNIQUE(user_id)`, `FK(user_id -> users.id ON DELETE CASCADE)` |
| `checkins` | Log presensi harian member & input kasir | `PK(id)`, `UNIQUE uq_user_date(user_id, checkin_date)`, `FK(user_id)` |
| `gym_settings` | Pengaturan operasional real-time & konten CMS (`cms_json`) | `PK(id)` (baris tunggal `id = 1`) |
| `exercises` | Master katalog gerakan latihan & panduan teknis | `PK(id)` |
| `recommendation_logs` | Riwayat output rekomendasi split & estimasi makronutrisi | `PK(id)`, `FK(user_id -> users.id ON DELETE CASCADE)` |

---

## 8. Acceptance Criteria Backend

| ID | Kriteria Penerimaan |
| :--- | :--- |
| **BE-AC-01** | Server gagal start di produksi jika `JWT_SECRET` kosong atau memakai nilai default. |
| **BE-AC-02** | Seluruh endpoint member/admin menolak request tanpa sesi valid dengan `401`. |
| **BE-AC-03** | Member biasa yang mengakses endpoint admin (`/api/memberships/all`, `PUT /api/gym-settings`, `/api/checkins/all`) ditolak dengan `403`. |
| **BE-AC-04** | Login gagal untuk email tidak terdaftar dan password salah mengembalikan `401` dengan pesan generik yang sama. |
| **BE-AC-05** | `POST /api/auth/google` menolak payload tanpa ID Token (`400`), token palsu (`401`), dan upaya login ke akun `admin` (`403`). |
| **BE-AC-06** | Member A tidak dapat membaca atau mengubah profil, membership, maupun check-in milik Member B. |
| **BE-AC-07** | Registrasi & pembuatan member baru bersifat atomik dalam transaksi MySQL (rollback bersih jika salah satu `INSERT` gagal). |
| **BE-AC-08** | Check-in kedua pada tanggal yang sama untuk `user_id` yang sama ditolak dengan `409 Conflict`. |
| **BE-AC-09** | Seluruh query MySQL menggunakan parameter `?` dari `mysql2/promise` tanpa ORM dan tanpa interpolasi variabel mentah. |
| **BE-AC-10** | `GET /api/recommendations/metrics` mengembalikan metrik asli dari `ml/reports/metrics.json` tanpa hardcode. |
| **BE-AC-11** | `POST /api/coach` memakai `GEMINI_API_KEY` hanya di server, dibatasi rate limit (`429`), dan jatuh ke fallback aman saat kunci tidak tersedia. |
| **BE-AC-12** | Respons `500` di produksi tidak pernah menyertakan `stack`, query SQL, atau detail internal. |

---

## 9. Riwayat Perubahan

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 | 30 November 2026 | Penyusunan SOT PRD khusus Backend Express.js + MySQL tanpa ORM di folder `sot_backend/`. |
| 1.1 | 28 Desember 2026 | Perbaikan keamanan atas persetujuan pemilik proyek: `BE-MEM-01` (aktivasi paket hanya lewat pembayaran terverifikasi) dan `BE-CHECK-01` (presensi hanya dengan token kasir atau QR yang dipindai kasir). |
