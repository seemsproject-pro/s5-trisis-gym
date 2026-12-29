import React, { useState } from 'react';
import { MapPin, Check, Phone, X, ChevronDown, Download } from 'lucide-react';
import RegisterMemberModal from '../../components/RegisterMemberModal';
import { ScrollReveal, AnimatedCounter } from '../../components/Motion';
import { isRunningInNativeApp } from '../../utils/nativeApp';
import { ANDROID_APK_URL, useAndroidAppDownload } from '../../utils/appDownload';
import AppDownloadSection from './AppDownloadSection';
import LandingHeader from './LandingHeader';

const SECTION = 'scroll-mt-16 px-4 md:px-8 py-14 md:py-20 max-w-6xl mx-auto';
const FOOTER_LINK = 'min-h-[40px] inline-flex items-center text-left hover:text-white transition-colors cursor-pointer';
const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/place/TRISIS+GYM+CENTRE/@-6.7129809,106.8290947,17z/data=!3m1!4b1!4m6!3m5!1s0x2e69cb001c39a4d9:0x6c2226826afce7ef!8m2!3d-6.7129809!4d106.8290947!16s%2Fg%2F11wnbh0200?entry=ttu';

function SectionTitle({ title, children }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-3xl md:text-4xl font-extrabold text-white leading-tight text-balance">{title}</h2>
      <p className="mt-2 text-base text-zinc-300 leading-relaxed">{children}</p>
    </div>
  );
}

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
      desc: gymSettings?.facility1Desc || 'Area angkat beban lengkap dengan rak dumbbell bertingkat, adjustable incline benches, sepeda statis DHZ Fitness, dan logo 3D Trisis Gym yang ikonik.',
      image: '/images/facilities/trisis_080449.jpg',
      highlights: ['Rak Dumbbell Lengkap & Rapi', 'Adjustable Incline Benches', 'Sepeda Statis DHZ Fitness', 'Mirror Wall & 3D Logo Sign']
    },
    {
      id: 'power',
      category: 'power',
      title: gymSettings?.facility2Title || 'Olympic Bench & Power Area',
      desc: gymSettings?.facility2Desc || 'Stasiun bench press kokoh dengan Olympic barbell, bumper plate berstandar, dan mural bodybuilder berenergi tinggi dengan pencahayaan neon ambient.',
      image: '/images/facilities/trisis_mural.jpg',
      highlights: ['Olympic Flat & Incline Bench', 'Olympic Barbell & Bumper Plates', 'Mural Bodybuilder Ikonik', 'Pencahayaan LED Ambient Biru-Ungu']
    },
    {
      id: 'machine',
      category: 'machine',
      title: gymSettings?.facility3Title || 'BRTW Machine & Cable Zone',
      desc: gymSettings?.facility3Desc || 'Rangkaian alat isolasi pin-loaded merk BRTW terawat, stasiun cable crossover, dan cermin dinding luas untuk koreksi postur repetisi secara presisi.',
      image: '/images/facilities/trisis_machine.jpg',
      highlights: ['Selectorized Machine BRTW', 'Cable Station & Lat Pulldown', 'Cermin Luas Koreksi Form', 'Lantai Karet Rubber Gym']
    },
    {
      id: 'locker',
      category: 'amenity',
      title: 'Locker Room & Reception Area',
      desc: 'Fasilitas loker penyimpanan barang pribadi yang aman dan rapi, area resepsionis ber-AC, timbangan badan presisi, serta display penghargaan kebugaran.',
      image: '/images/facilities/trisis_locker.jpg',
      highlights: ['Loker Penyimpanan Pribadi', 'Timbangan Badan Digital', 'Kamar Mandi & Toilet Bersih', 'Display Piala Prestasi Gym']
    }
  ];

  // FAQs Data
  const faqs = [
    {
      q: 'Apakah pemula yang belum pernah gym akan dibimbing?',
      a: `Tim trainer kami (${trainerOnDuty}) siap menyambut, mengenalkan fungsi setiap alat, dan memberikan arahan bentuk gerakan (form) yang aman di sesi awal agar Anda tidak canggung atau cedera.`
    },
    {
      q: 'Berapa biaya membership di Trisis Gym?',
      a: `Trisis Gym menyediakan 3 pilihan transparan tanpa biaya pendaftaran tersembunyi: Per-Visit Harian (Rp ${pricePerVisit.toLocaleString('id-ID')} / kunjungan), Paket Bulanan (Rp ${priceMonthly.toLocaleString('id-ID')} / bulan), dan Paket Tahunan (Rp ${priceAnnual.toLocaleString('id-ID')} / tahun).`
    },
    {
      q: 'Bagaimana cara kerja kartu member digital dan presensi?',
      a: 'Setelah mendaftar, Anda mendapatkan akses ke halaman member Trisis Gym. Kartu member digital dan QR code tersimpan di akun Anda untuk check-in mandiri di resepsionis setiap kali datang.'
    },
    {
      q: 'Apakah bisa latihan harian tanpa komitmen langganan bulanan?',
      a: `Bisa. Kami menyediakan paket Per-Visit seharga Rp ${pricePerVisit.toLocaleString('id-ID')} per kunjungan dengan akses penuh ke semua alat beban, kardio, dan locker gratis.`
    },
    {
      q: 'Fasilitas apa saja yang sudah termasuk gratis?',
      a: 'Locker penyimpanan barang harian, kamar mandi shower bersih, air minum isi ulang, koneksi Wi-Fi kencang, serta area parkir mobil dan motor yang aman terpantau CCTV 24 jam.'
    }
  ];

  const sectionLinks = [
    gymSettings?.showPricingSection !== false && { href: '#paket', label: 'Paket' },
    androidApp.available && { href: '#aplikasi', label: 'Aplikasi' },
    gymSettings?.showFacilitySection !== false && { href: '#fasilitas', label: 'Fasilitas' },
    { href: '#faq', label: 'FAQ' },
    gymSettings?.showLocationSection !== false && { href: '#lokasi', label: 'Lokasi' }
  ].filter(Boolean);

  const isHeroLeft = gymSettings?.heroLayoutMode === 'left';
  const goToAccount = () => (auth?.isAuthenticated ? onGoToDashboard?.() : onOpenLogin?.('login'));

  return (
    <div className="min-h-screen text-zinc-100">
      <LandingHeader
        links={sectionLinks}
        isLoggedIn={Boolean(auth?.isAuthenticated)}
        onOpenAccount={goToAccount}
        onRegister={() => openRegister('bulanan')}
        onLogout={onLogout}
      />

      <section id="hero" className="relative flex items-end min-h-[90dvh] pt-32 pb-12 sm:pb-16">
        <div className="absolute inset-0 overflow-hidden">
          <img src="/gym-hero-banner.jpg" alt="Member dan pelatih Trisis Gym berfoto bersama" className="w-full h-full object-cover object-[center_30%]" />
          <div className="absolute inset-0 bg-[#07080C]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] from-5% via-[#07080C]/75 via-45% to-transparent" />
        </div>

        <ScrollReveal className={`relative w-full max-w-6xl mx-auto px-4 md:px-8 ${isHeroLeft ? '' : 'text-center'}`}>
          <p className="text-sm sm:text-base text-zinc-200">
            {clubTagline}. {isOpen ? `Buka ${openingHours}` : 'Tutup sementara'}
          </p>
          <h1 className={`mt-3 text-4xl sm:text-5xl md:text-6xl font-extrabold text-white leading-[1.1] text-balance max-w-3xl ${isHeroLeft ? '' : 'mx-auto'}`}>
            {heroTitle}
          </h1>
          <p className={`mt-4 text-base md:text-lg text-zinc-200 leading-relaxed max-w-2xl ${isHeroLeft ? '' : 'mx-auto'}`}>{heroSubtitle}</p>

          <div className={`mt-7 flex flex-col sm:flex-row gap-3 ${isHeroLeft ? '' : 'sm:justify-center'}`}>
            <button
              type="button"
              onClick={() => openRegister('bulanan')}
              className="min-h-[52px] px-8 rounded-xl btn-gold-luxury text-base cursor-pointer"
            >
              Daftar member
            </button>
            {gymSettings?.showPricingSection !== false && (
              <a
                href="#paket"
                className="min-h-[52px] px-8 rounded-xl bg-white/[0.14] hover:bg-white/[0.2] text-base font-semibold text-white flex items-center justify-center"
              >
                Lihat harga paket
              </a>
            )}
          </div>

          {androidApp.available && (
            <a
              href="#aplikasi"
              className="mt-3 min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-zinc-100 underline underline-offset-4 decoration-white/40 hover:decoration-amber-400"
            >
              <Download className="w-4 h-4 text-amber-400" aria-hidden="true" />
              Download aplikasi Android
            </a>
          )}
        </ScrollReveal>
      </section>

      {gymSettings?.showHeroStats !== false && (
        <section aria-label="Trisis Gym dalam angka" className="border-b border-white/[0.08]">
          <dl className="max-w-6xl mx-auto px-4 md:px-8 grid grid-cols-2 lg:grid-cols-4 gap-y-7 py-9">
            {[
              { label: 'unit alat latihan', value: <AnimatedCounter value={equipmentCount} suffix="+" /> },
              { label: `dari ${googleReviewCount}+ ulasan Google`, value: <AnimatedCounter value={googleRating} decimals={1} /> },
              { label: 'sekali datang', value: <AnimatedCounter value={Math.round(pricePerVisit / 1000)} prefix="Rp " suffix="rb" /> },
              { label: 'paket bulanan', value: <AnimatedCounter value={Math.round(priceMonthly / 1000)} prefix="Rp " suffix="rb" /> }
            ].map(({ label, value }) => (
              <div key={label} className="flex flex-col-reverse gap-1 px-1 lg:px-6 lg:border-l lg:border-white/[0.08] lg:first:border-l-0 lg:first:pl-0">
                <dt className="text-sm text-zinc-400">{label}</dt>
                <dd className="text-3xl font-extrabold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {gymSettings?.showPricingSection !== false && (
        <section id="paket" className={SECTION}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <SectionTitle title="Pilih paket Anda">Buat akun dulu, lalu pilih dan bayar paketnya dari akun Anda.</SectionTitle>
            <button
              type="button"
              onClick={() => setShowComparisonModal(true)}
              className="min-h-[44px] text-sm font-semibold text-amber-400 hover:text-amber-300 cursor-pointer self-start sm:self-auto"
            >
              Bandingkan semua paket
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
            {plans.map((plan, index) => (
              <ScrollReveal key={plan.id} delay={index * 90} className="flex">
                <div className={`w-full rounded-2xl p-6 flex flex-col ${plan.popular ? 'bg-[#1A1C24] border-2 border-amber-400' : 'card-luxury'}`}>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                    {plan.popular && <p className="text-sm font-semibold text-amber-400">Paling banyak dipilih</p>}
                    <p className="mt-4">
                      <span className="text-3xl lg:text-4xl font-extrabold text-white whitespace-nowrap">{plan.price}</span>{' '}
                      <span className="text-sm text-zinc-400 whitespace-nowrap">{plan.period}</span>
                    </p>
                    <p className="mt-3 text-sm text-zinc-300 leading-relaxed">{plan.desc}</p>
                    <ul className="mt-5 pt-5 border-t border-white/[0.08] space-y-3">
                      {plan.features.slice(0, 4).map((feature) => (
                        <li key={feature} className="flex items-start gap-3 text-sm text-zinc-200">
                          <Check className="w-4 h-4 mt-0.5 text-amber-400 shrink-0" aria-hidden="true" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRegister(plan)}
                    aria-label={`Pilih ${plan.name}`}
                    className={`mt-7 w-full min-h-[48px] rounded-xl text-sm font-bold cursor-pointer ${
                      plan.popular ? 'btn-gold-luxury' : 'bg-white/[0.09] hover:bg-white/[0.14] text-white'
                    }`}
                  >
                    Pilih paket ini
                  </button>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>
      )}

      {androidApp.available && <AppDownloadSection sizeLabel={androidApp.sizeLabel} />}

      {gymSettings?.showFacilitySection !== false && (
        <section id="fasilitas" className={SECTION}>
          <SectionTitle title={gymSettings?.facilityTitle || 'Fasilitas Trisis Gym'}>
            {gymSettings?.facilitySubtitle || 'Klik foto untuk melihat alat yang tersedia di tiap area.'}
          </SectionTitle>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5">
            {facilities.map((facility, index) => (
              <ScrollReveal key={facility.id} delay={(index % 2) * 90} className={index % 4 === 0 || index % 4 === 3 ? 'md:col-span-7' : 'md:col-span-5'}>
                <button
                  type="button"
                  onClick={() => setSelectedFacilityModal(facility)}
                  className="group relative block w-full h-64 sm:h-80 rounded-2xl overflow-hidden text-left cursor-pointer"
                >
                  <img
                    src={facility.image}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover object-[center_35%] transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-[#07080C]/60 via-35% to-transparent to-75%" />
                  <span className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <span className="block text-xl font-bold text-white">{facility.title}</span>
                    <span className="mt-1 text-sm text-zinc-200 line-clamp-2">{facility.desc}</span>
                  </span>
                </button>
              </ScrollReveal>
            ))}
          </div>
        </section>
      )}

      <section id="faq" className={`${SECTION} grid grid-cols-1 lg:grid-cols-12 gap-8 items-start`}>
        <div className="lg:col-span-4">
          <SectionTitle title="Yang sering ditanyakan">Belum terjawab? Tanya langsung lewat WhatsApp di bagian lokasi.</SectionTitle>
        </div>
        <div className="lg:col-span-8 border-y border-white/[0.08] divide-y divide-white/[0.08]">
          {faqs.map((faq, index) => {
            const isExpanded = openFaq === index;
            return (
              <div key={faq.q}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setOpenFaq(isExpanded ? null : index)}
                    className="w-full min-h-[60px] py-4 flex items-center justify-between gap-4 text-left text-base font-semibold text-white cursor-pointer"
                  >
                    {faq.q}
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-zinc-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isExpanded && <p className="pb-5 pr-8 text-base text-zinc-300 leading-relaxed">{faq.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {gymSettings?.showLocationSection !== false && (
        <section id="lokasi" className={`${SECTION} grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center`}>
          <div>
            <SectionTitle title="Datang ke gym">{addressText}</SectionTitle>
            <dl className="mt-6 border-y border-white/[0.08] divide-y divide-white/[0.08] text-sm">
              {[
                ['Jam buka', isOpen ? `Setiap hari, ${openingHours}` : 'Tutup sementara'],
                ['WhatsApp', whatsappNumber],
                ['Ulasan Google', `${googleRating} dari ${googleReviewCount} ulasan`]
              ].map(([label, value]) => (
                <div key={label} className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-zinc-400">{label}</dt>
                  <dd className="font-semibold text-white text-right">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-6 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                Buka rute di Maps
              </a>
              <a
                href={`${whatsappUrlBase}?text=${encodeURIComponent('Halo Admin Trisis Gym Centre, saya ingin tanya info membership dan latihan')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-6 rounded-xl bg-white/[0.09] hover:bg-white/[0.14] text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                Chat WhatsApp
              </a>
            </div>
          </div>

          <iframe
            title="Lokasi TRISIS GYM CENTRE di Google Maps"
            src="https://maps.google.com/maps?q=-6.7129809,106.8290947&z=17&output=embed"
            className="w-full h-72 lg:h-[420px] rounded-2xl border-0 bg-zinc-900"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </section>
      )}

      <section className="max-w-6xl mx-auto px-4 md:px-8 pb-14 md:pb-20">
        <div className="rounded-2xl bg-amber-400 text-neutral-950 p-7 md:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
          <div>
            <h2 className="text-2xl md:text-4xl font-extrabold leading-tight text-balance">Siap Bergabung di Komunitas Trisis Gym?</h2>
            <p className="mt-2 text-base">Daftar dari HP, lalu datang dan tunjukkan QR Anda di kasir.</p>
          </div>
          <button
            type="button"
            onClick={() => openRegister('bulanan')}
            className="min-h-[52px] px-8 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white font-bold text-base cursor-pointer shrink-0"
          >
            Daftar member
          </button>
        </div>
      </section>

      <footer className="border-t border-white/[0.08] pt-12 pb-8 text-sm text-zinc-400">
        <div className="max-w-6xl mx-auto px-4 md:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-8">
            <div className="col-span-2 lg:col-span-6">
              <div className="flex items-center gap-3">
                <img src="/logo-mark.png" alt="" className="h-14 w-14" />
                <span className="text-lg font-extrabold text-white">Trisis Gym</span>
              </div>
              <p className="mt-4 leading-relaxed max-w-sm">{addressText}</p>
              <p className="mt-2">{isOpen ? `Buka setiap hari, ${openingHours}` : 'Tutup sementara'}</p>
            </div>

            <ul className="lg:col-span-3">
              {sectionLinks.map(({ href, label }) => (
                <li key={href}>
                  <a href={href} className={FOOTER_LINK}>{label}</a>
                </li>
              ))}
            </ul>

            <ul className="lg:col-span-3">
              <li>
                <button type="button" onClick={goToAccount} className={FOOTER_LINK}>
                  {auth?.isAuthenticated ? 'Halaman member' : 'Masuk'}
                </button>
              </li>
              {androidApp.available && (
                <li>
                  <a href={ANDROID_APK_URL} download="TrisisGym.apk" className={FOOTER_LINK}>Unduh aplikasi Android</a>
                </li>
              )}
              <li>
                <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>Instagram {instagramHandle}</a>
              </li>
              <li>
                <a href={whatsappUrlBase} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>WhatsApp {whatsappNumber}</a>
              </li>
            </ul>
          </div>

          {/* Bottom Copyright Bar */}
          <p className="mt-10 pt-6 border-t border-white/[0.08]">© 2026 Trisis Gym Centre, Bogor</p>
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 animate-in fade-in duration-200"
        >
          <div className="relative w-full sm:max-w-md card-luxury rounded-t-3xl sm:rounded-2xl overflow-hidden max-h-(--sheet-max-h) flex flex-col animate-scale-in">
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
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/75 text-zinc-200 flex items-center justify-center cursor-pointer hover:bg-black hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 modal-sheet-safe overflow-y-auto space-y-3">
              <h3 className="text-xl font-bold text-white">{selectedFacilityModal.title}</h3>
              <p className="text-sm text-zinc-300 leading-relaxed">{selectedFacilityModal.desc}</p>

              <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                <ul className="space-y-2.5 pt-2 text-sm text-zinc-200">
                  {selectedFacilityModal.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => setSelectedFacilityModal(null)}
                className="w-full min-h-[46px] py-3 rounded-xl btn-gold-luxury text-neutral-950 font-bold text-xs transition-all cursor-pointer mt-2"
              >
                Tutup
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 animate-in fade-in duration-200"
        >
          <div className="relative w-full sm:max-w-2xl card-luxury rounded-t-3xl sm:rounded-2xl p-5 md:p-6 modal-sheet-safe space-y-4 max-h-(--sheet-max-h) overflow-y-auto animate-scale-in">
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div>
                <h3 className="text-xl font-bold text-white">Bandingkan paket</h3>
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
            <div className="overflow-x-auto text-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-zinc-300 text-sm font-semibold align-top">
                    <th className="py-2.5 pr-2">Fasilitas</th>
                    <th className="py-2.5 pr-2 text-zinc-300">
                      {(gymSettings?.planPerVisitName || 'Per-Visit').replace(/\s*\(.*\)$/, '')}
                      <span className="block font-normal text-zinc-400 sm:whitespace-nowrap">Rp {pricePerVisit.toLocaleString('id-ID')}</span>
                    </th>
                    <th className="py-2.5 pr-2 text-amber-400">
                      {(gymSettings?.planMonthlyName || 'Bulanan').replace(/\s*\(.*\)$/, '')}
                      <span className="block font-normal text-zinc-400 sm:whitespace-nowrap">Rp {priceMonthly.toLocaleString('id-ID')}</span>
                    </th>
                    <th className="py-2.5 pr-2 text-zinc-300">
                      {(gymSettings?.planAnnualName || 'Tahunan').replace(/\s*\(.*\)$/, '')}
                      <span className="block font-normal text-zinc-400 sm:whitespace-nowrap">Rp {priceAnnual.toLocaleString('id-ID')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-zinc-300">
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Akses Beban & Kardio</td>
                    <td className="py-2.5 pr-2">1 Hari Penuh</td>
                    <td className="py-2.5 pr-2">30 Hari Tanpa Batas</td>
                    <td className="py-2.5 pr-2">365 Hari Tanpa Batas</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Locker & Shower</td>
                    <td className="py-2.5 pr-2">✓</td>
                    <td className="py-2.5 pr-2">✓</td>
                    <td className="py-2.5 pr-2">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Aplikasi Web Pendamping</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">✓</td>
                    <td className="py-2.5 pr-2">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Rekomendasi Workout & Makro</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">✓</td>
                    <td className="py-2.5 pr-2">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Konsultasi Privat Trainer</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">Sesi Awal</td>
                    <td className="py-2.5 pr-2">2x Sesi Privat</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Cuti / Freeze Membership</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">Hingga 30 Hari</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-2 font-bold text-white">Merchandise Eksklusif (Shaker)</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">-</td>
                    <td className="py-2.5 pr-2">✓ Gratis</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex justify-end">
              <button
                onClick={() => setShowComparisonModal(false)}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
