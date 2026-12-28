# Notifikasi HP (Aplikasi Android)

Disetujui pemilik proyek pada 28 Desember 2026. Notifikasi dikirim server lewat Firebase Cloud Messaging (FCM), layanan gratis dari Google.

## Yang dikirim

| Jenis | Kapan | Bisa dimatikan member |
| :--- | :--- | :--- |
| Check-in | Begitu presensi tersimpan (scan kasir atau dicatat admin) | Lewat izin notifikasi HP |
| Pengingat paket | 3 hari sebelum habis dan di hari terakhir, masing-masing sekali | Ya, di halaman Profil |
| Pengingat latihan | 5 hari sejak latihan terakhir, sekali per jeda | Ya, di halaman Profil |
| Promo | Dikirim manual dari Panel Admin, tab Operasional | Ya, di halaman Profil |

- Pengingat hanya dikirim pukul 09.00 sampai 20.00 WIB, hanya untuk paket aktif, dan tidak untuk paket sekali datang.
- Server memeriksa pengingat 1 menit setelah menyala lalu tiap 30 menit. Bila hosting menidurkan server, pengingat hari itu terkirim setelah server bangun oleh kunjungan berikutnya. Kalau tidak ada kunjungan sama sekali, pengingat hari itu tidak terkirim.
- Pop-up "Check-in Berhasil" di layar QR tidak memakai Firebase, jadi tetap muncul di web dan saat izin notifikasi mati.

## Memasang Firebase (sekali saja)

1. Buka https://console.firebase.google.com lalu buat project **baru**, misalnya `Trisis Gym`. Jangan pakai project login Google yang sudah ada. Google Analytics tidak diperlukan.
2. Tambahkan aplikasi **Android** dengan nama paket `fit.trisisgym.app`. Kolom SHA-1 dikosongkan.
3. Unduh `google-services.json`, lalu simpan sebagai GitHub Secret `GOOGLE_SERVICES_JSON`:

   ```powershell
   Get-Content -Raw "$env:USERPROFILE\Downloads\google-services.json" | gh secret set GOOGLE_SERVICES_JSON --repo seemsproject-pro/s5-trisis-gym
   ```

4. Di Firebase buka **Project settings > Service accounts > Generate new private key**. File ini **rahasia**: jangan dikirim ke siapa pun dan jangan ditaruh di folder proyek. Salin isinya ke clipboard:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes((Get-ChildItem "$env:USERPROFILE\Downloads\*firebase-adminsdk*.json" | Sort-Object LastWriteTime | Select-Object -Last 1).FullName)) | Set-Clipboard
   ```

5. Di Hostinger tambahkan environment variable `FIREBASE_SERVICE_ACCOUNT`, tempel isinya, lalu redeploy.
6. Jalankan workflow "Build Trisis Gym Android APK". Build sengaja gagal bila `GOOGLE_SERVICES_JSON` belum ada, karena APK tanpa konfigurasi itu langsung tertutup saat notifikasi didaftarkan.

Tanpa `FIREBASE_SERVICE_ACCOUNT`, notifikasi HP mati dan fitur lain tetap berjalan.

## Endpoint

| Method | Path | Akses |
| :--- | :--- | :--- |
| `POST` | `/api/notifications/device` | Login |
| `POST` | `/api/notifications/device/remove` | Login |
| `GET`, `PUT` | `/api/notifications/preferences` | Login |
| `GET` | `/api/notifications/promo/audience` | Admin |
| `POST` | `/api/notifications/promo` | Admin |
| `GET` | `/api/checkins/today` | Login |

## Data yang disimpan

Tabel `push_devices` (token HP, maksimal 5 per akun), `notification_preferences`, dan `notification_log` (pencegah pengingat ganda). Ketiganya terhapus bersama akun member. Logout melepas HP dari akun.
