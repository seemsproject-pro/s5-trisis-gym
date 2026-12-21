# PENGUJIAN SISTEM INFORMASI
## Pengujian Fungsional (Black-Box Testing) & Pengujian Kelayakan Sistem — Trisis Gym Member & Admin App

> **Mata Kuliah:** Proyek Semester 5  
> **Dosen Pengampu:** Suhendra Anjar Dinata, S.Kom., M.Kom.  
> **Mahasiswa:** Muhammad Syams Dzulqarnain (`NIM: 2411070084` — Angkatan IT 7, STIKOM El Rahma Bogor)  
> **Objek Penelitian:** Trisis Gym Centre, Bogor  
> **Tanggal Eksekusi Uji:** 7–8 Desember 2026 *(Pembaruan Regresi Final 89 TC & 86 Bukti Screenshot: 8–15 Desember 2026)*  
> **Lingkungan Uji Live:** `React 19 + Vite 8 (:5173)` ↔ `Express 5 (:5000)` ↔ `Laragon MySQL 8.0.30 (:3306, trisis_gym)` & `Headless Chrome 157`  
> **Dokumen Pendamping:** `Pengujian_Fungsional_BlackBox_Trisis_Gym.xlsx` (Workbook final 89 TC + 86 screenshot tertanam pada `docs/screenshots_qa/`) & `Pengujian_Blackbox_Trisis_Gym.docx` (arsip 50 TC awal)

> **Pembaruan Status Regresi Final (`8–15 Desember 2026`):** Pengujian diperluas dari 50 TC awal di bawah ini menjadi **89 Test Case** sesuai format dosen pengampu pada `Pengujian_Fungsional_BlackBox_Trisis_Gym.xlsx`. Kedua defect yang ditemukan (**`BUG-01`** pada `PUT /api/memberships/:id` mode MySQL & **`BUG-02`** pada `POST /api/memberships/activate` validasi `planId`) telah **diperbaiki dan diverifikasi lulus regresi (`FIXED & VERIFIED`)**. Rekap final 89 TC: **86 PASS (`96,6%` total / `100%` tereksekusi), 0 FAIL, 3 BELUM DIUJI** (`TC-11` popup Google OAuth riil, `TC-88` redeploy produksi Vercel + MySQL cloud, `TC-89` APK Android Capacitor), dilengkapi **86 screenshot nyata** di `docs/screenshots_qa/`. Catatan 50 TC historis di bawah dipertahankan sebagai jejak audit iterasi pertama sebelum perbaikan defect.

---

# BAGIAN 01 — PENGUJIAN FUNGSIONAL (BLACK-BOX TESTING)

## 1.1 Aspek Pengujian Fungsional (ISO/IEC 25010)

| Aspek | Uraian | Pertanyaan Pengujian pada Trisis Gym |
| :--- | :--- | :--- |
| **Correctness (Ketepatan)** | Hasil fungsi dan kalkulasi akurat sesuai spesifikasi & formula | Apakah BMR Mifflin-St Jeor, TDEE, safety floor (1200/1400 kkal), dan inferensi RF 100 pohon (Python == Node == Browser) tepat? |
| **Suitability (Kesesuaian)** | Fungsi memadai dan selaras dengan alur kerja pengguna di Trisis Gym | Apakah alur daftar akun -> pilih paket -> aktivasi -> presensi QR & panel admin memenuhi kebutuhan operasional gym? |
| **Validasi & Keamanan** | Seluruh input divalidasi ketat dan hak akses antar peran terkendali | Apakah input kosong/di luar rentang/avatar SVG XSS ditolak (400), member dilarang akses admin (403), dan brute-force dikunci (429)? |
| **Reliability (Keandalan)** | Integritas data tetap terjaga saat transaksi gagal atau terjadi duplikasi | Apakah transaksi MySQL withTransaction() rollback atomik saat error, dan check-in ganda ditolak UNIQUE MySQL (409)? |
| **Compatibility** | Antarmuka bekerja rapi lintas viewport desktop & mobile yang didukung | Apakah tampilan tetap bebas horizontal overflow pada layar 320px, 390px, dan desktop 1280px di Chrome 157? |
| **Kemudahan Alur** | Navigasi dan alur fitur mudah diikuti pengguna awam tanpa kebingungan | Apakah pemisahan tab Profil Umum vs Profil Kebugaran, banner profil Google belum lengkap, dan label DEMO mudah dipahami? |

## 1.2 Perancangan Teknik Black-Box (EP, BVA 6 Titik, Decision Table, State Transition & Error Guessing)

### A. Equivalence Partitioning (EP)

| Partition | Rentang / Kelas Input | Data Uji | Ekspektasi | Hasil Aktual (Live) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **P1** | Usia < 14 tahun (Invalid) | `age = 10` | Ditolak (HTTP 400) | HTTP 400: Usia harus 14–90 tahun | **PASS** |
| **P2** | Usia 14–90 tahun (Valid) | `age = 30` | Diterima & tersimpan (HTTP 200) | HTTP 200: Tersimpan di MySQL profiles | **PASS** |
| **P3** | Usia > 90 tahun (Invalid) | `age = 95` | Ditolak (HTTP 400) | HTTP 400: Usia harus 14–90 tahun | **PASS** |
| **P4** | Usia non-angka (Invalid) | `age = "abc"` | Validasi error (HTTP 400) | HTTP 400: Validasi angka ditolak | **PASS** |
| **P5** | Usia kosong (Invalid) | `age = ""` | Validasi error (HTTP 400) | HTTP 400: Validasi kosong ditolak | **PASS** |
| **P6** | Password < 6 karakter (Invalid) | `password = "12345"` | Ditolak (HTTP 400) | HTTP 400: Kata sandi minimal 6 karakter | **PASS** |
| **P7** | Password >= 6 karakter (Valid) | `password = "BbTest#99"` | Diterima & di-hash bcrypt (HTTP 201) | HTTP 201: Akun tersimpan dengan bcrypt | **PASS** |
| **P8** | Nomor WA < 8 digit (Invalid) | `phone = "0812"` | Ditolak (HTTP 400) | HTTP 400: Nomor WhatsApp minimal 8 digit | **PASS** |
| **P9** | Foto Avatar SVG/XSS (Invalid) | `data:image/svg+xml;base64,...` | Ditolak (HTTP 400) | HTTP 400: Format foto wajib JPG/PNG/WebP | **PASS** |
| **P10** | Foto Avatar PNG valid (Valid) | `data:image/png;base64,...` | Diterima & tersimpan (HTTP 200) | HTTP 200: Avatar tersimpan di MySQL users | **PASS** |

### B. Boundary Value Analysis (BVA — Pola 6 Titik: `min-1, min, min+1, max-1, max, max+1`)

| Parameter Uji | Data Uji | Kategori BVA | Ekspektasi | Hasil Aktual (Live) | Status |
| :--- | :---: | :--- | :--- | :---: | :---: |
| Frekuensi Latihan (1–7 hari) | `0` | min - 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Frekuensi Latihan (1–7 hari) | `1` | Batas minimum (min) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Frekuensi Latihan (1–7 hari) | `2` | min + 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Frekuensi Latihan (1–7 hari) | `6` | max - 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Frekuensi Latihan (1–7 hari) | `7` | Batas maksimum (max) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Frekuensi Latihan (1–7 hari) | `8` | max + 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Usia Member (14–90 tahun) | `13` | min - 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Usia Member (14–90 tahun) | `14` | Batas minimum (min) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Usia Member (14–90 tahun) | `15` | min + 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Usia Member (14–90 tahun) | `89` | max - 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Usia Member (14–90 tahun) | `90` | Batas maksimum (max) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Usia Member (14–90 tahun) | `91` | max + 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Tinggi Badan (120–230 cm) | `119` | min - 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Tinggi Badan (120–230 cm) | `120` | Batas minimum (min) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Tinggi Badan (120–230 cm) | `121` | min + 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Tinggi Badan (120–230 cm) | `229` | max - 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Tinggi Badan (120–230 cm) | `230` | Batas maksimum (max) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Tinggi Badan (120–230 cm) | `231` | max + 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Berat Badan (35–250 kg) | `34` | min - 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Berat Badan (35–250 kg) | `35` | Batas minimum (min) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Berat Badan (35–250 kg) | `36` | min + 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Berat Badan (35–250 kg) | `249` | max - 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Berat Badan (35–250 kg) | `250` | Batas maksimum (max) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Berat Badan (35–250 kg) | `251` | max + 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Pertanyaan Coach AI (1–1000 char) | `0 char` | min - 1 (Kosong / Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |
| Pertanyaan Coach AI (1–1000 char) | `1 char` | Batas minimum (min) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Pertanyaan Coach AI (1–1000 char) | `2 char` | min + 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Pertanyaan Coach AI (1–1000 char) | `999 char` | max - 1 (Valid) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Pertanyaan Coach AI (1–1000 char) | `1000 char` | Batas maksimum (max) | Diterima (HTTP 200) | `HTTP 200` | **PASS** |
| Pertanyaan Coach AI (1–1000 char) | `1001 char` | max + 1 (Invalid) | Ditolak (HTTP 400) | `HTTP 400` | **PASS** |

### C. Decision Table

#### Decision Table 1 — Aturan Presensi Check-In QR (`POST /api/checkins`)

| Aturan | Sesi Login Valid? | Token HMAC 60s Valid? | Membership Aktif? | Belum Check-In Hari Ini? | Aksi / Ekspektasi | Status |
| :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **R1** | Ya | Ya | Ya | Ya | Presensi dicatat ke MySQL checkins (HTTP 201) | **PASS** |
| **R2** | Ya | Ya | Ya | Tidak | Ditolak duplikat harian (HTTP 409 alreadyCheckedIn) | **PASS** |
| **R3** | Ya | Ya | Tidak | — | Ditolak belum aktif/bayar (HTTP 403 MEMBERSHIP_INACTIVE) | **PASS** |
| **R4** | Ya | Tidak (Kosong/Palsu) | — | — | Ditolak (HTTP 400 REQUIRED / HTTP 401 INVALID) | **PASS** |
| **R5** | Tidak | — | — | — | Ditolak belum terautentikasi (HTTP 401 TOKEN_MISSING) | **PASS** |

#### Decision Table 2 — Aturan RBAC Hapus Data Member (`DELETE /api/memberships/:id`)

| Aturan | Peran = Admin? | ID Ditemukan? | Target Role = Member? | Aksi / Ekspektasi | Status |
| :---: | :---: | :---: | :---: | :--- | :---: |
| **D1** | Ya (Admin) | Ya | Ya (member) | Member dihapus + ON DELETE CASCADE (HTTP 200) | **PASS** |
| **D2** | Ya (Admin) | Ya | Tidak (admin) | Ditolak mutlak (HTTP 403 CANNOT_DELETE_ADMIN) | **PASS** |
| **D3** | Ya (Admin) | Tidak | — | Ditolak tidak ditemukan (HTTP 404 Not Found) | **PASS** |
| **D4** | Tidak (Member) | — | — | Ditolak hak akses RBAC (HTTP 403 Forbidden) | **PASS** |

### D. State Transition (Siklus Keanggotaan, Presensi & Sesi JWT — Termasuk Transisi Ilegal)

| Transisi | Dari (State Awal) | Ke (State Tujuan) | Ekspektasi & Validasi | Status |
| :---: | :--- | :--- | :--- | :---: |
| **T1** | Pengunjung (Guest) | Member Belum Aktif (Registrasi) | Diizinkan — akun dibuat tanpa paket (HTTP 201, hasPaid=false) | **PASS** |
| **T2** | Member Belum Aktif | Presensi Check-In (Ilegal) | Ditolak — wajib aktivasi paket dulu (HTTP 403 MEMBERSHIP_INACTIVE) | **PASS** |
| **T3** | Member Belum Aktif | Member Aktif (Aktivasi Paket) | Diizinkan — paket Bulanan aktif +30 hari (HTTP 200) | **PASS** |
| **T4** | Member Aktif | Sudah Check-In Hari Ini | Diizinkan — 1x/hari dengan token HMAC 60s (HTTP 201) | **PASS** |
| **T5** | Sudah Check-In Hari Ini | Check-In ke-2 Hari Sama (Ilegal) | Ditolak — constraint UNIQUE harian (HTTP 409 Conflict) | **PASS** |
| **T6** | Member Aktif | Kadaluarsa (Update Admin) | Diizinkan — status berubah tanpa menimpa paket (HTTP 200) | **PASS** |
| **S1** | Tamu (Tanpa Cookie) | Terautentikasi (Login Valid) | Diizinkan — cookie HttpOnly trisis_session diterbitkan (HTTP 200) | **PASS** |
| **S2** | Terautentikasi | Logout (Token Dicabut / Revoked) | Diizinkan — jti dicabut & cookie Max-Age=0 (HTTP 200) | **PASS** |
| **S3** | Logout (Revoked) | Akses /api/auth/me Token Lama (Ilegal) | Ditolak — sesi lama tidak dapat dipakai ulang (HTTP 401 TOKEN_REVOKED) | **PASS** |

## 1.3 Matriks Test Case Fungsional Per Modul (`TC-01` s.d. `TC-50`)

| ID | Modul | Teknik | Skenario / Aturan yang Diuji | Data Uji | Ekspektasi | Prioritas | Hasil Aktual | Hasil |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :---: |
| `TC-01` | M1 — Autentikasi & Hak Akses | EP / State | Registrasi akun member baru (alur buat akun dulu) | POST /api/auth/register (email unik, pwd >= 6 char, WA valid) | HTTP 201, cookie HttpOnly, role=member, status=Belum Aktif, hasPaid=false | Tinggi | HTTP 201 (626ms), cookie HttpOnly=true, status=Belum Aktif, planId=null | **PASS** |
| `TC-02` | M1 — Autentikasi & Hak Akses | EP / Error Guessing | Registrasi menggunakan email yang sudah terdaftar | POST /api/auth/register (email duplikat) | Ditolak HTTP 409 Conflict | Tinggi | HTTP 409: Alamat email ini sudah terdaftar | **PASS** |
| `TC-03` | M1 — Autentikasi & Hak Akses | BVA / EP | Registrasi dengan password pendek (< 6 char) & field kosong | pwd="12345" dan body kosong ("") | Keduanya ditolak HTTP 400 Bad Request | Tinggi | Password 5 char -> HTTP 400; Field kosong -> HTTP 400 | **PASS** |
| `TC-04` | M1 — Autentikasi & Hak Akses | Error Guessing | Registrasi memakai email admin cadangan | email="admin@trisisgym.com" | Ditolak HTTP 403 Forbidden | Tinggi | HTTP 403: Alamat email ini tidak tersedia untuk pendaftaran member | **PASS** |
| `TC-05` | M1 — Autentikasi & Hak Akses | EP / State | Login member valid & verifikasi sesi /api/auth/me | Email & password valid -> GET /api/auth/me (Cookie) | Login HTTP 200, /auth/me HTTP 200 sesuai profil & memberId | Tinggi | Login HTTP 200 (611ms), /auth/me HTTP 200 sinkron | **PASS** |
| `TC-06` | M1 — Autentikasi & Hak Akses | BVA / Security | Anti-enumeration & lockout brute-force 5x gagal login | POST /api/auth/login salah password 6x beruntun | Percobaan 1–5 HTTP 401 generik; percobaan ke-6 HTTP 429 | Tinggi | Status 6 percobaan: [401, 401, 401, 401, 401, 429] | **PASS** |
| `TC-07` | M1 — Autentikasi & Hak Akses | Security / Error Guessing | Login Google tanpa token & dengan Google ID Token palsu | {} dan {credential: "fake.invalid.token"} | Kosong -> HTTP 400; Token palsu -> HTTP 401 INVALID_GOOGLE_TOKEN | Tinggi | Tanpa token -> HTTP 400; Palsu -> HTTP 401 INVALID_GOOGLE_TOKEN | **PASS** |
| `TC-08` | M1 — Autentikasi & Hak Akses | State Transition | Logout & pencabutan JWT (jti revocation) | POST /api/auth/logout -> GET /api/auth/me token lama | Logout HTTP 200 (Max-Age=0); token lama ditolak HTTP 401 | Tinggi | Logout HTTP 200 (Max-Age=0); token lama -> HTTP 401 TOKEN_REVOKED | **PASS** |
| `TC-09` | M1 — Autentikasi & Hak Akses | Decision Table | Isolasi RBAC — member mengakses endpoint Admin | Sesi member -> GET /memberships/all & PUT /gym-settings | Seluruh endpoint admin menolak dengan HTTP 403 | Tinggi | GET /memberships/all -> HTTP 403; PUT /gym-settings -> HTTP 403 | **PASS** |
| `TC-10` | M2 — Dashboard Member | EP | Menampilkan data operasional & tarif publik gym di Beranda | GET /api/gym-settings & buka / di Chrome 157 | HTTP 200, tampil jam buka, okupansi, tarif, tanpa error 401 | Sedang | HTTP 200 (isOpen=true, 38/75 org, Bulanan Rp100.000), 0 console error | **PASS** |
| `TC-11` | M2 — Dashboard Member | State Transition | Status membership jujur untuk akun baru belum bayar | GET /api/memberships/my (akun baru) | HTTP 200, status='Belum Aktif', planName='Belum Memiliki Paket' | Tinggi | HTTP 200: status='Belum Aktif', validUntil='-' | **PASS** |
| `TC-12` | M2 — Dashboard Member | State Transition | Aktivasi paket membership demo (Bulanan) dari Dashboard | POST /api/memberships/activate {planId: "bulanan"} | HTTP 200, hasPaid=true, status berubah 'Aktif' (+30 hari) | Tinggi | HTTP 200: Paket Bulanan aktif, validUntil='6 Jan 2027' | **PASS** |
| `TC-13` | M2 — Dashboard Member | Security | Akses data privat Dashboard tanpa sesi login (tamu) | GET /api/auth/me & GET /api/memberships/my tanpa cookie | Keduanya ditolak HTTP 401 Unauthorized | Tinggi | Tanpa sesi: /auth/me -> HTTP 401; /memberships/my -> HTTP 401 | **PASS** |
| `TC-14` | M3 — Profil Member & Asesmen | EP | Pembacaan profil terpisah 2 kategori (Umum & Kebugaran) | GET /api/profile (sesi member valid) | HTTP 200 mengembalikan data Profil Umum & Profil Kebugaran | Sedang | HTTP 200: Umum (nama, email, WA) & Kebugaran lengkap | **PASS** |
| `TC-15` | M3 — Profil Member & Asesmen | EP | Pembaruan Profil Umum & unggah foto avatar PNG valid | PUT /api/profile section='general' + avatar PNG base64 | HTTP 200, data tersimpan di MySQL users & profileCompleted=true | Tinggi | HTTP 200: nama, WA, alamat, avatar tersimpan di MySQL | **PASS** |
| `TC-16` | M3 — Profil Member & Asesmen | Error Guessing | Tolak avatar SVG/XSS, WA < 8 digit, & email admin pada Profil Umum | SVG <script>, phone='0812', email='admin@trisisgym.com' | SVG -> 400, WA pendek -> 400, email admin -> 403 | Tinggi | Avatar SVG -> HTTP 400; WA 4 digit -> HTTP 400; Email admin -> 403 | **PASS** |
| `TC-17` | M3 — Profil Member & Asesmen | State Transition | Ubah alamat email profil & pembaruan otomatis cookie JWT | PUT /api/profile section='general' (email baru) | HTTP 200, Set-Cookie JWT baru diterbitkan, /auth/me sinkron | Tinggi | HTTP 200, Cookie baru=true, /auth/me tampilkan email baru | **PASS** |
| `TC-18` | M3 — Profil Member & Asesmen | EP | Pembaruan Profil Kebugaran & simpan parameter fisiologis ML | PUT /api/profile section='fitness' (age=24, h=175, w=70, days=4) | HTTP 200, biometrik & estimasi fisiologis tersimpan di MySQL profiles | Tinggi | HTTP 200: h=175cm, w=70kg, fat=16.5%, water=2.5L, bpm=66 | **PASS** |
| `TC-19` | M3 — Profil Member & Asesmen | EP | Equivalence Partitioning usia (P1..P5 termasuk 'abc' & kosong) | age = 10, 30, 95, "abc", "" | Hanya 30 diterima (200); 10, 95, 'abc', '' ditolak (400) | Tinggi | Live 5/5 PASS: 30->200; 10, 95, 'abc', '' -> 400 | **PASS** |
| `TC-20` | M3 — Profil Member & Asesmen | BVA (6 Titik) | BVA penuh (min-1..max+1) pada frekuensi latihan & usia | daysPerWeek: 0,1,2,6,7,8 & age: 13,14,15,89,90,91 | Batas dalam (1,2,6,7 & 14,15,89,90) -> 200; luar -> 400 | Tinggi | Live 12/12 PASS (seluruh titik batas eksak sesuai aturan) | **PASS** |
| `TC-21` | M3 — Profil Member & Asesmen | BVA (6 Titik) | BVA penuh (min-1..max+1) pada tinggi & berat badan | height: 119,120,121,229,230,231 & weight: 34,35,36,249,250,251 | Batas dalam -> 200; min-1 & max+1 -> 400 | Sedang | Live 12/12 PASS (seluruh titik batas tinggi & berat tepat) | **PASS** |
| `TC-22` | M4 — Kartu Anggota Digital | EP | Sinkronisasi identitas kartu anggota digital dengan MySQL | GET /api/auth/me & GET /api/memberships/my | memberId (TRISIS-...), nama, paket, status & validUntil sinkron | Sedang | Sinkron: TRISIS-M-2026-397, Paket Bulanan, Aktif, 6 Jan 2027 | **PASS** |
| `TC-23` | M4 — Kartu Anggota Digital | Security | Penerbitan token QR dinamis Kartu Presensi HMAC 60 detik | GET /api/checkins/token | HTTP 200, mode=HMAC_60S_DYNAMIC, format TRISIS-DYN-..., window=60s | Tinggi | HTTP 200, format valid, windowSeconds=60, expiresInSeconds=45 | **PASS** |
| `TC-24` | M4 — Kartu Anggota Digital | UI Visual (Chrome) | Tampilan Kartu 3D Flip & label jujur DEMO di MemberCardModal | Buka modal Kartu & klik Putar 3D di Chrome 157 | Kartu depan/belakang tampil, banner DEMO — BUKAN KARTU RESMI jelas | Sedang | Terverifikasi visual (m04_01 & m04_02), 0 console error | **PASS** |
| `TC-25` | M5 — Check-in & Riwayat | Decision Table / ST | Blokir check-in untuk member yang belum mengaktifkan paket | POST /api/checkins oleh akun status Belum Aktif + token sah | Ditolak HTTP 403 MEMBERSHIP_INACTIVE | Tinggi | HTTP 403 (MEMBERSHIP_INACTIVE) | **PASS** |
| `TC-26` | M5 — Check-in & Riwayat | Decision Table / EG | Check-in tanpa token & memakai token statis usang | checkInToken kosong & 'TRISIS-CHECKIN-BOOTH' | Kosong -> HTTP 400; Token statis lama -> HTTP 401 INVALID | Tinggi | Kosong -> HTTP 400; Statis -> HTTP 401 CHECKIN_TOKEN_INVALID | **PASS** |
| `TC-27` | M5 — Check-in & Riwayat | Decision Table / ST | Check-in sukses member aktif dengan token HMAC 60 detik | POST /api/checkins dengan token sah dari /checkins/token | HTTP 201 Created, tercatat di MySQL checkins dengan waktu WIB | Tinggi | HTTP 201: id chk_24386eed-..., 7 Des 2026 08.07 WIB | **PASS** |
| `TC-28` | M5 — Check-in & Riwayat | State Transition | Pencegahan check-in duplikat pada tanggal yang sama | POST /api/checkins kedua kali di hari yang sama | Ditolak HTTP 409 Conflict (alreadyCheckedIn=true) | Tinggi | HTTP 409: Anda sudah melakukan presensi check-in hari ini | **PASS** |
| `TC-29` | M5 — Check-in & Riwayat | State Transition | Riwayat kehadiran pribadi (/my) & reset simulasi harian | GET /checkins/my -> POST /reset-today -> GET /checkins/my | Tampil 1 entri milik user -> reset HTTP 200 -> bersih 0 entri | Sedang | Sebelum reset: 1 entri; Reset HTTP 200; Sesudah: 0 entri | **PASS** |
| `TC-30` | M6 — Rekomendasi Workout Split (RF) | EP | Inferensi Random Forest 100 pohon & pencatatan ke MySQL | GET /api/recommendations (member terautentikasi) | HTTP 200, MODEL_TRAINED, total voting 100 pohon, log di recommendation_logs | Tinggi | HTTP 200, totalTreeVotes=100, tercatat 1 baris di MySQL | **PASS** |
| `TC-31` | M6 — Rekomendasi Workout Split (RF) | EP | Sensitivitas prediksi terhadap perubahan profil pemula vs mahir | POST /recommendations/generate: pemula 2h vs mahir 5h | Distribusi probabilitas & split berubah adaptif sesuai profil | Sedang | Pemula -> Upper/Lower (38.6%); Mahir -> Push/Pull/Legs (50.3%) | **PASS** |
| `TC-32` | M6 — Rekomendasi Workout Split (RF) | Parity Contract | Paritas eksak 3 arah: Python .pkl == Server JS == Client JS | Suite ml-parity.test.js & client-server-parity.test.js (5 profil) | 0,00% selisih kelas & probabilitas pada 5 profil uji | Tinggi | 4/4 test paritas PASS dalam npm.cmd --prefix server test | **PASS** |
| `TC-33` | M6 — Rekomendasi Workout Split (RF) | Contract | Transparansi metrik evaluasi tanpa hardcode | GET /api/recommendations/metrics vs ml/reports/metrics.json | HTTP 200: Acc 64.6%, Macro F1 54.5%, Majority Baseline 58.0%, 3 kelas | Tinggi | HTTP 200 identik 100% dengan ml/reports/metrics.json | **PASS** |
| `TC-34` | M7 — Target Makronutrisi | EP | Akurasi BMR Mifflin-St Jeor, TDEE dinamis & rasio makro | Profil pria 80kg/178cm/25th/5h/muscle_building + unit test | BMR, TDEE, target kalori akurat; Protein+Karbo+Lemak = 100% | Tinggi | BMR=1793, TDEE=3092, Target=3392 kkal; unit test 5/5 PASS | **PASS** |
| `TC-35` | M7 — Target Makronutrisi | BVA | Batas aman kalori minimal (Safety Floor 1200 wanita / 1400 pria) | Wanita 42kg/150cm/fat_loss (live) & pria 48kg/fat_loss (unit) | Target kalori >= 1200 (wanita) & >= 1400 (pria) + disclaimer | Tinggi | Live wanita: 1200 kkal + disclaimer=true; unit pria 1400 PASS | **PASS** |
| `TC-36` | M7 — Target Makronutrisi | Parity Contract | Paritas kalkulator makro Backend vs Frontend & tampilan menu | client-server-parity.test.js + tab Nutrisi & Menu Chrome 157 | Angka makro Server == Client 100%; kartu menu lokal tampil rapi | Sedang | Parity PASS (1.58ms); visual m07_01 & m07_02 terverifikasi | **PASS** |
| `TC-37` | M8 — Detail Rencana Latihan | EP | Kesesuaian struktur jadwal mingguan per split dari API | POST /api/recommendations/generate (split PPL) | Array schedule berisi sesi harian, fokus otot, & daftar gerakan | Sedang | Split PPL kembalikan 5 sesi (Hari 1: Push Day A, 4 gerakan) | **PASS** |
| `TC-38` | M8 — Detail Rencana Latihan | Contract / DB | Integritas tabel master exercises di MySQL live | SELECT * FROM exercises pada DB trisis_gym | Minimal 8 gerakan inti ter-seed dengan otot target, set, rep | Sedang | 8 gerakan ter-seed lengkap (contoh: Barbell Bench Press) | **PASS** |
| `TC-39` | M8 — Detail Rencana Latihan | Contract & UI | Kelengkapan panduan teknik gerakan & modal ExerciseDetailModal | Cek EXERCISE_DATABASE & klik Barbell Bench Press di Chrome 157 | Semua gerakan >= 3 langkah teknik; modal detail tampil lengkap | Sedang | 13 panduan gerakan lengkap; visual modal m08_02 terverifikasi | **PASS** |
| `TC-40` | M9 — Manajemen Member (Admin) | Error Guessing / Negatif | Update parsial member (COALESCE) & penolakan ID fiktif di MySQL | PUT /api/memberships/:id (parsial) & PUT /api/memberships/usr_tidak_ada_999 | Parsial -> HTTP 200 (planName terjaga); ID fiktif -> HTTP 404 Not Found | Tinggi | Parsial 200 (OK), NAMUN ID fiktif di MySQL justru HTTP 200 (BUG-01) | **FAIL** |
| `TC-41` | M9 — Manajemen Member (Admin) | EP / RBAC | Login Admin & pembacaan seluruh daftar member MySQL | POST /auth/login (admin) -> GET /api/memberships/all | HTTP 200, tampil JOIN users+memberships+profiles+totalCheckIns | Tinggi | Login Admin HTTP 200; /memberships/all HTTP 200 (5 member) | **PASS** |
| `TC-42` | M9 — Manajemen Member (Admin) | EP / Error Guessing | Tambah member baru oleh Admin (valid, nama kosong, duplikat) | POST /api/memberships (kosong, valid, duplikat) | Kosong -> 400; Valid -> 201 atomik 3 tabel; Duplikat -> 409 | Tinggi | Kosong 400; Valid 201; Duplikat 409 terverifikasi live | **PASS** |
| `TC-43` | M9 — Manajemen Member (Admin) | Decision Table | Proteksi hapus akun Admin & hapus member valid (CASCADE) | DELETE /memberships/usr_admin_001, ID fiktif, & ID member uji | Admin -> 403 CANNOT_DELETE_ADMIN; fiktif -> 404; member -> 200 | Tinggi | Admin 403 (CANNOT_DELETE_ADMIN); Fiktif 404; Member uji 200 | **PASS** |
| `TC-44` | M9 — Manajemen Member (Admin) | RBAC / EP | Token booth kasir 60 detik, check-in manual & laporan kehadiran | GET /checkins/booth-token, POST /checkins/admin, GET /checkins/all | Booth token Admin 200 (Member 403); kasir 201/409/404; tampil di /all | Tinggi | Seluruh skenario booth-token, manual kasir & laporan lulus | **PASS** |
| `TC-45` | M10 — Dataset & Pengaturan Sistem | State Transition | Pembaruan CMS & pengaturan operasional gym persisten MySQL | PUT /api/gym-settings -> GET /api/gym-settings -> restore | HTTP 200, perubahan langsung persisten di MySQL & endpoint publik | Sedang | PUT 200, terverifikasi persisten di GET, lalu dikembalikan semula | **PASS** |
| `TC-46` | M10 — Dataset & Pengaturan Sistem | BVA (6 Titik) / Security | Proxy AI Coach (/api/coach & /status): tanpa kebocoran key & BVA 0..1001 char | GET /coach/status & POST /coach panjang 0, 1, 2, 999, 1000, 1001 + tanpa sesi | Tanpa API key leak; 1–1000 char -> 200; 0 & 1001 -> 400; tanpa sesi -> 401 | Tinggi | No key leak; BVA 6/6 PASS (0,1001->400; 1,2,999,1000->200); no auth->401 | **PASS** |
| `TC-47` | M10 — Dataset & Pengaturan Sistem | Contract | Sinkronisasi 3 artefak metrics.json (ml/ == server/ == client/) | Perbandingan isi 3 berkas metrics.json & kelengkapan field evaluasi | Identik 100% dan memuat majority_baseline, per_class, CM, cv_5fold, leakage | Sedang | 3 berkas identik (true) & seluruh field audit lengkap (true) | **PASS** |
| `TC-48` | M11 — Deployment & Mobile | UI Visual (Chrome) | Responsivitas mobile-first viewport 390×844 px & 320×640 px | Emulasi mobile Chrome 157 pada Dashboard Member | Bebas horizontal overflow (scrollWidth <= innerWidth) & 0 error | Tinggi | 390px: scrollWidth=390; 320px: scrollWidth=320; 0 console error | **PASS** |
| `TC-49` | M11 — Deployment & Mobile | Integration / DB | Integrasi full-stack lokal (Vite->Express->MySQL) & test:mysql | GET :5173/api/health & npm.cmd --prefix server run test:mysql | HTTP 200 mysql_connected; 3/3 tes transaksi & constraint MySQL PASS | Tinggi | HTTP 200 (76ms) mysql_connected; test:mysql 3/3 PASS (0.84s) | **PASS** |
| `TC-50` | M11 — Deployment & Mobile | Regresi / Build | Suite regresi backend (server test), linter & production build | server test, client lint (oxlint), & client build (Vite 8) | Seluruh unit/integration/parity PASS, 0 lint warnings, build < 150 kB | Tinggi | server test 25/25 PASS; oxlint 0 warning; build Exit 0 (101.70 kB) | **PASS** |

## 1.4 Laporan Hasil Pengujian Fungsional & Daftar Temuan Defect

| Total Test Case | Lulus (`PASS`) | Gagal (`FAIL`) | Persentase Kelulusan |
| :---: | :---: | :---: | :---: |
| **50** | **49** | **1** | **`98.0%`** |

### Daftar Temuan (*Defect*)

| ID | Test Case | Severity | Keterangan |
| :---: | :---: | :---: | :--- |
| **`BUG-01`** | `TC-40` | **Major** | Endpoint PUT /api/memberships/:id pada mode MySQL live mengembalikan HTTP 200 OK alih-alih HTTP 404 Not Found ketika diberi ID member fiktif (usr_tidak_ada_999), karena cabang if (isDbConnected) pada server/src/controllers/membershipController.js baris 214–228 belum memeriksa keberadaan baris user sebelum menjalankan UPDATE. |

> **Keputusan Pengujian Fungsional (Iterasi 1 → Final Regresi):** Pada iterasi 1 (50 TC), `BUG-01` tercatat gagal (`49/50 PASS`). Setelah perbaikan `BUG-01` dan `BUG-02` serta perluasan menjadi 89 TC pada `Pengujian_Fungsional_BlackBox_Trisis_Gym.xlsx`, seluruh **86 TC yang dieksekusi lulus (`0 FAIL`, `3 BELUM DIUJI`: `TC-11`, `TC-88`, `TC-89`)** sehingga fungsionalitas lokal **DAPAT DITERIMA**, dengan tahapan lanjutan berupa UAT bersama pengelola Trisis Gym dan penyelesaian gerbang cloud/APK sebelum *go-live* produksi.

---

# BAGIAN 02 — PENGUJIAN KELAYAKAN SISTEM (*FEASIBILITY ANALYSIS*)

## 2.1 Evaluasi Enam Aspek Kelayakan Sistem (Trisis Gym Centre)

| No | Aspek Kelayakan | Pertanyaan Kunci | Kondisi Faktual & Indikator Trisis Gym | Status Aspek | Syarat / Mitigasi |
| :-: | :--- | :--- | :--- | :---: | :--- |
| 1 | **Teknis (Technical)** | Apakah teknologi, infrastruktur & integrasi memadai? | Stack 100% open-source stabil (React 19 + Vite 8 + Express 5 + MySQL 8.0.30 tanpa ORM + scikit-learn). Terbukti 49/50 TC lulus, 0 console error, responsif 320/390px, bundle 101,70 kB. Keterbatasan: database cloud Railway trial kedaluwarsa (butuh MySQL cloud aktif untuk redeploy Vercel) dan APK Capacitor belum dibangun (Phase 6D). | **LAYAK (Lokal) / BERSYARAT (Cloud)** | Sediakan instance MySQL cloud persisten & setel JWT_SECRET acak >= 32 karakter sebelum redeploy produksi Vercel. |
| 2 | **Ekonomi (Economic)** | Apakah estimasi manfaat lebih besar daripada biaya? | Estimasi akademis (bukan laporan keuangan resmi mitra): Biaya implementasi Tahun 1 Rp 8.500.000 (domain, cloud MySQL/hosting, 1 tablet kasir, pelatihan & pemeliharaan; pengembangan Rp 0 karena proyek akademik) vs estimasi manfaat Rp 10.200.000/th (hemat cetak kartu/log manual, efisiensi rekap kasir, retensi member) -> ROI +20,0%/th, BEP ~0,83 tahun (~10 bulan), manfaat tak berwujud rata-rata 4,0/5. | **LAYAK** | Validasi angka biaya operasional aktual bersama pemilik Trisis Gym Centre sebelum komitmen langganan cloud tahunan. |
| 3 | **Operasional (Operational)** | Apakah operasi harian gym tetap berjalan lancar? | Antarmuka berbahasa Indonesia mobile-first & Panel Admin intuitif (status buka, okupansi, daftar member, token booth HMAC 60 detik). Namun belum terintegrasi POS/turnstile fisik, sehingga kasir membutuhkan SOP presensi & pelatihan singkat, dan member perlu koneksi internet/smartphone. | **LAYAK BERSYARAT** | Susun SOP kasir & panduan singkat member, sediakan 1 perangkat/tablet meja kasir, dan lakukan sesi pelatihan staf sebelum go-live. |
| 4 | **Organisasi (Managerial)** | Apakah dukungan pemangku kepentingan & SDM memadai? | Sesuai kebutuhan operasional Trisis Gym Centre Bogor untuk digitalisasi kartu member, presensi, dan panduan latihan pemula. Pembagian peran Admin/Kasir vs Member sudah tegas (RBAC). Potensi resistensi perpindahan dari catatan manual dapat dimitigasi dengan pendampingan transisi paralel. | **LAYAK** | Tetapkan penanggung jawab (admin/owner) sebagai project champion selama masa transisi 1 bulan pertama. |
| 5 | **Jadwal (Schedule)** | Apakah target waktu penyelesaian realistis terhadap tenggat? | Total durasi pengerjaan terstruktur dalam 6 tahap WBS = 11 minggu (Okt–Des 2026) dibanding tenggat semester 13 minggu -> tersedia cadangan waktu (buffer) 2 minggu untuk perbaikan BUG-01, Regression Test, dan UAT. | **LAYAK** | Jaga disiplin penyelesaian perbaikan BUG-01 dan sesi UAT pada minggu ke-10 s.d. ke-11 agar tidak menggerus buffer. |
| 6 | **Hukum & Kepatuhan (Legal)** | Apakah sistem patuh terhadap regulasi & lisensi? | Password di-hash bcrypt, sesi cookie HttpOnly, seluruh library berlisensi open-source sah (MIT/BSD), dan label DEMO serta penafian non-klinis sudah terpasang. Karena sistem menyimpan data pribadi & biometrik (email, WA, foto, berat/tinggi, catatan medis), penerapan produksi wajib mematuhi UU No. 27 Tahun 2022 (UU PDP) dan UU ITE. | **LAYAK BERSYARAT** | Wajib siapkan lembar persetujuan privasi (informed consent), kebijakan retensi & penghapusan data (UU PDP) sebelum impor data member asli, serta tinjauan pelatih kompeten untuk rekomendasi latihan. |

## 2.2 Analisis Kelayakan Ekonomi (Estimasi Akademis)

> *Catatan Kepatuhan (`AGENTS.md`):* Seluruh angka biaya dan manfaat berikut adalah **estimasi simulasi akademis** untuk skala gym lokal menengah (bukan laporan keuangan resmi Trisis Gym Centre). Pengembangan aplikasi bernilai Rp 0 karena dilaksanakan sebagai proyek akademik internal.

| Komponen Estimasi | Nilai (Rp) | Kategori |
| :--- | ---: | :---: |
| Domain & Sertifikat SSL (1 tahun) | Rp 300.000 | Biaya Tahun 1 |
| Hosting Cloud & Managed MySQL Persisten (12 bulan) | Rp 2.400.000 | Biaya Tahun 1 |
| Perangkat Tablet Stand Meja Kasir QR (1 unit) | Rp 2.800.000 | Biaya Tahun 1 |
| Pelatihan Kasir. SOP & Pemeliharaan Tahun 1 | Rp 3.000.000 | Biaya Tahun 1 |
| **Total Estimasi Biaya Tahun 1** | **Rp 8.500.000** | **Cost** |
| Penghematan cetak kartu member fisik & buku log presensi manual | Rp 1.800.000 | Manfaat / Tahun |
| Efisiensi waktu kerja rekap kehadiran & pengecekan masa aktif kasir | Rp 3.600.000 | Manfaat / Tahun |
| Peningkatan retensi member (asumsi konservatif +4 perpanjangan/bln × Rp 100rb) | Rp 4.800.000 | Manfaat / Tahun |
| **Total Estimasi Manfaat per Tahun** | **Rp 10.200.000** | **Benefit** |

- **ROI Tahun 1:** `(10.200.000 - 8.500.000) / 8.500.000 × 100%` = **`+20.0%`**
- **Break-Even Point (BEP):** `8.500.000 / 10.200.000` = **`0.83 tahun` (~10 bulan)** *(ambang layak `< 2 tahun` → **LAYAK**)*
- **Manfaat Tak Berwujud (Skala 1–5):** Citra modern gym (`4/5`), Kecepatan layanan presensi & cek masa aktif (`4/5`), Edukasi kebugaran & nutrisi member (`4/5`).

## 2.3 Analisis Kelayakan Jadwal (WBS & Buffer)

| Tahap Pengembangan (WBS) | Durasi (Minggu) | Keterangan Aktivitas |
| :--- | :---: | :--- |
| 1. Kebutuhan, PRD & UI Guideline | 2.0 | Audit kebutuhan Trisis Gym, penyusunan PRD.md, UI-GUIDELINE.md & IMPLEMENTATION_PLAN.md |
| 2. Desain ERD & Frontend Phase 6A | 2.0 | Perancangan 7 tabel MySQL, desain mobile-first React + Tailwind & validasi alur UX |
| 3. Pipeline ML Random Forest & Makro | 1.5 | Pelatihan RF 100 pohon (scikit-learn), evaluasi jujur & kalkulator Mifflin-St Jeor |
| 4. Backend Express 5 + MySQL & Integrasi | 2.5 | 28 endpoint REST API tanpa ORM, auth Google/HttpOnly, HMAC 60s, Profil 2 kategori & Admin |
| 5. Pengujian Black-Box, Audit & Perbaikan | 1.5 | Eksekusi 50 TC (EP/BVA/DT/ST), audit keamanan T1–T9, perbaikan BUG-01 & Regression Test |
| 6. UAT Mitra, Deploy Produksi & Finalisasi | 1.5 | Uji terima pengguna (UAT), penyetelan cloud MySQL/Vercel, SOP & serah terima laporan |
| **TOTAL DURASI RENCANA** | **11.0 minggu** | **Tenggat Semester 13,0 minggu → Buffer 2,0 minggu → LAYAK** |

## 2.4 Instrumen Penilaian Kelayakan (Skoring Berbobot)

| Aspek | Bobot | Skor (1–5) | Nilai (Skor × Bobot) | Dasar Penilaian Faktual |
| :--- | :---: | :---: | :---: | :--- |
| **Teknis** | 20% | 4 | `0.80` | Stack stabil & 49/50 TC lulus; butuh MySQL cloud & Phase 6D Capacitor untuk produksi penuh. |
| **Ekonomi** | 25% | 4 | `1.00` | Open-source tanpa biaya lisensi; estimasi akademis ROI +20%/th & BEP ~0,83 tahun (< 2 th). |
| **Operasional** | 15% | 3 | `0.45` | UI & Panel Admin siap; perlu SOP kasir, pelatihan staf & 1 tablet meja kasir (non-POS fisik). |
| **Organisasi** | 15% | 4 | `0.60` | Selaras kebutuhan Trisis Gym Centre dengan pemisahan peran Admin vs Member yang tegas. |
| **Jadwal** | 15% | 4 | `0.60` | Rencana WBS 11 minggu vs tenggat 13 minggu (tersedia buffer 2 minggu). |
| **Hukum & Kepatuhan** | 10% | 3 | `0.30` | Bcrypt/HttpOnly & disclaimer aktif; perlu consent UU PDP & tinjauan pelatih sebelum data asli. |
| **TOTAL** | **100%** | **—** | **`3.75`** | **Ambang: ≥ 3,00 LAYAK \| 2,00–2,99 LAYAK BERSYARAT \| < 2,00 TIDAK LAYAK** |

> **Keputusan Akhir Kelayakan Sistem:** Secara skor tertimbang (`3,75 ≥ 3,00`) sistem memenuhi kategori **LAYAK**, namun karena 2 aspek (*Operasional* & *Hukum*) berstatus bersyarat dan terdapat 1 defect fungsional (`BUG-01`), keputusan implementasi ditetapkan **LAYAK BERSYARAT** dengan 4 syarat sebelum *go-live* produksi:
> 1. Memperbaiki `BUG-01` (`PUT /api/memberships/:id` mode MySQL) dan lulus *Regression Test*;
> 2. Menyediakan database MySQL cloud persisten serta menyetel `JWT_SECRET` acak produksi Vercel;
> 3. Menyiapkan persetujuan privasi (*informed consent*) & kebijakan retensi data sesuai **UU PDP** sebelum mengimpor data member asli;
> 4. Menyusun SOP kasir/pelatihan staf & tinjauan pelatih kompeten atas rekomendasi program latihan.

## 2.5 Hubungan Pengujian Fungsional & Pengujian Kelayakan Sistem

| Dimensi | Pengujian Kelayakan Sistem | Pengujian Fungsional (Black-Box) |
| :--- | :--- | :--- |
| **Fokus** | Apakah proyek Trisis Gym App layak dibangun & dioperasikan? | Apakah 11 modul Trisis Gym App bekerja benar sesuai PRD & API Spec? |
| **Waktu** | Tahap pra-analisis, tinjauan tengah proyek, & sebelum go-live produksi | Selama & sesudah pengembangan tiap iterasi modul (7–8 Des 2026) |
| **Teknik** | Analisis 6 aspek, WBS jadwal, estimasi ROI/BEP, & Skoring Berbobot | Black-Box: EP, BVA 6 titik, Decision Table, State Transition, Error Guessing |
| **Keluaran** | Skor 3,75 -> LAYAK BERSYARAT (4 syarat wajib sebelum produksi) | 50 Test Case (49 PASS, 1 FAIL = 98,0%) + 1 Defect (BUG-01 Major) |
| **Konsekuensi** | Proyek layak dilanjutkan ke produksi setelah syarat operasional & UU PDP terpenuhi | Sistem dapat diterima setelah BUG-01 diperbaiki + Regression Test + UAT |

## 2.6 Kesimpulan & Bukti Verifikasi Pendukung

- **Pengujian Fungsional:** Sebanyak **49 dari 50 Test Case (`98,0%`) lulus (`PASS`)** melalui verifikasi live Express 5 + MySQL `8.0.30` (termasuk 35/35 titik EP & BVA 6 titik), suite otomatis (`server test 25/25`, `test:mysql 3/3`, `oxlint 0 warning`, `vite build 101,70 kB`), dan Headless Chrome `157` (`0` console error, responsif `390px` & `320px` bebas horizontal overflow). Satu cacat nyata (**`BUG-01`**, *Major*) ditemukan dan terdokumentasi untuk perbaikan & *regression test*.
- **Pengujian Kelayakan:** Skor tertimbang **`3,75 / 5,00`** dengan keputusan **LAYAK BERSYARAT** untuk operasional produksi Trisis Gym Centre setelah 4 syarat teknis, operasional, dan UU PDP dipenuhi.
- **Kebersihan Basis Data MySQL (`trisis_gym`):** Identik 100% sebelum dan sesudah seluruh rangkaian pengujian (`users=6, memberships=5, profiles=5, checkins=2, gym_settings=1, exercises=8, recommendation_logs=4`).
- **Catatan Keterbatasan Jujur:** Interaksi popup Google OAuth riil memerlukan browser interaktif non-headless (validasi token backend sudah diuji `PASS` pada `TC-07`), dan redeploy produksi Vercel serta build APK Capacitor (Phase 6D) belum dilaksanakan karena menunggu persetujuan gerbang proyek.

---

# LAMPIRAN — BUKTI TAMPILAN APLIKASI PER MODUL (FORMAT 6 KOLOM + 30 SCREENSHOT NYATA)

### Modul 1 — Autentikasi dan Hak Akses

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Melakukan Login Member** | ![Melakukan Login Member](screenshots_blackbox/m01_01_login_member.png) | Memasukkan email & kata sandi valid pada halaman login (/login), lalu menekan Masuk ke Dashboard. | Kredensial divalidasi bcrypt, cookie HttpOnly terpasang, dan pengguna diarahkan ke Dashboard Member. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Validasi Login Gagal & Lockout** | ![Validasi Login Gagal & Lockout](screenshots_blackbox/m01_04_login_error.png) | Memasukkan kata sandi salah (1x di UI & 6x beruntun di API). | Muncul pesan generik anti-enumeration (HTTP 401) dan penguncian percobaan ke-6 (HTTP 429). | [✓] Valid<br>[ ] Tidak Valid |
| 3 | **Mendaftar Akun Member Baru** | ![Mendaftar Akun Member Baru](screenshots_blackbox/m01_02_register_modal.png) | Menekan Daftar Member di halaman utama, mengisi form buat akun dulu atau memilih Daftar dengan Google. | Akun member dibuat (HTTP 201) dengan status Belum Aktif; duplikat (409), email admin (403) & token Google palsu (401) ditolak. | [✓] Valid<br>[ ] Tidak Valid |
| 4 | **Login Admin & Isolasi RBAC** | ![Login Admin & Isolasi RBAC](screenshots_blackbox/m01_03_login_admin.png) | Masuk lewat portal admin (/admin) & menguji akses member biasa ke endpoint admin. | Admin masuk ke Panel Pengelola (HTTP 200); member biasa ditolak HTTP 403 Forbidden. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 2 — Dashboard Member

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Halaman Utama (Landing Page)** | ![Halaman Utama (Landing Page)](screenshots_blackbox/m02_01_landing_page.png) | Membuka halaman utama (/) tanpa login untuk melihat status gym & harga paket. | Status buka, okupansi live, dan tarif MySQL tampil normal tanpa noise error 401. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Dashboard Akun Baru / Belum Aktif** | ![Dashboard Akun Baru / Belum Aktif](screenshots_blackbox/m02_02_dashboard_unpaid.png) | Masuk sebagai member baru yang belum mengaktifkan paket & belum melengkapi WA. | Tampil banner lengkapi profil Google dan panel pilihan 3 paket dengan status jujur Belum Aktif. | [✓] Valid<br>[ ] Tidak Valid |
| 3 | **Aktivasi Paket Membership Demo** | ![Aktivasi Paket Membership Demo](screenshots_blackbox/m02_03_payment_modal.png) | Memilih paket Bulanan di modal pembayaran & menekan Konfirmasi & Simulasi Bayar Midtrans. | Label DEMO tampil jelas, paket diaktifkan lewat POST /memberships/activate (HTTP 200, +30 hari). | [✓] Valid<br>[ ] Tidak Valid |
| 4 | **Dashboard Member Aktif** | ![Dashboard Member Aktif](screenshots_blackbox/m02_04_dashboard_active.png) | Melihat halaman Beranda setelah paket membership aktif. | Status berubah Aktif, ring kehadiran mingguan & tombol Scan QR Presensi terbuka. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 3 — Profil Member dan Asesmen Kebugaran

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Profil Umum & Foto Avatar** | ![Profil Umum & Foto Avatar](screenshots_blackbox/m03_01_profile_general.png) | Mengubah nama, email, WA, kontak darurat, alamat & foto avatar pada tab Profil Umum. | Data tersimpan ke MySQL users (HTTP 200), cookie JWT di-refresh saat email ganti, SVG/XSS ditolak (400). | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Profil Kebugaran & Validasi BVA** | ![Profil Kebugaran & Validasi BVA](screenshots_blackbox/m03_02_profile_fitness.png) | Memperbarui usia, tinggi, berat, tujuan & frekuensi di tab Profil Kebugaran (termasuk uji BVA 6 titik). | Data valid tersimpan di MySQL profiles (200) beserta WHO/Broca otomatis; input di luar batas ditolak (400). | [✓] Valid<br>[ ] Tidak Valid |
| 3 | **Estimasi Fisiologis ML Read-Only** | ![Estimasi Fisiologis ML Read-Only](screenshots_blackbox/m03_03_profile_physiology_readonly.png) | Memeriksa nilai Body Fat %, Water Intake, dan Resting BPM pada tab Profil Kebugaran. | Ketiga parameter dihitung otomatis sistem dalam mode baca-saja (read-only) dan tersimpan di MySQL. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 4 — Kartu Anggota Digital

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Kartu Digital Sisi Depan** | ![Kartu Digital Sisi Depan](screenshots_blackbox/m04_01_member_card_front.png) | Membuka modal Kartu Member 3D dari Header atau tab Profil Umum. | Identitas TRISIS-..., status AKTIF, masa berlaku & banner DEMO — BUKAN KARTU RESMI tampil jelas. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Flip 3D & QR Sisi Belakang** | ![Flip 3D & QR Sisi Belakang](screenshots_blackbox/m04_02_member_card_back.png) | Menekan tombol Putar 3D untuk membalik kartu anggota digital. | Kartu berputar 180 derajat menampilkan kode QR verifikasi sisi belakang. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 5 — Check-in, Kehadiran, dan Riwayat Aktivitas

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Modal Presensi QR HMAC 60 Detik** | ![Modal Presensi QR HMAC 60 Detik](screenshots_blackbox/m05_01_checkin_modal.png) | Membuka modal Scan QR Presensi dari Dashboard Member aktif. | Token dinamis HMAC-SHA256 60 detik (TRISIS-DYN-...) diterbitkan server lengkap dengan timer & label Simulasi. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Konfirmasi Check-In & Anti-Duplikat** | ![Konfirmasi Check-In & Anti-Duplikat](screenshots_blackbox/m05_02_checkin_success.png) | Menekan Verifikasi Presensi Kasir (Bip!) dan menguji check-in ganda di hari yang sama. | Check-in pertama dicatat (HTTP 201); duplikat hari sama ditolak (409); akun belum aktif ditolak (403). | [✓] Valid<br>[ ] Tidak Valid |
| 3 | **Riwayat Aktivitas Member** | ![Riwayat Aktivitas Member](screenshots_blackbox/m05_03_activity_history.png) | Membuka menu Aktivitas setelah presensi berhasil dicatat. | Riwayat kehadiran pribadi tampil kronologis & terisolasi per user login. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 6 — Rekomendasi Workout Split (Random Forest)

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Prediksi Workout Split 100 Pohon** | ![Prediksi Workout Split 100 Pohon](screenshots_blackbox/m06_01_rf_split.png) | Membuka menu Rekomendasi (tab Workout Split) berdasarkan 12 parameter profil member. | Menampilkan split terpilih, confidence, distribusi voting 100 pohon (paritas 3 arah eksak) & log MySQL. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Lab ML & Transparansi Evaluasi** | ![Lab ML & Transparansi Evaluasi](screenshots_blackbox/m06_02_rf_evaluation.png) | Membuka tab Lab & Simulasi ML untuk meninjau traversal pohon & metrik evaluasi. | Metrik dibaca langsung dari metrics.json (Akurasi 64,6%, Majority Baseline 58,0%, peringatan kelas Upper/Lower). | [✓] Valid<br>[ ] Tidak Valid |

### Modul 7 — Perhitungan Target Makronutrisi

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Kalkulator Kalori & Makro** | ![Kalkulator Kalori & Makro](screenshots_blackbox/m07_01_macronutrients.png) | Membuka tab Nutrisi & Menu untuk memeriksa BMR Mifflin-St Jeor, TDEE dinamis & makro. | Kalori & Protein/Karbo/Lemak akurat, safety floor 1200/1400 kkal terjaga & disclaimer non-klinis tampil. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Rekomendasi Menu Lokal Harian** | ![Rekomendasi Menu Lokal Harian](screenshots_blackbox/m07_02_meal_plan.png) | Melihat rincian jadwal 4 waktu makan harian berbasis pangan lokal. | Porsi & komposisi makro tiap waktu makan tampil proporsional sesuai target kalori. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 8 — Detail Rencana Latihan

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Jadwal Latihan Mingguan Per Split** | ![Jadwal Latihan Mingguan Per Split](screenshots_blackbox/m08_01_workout_schedule.png) | Membuka daftar sesi latihan harian (H1..H5) pada tab Workout Split. | Menampilkan kelompok otot, gerakan, set & repetisi selaras split serta tabel MySQL exercises (8 gerakan). | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Modal Panduan Detail Gerakan** | ![Modal Panduan Detail Gerakan](screenshots_blackbox/m08_02_exercise_detail_modal.png) | Mengklik item gerakan Barbell Bench Press pada kartu jadwal latihan. | Modal menampilkan anatomi otot primer/sekunder, volume set/rep, istirahat, langkah teknik & tips aman. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 9 — Manajemen Member dan Laporan Kehadiran (Admin)

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Daftar Member di Panel Admin** | ![Daftar Member di Panel Admin](screenshots_blackbox/m09_01_admin_members.png) | Membuka tab Member pada Panel Pengelola & Kasir untuk mencari/memfilter anggota. | Seluruh member hasil JOIN MySQL tampil lengkap dengan status jujur Aktif/Belum Aktif/Kadaluarsa. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Tambah Member & Proteksi Hapus Admin** | ![Tambah Member & Proteksi Hapus Admin](screenshots_blackbox/m09_02_admin_add_member.png) | Menambah member baru lewat modal Tambah Member & menguji penghapusan member vs admin. | Tambah valid 201 (kosong 400, duplikat 409); hapus member 200; hapus admin ditolak 403 CANNOT_DELETE_ADMIN. | [✓] Valid<br>[ ] Tidak Valid |
| 3 | **Update Member & Validasi ID Fiktif** | ![Update Member & Validasi ID Fiktif](screenshots_blackbox/m09_01_admin_members.png) | Memperbarui status parsial member & menguji PUT /api/memberships/usr_tidak_ada_999 di MySQL live. | Parsial valid (planName terjaga), NAMUN ID fiktif seharusnya ditolak HTTP 404 (Aktual: HTTP 200 -> BUG-01). | [ ] Valid<br>[✓] Tidak Valid |
| 4 | **Monitor Presensi & Token Booth 60s** | ![Monitor Presensi & Token Booth 60s](screenshots_blackbox/m09_03_admin_attendance.png) | Membuka tab Presensi untuk melihat Token Meja Kasir HMAC 60 detik & log kehadiran. | Token booth 60s aktif khusus Admin (member ditolak 403); presensi manual kasir 201/409/404 berjalan normal. | [✓] Valid<br>[ ] Tidak Valid |

### Modul 10 — Dataset, Evaluasi Model, dan Pengaturan Sistem

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Operasional & Broadcast Pengumuman** | ![Operasional & Broadcast Pengumuman](screenshots_blackbox/m10_01_admin_settings_cms.png) | Mengubah status buka, okupansi & teks siaran pada tab Operasional & Dashboard. | Perubahan tersimpan persisten di MySQL gym_settings (HTTP 200) & langsung tampil di halaman publik. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Konten Beranda & Harga Paket (CMS)** | ![Konten Beranda & Harga Paket (CMS)](screenshots_blackbox/m10_03_admin_landing_cms.png) | Membuka tab Konten Beranda & Harga untuk meninjau tarif 3 paket membership. | Konfigurasi CMS & tarif paket tersimpan di cms_json MySQL dan sinkron ke seluruh aplikasi. | [✓] Valid<br>[ ] Tidak Valid |
| 3 | **Proxy Konsultasi AI Coach (/api/coach)** | ![Proxy Konsultasi AI Coach (/api/coach)](screenshots_blackbox/m10_02_ai_coach_modal.png) | Membuka modal Tanya Coach AI, mengirim pertanyaan valid & menguji batas 0..1001 karakter. | Jawaban tampil tanpa kebocoran API key di browser; BVA 1–1000 char lulus (0 & 1001 ditolak HTTP 400). | [✓] Valid<br>[ ] Tidak Valid |

### Modul 11 — Deployment Cloud & Responsivitas Mobile

| No | Komponen yang Diuji | Tampilan Aplikasi | Aktivitas | Hasil yang Diharapkan | Kesimpulan |
| :-: | :--- | :---: | :--- | :--- | :---: |
| 1 | **Responsivitas Mobile 390×844 px** | ![Responsivitas Mobile 390×844 px](screenshots_blackbox/m11_01_mobile_390px.png) | Menguji tampilan Dashboard Member & BottomNav pada emulasi layar 390×844 px di Chrome 157. | Tata letak mobile-first rapi, scrollWidth=390 (tanpa horizontal overflow), dan 0 console error. | [✓] Valid<br>[ ] Tidak Valid |
| 2 | **Responsivitas Mobile 320×640 px** | ![Responsivitas Mobile 320×640 px](screenshots_blackbox/m11_02_mobile_320px.png) | Menguji tampilan layar minimum 320×640 px + verifikasi lint, build & suite uji otomatis. | scrollWidth=320 (bebas overflow), oxlint 0 warning, vite build 101,70 kB, server test 25/25 & test:mysql 3/3 PASS. | [✓] Valid<br>[ ] Tidak Valid |
