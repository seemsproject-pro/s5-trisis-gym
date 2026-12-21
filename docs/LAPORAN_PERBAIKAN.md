# Laporan Perbaikan Menyeluruh — Trisis Gym Member & Admin App (`T1`–`T9`)

> **Tanggal:** 1 Desember 2026  
> **Lingkup:** Pelaksanaan berurutan `T1` s.d. `T9` + Integrasi Live Full-Stack (`React Vite` ↔ `Express 5` ↔ `MySQL 8.0.30 Laragon` tanpa ORM)  
> **Format:** Mengacu pada `AGENTS.md` Bagian 13 (Format Laporan Agent)

---

## 1. Fase / Milestone Aktif dan Otorisasi

- **Diizinkan dan dikerjakan:**
  - `T1`: Audit menyeluruh kode, ML, database, dan dokumen proyek (read-only).
  - `T2`: Perbaikan keamanan prioritas tinggi (strict `JWT_SECRET`, verifikasi kriptografis Google ID Token via `google-auth-library`, sesi cookie `HttpOnly`, proxy server-side Gemini `/api/coach`, penghapusan password/secret hardcode, rate limiting & lockout, CORS allowlist, dan penyembunyian stack trace produksi).
  - `T3`: Token presensi dinamis **HMAC-SHA256 60 detik** (`GET /api/checkins/token`, `GET /api/checkins/booth-token`, validasi wajib pada `POST /api/checkins`), label jujur `SIMULASI PRESENSI`, dan label kartu member `DEMO — BUKAN KARTU KEANGGOTAAN RESMI`.
  - `T4`: Kejujuran evaluasi ML (*Majority Class Baseline* `57.95%` vs RF `64.62%`, peringatan kelemahan kelas `Upper / Lower` Recall `9.84%` / F1 `14.81%`, disclaimer label proxy & non-klinis), penyatuan kalkulator biometrik/makro (`macroCalculator.js`), serta presisi ekspor JSON 100% setara scikit-learn `.pkl`.
  - `T5`: Penguatan backend Express 5 + MySQL `mysql2/promise` tanpa ORM: helper transaksi `withTransaction()`, migrasi otomatis 7 tabel penuh termasuk kolom fisiologis `profiles`, auto-seed 8 gerakan `exercises`, logging `recommendation_logs`, validasi server ketat pada `PUT /api/profile`, dan pengaman `DELETE` khusus `role = 'member'`.
  - `T6`: Sinkronisasi dokumen SOT (`AGENTS.md` v1.3, `docs/PRD.md` v1.2, `docs/IMPLEMENTATION_PLAN.md` v1.2, `sot_backend/docs/API_SPECH.md` v1.1), `ml/NOTES.md`, `DOKUMENTASI_LENGKAP_SISTEM_UNTUK_CLAUDE.md`, `LAPORAN_UTS_PEMROGRAMAN_WEB_3.md`, `NASKAH_VIDEO_DEMO_UTS.md`, dan `MATERI_PRESENTASI_UTS.md`.
  - `T7`: Perbaikan `Tracker_Proyek_Semester_5_Trisis_Gym.xlsx` (perbaikan tipe sel `G14`, rumus `C10` & `AVERAGE(G10:G20)`, penambahan Modul 11, tanggal faktual dari `git log`, progres berbasis bukti tanpa klaim `100%` palsu, keterangan faktual per modul, serta pembaruan `Timeline Gantt`) dan penyelarasan Slide 7 `MATERI_PRESENTASI_UTS.md`.
  - `T8`: Pembuatan dan eksekusi suite uji otomatis `node:test` (`18/18` lulus).
  - `T9` + Integrasi Live: Verifikasi build, lint, pemindaian secret, restart server lokal, dan pengujian end-to-end live ke Laragon MySQL `8.0.30`.
- **Tidak dimulai (menunggu keputusan/persetujuan lanjutan):**
  - Redeploy ke Vercel produksi (menunggu pemilik proyek mengisi `JWT_SECRET` acak 32+ byte dan merotasi password akun seed pada environment produksi Vercel).
  - Build APK Android Capacitor (Phase 6D — di luar milestone saat ini).
  - Perubahan terhadap database Railway produksi (tidak disentuh sama sekali).

---

## 2. Daftar Perubahan File

### Backend (`server/` & `api/`)
- **Dibuat:**
  - `server/src/config/security.js` — validasi `JWT_SECRET`, cookie `HttpOnly` (`trisis_session`), env seed password, Google Client ID, dan token presensi dinamis HMAC-SHA256 60 detik (`generateCheckInToken`, `verifyCheckInToken`).
  - `server/src/middleware/rateLimitMiddleware.js` — pembatas laju request (auth + lockout, recommendations, coach, admin).
  - `server/src/controllers/coachController.js` & `server/src/routes/coachRoutes.js` — proxy server-side Gemini AI (`/api/coach`, `/api/coach/status`).
  - `server/src/ml/macroCalculator.js` — modul terpadu BMI, rentang normal WHO, Broca, BMR Mifflin-St Jeor, TDEE dinamis (`daysPerWeek`), dan safety floor (`1400`/`1200` kkal).
  - `server/test/helpers/httpTestClient.js`, `server/test/auth-rbac.test.js`, `server/test/checkin-profile.test.js`, `server/test/macro-biometric.test.js`, `server/test/ml-parity.test.js`, `server/test/memberships-admin-lifecycle.test.js`, `server/test/client-server-parity.test.js`, `server/test/mysql-live.verify.mjs`.
- **Diubah:**
  - `.gitignore` (melindungi `server/.env`, `client/.env`, `connect-railway-db.bat`, `deploy-ngrok.bat`).
  - `server/src/app.js`, `server/src/server.js`, `api/index.js`, `vercel.json`, `.vercelignore`, `package.json`, `server/package.json` (menambahkan script `test:mysql`).
  - `server/src/config/db.js`, `server/src/config/localStore.js` (proteksi hapus admin & partial update aman), `server/src/scripts/initDb.js`, `server/schema.sql` (`VARCHAR(64)` & tipe kolom selaras `db.js`).
  - `server/src/middleware/authMiddleware.js`.
  - `server/src/controllers/authController.js`, `checkinController.js`, `membershipController.js` (`403 CANNOT_DELETE_ADMIN`, `404`, `409`, `COALESCE` partial update, status jujur `Belum Aktif`), `gymSettingsController.js` (merge otoritatif dari MySQL), `profileController.js`, `recommendationController.js`.
  - `server/src/routes/authRoutes.js`, `checkinRoutes.js`, `membershipRoutes.js`, `recommendationRoutes.js`, `gymSettingsRoutes.js`.
  - `server/src/ml/randomForestModel.js`, `server/src/ml/metrics.json`, `server/src/ml/random_forest_split.json`.
  - `.env.example`, `server/.env.example`.

### Frontend (`client/`)
- **Dihapus:**
  - `client/src/components/GeminiApiKeyModal.jsx` (penghapusan penyimpanan API key Gemini di browser).
- **Diubah:**
  - `client/src/App.jsx` (perbaikan urutan inisialisasi hook, penghapusan request 401 tamu di `/`, lazy code-splitting 8 view), `client/vite.config.js` (Rolldown `codeSplitting` vendor & data ML), `client/src/services/apiService.js` (lazy import `randomForestClient`), `client/src/services/geminiService.js`, `client/src/services/mockData.js`, `client/src/services/randomForestClient.js` (`with { type: 'json' }` & `Math.fround`), `client/src/utils/googleAuth.js`.
  - `client/src/features/auth/LoginView.jsx`, `AdminLoginView.jsx`.
  - `client/src/features/profile/ProfileView.jsx` (estimasi fisiologis ML read-only berbasis sistem + sinkronisasi prop tanpa cascading effect).
  - `client/src/features/recommendations/RecommendationsView.jsx` (perbandingan *Majority Baseline*, peringatan kelas `Upper / Lower`, disclaimer proxy/non-klinis).
  - `client/src/features/admin/AdminDashboardView.jsx` (tampilan token booth kasir HMAC 60 detik), `client/src/features/dashboard/DashboardView.jsx`, `client/src/features/landing/GymLandingView.jsx`.
  - `client/src/components/CheckInModal.jsx`, `MemberCardModal.jsx`, `MidtransPaymentModal.jsx` (label jujur `DEMO — BUKAN TRANSAKSI NYATA`), `Motion.jsx`, `Header.jsx` (optimasi sentuh & layout `320px`), `GeminiCoachModal.jsx`, `RegisterMemberModal.jsx`, `GoogleCloudConfigModal.jsx`.
  - `client/src/data/metrics.json`, `client/src/data/random_forest_split.json`.

### Machine Learning (`ml/`)
- **Diubah:**
  - `ml/train.py` (penambahan `majority_class_baseline`, `label_derivation`, serta ekspor presisi penuh IEEE-754 ke JSON agar paritas JS vs `.pkl` eksak; tanpa mengubah hyperparameter, fitur, atau label).
  - `ml/reports/metrics.json`, `ml/models/random_forest_split.json`, `ml/models/random_forest_split.pkl`.
  - `ml/NOTES.md`.

### Dokumentasi, SOT & Tracker
- **Dibuat:**
  - `docs/LAPORAN_PERBAIKAN.md` (dokumen ini).
  - `sot_backend/docs/prd.md`, `sot_backend/docs/implementation_plan.md`, `sot_backend/docs/API_SPECH.md` (v1.1), `sot_backend/agent.md`.
- **Diubah:**
  - `AGENTS.md` (v1.3), `docs/PRD.md` (v1.2), `docs/IMPLEMENTATION_PLAN.md` (v1.2).
  - `DOKUMENTASI_LENGKAP_SISTEM_UNTUK_CLAUDE.md`, `LAPORAN_UTS_PEMROGRAMAN_WEB_3.md`, `NASKAH_VIDEO_DEMO_UTS.md`, `MATERI_PRESENTASI_UTS.md`.
  - `Tracker_Proyek_Semester_5_Trisis_Gym.xlsx`.

---

## 3. Validasi dan Hasil Aktual

| No | Pemeriksaan / Perintah | Hasil Aktual |
| :-: | :--- | :--- |
| 1 | `C:\Users\user\anaconda3\python.exe ml\train.py` | **Exit 0.** Accuracy `0.6462` (`64.6%`), Balanced Accuracy `0.6582`, Macro F1 `0.5450`, Weighted F1 `0.5831`, CM `[[99,14,0],[36,6,19],[0,0,21]]`. Majority Baseline (`Full Body`): Accuracy `0.5795` (`+0.0667` gain), Macro F1 `0.2446` (`+0.3004` gain). |
| 2 | `npm.cmd --prefix server test` | **Exit 0 — 24/24 tests PASS (0 fail, 4.81s):** `auth-rbac` (7), `checkin-profile` (4), `macro-biometric` (5), `memberships-admin-lifecycle` (4), `ml-parity` (2, paritas JS vs Python `.pkl`), `client-server-parity` (2, paritas penuh Client vs Server untuk Split & Makro). |
| 3 | `npm.cmd --prefix server run test:mysql` | **Exit 0 — 3/3 tests PASS (0 fail, 0.76s):** verifikasi live MySQL 8.0.30 Laragon (7 tabel + 4 kolom fisiologis ML + 8 gerakan `exercises`, rollback atomik `withTransaction()`, `UNIQUE(user_id, checkin_date)` `ER_DUP_ENTRY`, dan `ON DELETE CASCADE`). |
| 4 | `npm.cmd --prefix client run build` | **Exit 0 — 0 errors, 0 chunk warnings.** `1938 modules transformed`, built in `2.65s`; chunk entry utama turun dari `1,046.51 kB` menjadi **`124.17 kB`** (`29.85 kB` gzip) dengan lazy routes + `vendor-react` + `ml-forest-data`. |
| 5 | `npm.cmd --prefix client run lint` | **Exit 0 — 0 errors, 0 warnings** pada 32 file (`oxlint` dalam `187ms`, dibersihkan penuh dari sebelumnya 84 warnings). |
| 6 | Pemindaian secret `git grep` & `git ls-files` | **Bersih.** 0 file `.env` terlacak git; 0 password hardcode (`admin123`, `member123`, `trisis123`), 0 `AIzaSy`, 0 private key, 0 token statis `TRISIS-CHECKIN-BOOTH` di kode produksi; file `.bat` lokal sudah dilindungi di `.gitignore`. |
| 7 | Uji Live Full-Stack (`FE :5173` → `BE :5000` → `Laragon MySQL 8.0.30 :3306`) | **PASS.** `/api/health` -> `storage: "mysql", database: "mysql_connected"`; 7 tabel MySQL aktif (`users: 6`, `memberships: 5`, `profiles: 5` + 4 kolom ML, `checkins: 2`, `gym_settings: 1`, `exercises: 8`, `recommendation_logs`), serta alur penuh `register (201)` → `PUT /profile (200)` → `HMAC token (200)` → `check-in (201)` → `duplikat (409)` → `recommendation (200)` → `logout (200)` + cleanup terverifikasi langsung di MySQL. |
| 8 | Verifikasi `Tracker_Proyek_Semester_5_Trisis_Gym.xlsx` | **Exit 0.** 11 modul dengan tanggal aktual `2026-11-02` s.d. `2026-12-01`, `G14` numerik `0.85`, rata-rata `AVERAGE(G10:G20)` = **84,1%** (0 Selesai, 10 Proses, 1 Revisi), `Timeline Gantt` 11 baris dengan aturan sorotan tanggal. |

---

## 4. Kepatuhan SOT

- Seluruh perubahan mematuhi `AGENTS.md` (v1.3), `docs/PRD.md` (v1.2), `docs/UI-GUIDELINE.md`, `docs/IMPLEMENTATION_PLAN.md` (v1.2), dan `sot_backend/docs/API_SPECH.md` (v1.1).
- Stack terkunci tetap dipertahankan: React + Vite + Tailwind CSS, Node.js + Express 5, MySQL (`mysql2/promise` tanpa ORM), Python + scikit-learn.
- Nama dosen pengampu tetap dijaga terpisah sesuai konteks mata kuliah (`Muhammad Akbar Firdaus, S.Kom` pada dokumen UTS Pemrograman Web 3; `Suhendra Anjar Dinata, S.Kom., M.Kom.` pada materi presentasi Proyek Semester 5).
- Tidak ada angka metrik ML yang di-hardcode; seluruh angka UI dan API dibaca langsung dari `ml/reports/metrics.json`.

---

## 5. Risiko, Keterbatasan, dan Hal yang Belum Dapat Diverifikasi

1. **Pengujian visual browser otomatis (`320px / 360px / 390px`) belum dapat dijalankan otomatis** karena lingkungan Chrome DevTools remote debugging lokal mengembalikan `ENOENT DevToolsActivePort`. Uji responsif visual pada perangkat/DevTools manual tetap perlu dilakukan langsung di browser.
2. **Performa ML pada kelas `Upper / Lower` masih rendah** (`Recall 9.84%`, `F1 14.81%`, akurasi total `64.62%` vs majority baseline `57.95%`) dan label `Workout_Split` masih merupakan proxy dari dataset Kaggle (`Workout_Frequency`), bukan data kurasi pelatih Trisis Gym.
3. **Environment produksi Vercel belum di-redeploy** setelah perbaikan `T2`–`T5`. Sebelum deploy ulang, pemilik proyek wajib menyetel `JWT_SECRET` acak minimal 32 karakter dan merotasi password seed/admin di Vercel Environment Variables.
4. **Database cloud Railway trial sebelumnya kedaluwarsa**; saat ini database MySQL `8.0.30` aktif penuh di lokal (Laragon). Untuk deploy cloud persisten, dibutuhkan instance MySQL cloud aktif (mis. Railway berbayar/Aiven/TiDB Cloud/PlanetScale) karena mode `tmp-fallback` di serverless tidak persisten.
5. **File utilitas lokal (`connect-railway-db.bat`, `deploy-ngrok.bat`)** telah dimasukkan ke `.gitignore` agar tidak ikut ter-commit ke GitHub.
6. **Wrapper APK Android Capacitor (Phase 6D)** belum dibangun.

---

## 6. Gerbang Berikutnya (Menunggu Keputusan Pemilik Proyek)

1. **Verifikasi manual di browser lokal (`http://localhost:5173`)**: uji login member/admin, profil read-only ML, simulasi presensi token HMAC 60 detik, rekomendasi + peringatan kelas `Upper / Lower`, dan panel admin.
2. **Keputusan Git Commit & Redeploy Produksi**: beri persetujuan jika ingin melakukan commit perubahan (dengan mengecualikan file `.bat`/`.env`) dan menyetel `JWT_SECRET` + MySQL cloud untuk deploy ulang Vercel.
3. **Keputusan Phase 6D (Capacitor Android)** dan pengumpulan data empiris Trisis Gym untuk iterasi ML berikutnya.

---

## 7. Pembaruan Finalisasi QA, Regresi Defect & Kebersihan Repositori (`8–21 Desember 2026`)

### 7.1 Perbaikan Defect Pasca-Pengujian Black-Box (`BUG-01` & `BUG-02`)
- **`BUG-01` (`TC-70`, Major — FIXED & VERIFIED):** Memperbaiki `updateMember()` cabang MySQL pada `server/src/controllers/membershipController.js` untuk memvalidasi keberadaan baris `users` terlebih dahulu (`SELECT id, role FROM users WHERE id = ? LIMIT 1`), sehingga ID fiktif kini ditolak `HTTP 404 Not Found` dan akun `admin` dilindungi `HTTP 403 CANNOT_UPDATE_ADMIN`.
- **`BUG-02` (`TC-16`, Minor — FIXED & VERIFIED):** Memperbaiki `activateMembership()` pada `server/src/controllers/membershipController.js` untuk memvalidasi `planId` terhadap whitelist `ACTIVATE_PLAN_CATALOG` (`per_visit`, `harian`, `bulanan`, `reguler`, `monthly`, `tahunan`, `annual`), sehingga `planId` fiktif ditolak `HTTP 400 INVALID_PLAN_ID`.
- Menambahkan uji regresi permanen pada `server/test/memberships-admin-lifecycle.test.js` dan `server/test/mysql-live.verify.mjs` (`test #4`).

### 7.2 Rekap Pengujian Black-Box 89 Test Case & 86 Bukti Screenshot (`8–15 Desember 2026`)
- **Workbook Final:** `Pengujian_Fungsional_BlackBox_Trisis_Gym.xlsx` (`3` sheet: `Ringkasan Pengujian` + 2 grafik, `Daftar Test Case` `TC-01`–`TC-89`, dan `Defect & Regression Test`).
- **Hasil Eksekusi Nyata:** **86 / 89 PASS** (`0 FAIL`, `3 BELUM DIUJI`: `TC-11` popup Google OAuth riil, `TC-88` redeploy cloud Vercel + MySQL persisten, `TC-89` build APK Android Capacitor) — kelulusan `96,6%` total / `100,0%` dari skenario yang dieksekusi.
- **Bukti Visual & Eksekusi (`docs/screenshots_qa/`):** **86 berkas PNG nyata** (`50` screenshot UI live Headless Chrome 157 termasuk responsivitas `390px`/`360px`/`320px` bebas overflow + `36` bukti eksekusi API/BVA 6 titik/MySQL/test runner) telah disematkan pada kolom `Gambar` (`C5:C91`), sedangkan 3 baris `BELUM DIUJI` dibiarkan berlabel jujur `(Belum Diuji)`.

### 7.3 Verifikasi Final & Kebersihan Repositori (`21 Desember 2026`)
- `npm.cmd --prefix server test`: **25/25 PASS** (`0 fail`, `7,76s`).
- `npm.cmd --prefix client run lint` (`oxlint`): **0 warnings, 0 errors** pada `32` berkas (`257ms`).
- `npm.cmd --prefix client run build` (`vite build`): **Exit 0** (`3,53s`), entry chunk `101,70 kB` (`25,49 kB` gzip), `0` chunk warnings.
- Konsistensi 3 berkas `metrics.json` (`ml/reports/`, `server/src/ml/`, `client/src/data/`): **identik byte-per-byte** (SHA-256 `7AE6B2C8...12C7047B`).
- Kebersihan data & `.gitignore`: menambahkan pola `~$*` (lock file Microsoft Office) ke `.gitignore` dan membersihkan `server/data/local_db.json` dari token JWT `revoked_tokens` serta akun uji personal sehingga hanya menyisakan 2 akun seed sintetis (`usr_admin_001` & `usr_m_089`) dan default CMS.
- **Catatan jujur `test:mysql` (`21 Desember 2026`):** Saat verifikasi ulang hari ini, Laragon MySQL lokal sedang tidak menyala (`ECONNREFUSED`), sehingga `test:mysql` belum dapat dieksekusi ulang pada sesi ini (eksekusi live terakhir pada `8 & 15 Desember 2026` lulus **4/4 PASS** termasuk uji regresi `BUG-01` & `BUG-02`).
- **Gerbang yang tetap terbuka (tidak diklaim selesai):** `TC-11` (uji popup Google OAuth akun pribadi non-headless), `TC-88` (setup MySQL cloud aktif + `JWT_SECRET` acak produksi + redeploy Vercel), dan `TC-89` (Phase 6D wrapper APK Android Capacitor).
