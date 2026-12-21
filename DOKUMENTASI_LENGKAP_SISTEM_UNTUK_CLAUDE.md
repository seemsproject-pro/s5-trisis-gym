# DOKUMENTASI LENGKAP & BLUEPRINT SISTEM — TRISIS GYM MEMBER & ADMIN APP
> **Tujuan Dokumen:** Dokumen referensi teknis menyeluruh (*Single Master Context / System Blueprint*) untuk diberikan kepada **Claude AI** (atau AI Assistant lainnya) agar memahami 100% arsitektur, rancangan, kode, database, metodologi Machine Learning, rumus biometrik/nutrisi, endpoint API, UI/UX, hingga status deployment sistem **Trisis Gym**.

---

## 1. Identitas Proyek & Konteks Sistem

- **Nama Sistem:** Trisis Gym Member & Admin Web Application (Portal Member Digital, Presensi QR, & Sistem Rekomendasi Kebugaran Berbasis Machine Learning)
- **Judul Penelitian / Proyek:** *"Penerapan Algoritma Random Forest untuk Rekomendasi Program Latihan (Workout Split) dan Target Makronutrisi Berdasarkan Profil Kebugaran (Studi Kasus: Trisis Gym)"*
- **Lokasi Studi Kasus:** Trisis Fitness Club (Trisis Gym), Caringin, Kabupaten Bogor, Jawa Barat (Jam Operasional: 06:00 – 22:00 WIB, Kapasitas Maksimal: 75 Orang).
- **Lingkungan Pengujian & Status Deployment:**
  - **Lokal Full-Stack (Terverifikasi Live):** Frontend Vite `http://localhost:5173` ↔ Express 5 `http://localhost:5000` ↔ Laragon MySQL `8.0.30` (`trisis_gym`, 7 tabel aktif).
  - **Target Cloud Vercel (Belum Redeploy Pasca-Perbaikan `T2`–`T5`):** `https://client-nine-lake-10.vercel.app/` (menunggu konfigurasi MySQL cloud persisten aktif & rotasi `JWT_SECRET` acak produksi minimal 32 karakter; tercatat sebagai `TC-88 BELUM DIUJI`).
- **Dokumen Sumber Kebenaran (Single Source of Truth / SOT):**
  1. `docs/PRD.md` — Product Requirements Document (Kebutuhan Fungsional, Non-Fungsional, User Stories, Acceptance Criteria).
  2. `docs/UI-GUIDELINE.md` — Design System, Design Tokens, Layout Mobile-First, Aksesibilitas WCAG 2.2 AA.
  3. `docs/IMPLEMENTATION_PLAN.md` — Arsitektur Teknis, Skema Database, Kontrak API, Pipeline ML, Strategi Pengujian.
  4. `AGENTS.md` — Kontrak Kerja & Aturan Audit Ketat (termasuk larangan hardcode metrik ML dan pencegahan data leakage).
  5. `ml/NOTES.md` — Dokumentasi Ilmiah Eksperimen Machine Learning & Bukti Zero Data Leakage.

---

## 2. Tech Stack & Arsitektur Sistem

### 2.1. Stack Teknologi yang Dikunci
| Lapisan (Layer) | Teknologi & Versi | Peran Utama |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite 8 + JavaScript (ESM) | Single Page Application (SPA) reaktif untuk Member & Admin |
| **Styling & UI** | Tailwind CSS v4 + Lucide React Icons | Desain *Dark-Mode Athletic Luxury* & responsif *Mobile-First* (`320px–390px`) |
| **Backend API** | Node.js + Express 5 | RESTful API Server, JWT Auth, RBAC, Validasi, & In-Memory RF Inference |
| **Database** | MySQL 8.x (`mysql2/promise`) + JSON Serverless Fallback | Penyimpanan relasional (`server/schema.sql`) + persistensi `/tmp` & `local_db.json` |
| **Machine Learning** | Python 3 + scikit-learn + pandas + numpy | Pipeline eksplorasi data, pelatihan Random Forest, cross-validation, & ekspor JSON |
| **Deployment** | Vercel (Frontend Static + Serverless Functions `/api/*`) | Hosting produksi full-stack dalam 1 domain HTTPS terpadu |

### 2.2. Diagram Arsitektur Full-Stack
```mermaid
flowchart TD
    subgraph Client["Frontend SPA (client/ - React 19 + Vite + Tailwind v4)"]
        LP["Landing Page (/)"]
        LM["Login Member (/login) + Google OAuth"]
        LA["Login Khusus Admin (/admin)"]
        MD["Member Dashboard (Dashboard, Rekomendasi & Lab ML, Aktivitas, Profil)"]
        AD["Admin Dashboard (Operasional, Konten & Harga, CRUD Member, Log Presensi)"]
        RFC["Client ML Engine (randomForestClient.js - What-If & Tree Path X-Ray)"]
    end

    subgraph Server["Backend API (server/ & api/index.js - Node.js + Express 5)"]
        AUTH["Auth & RBAC Middleware (JWT + Bcrypt)"]
        ROUTES["REST Endpoints (/api/auth, /api/profile, /api/checkins, /api/memberships, /api/gym-settings, /api/recommendations)"]
        RFS["Server ML Engine (randomForestModel.js + macroCalculator.js)"]
        DBLAYER["Dual-Persistence Layer (db.js + localStore.js)"]
    end

    subgraph Storage["Data & Artifacts"]
        MYSQL[("MySQL 8.x Database (7 Tabel Relasional)")]
        LOCALDB[("Serverless JSON Store (local_db.json / /tmp)")]
        MLJSON["Artefak Model & Metrik (random_forest_split.json & metrics.json)"]
    end

    subgraph MLPipeline["Offline & Microservice ML Pipeline (ml/ - Python + scikit-learn)"]
        CSV["Dataset Kaggle (gym_members_exercise_tracking.csv - 973 baris)"]
        TRAIN["ml/train.py (Stratified 80:20, 5-Fold CV, Zero Leakage)"]
    end

    CSV --> TRAIN
    TRAIN -->|"Ekspor 100 Pohon & Metrik"| MLJSON
    MLJSON --> RFS
    MLJSON --> RFC
    Client <-->|"HTTP JSON /api/* (Bearer JWT)"| Server
    AUTH --> ROUTES
    ROUTES --> RFS
    ROUTES --> DBLAYER
    DBLAYER --> MYSQL
    DBLAYER --> LOCALDB
```

### 2.3. Struktur Direktori Proyek Lengkap
```text
S5 TRISIS GYM/
├── api/
│   └── index.js                          # Entrypoint Vercel Serverless Function (membungkus Express app)
├── client/                               # FRONTEND (React 19 + Vite 8 + Tailwind CSS v4)
│   ├── index.html                        # HTML utama + Google Identity Services script
│   ├── package.json                      # Dependency frontend
│   ├── vite.config.js                    # Konfigurasi bundler Vite & proxy /api
│   └── src/
│       ├── App.jsx                       # Root state, routing (/ , /login , /admin), session verification, bottom nav mobile
│       ├── main.jsx                      # React DOM entry
│       ├── index.css                     # Design tokens Tailwind v4, custom scrollbar, glassmorphism utilities
│       ├── components/
│       │   ├── BottomNav.jsx             # Navigasi bawah mobile 4 menu utama (Beranda, Aktivitas, Rekomendasi, Profil)
│       │   ├── SideNav.jsx               # Sidebar navigasi desktop selaras navItems.js
│       │   ├── Header.jsx                # Header terpadu tombol Profil Gym, Kartu 3D, & Keluar
│       │   ├── CheckInModal.jsx          # Modal simulasi presensi token HMAC-SHA256 60 detik
│       │   ├── ExerciseDetailModal.jsx   # Modal panduan teknik gerakan latihan, otot target, set/reps
│       │   ├── GeminiCoachModal.jsx      # Modal konsultasi interaktif Coach AI via proxy backend (/api/coach)
│       │   ├── GoogleCloudConfigModal.jsx # Modal panduan konfigurasi OAuth Google Client ID
│       │   ├── MemberCardModal.jsx       # Modal Kartu Member Digital 3D (berlabel DEMO) + QR Code
│       │   ├── MidtransPaymentModal.jsx  # Modal simulasi pemilihan & aktivasi paket membership (berlabel DEMO)
│       │   ├── RegisterMemberModal.jsx   # Modal pendaftaran akun baru (email/sandi atau Google)
│       │   ├── Motion.jsx                # Komponen animasi: Tilt3DCard (auto-off di layar sentuh), AnimatedCounter, ScrollReveal
│       │   ├── StatusBadge.jsx           # Badge status seragam (DEMO / BASELINE / MODEL / Aktif)
│       │   └── navItems.js               # Sumber tunggal daftar 4 rute navigasi (UI-GUIDELINE §4.3)
│       ├── features/
│       │   ├── landing/
│       │   │   └── GymLandingView.jsx    # Halaman depan publik: Hero, Live Occupancy, Fasilitas, Katalog Harga, Lokasi & FAQ
│       │   ├── auth/
│       │   │   ├── LoginView.jsx         # Halaman Login Member (/login) + Tombol Resmi Google Identity Services
│       │   │   └── AdminLoginView.jsx    # Halaman Login Khusus Staf/Pengelola (/admin) dengan proteksi role 'admin'
│       │   ├── dashboard/
│       │   │   └── DashboardView.jsx     # Dashboard Member: Ring Kehadiran Mingguan, Status Paket, BMI & Berat Ideal, Scan QR
│       │   ├── recommendations/
│       │   │   └── RecommendationsView.jsx # 3 Tab Utama: (1) Workout Split & Jadwal Mingguan, (2) Nutrisi & Menu, (3) Lab & Simulasi ML
│       │   ├── activity/
│       │   │   └── ActivityView.jsx      # Kalender Tracker Mingguan, Filter Riwayat, Log Kehadiran
│       │   ├── profile/
│       │   │   └── ProfileView.jsx       # 2 Kategori Terpisah: Profil Umum (foto/email/WA/masa member) & Profil Kebugaran + ML Read-Only
│       │   └── admin/
│       │       └── AdminDashboardView.jsx # Panel Admin 4 Tab: Operasional & Dashboard, Konten Beranda & Harga, CRUD Member, Presensi & Token Booth
│       ├── services/
│       │   ├── apiService.js             # Klien HTTP REST API ke backend (/api/*) dengan cookie HttpOnly (`credentials: 'include'`)
│       │   ├── baselineCalculators.js    # Kalkulator BMI, WHO, Broca, BMR Mifflin-St Jeor, TDEE, & safety floor (paritas 100% dengan server)
│       │   ├── exerciseDatabase.js       # Katalog 13 panduan teknik gerakan + helper fallback aman `getExerciseDetails()`
│       │   ├── geminiService.js          # Klien proxy `/api/coach` (tanpa menyimpan API key di browser)
│       │   ├── mealDatabase.js           # Katalog porsi & rekomendasi menu harian lokal
│       │   ├── mockData.js               # Data katalog latihan & fallback state awal
│       │   └── randomForestClient.js     # Mesin inferensi RF di browser + Decision Tree Path Tracer (paritas 0,00% selisih vs server & Python)
│       └── utils/
│           └── googleAuth.js             # Konfigurasi Google OAuth 2.0 Client ID terintegrasi
├── server/                               # BACKEND (Node.js + Express 5)
│   ├── schema.sql                        # Skema DDL MySQL 8.x (7 Tabel Relasional + Seed Data)
│   ├── package.json                      # Dependency backend (express, mysql2, bcryptjs, jsonwebtoken, cors, dotenv)
│   ├── data/
│   │   └── local_db.json                 # Database persisten JSON (seed & fallback ketika MySQL cloud tidak aktif)
│   └── src/
│       ├── app.js                        # Konfigurasi Express, Security Headers, CORS, & Mounting Route /api/*
│       ├── server.js                     # HTTP Server runner (Port 5000)
│       ├── config/
│       │   ├── db.js                     # Koneksi MySQL Pool + Auto-detect Railway env vars + Auto-migrate & Seed
│       │   └── localStore.js             # Dual-persistence JSON manager (mendukung /tmp/trisis_local_db.json di Vercel)
│       ├── controllers/
│       │   ├── authController.js         # Login, Register, Google OAuth Login, Verify Session (/me), Admin CRUD Users
│       │   ├── profileController.js      # Ambil & Update profil kebugaran + parameter fisiologis member
│       │   ├── checkinController.js      # Buat presensi QR/Manual (cegah duplikat harian), riwayat member, log semua presensi
│       │   ├── gymSettingsController.js  # Pengaturan status buka/tutup, okupansi real-time, pengumuman, harga paket
│       │   ├── membershipController.js   # Manajemen paket keanggotaan member
│       │   └── recommendationController.js # Endpoint inferensi Random Forest + Makro + Pembacaan ml/reports/metrics.json
│       ├── middleware/
│       │   ├── authMiddleware.js         # Verifikasi Bearer Token JWT & Role-Based Access Control (adminOnly)
│       │   └── rateLimitMiddleware.js    # Pembatasan laju request (Rate Limiter) anti-brute force pada endpoint auth
│       ├── ml/
│       │   ├── randomForestModel.js      # Mesin inferensi 100 pohon biner Random Forest di Node.js + traceTreePath
│       │   └── macroCalculator.js        # Kalkulator BMR (Mifflin-St Jeor), TDEE, & distribusi makronutrisi
│       └── routes/                       # Definisi route Express untuk ke-6 modul API
├── ml/                                   # PIPELINE MACHINE LEARNING (Python + scikit-learn)
│   ├── explore.py                        # Skrip EDA, pengecekan distribusi kelas, & deteksi korelasi/leakage
│   ├── train.py                          # Skrip pelatihan Random Forest (Stratified 80:20, 5-Fold CV, ekspor JSON)
│   ├── api.py                            # Opsional: Microservice FastAPI untuk demonstrasi inferensi Python
│   ├── NOTES.md                          # Dokumentasi metodologi ilmiah, pencegahan leakage, & analisis confusion matrix
│   ├── models/
│   │   └── random_forest_split.json      # Artefak struktur 100 pohon keputusan + mean/scale StandardScaler
│   └── reports/
│       └── metrics.json                  # Laporan hasil evaluasi resmi yang dibaca langsung oleh backend & UI
├── docs/                                 # DOKUMEN SINGLE SOURCE OF TRUTH (SOT)
│   ├── PRD.md
│   ├── UI-GUIDELINE.md
│   └── IMPLEMENTATION_PLAN.md
├── vercel.json                           # Konfigurasi routing Vercel (/api/* -> api/index.js,/* -> client/dist)
└── package.json                          # Root workspace scripts (build, dev, deploy)
```

---

## 3. Rincian 11 Modul Fungsional Sistem

Seluruh sistem terbagi ke dalam **11 Modul Utama** (progres verifikasi masing-masing modul tercatat pada `Tracker_Proyek_Semester_5_Trisis_Gym.xlsx`):

1. **Modul 1 — Autentikasi dan Hak Akses (RBAC):**
   - Halaman login terpisah antara **Member (`/login`)** dan **Staf/Admin (`/admin`)**.
   - Halaman `/login` memiliki form Email & Kata Sandi serta tombol resmi **Masuk dengan Google** menggunakan Google Identity Services (`window.google.accounts.id.renderButton`) yang memverifikasi ID Token secara kriptografis di backend (`google-auth-library`).
   - Halaman `/admin` khusus untuk pengelola gym; akun ber-role `admin` diblokir dari login Google (`403`) dan akun ber-role `member` ditolak masuk ke panel admin.
   - Menggunakan cookie sesi `HttpOnly` (`trisis_session`) + kompatibilitas header `Authorization: Bearer <token>`, password hashing `bcryptjs`, rate limiting + lockout, dan middleware `requireAdmin` pada endpoint manajemen.

2. **Modul 2 — Dashboard Member:**
   - Menampilkan sapaan personal, badge status buka/tutup gym beserta kepadatan pengunjung saat ini (`38/75 Orang • 51%`), dan banner pengumuman aktif dari admin.
   - **Kartu Ring Progres Mingguan (SVG Circular Ring):** Menghitung persentase kehadiran minggu berjalan terhadap target hari latihan per minggu member.
   - **3 Kartu Metrik Utama:** Total Hadir (Sesi), Streak Aktif (Minggu), serta Indeks Massa Tubuh (BMI) yang dilengkapi **Rentang Berat Normal WHO** dan **Target Berat Ideal Sistem (Broca)**.
   - Tombol aksi cepat **Simulasi Presensi** dan widget **Kartu Member Digital 3D**.

3. **Modul 3 — Profil Member dan Asesmen Kebugaran:**
   - Mengelola data antropometri & biometrik member: Jenis Kelamin (`male`/`female`), Usia (`15–80` tahun), Tinggi Badan (`130–230` cm), dan Berat Badan (`35–200` kg).
   - **Tanpa Input Target Berat Manual:** Sistem secara otomatis menghitung dan memberikan rekomendasi berat badan kepada member menggunakan dua standar ilmiah:
     1. **Rentang Berat Normal (Standar WHO BMI 18.5–24.9 $\text{kg/m}^2$)**
     2. **Target Berat Ideal Sistem (Formula Broca: Pria $= (\text{TB} - 100) \times 0.9$, Wanita $= (\text{TB} - 100) \times 0.85$)** beserta selisih kilogram yang perlu ditambah/dikurangi.
   - Mengelola preferensi latihan: Tujuan Kebugaran (*Penurunan Lemak / Fat Loss*, *Pertumbuhan Otot / Muscle Gain*, *Kebugaran Umum / Maintenance*), Tingkat Pengalaman (*Pemula*, *Menengah*, *Lanjutan*), Frekuensi Latihan (`2–6` hari/minggu), serta **Parameter Fisiologis Kalibrasi ML** (*Body Fat %*, *Water Intake*, *Resting BPM*) yang dihitung otomatis secara read-only oleh sistem agar member tidak perlu mengisi angka medis sendiri, ditambah pilihan Fokus Tipe Latihan.

4. **Modul 4 — Kartu Anggota Digital (Digital Member Card):**
   - Kartu interaktif dengan efek **3D Flip** (klik/ketuk untuk membalik sisi depan dan belakang) dan diberi penanda eksplisit **`DEMO — BUKAN KARTU KEANGGOTAAN RESMI`** sesuai `PRD.md` (`FR-CARD-02`).
   - **Sisi Depan:** Nama member, Nomor ID Member (`TRISIS-2026-089`), nama paket keanggotaan (*Annual Regular Pass*, dll.), tanggal berlaku, dan status (`AKTIF`).
   - **Sisi Belakang:** Kode QR (SVG QR Code) unik berbasis `memberId`, tombol salin kode presensi, dan tampilan modal layar penuh.

5. **Modul 5 — Check-in, Kehadiran, dan Riwayat Aktivitas:**
   - **Modal Simulasi Presensi (`CheckInModal.jsx`):** Menggunakan token presensi **HMAC-SHA256 dinamis yang berganti setiap 60 detik** dari server (`GET /api/checkins/token` untuk member dan `GET /api/checkins/booth-token` di layar Admin Kasir), lengkap dengan hitung mundur kedaluwarsa dan label jujur **`SIMULASI PRESENSI`** (tanpa klaim integrasi hardware scanner/turnstile fisik).
   - **Pencegahan Duplikasi Harian:** Member hanya dapat melakukan 1x check-in valid pada tanggal yang sama (ditegakkan oleh constraint `UNIQUE KEY uq_user_date (user_id, checkin_date)` di database dan validasi controller, dengan `user_id` diambil eksklusif dari sesi JWT).
   - **Halaman Riwayat Aktivitas (`ActivityView.jsx`):** Menampilkan kalender tracker kehadiran mingguan (Senin–Minggu), pencarian aktivitas, dan filter kategori (`Semua`, `Presensi`, `Program`).

6. **Modul 6 — Rekomendasi Program Latihan (Workout Split) Menggunakan Random Forest:**
   - Menghasilkan rekomendasi kategori Workout Split dari **100 Decision Trees** berdasarkan 12 fitur profil member:
     - **Full Body** (2–3 Hari/Minggu)
     - **Upper / Lower Split** (4 Hari/Minggu)
     - **Push / Pull / Legs (PPL)** (5 Hari/Minggu)
   - Menampilkan badge metode aktual (`RANDOM FOREST • 100 TREES`), perbandingan jujur terhadap *Majority Class Baseline* (`57.95%`), peringatan performa lemah kelas `Upper / Lower` (`Recall 9.8%`, `F1 14.8%`), tingkat keyakinan model (*Confidence Score* %), dan grafik batang distribusi suara untuk ketiga kelas split.
   - Dilengkapi fitur **Lab & Simulasi ML** (Tab ke-3 di halaman Rekomendasi):
     - **What-If Simulator:** Slider interaktif untuk mengubah 7 parameter tubuh secara real-time + 4 tombol skenario preset (*Profil Saya Saat Ini*, *Simulasi Fat Loss / Cutting*, *Simulasi Bulking / Hypertrophy*, *Simulasi Atlet Lean / PPL*) untuk melihat perubahan voting 100 pohon secara langsung.
     - **X-Ray Alur Keputusan Pohon (*Decision Tree Path Inspector*):** Menampilkan jalur percabangan logika `IF-ELSE` dari *Root Node* hingga *Leaf Node* pada **Pohon #1 s.d. Pohon #5** lengkap dengan nilai ambang batas (*threshold*) yang telah dikembalikan ke satuan asli (kg, %, liter, BPM).
     - **Tabel Vektor Input 12 Fitur & Normalisasi Z-Score:** Menampilkan nilai mentah ($x$), rata-rata dataset ($\mu$), standar deviasi ($\sigma$), nilai terstandarisasi ($z$), dan bobot *Feature Importance* (%).

7. **Modul 7 — Perhitungan Target Makronutrisi:**
   - Menghitung kebutuhan energi harian member secara transparan menggunakan persamaan **Mifflin-St Jeor** (BMR) dan pengali aktivitas mingguan (TDEE).
   - Menyesuaikan target kalori berdasarkan tujuan kebugaran (*Defisit -400 kkal* untuk Fat Loss, *Surplus +300 kkal* untuk Muscle Gain, atau *Maintenance*) dengan batas aman minimum (*Safety Floor* 1200/1400 kkal).
   - Merinci gram harian, kalori, dan persentase untuk **Protein**, **Karbohidrat**, dan **Lemak Sehat**, ditambah target konsumsi air putih harian (liter) dan saran pembagian waktu makan.

8. **Modul 8 — Detail Rencana Latihan:**
   - Menyusun jadwal sesi latihan mingguan per hari (Hari 1 s.d. Hari $N$ sesuai frekuensi latihan member) yang selaras dengan kelas Workout Split hasil prediksi Random Forest.
   - Setiap hari latihan memuat daftar gerakan (*exercises*), kelompok otot target, jumlah **Set**, rentang **Repetisi (Reps)**, waktu **Istirahat (Rest)**, estimasi kalori terbakar, serta modal panduan langkah-langkah eksekusi gerakan (`ExerciseDetailModal.jsx`).

9. **Modul 9 — Manajemen Member dan Laporan Kehadiran (Panel Admin):**
   - Dapat diakses oleh staf/pengelola melalui `/admin`.
   - **Tab Member:** Pencarian member, tambah member baru, edit paket membership, toggle status Aktif/Nonaktif, tombol perpanjang masa aktif otomatis (`+30 Hari`), dan hapus akun member.
   - **Tab Presensi:** Daftar log kehadiran seluruh member secara real-time beserta formulir **Input Presensi Manual Kasir** untuk mencatat kehadiran member secara langsung di meja resepsionis.

10. **Modul 10 — Pengelolaan Dataset, Evaluasi Model, dan Pengaturan Sistem:**
    - **Tab Lab & Simulasi ML (pada `RecommendationsView.jsx`):** Menampilkan seluruh metrik evaluasi yang dibaca langsung dari `ml/reports/metrics.json` (tanpa hardcode): Akurasi Uji `64.62%`, Balanced Accuracy `65.82%`, Macro F1 `54.50%`, Weighted F1 `58.31%`, 5-Fold Stratified CV (`63.88%`), Confusion Matrix $3 \times 3$, metrik per kelas, grafik Feature Importance 12 fitur, dan tabel komparasi 3 skenario kebocoran data (*Data Leakage Comparison*).
    - **Tab Operasional & Konten Admin:** Mengatur status buka/tutup gym, slider jumlah pengunjung di gym saat ini (`currentOccupancy`), teks pengumuman dashboard, jam operasional, dan editor katalog harga paket membership.

11. **Modul 11 — Deployment Cloud Full-Stack & Optimasi Responsivitas Mobile-First:**
    - Konfigurasi deployment full-stack Vercel (`vercel.json` + `api/index.js`) dan build Vite 8 teroptimasi (`entry chunk 101,70 kB`, `0` lint warnings) telah siap; redeploy cloud produksi menunggu konfigurasi MySQL cloud persisten dan rotasi `JWT_SECRET` acak produksi (`TC-88`), sementara wrapper APK Android Capacitor masuk lingkup Phase 6D (`TC-89`).
    - Antarmuka telah diverifikasi responsif pada layar smartphone (`390×844`, `360×800`, `320×640 px` di Chrome 157, bebas horizontal overflow): navigasi bawah (*Bottom Navigation Bar*) 4 menu utama (`Beranda`, `Aktivitas`, `Rekomendasi`, `Profil`), target sentuh memadai, dan penonaktifan efek hover 3D pada layar sentuh.

---

## 4. Metodologi & Matematika Machine Learning (Random Forest)

Bagian ini sangat penting untuk laporan akademik, skripsi, atau presentasi sidang karena menerapkan aturan keterbukaan metodologi dan pencegahan kebocoran langsung sesuai `AGENTS.md` dan `ml/NOTES.md`.

### 4.1. Sumber Dataset & Derivasi Label Target
- **Sumber Dataset:** *Gym Members Exercise Dataset* (Kaggle) — file `gym_members_exercise_tracking.csv`.
- **Ukuran Data:** $N = 973$ sampel (baris), 15 kolom asli, `0` missing values.
- **Derivasi Label Target (`Workout_Split` — Proxy dari `Workout_Frequency`):**
  Karena dataset asli tidak memiliki kolom nama program *workout split*, label target diturunkan dari frekuensi latihan mingguan (`Workout_Frequency (days/week)`):
  - **2 – 3 hari/minggu** $\rightarrow$ Kelas `0`: **Full Body** ($565$ sampel / $58.07\%$)
  - **4 hari/minggu** $\rightarrow$ Kelas `1`: **Upper / Lower** ($306$ sampel / $31.45\%$)
  - **5 hari/minggu** $\rightarrow$ Kelas `2`: **Push / Pull / Legs** ($102$ sampel / $10.48\%$)

### 4.2. Pencegahan Kebocoran Langsung dari Kolom Sumber Label
Tidak ada kebocoran langsung dari kolom sumber label (`Workout_Frequency`, `Experience_Level`, dan 4 kolom hasil sesi dikeluarkan dari fitur), namun label turunan `Workout_Split` tetap merupakan **proxy** kebiasaan latihan, bukan kurasi klinis atau pelatih. Tiga kelompok kolom yang dikeluarkan dari $X$:
1. **`Workout_Frequency (days/week)` (Dihapus — Target Leakage Langsung):**
   Karena label `Workout_Split` dibuat dari kolom ini, memasukkannya ke dalam $X$ akan membuat model menghafal aturan trivial (`if freq <= 3 then Full Body`) dan menghasilkan akurasi palsu 100%.
2. **`Experience_Level` (Dihapus pada Skenario Utama A — Korelasi Deterministik Tinggi):**
   Dalam dataset Kaggle ini, `Experience_Level` memiliki korelasi Pearson $r = 0.837$ dengan `Workout_Frequency` (100% member 2 hari adalah Level 1, dan 100% member 5 hari adalah Level 3).
3. **4 Kolom Hasil Sesi Latihan / *Post-Session Outcomes* (Dihapus — Look-Ahead Bias):**
   `Calories_Burned`, `Avg_BPM`, `Max_BPM`, dan `Session_Duration (hours)` adalah metrik output setelah sesi olahraga selesai diukur dengan smartwatch. Saat member baru mendaftar di gym, data ini belum ada.

### 4.3. Ke-12 Fitur Input Model ($X$) & Normalisasi Z-Score
Model Random Forest dilatih menggunakan **12 fitur profil awal** (7 fitur numerik kontinyu + 1 fitur biner gender + 4 fitur one-hot tipe latihan). Sebelum masuk ke pohon keputusan, fitur distandarisasi menggunakan `StandardScaler` yang **hanya di-fit pada data latih ($N_{\text{train}} = 778$)**:

$$z_i = \frac{x_i - \mu_i}{\sigma_i}$$

| No | Nama Fitur | Tipe | Rata-rata Latih ($\mu$) | Standar Deviasi ($\sigma$) | Feature Importance (%) |
| :-: | :--- | :--- | :---: | :---: | :---: |
| 1 | `Fat_Percentage` | Numerik (%) | $24.98\%$ | $6.25\%$ | **43.95%** |
| 2 | `Water_Intake (liters)` | Numerik (L) | $2.63\text{ L}$ | $0.60\text{ L}$ | **17.51%** |
| 3 | `Weight (kg)` | Numerik (kg) | $73.85\text{ kg}$ | $21.20\text{ kg}$ | **12.14%** |
| 4 | `BMI` | Numerik ($\text{kg/m}^2$) | $24.91$ | $6.66$ | **7.84%** |
| 5 | `Height (m)` | Numerik (m) | $1.72\text{ m}$ | $0.13\text{ m}$ | **5.39%** |
| 6 | `Age` | Numerik (thn) | $38.68\text{ thn}$ | $12.18\text{ thn}$ | **4.97%** |
| 7 | `Resting_BPM` | Numerik (bpm) | $62.22\text{ bpm}$ | $7.32\text{ bpm}$ | **4.39%** |
| 8 | `Gender_Is_Male` | Biner (0 / 1) | $0.52$ | $0.50$ | **1.47%** |
| 9 | `Workout_Type_Strength` | One-Hot (0 / 1) | $0.26$ | $0.44$ | **0.66%** |
| 10 | `Workout_Type_HIIT` | One-Hot (0 / 1) | $0.23$ | $0.42$ | **0.61%** |
| 11 | `Workout_Type_Cardio` | One-Hot (0 / 1) | $0.26$ | $0.44$ | **0.55%** |
| 12 | `Workout_Type_Yoga` | One-Hot (0 / 1) | $0.25$ | $0.43$ | **0.52%** |

### 4.4. Konfigurasi Hyperparameter & Hasil Evaluasi (`ml/reports/metrics.json`)
- **Algoritma:** `RandomForestClassifier` (Scikit-Learn)
- **Hyperparameters:** `n_estimators = 100`, `max_depth = 6`, `min_samples_split = 5`, `min_samples_leaf = 2`, `class_weight = "balanced"`, `random_state = 42`.
- **Pembagian Data:** Stratified Holdout Split **80% Train ($778$ sampel)** dan **20% Test ($195$ sampel)**.
- **Hasil 5-Fold Stratified Cross-Validation (pada Train Set):**
  - Mean CV Accuracy: **$63.88\% \pm 2.77\%$** (`[62.82%, 64.10%, 68.59%, 60.00%, 63.87%]`)
  - Mean CV Balanced Accuracy: **$62.79\% \pm 2.88\%$**
  - Mean CV Macro F1: **$0.5346 \pm 0.0146$**
- **Hasil Evaluasi pada Holdout Test Set ($195$ sampel):**
  - **Test Accuracy:** **$64.62\%$** (vs Baseline Kelas Mayoritas `Full Body`: **$57.95\%$**, selisih **+$6.67\%$**)
  - **Balanced Accuracy:** **$65.82\%$**
  - **Macro F1-Score:** **$0.5450$** (vs Baseline Kelas Mayoritas: **$0.2446$**, selisih **+$0.3004$**)
  - **Weighted F1-Score:** **$0.5831$**
  - **Peringatan Kinerja Kelas:** Kelas `Upper / Lower` berkinerja rendah pada data uji (Recall `9.84%`, F1 `14.81%`) karena irisan profil antropometri dengan kelas 3 dan 5 hari.
  - **Catatan `StandardScaler`:** `StandardScaler` tidak mengubah kualitas pemisahan pohon keputusan Random Forest; dipertahankan hanya untuk konsistensi inspeksi Z-score fitur di UI.

#### Tabel Performa Per Kelas (Test Set $N = 195$):
| Kelas Target | Precision | Recall | F1-Score | Support |
| :--- | :---: | :---: | :---: | :---: |
| **Full Body** | $0.7333$ ($73.3\%$) | $0.8761$ ($87.6\%$) | **$0.7984$** | $113$ |
| **Upper / Lower** | $0.3000$ ($30.0\%$) | $0.0984$ ($9.8\%$) | **$0.1481$** | $61$ |
| **Push / Pull / Legs** | $0.5250$ ($52.5\%$) | $1.0000$ ($100.0\%$) | **$0.6885$** | $21$ |

#### Confusion Matrix ($3 \times 3$):
$$\begin{pmatrix}
99 & 14 & 0 \\
36 & 6 & 19 \\
0 & 0 & 21
\end{pmatrix}$$
*(Baris = Aktual `[Full Body, Upper/Lower, PPL]`, Kolom = Prediksi)*

#### Tabel Bukti Komparasi 3 Skenario Eksperimen:
1. **Skenario A (Model Jujur / Dipakai di Produksi):** 12 Fitur Profil Awal $\rightarrow$ Akurasi **$64.62\%$**, Macro F1 **$0.5450$**.
2. **Skenario B (+ `Experience_Level`):** 13 Fitur $\rightarrow$ Akurasi **$72.82\%$**, Macro F1 **$0.7069$**.
3. **Skenario C (+ `Workout_Frequency` / Naive Leakage):** 13 Fitur $\rightarrow$ Akurasi **$100.00\%$**, Macro F1 **$1.0000$** (bukti kebocoran label langsung).

---

## 5. Rumus Biometrik, Berat Ideal & Kalkulasi Makronutrisi

Selain model Random Forest untuk klasifikasi Workout Split, sistem menggunakan aturan fisiologis deterministik yang transparan untuk analisis berat badan dan kebutuhan makronutrisi harian:

### 5.1. Indeks Massa Tubuh (BMI) & Rekomendasi Berat Badan Sistem
1. **Rumus BMI:**
   $$\text{BMI} = \frac{\text{Berat Badan (kg)}}{\left(\frac{\text{Tinggi Badan (cm)}}{100}\right)^2}$$
   - Kategori WHO: `< 18.5` (Berat Kurang / Underweight), `18.5 – 24.9` (Normal / Ideal), `25.0 – 29.9` (Berat Berlebih / Overweight), `>= 30.0` (Obesitas).
2. **Rentang Berat Badan Normal (Standar WHO):**
   $$\text{Berat Normal Minimum} = 18.5 \times (\text{Tinggi dalam meter})^2$$
   $$\text{Berat Normal Maksimum} = 24.9 \times (\text{Tinggi dalam meter})^2$$
3. **Target Berat Badan Ideal Sistem (Formula Broca):**
   - **Pria:** $\text{Berat Ideal (kg)} = (\text{Tinggi (cm)} - 100) \times 0.90$
   - **Wanita:** $\text{Berat Ideal (kg)} = (\text{Tinggi (cm)} - 100) \times 0.85$
   - Sistem otomatis menghitung selisih $\Delta = \text{Berat Saat Ini} - \text{Berat Ideal Broca}$ dan menampilkan rekomendasi apakah member sudah ideal, perlu menurunkan, atau perlu menambah massa tubuh.

### 5.2. Kalkulasi BMR, TDEE & Makronutrisi (`macroCalculator.js`)
1. **Basal Metabolic Rate (Persamaan Mifflin-St Jeor):**
   - **Pria:** $\text{BMR} = (10 \times \text{Berat (kg)}) + (6.25 \times \text{Tinggi (cm)}) - (5 \times \text{Usia}) + 5$
   - **Wanita:** $\text{BMR} = (10 \times \text{Berat (kg)}) + (6.25 \times \text{Tinggi (cm)}) - (5 \times \text{Usia}) - 161$
2. **Total Daily Energy Expenditure (TDEE):**
   $$\text{TDEE} = \text{BMR} \times \text{Faktor Aktivitas}$$
   - Frekuensi $\le 2$ hari/minggu: $\times 1.375$ (*Lightly Active*)
   - Frekuensi $3–4$ hari/minggu: $\times 1.55$ (*Moderately Active*)
   - Frekuensi $\ge 5$ hari/minggu: $\times 1.725$ (*Very Active*)
3. **Target Kalori Harian Berdasarkan Tujuan Kebugaran (`fitnessGoal`):**
   - **Fat Loss (`fat_loss`):** $\max(\text{Safety Floor}, \text{TDEE} - 400\text{ kkal})$ di mana Safety Floor $= 1400\text{ kkal}$ (Pria) atau $1200\text{ kkal}$ (Wanita).
   - **Muscle Building (`muscle_building`):** $\text{TDEE} + 300\text{ kkal}$.
   - **General Fitness / Maintenance (`general_fitness`):** $\text{TDEE}$.
4. **Distribusi Gram Makronutrisi:**
   - **Protein ($4\text{ kkal/gram}$):** $2.0\text{ g/kg BB}$ (Fat Loss), $1.8\text{ g/kg BB}$ (Muscle Gain), atau $1.6\text{ g/kg BB}$ (Maintenance).
   - **Lemak Sehat ($9\text{ kkal/gram}$):** $25\%$ dari total target kalori harian.
   - **Karbohidrat ($4\text{ kkal/gram}$):** Sisa kalori dibagi $4$: $\frac{\text{Target Kalori} - (\text{Kalori Protein} + \text{Kalori Lemak})}{4}$.

---

## 6. Rancangan Database Relasional (MySQL 8.x & Dual-Persistence)

### 6.1. Skema 7 Tabel Relasional (`server/schema.sql`)
1. **`users`**: Menyimpan akun pengguna (`id` `VARCHAR(64)`, `email` UNIQUE, `password_hash`, `full_name`, `phone`, `avatar_url` `MEDIUMTEXT`, `emergency_contact`, `address`, `role` `VARCHAR(20)` `'member'`/`'admin'`, `member_id` UNIQUE seperti `TRISIS-2026-089`, `is_active`, timestamps).
2. **`memberships`**: Menyimpan paket keanggotaan member (`id`, `user_id` FK `ON DELETE CASCADE`, `plan_id` `VARCHAR(50)`, `plan_name`, `status` `VARCHAR(30)`, `start_date`, `end_date`, `price_paid`, `notes`).
3. **`profiles`**: Menyimpan data antropometri, asesmen kebugaran, dan parameter fisiologis ML (`id`, `user_id` UNIQUE FK `ON DELETE CASCADE`, `age`, `gender`, `height_cm`, `weight_kg`, `target_weight_kg`, `fitness_goal`, `experience_level`, `days_per_week`, `fat_percentage`, `water_intake`, `resting_bpm`, `workout_type`, `profile_completed`, `medical_notes`).
4. **`checkins`**: Menyimpan riwayat presensi kedatangan (`id`, `user_id` FK `ON DELETE CASCADE`, `member_id`, `checkin_date` DATE, `checkin_time` TIME, `location`, `method` `VARCHAR(50)`, `notes`). Memiliki constraint `UNIQUE KEY uq_user_date (user_id, checkin_date)` untuk menolak duplikasi check-in pada hari yang sama.
5. **`gym_settings`**: Menyimpan konfigurasi operasional gym real-time (`id`, `is_open`, `opening_hours`, `current_crowd_status`, `current_occupancy`, `max_capacity`, `announcement_text`, `announcement_active`, `trainer_on_duty`, `cms_json` `LONGTEXT`).
6. **`exercises`**: Master katalog gerakan latihan (`id`, `name`, `target_muscle`, `category`, `equipment`, `recommended_sets`, `recommended_reps`, `rest_seconds`, `video_url`, `primary_muscles` JSON, `secondary_muscles` JSON, `steps` JSON, `tips`).
7. **`recommendation_logs`**: Menyimpan histori hasil rekomendasi member (`id`, `user_id` FK `ON DELETE CASCADE`, `method_used` `VARCHAR(30)`, `split_name`, `target_calories`, `protein_grams`, `carbs_grams`, `fat_grams`, `created_at`).

### 6.2. Mekanisme Dual-Persistence Engine (`db.js` + `localStore.js`)
- Saat server dijalankan, `server/src/config/db.js` mendeteksi variabel lingkungan MySQL (`MYSQL_PUBLIC_URL`, `MYSQL_URL`, `DATABASE_URL`, atau `DB_HOST`/`MYSQLHOST`) dan memakai driver `mysql2/promise` murni **tanpa ORM** lengkap dengan helper transaksi `withTransaction()`.
- Jika database MySQL terhubung (`storage: "mysql"` pada `/api/health`), `db.js` otomatis membuat seluruh 7 tabel yang belum ada (*auto-migration* idempoten) dan melakukan seed idempoten.
- Jika berjalan tanpa MySQL aktif (`storage: "tmp-fallback"`), sistem beralih ke `server/src/config/localStore.js` (`/tmp/trisis_local_db.json` di serverless). **Catatan penting:** penyimpanan `/tmp` bersifat **non-persisten** dan tidak dibagi antar instance serverless, sehingga hanya digunakan sebagai mode demo sementara.

---

## 7. Spesifikasi Lengkap REST API Backend (`/api/*`)

Daftar lengkap 28 endpoint sesuai implementasi aktual dan `sot_backend/docs/API_SPECH.md`:

| Method & Endpoint | Otorisasi | Fungsi Utama |
| :--- | :---: | :--- |
| `GET /api/health` | Publik | Status kesehatan API & mode storage (`"mysql"` atau `"tmp-fallback"`) |
| `POST /api/auth/login` | Publik (Rate Limited) | Login email & password, menerbitkan cookie `HttpOnly` (`trisis_session`) + JWT |
| `POST /api/auth/register` | Publik (Rate Limited) | Registrasi member baru dalam transaksi MySQL atomik (`users` + `memberships` + `profiles`) |
| `POST /api/auth/google` | Publik (Rate Limited) | Verifikasi kriptografis Google ID Token via `google-auth-library` (memblokir akun `admin`) |
| `POST /api/auth/logout` | Publik / Auth | Mencabut `jti` JWT & menghapus cookie `HttpOnly` |
| `GET /api/auth/me` | Cookie/JWT | Verifikasi sesi aktif dan profil user terbaru dari DB |
| `GET /api/profile` | Cookie/JWT | Mengambil profil biometrik & fitur fisiologis milik `req.user.id` |
| `PUT /api/profile` | Cookie/JWT | Validasi rentang & simpan profil + fitur fisiologis ke MySQL |
| `GET /api/memberships/my` | Cookie/JWT | Mengambil paket membership aktif milik member |
| `POST /api/memberships/activate` | Cookie/JWT | Aktivasi / perpanjangan paket demo member |
| `GET /api/memberships/all` | `adminOnly` + Rate Limit | Daftar seluruh member beserta total presensi untuk Panel Admin |
| `POST /api/memberships` | `adminOnly` + Rate Limit | Tambah member baru secara atomik oleh Admin |
| `PUT /api/memberships/:id` | `adminOnly` + Rate Limit | Ubah data, paket, atau status member oleh Admin |
| `DELETE /api/memberships/:id` | `adminOnly` + Rate Limit | Hapus akun member (`role = 'member'`) oleh Admin |
| `GET /api/checkins/token` | Cookie/JWT | Terbitkan token presensi HMAC-SHA256 dinamis 60 detik milik member |
| `GET /api/checkins/booth-token` | `adminOnly` + Rate Limit | Terbitkan token booth kasir HMAC-SHA256 dinamis 60 detik untuk layar Admin |
| `POST /api/checkins` | Cookie/JWT | Validasi token HMAC 60s + status aktif + cegah duplikasi harian (`409`) |
| `GET /api/checkins/my` | Cookie/JWT | Riwayat kehadiran milik member yang sedang login |
| `POST /api/checkins/reset-today` | Cookie/JWT | Reset presensi hari ini (khusus uji demo member) |
| `GET /api/checkins/all` | `adminOnly` + Rate Limit | Log kehadiran seluruh member (maks. 100 terbaru) |
| `POST /api/checkins/admin` | `adminOnly` + Rate Limit | Input presensi manual kasir oleh Admin |
| `GET /api/gym-settings` | Publik | Status operasional, okupansi, pengumuman, & konten CMS beranda |
| `PUT /api/gym-settings` | `adminOnly` + Rate Limit | Perbarui operasional & katalog paket dari Panel Admin |
| `GET /api/recommendations` & `POST /api/recommendations/generate` | Cookie/JWT + Rate Limit | Inferensi 100 pohon Random Forest + baseline Makro (`macroCalculator.js`) + log ke `recommendation_logs` |
| `GET /api/recommendations/metrics` | Publik | Mengembalikan metrik asli langsung dari `ml/reports/metrics.json` |
| `GET /api/coach/status` & `POST /api/coach` | Cookie/JWT + Rate Limit | Proxy server-side Google Gemini (`GEMINI_API_KEY` khusus server, tanpa kunci di browser) |

---

## 8. Standar UI/UX, Design Tokens & Akun Pengujian

### 8.1. Design System (`docs/UI-GUIDELINE.md`)
- **Tema Visual:** *Dark-Mode Athletic Luxury* (latar belakang utama `#0A0A0C`, permukaan kartu `#121318`, aksen emas energi `#F59E0B`, hijau zamrud status aktif `#10B981`).
- **Tipografi:** Heading menggunakan `Plus Jakarta Sans`, teks isi menggunakan `Inter`, dan angka metrik/ID member/rumus ML menggunakan `JetBrains Mono` (`tabular-nums`).
- **Responsivitas Mobile-First (`320px–390px`):**
  - Pada layar mobile, sidebar desktop disembunyikan dan digantikan oleh **Bottom Navigation Bar** 4 menu utama (`Beranda`, `Aktivitas`, `Rekomendasi`, `Profil`) yang bersumber dari `client/src/components/navItems.js` (`UI-GUIDELINE §4.3`), sementara tombol Kartu 3D tersedia di Header dan tombol Scan QR di Dashboard Member.
  - Efek kemiringan kartu 3D (`Tilt3DCard`) otomatis dinonaktifkan pada perangkat layar sentuh (`window.matchMedia('(hover: none)')`) agar scroll vertikal berjalan mulus.

### 8.2. Akun Demo & Pengujian Sistem
- Kredensial akun uji/demo (member dan administrator) **tidak disimpan di dokumen publik** maupun di-hardcode di kode sumber.
- Lihat konfigurasi variabel environment pada `.env.example` (`ADMIN_SEED_PASSWORD`, `MEMBER_SEED_PASSWORD`) atau hubungi pemilik proyek untuk mendapatkan kredensial uji yang sah.

---

## 9. Instruksi Konteks untuk Claude AI

> **Halo Claude AI!**
> Dokumen di atas adalah spesifikasi lengkap dan kondisi aktual dari sistem **Trisis Gym Member & Admin App** yang telah selesai diimplementasikan serta diverifikasi penuh pada lingkungan lokal (`React 19 + Vite 8` ↔ `Express 5` ↔ `MySQL 8.0.30` tanpa ORM; `86/89` Black-Box TC PASS dengan `0 FAIL`, `25/25` `server test`, `4/4` `test:mysql`, `BUG-01` & `BUG-02` telah diperbaiki). Redeploy produksi Vercel dengan MySQL cloud persisten (`TC-88`) dan wrapper APK Android Capacitor (`TC-89`) masih berstatus terbuka menunggu persetujuan pemilik proyek.
>
> Saat membantu pemilik proyek ini (Muhammad Syams Dzulqarnain), harap selalu mengacu pada fakta teknis di dokumen ini:
> 1. **Arsitektur terpisah dengan rapi** antara `client/` (React 19 + Vite + Tailwind CSS v4), `server/` (Node.js + Express 5 + MySQL schema), dan `ml/` (Python scikit-learn Random Forest pipeline).
> 2. **Model Machine Learning** menggunakan **Random Forest Classifier (100 Decision Trees, 12 fitur input)** pada dataset Kaggle *Gym Members Exercise Dataset* ($N=973$, 80:20 stratified split) dengan akurasi uji jujur sebesar **64.62%** (Balanced Accuracy **65.82%**, Macro F1 **54.50%**, 5-Fold CV **63.88%**, dibanding *Majority Class Baseline* **57.95%**; tanpa kebocoran langsung dari kolom sumber label, dengan label proxy `Workout_Split` dari `Workout_Frequency` dan catatan bahwa kelas `Upper / Lower` masih lemah dengan Recall **9.84%**).
> 3. **Kalkulasi Berat Ideal & Makronutrisi** dilakukan secara otomatis oleh sistem menggunakan standar **WHO BMI (18.5–24.9)**, **Formula Broca**, dan persamaan **Mifflin-St Jeor (BMR & TDEE)**.
> 4. Gunakan seluruh data, metrik, skema tabel, dan struktur endpoint di atas jika diminta menyusun bab laporan, skripsi, jurnal, slide presentasi, pengujian Black-Box, maupun pengembangan fitur lanjutan.
