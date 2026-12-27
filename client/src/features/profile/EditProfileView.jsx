import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  User,
  Phone,
  Mail,
  MapPin,
  HeartPulse,
  Camera,
  Trash2,
  Save,
  Target,
  Activity,
  Loader2,
  Scale,
  FileText
} from 'lucide-react';
import {
  buildGeneralForm,
  buildFitnessForm,
  getInitials,
  computeSystemPhysiology,
  compressAvatarFile
} from './profileHelpers';

export default function EditProfileView({
  user,
  profile,
  gymSettings,
  initialCategory = 'general',
  onUpdateProfile,
  onBackToProfile
}) {
  const needsCompletion = user?.role === 'member' && user?.profileCompleted === false;

  const [activeCategory, setActiveCategory] = useState(
    initialCategory === 'fitness' ? 'fitness' : 'general'
  );
  const [generalData, setGeneralData] = useState(() => buildGeneralForm(profile, user));
  const [fitnessData, setFitnessData] = useState(() => buildFitnessForm(profile));

  const [isSubmittingGeneral, setIsSubmittingGeneral] = useState(false);
  const [isSubmittingFitness, setIsSubmittingFitness] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [generalErrors, setGeneralErrors] = useState({});
  const [fitnessErrors, setFitnessErrors] = useState({});
  const fileInputRef = useRef(null);

  const handleGeneralChange = (field, value) => {
    setGeneralData((prev) => ({ ...prev, [field]: value }));
    if (generalErrors[field]) {
      setGeneralErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleFitnessChange = (field, value) => {
    setFitnessData((prev) => ({ ...prev, [field]: value }));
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
      errs.phone = 'Nomor WhatsApp aktif wajib diisi (minimal 8 digit).';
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
      onBackToProfile?.();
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
    const customFat = Number(fitnessData.fatPercentage);
    const customWater = Number(fitnessData.waterIntake);
    const customBpm = Number(fitnessData.restingBpm);

    setIsSubmittingFitness(true);
    setFitnessErrors({});
    try {
      await onUpdateProfile({
        section: 'fitness',
        ...fitnessData,
        targetWeight: sys.idealWeight,
        fatPercentage:
          fitnessData.fatPercentage !== '' && Number.isFinite(customFat) && customFat >= 5 && customFat <= 55
            ? Number(customFat.toFixed(1))
            : sys.estFat,
        waterIntake:
          fitnessData.waterIntake !== '' && Number.isFinite(customWater) && customWater >= 1.0 && customWater <= 6.0
            ? Number(customWater.toFixed(1))
            : sys.estWater,
        restingBpm:
          fitnessData.restingBpm !== '' && Number.isFinite(customBpm) && customBpm >= 40 && customBpm <= 120
            ? Math.round(customBpm)
            : sys.estBpm
      });
      onBackToProfile?.();
    } catch (err) {
      setFitnessErrors({ form: err?.message || 'Gagal menyimpan profil kebugaran.' });
    } finally {
      setIsSubmittingFitness(false);
    }
  };

  const displayName = generalData.name || user?.name || 'Member Trisis Gym';
  const displayAvatar = generalData.avatarUrl;
  const sys = computeSystemPhysiology(fitnessData);

  return (
    <div className="space-y-5 pb-10 animate-fade-up">
      {/* ============================================================== */}
      {/* HEADER HALAMAN KHUSUS EDIT PROFIL + TOMBOL KEMBALI KE PROFIL */}
      {/* ============================================================== */}
      <section className="card-luxury rounded-3xl p-5 sm:p-6 border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToProfile}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Halaman Profil</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Edit Profil Member
          </h1>
          <p className="text-xs text-zinc-400">
            Pilih kategori di bawah untuk memperbarui data umum atau parameter fisik latihan Anda.
          </p>
        </div>

        {/* Switcher 2 Kategori di Halaman Edit */}
        <div
          role="tablist"
          aria-label="Kategori Edit Profil"
          className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-zinc-950/90 border border-white/10 w-full sm:w-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'general'}
            onClick={() => setActiveCategory('general')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeCategory === 'general'
                ? 'bg-amber-400 text-neutral-950 shadow-md'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>Profil Umum</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'fitness'}
            onClick={() => setActiveCategory('fitness')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeCategory === 'fitness'
                ? 'bg-amber-400 text-neutral-950 shadow-md'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Profil Kebugaran</span>
          </button>
        </div>
      </section>

      {/* ============================================================== */}
      {/* FORM KATEGORI 1: EDIT PROFIL UMUM */}
      {/* ============================================================== */}
      {activeCategory === 'general' && (
        <form onSubmit={handleSubmitGeneral} className="space-y-4 animate-fade-up">
          {generalErrors.form && (
            <div role="alert" className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/25 text-rose-300 text-xs font-medium">
              {generalErrors.form}
            </div>
          )}

          {/* Foto Profil */}
          <div className="card-luxury rounded-2xl p-5 space-y-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Camera className="w-4 h-4 text-amber-400" />
              <span>Foto Profil</span>
            </h2>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-20 h-20 rounded-2xl border-2 border-amber-400/45 bg-zinc-900 overflow-hidden flex items-center justify-center shrink-0">
                {displayAvatar ? (
                  <img src={displayAvatar} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-2xl font-black text-amber-400">
                    {getInitials(displayName)}
                  </span>
                )}
              </div>

              <div className="space-y-2 flex-1">
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Unggah foto JPG, PNG, atau WebP (maks. 5 MB, otomatis dipotong persegi 256×256px).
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
          <div className="card-luxury rounded-2xl p-5 space-y-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <User className="w-4 h-4 text-amber-400" />
              <span>Identitas Diri &amp; Kontak</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="edit-profile-name" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="edit-profile-name"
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
                <label htmlFor="edit-profile-email" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Alamat Email *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="edit-profile-email"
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
                <label htmlFor="edit-profile-phone" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Nomor WhatsApp {needsCompletion ? '*' : ''}
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="edit-profile-phone"
                    type="tel"
                    value={generalData.phone}
                    onChange={(e) => handleGeneralChange('phone', e.target.value)}
                    placeholder="Contoh: 0812-3456-7890"
                    className={`w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors ${
                      generalErrors.phone ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                    }`}
                  />
                </div>
                {generalErrors.phone && <p className="text-[10px] text-rose-400 mt-1 font-medium">{generalErrors.phone}</p>}
              </div>

              <div>
                <label htmlFor="edit-profile-emergency" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Kontak Darurat (Opsional)
                </label>
                <div className="relative">
                  <HeartPulse className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="edit-profile-emergency"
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
              <label htmlFor="edit-profile-address" className="block text-xs font-semibold text-zinc-300 mb-1">
                Alamat Domisili (Opsional)
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3" />
                <input
                  id="edit-profile-address"
                  type="text"
                  value={generalData.address}
                  onChange={(e) => handleGeneralChange('address', e.target.value)}
                  placeholder="Contoh: Caringin, Kabupaten Bogor"
                  className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Tombol Aksi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBackToProfile}
              disabled={isSubmittingGeneral}
              className="min-h-[46px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-200 font-bold text-xs cursor-pointer transition-colors"
            >
              Batal &amp; Kembali
            </button>

            <button
              type="submit"
              disabled={isSubmittingGeneral}
              className="min-h-[46px] rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmittingGeneral ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Simpan Profil Umum</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* ============================================================== */}
      {/* FORM KATEGORI 2: EDIT PROFIL KEBUGARAN */}
      {/* ============================================================== */}
      {activeCategory === 'fitness' && (
        <form onSubmit={handleSubmitFitness} className="space-y-4 animate-fade-up">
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

          {/* Data Biometrik */}
          <div className="card-luxury rounded-2xl p-5 space-y-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              <span>Data Biometrik Tubuh</span>
            </h2>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Jenis Kelamin
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'male', label: 'Pria' },
                  { id: 'female', label: 'Wanita' }
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleFitnessChange('gender', g.id)}
                    className={`py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      fitnessData.gender === g.id
                        ? 'bg-zinc-800 border-amber-400/60 text-amber-400 font-bold'
                        : 'bg-zinc-900/60 border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="edit-fit-age" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Usia (Tahun)
                </label>
                <input
                  id="edit-fit-age"
                  type="number"
                  inputMode="numeric"
                  min="14"
                  max="90"
                  value={fitnessData.age}
                  onChange={(e) => handleFitnessChange('age', e.target.value)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white focus:outline-none focus:border-amber-400/80 ${
                    fitnessErrors.age ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                  }`}
                />
                {fitnessErrors.age && <p className="text-[10px] text-rose-400 mt-1 font-medium">{fitnessErrors.age}</p>}
              </div>

              <div>
                <label htmlFor="edit-fit-height" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Tinggi Badan (cm)
                </label>
                <input
                  id="edit-fit-height"
                  type="number"
                  inputMode="decimal"
                  min="120"
                  max="230"
                  value={fitnessData.height}
                  onChange={(e) => handleFitnessChange('height', e.target.value)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white focus:outline-none focus:border-amber-400/80 ${
                    fitnessErrors.height ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                  }`}
                />
                {fitnessErrors.height && <p className="text-[10px] text-rose-400 mt-1 font-medium">{fitnessErrors.height}</p>}
              </div>

              <div>
                <label htmlFor="edit-fit-weight" className="block text-xs font-semibold text-zinc-300 mb-1">
                  Berat Saat Ini (kg)
                </label>
                <input
                  id="edit-fit-weight"
                  type="number"
                  inputMode="decimal"
                  min="35"
                  max="250"
                  value={fitnessData.weight}
                  onChange={(e) => handleFitnessChange('weight', e.target.value)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-zinc-900/80 border rounded-xl text-white focus:outline-none focus:border-amber-400/80 ${
                    fitnessErrors.weight ? 'border-rose-500/50 bg-rose-950/20' : 'border-white/[0.08]'
                  }`}
                />
                {fitnessErrors.weight && <p className="text-[10px] text-rose-400 mt-1 font-medium">{fitnessErrors.weight}</p>}
              </div>
            </div>

            {/* Pratinjau Kalkulasi BMI Live */}
            <div className="p-3.5 rounded-xl bg-zinc-950/75 border border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <span className="text-zinc-300">
                  Pratinjau BMI: <strong className="text-white font-mono">{sys.bmiVal} kg/m²</strong> • Target Ideal:{' '}
                  <strong className="text-amber-300">{sys.idealWeight} kg</strong>
                </span>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${sys.bmiBadgeStyle}`}>
                {sys.bmiCategory}
              </span>
            </div>

            {/* Parameter Fisiologis Input Random Forest (Opsional / Otomatis) */}
            <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-200">
                  Parameter Fisiologis Random Forest (Opsional — Otomatis bila dikosongkan)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleFitnessChange('fatPercentage', sys.estFat);
                    handleFitnessChange('waterIntake', sys.estWater);
                    handleFitnessChange('restingBpm', sys.estBpm);
                  }}
                  className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  Isi Estimasi Otomatis ({sys.estFat}% • {sys.estWater}L • {sys.estBpm} BPM)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="edit-fit-fat" className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Lemak Tubuh / Body Fat (%)
                  </label>
                  <input
                    id="edit-fit-fat"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="5"
                    max="55"
                    value={fitnessData.fatPercentage}
                    onChange={(e) => handleFitnessChange('fatPercentage', e.target.value)}
                    placeholder={`Auto ~${sys.estFat}%`}
                    className="w-full min-h-[44px] px-3 py-2 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                </div>

                <div>
                  <label htmlFor="edit-fit-water" className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Asupan Air Harian (Liter)
                  </label>
                  <input
                    id="edit-fit-water"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="1.0"
                    max="6.0"
                    value={fitnessData.waterIntake}
                    onChange={(e) => handleFitnessChange('waterIntake', e.target.value)}
                    placeholder={`Auto ${sys.estWater} L`}
                    className="w-full min-h-[44px] px-3 py-2 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                </div>

                <div>
                  <label htmlFor="edit-fit-bpm" className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Detak Istirahat (Resting BPM)
                  </label>
                  <input
                    id="edit-fit-bpm"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="45"
                    max="110"
                    value={fitnessData.restingBpm}
                    onChange={(e) => handleFitnessChange('restingBpm', e.target.value)}
                    placeholder={`Auto ${sys.estBpm} BPM`}
                    className="w-full min-h-[44px] px-3 py-2 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              </div>
            </div>

            {/* Gaya Latihan */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Gaya Latihan Favorit
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'strength', label: 'Strength (Beban)' },
                  { id: 'hiit', label: 'HIIT (Intensif)' },
                  { id: 'cardio', label: 'Cardio (Stamina)' },
                  { id: 'yoga', label: 'Yoga & Mobility' }
                ].map((wt) => {
                  const isSelected = (fitnessData.workoutType || sys.recommendedWorkoutType) === wt.id;
                  return (
                    <button
                      key={wt.id}
                      type="button"
                      onClick={() => handleFitnessChange('workoutType', wt.id)}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                          : 'bg-zinc-900/60 text-zinc-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {wt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Target, Frekuensi, Pengalaman & Catatan */}
          <div className="card-luxury rounded-2xl p-5 space-y-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-400" />
              <span>Target &amp; Jadwal Latihan</span>
            </h2>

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
                        ? 'bg-zinc-800/90 border-amber-400/50 text-white'
                        : 'bg-zinc-900/50 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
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
                        ? 'bg-amber-400 text-neutral-950 border-amber-400'
                        : 'bg-zinc-900/60 text-zinc-400 border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {day}x
                  </button>
                ))}
              </div>
            </div>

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

            <div>
              <label htmlFor="edit-fit-notes" className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-zinc-400" />
                <span>Catatan Cedera / Kondisi Fisik (Opsional)</span>
              </label>
              <textarea
                id="edit-fit-notes"
                rows={2}
                maxLength={500}
                value={fitnessData.medicalNotes}
                onChange={(e) => handleFitnessChange('medicalNotes', e.target.value)}
                placeholder="Contoh: Pernah cedera bahu kanan ringan."
                className="w-full px-3.5 py-2.5 text-xs bg-zinc-900/80 border border-white/[0.08] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 resize-none"
              />
            </div>
          </div>

          {/* Tombol Aksi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBackToProfile}
              disabled={isSubmittingFitness}
              className="min-h-[46px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-200 font-bold text-xs cursor-pointer transition-colors"
            >
              Batal &amp; Kembali
            </button>

            <button
              type="submit"
              disabled={isSubmittingFitness}
              className="min-h-[46px] rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmittingFitness ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Simpan Profil Kebugaran</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
