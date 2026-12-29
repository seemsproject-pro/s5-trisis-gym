# Catat Latihan

Disetujui pemilik proyek pada 29 Desember 2026. Member mencatat beban dan repetisi tiap set, lalu melihat perkembangannya.

## Cara kerja

- Dibuka dari tombol "Mulai latihan" di Beranda atau di tiap sesi pada halaman Rekomendasi.
- Baris set diisi otomatis dari latihan terakhir. Set baru tercatat setelah dicentang.
- Setelah satu set dicentang, muncul hitung mundur jeda sesuai panduan gerakan. Gerakan kardio tidak memakai hitung mundur.
- Plank dan sirkuit dicatat dalam detik; treadmill, sepeda, dan peregangan dalam menit.
- Riwayat dan grafik ada di halaman Aktivitas, bagian Latihan. Grafik memakai set terbaik tiap latihan.
- "Rekor baru" muncul bila set terbaik hari itu melewati semua catatan yang dimuat. Catatan pertama tidak dihitung rekor.
- Catatan latihan tidak dihitung sebagai kehadiran. Kehadiran tetap dari scan kasir.

## Saat sinyal putus

Catatan disimpan di HP dulu, lalu dikirim ulang tiap 15 detik, saat tersambung lagi, atau saat aplikasi dibuka kembali. Server menerima catatan paling lama 7 hari ke belakang.

## Endpoint

Semua wajib login, dan pemilik catatan diambil dari sesi, bukan dari isian.

| Method | Path | Kegunaan |
| :--- | :--- | :--- |
| `GET` | `/api/workouts` | 120 catatan terakhir milik sendiri |
| `PUT` | `/api/workouts` | Menyimpan satu sesi; sesi dan tanggal yang sama ditimpa, `exercises` kosong berarti dihapus |
| `DELETE` | `/api/workouts/:id` | Menghapus catatan sendiri |

Batas isian: 12 gerakan per sesi, 12 set per gerakan, beban 0 sampai 500 kg, repetisi 1 sampai 200, durasi sampai 4 jam.

## Data yang disimpan

Tabel `workout_logs` dibuat otomatis saat server menyala. Isinya id member, tanggal, nama sesi, dan daftar set (JSON). Admin tidak punya halaman untuk melihatnya. Menghapus member ikut menghapus catatannya.
