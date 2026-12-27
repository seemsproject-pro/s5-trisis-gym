import React, { useState } from 'react';
import {
  Flame,
  CreditCard,
  ArrowRight,
  Dumbbell,
  Utensils,
  ChevronRight,
  User,
  QrCode,
  Megaphone,
  Lock,
  Zap,
  Activity
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { calculateWorkoutSplit, calculateMacroEstimates } from '../../services/randomForestClient';
import { ScrollReveal, Tilt3DCard, AnimatedCounter } from '../../components/Motion';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

export default function DashboardView({
  user,
  profile,
  stats,
  onOpenCheckIn,
  onOpenCard,
  onNavigateTab,
  onOpenEditProfile,
  onOpenPayment
}) {
  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));
  const hasMemberQr = Boolean(isPaid || user?.planId || user?.status === 'Kadaluarsa');
  const workoutSplit = calculateWorkoutSplit(profile);
  const macroEstimates = calculateMacroEstimates(profile);

  // Hitung persentase target kehadiran mingguan & SVG Ring
  const targetDays = profile?.daysPerWeek || 4;

  // Interactive Day Preview on Dashboard
  const scheduleDays = workoutSplit?.schedule || workoutSplit?.scheduleDetails?.days || [];
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const safeDayIdx = selectedDayIdx < scheduleDays.length ? selectedDayIdx : 0;
  const currentDayPlan = scheduleDays[safeDayIdx] || scheduleDays[0] || null;
  const restDaysOutside = Math.max(1, 7 - (scheduleDays.length || targetDays));
  const currentStreak = stats?.currentStreak || 0;
  const streakProgress = Math.min(100, Math.round((currentStreak / targetDays) * 100));
  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (streakProgress / 100) * ringCircumference;

  // Hitung BMI
  const heightM = (Number(profile?.height) || 172) / 100;
  const weightKg = Number(profile?.weight) || 68;
  const bmiValue = heightM > 0 ? (weightKg / (heightM * heightM)).toFixed(1) : '23.0';

  // Kalkulasi proporsi ring makronutrisi
  const pPct = macroEstimates?.macros?.protein?.percentage || 30;
  const cPct = macroEstimates?.macros?.carbs?.percentage || 45;
  const fPct = macroEstimates?.macros?.fat?.percentage || 25;

  const occupancy = stats?.gymSettings?.currentOccupancy || 35;
  const maxCap = stats?.gymSettings?.maxCapacity || 75;
  const occPct = Math.min(100, Math.round((occupancy / maxCap) * 100));
  const openingHours = stats?.gymSettings?.openingHours || '07.30 – 21.30 WIB';
  const trainerOnDuty = stats?.gymSettings?.trainerOnDuty || 'Coach Randy & Coach Maya';
  const pricePerVisit = Number(stats?.gymSettings?.pricePerVisit ?? 25000);
  const priceMonthly = Number(stats?.gymSettings?.priceMonthly ?? 100000);
  const priceAnnual = Number(stats?.gymSettings?.priceAnnual ?? 1200000);

  return (
    <div className="space-y-5 pb-10">
      {/* 0. Live Broadcast Banner (Jika diaktifkan Admin) */}
      {stats?.gymSettings?.announcementActive && stats?.gymSettings?.announcementText && (
        <ScrollReveal animation="animate__fadeInUp">
          <section className="card-luxury border-amber-400/30 rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4" />
            </span>
            <p className="text-xs text-zinc-200 font-medium leading-relaxed flex-1">
              {stats.gymSettings.announcementText}
            </p>
          </section>
        </ScrollReveal>
      )}

      {/* 0A. Banner Pengingat Lengkapi Profil Akun Google */}
      {user?.role === 'member' && user?.profileCompleted === false && (
        <ScrollReveal animation="animate__fadeInUp">
          <section className="card-luxury border-amber-400/45 bg-amber-500/[0.08] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </span>
              <div className="space-y-0.5">
                <h2 className="text-xs sm:text-sm font-extrabold text-amber-300">
                  Profil Akun Google Anda Belum Lengkap
                </h2>
                <p className="text-[11px] text-zinc-200 leading-relaxed">
                  Lengkapi nomor WhatsApp, tinggi/berat badan, dan tujuan latihan agar rekomendasi Workout Split &amp; Makro akurat.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (onOpenEditProfile ? onOpenEditProfile('general') : onNavigateTab?.('profile'))}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <span>Lengkapi Profil</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>
        </ScrollReveal>
      )}

      {/* 0B. PILIHAN PAKET MEMBERSHIP DI ATAS (KHUSUS AKUN BARU / BELUM AKTIF) */}
      {!isPaid && (
        <ScrollReveal animation="animate__fadeInUp">
          <section id="dashboard-choose-plan" className="card-luxury rounded-3xl p-5 sm:p-6 border-amber-400/40 bg-gradient-to-br from-amber-500/[0.06] via-[#12141E] to-[#0D0F17] space-y-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-white">Pilih &amp; Aktifkan Paket Membership Anda</h2>
                <p className="text-xs text-zinc-300 mt-0.5">
                  Akun member Anda sudah siap! Pilih salah satu paket di bawah untuk membuka akses Kartu 3D &amp; QR Presensi.
                </p>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 whitespace-nowrap">
                Belum Memilih Paket
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { id: 'per_visit', name: stats?.gymSettings?.planPerVisitName || 'Per-Visit (Harian)', price: pricePerVisit, numericPrice: pricePerVisit, priceStr: `Rp ${pricePerVisit.toLocaleString('id-ID')}`, durationStr: '1 Hari Kunjungan', desc: stats?.gymSettings?.planPerVisitDesc || 'Akses penuh seluruh alat beban & kardio seharian.' },
                { id: 'bulanan', name: stats?.gymSettings?.planMonthlyName || 'Paket Bulanan (Monthly)', price: priceMonthly, numericPrice: priceMonthly, priceStr: `Rp ${priceMonthly.toLocaleString('id-ID')}`, durationStr: '30 Hari Penuh', desc: stats?.gymSettings?.planMonthlyDesc || 'Akses tak terbatas 30 hari + kartu QR & program latihan.', popular: true },
                { id: 'tahunan', name: stats?.gymSettings?.planAnnualName || 'Paket Tahunan (Annual)', price: priceAnnual, numericPrice: priceAnnual, priceStr: `Rp ${priceAnnual.toLocaleString('id-ID')}`, durationStr: '365 Hari (1 Tahun)', desc: stats?.gymSettings?.planAnnualDesc || 'Akses 1 tahun penuh + prioritas loker & sesi trainer.' }
              ].map((pkg) => (
                <div key={pkg.id} className={`rounded-2xl p-4 flex flex-col justify-between border ${pkg.popular ? 'bg-zinc-900 border-amber-400/50' : 'bg-zinc-900/60 border-white/[0.07]'}`}>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">{pkg.name}</h3>
                      {pkg.popular && <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-neutral-950 shrink-0">POPULER</span>}
                    </div>
                    <strong className="text-xl font-extrabold text-amber-400 block mt-1.5">{pkg.priceStr}</strong>
                    <span className="text-[10px] text-emerald-400 font-semibold block">{pkg.durationStr}</span>
                    <p className="text-[11px] text-zinc-400 mt-1.5 mb-3 leading-relaxed">{pkg.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPayment(pkg)}
                    className={`w-full py-2.5 rounded-xl font-bold text-xs cursor-pointer ${pkg.popular ? 'btn-gold-luxury' : 'bg-zinc-800 hover:bg-zinc-700 text-white'}`}
                  >
                    Pilih Paket &amp; Bayar
                  </button>
                </div>
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* ====================================================================
          ROW 1: MODERN BENTO HERO (7 COL) + 3D DIGITAL PASS WIDGET (5 COL)
         ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* BENTO 1: ATHLETIC COMMAND HERO + SVG ACTIVITY RING */}
        <ScrollReveal animation="animate__fadeInLeft" className="lg:col-span-7 flex">
          <section className="card-luxury rounded-3xl p-6 md:p-7 w-full flex flex-col justify-between relative overflow-hidden">
            {/* Subtle Photographic Backdrop */}
            <div className="absolute inset-0 z-0 pointer-events-none select-none opacity-25">
              <img
                src="/gym-hero-banner.jpg"
                alt=""
                className="w-full h-full object-cover object-[center_30%]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0D0F17] via-[#10121A]/90 to-[#10121A]/70" />
            </div>

            <div className="relative z-10 space-y-5">
              {/* Top Status Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-zinc-900/90 border border-white/10 text-[11px] font-semibold text-zinc-300 max-w-full">
                  <span className={`w-2 h-2 rounded-full shrink-0 status-dot-live ${stats?.gymSettings?.isOpen !== false ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  <span className="truncate">
                    <span className="sm:hidden">{stats?.gymSettings?.isOpen !== false ? 'Buka' : 'Tutup'}</span>
                    <span className="hidden sm:inline">{stats?.gymSettings?.isOpen !== false ? `Gym Buka (${openingHours})` : 'Gym Tutup'}</span>
                  </span>
                  <span className="text-zinc-600 shrink-0">•</span>
                  <span className="text-amber-400 font-bold whitespace-nowrap">{occupancy}/{maxCap} Orang ({occPct}%)</span>
                </div>

                <span className="text-[10px] sm:text-[11px] font-mono text-zinc-400 bg-zinc-900/80 border border-white/[0.06] px-2.5 py-1 rounded-lg whitespace-nowrap">
                  {user?.memberId || 'TRISIS-2026-089'}
                </span>
              </div>

              {/* Greeting + SVG Weekly Activity Ring */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5 pt-1">
                <div className="space-y-1.5">
                  <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-amber-400">
                    {getTimeGreeting()} • {trainerOnDuty}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {user?.name || 'Budi Santoso'}
                  </h1>
                  <p className="text-xs text-zinc-300 max-w-md leading-relaxed">
                    {stats?.gymSettings?.dashboardSubtitle || (
                      <>Target latihan Anda minggu ini <strong className="text-white">{targetDays} sesi</strong> dengan fokus program <strong className="text-amber-300">{workoutSplit.recommendedSplit}</strong>.</>
                    )}
                  </p>
                  {stats?.gymSettings?.dashboardCoachTip && (
                    <p className="text-[11px] text-amber-300/90 bg-amber-400/10 border border-amber-400/20 px-3 py-1.5 rounded-xl mt-2 inline-block leading-snug">
                      💡 Tips Coach: {stats.gymSettings.dashboardCoachTip}
                    </p>
                  )}
                </div>

                {/* Circular SVG Activity Ring (Full-width card on mobile, compact widget on desktop) */}
                {stats?.gymSettings?.showMemberActivityRing !== false && (
                <div className="flex items-center justify-between sm:justify-start gap-3.5 bg-zinc-950/75 border border-white/[0.08] rounded-2xl p-3.5 shrink-0 w-full sm:w-auto">
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <svg className="w-20 h-20 -rotate-90" viewBox="0 0 88 88">
                      <circle
                        cx="44"
                        cy="44"
                        r={ringRadius}
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="7"
                        fill="transparent"
                      />
                      <circle
                        cx="44"
                        cy="44"
                        r={ringRadius}
                        stroke="#F59E0B"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        fill="transparent"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-sm font-black text-white tabular-nums">{streakProgress}%</span>
                      <span className="text-[9px] text-zinc-400 uppercase font-bold">Mingguan</span>
                    </div>
                  </div>
                  <div className="pr-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Progress Sesi</span>
                    <strong className="text-base font-extrabold text-white block mt-0.5">
                      {currentStreak} / {targetDays} Hari
                    </strong>
                    <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1 mt-0.5">
                      <Flame className="w-3 h-3 fill-emerald-400" /> Konsisten
                    </span>
                  </div>
                </div>
                )}
              </div>
            </div>

            {/* Bottom Metric Strip + Primary QR Check-In CTA */}
            <div className="relative z-10 mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
              <div className="grid grid-cols-3 gap-2 sm:gap-6 text-center sm:text-left bg-zinc-950/55 sm:bg-transparent p-3 sm:p-0 rounded-2xl border border-white/[0.06] sm:border-0">
                <div>
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 block">Total Hadir</span>
                  <strong className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                    <AnimatedCounter value={stats?.totalCheckIns || 0} />
                  </strong>
                  <span className="text-[10px] text-zinc-500 ml-1">sesi</span>
                </div>
                <div className="border-x border-white/[0.06] sm:border-0 px-1 sm:px-0">
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 block">Streak Aktif</span>
                  <strong className="text-base sm:text-lg font-extrabold text-amber-400 tabular-nums">
                    <AnimatedCounter value={currentStreak} />
                  </strong>
                  <span className="text-[10px] text-zinc-500 ml-1">hari</span>
                </div>
                <div>
                  <span className="text-[10px] sm:text-[11px] text-zinc-400 block">Indeks BMI</span>
                  <strong className="text-base sm:text-lg font-extrabold text-white tabular-nums">{bmiValue}</strong>
                  <span className="text-[10px] text-emerald-400 ml-1 font-semibold block sm:inline">Ideal</span>
                </div>
              </div>

              {hasMemberQr ? (
                <button
                  onClick={onOpenCheckIn}
                  className="w-full sm:w-auto min-h-[44px] py-3 px-5 rounded-xl btn-gold-luxury text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <QrCode className="w-4 h-4 text-neutral-950" />
                  <span>Tampilkan QR Masuk Gym</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('dashboard-choose-plan');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    } else {
                      onOpenPayment({
                        id: 'bulanan',
                        name: stats?.gymSettings?.planMonthlyName || 'Paket Bulanan (Monthly Pass)',
                        price: priceMonthly,
                        numericPrice: priceMonthly
                      });
                    }
                  }}
                  className="w-full sm:w-auto min-h-[44px] py-3 px-5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-all"
                >
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Pilih Paket Membership</span>
                </button>
              )}
            </div>
          </section>
        </ScrollReveal>

        {/* BENTO 2: 3D INTERACTIVE HOLOGRAPHIC MEMBER PASS WIDGET */}
        {stats?.gymSettings?.showMemberDigitalPass !== false && (
        <ScrollReveal animation="animate__fadeInRight" delay={100} className="lg:col-span-5 flex">
          <Tilt3DCard
            intensity={9}
            scale={1.015}
            className="w-full rounded-3xl p-6 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#181C29] via-[#11141E] to-[#0B0D14] border border-amber-400/30 shadow-2xl"
          >
            {/* Subtle Metallic Grid Pattern */}
            <div className="absolute inset-0 bento-grid-bg opacity-45 pointer-events-none" />
            <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />

            {/* Pass Header */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-white/10 p-1.5 flex items-center justify-center">
                  <img src="/logo.png" alt="Trisis Gym" className="w-full h-full object-contain" />
                </div>
                <div>
                  <span className="text-xs font-black tracking-wider text-white block">TRISIS GYM PASS</span>
                  <span className="text-[10px] text-zinc-400 block">Official Digital Membership</span>
                </div>
              </div>
              <StatusBadge status={isPaid ? 'AKTIF' : 'MENUNGGU BAYAR'} size="xs" />
            </div>

            {/* Pass Middle: Member Identity & Plan */}
            <div className="relative z-10 my-5 p-4 rounded-2xl bg-neutral-950/60 border border-white/[0.07] flex items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">Pemegang Kartu</span>
                <strong className="text-base font-bold text-white truncate block">{user?.name || 'Budi Santoso'}</strong>
                <span className="font-mono text-xs font-bold text-amber-400 block">
                  {user?.memberId || 'TRISIS-2026-089'}
                </span>
              </div>

              <button
                onClick={onOpenCard}
                title="Buka Kartu 3D & Barcode"
                className="w-14 h-14 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-md hover:scale-105 transition-transform cursor-pointer"
              >
                <QrCode className="w-10 h-10 text-neutral-950" />
              </button>
            </div>

            {/* Pass Footer: Plan Details & Actions */}
            <div className="relative z-10 space-y-3">
              <div className="flex items-center justify-between text-xs px-1">
                <div>
                  <span className="text-[10px] text-zinc-400 block">Paket Langganan</span>
                  <strong className="text-zinc-100 font-semibold">
                    {isPaid ? (user?.planName || 'Paket Bulanan (Monthly Pass)') : 'Belum Aktif'}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-zinc-400 block">Berlaku Sampai</span>
                  <strong className="text-amber-300 font-semibold">
                    {isPaid ? (user?.validUntil || '30 Hari Aktif') : '-'}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={onOpenCard}
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-all cursor-pointer active:scale-95"
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Kartu 3D Penuh</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPayment({
                    id: user?.planId || 'bulanan',
                    name: user?.planName && user?.planId ? user.planName : (stats?.gymSettings?.planMonthlyName || 'Paket Bulanan (Monthly Pass)'),
                    numericPrice: user?.planId === 'tahunan' ? priceAnnual : user?.planId === 'per_visit' ? pricePerVisit : priceMonthly
                  })}
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{isPaid ? 'Perpanjang / Ganti' : 'Pilih & Bayar'}</span>
                </button>
              </div>
            </div>
          </Tilt3DCard>
        </ScrollReveal>
        )}
      </div>

      {/* ====================================================================
          ROW 2: INTERACTIVE WORKOUT DAY PREVIEW (7 COL) + MACRO RING CHART (5 COL)
         ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* BENTO 3: INTERACTIVE WORKOUT SPLIT & DAY SWITCHER */}
        {stats?.gymSettings?.showMemberWorkoutPreview !== false && (
        <ScrollReveal animation="animate__fadeInUp" delay={120} className="lg:col-span-7 flex">
          <section className="card-luxury rounded-3xl p-6 w-full flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-white">
                        {workoutSplit.splitName || workoutSplit.recommendedSplit}
                      </h2>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Rekomendasi Random Forest Classifier • Confidence {workoutSplit.confidenceScore || workoutSplit.confidence}%
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => onNavigateTab('recommendations')}
                  className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>Panduan Lengkap</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Interactive Day Pill Selector right on Dashboard */}
              {scheduleDays.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {scheduleDays.map((d, idx) => {
                    const isSelected = safeDayIdx === idx;
                    return (
                      <button
                        key={d.day || idx}
                        type="button"
                        onClick={() => setSelectedDayIdx(idx)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold shadow-md shadow-amber-400/20'
                            : 'bg-zinc-900/80 text-zinc-400 border-white/[0.06] hover:text-white hover:bg-zinc-800'
                        }`}
                      >
                        Gym H{d.day || idx + 1}
                      </button>
                    );
                  })}
                  <span className="px-3 py-2 rounded-xl text-[11px] font-semibold shrink-0 bg-zinc-950/70 text-zinc-400 border border-white/[0.05]">
                    +{restDaysOutside} Hari Istirahat Luar Gym
                  </span>
                </div>
              )}

              {/* Active Day Exercise Preview Box */}
              {currentDayPlan && (
                <div className="p-4 rounded-2xl bg-zinc-950/65 border border-white/[0.07] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                        Jadwal Hari {currentDayPlan.day}
                      </span>
                      <strong className="text-sm font-bold text-white">{currentDayPlan.focus || currentDayPlan.name}</strong>
                    </div>
                    <span className="text-[11px] text-zinc-300 font-medium">
                      {currentDayPlan.exercises ? `${currentDayPlan.exercises.length} Gerakan` : 'Active Recovery'}
                      {currentDayPlan.targetDurationMin ? ` • ~${currentDayPlan.targetDurationMin} mnt` : ''}
                      {currentDayPlan.estimatedCalories ? ` • ~${currentDayPlan.estimatedCalories} kkal` : ''}
                    </span>
                  </div>

                  {currentDayPlan.exercises && currentDayPlan.exercises.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {currentDayPlan.exercises.map((ex, i) => (
                        <div
                          key={i}
                          onClick={() => onNavigateTab('recommendations')}
                          className="p-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-white/[0.05] hover:border-amber-400/30 flex items-center justify-between text-xs cursor-pointer transition-all group"
                        >
                          <span className="font-medium text-zinc-200 group-hover:text-white truncate">{ex}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-amber-400 shrink-0" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400">
                      Hari pemulihan otot & jaringan saraf. Fokus pada peregangan ringan, hidrasi, dan tidur cukup.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
              <span>Frekuensi: <strong className="text-zinc-200">{targetDays} hari / minggu</strong></span>
              <button
                onClick={() => onNavigateTab('profile')}
                className="text-zinc-300 hover:text-amber-400 font-medium cursor-pointer transition-colors"
              >
                Ubah Target Fisik →
              </button>
            </div>
          </section>
        </ScrollReveal>
        )}

        {/* BENTO 4: INTERACTIVE NUTRITION & SVG DONUT CHART */}
        {stats?.gymSettings?.showMemberMacroPreview !== false && (
        <ScrollReveal animation="animate__fadeInUp" delay={200} className="lg:col-span-5 flex">
          <Tilt3DCard
            intensity={5}
            scale={1.01}
            onClick={() => onNavigateTab('recommendations')}
            className="card-luxury-interactive rounded-3xl p-6 w-full flex flex-col justify-between space-y-5 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white group-hover:text-emerald-400 transition-colors">
                    Target Energi & Makro
                  </h2>
                  <p className="text-xs text-zinc-400">Formula Ilmiah Mifflin-St Jeor</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-emerald-400 group-hover:translate-x-1 transition-all" />
            </div>

            {/* Center Visual: Calorie Counter + Macro Distribution Bar */}
            <div className="p-4 rounded-2xl bg-zinc-950/65 border border-white/[0.07] space-y-3.5">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Kebutuhan Harian</span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <strong className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                      <AnimatedCounter value={macroEstimates.targetCalories} formatLocale />
                    </strong>
                    <span className="text-xs font-semibold text-emerald-400">kkal / hari</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-zinc-400 block">TDEE Pemeliharaan</span>
                  <span className="text-xs font-bold text-zinc-300 tabular-nums">{macroEstimates.tdee} kkal</span>
                </div>
              </div>

              {/* Multi-Segment Macro Proportion Bar */}
              <div className="w-full h-2.5 rounded-full bg-zinc-900 overflow-hidden flex gap-0.5 p-0.5 border border-white/[0.05]">
                <div style={{ width: `${pPct}%` }} className="h-full bg-amber-400 rounded-l-full transition-all duration-700" title={`Protein ${pPct}%`} />
                <div style={{ width: `${cPct}%` }} className="h-full bg-emerald-400 transition-all duration-700" title={`Karbohidrat ${cPct}%`} />
                <div style={{ width: `${fPct}%` }} className="h-full bg-sky-400 rounded-r-full transition-all duration-700" title={`Lemak ${fPct}%`} />
              </div>

              {/* 3 Macro Columns */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-white/[0.05]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-[10px] text-zinc-400 font-medium">Protein</span>
                  </div>
                  <strong className="text-sm font-extrabold text-white block mt-1">
                    {macroEstimates.macros.protein.grams}g
                  </strong>
                  <span className="text-[10px] text-zinc-500">{pPct}% kal</span>
                </div>

                <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-white/[0.05]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-[10px] text-zinc-400 font-medium">Karbo</span>
                  </div>
                  <strong className="text-sm font-extrabold text-white block mt-1">
                    {macroEstimates.macros.carbs.grams}g
                  </strong>
                  <span className="text-[10px] text-zinc-500">{cPct}% kal</span>
                </div>

                <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-white/[0.05]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-400" />
                    <span className="text-[10px] text-zinc-400 font-medium">Lemak</span>
                  </div>
                  <strong className="text-sm font-extrabold text-white block mt-1">
                    {macroEstimates.macros.fat.grams}g
                  </strong>
                  <span className="text-[10px] text-zinc-500">{fPct}% kal</span>
                </div>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                Hidrasi acuan: <strong className="text-sky-300">{macroEstimates.hydrationTargetLiters || 2.6} L/hari</strong>
              </span>
              <span className="font-bold text-emerald-400">Lihat Menu →</span>
            </div>
          </Tilt3DCard>
        </ScrollReveal>
        )}
      </div>

      {/* ====================================================================
          ROW 3: QUICK SHORTCUT BAR KE RIWAYAT AKTIVITAS & PROFIL
         ==================================================================== */}
      <ScrollReveal animation="animate__fadeInUp" delay={260}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => onNavigateTab('activity')}
            className="p-4 rounded-2xl card-luxury-interactive text-left flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-white/10 text-amber-400 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-xs font-bold text-white block group-hover:text-amber-400 transition-colors">
                  Riwayat Presensi & Kehadiran
                </strong>
                <span className="text-[11px] text-zinc-400">Lihat catatan jam kedatangan Anda di Trisis Gym</span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
          </button>

          <button
            onClick={() => onNavigateTab('profile')}
            className="p-4 rounded-2xl card-luxury-interactive text-left flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-white/10 text-emerald-400 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-xs font-bold text-white block group-hover:text-emerald-400 transition-colors">
                  Perbarui Parameter Tubuh & Analisis BMI
                </strong>
                <span className="text-[11px] text-zinc-400">
                  Tinggi {profile?.height || 172} cm • Berat {profile?.weight || 68} kg • Berat Ideal Sistem:{' '}
                  {(((Number(profile?.height) || 172) - 100) * (profile?.gender === 'female' ? 0.85 : 0.9)).toFixed(1)} kg
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-emerald-400 group-hover:translate-x-1 transition-all" />
          </button>
        </div>
      </ScrollReveal>
    </div>
  );
}
