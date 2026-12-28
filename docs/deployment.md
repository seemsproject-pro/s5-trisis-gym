# Panduan Deployment — Hostinger Premium Web Hosting (Tanpa VPS & Tanpa Python)

Dokumen ini menjelaskan langkah lengkap men-deploy aplikasi **Trisis Gym** dari source khusus **`hosting-deploy`** ke **Hostinger Premium Web Hosting (Node.js Web App + MySQL)**.

---

## 1. Prinsip Utama Deployment

1. **Gunakan hanya source `hosting-deploy`** (folder `hosting-deploy/` atau branch `hosting-deploy`). Jangan pernah melakukan refactor atau deploy langsung dari folder source asli (`main`).
2. **Tanpa VPS & Tanpa Python di Production:** Aplikasi berjalan sebagai satu proses Node.js Express (`server/src/server.js`) yang melayani sekaligus:
   - File statis hasil build React/Vite (`client/dist`) dan fallback SPA routing;
   - Seluruh REST API (`/api/*`) dan koneksi MySQL (`mysql2/promise` pool);
   - Mesin prediksi Random Forest 100 pohon dari `ml/models/random_forest_split.json` yang dimuat satu kali di memori Node.js.
3. **Keamanan Credential:** Jangan pernah menulis password database, `JWT_SECRET`, `MIDTRANS_SERVER_KEY`, atau `GEMINI_API_KEY` ke dalam file yang di-commit ke Git.

---

## 2. Struktur File Penting di `hosting-deploy`

```text
hosting-deploy/
├── package.json                       # Script utama Hostinger: "build" & "start"
├── .env.example                       # Contoh variabel environment non-rahasia
├── client/                            # Source React 19 + Vite + Tailwind CSS
│   └── dist/                          # Output statis hasil "npm run build"
├── ml/
│   ├── models/random_forest_split.json # Artefak 100 pohon Random Forest (dibaca Node.js)
│   └── reports/metrics.json            # Artefak metrik evaluasi nyata Kaggle (dibaca Node.js)
└── server/
    ├── schema.sql                     # Skema MySQL 8 (opsional impor manual phpMyAdmin)
    └── src/
        ├── server.js                  # Entry point production (process.env.PORT + SIGTERM/SIGINT)
        ├── app.js                     # Express app, security headers, CORS, static SPA, /api/*
        ├── config/db.js               # Pool MySQL (DB_HOST=localhost) + auto-init skema
        ├── ml/
        │   ├── modelLoader.js         # Loader satu kali model JSON ke memori
        │   ├── preprocessing.js       # Validasi input, 13 fitur pra-sesi & StandardScaler
        │   ├── predictor.js           # Traversal pohon float32 & voting ensemble
        │   └── randomForestModel.js   # Integrasi jadwal latihan & nutrisi Mifflin-St Jeor
        ├── controllers/mlController.js
        └── routes/ml.js               # /api/ml/health, /api/ml/metrics, /api/ml/predict
```

> **Catatan Konfigurasi Lama:** File `vercel.json`, `api/index.js`, `api/ml.py`, `ml/api.py`, dan `requirements.txt` bukan bagian dari runtime Hostinger dan tidak dieksekusi oleh Node.js.

---

## 3. Langkah Setup Database MySQL di Hostinger

1. Masuk ke **Hostinger hPanel $\rightarrow$ Websites $\rightarrow$ Databases $\rightarrow$ Management**.
2. Buat database MySQL baru beserta username dan password yang kuat.
3. Catat nilai berikut untuk dimasukkan ke Environment Variables:
   - `DB_HOST=localhost` *(wajib `localhost` karena aplikasi Node.js dan MySQL berjalan di hosting yang sama)*
   - `DB_PORT=3306`
   - `DB_NAME=<nama_database_hostinger>`
   - `DB_USER=<user_database_hostinger>`
   - `DB_PASSWORD=<password_database_hostinger>`
4. Tabel-tabel MySQL akan dibuat otomatis pada saat server Node.js pertama kali start, atau dapat diimpor lebih dulu melalui **phpMyAdmin** menggunakan berkas `server/schema.sql`.

---

## 4. Konfigurasi Node.js Web App di Hostinger hPanel

Pada panel deployment Node.js Hostinger, gunakan parameter berikut:

| Pengaturan | Nilai |
| :--- | :--- |
| **Source Folder / Branch** | `hosting-deploy` |
| **Node.js Version** | `20.x` atau `22.x` LTS |
| **Install Command** | `npm install && npm run install:all` |
| **Build Command** | `npm run build` |
| **Start Command** | `npm start` *(atau Entry File: `server/src/server.js`)* |
| **Application Port** | Mengikuti `process.env.PORT` dari Hostinger (default `3000`) |

### Daftar Environment Variables Wajib di Panel Hostinger:
- `NODE_ENV=production`
- `DB_HOST=localhost`
- `DB_PORT=3306`
- `DB_NAME=<nama_db>`
- `DB_USER=<user_db>`
- `DB_PASSWORD=<password_db>`
- `JWT_SECRET=<minimal_32_karakter_acak>`
- `CORS_ORIGIN=https://namadomainanda.com`
- `ADMIN_SEED_PASSWORD=<password_awal_admin>`
- `MEMBER_SEED_PASSWORD=<password_awal_member_demo>`

### Environment Variables Opsional (Sesuai Fitur Eksternal):
- `GOOGLE_CLIENT_ID` & `VITE_GOOGLE_CLIENT_ID` *(daftarkan juga `https://namadomainanda.com` di Authorized JavaScript Origins Google Cloud Console)*
- `MIDTRANS_IS_PRODUCTION`, `MIDTRANS_MERCHANT_ID`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`
- `MIDTRANS_SIGNATURE_SECRET_KEY` *(wajib bila Signature Secret Key di dashboard Midtrans berbeda dari Server Key)*
- `TRUST_PROXY_HOPS` *(jumlah proxy di depan Node untuk pembatas login, default `1`)*
- `GEMINI_API_KEYS` atau `GEMINI_API_KEY`

---

## 5. Verifikasi Pasca-Deployment

Setelah aplikasi berstatus **Running** di Hostinger, jalankan pemeriksaan berikut:

1. **Cek Health Server & Database:**
   Buka `https://namadomainanda.com/api/health`
   - Pastikan `"status": "ok"`, `"pythonUsed": false`, `"modelLoaded": true`, `"modelTrees": 100`, dan `"databaseConnected": true`.
2. **Cek Health Engine Machine Learning:**
   Buka `https://namadomainanda.com/api/ml/health`
   - Pastikan `"engine_mode": "node_json_rf_ensemble"`, `"python_used": false`, `"model_loaded": true`.
3. **Uji Endpoint Prediksi Random Forest:**
   ```bash
   curl -X POST https://namadomainanda.com/api/ml/predict \
     -H "Content-Type: application/json" \
     -d '{"age":24,"weight":76,"height":178,"fatPercentage":12.5,"waterIntake":3.5,"restingBpm":55,"experienceLevel":"advanced","gender":"male","workoutType":"strength"}'
   ```
   - Pastikan mengembalikan HTTP `200` dengan `"recommended_split": "Push / Pull / Legs"` dan total `tree_votes` berjumlah `100`.
4. **Cek Frontend & SPA Routing:**
   - Buka `https://namadomainanda.com/`, `https://namadomainanda.com/login`, dan `https://namadomainanda.com/admin`, lalu lakukan refresh browser untuk memastikan halaman React termuat tanpa error 404.
