import React from 'react';
import {
  User,
  Phone,
  Mail,
  MapPin,
  HeartPulse,
  CreditCard,
  Calendar,
  Target,
  Activity,
  LogOut,
  Scale,
  AlertTriangle,
  Pencil,
  Zap,
  FileText,
  Dumbbell,
  Droplets,
  Flame,
  ChevronRight
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import NotificationSettingsCard from './NotificationSettingsCard';
import { ScrollReveal, AnimatedCounter } from '../../components/Motion';
import {
  GOAL_LABELS,
  EXPERIENCE_LABELS,
  WORKOUT_TYPE_LABELS,
  GENDER_LABELS,
  buildGeneralForm,
  buildFitnessForm,
  getInitials,
  computeSystemPhysiology
} from './profileHelpers';

export default function ProfileView({
  user,
  profile,
  gymSettings,
  onOpenEditProfile,
  onOpenCard,
  onOpenPayment,
  onEnablePush,
  onLogout
}) {
  const needsCompletion = user?.role === 'member' && user?.profileCompleted === false;
  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));

  const general = buildGeneralForm(profile, user);
  const fitness = buildFitnessForm(profile);
  const sys = computeSystemPhysiology(fitness);

  const displayName = general.name || user?.name || 'Member Trisis Gym';
  const displayAvatar = general.avatarUrl || user?.avatarUrl || null;
  const activeWorkoutStyle =
    WORKOUT_TYPE_LABELS[fitness.workoutType || sys.recommendedWorkoutType] || 'Strength (Beban)';

  return (
    <div className="space-y-5 pb-10">
      {/* ============================================================== */}
      {/* 1. KARTU HEADER PROFIL MEMBER (READ-ONLY + TOMBOL EDIT PROFIL) */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp">
        <section className="relative overflow-hidden rounded-3xl p-5 sm:p-7 border border-white/12 bg-[#10131C] shadow-2xl space-y-5">
          {/* Background Foto Halus */}
          <div className="absolute inset-0 z-0 pointer-events-none select-none">
            <img
              src="/gym-hero-banner.jpg"
              alt="Profil Member Trisis Gym"
              className="w-full h-full object-cover object-[center_28%] brightness-[0.35] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D14]/75 via-[#0B0D14]/85 to-[#0D1018]" />
          </div>

          {/* Baris Atas: ID Member & Status Paket */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-950/80 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-200">
              <span className={`w-2 h-2 rounded-full status-dot-live ${isPaid ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              <span className="font-mono">{user?.memberId || 'TRISIS-2026-089'}</span>
            </div>

            <StatusBadge
              status={isPaid ? 'AKTIF' : (user?.status || 'BELUM AKTIF').toUpperCase()}
              size="xs"
            />
          </div>

          {/* Baris Identitas Utama + Tombol Aksi Edit Profil */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl border-2 border-amber-400/55 bg-zinc-900 overflow-hidden flex items-center justify-center shrink-0 shadow-xl">
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-black text-amber-400">
                    {getInitials(displayName)}
                  </span>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                  {gymSettings?.profileHeroTitle || 'Profil Member'}
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
                  {displayName}
                </h1>
                <p className="text-xs text-zinc-300 truncate">{general.email || '-'}</p>
                <span className="inline-block text-[11px] font-semibold text-amber-300/95">
                  {isPaid ? (user?.planName || 'Paket Membership Aktif') : 'Belum Memiliki Paket Aktif'}
                </span>
              </div>
            </div>

            {/* Tombol Utama Menuju Halaman Edit Profil */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenEditProfile?.('general')}
                className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Profil</span>
              </button>

              {onOpenCard && (
                <button
                  type="button"
                  onClick={onOpenCard}
                  className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-zinc-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                  <span>Kartu 3D</span>
                </button>
              )}
            </div>
          </div>

          {/* Ringkasan Cepat 4 Metrik Fisik (2x2 pada layar <380px, 1x4 pada >=380px) */}
          {gymSettings?.profileHeroSubtitle && (
            <p className="relative z-10 text-xs text-zinc-300/95 leading-relaxed">
              {gymSettings.profileHeroSubtitle}
            </p>
          )}
          <div className="relative z-10 grid grid-cols-2 min-[380px]:grid-cols-4 gap-2 bg-neutral-950/75 backdrop-blur-xl border border-white/10 rounded-2xl p-3 text-center">
            <div className="p-1.5 min-[380px]:p-0">
              <span className="text-[10px] text-zinc-400 block">Usia</span>
              <strong className="text-xs sm:text-sm font-black text-white">
                <AnimatedCounter value={fitness.age} /> thn
              </strong>
            </div>
            <div className="p-1.5 min-[380px]:p-0 border-l border-white/10">
              <span className="text-[10px] text-zinc-400 block">Tinggi</span>
              <strong className="text-xs sm:text-sm font-black text-white">
                <AnimatedCounter value={fitness.height} /> cm
              </strong>
            </div>
            <div className="p-1.5 min-[380px]:p-0 border-t min-[380px]:border-t-0 min-[380px]:border-l border-white/10">
              <span className="text-[10px] text-zinc-400 block">Berat</span>
              <strong className="text-xs sm:text-sm font-black text-amber-400">
                <AnimatedCounter value={fitness.weight} /> kg
              </strong>
            </div>
            <div className="p-1.5 min-[380px]:p-0 border-t border-l min-[380px]:border-t-0 border-white/10">
              <span className="text-[10px] text-zinc-400 block">BMI</span>
              <strong className="text-xs sm:text-sm font-black text-emerald-400">
                {sys.bmiVal}
              </strong>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Pengingat Jika Profil Google Belum Lengkap */}
      {gymSettings?.profileCoachNote && (
        <div className="p-3.5 rounded-2xl bg-amber-400/[0.08] border border-amber-400/25 text-xs text-amber-200/95 leading-relaxed">
          📌 <strong className="text-amber-300">Catatan Pelatih:</strong> {gymSettings.profileCoachNote}
        </div>
      )}
      {needsCompletion && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-scale-in">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="space-y-0.5 text-xs">
              <h2 className="font-extrabold text-amber-300">Profil Anda Belum Lengkap</h2>
              <p className="text-zinc-200 text-[11px] leading-relaxed">
                Lengkapi nomor WhatsApp dan data fisik Anda di halaman Edit Profil.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenEditProfile?.('general')}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <span>Lengkapi Sekarang</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. KARTU STATUS & MASA BERLAKU MEMBERSHIP (READ-ONLY) */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp" delay={50}>
        <section className="card-luxury rounded-2xl p-5 space-y-4 border-amber-400/20">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs font-extrabold text-white uppercase tracking-wider">
                  Status &amp; Masa Keanggotaan
                </h2>
                <p className="text-[11px] text-zinc-400">Rincian paket aktif pada akun member Anda</p>
              </div>
            </div>

            {onOpenPayment && (
              <button
                type="button"
                onClick={() =>
                  onOpenPayment({
                    id: user?.planId || 'bulanan',
                    name: isPaid ? user?.planName : undefined
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isPaid ? 'Perpanjang Paket' : 'Pilih Paket'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">ID Member</span>
              <strong className="font-mono font-bold text-amber-400 block mt-0.5 truncate">
                {user?.memberId || '-'}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Paket Saat Ini</span>
              <strong className="font-bold text-white block mt-0.5 truncate">
                {user?.planName || 'Belum Memiliki Paket'}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Bergabung Sejak</span>
              <strong className="font-semibold text-zinc-200 mt-0.5 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-zinc-400 shrink-0" />
                <span className="truncate">{user?.joinedDate || '-'}</span>
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Berlaku Sampai</span>
              <strong className={`font-bold block mt-0.5 ${isPaid ? 'text-emerald-400' : 'text-amber-300'}`}>
                {isPaid ? (user?.validUntil || '-') : (user?.status || 'Belum Aktif')}
              </strong>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* ============================================================== */}
      {/* 3. KARTU INFORMASI PROFIL UMUM (READ-ONLY LENGKAP) */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp" delay={90}>
        <section className="card-luxury rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs font-extrabold text-white uppercase tracking-wider">
                  Informasi Profil Umum
                </h2>
                <p className="text-[11px] text-zinc-400">Identitas diri, kontak WhatsApp &amp; domisili</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenEditProfile?.('general')}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Pencil className="w-3 h-3" />
              <span>Ubah</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <User className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-400 block">Nama Lengkap</span>
                <strong className="text-white font-bold block mt-0.5 truncate">{displayName}</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <Mail className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-400 block">Alamat Email</span>
                <strong className="text-white font-bold block mt-0.5 truncate">{general.email || '-'}</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <Phone className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-400 block">Nomor WhatsApp</span>
                <strong className={`font-bold block mt-0.5 ${general.phone ? 'text-white' : 'text-amber-300/90'}`}>
                  {general.phone || 'Belum dilengkapi'}
                </strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <HeartPulse className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-400 block">Kontak Darurat</span>
                <strong className="text-zinc-200 font-semibold block mt-0.5 truncate">
                  {general.emergencyContact || 'Belum diisi'}
                </strong>
              </div>
            </div>

            <div className="sm:col-span-2 p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-zinc-400 block">Alamat Domisili</span>
                <strong className="text-zinc-200 font-semibold block mt-0.5">
                  {general.address || 'Belum diisi'}
                </strong>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* ============================================================== */}
      {/* 4. KARTU PROFIL KEBUGARAN & ANALISIS FISIK (READ-ONLY LENGKAP) */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp" delay={130}>
        <section className="card-luxury rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs font-extrabold text-white uppercase tracking-wider">
                  Profil Kebugaran &amp; Fisik
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Dasar rekomendasi Workout Split &amp; target makronutrisi Anda
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenEditProfile?.('fitness')}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Pencil className="w-3 h-3" />
              <span>Ubah</span>
            </button>
          </div>

          {/* Grid Rincian Kebugaran */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Jenis Kelamin</span>
              <strong className="text-white font-bold block mt-0.5">
                {GENDER_LABELS[fitness.gender] || 'Pria'}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Tingkat Pengalaman</span>
              <strong className="text-white font-bold block mt-0.5">
                {EXPERIENCE_LABELS[fitness.experienceLevel] || 'Menengah'}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Frekuensi Latihan</span>
              <strong className="text-amber-400 font-extrabold block mt-0.5">
                {fitness.daysPerWeek} Hari / Minggu
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-400 block">Gaya Latihan</span>
              <strong className="text-white font-bold block mt-0.5 truncate">
                {activeWorkoutStyle}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <Target className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-zinc-400 block">Tujuan Kebugaran Utama</span>
                <strong className="text-white font-bold block mt-0.5">
                  {GOAL_LABELS[fitness.fitnessGoal] || 'Pembentukan Otot'}
                </strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3">
              <Dumbbell className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-zinc-400 block">Target Berat Ideal (Broca)</span>
                <strong className="text-emerald-400 font-extrabold block mt-0.5">
                  {sys.idealWeight} kg{' '}
                  <span className="text-[11px] font-normal text-zinc-400">
                    (Normal WHO: {sys.minNormalKg}–{sys.maxNormalKg} kg)
                  </span>
                </strong>
              </div>
            </div>
          </div>

          {/* Ringkasan BMI & Estimasi Fisiologis */}
          {gymSettings?.showProfileBmiCard !== false && (
            <div className="p-4 rounded-2xl bg-zinc-950/70 border border-white/[0.07] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scale className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold text-white">
                    Indeks Massa Tubuh (BMI): <span className="font-mono text-amber-300">{sys.bmiVal} kg/m²</span>
                  </span>
                </div>
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${sys.bmiBadgeStyle}`}>
                  {sys.bmiCategory}
                </span>
              </div>

              <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-white/[0.05]">
                <div
                  className={`h-full bg-gradient-to-r ${sys.bmiBarColor} rounded-full transition-all duration-700`}
                  style={{ width: `${sys.bmiPct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-0.5 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                  <span className="text-[10px] text-zinc-400 flex items-center justify-center gap-1">
                    <Flame className="w-3 h-3 text-amber-400" /> Lemak
                  </span>
                  <strong className="text-white font-black block mt-0.5">
                    {fitness.fatPercentage !== '' && Number.isFinite(Number(fitness.fatPercentage))
                      ? `${Number(fitness.fatPercentage)}%`
                      : `~${sys.estFat}%`}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                  <span className="text-[10px] text-zinc-400 flex items-center justify-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-400" /> Air/Hari
                  </span>
                  <strong className="text-emerald-400 font-black block mt-0.5">
                    {fitness.waterIntake !== '' && Number.isFinite(Number(fitness.waterIntake))
                      ? `${Number(fitness.waterIntake)} L`
                      : `${sys.estWater} L`}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                  <span className="text-[10px] text-zinc-400 flex items-center justify-center gap-1">
                    <HeartPulse className="w-3 h-3 text-rose-400" /> Istirahat
                  </span>
                  <strong className="text-sky-400 font-black block mt-0.5">
                    {fitness.restingBpm !== '' && Number.isFinite(Number(fitness.restingBpm))
                      ? `${Math.round(Number(fitness.restingBpm))} BPM`
                      : `${sys.estBpm} BPM`}
                  </strong>
                </div>
              </div>

              <p className="text-[11px] text-zinc-300 leading-relaxed">
                💡 <strong className="text-amber-300">Analisis:</strong> {sys.systemAdvice}
              </p>
            </div>
          )}

          {/* Catatan Kondisi Fisik / Cedera */}
          <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-start gap-3 text-xs">
            <FileText className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] text-zinc-400 block">Catatan Cedera / Kondisi Fisik</span>
              <p className="text-zinc-200 font-medium mt-0.5 leading-relaxed">
                {fitness.medicalNotes || 'Tidak ada catatan cedera atau batasan fisik khusus.'}
              </p>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* ============================================================== */}
      {/* 5. NOTIFIKASI HP (KHUSUS APLIKASI) & KELUAR AKUN */}
      {/* ============================================================== */}
      {onEnablePush && <NotificationSettingsCard onEnablePush={onEnablePush} />}

      {onLogout && (
        <ScrollReveal animation="animate__fadeInUp" delay={160}>
          <div className="card-luxury rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">Keluar dari Akun</h3>
              <p className="text-xs text-zinc-400">Akhiri sesi aktif dengan aman pada perangkat ini.</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4 text-rose-400" />
              <span>Logout</span>
            </button>
          </div>
        </ScrollReveal>
      )}
    </div>
  );
}
