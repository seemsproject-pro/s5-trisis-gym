# PANDUAN & NASKAH LENGKAP REKAMAN VIDEO DEMO PROYEK UTS
## MATA KULIAH: PEMROGRAMAN WEB 3 — STIKOM EL RAHMA

> **Catatan Snapshot Versi:** Naskah demo ini merupakan **snapshot versi front-end only (Phase 6A)** pada masa pengumpulan UTS Pemrograman Web 3. Tautan live `https://client-nine-lake-10.vercel.app` saat ini sudah menayangkan **versi full-stack** (React + Express.js + MySQL + Random Forest).

**Nama Mahasiswa :** Muhammad Syams Dzulqarnain  
**NIM            :** 2411070084  
**Angkatan       :** IT 7  
**Dosen Pengampu :** Muhammad Akbar Firdaus, S.Kom  
**Aplikasi       :** Trisis Gym Member Web Application (Front-End Only)  

---

### PETUNJUK SEBELUM MEREKAM:
1. Buka peramban (Chrome / Edge) pada alamat website yang sudah live di Vercel: **`https://client-nine-lake-10.vercel.app`** (atau via `http://localhost:5173`).
2. Tekan `F12` lalu aktifkan mode **Toggle Device Toolbar** (pilih ukuran ponsel seperti **iPhone 14 Pro / 393 x 852 px** atau **Pixel 7**) agar tampilan mobile-first terlihat proporsional dan rapi.
3. Rekam menggunakan OBS Studio, Bandicam, atau Windows Game Bar (`Win + Alt + R`).
4. *Catatan dari Dosen:* **Tidak wajib on-camera**, yang terpenting suara Anda jelas dan layar aplikasi terlihat dengan baik.

---

## 🎬 ALUR SKENARIO DAN NASKAH BICARA (SCRIPT REKAMAN)

---

### MENIT 00:00 – 01:00 | BAB 1: PEMBUKAAN & IDENTITAS MAHASISWA
**Aksi di Layar:**
Tampilkan halaman awal / landing login Trisis Gym.

**Naskah yang Dibacakan:**
> *"Assalamu’alaikum Warahmatullahi Wabarakatuh. Selamat pagi / siang / sore kepada Bapak Muhammad Akbar Firdaus, S.Kom selaku dosen pengampu mata kuliah Pemrograman Web 3 di STIKOM El Rahma Bogor.*
> 
> *Perkenalkan, nama saya **Muhammad Syams Dzulqarnain**, dengan NIM **2411070084**, dari angkatan **IT 7**, Program Studi Teknik Informatika.*
> 
> *Pada kesempatan kali ini, saya akan mendemonstrasikan proyek Ujian Tengah Semester (UTS) saya yang berjudul: **Trisis Gym Member Web Application — Aplikasi Kebugaran Mobile-First Interaktif Berbasis Front-End dan Data Dummy**.*
> 
> *Video ini dibuat untuk memenuhi instruksi tugas proyek UTS Pemrograman Web 3."*

---

### MENIT 01:00 – 02:15 | BAB 2: TUJUAN APLIKASI & BATASAN FRONT-END ONLY
**Aksi di Layar:**
Arahkan kursor ke logo Trisis Gym dan tunjukkan tampilan antarmuka yang bersih dan bernuansa dark mode.

**Naskah yang Dibacakan:**
> *"Tujuan utama dari pembuatan aplikasi ini adalah menyelesaikan permasalahan yang sering dialami oleh anggota gym, khususnya para pemula di Trisis Gym. Banyak member merasa bingung bagaimana membagi jadwal latihan mingguan (*workout split*) dan bagaimana menghitung target nutrisi kalori harian yang sesuai dengan berat badan dan postur tubuh mereka.*
> 
> *Sesuai dengan ketentuan dan arahan dari Pak Akbar, ruang lingkup proyek UTS Pemrograman Web 3 ini berfokus pada **Front-End Only**, karena materi kuliah kita sejauh ini baru mencakup sisi antarmuka dan belum membahas integrasi basis data server.*
> 
> *Oleh karena itu, seluruh data yang diolah dan ditampilkan di dalam aplikasi ini menggunakan **data dummy (data contoh)** yang disusun secara modular dalam bentuk array dan objek JavaScript statis serta berkas JSON lokal. Aplikasi ini tidak terhubung ke database eksternal dan dapat berjalan mandiri secara offline maupun saat di-deploy ke hosting Vercel."*

---

### MENIT 02:15 – 03:15 | BAB 3: TEKNOLOGI & TOOLS YANG DIGUNAKAN
**Aksi di Layar:**
Buka tab `package.json` di VS Code secara singkat (15 detik) atau jelaskan langsung di browser.

**Naskah yang Dibacakan:**
> *"Untuk teknologi yang saya gunakan dalam membangun aplikasi ini antara lain:*
> 1. *Bahasa Pemrograman: **JavaScript ES6+**.*
> 2. *Library Antarmuka: **React.js versi 19** dengan pendekatan Functional Components dan React Hooks seperti `useState`, `useEffect`, dan `useMemo`.*
> 3. *Build Tool & Bundler: **Vite**, yang membuat proses kompilasi kode dan hot-reload sangat responsif.*
> 4. *Styling Framework: **Tailwind CSS versi 4**, untuk styling utilitas dengan palet modern dark theme dan aksen amber gold khas Trisis Gym.*
> 5. *Icon Library: **Lucide React**, untuk ikon navigasi yang clean dan konsisten.*
> 6. *Manajemen State: Menggunakan React State dan **Browser LocalStorage** untuk menyimpan perubahan data dummy sementara."*

---

### MENIT 03:15 – 05:00 | BAB 4: DEMONSTRASI FITUR 1 (LOGIN & DASHBOARD MEMBER)
**Aksi di Layar:**
1. Klik tombol **"Masuk Akun Demo (Budi Santoso)"**.
2. Masuk ke halaman **Dashboard**.
3. Gulir ke bawah, perlihatkan:
   - Banner Pengumuman Gym
   - Kartu Membership Digital
   - Widget Total Hadir dan Streak Latihan
   - Tombol Presensi QR

**Naskah yang Dibacakan:**
> *"Baik, sekarang kita masuk ke demonstrasi fitur aplikasi secara langsung.*
> 
> *Di halaman awal, kita disediakan fitur **Masuk Cepat Demo**. Ketika saya klik masuk, sesi demo langsung aktif di sisi klien tanpa perlu memanggil server login.*
> 
> *Di halaman utama Dashboard, member dapat melihat rangkuman status keanggotaannya. Misalnya akun demo atas nama Budi Santoso memiliki status **Aktif (Paket Bulanan)**.*
> 
> *Di bagian presensi, terdapat fitur **Presensi QR Kasir**. Ketika member tiba di gym, mereka cukup menekan tombol 'Buka QR Presensi', dan sistem akan memunculkan kode QR unik yang dapat di-scan oleh staf kasir. Di samping itu, sistem menghitung statistik kehadiran, misalnya Budi sudah hadir sebanyak 12 kali dengan streak latihan konsisten."*

---

### MENIT 05:00 – 06:15 | BAB 5: DEMONSTRASI FITUR 2 (PROFIL & KALKULATOR BMI)
**Aksi di Layar:**
1. Klik navigasi tab **"Profil"**.
2. Ubah nilai **Berat Badan** (misal dari 68 kg menjadi 75 kg) atau **Tinggi Badan**.
3. Tunjukkan perubahan angka **BMI** dan status kategori (Normal / Ideal) secara instan.
4. Klik tombol **"Simpan Perubahan"**.

**Naskah yang Dibacakan:**
> *"Sekarang kita beralih ke tab **Profil Kebugaran**.*
> 
> *Di tab ini, member dapat melihat dan memperbarui data fisik mereka seperti Usia, Jenis Kelamin, Tinggi Badan, dan Berat Badan. Fitur ini dilengkapi dengan **Kalkulator BMI Real-Time**. Sebagai contoh, jika berat badan saya ubah menjadi 75 kg, maka nilai BMI dan status kategorinya akan langsung terkalkulasi secara otomatis di layar.*
> 
> *Ketika saya menekan tombol 'Simpan Perubahan', data dummy ini tersimpan ke LocalStorage peramban, sehingga saat halaman di-refresh, perubahan data member tetap tersimpan."*

---

### MENIT 06:15 – 07:45 | BAB 6: DEMONSTRASI FITUR 3 (PROGRAM LATIHAN & TARGET NUTRISI)
**Aksi di Layar:**
1. Klik navigasi tab **"Rekomendasi"**.
2. Tunjukkan **Panel 12 Fitur Masukan** (Usia, Berat, Tinggi, BMI, Lemak, dll).
3. Tunjukkan kartu **Program Latihan (Workout Split)** dan jadwal harian (Hari 1 s.d. Hari 5).
4. Klik salah satu gerakan latihan (misal: *Barbell Bench Press*) untuk menampilkan modal detail gerakan.
5. Pindah ke sub-tab **"Nutrisi"**, perlihatkan perhitungan kalori Mifflin-St Jeor (misal 2.450 kkal) dan rincian menu makan harian bergambar.

**Naskah yang Dibacakan:**
> *"Selanjutnya adalah fitur inti yaitu **Program Latihan & Nutrisi**.*
> 
> *Berdasarkan profil fisik yang dimasukkan, sistem merekomendasikan pembagian latihan yang optimal, seperti contohnya program **Upper / Lower Split (4 Hari per Minggu)**.*
> 
> *Di sini member dapat melihat pembagian latihan terstruktur per hari: Hari 1 untuk tubuh bagian atas, Hari 2 untuk kaki, Hari 3 istirahat, dan seterusnya. Jika salah satu nama gerakan diklik, akan muncul modal panduan teknik gerakan lengkap dengan anjuran set dan repetisi.*
> 
> *Pada tab **Target Nutrisi**, sistem menghitung kebutuhan kalori harian secara transparan menggunakan formula ilmiah Mifflin-St Jeor, lengkap dengan rasio makronutrisi: berapa gram protein, karbohidrat, dan lemak yang harus dikonsumsi setiap hari, serta contoh panduan menu makan harian lokal."*

---

### MENIT 07:45 – 08:30 | BAB 7: DEMONSTRASI TRANSPARANSI METRIK DUMMY & PENUTUP
**Aksi di Layar:**
1. Klik tombol **"Buka Hasil Evaluasi"** untuk menampilkan modal metrik.
2. Tunjukkan metrik akurasi test, per-class F1, dan confusion matrix yang dimuat dari berkas JSON.
3. Tutup modal dan kembali ke dashboard.

**Naskah yang Dibacakan:**
> *"Aplikasi ini juga dilengkapi modal **Transparansi Data**, yang membaca file JSON metrik evaluasi secara dinamis untuk memberikan edukasi mengenai reliabilitas data kepada pengguna.*
> 
> *Demikian presentasi dan demonstrasi proyek UTS Pemrograman Web 3 ini. Seluruh source code proyek telah saya unggah ke GitHub, dan versi front-end yang sudah berjalan dapat diakses melalui link Vercel yang tertera pada laporan resmi.*
> 
> *Mohon maaf apabila masih terdapat kekurangan. Terima kasih banyak atas perhatian dan bimbingan Bapak Muhammad Akbar Firdaus, S.Kom.*
> 
> *Wassalamu’alaikum Warahmatullahi Wabarakatuh."*

- **Tautan Video YouTube Resmi:** [https://youtu.be/udI1k6knbpI?si=3U4rCtsnhGsF8Gp2](https://youtu.be/udI1k6knbpI?si=3U4rCtsnhGsF8Gp2)
- **Tautan Laporan Lengkap:** [LAPORAN_UTS_PEMROGRAMAN_WEB_3.md](./LAPORAN_UTS_PEMROGRAMAN_WEB_3.md)
