import React, { useState, useRef } from 'react';
import {
  User,
  Phone,
  Mail,
  MapPin,
  HeartPulse,
  Camera,
  Trash2,
  CreditCard,
  Calendar,
  Save,
  CheckCircle2,
  Target,
  Activity,
  Loader2,
  LogOut,
  Scale,
  AlertTriangle,
  ArrowRight,
  Zap,
  FileText
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { ScrollReveal, AnimatedCounter } from '../../components/Motion';

function buildGeneralForm(profile, user) {
  return {
    name: profile?.name || user?.name || '',
    email: profile?.email || user?.email || '',
    phone: profile?.phone || user?.phone || '',
    avatarUrl: profile?.avatarUrl !== undefined ? profile.avatarUrl : (user?.avatarUrl || null),
    emergencyContact: profile?.emergencyContact !== undefined ? profile.emergencyContact : (user?.emergencyContact || ''),
    address: profile?.address !== undefined ? profile.address : (user?.address || '')
  };
}

function buildFitnessForm(profile) {
  return {
    age: profile?.age || 23,
    gender: profile?.gender || 'male',
    height: profile?.height || 172,
    weight: profile?.weight || 68,
    targetWeight: profile?.targetWeight || 72,
    fatPercentage: profile?.fatPercentage || profile?.fat_percentage || '',
    waterIntake: profile?.waterIntake || profile?.water_intake || '',
    restingBpm: profile?.restingBpm || profile?.resting_bpm || 64,
    workoutType: profile?.workoutType || profile?.workout_type || 'strength',
    daysPerWeek: profile?.daysPerWeek || 4,
    experienceLevel: profile?.experienceLevel || 'intermediate',
    fitnessGoal: profile?.fitnessGoal || 'muscle_building',
    medicalNotes: profile?.medicalNotes || ''
  };
}

function getInitials(name) {
  const parts = String(name || 'M').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function compressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Pilih file gambar berformat JPG, PNG, atau WebP.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Ukuran file gambar maksimal 5 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar rusak atau format tidak didukung.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        // Center-crop square avatar
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileView({
  user,
  profile,
  gymSettings,
  onUpdateProfile,
  onNavigateTab,
  onOpenCard,
  onOpenPayment,
  onLogout
}) {
  const needsCompletion = user?.role === 'member' && user?.profileCompleted === false;
  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));

  // 2 Kategori Profil: 'general' (Profil Umum) | 'fitness' (Profil Kebugaran)
  const [activeCategory, setActiveCategory] = useState('general');

  const [generalData, setGeneralData] = useState(() => buildGeneralForm(profile, user));
  const [fitnessData, setFitnessData] = useState(() => buildFitnessForm(profile));
  const [prevSyncKey, setPrevSyncKey] = useState(
    `${profile?.lastUpdated || ''}:${user?.name || ''}:${user?.email || ''}:${user?.phone || ''}:${user?.avatarUrl ? '1' : '0'}`
  );

  const [generalDirty, setGeneralDirty] = useState(false);
  const [fitnessDirty, setFitnessDirty] = useState(false);
  const [isSubmittingGeneral, setIsSubmittingGeneral] = useState(false);
  const [isSubmittingFitness, setIsSubmittingFitness] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [avatarError, setAvatarError] = useState('');
  const [generalErrors, setGeneralErrors] = useState({});
  const [fitnessErrors, setFitnessErrors] = useState({});
  const fileInputRef = useRef(null);

  const currentSyncKey = `${profile?.lastUpdated || ''}:${user?.name || ''}:${user?.email || ''}:${user?.phone || ''}:${user?.avatarUrl ? '1' : '0'}`;
  if (currentSyncKey !== prevSyncKey) {
    setPrevSyncKey(currentSyncKey);
    if (profile && typeof profile === 'object' && !(profile instanceof Promise)) {
      setGeneralData(buildGeneralForm(profile, user));
      setFitnessData(buildFitnessForm(profile));
      setGeneralDirty(false);
      setFitnessDirty(false);
    }
  }

  const handleGeneralChange = (field, value) => {
    setGeneralData((prev) => ({ ...prev, [field]: value }));
    setGeneralDirty(true);
    setSaveSuccessMsg('');
    if (generalErrors[field]) {
      setGeneralErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleFitnessChange = (field, value) => {
    setFitnessData((prev) => ({ ...prev, [field]: value }));
    setFitnessDirty(true);
    setSaveSuccessMsg('');
    if (fitnessErrors[field]) {
      setFitnessErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError('');
    try {
      const compressedDataUrl = await compressAvatarFile(file);
      handleGeneralChange('avatarUrl', compressedDataUrl);
    } catch (err) {
      setAvatarError(err?.message || 'Gagal memproses foto profil.');
    }
  };

  const validateGeneral = () => {
    const errs = {};
    const cleanName = String(generalData.name || '').trim();
    const cleanEmail = String(generalData.email || '').trim().toLowerCase();
    const cleanPhone = String(generalData.phone || '').trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (cleanName.length < 2) {
      errs.name = 'Nama lengkap minimal 2 karakter.';
    }
    if (!emailRegex.test(cleanEmail)) {
      errs.email = 'Format alamat email tidak valid.';
    }
    if (needsCompletion && cleanPhone.length < 8) {
      errs.phone = 'Nomor WhatsApp aktif wajib diisi (minimal 8 digit) untuk melengkapi profil akun Google.';
    } else if (cleanPhone.length > 0 && cleanPhone.length < 8) {
      errs.phone = 'Nomor WhatsApp minimal 8 digit.';
    }

    setGeneralErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateFitness = () => {
    const errs = {};
    const age = Number(fitnessData.age);
    const weight = Number(fitnessData.weight);
    const height = Number(fitnessData.height);

    if (!age || age < 14 || age > 90) {
      errs.age = 'Usia harus di antara 14 dan 90 tahun.';
    }
    if (!weight || weight < 35 || weight > 250) {
      errs.weight = 'Berat badan harus di antara 35 dan 250 kg.';
    }
    if (!height || height < 120 || height > 230) {
      errs.height = 'Tinggi badan harus di antara 120 dan 230 cm.';
    }

    setFitnessErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const computeSystemPhysiology = (data) => {
    const hCm = Number(data.height) || 172;
    const hM = hCm / 100;
    const wK = Number(data.weight) || 68;
    const ageVal = Number(data.age) || 23;
    const isFemale = data.gender === 'female';
    const isMale = !isFemale;
    const bmiNum = hM > 0 ? wK / (hM * hM) : 23;

    const idealWeight = Number(
      (hCm >= 150
        ? (hCm - 100) * (isFemale ? 0.85 : 0.9)
        : (isFemale ? 21.5 : 22.2) * hM * hM
      ).toFixed(1)
    );

    const estFat = Math.max(
      8,
      Math.min(45, parseFloat((1.2 * bmiNum + 0.23 * ageVal - 10.8 * (isMale ? 1 : 0) - 5.4).toFixed(1)))
    );

    let fatCategory = 'Bugar / Standar';
    if (isMale) {
      if (estFat < 14) fatCategory = 'Atletis';
      else if (estFat <= 20) fatCategory = 'Bugar / Ideal';
      else if (estFat <= 25) fatCategory = 'Rata-rata';
      else fatCategory = 'Di Atas Ideal';
    } else {
      if (estFat < 21) fatCategory = 'Atletis';
      else if (estFat <= 27) fatCategory = 'Bugar / Ideal';
      else if (estFat <= 32) fatCategory = 'Rata-rata';
      else fatCategory = 'Di Atas Ideal';
    }

    const estWater = Math.max(1.5, Math.min(4.0, parseFloat((wK * 0.035).toFixed(1))));
    const waterGlasses = Math.round((estWater * 1000) / 250);

    const exp = data.experienceLevel || 'intermediate';
    const estBpm = exp === 'advanced' ? 58 : exp === 'intermediate' ? 64 : 70;
    const bpmDesc =
      exp === 'advanced'
        ? 'Acuan terlatih (55–62 BPM)'
        : exp === 'intermediate'
        ? 'Acuan bugar aktif (60–68 BPM)'
        : 'Acuan standar pemula (66–74 BPM)';

    const goal = data.fitnessGoal || 'muscle_building';
    const recommendedWorkoutType = goal === 'fat_loss' ? 'hiit' : 'strength';

    return {
      idealWeight,
      estFat,
      fatCategory,
      estWater,
      waterGlasses,
      estBpm,
      bpmDesc,
      recommendedWorkoutType
    };
  };

  const handleSubmitGeneral = async (e) => {
    e.preventDefault();
    if (!validateGeneral()) return;

    setIsSubmittingGeneral(true);
    setGeneralErrors({});
    try {
      await onUpdateProfile({
        section: 'general',
        name: generalData.name.trim(),
        email: generalData.email.trim().toLowerCase(),
        phone: generalData.phone.trim(),
        avatarUrl: generalData.avatarUrl || null,
        emergencyContact: generalData.emergencyContact.trim(),
        address: generalData.address.trim()
      });
      setGeneralDirty(false);
      setSaveSuccessMsg('Profil umum (identitas, foto, email & WhatsApp) berhasil disimpan!');
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } catch (err) {
      setGeneralErrors({ form: err?.message || 'Gagal menyimpan perubahan profil umum.' });
    } finally {
      setIsSubmittingGeneral(false);
    }
  };

  const handleSubmitFitness = async (e) => {
    e.preventDefault();
    if (!validateFitness()) return;

    const sys = computeSystemPhysiology(fitnessData);
    setIsSubmittingFitness(true);
    setFitnessErrors({});
    try {
      await onUpdateProfile({
        section: 'fitness',
        ...fitnessData,
        targetWeight: sys.idealWeight,
        fatPercentage: sys.estFat,
        waterIntake: sys.estWater,
        restingBpm: sys.estBpm
      });
      setFitnessDirty(false);
      setSaveSuccessMsg('Profil kebugaran berhasil disimpan! Rekomendasi Workout Split & Makronutrisi diperbarui otomatis.');
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } catch (err) {
      setFitnessErrors({ form: err?.message || 'Gagal menyimpan profil kebugaran.' });
    } finally {
      setIsSubmittingFitness(false);
    }
  };

  const displayName = generalData.name || user?.name || 'Member Trisis Gym';
  const displayAvatar = generalData.avatarUrl || user?.avatarUrl || null;

  return (
    <div className="space-y-5 pb-10">
      {/* ============================================================== */}
      {/* FULL-BLEED CINEMATIC MEMBER HERO BANNER — PROFIL MEMBER */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp">
        <section className="relative overflow-hidden rounded-3xl min-h-[210px] p-6 md:p-8 flex flex-col justify-between border border-white/12 shadow-2xl">
          <div className="absolute inset-0 z-0 pointer-events-none select-none">
            <img
              src="/gym-hero-banner.jpg"
              alt="Profil Member Trisis Gym"
              className="w-full h-full object-cover object-[center_28%] brightness-[0.48] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#07080C]/90 via-[#07080C]/70 to-[#07080C]/40" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-transparent to-transparent" />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-200">
              <span className={`w-2 h-2 rounded-full status-dot-live ${isPaid ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              <span>ID Member: {user?.memberId || 'TRISIS-2026-089'}</span>
            </div>

            <span className="text-xs font-bold text-amber-300 bg-neutral-950/75 backdrop-blur-md px-3.5 py-1 rounded-full border border-amber-400/30">
              {isPaid ? (user?.planName || 'Paket Aktif') : 'Belum Memilih Paket'}
            </span>
          </div>

          <div className="relative z-10 mt-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Avatar Preview in Hero */}
              <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl border-2 border-amber-400/50 bg-zinc-900 overflow-hidden flex items-center justify-center shrink-0 shadow-xl">
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xl font-black text-amber-400">
                    {getInitials(displayName)}
                  </span>
                )}
              </div>

              <div className="space-y-1 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                  {gymSettings?.profileHeroTitle || 'Pengaturan Profil Member'}
                </span>
                <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md truncate">
                  {displayName}
                </h1>
                <p className="text-xs text-zinc-200 max-w-xl leading-relaxed">
                  Kelola <strong>Profil Umum</strong> (foto, email, WhatsApp &amp; masa member) dan <strong>Profil Kebugaran</strong> secara terpisah.
                </p>
              </div>
            </div>

            {/* Floating Glass Biometric Summary Pills */}
            <div className="grid grid-cols-3 gap-2.5 bg-neutral-950/80 backdrop-blur-xl border border-white/15 rounded-2xl p-3 text-center w-full md:w-auto shrink-0">
              <div className="px-2">
                <span className="text-[10px] text-zinc-400 block">Usia</span>
                <strong className="text-sm font-black text-white"><AnimatedCounter value={fitnessData.age} /> thn</strong>
              </div>
              <div className="px-2 border-x border-white/10">
                <span className="text-[10px] text-zinc-400 block">Tinggi</span>
                <strong className="text-sm font-black text-white"><AnimatedCounter value={fitnessData.height} /> cm</strong>
              </div>
              <div className="px-2">
                <span className="text-[10px] text-zinc-400 block">Berat</span>
                <strong className="text-sm font-black text-amber-400"><AnimatedCounter value={fitnessData.weight} /> kg</strong>
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Banner Onboarding Lengkapi Profil Akun Google */}
      {needsCompletion && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/40 flex items-start gap-3 animate-scale-in">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-xs">
            <h2 className="font-extrabold text-amber-300 text-sm">
              Lengkapi Profil Akun Google Anda
            </h2>
            <p className="text-amber-100/90 leading-relaxed">
              Login Google hanya mengisi nama &amp; email awal. Lengkapi <strong>Nomor WhatsApp</strong> di tab <strong>Profil Umum</strong> dan sesuaikan data tubuh di tab <strong>Profil Kebugaran</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Global Success Toast Banner */}
      {saveSuccessMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-300 text-xs font-semibold animate-scale-in"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{saveSuccessMsg}</span>
          </div>
          {!isPaid && onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('dashboard')}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-[11px] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <span>Pilih Paket Membership</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2-CATEGORY SEGMENTED TAB BAR: PROFIL UMUM vs PROFIL KEBUGARAN */}
      {/* ============================================================== */}
      <div
        role="tablist"
        aria-label="Kategori Pengaturan Profil"
        className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-zinc-900/90 border border-white/[0.08]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'general'}
          onClick={() => setActiveCategory('general')}
          className={`min-h-[46px] px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeCategory === 'general'
              ? 'bg-amber-400 text-neutral-950 shadow-lg shadow-amber-400/20'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span className="truncate">Profil Umum</span>
          {(needsCompletion || generalDirty) && (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeCategory === 'general' ? 'bg-neutral-950' : 'bg-amber-400'
              }`}
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'fitness'}
          onClick={() => setActiveCategory('fitness')}
          className={`min-h-[46px] px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeCategory === 'fitness'
              ? 'bg-amber-400 text-neutral-950 shadow-lg shadow-amber-400/20'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <Activity className="w-4 h-4 shrink-0" />
          <span className="truncate">Profil Kebugaran</span>
          {fitnessDirty && (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeCategory === 'fitness' ? 'bg-neutral-950' : 'bg-amber-400'
              }`}
            />
          )}
        </button>
      </div>

      {/* ============================================================== */}
      {/* KATEGORI 1: PROFIL UMUM (FOTO, IDENTITAS, KONTAK & MASA MEMBER) */}
      {/* ============================================================== */}
      {activeCategory === 'general' && (
        <div className="space-y-4 md:space-y-5 animate-fade-up">
          {/* Kartu Status & Masa Berlaku Membership */}
          <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4 border-amber-400/20">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    Status &amp; Masa Member
                  </h3>
                  <p className="text-[11px] text-zinc-400">Informasi keanggotaan &amp; masa aktif akun Anda</p>
                </div>
              </div>
              <StatusBadge status={isPaid ? 'AKTIF' : (user?.status || 'BELUM AKTIF').toUpperCase()} size="xs" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">ID Member</span>
                <strong className="font-mono font-bold text-amber-400 block mt-0.5 truncate">
                  {user?.memberId || '-'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Paket Aktif</span>
                <strong className="font-bold text-white block mt-0.5 truncate">
                  {isPaid ? (user?.planName || 'Paket Aktif') : 'Belum Aktif'}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Bergabung Sejak</span>
                <strong className="font-semibold text-zinc-200 block mt-0.5 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-zinc-400 shrink-0" />
                  <span className="truncate">{user?.joinedDate || '-'}</span>
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Masa Berlaku s/d</span>
                <strong className={`font-bold block mt-0.5 ${isPaid ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {isPaid ? (user?.validUntil || '-') : 'Belum Aktif'}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {onOpenPayment && (
                <button
                  type="button"
                  onClick={() => onOpenPayment({
                    id: user?.planId || 'bulanan',
                    name: isPaid ? user?.planName : undefined
                  })}
                  className="px-4 py-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isPaid ? 'Perpanjang / Ganti Paket' : 'Pilih & Aktifkan Paket'}</span>
                </button>
              )}
              {onOpenCard && (
                <button
                  type="button"
                  onClick={onOpenCard}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 border border-white/10 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                  <span>Lihat Kartu Member 3D</span>
                </button>
              )}
            </div>
          </div>

          {/* Form Edit Profil Umum (Foto, Nama, Email, WA, Kontak Darurat, Alamat) */}
          <form onSubmit={handleSubmitGeneral} className="space-y-4">
            {generalErrors.form && (
              <div role="alert" className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/25 text-rose-300 text-xs font-medium">
                {generalErrors.form}
              </div>
            )}

            {/* Upload / Ganti Foto Profil */}
            <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                  <Camera className="w-3.5 h-3.5" />
                </div>
                <span>Foto Profil Member</span>
              </h3>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-20 h-20 rounded-2xl border-2 border-amber-400/40 bg-zinc-900 overflow-hidden flex items-center justify-center shrink-0">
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

                <div className="space-y-2 flex-1">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Unggah foto profil Anda (JPG, PNG, atau WebP). Gambar otomatis dikompresi ke 256×256px agar cepat dimuat.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-400" />
                      <span>{displayAvatar ? 'Ganti Foto' : 'Unggah Foto'}</span>
                    </button>
                    {displayAvatar && (
                      <button
                        type="button"
                        onClick={() => handleGeneralChange('avatarUrl', null)}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Foto</span>
                      </button>
                    )}
                  </div>
                  {avatarError && <p className="text-[11px] text-rose-400 font-medium">{avatarError}</p>}
                </div>
              </div>
            </div>

            {/* Data Identitas & Kontak */}
            <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <span>Data Diri &amp; Kontak</span>
                </h3>
                {needsCompletion && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                    Perlu Dilengkapi
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="profile-name" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Nama Lengkap *
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-name"
                      type="text"
                      value={generalData.name}
                      onChange={(e) => handleGeneralChange('name', e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className={`w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                        generalErrors.name ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                      }`}
                    />
                  </div>
                  {generalErrors.name && <p className="text-[10px] text-rose-400 mt-1 font-medium">{generalErrors.name}</p>}
                </div>

                <div>
                  <label htmlFor="profile-email" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Alamat Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-email"
                      type="email"
                      value={generalData.email}
                      onChange={(e) => handleGeneralChange('email', e.target.value)}
                      placeholder="nama@email.com"
                      className={`w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                        generalErrors.email ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                      }`}
                    />
                  </div>
                  {generalErrors.email && <p className="text-[10px] text-rose-400 mt-1 font-medium">{generalErrors.email}</p>}
                </div>

                <div>
                  <label htmlFor="profile-phone" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Nomor WhatsApp {needsCompletion ? '*' : ''}
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-phone"
                      type="tel"
                      value={generalData.phone}
                      onChange={(e) => handleGeneralChange('phone', e.target.value)}
                      placeholder="Contoh: 0812-3456-7890"
                      className={`w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                        generalErrors.phone
                          ? 'border-rose-500/50 bg-rose-950/20'
                          : needsCompletion && !generalData.phone
                          ? 'border-amber-400/50 bg-amber-500/[0.04]'
                          : 'border-white/[0.08]'
                      }`}
                    />
                  </div>
                  {generalErrors.phone && <p className="text-[10px] text-rose-400 mt-1 font-medium">{generalErrors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="profile-emergency" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Kontak Darurat (Opsional)
                  </label>
                  <div className="relative">
                    <HeartPulse className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-emergency"
                      type="text"
                      value={generalData.emergencyContact}
                      onChange={(e) => handleGeneralChange('emergencyContact', e.target.value)}
                      placeholder="Contoh: Ibu Siti - 0813-xxxx-xxxx"
                      className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="profile-address" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Alamat Domisili (Opsional)
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3" />
                  <input
                    id="profile-address"
                    type="text"
                    value={generalData.address}
                    onChange={(e) => handleGeneralChange('address', e.target.value)}
                    placeholder="Contoh: Caringin, Kabupaten Bogor"
                    className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Save Button Kategori Profil Umum */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={isSubmittingGeneral}
                className={`w-full min-h-[44px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  generalDirty || needsCompletion
                    ? 'btn-gold-luxury'
                    : 'bg-zinc-800/80 hover:bg-zinc-800 text-zinc-300 border border-white/[0.08]'
                }`}
              >
                {isSubmittingGeneral ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-neutral-950" />
                    <span>Menyimpan Profil Umum...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>
                      {needsCompletion
                        ? 'Simpan & Lengkapi Profil Umum'
                        : generalDirty
                        ? 'Simpan Perubahan Profil Umum'
                        : 'Profil Umum Terkini'}
                    </span>
                  </>
                )}
              </button>
              {generalDirty && (
                <p className="text-[11px] text-center text-amber-400 mt-1.5 font-semibold animate-pulse">
                  Ada perubahan pada Profil Umum yang belum disimpan.
                </p>
              )}
            </div>
          </form>

          {/* Kartu Sesi Masuk & Logout */}
          {onLogout && (
            <div className="card-luxury rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Keluar dari Akun</h3>
                <p className="text-xs text-zinc-400">Akhiri sesi aktif dengan aman di perangkat ini.</p>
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
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* KATEGORI 2: PROFIL KEBUGARAN (BIOMETRIK, BMI, TARGET & ML) */}
      {/* ============================================================== */}
      {activeCategory === 'fitness' && (
        <form onSubmit={handleSubmitFitness} className="space-y-4 md:space-y-5 animate-fade-up">
          {fitnessErrors.form && (
            <div role="alert" className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/25 text-rose-300 text-xs font-medium">
              {fitnessErrors.form}
            </div>
          )}

          {gymSettings?.profileCoachNote && (
            <div className="p-3.5 rounded-2xl bg-amber-400/[0.07] border border-amber-400/25 text-[11px] text-amber-200 leading-relaxed">
              📌 <strong>Catatan Pelatih:</strong> {gymSettings.profileCoachNote}
            </div>
          )}

          {/* Section 1: Data Biometrik Fisik */}
          <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <span>Data Biometrik Fisik</span>
            </h3>

            {/* Gender Selector */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Jenis Kelamin (untuk kalkulasi laju basal BMR)
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFitnessChange('gender', 'male')}
                  className={`py-2.5 text-xs font-semibold rounded-xl border transition-all duration-300 cursor-pointer ${
                    fitnessData.gender === 'male'
                      ? 'bg-zinc-800 border-amber-400/50 text-amber-400 font-bold shadow-sm'
                      : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  Pria
                </button>
                <button
                  type="button"
                  onClick={() => handleFitnessChange('gender', 'female')}
                  className={`py-2.5 text-xs font-semibold rounded-xl border transition-all duration-300 cursor-pointer ${
                    fitnessData.gender === 'female'
                      ? 'bg-zinc-800 border-amber-400/50 text-amber-400 font-bold shadow-sm'
                      : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  Wanita
                </button>
              </div>
            </div>

            {/* Usia, Tinggi, Berat */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="fit-age" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Usia (Tahun)
                </label>
                <input
                  id="fit-age"
                  type="number"
                  min="14"
                  max="90"
                  value={fitnessData.age}
                  onChange={(e) => handleFitnessChange('age', e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                    fitnessErrors.age ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                  }`}
                />
                {fitnessErrors.age && <p className="text-[10px] text-rose-400 mt-1 font-medium">{fitnessErrors.age}</p>}
              </div>

              <div>
                <label htmlFor="fit-height" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Tinggi Badan (cm)
                </label>
                <input
                  id="fit-height"
                  type="number"
                  min="120"
                  max="230"
                  value={fitnessData.height}
                  onChange={(e) => handleFitnessChange('height', e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                    fitnessErrors.height ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                  }`}
                />
                {fitnessErrors.height && <p className="text-[10px] text-rose-400 mt-1 font-medium">{fitnessErrors.height}</p>}
              </div>

              <div>
                <label htmlFor="fit-weight" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Berat Badan Saat Ini (kg)
                </label>
                <input
                  id="fit-weight"
                  type="number"
                  min="35"
                  max="250"
                  value={fitnessData.weight}
                  onChange={(e) => handleFitnessChange('weight', e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                    fitnessErrors.weight ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                  }`}
                />
                {fitnessErrors.weight && <p className="text-[10px] text-rose-400 mt-1 font-medium">{fitnessErrors.weight}</p>}
              </div>
            </div>

            {/* Indeks Massa Tubuh (BMI) & Rekomendasi Target Berat Normal/Ideal Otomatis */}
            {(() => {
              const hCm = Number(fitnessData.height) || 172;
              const hM = hCm / 100;
              const wK = Number(fitnessData.weight) || 68;
              const isFemale = fitnessData.gender === 'female';
              const bmiVal = hM > 0 ? (wK / (hM * hM)).toFixed(1) : '23.0';
              const numB = parseFloat(bmiVal);

              const minNormalKg = Number((18.5 * hM * hM).toFixed(1));
              const maxNormalKg = Number((24.9 * hM * hM).toFixed(1));
              const idealWeightKg = Number(
                (hCm >= 150
                  ? (hCm - 100) * (isFemale ? 0.85 : 0.9)
                  : (isFemale ? 21.5 : 22.2) * hM * hM
                ).toFixed(1)
              );
              const diffFromIdeal = Number((idealWeightKg - wK).toFixed(1));

              let cat = 'Normal / Ideal';
              let badgeStyle = 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10';
              let barFillColor = 'from-emerald-500 to-emerald-400';
              let systemAdvice = '';

              if (numB < 18.5) {
                cat = 'Berat Kurang (Underweight)';
                badgeStyle = 'text-sky-400 border-sky-500/20 bg-sky-500/10';
                barFillColor = 'from-sky-500 to-sky-400';
                const needMin = (minNormalKg - wK).toFixed(1);
                systemAdvice = `Berat Anda masih ${needMin} kg di bawah batas normal minimal (${minNormalKg} kg). Sistem menyarankan penambahan sekitar +${Math.abs(diffFromIdeal).toFixed(1)} kg menuju berat ideal ${idealWeightKg} kg melalui surplus kalori bersih & latihan beban.`;
              } else if (numB >= 25 && numB < 30) {
                cat = 'Berat Berlebih (Overweight)';
                badgeStyle = 'text-amber-400 border-amber-500/20 bg-amber-500/10';
                barFillColor = 'from-amber-500 to-amber-400';
                const excessMax = (wK - maxNormalKg).toFixed(1);
                systemAdvice = `Berat Anda ${excessMax} kg di atas batas atas normal (${maxNormalKg} kg). Sistem merekomendasikan penurunan sekitar -${Math.abs(diffFromIdeal).toFixed(1)} kg menuju berat ideal ${idealWeightKg} kg.`;
              } else if (numB >= 30) {
                cat = 'Obesitas (Obese)';
                badgeStyle = 'text-rose-400 border-rose-500/20 bg-rose-500/10';
                barFillColor = 'from-rose-500 to-rose-400';
                systemAdvice = `Sistem merekomendasikan target bertahap masuk ke rentang normal (${minNormalKg} – ${maxNormalKg} kg) dengan target ideal jangka panjang ${idealWeightKg} kg.`;
              } else if (Math.abs(diffFromIdeal) <= 2.0) {
                systemAdvice = `Proporsi tubuh Anda sudah sangat ideal! Berat saat ini (${wK} kg) tepat berada di titik optimal sistem (${idealWeightKg} kg). Fokus pada pemeliharaan komposisi otot.`;
              } else if (diffFromIdeal > 0) {
                systemAdvice = `Berat Anda (${wK} kg) sudah berstatus Normal, dan masih memiliki ruang optimal sekitar +${diffFromIdeal} kg menuju berat ideal atletis (${idealWeightKg} kg) untuk pengisian massa otot.`;
              } else {
                systemAdvice = `Berat Anda (${wK} kg) sudah berada di rentang Normal (${minNormalKg} – ${maxNormalKg} kg), dengan titik berat ideal proporsional di ${idealWeightKg} kg (selisih ${diffFromIdeal} kg).`;
              }

              const bmiPct = Math.max(6, Math.min(96, Math.round(((numB - 14) / (38 - 14)) * 100)));

              return (
                <div className="bg-zinc-900/70 rounded-2xl p-4 sm:p-5 border border-white/[0.07] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-amber-400/25 flex items-center justify-center text-amber-400 shrink-0">
                        <Scale className="w-4 h-4 text-amber-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">Analisis BMI &amp; Target Berat Sistem</span>
                          <span className="text-[10px] text-amber-400 font-mono bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded font-semibold">
                            Kalkulasi Otomatis
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Nilai BMI: <strong className="text-white font-mono">{bmiVal} kg/m²</strong> (Tinggi {hCm} cm • Berat {wK} kg)
                        </p>
                      </div>
                    </div>
                    <span className={`text-[11px] font-bold px-3 py-1 rounded-full border text-center self-start sm:self-auto ${badgeStyle}`}>
                      {cat}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden border border-white/[0.05]">
                      <div
                        className={`h-full bg-gradient-to-r ${barFillColor} rounded-full transition-all duration-700 ease-out progress-shimmer`}
                        style={{ width: `${bmiPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[9px] text-zinc-500 font-medium px-0.5">
                      <span>&lt;18.5 Kurang</span>
                      <span>18.5–24.9 Normal</span>
                      <span>25–29.9 Berlebih</span>
                      <span>≥30 Obesitas</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="p-3 rounded-xl bg-zinc-950/75 border border-white/[0.06]">
                      <span className="text-[10px] text-zinc-400 block">Rentang Berat Normal (WHO)</span>
                      <strong className="text-sm font-black text-white block mt-0.5">
                        {minNormalKg} – {maxNormalKg} kg
                      </strong>
                      <span className="text-[10px] text-emerald-400/90">BMI 18.5 – 24.9 kg/m²</span>
                    </div>

                    <div className="p-3 rounded-xl bg-amber-400/[0.07] border border-amber-400/30">
                      <span className="text-[10px] text-amber-300/90 font-semibold block">Target Berat Ideal Sistem</span>
                      <strong className="text-sm font-black text-amber-400 block mt-0.5">
                        {idealWeightKg} kg
                      </strong>
                      <span className="text-[10px] text-zinc-400">Formula Broca ({isFemale ? 'Wanita' : 'Pria'})</span>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-950/75 border border-white/[0.06]">
                      <span className="text-[10px] text-zinc-400 block">Selisih dari Titik Ideal</span>
                      <strong className={`text-sm font-black block mt-0.5 ${Math.abs(diffFromIdeal) <= 2 ? 'text-emerald-400' : 'text-white'}`}>
                        {diffFromIdeal > 0 ? `+${diffFromIdeal} kg` : diffFromIdeal < 0 ? `${diffFromIdeal} kg` : '0 kg (Tepat)'}
                      </strong>
                      <span className="text-[10px] text-zinc-400">
                        {Math.abs(diffFromIdeal) <= 2 ? 'Sudah sangat proporsional' : diffFromIdeal > 0 ? 'Disarankan tambah massa' : 'Disarankan defisit terukur'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-950/60 border border-white/[0.05] text-[11px] text-zinc-300 leading-relaxed">
                    💡 <strong className="text-amber-300">Rekomendasi Sistem:</strong> {systemAdvice}
                  </div>
                </div>
              );
            })()}

            {/* Estimasi Fisiologis Otomatis Read-Only */}
            {(() => {
              const sys = computeSystemPhysiology(fitnessData);

              return (
                <div className="bg-zinc-900/60 rounded-2xl p-4 sm:p-5 border border-white/[0.07] space-y-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        Estimasi Fisiologis &amp; Rekomendasi Otomatis Sistem
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-[9px] font-bold text-amber-300 uppercase tracking-wider">
                        Read-Only Otomatis
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                      Anda tidak perlu mengisi angka medis sendiri. Sistem menghitung estimasi lemak tubuh, rekomendasi hidrasi, dan acuan detak istirahat otomatis dari data dasar Anda.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-zinc-300">Estimasi Lemak Tubuh</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-400/10 text-amber-300 border border-amber-400/25">
                          ESTIMASI
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-black font-mono text-white">{sys.estFat}%</span>
                        <span className="text-[11px] font-semibold text-amber-300">{sys.fatCategory}</span>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed">
                        Formula Deurenberg dari BMI, usia &amp; gender. Pengukuran langsung memakai BIA/InBody.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-zinc-300">Rekomendasi Air Harian</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                          REKOMENDASI
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-black font-mono text-emerald-400">{sys.estWater} L</span>
                        <span className="text-[11px] font-semibold text-zinc-300">(~{sys.waterGlasses} gelas/hari)</span>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed">
                        Acuan hidrasi harian berdasarkan berat badan (35 ml/kg BB).
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-zinc-300">Acuan Detak Istirahat</span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/25">
                          DEFAULT
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-black font-mono text-sky-400">{sys.estBpm}</span>
                        <span className="text-[11px] font-semibold text-zinc-300">BPM</span>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed">
                        {sys.bpmDesc} (bukan pengukuran medis langsung).
                      </p>
                    </div>
                  </div>

                  {/* Gaya Latihan */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <label className="block text-[11px] font-semibold text-zinc-300">
                        Gaya Latihan yang Paling Anda Sukai
                      </label>
                      <span className="text-[10px] text-amber-300/90">
                        Saran sistem:{' '}
                        <strong className="uppercase">{sys.recommendedWorkoutType === 'hiit' ? 'HIIT (Intensif)' : 'Strength (Beban)'}</strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'strength', label: 'Strength (Beban)' },
                        { id: 'hiit', label: 'HIIT (Intensif)' },
                        { id: 'cardio', label: 'Cardio (Stamina)' },
                        { id: 'yoga', label: 'Yoga & Mobility' }
                      ].map((wt) => {
                        const isSelected = (fitnessData.workoutType || sys.recommendedWorkoutType) === wt.id;
                        const isSuggested = sys.recommendedWorkoutType === wt.id;
                        return (
                          <button
                            key={wt.id}
                            type="button"
                            onClick={() => handleFitnessChange('workoutType', wt.id)}
                            className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                              isSelected
                                ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                                : 'bg-zinc-950/80 text-zinc-400 border-white/10 hover:text-white'
                            }`}
                          >
                            <span>{wt.label}</span>
                            {isSuggested && (
                              <span className={`text-[9px] font-bold uppercase tracking-wider ${isSelected ? 'text-neutral-900' : 'text-amber-400'}`}>
                                ★ Disarankan
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Section 2: Target, Frekuensi, Pengalaman & Catatan Medis */}
          <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                <Target className="w-3.5 h-3.5" />
              </div>
              <span>Target &amp; Frekuensi Latihan</span>
            </h3>

            {/* Fitness Goal */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Tujuan Kebugaran Utama
              </label>
              <div className="space-y-2">
                {[
                  { id: 'fat_loss', label: 'Penurunan Lemak (Fat Loss)', desc: 'Defisit kalori moderat & pembakaran energi optimal' },
                  { id: 'muscle_building', label: 'Pembentukan Otot (Hypertrophy)', desc: 'Surplus kalori terkontrol & stimulus beban terukur' },
                  { id: 'general_fitness', label: 'Kebugaran Umum (Maintenance)', desc: 'Pemeliharaan stamina, kekuatan fungsional & postur' }
                ].map((goal) => (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => handleFitnessChange('fitnessGoal', goal.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      fitnessData.fitnessGoal === goal.id
                        ? 'bg-zinc-800/90 border-amber-400/50 text-white shadow-sm'
                        : 'bg-zinc-900/50 border-white/[0.06] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                    }`}
                  >
                    <div>
                      <strong className={`text-xs block ${fitnessData.fitnessGoal === goal.id ? 'text-amber-300' : 'text-zinc-200'}`}>
                        {goal.label}
                      </strong>
                      <span className="text-[11px] text-zinc-400">{goal.desc}</span>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                        fitnessData.fitnessGoal === goal.id ? 'border-amber-400 bg-amber-400' : 'border-zinc-600'
                      }`}
                    >
                      {fitnessData.fitnessGoal === goal.id && <span className="w-1.5 h-1.5 rounded-full bg-neutral-950" />}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Frekuensi Latihan */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-zinc-300">Frekuensi Latihan per Minggu</label>
                <span className="text-xs font-bold text-amber-400 font-mono">{fitnessData.daysPerWeek} Hari / Minggu</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[2, 3, 4, 5, 6].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleFitnessChange('daysPerWeek', day)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      Number(fitnessData.daysPerWeek) === day
                        ? 'bg-amber-400 text-neutral-950 border-amber-400 shadow-sm'
                        : 'bg-zinc-900/60 text-zinc-400 border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {day}x
                  </button>
                ))}
              </div>
            </div>

            {/* Tingkat Pengalaman */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Tingkat Pengalaman Latihan Beban
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'beginner', label: 'Pemula' },
                  { id: 'intermediate', label: 'Menengah' },
                  { id: 'advanced', label: 'Lanjutan' }
                ].map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => handleFitnessChange('experienceLevel', exp.id)}
                    className={`py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      fitnessData.experienceLevel === exp.id
                        ? 'bg-zinc-800 border-amber-400/50 text-amber-400 font-bold'
                        : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {exp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Catatan Medis / Cedera Ringan */}
            <div>
              <label htmlFor="fit-notes" className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-zinc-400" />
                <span>Catatan Cedera / Kondisi Fisik (Opsional)</span>
              </label>
              <textarea
                id="fit-notes"
                rows={2}
                maxLength={500}
                value={fitnessData.medicalNotes}
                onChange={(e) => handleFitnessChange('medicalNotes', e.target.value)}
                placeholder="Contoh: Pernah cedera bahu kanan ringan, hindari beban overhead terlalu berat."
                className="w-full px-3.5 py-2.5 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors resize-none"
              />
            </div>
          </div>

          {/* Save Button Kategori Profil Kebugaran */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={isSubmittingFitness}
              className={`w-full min-h-[44px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                fitnessDirty || needsCompletion
                  ? 'btn-gold-luxury'
                  : 'bg-zinc-800/80 hover:bg-zinc-800 text-zinc-300 border border-white/[0.08]'
              }`}
            >
              {isSubmittingFitness ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-neutral-950" />
                  <span>Menyimpan Profil Kebugaran...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>
                    {fitnessDirty ? 'Simpan Perubahan Profil Kebugaran' : 'Profil Kebugaran Terkini'}
                  </span>
                </>
              )}
            </button>
            {fitnessDirty && (
              <p className="text-[11px] text-center text-amber-400 mt-1.5 font-semibold animate-pulse">
                Ada perubahan pada Profil Kebugaran yang belum disimpan.
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
