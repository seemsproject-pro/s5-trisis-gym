# Trisis Gym — Source Khusus Deployment Hostinger (`hosting-deploy`)

Repository/folder **`hosting-deploy`** ini adalah salinan khusus deployment untuk **Hostinger Premium Web Hosting (Node.js Web App + MySQL)** yang berjalan **tanpa VPS** dan **tanpa runtime Python di production**.

> **Penting:**
> - **Source asli (`main`) diperlakukan 100% READ-ONLY** dan tidak boleh dijadikan tempat refactor deployment.
> - **Python, Flask, NumPy, scikit-learn, dan joblib TIDAK dijalankan di production.** Seluruh inferensi Random Forest (100 Decision Trees) dijalankan secara native oleh Node.js menggunakan berkas model `ml/models/random_forest_split.json` yang dimuat satu kali ke memori.
> - **Jangan pernah memasukkan file `.env`, password database, JWT secret, atau API key rahasia ke repository Git.**

---

## 1. Arsitektur Production

```text
React 19 + Vite Static Build (client/dist)
                |
                v  (Same-Origin: / & /api/*)
Node.js + Express 5 Production Server (server/src/server.js)
                |
                +---- MySQL 8 Connection Pool (mysql2/promise, DB_HOST=localhost)
                |
                +---- Model Random Forest JSON di Memori (ml/models/random_forest_split.json)
```

---

## 2. Prasyarat & Environment Variables

Salin `.env.example` menjadi `.env` di server hosting (atau isi melalui panel **Environment Variables** pada Hostinger hPanel):

```env
NODE_ENV=production
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=nama_database_mysql_hostinger
DB_USER=user_database_mysql_hostinger
DB_PASSWORD=password_database_mysql_hostinger
JWT_SECRET=isi_string_acak_minimal_32_karakter
CORS_ORIGIN=https://namadomainanda.com
```

Variabel tambahan (opsional sesuai fitur):
- `ADMIN_SEED_PASSWORD` & `MEMBER_SEED_PASSWORD`: password awal saat inisialisasi tabel kosong pertama kali.
- `GOOGLE_CLIENT_ID` & `VITE_GOOGLE_CLIENT_ID`: Client ID publik Google OAuth 2.0.
- `MIDTRANS_IS_PRODUCTION`, `MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`: kunci Midtrans Snap.
- `GEMINI_API_KEYS` / `GEMINI_API_KEY`: kunci API Gemini untuk proxy `/api/coach` (bila kosong, otomatis memakai knowledge base kebugaran lokal).

---

## 3. Command Install, Build, dan Start

Jalankan perintah berikut **hanya di dalam folder `hosting-deploy/`**:

- **Install dependency root, backend, dan frontend:**
  ```bash
  npm install && npm run install:all
  ```
- **Build frontend React/Vite ke `client/dist` (sekaligus memastikan dependency terpasang):**
  ```bash
  npm run build
  ```
- **Start aplikasi Node.js production:**
  ```bash
  npm start
  ```
  *(Menjalankan `node server/src/server.js` pada `process.env.PORT`.)*

---

## 4. Setup Database MySQL

1. Buat database MySQL baru dan user MySQL di dashboard **Hostinger hPanel $\rightarrow$ Databases $\rightarrow$ Management**.
2. Set `DB_HOST=localhost`, `DB_PORT=3306`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD` pada konfigurasi environment aplikasi Node.js.
3. Saat aplikasi pertama kali dijalankan (`npm start`), modul `server/src/config/db.js` secara otomatis memverifikasi dan menginisialisasi ke-9 tabel skema (`users`, `memberships`, `profiles`, `checkins`, `revoked_tokens`, `payment_transactions`, `gym_settings`, `exercises`, `recommendation_logs`) secara idempoten. Anda juga dapat mengimpor `server/schema.sql` via phpMyAdmin bila diinginkan.

---

## 5. Struktur File Model & Modul ML Node.js

- **Berkas Model Utama:** `ml/models/random_forest_split.json` (100 pohon keputusan + parameter `StandardScaler` + parameter kalori sesi) dan `ml/reports/metrics.json`.
- **Modul Inferensi Node.js:**
  - `server/src/ml/modelLoader.js` — memuat JSON satu kali ke memori menggunakan path relatif aman.
  - `server/src/ml/preprocessing.js` — validasi input, urutan 13 fitur pra-sesi, dan scaling z-score.
  - `server/src/ml/predictor.js` — traversal pohon keputusan presisi `float32` (`Math.fround`) & voting 100 pohon.
  - `server/src/controllers/mlController.js` & `server/src/routes/ml.js` — endpoint HTTP ML.

> Catatan: Berkas `ml/api.py`, `api/ml.py`, `api/index.js`, `vercel.json`, dan `requirements.txt` dipertahankan semata-mata sebagai arsip referensi riset/deployment lama dan **bukan** runtime production Hostinger.

---

## 6. Endpoint Health Check & Pengujian Prediksi ML

- **Health Check Utama:** `GET /api/health`
- **Health Check Engine ML:** `GET /api/ml/health`
- **Metrik Evaluasi Model:** `GET /api/ml/metrics` dan `GET /api/recommendations/metrics`
- **Prediksi Langsung Random Forest:** `POST /api/ml/predict`
- **Rekomendasi Terautentikasi Member:** `GET /api/recommendations` & `POST /api/recommendations/generate`

Contoh uji prediksi dengan `curl`:

```bash
curl -X POST http://localhost:3000/api/ml/predict \
  -H "Content-Type: application/json" \
  -d '{"age":25,"weight":72,"height":174,"fatPercentage":20,"waterIntake":2.8,"restingBpm":62,"experienceLevel":"intermediate","gender":"male","workoutType":"strength"}'
```

Jalankan seluruh pengujian otomatis di dalam `hosting-deploy`:

```bash
npm test
```

Lihat panduan langkah demi langkah deployment Hostinger selengkapnya di `docs/deployment.md` dan hasil audit arsitektur di `docs/deployment-audit.md`.
