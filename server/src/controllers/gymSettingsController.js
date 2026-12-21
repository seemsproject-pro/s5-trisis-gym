import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';

export const DEFAULT_CMS_SETTINGS = {
  isOpen: true,
  openingHours: '07.30 – 21.30 WIB',
  currentCrowdStatus: 'sore',
  currentOccupancy: 38,
  maxCapacity: 75,
  announcementText: 'Pemberitahuan: Sesi kelas Functional & HIIT hari Jumat pukul 16.30 WIB. Silakan daftar di kasir!',
  announcementActive: true,
  trainerOnDuty: 'Coach Randy (Strength) & Coach Maya (Fitness)',
  // Variabel Konten Halaman Utama (Landing Page CMS)
  clubTagline: 'Trisis Fitness Club • Caringin, Bogor',
  heroTitle: 'Bangun Fisik Impian di Ruang Latihan Modern.',
  heroSubtitle: 'Dilengkapi lebih dari 50 unit alat beban & mesin terawat, kartu member digital ber-QR, serta rekomendasi program latihan berbasis profil tubuh Anda.',
  equipmentCount: 50,
  googleRating: 4.9,
  googleReviewCount: 57,
  whatsappNumber: '0821-3013-3208',
  instagramHandle: '@trisis_gym',
  addressText: 'Jl. Kp. Curug Dengdeng, Caringin, Kec. Caringin, Kabupaten Bogor, Jawa Barat 16740',
  // Variabel Harga & Detail Paket Membership
  pricePerVisit: 25000,
  priceMonthly: 100000,
  priceAnnual: 1200000,
  planPerVisitName: 'Per-Visit (Harian Flex)',
  planPerVisitDesc: 'Pilihan fleksibel buat kamu yang ingin coba fasilitas atau hanya latihan sesekali saat akhir pekan.',
  planMonthlyName: 'Paket Bulanan (Monthly Pass)',
  planMonthlyDesc: 'Pilihan paling favorit untuk latihan rutin membentuk otot dan kebugaran tanpa batas kunjungan.',
  planAnnualName: 'Paket Tahunan (Annual Pass)',
  planAnnualDesc: 'Komitmen penuh 1 tahun untuk transformasi tubuh maksimal dengan fasilitas dan prioritas terlengkap.',
  // Variabel Persentase & Catatan Jam Kepadatan
  crowdPagiPercent: 25,
  crowdPagiLabel: 'Lengang & Fokus',
  crowdPagiTime: '07.30 - 11.00 WIB',
  crowdPagiNote: 'Waktu paling nyaman untuk latihan sirkuit atau compound lift tanpa perlu bergantian alat.',
  crowdSiangPercent: 45,
  crowdSiangLabel: 'Cukup Lengang',
  crowdSiangTime: '11.00 - 15.30 WIB',
  crowdSiangNote: 'Ideal untuk mahasiswa atau pekerja dengan jam istirahat fleksibel. Ruang latihan sangat leluasa.',
  crowdSorePercent: 75,
  crowdSoreLabel: 'Ramai & Berenergi',
  crowdSoreTime: '16.00 - 19.30 WIB',
  crowdSoreNote: 'Jam puncak sepulang kuliah dan kerja. Suasana sangat bersemangat dan saling memotivasi.',
  crowdMalamPercent: 40,
  crowdMalamLabel: 'Kondusif & Rileks',
  crowdMalamTime: '19.30 - 21.30 WIB',
  crowdMalamNote: 'Suasana mulai tenang kembali, cocok untuk sesi latihan malam santai sebelum tutup pukul 21.30 WIB.',
  // Variabel Layout & Visibilitas Seksi Halaman Utama (Beranda)
  heroLayoutMode: 'centered', // 'centered' | 'left'
  showHeroStats: true,
  showMarquee: true,
  showCrowdSection: true,
  showPricingSection: true,
  showFacilitySection: true,
  showLocationSection: true,
  // Variabel Konten Fasilitas Gym di Beranda
  facilityTitle: 'Dirancang untuk Latihan Serius.',
  facilitySubtitle: 'Tiga zona utama di Trisis Gym dipelihara secara berkala untuk memastikan kenyamanan, keamanan, dan kebersihan bagi setiap member.',
  facility1Title: '50+ Alat Beban & Mesin Terawat',
  facility1Desc: 'Mulai dari squat rack, smith machine, cable crossover, hingga dumbbell set lengkap tersedia untuk menunjang progres latihan Anda tanpa antre panjang.',
  facility2Title: 'Area Kardio & Pemanasan',
  facility2Desc: 'Dilengkapi treadmill elektrik, stationary bike, dan area matras fungsional.',
  facility3Title: 'Loker, Shower & Ruang Ganti',
  facility3Desc: 'Ruang ganti pria & wanita terpisah, loker penyimpanan aman, serta area parkir luas.',
  // Variabel Layout & Konten Halaman Dashboard Member
  dashboardSubtitle: 'Pantau jadwal latihan, target nutrisi harian, dan akses kartu member digital Anda dalam satu layar.',
  dashboardCoachTip: 'Pastikan pemanasan dinamis 5–10 menit sebelum memulai set beban utama hari ini.',
  showMemberActivityRing: true,
  showMemberDigitalPass: true,
  showMemberWorkoutPreview: true,
  showMemberMacroPreview: true,
  // Variabel Layout & Konten Halaman Profil Member
  profileHeroTitle: 'Profil & Target Fisik',
  profileHeroSubtitle: 'Data antropometri dan frekuensi latihan Anda menjadi dasar kalkulasi program Workout Split & target makronutrisi harian.',
  profileCoachNote: 'Perbarui berat badan Anda setiap 2 minggu sekali agar target kalori dan rekomendasi latihan tetap presisi.',
  showProfileBmiCard: true
};

function normalizeSettings(raw = {}) {
  return {
    ...DEFAULT_CMS_SETTINGS,
    ...raw,
    isOpen: raw.isOpen !== undefined ? Boolean(raw.isOpen) : raw.is_open !== undefined ? Boolean(raw.is_open) : DEFAULT_CMS_SETTINGS.isOpen,
    openingHours: raw.openingHours || raw.opening_hours || DEFAULT_CMS_SETTINGS.openingHours,
    currentCrowdStatus: raw.currentCrowdStatus || raw.current_crowd_status || DEFAULT_CMS_SETTINGS.currentCrowdStatus,
    currentOccupancy: Number(raw.currentOccupancy ?? raw.current_occupancy ?? DEFAULT_CMS_SETTINGS.currentOccupancy),
    maxCapacity: Number(raw.maxCapacity ?? raw.max_capacity ?? DEFAULT_CMS_SETTINGS.maxCapacity),
    announcementText: raw.announcementText ?? raw.announcement_text ?? DEFAULT_CMS_SETTINGS.announcementText,
    announcementActive: raw.announcementActive !== undefined ? Boolean(raw.announcementActive) : raw.announcement_active !== undefined ? Boolean(raw.announcement_active) : DEFAULT_CMS_SETTINGS.announcementActive,
    trainerOnDuty: raw.trainerOnDuty || raw.trainer_on_duty || DEFAULT_CMS_SETTINGS.trainerOnDuty,
    equipmentCount: Number(raw.equipmentCount ?? DEFAULT_CMS_SETTINGS.equipmentCount),
    googleRating: Number(raw.googleRating ?? DEFAULT_CMS_SETTINGS.googleRating),
    googleReviewCount: Number(raw.googleReviewCount ?? DEFAULT_CMS_SETTINGS.googleReviewCount),
    pricePerVisit: Number(raw.pricePerVisit ?? DEFAULT_CMS_SETTINGS.pricePerVisit),
    priceMonthly: Number(raw.priceMonthly ?? DEFAULT_CMS_SETTINGS.priceMonthly),
    priceAnnual: Number(raw.priceAnnual ?? DEFAULT_CMS_SETTINGS.priceAnnual),
    crowdPagiPercent: Number(raw.crowdPagiPercent ?? DEFAULT_CMS_SETTINGS.crowdPagiPercent),
    crowdSiangPercent: Number(raw.crowdSiangPercent ?? DEFAULT_CMS_SETTINGS.crowdSiangPercent),
    crowdSorePercent: Number(raw.crowdSorePercent ?? DEFAULT_CMS_SETTINGS.crowdSorePercent),
    crowdMalamPercent: Number(raw.crowdMalamPercent ?? DEFAULT_CMS_SETTINGS.crowdMalamPercent)
  };
}

export async function getGymSettings(req, res) {
  try {
    const local = localStore.getSettings() || {};

    if (isDbConnected) {
      const [rows] = await pool.query('SELECT * FROM gym_settings WHERE id = 1');
      if (rows.length > 0) {
        const s = rows[0];
        let parsedCms = {};
        if (s.cms_json) {
          try {
            parsedCms = typeof s.cms_json === 'string' ? JSON.parse(s.cms_json) : s.cms_json;
          } catch {
            parsedCms = {};
          }
        }
        return res.json({
          success: true,
          data: normalizeSettings({
            ...local,
            ...parsedCms,
            is_open: s.is_open,
            opening_hours: s.opening_hours,
            current_crowd_status: s.current_crowd_status,
            current_occupancy: s.current_occupancy,
            max_capacity: s.max_capacity,
            announcement_text: s.announcement_text,
            announcement_active: s.announcement_active,
            trainer_on_duty: s.trainer_on_duty
          })
        });
      }
    }

    return res.json({
      success: true,
      data: normalizeSettings(local)
    });
  } catch (error) {
    console.error('getGymSettings error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil pengaturan gym.' });
  }
}

export async function updateGymSettings(req, res) {
  try {
    let baseSettings = localStore.getSettings() || {};

    if (isDbConnected) {
      const [rows] = await pool.query('SELECT * FROM gym_settings WHERE id = 1');
      if (rows.length > 0) {
        const s = rows[0];
        let parsedCms = {};
        if (s.cms_json) {
          try {
            parsedCms = typeof s.cms_json === 'string' ? JSON.parse(s.cms_json) : s.cms_json;
          } catch {
            parsedCms = {};
          }
        }
        baseSettings = normalizeSettings({
          ...baseSettings,
          ...parsedCms,
          is_open: s.is_open,
          opening_hours: s.opening_hours,
          current_crowd_status: s.current_crowd_status,
          current_occupancy: s.current_occupancy,
          max_capacity: s.max_capacity,
          announcement_text: s.announcement_text,
          announcement_active: s.announcement_active,
          trainer_on_duty: s.trainer_on_duty
        });
      }
    }

    const merged = normalizeSettings({
      ...baseSettings,
      ...(req.body || {})
    });

    // Selalu simpan seluruh variabel (termasuk variabel CMS Beranda & Harga) ke localStore persisten
    localStore.updateSettings({
      ...merged,
      is_open: merged.isOpen ? 1 : 0,
      opening_hours: merged.openingHours,
      current_crowd_status: merged.currentCrowdStatus,
      current_occupancy: merged.currentOccupancy,
      max_capacity: merged.maxCapacity,
      announcement_text: merged.announcementText,
      announcement_active: merged.announcementActive ? 1 : 0,
      trainer_on_duty: merged.trainerOnDuty
    });

    if (isDbConnected) {
      await pool.query(
        `INSERT INTO gym_settings (id, is_open, opening_hours, current_crowd_status, current_occupancy, max_capacity, announcement_text, announcement_active, trainer_on_duty, cms_json)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           is_open = VALUES(is_open),
           opening_hours = VALUES(opening_hours),
           current_crowd_status = VALUES(current_crowd_status),
           current_occupancy = VALUES(current_occupancy),
           max_capacity = VALUES(max_capacity),
           announcement_text = VALUES(announcement_text),
           announcement_active = VALUES(announcement_active),
           trainer_on_duty = VALUES(trainer_on_duty),
           cms_json = VALUES(cms_json)`,
        [
          merged.isOpen,
          merged.openingHours,
          merged.currentCrowdStatus,
          merged.currentOccupancy,
          merged.maxCapacity,
          merged.announcementText,
          merged.announcementActive,
          merged.trainerOnDuty,
          JSON.stringify(merged)
        ]
      );
    }

    return res.json({
      success: true,
      message: 'Seluruh variabel operasional, beranda, dan dashboard berhasil diperbarui.',
      data: merged
    });
  } catch (error) {
    console.error('updateGymSettings error:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui pengaturan operasional gym.' });
  }
}
