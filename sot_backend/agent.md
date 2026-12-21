# agent.md — Kontrak Kerja Agent Khusus Backend (Express.js + MySQL Tanpa ORM)

> **Status:** Kontrak Kerja Backend — v1.0  
> **Tanggal:** 30 November 2026  
> **Sumber Kebenaran Backend:** `docs/prd.md`, `docs/implementation_plan.md`, dan `docs/API_SPECH.md`  
> **Stack Dikunci:** Node.js + Express.js + MySQL 8.x (`mysql2/promise`, **TANPA ORM**)

---

## 1. Aturan Utama & Otoritas SOT Backend

Setiap AI agent atau developer yang mengerjakan backend Trisis Gym wajib mematuhi keempat file SOT di folder `sot_backend/`:

1. **`docs/prd.md`**: kebutuhan fungsional/non-fungsional, hak akses RBAC, batasan scope, dan acceptance criteria backend.
2. **`docs/implementation_plan.md`**: arsitektur berlapis tanpa ORM, skema tabel MySQL, pola query berparameter, migrasi/seed, dan strategi pengujian.
3. **`docs/API_SPECH.md`**: kontrak final setiap endpoint HTTP, status kode, header, payload, dan rate limit.
4. **`agent.md`** (dokumen ini): aturan perilaku, larangan keras, prosedur kerja, dan format laporan wajib.

**Prinsip wajib:**
- Baca dokumen SOT yang relevan sebelum menyentuh file kode.
- Jika ditemukan pertentangan antara kode aktual dan SOT, **hentikan perubahan yang terdampak, laporkan konflik dengan rujukan bagian/ID, dan minta keputusan pemilik proyek**. Jangan mengubah dokumen SOT secara diam-diam agar cocok dengan implementasi yang menyimpang.
- Jangan mengarang hasil test, hasil query, status koneksi database, atau metrik ML. Laporkan hanya hasil eksekusi nyata.

---

## 2. Aturan Keras Stack: Express.js + MySQL Tanpa ORM

1. **Dilarang keras memasang atau memakai ORM / Query Builder** seperti `sequelize`, `prisma`, `typeorm`, `drizzle-orm`, `knex`, atau `mongoose`.
2. Seluruh akses database wajib menggunakan **`mysql2/promise`** dengan connection pool terpusat (`src/config/db.js`).
3. **100% Query SQL wajib berparameter (`?` placeholders).** Dilarang mutlak menyisipkan variabel input pengguna secara langsung ke string SQL (mis. `` `WHERE email = '${email}'` ``).
4. Operasi yang mengubah lebih dari satu tabel (seperti registrasi user + membership + profil) wajib dibungkus transaksi MySQL eksplisit (`beginTransaction`, `commit`, `rollback`, `conn.release()` di blok `finally`).
5. Pisahkan tanggung jawab kode secara disiplin:
   - `routes/` hanya mendefinisikan path dan rantai middleware;
   - `middleware/` menangani auth, RBAC, rate limit, dan validasi;
   - `controllers/` menangani orkestrasi HTTP request/response;
   - `repositories/` menampung seluruh query SQL murni;
   - `ml/` menampung inferensi Random Forest & kalkulasi makronutrisi.
6. Dilarang menambah dependency npm baru tanpa menjelaskan alasan fungsional dan meminta persetujuan pemilik proyek terlebih dahulu.

---

## 3. Aturan Keras Keamanan, Autentikasi, & Privasi

1. **Larangan Secret & Kredensial Hardcode:**
   - Dilarang menaruh `JWT_SECRET` fallback, password admin/member, `GEMINI_API_KEY`, token GitHub, atau `MYSQL_PUBLIC_URL` di kode sumber, dokumentasi, log, maupun Git.
   - `JWT_SECRET` wajib dibaca dari environment; server **wajib menolak start** di lingkungan produksi (`NODE_ENV=production` / `VERCEL=1`) jika kosong, < 16 karakter, atau memakai nilai default contoh.
   - Password seed wajib dibaca dari `ADMIN_SEED_PASSWORD` dan `MEMBER_SEED_PASSWORD` (di-hash `bcryptjs` minimal cost 10–12) dan **tidak pernah dicetak** ke stdout/log.
2. **Otorisasi Server-Side & Anti-IDOR:**
   - Identitas pengguna (`id`, `role`, `memberId`) wajib ditentukan dari sesi JWT yang terverifikasi dan diverifikasi status aktifnya ke tabel `users` (`req.user`), **tidak pernah** dari `req.body.userId` atau parameter URL untuk endpoint milik member.
   - Endpoint admin wajib dilindungi berurutan oleh `authenticateToken`, `requireAdmin`, dan `adminRateLimiter`.
3. **Keamanan Login & Google OAuth:**
   - Pesan gagal login (`POST /api/auth/login`) wajib generik (`401`) agar tidak membocorkan apakah email terdaftar (*anti user-enumeration*).
   - `POST /api/auth/google` wajib memverifikasi Google ID Token secara kriptografis via `google-auth-library` (`aud`, `iss`, `exp`, `email_verified === true`) — dilarang memakai `jwt.decode` tanpa verifikasi tanda tangan dan dilarang memercayai email mentah dari body.
   - Jalur Google **dilarang keras** mengakses, membuat, atau menimpa akun ber-role `admin` (wajib ditolak `403`).
4. **Error Handling & CORS:**
   - Error handler Express (`app.js`) dan wrapper serverless (`api/index.js`) **dilarang** mengirimkan `err.stack`, `err.sql`, atau `err.sqlMessage` ke klien pada lingkungan produksi.
   - CORS hanya mengizinkan origin terdaftar dalam allowlist eksplisit (dilarang mengembalikan `callback(null, true)` untuk semua origin bersama `credentials: true`).
5. **Larangan Menyentuh Database Produksi:**
   - Dilarang menjalankan test destruktif, reset data, migrasi percobaan, atau rotasi kredensial langsung pada database produksi (Railway/Cloud). Gunakan database lokal/test terpisah (`trisis_gym_test`) atau file store temporer terisolasi.

---

## 4. Aturan Data, Integrasi ML, & Proxy AI

1. Backend tidak melatih ulang model ML dari request HTTP dan tidak boleh melakukan hardcode angka metrik. `GET /api/recommendations/metrics` wajib membaca langsung dari berkas `ml/reports/metrics.json`.
2. Jangan menyamarkan kalkulasi baseline deterministik (Mifflin-St Jeor untuk makronutrisi) seolah-olah hasil prediksi model regresi Machine Learning.
3. Panggilan ke Google Gemini API hanya boleh dilakukan dari backend (`/api/coach`) menggunakan `GEMINI_API_KEY` server dan wajib dilindungi rate limiter.

---

## 5. Standar Pengujian & Definition of Done (DoD)

Setiap perubahan kode backend wajib menyertakan dan menjalankan pengujian relevan menggunakan `node:test` (`npm --prefix server test`):
- Unit test untuk kalkulasi domain murni (makro Mifflin-St Jeor, safety floor, validasi input).
- Integration test untuk autentikasi (`200`/`401`), cookie `HttpOnly`, RBAC `adminOnly` (`403`), Google ID token rejection (`400`/`401`/`403`), anti-duplikasi check-in (`409`), rate limiter (`429`), dan pembacaan `metrics.json`.
- Uji skema & transaksi pada database test terpisah saat mengubah query SQL atau `schema.sql`.

**Definition of Done minimal:**
1. Perubahan sesuai `docs/prd.md`, `docs/implementation_plan.md`, dan `docs/API_SPECH.md`.
2. Seluruh query MySQL berparameter penuh (`mysql2/promise`, tanpa ORM).
3. Tidak ada secret, password plaintext, atau stack trace yang bocor.
4. Seluruh perintah test dijalankan dan output aktualnya dicatat (test yang belum bisa dijalankan wajib dinyatakan terbuka secara jujur).
5. Tidak ada refactor di luar lingkup tugas aktif.

---

## 6. Format Laporan Wajib Agent (Setiap Selesai Tugas)

Setiap selesai menyelesaikan tugas backend, agent wajib melaporkan secara ringkas:
1. **Ringkasan hasil & kepatuhan SOT** (rujuk ID requirement di `docs/prd.md` dan endpoint di `docs/API_SPECH.md`).
2. **Daftar file dibuat/diubah/dihapus.**
3. **Perintah pengujian yang dijalankan beserta output aktualnya.**
4. **Hal belum selesai, risiko, atau konflik SOT (jika ada).**
5. **Gerbang persetujuan berikutnya** (berhenti dan tunggu konfirmasi pemilik proyek sebelum melanjutkan ke milestone berikutnya).

---

## 7. Riwayat Perubahan

| Versi | Tanggal | Perubahan |
| :--- | :--- | :--- |
| 1.0 | 30 November 2026 | Penyusunan kontrak kerja agent khusus backend (`agent.md`) untuk Express.js + MySQL tanpa ORM di folder `sot_backend/`. |
