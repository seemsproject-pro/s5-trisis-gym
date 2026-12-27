# Laporan Audit Repository Sebelum Refactor Deployment (`hosting-deploy`)

> **Status Source Asli:** `READ-ONLY` (Branch `main`, Commit `c21114a3bed470455480d784f500fd3780783beb`)  
> **Lokasi Source Deployment:** Folder & Git Worktree terpisah `hosting-deploy/` (Branch `hosting-deploy`)  
> **Target Deployment:** Hostinger Premium Web Hosting (Node.js Web App + MySQL lokal `DB_HOST=localhost`, **tanpa VPS** dan **tanpa runtime Python di production**)

---

## 1. Arsitektur Project Saat Ini vs Target Production Hostinger

### A. Arsitektur Sebelum Refactor (Pola Hybrid / Vercel Serverless)
Sebelumnya, project memiliki konfigurasi ganda untuk pengembangan lokal dan deployment serverless (Vercel/Railway):
- `vercel.json` memetakan `/api/ml/(.*)` ke fungsi serverless Python `api/ml.py` (yang mengimpor Flask `ml/api.py`) dan `/api/(.*)` ke `api/index.js`.
- `server/src/controllers/recommendationController.js` memiliki percabangan opsional `PYTHON_ML_URL` untuk memanggil layanan Flask Python eksternal sebelum fallback ke model JSON lokal.
- Pada saat `isDbConnected === false`, sebagian state fallback mengandalkan `localStore.js` (termasuk salinan `/tmp/trisis_local_db.json` ketika variabel serverless terdeteksi).

### B. Arsitektur Target Production (`hosting-deploy`)
```text
Browser / Perangkat Mobile (React 19 + Vite Static Build: client/dist)
        |
        |  Same-Origin HTTP/HTTPS (/api/* & Static Assets)
        v
Aplikasi Tunggal Node.js + Express 5 (server/src/server.js)
        |
        +----> MySQL 8 Connection Pool (mysql2/promise, DB_HOST=localhost)
        |
        +----> In-Memory JSON Random Forest Engine (ml/models/random_forest_split.json + ml/reports/metrics.json)
```
Tidak ada proses Python, Flask, Gunicorn, NumPy, scikit-learn, joblib, `child_process`, ataupun microservice ML eksternal di production.

---

## 2. Entry Point Frontend & Backend

- **Entry Point Frontend:**
  - HTML Shell: `client/index.html`
  - Bootstrap React: `client/src/main.jsx`
  - Komponen Root & Router View: `client/src/App.jsx`
  - Konfigurasi Bundler: `client/vite.config.js` (output statis ke `client/dist`)
- **Entry Point Backend:**
  - HTTP Listener & Lifecycle: `server/src/server.js` (dijalankan melalui `npm start` $\rightarrow$ `node server/src/server.js`)
  - Aplikasi Express & Middleware: `server/src/app.js`
  - Wrapper Serverless Lama (tidak dipakai oleh runtime Hostinger): `api/index.js`, `api/ml.py`, `vercel.json`

---

## 3. Daftar Lengkap Route API Express

| Grup Route | Method & Path | Fungsi Utama | Proteksi |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | Pemeriksaan status server Node.js, pemuatan model JSON, dan koneksi MySQL | Publik (tanpa membocorkan secret/path) |
| **ML Engine** | `GET /api/ml/health`, `GET /api/ml/metrics`, `POST /api/ml/predict` | Health check engine ML Node.js, pembacaan metrik evaluasi nyata, dan inferensi langsung Random Forest 100 pohon dari model JSON | Publik + validasi ketat payload |
| **Auth** | `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/google`, `GET /api/auth/me`, `POST /api/auth/logout` | Autentikasi akun member/admin, verifikasi Google ID Token, sesi JWT `HttpOnly` cookie, revokasi logout | Rate limit brute-force + JWT |
| **Profile** | `GET /api/profile`, `PUT /api/profile` | Pembacaan & pembaruan Profil Umum dan Profil Kebugaran member | `authenticateToken` |
| **Check-ins** | `GET /api/checkins/token`, `GET /api/checkins/booth-token`, `POST /api/checkins`, `GET /api/checkins/my`, `POST /api/checkins/reset-today`, `GET /api/checkins/all`, `POST /api/checkins/admin`, `POST /api/checkins/admin-scan`, `DELETE /api/checkins/admin/:id` | Token QR dinamis HMAC 60 detik, scan kamera QR kasir ke MySQL, presensi manual kasir, riwayat kehadiran | `authenticateToken` & `requireAdmin` + `adminRateLimiter` |
| **Gym Settings** | `GET /api/gym-settings`, `PUT /api/gym-settings` | Pengaturan operasional live, okupansi, siaran pengumuman, harga 3 paket, dan CMS beranda/portal | `GET` publik, `PUT` `requireAdmin` |
| **Memberships** | `GET /api/memberships/my`, `POST /api/memberships/activate`, `GET /api/memberships/all`, `POST /api/memberships`, `PUT /api/memberships/:id`, `DELETE /api/memberships/:id` | Status paket member, aktivasi paket, dan CRUD manajemen member oleh admin | `authenticateToken` & `requireAdmin` |
| **Payments** | `GET /api/payments/midtrans/config`, `POST /api/payments/midtrans/create-transaction`, `POST /api/payments/midtrans/verify`, `POST /api/payments/midtrans/notification`, `GET /api/payments/my` | Pembuatan transaksi Midtrans Snap, verifikasi status server-to-server, dan webhook SHA-512 | JWT / Signature SHA-512 |
| **Recommendations** | `GET /api/recommendations`, `POST /api/recommendations/generate`, `GET /api/recommendations/metrics`, `GET /api/recommendations/ml-health` | Rekomendasi Workout Split Random Forest + kalkulasi Makronutrisi Mifflin-St Jeor + pencatatan log MySQL | JWT + `recommendationRateLimiter` |
| **Coach AI** | `POST /api/coach` | Konsultasi kebugaran & nutrisi via proxy server (dengan fallback knowledge base lokal) | `authenticateToken` |

---

## 4. Spesifikasi Teknis Machine Learning & Model JSON

### A. Berkas Model & Evaluasi JSON
1. `ml/models/random_forest_split.json` (salinan identik di `server/src/ml/random_forest_split.json`):
   - Berisi 100 struktur pohon keputusan hasil ekspor `RandomForestClassifier` (`n_estimators = 100`, `criterion = "entropy"`, `max_depth = 5`, `class_weight = "balanced"`).
   - Setiap pohon memuat array `left`, `right`, `feature`, `threshold`, dan `values` (distribusi bobot sampel daun untuk 3 kelas), ditambah parameter `scaler` (`mean` & `scale` untuk 8 fitur numerik pertama) serta koefisien model kalori sesi (`session_calorie_model`).
2. `ml/reports/metrics.json` (salinan identik di `server/src/ml/metrics.json`):
   - Memuat metrik evaluasi holdout test set (`n = 195`, akurasi `72.31%`, balanced accuracy `79.29%`, macro F1 `0.7047`, confusion matrix, feature importances) serta benchmark empiris 973 sampel dataset Kaggle.

### B. Urutan 13 Fitur Input Pra-Sesi (Wajib Dipertahankan Persis)
| Indeks | Nama Fitur | Tipe / Satuan | Normalisasi `StandardScaler` |
| :---: | :--- | :--- | :---: |
| `0` | `Age` | Numerik (tahun) | Ya (`(x - mean[0]) / scale[0]`) |
| `1` | `Weight (kg)` | Numerik (kg) | Ya (`(x - mean[1]) / scale[1]`) |
| `2` | `Height (m)` | Numerik (meter; bila input `> 3.0` otomatis dibagi `100`) | Ya (`(x - mean[2]) / scale[2]`) |
| `3` | `BMI` | Numerik (`weight / height_m^2`, dibulatkan 2 desimal) | Ya (`(x - mean[3]) / scale[3]`) |
| `4` | `Fat_Percentage` | Numerik (`%`; bila kosong diestimasi rumus Deurenberg) | Ya (`(x - mean[4]) / scale[4]`) |
| `5` | `Water_Intake (liters)` | Numerik (liter/hari; default `weight * 0.035` dibatasi `1.5–4.0`) | Ya (`(x - mean[5]) / scale[5]`) |
| `6` | `Resting_BPM` | Numerik (bpm; default `64`) | Ya (`(x - mean[6]) / scale[6]`) |
| `7` | `Experience_Level` | Numerik ordinal (`1.0` Pemula, `2.0` Menengah, `3.0` Lanjutan) | Ya (`(x - mean[7]) / scale[7]`) |
| `8` | `Gender_Is_Male` | Biner (`1.0` pria, `0.0` wanita) | Tidak (tetap `0.0` / `1.0`) |
| `9` | `Workout_Type_Cardio` | One-Hot (`1.0` atau `0.0`) | Tidak |
| `10` | `Workout_Type_HIIT` | One-Hot (`1.0` atau `0.0`) | Tidak |
| `11` | `Workout_Type_Strength` | One-Hot (`1.0` atau `0.0`) | Tidak |
| `12` | `Workout_Type_Yoga` | One-Hot (`1.0` atau `0.0`) | Tidak |

### C. Aturan Traversal Pohon & Voting Ensemble
- Pada setiap node non-daun (`left[node] !== -1`), perbandingan wajib menggunakan presisi `float32` (`Math.fround(scaledX[featIdx]) <= threshold[node]`) agar 100% identik dengan `np.float32` di Cython `scikit-learn` dan `ml/api.py`.
- Daun menghasilkan vektor probabilitas kelas `leaf_vals / sum(leaf_vals)` untuk `["Full Body", "Upper / Lower", "Push / Pull / Legs"]`.
- Probabilitas akhir adalah rata-rata aritmetika probabilitas dari ke-100 pohon (`soft voting` seperti `RandomForestClassifier.predict_proba`), sedangkan `tree_votes` menghitung suara mayoritas per pohon (`hard votes`).

### D. Struktur Request & Response ML
- **`POST /api/ml/predict`**:
  - Request JSON: `{ age, weight, height, bmi?, fatPercentage?, waterIntake?, restingBpm?, experienceLevel, gender, workoutType }`
  - Response JSON: `{ success: true, recommended_split, algorithm, engine_mode: "node_json_rf_ensemble", confidence, probabilities, probabilities_pct, tree_votes, features_used }`
- **`GET /api/recommendations` & `POST /api/recommendations/generate`**:
  - Mengambil profil member dari MySQL berdasarkan sesi JWT dan mengembalikan `{ success: true, data: { timestamp, modelInfo, workoutSplit, macroEstimates, mlEngine } }`.

---

## 5. Dependency & Konfigurasi Database

- **Dependency Python (Offline Research Only — Tidak Dipakai di Production):** `flask`, `gunicorn`, `numpy`, `scikit-learn`, `joblib` pada `requirements.txt` tidak dijalankan dan tidak dibutuhkan oleh Hostinger Node.js Web App.
- **Dependency Frontend (`client/package.json`):** `react`, `react-dom`, `lucide-react`, `qrcode`, `jsqr`, `vite`, `tailwindcss`, `@vitejs/plugin-react`.
- **Dependency Backend (`package.json` & `server/package.json`):** `express`, `mysql2`, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`, `google-auth-library`.
- **Konfigurasi MySQL (`server/src/config/db.js`):** Menggunakan `mysql2/promise` connection pool (`connectionLimit: 10`), query berparameter `?`, transaksi atomik `withTransaction()`, dan `DB_HOST=localhost` untuk MySQL pada hosting yang sama.

---

## 6. Rencana Refactor pada `hosting-deploy` & Risiko Kompatibilitas

### File yang Dibuat / Direfactor Khusus di `hosting-deploy/`:
1. **Modularisasi ML Node.js:**
   - `server/src/ml/modelLoader.js` (pemuatan tunggal di memori dengan path relatif aman)
   - `server/src/ml/preprocessing.js` (validasi ketat input ML, konversi tipe, penanganan kosong/out-of-range, dan `StandardScaler`)
   - `server/src/ml/predictor.js` (traversal pohon keputusan `float32` & agregasi Random Forest 100 pohon)
   - `server/src/controllers/mlController.js` & `server/src/routes/ml.js` (`GET /api/ml/health`, `GET /api/ml/metrics`, `POST /api/ml/predict`)
   - Pembaruan `server/src/ml/randomForestModel.js` & `server/src/controllers/recommendationController.js` agar 100% memakai modul Node.js tanpa pemanggilan HTTP ke Python (`PYTHON_ML_URL` dihapus dari alur runtime).
2. **Hardening Server Production Hostinger:**
   - `server/src/app.js`: mount `/api/ml`, perbarui `GET /api/health` (melaporkan status Node.js, status model JSON, dan status koneksi MySQL tanpa bocoran path/credential), dukung `CORS_ORIGIN`, hapus origin Vercel lama yang di-hardcode, dan pastikan tidak melayani file model mentah ke publik.
   - `server/src/server.js`: bind port dari `process.env.PORT` (`0.0.0.0`) + *graceful shutdown* (`SIGTERM` & `SIGINT`) yang menutup HTTP server dan pool MySQL dengan bersih.
   - `server/src/config/localStore.js`: matikan penulisan ke `/tmp` pada `NODE_ENV=production`.
   - `client/src/services/apiService.js`: pastikan bundle production selalu memakai URL relatif `/api`.
   - Dokumentasi & konfigurasi: `.env.example`, `server/.env.example`, `README.md`, dan `docs/deployment.md`.

### Risiko Kompatibilitas & Mitigasi:
- **Risiko 1 — Perbedaan pembulatan floating-point antara Python vs JavaScript:** Dimitigasi dengan `Math.fround()` saat membandingkan nilai fitur terstandarisasi dengan threshold pohon, diverifikasi menggunakan suite pengujian paritas terhadap seluruh kelas target.
- **Risiko 2 — Refresh halaman SPA (`/login`, `/admin`, `/profil`) menghasilkan 404 di hosting:** Dimitigasi oleh fallback SPA `app.get(/^(?!\/api).*/, ...)` di Express yang menyajikan `client/dist/index.html`.
- **Risiko 3 — Koneksi MySQL terputus atau server di-restart oleh panel Hostinger:** Dimitigasi oleh `mysql2` connection pooling (`waitForConnections: true`) serta handler `SIGTERM`/`SIGINT`.
