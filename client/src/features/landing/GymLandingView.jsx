import React, { useState } from 'react';
import {
  MapPin,
  ArrowRight,
  Check,
  ChevronRight,
  Phone,
  X,
  ChevronDown,
  Layers,
  CheckCircle2,
  LogOut,
  User,
  Star,
  ExternalLink,
  Download,
  Smartphone
} from 'lucide-react';
import RegisterMemberModal from '../../components/RegisterMemberModal';
import { ScrollReveal, Tilt3DCard, AnimatedCounter } from '../../components/Motion';
import { isRunningInNativeApp } from '../../utils/nativeApp';
import { ANDROID_APK_URL, useAndroidAppDownload } from '../../utils/appDownload';
import AppDownloadSection from './AppDownloadSection';

export default function GymLandingView({ 
  onOpenLogin, 
  onGoogleSuccess,
  auth, 
  gymSettings = {},
  onLogout, 
  onGoToDashboard 
}) {
  // Variabel dinamis yang diatur dari Panel Admin
  const isOpen = gymSettings?.isOpen !== false;
  const openingHours = gymSettings?.openingHours || '07.30 – 21.30 WIB';
  const trainerOnDuty = gymSettings?.trainerOnDuty || 'Coach Randy & Coach Maya';
  const clubTagline = gymSettings?.clubTagline || 'Trisis Fitness Club • Caringin, Bogor';
  const heroTitle = gymSettings?.heroTitle || 'Bangun Fisik Impian di Ruang Latihan Modern.';
  const heroSubtitle = gymSettings?.heroSubtitle || 'Dilengkapi lebih dari 50 unit alat beban & mesin terawat, kartu member digital ber-QR, serta rekomendasi program latihan berbasis profil tubuh Anda.';
  const equipmentCount = Number(gymSettings?.equipmentCount ?? 50);
  const googleRating = Number(gymSettings?.googleRating ?? 4.9);
  const googleReviewCount = Number(gymSettings?.googleReviewCount ?? 57);
  const whatsappNumber = gymSettings?.whatsappNumber || '0821-3013-3208';
  const instagramHandle = gymSettings?.instagramHandle || '@trisis_gym';
  const addressText = gymSettings?.addressText || 'Jl. Kp. Curug Dengdeng, Caringin, Kec. Caringin, Kabupaten Bogor, Jawa Barat 16740';
  const pricePerVisit = Number(gymSettings?.pricePerVisit ?? 25000);
  const priceMonthly = Number(gymSettings?.priceMonthly ?? 100000);
  const priceAnnual = Number(gymSettings?.priceAnnual ?? 1200000);

  const normalizedWaDigits = String(whatsappNumber)
    .replace(/\D/g, '')
    .replace(/^0+/, '62');
  const whatsappUrlBase = `https://wa.me/${normalizedWaDigits || '6282130133208'}`;
  const instagramSlug = String(instagramHandle).trim().replace(/^@+/, '') || 'trisis_gym';
  const instagramUrl = `https://www.instagram.com/${encodeURIComponent(instagramSlug)}/`;
  const isNativeApp = isRunningInNativeApp();
  const androidApp = useAndroidAppDownload(!isNativeApp);

  // Modal Buat Akun Member (user wajib buat akun dulu sebelum pilih paket & bayar di dalam Dashboard)
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  const openRegister = (planObj = null) => {
    if (auth?.isAuthenticated) {
      const resolvedPlan = planObj && typeof planObj === 'object' ? planObj : null;
      onGoToDashboard?.(resolvedPlan);
      return;
    }
    setIsRegisterModalOpen(true);
  };

  const [showComparisonModal, setShowComparisonModal] = useState(false);

  // Facility filter: 'all' | 'strength' | 'cardio' | 'functional' | 'amenity'
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [selectedFacilityModal, setSelectedFacilityModal] = useState(null);

  // FAQ Accordion State (open question id)
  const [openFaq, setOpenFaq] = useState(0);

  // 3 Pilihan Paket Resmi Trisis Gym (Dinamis dari Pengaturan Admin)
  const plans = [
    {
      id: 'per_visit',
      category: 'daily',
      name: gymSettings?.planPerVisitName || 'Per-Visit (Harian Flex)',
      price: `Rp ${pricePerVisit.toLocaleString('id-ID')}`,
      numericPrice: pricePerVisit,
      period: '/ kunjungan',
      badge: 'Fleksibel',
      badgeColor: 'bg-zinc-800 text-zinc-300 border-zinc-700',
      desc: gymSettings?.planPerVisitDesc || 'Bayar sekali untuk latihan fleksibel hari ini tanpa komitmen bulanan.',
      features: [
        'Akses penuh semua alat beban & kardio',
        'Locker harian gratis & shower bersih',
        `Berlaku satu hari penuh (${openingHours})`,
        'Tanpa biaya pendaftaran awal'
      ],
      popular: false
    },
    {
      id: 'bulanan',
      category: 'monthly',
      name: gymSettings?.planMonthlyName || 'Paket Bulanan (Monthly Pass)',
      price: `Rp ${priceMonthly.toLocaleString('id-ID')}`,
      numericPrice: priceMonthly,
      period: '/ bulan',
      badge: 'Paling Diminati',
      badgeColor: 'bg-amber-400/10 text-amber-400 border-amber-400/30',
      desc: gymSettings?.planMonthlyDesc || 'Pilihan paling favorit untuk konsistensi pembentukan otot dan kebugaran.',
      features: [
        'Akses tak terbatas 30 hari penuh',
        'Kartu member digital & QR Code resmi',
        'Rekomendasi workout split & target makro',
        'Presensi mandiri & pelacakan streak',
        'Bebas biaya admin perpanjangan'
      ],
      popular: true
    },
    {
      id: 'tahunan',
      category: 'monthly',
      name: gymSettings?.planAnnualName || 'Paket Tahunan (Annual Pass)',
      price: `Rp ${priceAnnual.toLocaleString('id-ID')}`,
      numericPrice: priceAnnual,
      period: '/ tahun',
      badge: 'Nilai Terbaik VIP',
      badgeColor: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
      desc: gymSettings?.planAnnualDesc || 'Komitmen transformasi 1 tahun dengan harga paling hemat & benefit VIP.',
      features: [
        'Akses 365 hari penuh tanpa batas',
        'Free Exclusive Shaker & Merchandise Trisis Gym',
        '2x Sesi panduan privat bersama Senior Trainer',
        'Bisa ajukan cuti / freeze keanggotaan hingga 30 hari',
        'Prioritas akses event & seminar kebugaran'
      ],
      popular: false
    }
  ];

  // Facilities with Authentic Trisis Gym Photos & Equipment (Dapat diatur Admin)
  const facilities = [
    {
      id: 'strength',
      category: 'strength',
      title: gymSettings?.facility1Title || 'Free Weights & Dumbbell Zone',
      tag: 'Dumbbell & Benches',
      desc: gymSettings?.facility1Desc || 'Area angkat beban lengkap dengan rak dumbbell bertingkat, adjustable incline benches, sepeda statis DHZ Fitness, dan logo 3D Trisis Gym yang ikonik.',
      image: '/images/facilities/trisis_080449.jpg',
      highlights: ['Rak Dumbbell Lengkap & Rapi', 'Adjustable Incline Benches', 'Sepeda Statis DHZ Fitness', 'Mirror Wall & 3D Logo Sign']
    },
    {
      id: 'power',
      category: 'power',
      title: gymSettings?.facility2Title || 'Olympic Bench & Power Area',
      tag: 'Mural & Bench Press',
      desc: gymSettings?.facility2Desc || 'Stasiun bench press kokoh dengan Olympic barbell, bumper plate berstandar, dan mural bodybuilder berenergi tinggi dengan pencahayaan neon ambient.',
      image: '/images/facilities/trisis_mural.jpg',
      highlights: ['Olympic Flat & Incline Bench', 'Olympic Barbell & Bumper Plates', 'Mural Bodybuilder Ikonik', 'Pencahayaan LED Ambient Biru-Ungu']
    },
    {
      id: 'machine',
      category: 'machine',
      title: gymSettings?.facility3Title || 'BRTW Machine & Cable Zone',
      tag: 'Mesin Beban & Kabel',
      desc: gymSettings?.facility3Desc || 'Rangkaian alat isolasi pin-loaded merk BRTW terawat, stasiun cable crossover, dan cermin dinding luas untuk koreksi postur repetisi secara presisi.',
      image: '/images/facilities/trisis_machine.jpg',
      highlights: ['Selectorized Machine BRTW', 'Cable Station & Lat Pulldown', 'Cermin Luas Koreksi Form', 'Lantai Karet Rubber Gym']
    },
    {
      id: 'locker',
      category: 'amenity',
      title: 'Locker Room & Reception Area',
      tag: 'Loker & Resepsionis',
      desc: 'Fasilitas loker penyimpanan barang pribadi yang aman dan rapi, area resepsionis ber-AC, timbangan badan presisi, serta display penghargaan kebugaran.',
      image: '/images/facilities/trisis_locker.jpg',
      highlights: ['Loker Penyimpanan Pribadi', 'Timbangan Badan Digital', 'Kamar Mandi & Toilet Bersih', 'Display Piala Prestasi Gym']
    }
  ];

  // FAQs Data
  const faqs = [
    {
      q: 'Apakah pemula yang belum pernah gym akan dibimbing?',
      a: `Pasti! Tim trainer kami (${trainerOnDuty}) siap menyambut, mengenalkan fungsi setiap alat, dan memberikan arahan bentuk gerakan (form) yang aman di sesi awal agar kamu tidak canggung atau cedera.`
    },
    {
      q: 'Berapa biaya membership di Trisis Gym?',
      a: `Trisis Gym menyediakan 3 pilihan transparan tanpa biaya pendaftaran tersembunyi: Per-Visit Harian (Rp ${pricePerVisit.toLocaleString('id-ID')} / kunjungan), Paket Bulanan (Rp ${priceMonthly.toLocaleString('id-ID')} / bulan), dan Paket Tahunan (Rp ${priceAnnual.toLocaleString('id-ID')} / tahun).`
    },
    {
      q: 'Bagaimana cara kerja kartu member digital dan presensi?',
      a: 'Setelah mendaftar, kamu mendapatkan akses ke Web App Trisis Gym. Kartu member digital dan QR code tersimpan di akunmu untuk check-in mandiri di resepsionis setiap kali datang.'
    },
    {
      q: 'Apakah bisa latihan harian tanpa komitmen langganan bulanan?',
      a: `Bisa banget! Kami menyediakan paket Per-Visit seharga Rp ${pricePerVisit.toLocaleString('id-ID')} per kunjungan dengan akses penuh ke semua alat beban, kardio, dan locker gratis.`
    },
    {
      q: 'Fasilitas apa saja yang sudah termasuk gratis?',
      a: 'Locker penyimpanan barang harian, kamar mandi shower bersih, air minum isi ulang, koneksi Wi-Fi kencang, serta area parkir mobil dan motor yang aman terpantau CCTV 24 jam.'
    }
  ];

  // Filtered facilities
  const filteredFacilities = facilities.filter((f) => {
    if (facilityFilter === 'all') return true;
    return f.category === facilityFilter;
  });

  const sectionLinks = [
    gymSettings?.showPricingSection !== false && { href: '#paket', label: 'Paket' },
    androidApp.available && { href: '#aplikasi', label: 'Aplikasi' },
    gymSettings?.showFacilitySection !== false && { href: '#fasilitas', label: 'Fasilitas' },
    { href: '#faq', label: 'FAQ' },
    gymSettings?.showLocationSection !== false && { href: '#lokasi', label: 'Lokasi' }
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[#090A0E] text-zinc-100 font-sans selection:bg-amber-400 selection:text-neutral-950">

      {/* ============================================================== */}
      {/* 1. FLOATING GLASS DOCK NAVBAR — MODERN 2026 ARCHITECTURAL NAV */}
      {/* ============================================================== */}
      <header className="fixed top-[calc(var(--safe-top)+0.75rem)] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.25rem)] max-w-6xl rounded-full bg-neutral-950/80 backdrop-blur-2xl border border-white/15 shadow-[0_14px_36px_rgba(0,0,0,0.8)] px-3.5 sm:px-6 py-2 sm:py-2.5 transition-all duration-300">
        <div className="flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <a href="#hero" className="flex items-center gap-2 sm:gap-2.5 group cursor-pointer select-none pl-0.5 shrink-0">
            <img
              src="/logo.png"
              alt="Trisis Gym Logo"
              className="h-8 sm:h-10 w-auto object-contain shrink-0 drop-shadow-[0_2px_10px_rgba(245,158,11,0.3)] transition-transform duration-300 group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="font-black text-[13px] sm:text-base tracking-tight text-white leading-tight group-hover:text-amber-300 transition-colors whitespace-nowrap">
                TRISIS<span className="text-amber-400">GYM</span>
              </span>
              <span className="text-[8px] sm:text-[9px] text-zinc-400 font-semibold tracking-wider uppercase leading-none mt-0.5 whitespace-nowrap">
                Bogor Club
              </span>
            </div>
          </a>

          {/* Desktop Nav Links Inside Glass Pill */}
          <nav className="hidden md:flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-full p-1 text-xs font-semibold text-zinc-300">
            <a href="#hero" className="px-4 py-1.5 rounded-full hover:text-white hover:bg-white/10 transition-all">Beranda</a>
            {sectionLinks.map(({ href, label }) => (
              <a key={href} href={href} className="px-4 py-1.5 rounded-full hover:text-white hover:bg-white/10 transition-all">{label}</a>
            ))}
          </nav>

          {/* Action Buttons — Single Line on Mobile & Desktop (>=38px Touch Target) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {auth?.isAuthenticated ? (
              <>
                <button
                  onClick={onGoToDashboard}
                  className="min-h-[38px] text-[11px] sm:text-xs font-bold px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full btn-gold-luxury cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Dashboard</span>
                  <span className="hidden sm:inline">({auth.user?.name?.split(' ')[0]})</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </button>

                {onLogout && (
                  <button
                    onClick={onLogout}
                    title="Keluar dari Akun"
                    aria-label="Keluar dari Akun"
                    className="min-h-[38px] min-w-[38px] text-xs font-semibold p-2 sm:px-3.5 sm:py-2 rounded-full bg-white/[0.06] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0 active:scale-95"
                  >
                    <LogOut className="w-4 h-4 text-rose-400" />
                    <span className="hidden sm:inline">Keluar</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={() => onOpenLogin?.('login')}
                  className="min-h-[38px] text-[11px] sm:text-xs font-semibold px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-zinc-200 hover:text-white bg-white/[0.07] hover:bg-white/12 border border-white/12 transition-all cursor-pointer whitespace-nowrap active:scale-95"
                >
                  <span className="sm:hidden">Login</span>
                  <span className="hidden sm:inline">Login Akun</span>
                </button>

                <button
                  onClick={() => openRegister('bulanan')}
                  className="min-h-[38px] text-[11px] sm:text-xs font-bold px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full btn-gold-luxury cursor-pointer flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
                >
                  <span className="sm:hidden">Daftar</span>
                  <span className="hidden sm:inline">Daftar Member</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Quick-Jump Section Bar (Hanya di Mobile < 768px) */}
      <nav
        aria-label="Navigasi Cepat Seksi Beranda"
        className="md:hidden fixed top-[calc(var(--safe-top)+64px)] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] overflow-x-auto no-scrollbar"
      >
        <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-neutral-950/82 backdrop-blur-xl border border-white/12 shadow-lg text-[11px] font-semibold text-zinc-300 min-w-full justify-between">
          {sectionLinks.map(({ href, label }) => (
            <a key={href} href={href} className="px-2.5 py-1 rounded-full hover:text-amber-300 active:bg-amber-400/15 active:text-amber-300 whitespace-nowrap">{label}</a>
          ))}
        </div>
      </nav>

      {/* ============================================================== */}
      {/* 2. HERO SECTION — FULL-BLEED CINEMATIC PHOTO BEHIND TEXT */}
      {/* ============================================================== */}
      <section id="hero" className="relative overflow-hidden min-h-[88dvh] sm:min-h-[92vh] flex items-center justify-center pt-28 pb-12 sm:pt-32 sm:pb-22 px-4 md:px-8 border-b border-white/[0.08]">
        {/* Full-Screen Gym Community Photo Behind Text */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src="/gym-hero-banner.jpg"
            alt="Suasana Komunitas Trisis Gym Bogor"
            className="w-full h-full object-cover object-[center_26%] brightness-[0.62] contrast-[1.08] saturate-[1.06] scale-[1.01]"
          />
          {/* Smooth Cinematic Vignette so text stays razor-sharp while photo shines full-screen */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#07080C]/80 via-[#07080C]/40 to-[#07080C]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(7,8,12,0.25)_0%,rgba(7,8,12,0.78)_100%)]" />
        </div>

        {/* Centered or Left-Aligned Modern & Elegant Content Over Full-Screen Photo */}
        <div className={`max-w-5xl mx-auto relative z-10 space-y-5 sm:space-y-7 w-full ${gymSettings?.heroLayoutMode === 'left' ? 'text-left' : 'text-center'}`}>
          <ScrollReveal animation="animate__fadeInUp" className="space-y-4 sm:space-y-5">
            <p className="text-xs sm:text-sm font-semibold text-zinc-200 leading-relaxed text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              {clubTagline} • {isOpen ? `Buka ${openingHours}` : 'Tutup Sementara'}
            </p>

            <h1 className="text-[30px] sm:text-5xl md:text-[64px] font-black text-white tracking-tight leading-[1.12] sm:leading-[1.06] drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] px-1 sm:px-0">
              {heroTitle}
            </h1>

            <p className={`text-xs sm:text-base md:text-lg text-zinc-200/95 max-w-md sm:max-w-2xl leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] px-2 sm:px-0 ${gymSettings?.heroLayoutMode === 'left' ? '' : 'mx-auto'}`}>
              {heroSubtitle}
            </p>

            <div className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3.5 pt-1 sm:pt-2 max-w-sm sm:max-w-none ${gymSettings?.heroLayoutMode === 'left' ? 'justify-start' : 'mx-auto justify-center'}`}>
              <button
                onClick={() => openRegister('bulanan')}
                className="w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-full btn-gold-luxury text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Daftar Member Sekarang</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                onClick={() => onOpenLogin?.('login')}
                className="w-full sm:w-auto px-6 sm:px-7 py-3.5 sm:py-4 rounded-full bg-neutral-950/75 hover:bg-neutral-900/90 backdrop-blur-md border border-white/20 hover:border-amber-400/50 text-white font-semibold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xl"
              >
                <User className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{auth?.isAuthenticated ? 'Buka Dashboard' : 'Login Akun'}</span>
              </button>
            </div>

            {androidApp.available && (
              <div className={`pt-1 flex ${gymSettings?.heroLayoutMode === 'left' ? 'justify-start' : 'justify-center'}`}>
                <a
                  href="#aplikasi"
                  className="inline-flex items-center gap-2.5 min-h-[44px] px-4 py-2 rounded-full bg-neutral-950/80 hover:bg-neutral-900/95 backdrop-blur-md border border-amber-400/35 hover:border-amber-400/70 text-[11px] sm:text-xs font-semibold text-zinc-100 hover:text-amber-300 transition-all shadow-lg active:scale-95"
                >
                  <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Download Aplikasi Android</span>
                  <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </a>
              </div>
            )}
          </ScrollReveal>

          {/* Floating Glassmorphic Stat Bar Over Full-Bleed Photo (Symmetrical 2x2 on Mobile, 1x4 on Desktop) */}
          {gymSettings?.showHeroStats !== false && (
            <ScrollReveal animation="animate__fadeInUp" delay={140}>
              <div className="mt-4 sm:mt-8 p-2.5 sm:p-5 rounded-3xl bg-neutral-950/75 backdrop-blur-xl border border-white/15 shadow-2xl grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 sm:divide-x divide-white/10 text-center">
                <div className="p-2.5 sm:p-0 rounded-2xl bg-white/[0.03] sm:bg-transparent border border-white/[0.06] sm:border-0">
                  <strong className="text-xl sm:text-3xl font-black text-white block">
                    <AnimatedCounter value={equipmentCount} suffix="+" />
                  </strong>
                  <span className="text-[11px] sm:text-xs text-zinc-300 font-medium">Unit Alat Beban</span>
                </div>
                <div className="p-2.5 sm:p-0 rounded-2xl bg-white/[0.03] sm:bg-transparent border border-white/[0.06] sm:border-0">
                  <strong className="text-xl sm:text-3xl font-black text-white block">
                    <AnimatedCounter value={googleRating} decimals={1} />
                    <span className="text-amber-400 text-sm sm:text-base ml-1">★</span>
                  </strong>
                  <span className="text-[11px] sm:text-xs text-zinc-300 font-medium">{googleReviewCount}+ Ulasan Google</span>
                </div>
                <div className="p-2.5 sm:p-0 rounded-2xl bg-white/[0.03] sm:bg-transparent border border-white/[0.06] sm:border-0">
                  <strong className="text-xl sm:text-3xl font-black text-amber-400 block">
                    <AnimatedCounter value={Math.round(pricePerVisit / 1000)} prefix="Rp " suffix="rb" />
                  </strong>
                  <span className="text-[11px] sm:text-xs text-zinc-300 font-medium">Harian / Visit</span>
                </div>
                <div className="p-2.5 sm:p-0 rounded-2xl bg-white/[0.03] sm:bg-transparent border border-white/[0.06] sm:border-0">
                  <strong className="text-xl sm:text-3xl font-black text-white block">
                    <AnimatedCounter value={Math.round(priceMonthly / 1000)} prefix="Rp " suffix="rb" />
                  </strong>
                  <span className="text-[11px] sm:text-xs text-zinc-300 font-medium">Paket Bulanan</span>
                </div>
              </div>
            </ScrollReveal>
          )}
        </div>
      </section>

      {/* ============================================================== */}
      {/* 3. PILIHAN PAKET MEMBERSHIP (ELEVATED 3D TILT + STAGGERED REVEAL) */}
      {/* ============================================================== */}
      {gymSettings?.showPricingSection !== false && (
      <section id="paket" className="scroll-mt-12 md:scroll-mt-4 py-16 md:py-22 px-4 md:px-8 max-w-6xl mx-auto space-y-10">
        <ScrollReveal animation="animate__fadeInUp" className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400 block">
              Investasi Kebugaran
            </span>
            <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">
              Pilihan Paket Keanggotaan
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Tiga pilihan transparan tanpa biaya administrasi tersembunyi.{' '}
              <span className="text-amber-300/90 font-medium">
                Daftar / masuk dengan Akun Google terlebih dahulu — seluruh pemilihan paket &amp; pembayaran dilakukan di dalam akun member masing-masing.
              </span>
            </p>
          </div>

          <button
            onClick={() => setShowComparisonModal(true)}
            className="px-4 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto transition-all"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Bandingkan Tabel Benefit →</span>
          </button>
        </ScrollReveal>

        {/* Pricing Cards Grid — 3 Cards with Elevated Center Card & 3D Tilt */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch pt-2">
          {plans.map((p, idx) => (
            <ScrollReveal key={p.id} animation="animate__fadeInUp" delay={idx * 110} className="flex">
              <Tilt3DCard
                intensity={7}
                scale={1.02}
                className={`w-full rounded-3xl p-7 flex flex-col justify-between transition-all ${
                  p.popular
                    ? 'md:-translate-y-3 bg-gradient-to-b from-[#1B1F30] via-[#131622] to-[#0E1018] border-2 border-amber-400/60 shadow-[0_24px_60px_-15px_rgba(245,158,11,0.22)]'
                    : 'card-luxury'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      {p.id === 'per_visit' ? 'Harian Flex' : p.id === 'bulanan' ? 'Monthly Pass' : 'Annual Pass'}
                    </span>
                    {p.popular && (
                      <span className="text-[10px] font-black uppercase tracking-wider text-neutral-950 bg-amber-400 px-3 py-1 rounded-full shadow-md">
                        Paling Populer
                      </span>
                    )}
                  </div>

                  <h3 className="font-extrabold text-lg text-white">{p.name}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed mt-1">{p.desc}</p>

                  <div className="my-6 pt-5 border-t border-white/[0.08] flex items-baseline gap-1.5">
                    <span className="text-3xl sm:text-4xl font-black text-white tracking-tight">{p.price}</span>
                    <span className="text-xs text-zinc-400 font-medium">{p.period}</span>
                  </div>

                  <ul className="space-y-3 text-xs text-zinc-200 mb-7">
                    {p.features.slice(0, 4).map((feat, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5">
                        <span className="w-4 h-4 rounded-full bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5 text-amber-400 stroke-[3]" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={() => openRegister(p)}
                  className={`w-full py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer ${
                    p.popular
                      ? 'btn-gold-luxury'
                      : 'bg-white/[0.06] hover:bg-white/12 text-white border border-white/10 transition-all'
                  }`}
                >
                  <span>{auth?.isAuthenticated ? 'Pilih Paket di Dashboard' : 'Masuk Google untuk Pilih Paket'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </Tilt3DCard>
            </ScrollReveal>
          ))}
        </div>
      </section>
      )}

      {/* ============================================================== */}
      {/* 4. APLIKASI ANDROID */}
      {/* ============================================================== */}
      {androidApp.available && <AppDownloadSection sizeLabel={androidApp.sizeLabel} />}

      {/* ============================================================== */}
      {/* 5. FASILITAS GYM (IMMERSIVE FULL-BLEED OVERLAY BENTO CARDS) */}
      {/* ============================================================== */}
      {gymSettings?.showFacilitySection !== false && (
      <section id="fasilitas" className="scroll-mt-12 md:scroll-mt-4 py-16 md:py-22 px-4 md:px-8 max-w-6xl mx-auto space-y-8">
        <ScrollReveal animation="animate__fadeInUp" className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400 block">
              Ruang & Peralatan
            </span>
            <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">
              {gymSettings?.facilityTitle || 'Fasilitas Trisis Gym'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              {gymSettings?.facilitySubtitle || 'Klik pada foto area untuk melihat rincian kelengkapan alat.'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-white/[0.08] p-1.5 rounded-full overflow-x-auto no-scrollbar max-w-full">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'strength', label: 'Area Beban' },
              { id: 'power', label: 'Bench & Rack' },
              { id: 'machine', label: 'Mesin BRTW' },
              { id: 'amenity', label: 'Loker & Area' }
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setFacilityFilter(cat.id)}
                className={`text-xs font-semibold px-3.5 sm:px-4 py-1.5 rounded-full transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  facilityFilter === cat.id
                    ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </ScrollReveal>

        {/* Immersive Full-Bleed Photo Overlay Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredFacilities.map((fac, idx) => (
            <ScrollReveal key={fac.id} animation="animate__zoomIn" delay={idx * 90}>
              <Tilt3DCard
                intensity={6}
                scale={1.015}
                onClick={() => setSelectedFacilityModal(fac)}
                className="relative h-72 sm:h-80 w-full rounded-3xl overflow-hidden border border-white/12 group cursor-pointer shadow-2xl"
              >
                <img
                  src={fac.image}
                  alt={fac.title}
                  className="w-full h-full object-cover object-[center_35%] transition-transform duration-700 ease-out group-hover:scale-110"
                  loading="lazy"
                />
                {/* Smooth Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-[#07080C]/45 to-transparent" />

                {/* Top Floating Pill — Selalu Terlihat di Layar Sentuh Mobile */}
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold px-3.5 py-1 rounded-full bg-neutral-950/80 backdrop-blur-md text-amber-300 border border-white/15">
                    {fac.tag}
                  </span>
                  <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-400 text-neutral-950 opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-300 shadow-md">
                    Lihat Detail →
                  </span>
                </div>

                {/* Bottom Glassmorphic Info Overlay */}
                <div className="absolute bottom-0 inset-x-0 p-6 space-y-1.5 transform transition-transform duration-300 group-hover:-translate-y-1">
                  <h3 className="text-lg font-extrabold text-white group-hover:text-amber-300 transition-colors">
                    {fac.title}
                  </h3>
                  <p className="text-xs text-zinc-300 leading-relaxed line-clamp-2">
                    {fac.desc}
                  </p>
                </div>
              </Tilt3DCard>
            </ScrollReveal>
          ))}
        </div>
      </section>
      )}

      {/* ============================================================== */}
      {/* 6. PERTANYAAN UMUM (FAQ) */}
      {/* ============================================================== */}
      <section id="faq" className="scroll-mt-12 md:scroll-mt-4 py-16 md:py-22 px-4 md:px-8 max-w-6xl mx-auto">
        <ScrollReveal animation="animate__fadeInUp" className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-start">
          <div className="lg:col-span-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400 block">
              Informasi Member
            </span>
            <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">
              Pertanyaan Umum (FAQ)
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Hal penting seputar latihan, fasilitas, dan sistem keanggotaan.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {faqs.map((faq, fIdx) => {
              const isOpen = openFaq === fIdx;
              return (
                <div
                  key={fIdx}
                  className={`rounded-2xl overflow-hidden transition-all duration-300 border ${
                    isOpen
                      ? 'bg-[#141722] border-amber-400/40 shadow-lg'
                      : 'card-luxury'
                  }`}
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : fIdx)}
                    className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer gap-3"
                  >
                    <span className="text-xs sm:text-sm font-bold text-white">
                      {faq.q}
                    </span>
                    <span className={`w-7 h-7 rounded-full bg-white/[0.06] flex items-center justify-center shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180 bg-amber-400/20 text-amber-400' : 'text-zinc-400'}`}>
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-5 pt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed border-t border-white/[0.06]">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </section>

      {/* ============================================================== */}
      {/* 7. LOKASI & GOOGLE MAPS */}
      {/* ============================================================== */}
      {gymSettings?.showLocationSection !== false && (
      <section id="lokasi" className="scroll-mt-20 pb-16 md:pb-22 px-4 md:px-8 max-w-6xl mx-auto">
        <ScrollReveal animation="animate__fadeInUp">
          <div className="card-luxury p-6 md:p-8 rounded-3xl grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                    Lokasi Cabang Utama
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-0.5">TRISIS GYM CENTRE</h3>
                </div>
                <a
                  href="https://www.google.com/maps/place/TRISIS+GYM+CENTRE/@-6.7129809,106.8290947,17z/data=!3m1!4b1!4m6!3m5!1s0x2e69cb001c39a4d9:0x6c2226826afce7ef!8m2!3d-6.7129809!4d106.8290947!16s%2Fg%2F11wnbh0200?entry=ttu"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-amber-400/15 border border-amber-400/30 px-3 py-1.5 rounded-full text-xs font-bold text-amber-300 hover:bg-amber-400/25 transition-colors"
                >
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>{googleRating} ({googleReviewCount})</span>
                </a>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-white/[0.06] space-y-1">
                  <strong className="block text-white">Alamat Lengkap</strong>
                  <span className="text-zinc-300 leading-relaxed block">
                    {addressText}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-white/[0.06]">
                    <strong className="block text-white">Jam Operasional</strong>
                    <span className="text-emerald-400 font-semibold block mt-0.5">Setiap Hari: {openingHours}</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-zinc-950/60 border border-white/[0.06]">
                    <strong className="block text-white">WhatsApp Resepsionis</strong>
                    <span className="text-zinc-200 font-semibold block mt-0.5">{whatsappNumber}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <a
                  href="https://www.google.com/maps/place/TRISIS+GYM+CENTRE/@-6.7129809,106.8290947,17z/data=!3m1!4b1!4m6!3m5!1s0x2e69cb001c39a4d9:0x6c2226826afce7ef!8m2!3d-6.7129809!4d106.8290947!16s%2Fg%2F11wnbh0200?entry=ttu"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 rounded-2xl btn-gold-luxury text-xs flex items-center justify-center gap-2"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Rute Google Maps</span>
                </a>

                <a
                  href={`${whatsappUrlBase}?text=${encodeURIComponent('Halo Admin Trisis Gym Centre, saya ingin tanya info membership dan latihan')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 rounded-2xl bg-white/[0.07] hover:bg-white/12 border border-white/10 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <Phone className="w-4 h-4 text-emerald-400" />
                  <span>Chat WhatsApp Kasir</span>
                </a>
              </div>
            </div>

            <div className="relative w-full h-64 lg:h-full lg:min-h-[340px] rounded-2xl overflow-hidden border border-white/10 bg-zinc-900">
              <iframe
                title="Lokasi TRISIS GYM CENTRE di Google Maps"
                src="https://maps.google.com/maps?q=-6.7129809,106.8290947&z=17&output=embed"
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </ScrollReveal>
      </section>
      )}

      {/* ============================================================== */}
      {/* 8. MODERN ARCHITECTURAL FOOTER + PRE-FOOTER CTA BANNER */}
      {/* ============================================================== */}
      <footer className="relative bg-[#050609] border-t border-white/[0.08] pt-16 pb-10 px-4 md:px-8 overflow-hidden">
        <div className="max-w-6xl mx-auto space-y-14 relative z-10">
          {/* Floating Pre-Footer Conversion Banner */}
          <ScrollReveal animation="animate__fadeInUp">
            <div className="rounded-3xl p-8 md:p-10 bg-gradient-to-r from-[#171B29] via-[#121520] to-[#1D1910] border border-amber-400/30 shadow-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative overflow-hidden">
              <div className="space-y-2 max-w-xl relative z-10">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-[11px] font-bold text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 status-dot-live" />
                  <span>Mulai Latihan Hari Ini</span>
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Siap Bergabung di Komunitas Trisis Gym Bogor?
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  Aktifkan kartu member digital Anda dalam hitungan detik, dapatkan panduan jadwal latihan, dan nikmati akses penuh ke seluruh fasilitas.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto shrink-0 relative z-10">
                <button
                  onClick={() => openRegister('bulanan')}
                  className="px-7 py-3.5 rounded-full btn-gold-luxury text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Daftar Member Baru</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onOpenLogin?.('login')}
                  className="px-6 py-3.5 rounded-full bg-white/[0.07] hover:bg-white/12 border border-white/15 text-white font-semibold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  Login Akun
                </button>
              </div>
            </div>
          </ScrollReveal>

          {/* 4-Column Architectural Footer Links (2-Column Grid on Mobile) */}
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-6 sm:gap-8 text-xs text-zinc-400">
            <div className="col-span-2 lg:col-span-5 space-y-4">
              <a href="#hero" className="inline-flex items-center gap-3 group select-none">
                <img src="/logo.png" alt="Trisis Gym Logo" className="h-11 w-auto object-contain" />
                <div>
                  <span className="font-black text-lg tracking-tight text-white block leading-none">
                    TRISIS<span className="text-amber-400">GYM</span>
                  </span>
                  <span className="text-[10px] text-zinc-400 uppercase tracking-widest block mt-1">
                    Fitness Club • Caringin, Bogor
                  </span>
                </div>
              </a>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm">
                Pusat kebugaran modern dengan peralatan beban lengkap, lingkungan latihan suportif, dan sistem keanggotaan digital terintegrasi.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-zinc-200 font-semibold transition-all inline-flex items-center gap-1.5"
                >
                  <span>Instagram {instagramHandle}</span>
                  <ExternalLink className="w-3 h-3 text-amber-400" />
                </a>
                <a
                  href={whatsappUrlBase}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold transition-all inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3 h-3" />
                  <span>{whatsappNumber}</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Navigasi</h4>
              <ul className="space-y-2.5">
                <li><a href="#hero" className="hover:text-amber-400 transition-colors">Beranda Utama</a></li>
                {sectionLinks.map(({ href, label }) => (
                  <li key={href}><a href={href} className="hover:text-amber-400 transition-colors">{label}</a></li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Akun Member</h4>
              <ul className="space-y-2.5">
                <li>
                  <button onClick={() => onOpenLogin?.('login')} className="hover:text-amber-400 transition-colors cursor-pointer">
                    Login Akun
                  </button>
                </li>
                <li>
                  <button onClick={() => openRegister('bulanan')} className="hover:text-amber-400 transition-colors cursor-pointer">
                    Registrasi Online
                  </button>
                </li>
                {androidApp.available && (
                  <li>
                    <a
                      href={ANDROID_APK_URL}
                      download="TrisisGym.apk"
                      className="text-amber-400 hover:text-amber-300 font-semibold transition-colors inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Unduh Aplikasi Android</span>
                    </a>
                  </li>
                )}
                <li className="text-zinc-500">Kartu Member 3D & QR</li>
                <li className="text-zinc-500">Workout Split Random Forest</li>
                <li className="text-zinc-500">Kalkulator Makronutrisi</li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Jam & Alamat</h4>
              <p className="leading-relaxed text-zinc-400">
                {addressText}
              </p>
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.07] space-y-1">
                <span className={`text-[11px] font-bold flex items-center gap-1.5 ${isOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full status-dot-live ${isOpen ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  {isOpen ? 'Buka Setiap Hari' : 'Tutup Sementara'}
                </span>
                <strong className="text-white block text-xs">{openingHours}</strong>
              </div>
            </div>
          </div>

          {/* Bottom Copyright Bar */}
          <div className="pt-6 border-t border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-zinc-500">
            <span>© 2026 Trisis Gym Centre Bogor. Seluruh hak cipta dilindungi.</span>
            <span>Keanggotaan &amp; Rekomendasi Latihan Terintegrasi</span>
          </div>
        </div>

        {/* Giant Subtle Architectural Watermark Typography */}
        <div
          aria-hidden="true"
          className="mt-6 text-center font-black tracking-tighter leading-none text-[13vw] text-white/[0.025] select-none pointer-events-none"
        >
          TRISIS GYM
        </div>
      </footer>

      {/* ============================================================== */}
      {/* MODAL DAFTAR MEMBER BARU (GOOGLE ATAU MANUAL, PILIH PAKET DI AKUN) */}
      {/* ============================================================== */}
      <RegisterMemberModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        onGoogleSuccess={onGoogleSuccess}
        onSwitchToLogin={() => {
          setIsRegisterModalOpen(false);
          onOpenLogin?.('login');
        }}
      />

      {/* ============================================================== */}
      {/* 11. MODAL DETAIL FASILITAS (NATIVE BOTTOM SHEET DI MOBILE) */}
      {/* ============================================================== */}
      {selectedFacilityModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedFacilityModal(null);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative w-full sm:max-w-md card-luxury rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-(--sheet-max-h) flex flex-col animate-scale-in">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-zinc-950/80 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <div className="relative h-56 sm:h-68 w-full bg-zinc-900 overflow-hidden shrink-0">
              <img
                src={selectedFacilityModal.image}
                alt={selectedFacilityModal.title}
                className="w-full h-full object-cover object-[center_35%]"
              />
              <button
                onClick={() => setSelectedFacilityModal(null)}
                aria-label="Tutup detail fasilitas"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/75 text-zinc-200 flex items-center justify-center shadow-md cursor-pointer hover:bg-black hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-3">
                <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-zinc-900/90 border border-amber-400/30 text-amber-300">
                  {selectedFacilityModal.tag}
                </span>
              </div>
            </div>

            <div className="p-5 modal-sheet-safe overflow-y-auto space-y-3">
              <h3 className="text-base font-bold text-white">{selectedFacilityModal.title}</h3>
              <p className="text-xs text-zinc-300 leading-relaxed">{selectedFacilityModal.desc}</p>

              <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                  Daftar Alat &amp; Keunggulan:
                </span>
                <ul className="space-y-1.5 text-xs text-zinc-300">
                  {selectedFacilityModal.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => setSelectedFacilityModal(null)}
                className="w-full min-h-[46px] py-3 rounded-xl btn-gold-luxury text-neutral-950 font-bold text-xs transition-all cursor-pointer mt-2"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 12. MODAL TABEL PERBANDINGAN FITUR SEMUA PAKET (BOTTOM SHEET MOBILE) */}
      {/* ============================================================== */}
      {showComparisonModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowComparisonModal(false);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative w-full sm:max-w-2xl card-luxury rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 md:p-6 modal-sheet-safe space-y-4 max-h-(--sheet-max-h) overflow-y-auto animate-scale-in">
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div>
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">Perbandingan Menyeluruh</span>
                <h3 className="text-base font-bold text-white">Tabel Benefit Setiap Paket</h3>
              </div>
              <button
                onClick={() => setShowComparisonModal(false)}
                aria-label="Tutup tabel perbandingan"
                className="w-9 h-9 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Comparison Table */}
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-zinc-400 text-[10px] uppercase font-bold">
                    <th className="py-2.5">Fasilitas / Benefit</th>
                    <th className="py-2.5 text-zinc-300">
                      {gymSettings?.planPerVisitName || 'Per-Visit'} (Rp {pricePerVisit.toLocaleString('id-ID')})
                    </th>
                    <th className="py-2.5 text-amber-400">
                      {gymSettings?.planMonthlyName || 'Bulanan'} (Rp {priceMonthly.toLocaleString('id-ID')})
                    </th>
                    <th className="py-2.5 text-emerald-400">
                      {gymSettings?.planAnnualName || 'Tahunan'} (Rp {priceAnnual.toLocaleString('id-ID')})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-zinc-300">
                  <tr>
                    <td className="py-2.5 font-bold text-white">Akses Beban & Kardio</td>
                    <td className="py-2.5">1 Hari Penuh</td>
                    <td className="py-2.5">30 Hari Tanpa Batas</td>
                    <td className="py-2.5">365 Hari Tanpa Batas</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-white">Locker & Shower</td>
                    <td className="py-2.5">✓</td>
                    <td className="py-2.5">✓</td>
                    <td className="py-2.5">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-white">Aplikasi Web Pendamping</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">✓</td>
                    <td className="py-2.5">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-white">Rekomendasi Workout & Makro</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">✓</td>
                    <td className="py-2.5">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-white">Konsultasi Privat Trainer</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">Sesi Awal</td>
                    <td className="py-2.5">2x Sesi Privat</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-white">Cuti / Freeze Membership</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">Hingga 30 Hari</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-white">Merchandise Eksklusif (Shaker)</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">-</td>
                    <td className="py-2.5">✓ Gratis</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex justify-end">
              <button
                onClick={() => setShowComparisonModal(false)}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold transition-colors cursor-pointer"
              >
                Tutup Tabel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
