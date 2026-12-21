# LAPORAN UJIAN TENGAH SEMESTER (UTS)
## MATA KULIAH: PEMROGRAMAN WEB 3

> **Catatan Snapshot Versi:** Dokumen laporan UTS ini merupakan **snapshot versi front-end only (Phase 6A)** pada masa pengumpulan UTS Pemrograman Web 3. Tautan deployment produksi (`https://client-nine-lake-10.vercel.app`) saat ini telah diperbarui menayangkan **versi full-stack** (React + Express.js + MySQL tanpa ORM + Random Forest Classifier).

---

<div align="center">

### **TRISIS GYM MEMBER APPLICATION**
**Aplikasi Web Kebugaran Interaktif Mobile-First dengan Personalisasi Rekomendasi Program Latihan & Nutrisi Berbasis Front-End & Data Dummy**

<br/>

**Disusun Oleh:**
### **MUHAMMAD SYAMS DZULQARNAIN**
**NIM: 2411070084**
**Angkatan: IT 7**

<br/>

**Dosen Pengampu:**
### **Muhammad Akbar Firdaus, S.Kom**

<br/>

**PROGRAM STUDI TEKNIK INFORMATIKA**  
**STIKOM EL RAHMA BOGOR**  
**TAHUN AKADEMIK 2026/2027**

</div>

---

\newpage

## DAFTAR ISI

1. [IDENTITAS PROYEK](#1-identitas-proyek)
2. [LATAR BELAKANG DAN TUJUAN](#2-latar-belakang-dan-tujuan)
   - 2.1 Latar Belakang Masalah
   - 2.2 Tujuan Pembuatan Aplikasi
3. [DESKRIPSI DAN FITUR APLIKASI](#3-deskripsi-dan-fitur-aplikasi)
   - 3.1 Gambaran Umum Sistem
   - 3.2 Rincian Fitur Utama
4. [TEKNOLOGI YANG DIGUNAKAN](#4-teknologi-yang-digunakan)
   - 4.1 Bahasa Pemrograman, Framework, dan Library
   - 4.2 Penjelasan Arsitektur Front-End Only & Pengelolaan Data Dummy
5. [REPOSITORI GITHUB](#5-repositori-github)
6. [TAUTAN HOSTING (DEPLOYMENT)](#6-tautan-hosting-deployment)
7. [TAUTAN VIDEO DEMO APLIKASI](#7-tautan-video-demo-aplikasi)

---

\newpage

## 1. IDENTITAS PROYEK

- **Judul Proyek / Nama Aplikasi:**  
  *Penerapan Algoritma Random Forest untuk Rekomendasi Program Workout Split dan Perhitungan Target Makronutrisi Berdasarkan Profil Kebugaran Berbasis Web dan Aplikasi Android Studi Kasus: Trisis Gym*
- **Mata Kuliah:** Pemrograman Web 3
- **Angkatan:** IT 7
- **Nama Mahasiswa:** Muhammad Syams Dzulqarnain
- **Nomor Induk Mahasiswa (NIM):** 2411070084
- **Perguruan Tinggi:** STIKOM El Rahma
- **Dosen Pengampu:** Muhammad Akbar Firdaus, S.Kom

---

## 2. LATAR BELAKANG DAN TUJUAN

### 2.1 Latar Belakang Masalah
Di era modern, kesadaran masyarakat akan gaya hidup sehat dan kebugaran fisik (*fitness*) di pusat kebugaran (*gym*) terus meningkat pesat. Namun, salah satu tantangan terbesar yang sering dihadapi oleh para anggota gym pemula (*beginners*) di fasilitas kebugaran seperti **Trisis Gym** adalah:
1. **Kebingungan dalam Menentukan Pola Latihan (*Workout Split*):**  
   Banyak member baru tidak memahami pembagian jadwal latihan yang sesuai dengan postur tubuh, indeks massa tubuh (BMI), dan ketersediaan waktu mereka, sehingga rentan mengalami kelelahan berlebih (*overtraining*) atau stagnansi hasil latihan (*plateau*).
2. **Kurangnya Panduan Nutrisi Harian yang Terukur:**  
   Banyak member berlatih keras di gym namun tidak memperhatikan kebutuhan energi harian (*Total Daily Energy Expenditure* / TDEE) serta rasio makronutrisi (protein, karbohidrat, dan lemak sehat) yang seimbang.
3. **Aksesibilitas Kartu Member & Presensi Masih Manual:**  
   Pencatatan presensi kehadiran dan informasi masa aktif kartu keanggotaan sering kali masih mengandalkan pencatatan manual atau kartu fisik yang mudah hilang/rusak.

Mengingat tidak semua anggota gym memiliki anggaran untuk menyewa jasa pelatih pribadi (*Personal Trainer*) dan nutrisionis profesional, dibutuhkan suatu aplikasi web interaktif yang ramah pengguna (*user-friendly*), responsif di perangkat ponsel pintar (*mobile-first*), dan mampu memberikan panduan terarah mengenai jadwal latihan serta target nutrisi harian.

### 2.2 Tujuan Pembuatan Aplikasi
Tujuan dari pengembangan aplikasi Trisis Gym Member Web App ini antara lain:
1. Membangun antarmuka web modern, interaktif, dan estetik (*dark mode* bernuansa emas/amber) yang dirancang khusus untuk layar smartphone (*mobile-first*) menggunakan **React** dan **Tailwind CSS**.
2. Memberikan rekomendasi pembagian jadwal latihan fisik (*Full Body*, *Upper / Lower*, atau *Push / Pull / Legs*) secara interaktif berdasarkan profil fisik pengguna.
3. Menyediakan simulasi perhitungan kebutuhan kalori dan distribusi makronutrisi harian berdasarkan formula ilmiah *Mifflin-St Jeor* yang dilengkapi contoh menu makanan lokal.
4. Memfasilitasi kartu keanggotaan digital (*Digital Membership Pass*) dan simulasi presensi mandiri dengan kode QR (*QR Check-In*).
5. Memenuhi ketentuan Ujian Tengah Semester (UTS) mata kuliah Pemrograman Web 3 dengan mengimplementasikan aplikasi **Front-End Only** yang mengolah data simulasi (*dummy data*) secara terstruktur dan terisolasi tanpa ketergantungan database eksternal.

---

## 3. DESKRIPSI DAN FITUR APLIKASI

### 3.1 Gambaran Umum Sistem
*Trisis Gym Member Application* adalah aplikasi web satu halaman (*Single Page Application* / SPA) yang dibangun dengan pendekatan komponen (*component-driven development*). Aplikasi ini mensimulasikan seluruh alur pengalaman seorang anggota gym, mulai dari autentikasi akun demo, pengecekan kartu keanggotaan digital, simulasi presensi gym berbasis QR, pembaruan profil biometrik (BMI & lemak tubuh), hingga melihat rekomendasi program latihan dan rencana menu makan harian.

Seluruh data yang ditampilkan—seperti data akun member, riwayat presensi, metrik kehadiran, serta struktur jadwal latihan—bersumber dari objek JavaScript statis (*dummy data services*) dan *client-side local state* yang disimpan pada memori peramban (*LocalStorage*).

### 3.2 Rincian Fitur Utama Aplikasi

1. **Autentikasi Akun Demo (Demo Login & Role Switcher):**
   - Fitur login mandiri yang menyediakan akun simulasi siap pakai (akun Member dan akun Admin).
   - Menampilkan notifikasi validasi form jika input email/password belum sesuai format.
   - Mengelola sesi aktif di sisi klien (*client-side authentication state*).

2. **Dashboard Member Interaktif (Home Screen):**
   - **Status Kartu Membership:** Menampilkan masa berlaku keanggotaan, jenis paket langganan, dan status akses cabang.
   - **Presensi Cepat (Quick Check-in):** Tombol pembuka kode QR presensi untuk ditunjukkan ke kasir/resepsionis gym.
   - **Ringkasan Aktivitas & Streak:** Widget visual yang menghitung total kehadiran dan rentetan latihan berturut-turut (*streak*).
   - **Kartu Ringkasan Program:** Menampilkan program latihan aktif dan target kalori harian yang langsung terhubung ke tab rekomendasi.

3. **Kartu Anggota Digital (Digital Membership Card):**
   - Desain kartu virtual berpenampilan premium dengan nomor ID anggota unik, barcode visual, dan penanda masa berlaku.
   - Dilengkapi animasi flip atau modal detail informasi untuk verifikasi identitas member.

4. **Simulasi Presensi Mandiri (QR Code Check-In):**
   - Menghasilkan kode QR dinamis per sesi untuk simulasi proses check-in saat member tiba di lokasi gym.
   - Mencatat log waktu dan tanggal kehadiran ke dalam *state* riwayat aktivitas lokal.

5. **Profil Kebugaran & Kalkulator BMI Otomatis (Fitness Profile):**
   - Formulir interaktif untuk memperbarui data fisik: Usia, Jenis Kelamin, Berat Badan, Tinggi Badan, Target Berat, dan Tingkat Aktivitas.
   - Kalkulasi otomatis Indeks Massa Tubuh (BMI) secara *real-time* disertai kategori klinis (Kurus, Normal, Gemuk, Obesitas).
   - Perubahan data profil langsung mempengaruhi perhitungan kebutuhan energi dan program latihan yang direkomendasikan.

6. **Rekomendasi Program Latihan (*Workout Split Recommender*):**
   - Memberikan pembagian program latihan kebugaran (*Full Body*, *Upper / Lower*, atau *Push / Pull / Legs*).
   - Menampilkan visualisasi persentase distribusi kecocokan program latihan.
   - Jadwal terstruktur per hari (Hari 1 s.d. Hari 5) lengkap dengan daftar gerakan, kelompok otot yang dilatih (*muscle focus*), dan panduan waktu istirahat.
   - Modal detail instruksi gerakan latihan (*Exercise Detail Modal*) yang menjelaskan teknik eksekusi, repetisi (*reps*), dan set yang dianjurkan.

7. **Target Makronutrisi & Rencana Menu Harian (*Nutrition & Meal Plan*):**
   - Perhitungan otomatis Basal Metabolic Rate (BMR) dan Total Daily Energy Expenditure (TDEE).
   - Pembagian rasio makronutrisi harian: Protein (gram), Karbohidrat (gram), dan Lemak Esensial (gram).
   - Rencana waktu makan harian (Sarapan, Makan Siang, Camilan Pra-Latihan, Makan Malam) lengkap dengan gambar ilustrasi makanan lokal bergizi seimbang.

8. **Panel Transparansi Metrik & Data:**
   - Menyediakan modal evaluasi performa model klasifikasi program latihan yang menampilkan data metrik nyata (*Accuracy*, *F1-Score*, dan *Confusion Matrix*) yang dimuat dari berkas JSON terstruktur, memberikan nilai edukasi dan transparansi data kepada pengguna.

---

## 4. TEKNOLOGI YANG DIGUNAKAN

### 4.1 Bahasa Pemrograman, Framework, dan Library
Aplikasi ini dikembangkan menggunakan ekosistem pengembangan web modern berbasis JavaScript:

| Komponen / Layer | Teknologi yang Digunakan | Penjelasan & Alasan Pemilihan |
| :--- | :--- | :--- |
| **Bahasa Pemrograman** | JavaScript (ES6+ / ECMAScript 2024) | Bahasa standar web yang fleksibel untuk memanipulasi *DOM* dan mengolah logika data dummy secara modular. |
| **Framework / Library UI** | React.js (v19) | Pustaka antarmuka berbasis komponen deklaratif (*functional components*) dengan React Hooks (`useState`, `useEffect`, `useMemo`). |
| **Build Tool & Dev Server**| Vite (v8) | Alat *bundler* modern generasi terbaru yang menawarkan *Hot Module Replacement* (HMR) super cepat dan waktu kompilasi efisien. |
| **Styling Framework** | Tailwind CSS (v4) | Framework CSS berbasis *utility-first* yang memungkinkan pembuatan desain antarmuka elegan, konsisten, dan sangat responsif. |
| **Ikon Antarmuka** | Lucide React | Koleksi ikon SVG modern, ringan, dan konsisten untuk seluruh navigasi dan indikator status. |
| **Pengelolaan State & Penyimpanan**| Browser LocalStorage | Mekanisme *client-side persistence* agar modifikasi profil dan log presensi tidak hilang saat halaman di-*refresh*. |

### 4.2 Penjelasan Arsitektur Front-End Only & Pengelolaan Data Dummy
Sesuai dengan ketentuan dan arahan Ujian Tengah Semester (UTS) mata kuliah Pemrograman Web 3:

> **Catatan Ruang Lingkup Proyek:**  
> *"Karena materi Pemrograman Web 3 sejauh ini baru mencakup sisi front-end dan belum sampai ke pembahasan basis data server, proyek UTS ini dikembangkan secara murni sebagai aplikasi **Front-End Only**. Aplikasi tidak terhubung ke back-end server maupun database eksternal (seperti MySQL/PostgreSQL)."*

#### Mekanisme Pengolahan Data Dummy:
1. **Pemisahan Modul Layanan Data (*Data Service Layer*):**  
   Seluruh data simulasi diisolasi di dalam direktori `client/src/services/mockDataService.js` dan berkas statis `client/src/data/`.
2. **Struktur Data Berbasis Objek & Array JavaScript:**  
   Data anggota (*users*), profil kebugaran (*profiles*), daftar jenis latihan (*exercises*), paket langganan (*memberships*), dan riwayat presensi (*check-ins*) didefinisikan sebagai array objek JavaScript yang merepresentasikan struktur tabel relasional secara virtual.
3. **Penyimpanan Lokal (*Client-Side Local Storage*):**  
   Ketika pengguna melakukan aksi mutasi data (misalnya: mengubah berat badan di form profil atau melakukan simulasi check-in QR), sistem memodifikasi objek di memori lokal peramban. Jika sesi baru dibuka, sistem menyediakan tombol reset untuk mengembalikan seluruh nilai ke *initial state dummy*.
4. **Keberfungsian Mandiri (*Zero-Backend Dependency*):**  
   Ketika aplikasi di-*deploy* ke platform *cloud hosting* statis (Vercel), seluruh fitur web dapat beroperasi 100% secara interaktif tanpa kendala koneksi server.

---

## 5. REPOSITORI GITHUB

Seluruh *source code* proyek, riwayat *commit*, konfigurasi Vite, dan aset komponen antarmuka telah didokumentasikan dan diunggah secara terbuka pada repositori GitHub resmi berikut:

- **Tautan Repositori GitHub:**  
  [https://github.com/seemsproject-pro/s5-trisis-gym](https://github.com/seemsproject-pro/s5-trisis-gym)
- **Status Repositori:** Publik (*Public Access*) — dapat diakses langsung oleh dosen pengampu tanpa batasan otorisasi.
- **Branch Utama:** `main` / `master`

---

## 6. TAUTAN HOSTING (DEPLOYMENT)

Aplikasi web *front-end* ini telah berhasil dikompilasi (*production build*) dan diunggah (*deployed*) ke platform *cloud hosting* **Vercel** sesuai anjuran materi praktikum:

- **Tautan Website Resmi (Vercel Production):**  
  [https://client-nine-lake-10.vercel.app](https://client-nine-lake-10.vercel.app)
- **Panduan Akses Cepat:**
  1. Buka tautan di atas melalui peramban Google Chrome / Safari / Edge (disarankan menggunakan mode tampilan layar ponsel / *inspect mobile view 360-390px* untuk pengalaman optimal).
  2. Klik tombol **"Masuk Akun Demo (Budi Santoso)"** untuk langsung menjelajahi seluruh fitur member tanpa perlu registrasi manual.

*(Deploy live dan terverifikasi 200 OK pada platform cloud Vercel).*

---

## 7. TAUTAN VIDEO DEMO APLIKASI

Sebagai pemenuhan komponen penilaian demonstrasi aplikasi (opsional berbobot 30%), telah dibuat video rekaman layar yang memperlihatkan alur kerja antarmuka dan penjelasan fitur-fitur utama proyek:

- **Tautan Video Demo (YouTube):**  
  [https://youtu.be/udI1k6knbpI?si=3U4rCtsnhGsF8Gp2](https://youtu.be/udI1k6knbpI?si=3U4rCtsnhGsF8Gp2)
- **Status Video:** Publik / Terbuka (Dapat langsung diputar oleh dosen pengampu)
- **Cakupan Pembahasan dalam Video:**
  1. Perkenalan diri mahasiswa, NIM, dan judul proyek UTS Pemrograman Web 3.
  2. Penjelasan latar belakang, tujuan, dan batasan proyek *Front-End Only*.
  3. Penjelasan arsitektur *Front-End* (React 19, Vite, Tailwind CSS v4) dan asal-usul data *dummy*.
  4. Demonstrasi langsung alur penggunaan aplikasi: Login demo $\rightarrow$ Dashboard member $\rightarrow$ Kartu digital $\rightarrow$ Check-In QR $\rightarrow$ Pembaruan profil BMI $\rightarrow$ Eksplorasi rekomendasi program latihan dan rencana nutrisi.
  5. Penutup dan kesimpulan hasil pengerjaan proyek.

---

<div align="center">
<br/><br/>
Bogor, 10 November 2026<br/>
Mahasiswa Penyusun,

<br/><br/><br/>

**<u>MUHAMMAD SYAMS DZULQARNAIN</u>**<br/>
NIM. 2411070084
</div>
