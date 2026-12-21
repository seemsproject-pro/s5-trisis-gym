import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  User,
  Mail,
  Phone,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Info,
  AlertCircle
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { renderGoogleSignInButton } from '../utils/googleAuth';

export default function RegisterMemberModal({
  isOpen,
  onClose,
  onRegisterComplete,
  onGoogleSuccess,
  onOpenLogin
}) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    gender: 'male',
    goal: 'muscle_building',
    age: 23,
    height: 172,
    weight: 68
  });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleLoadError, setGoogleLoadError] = useState('');
  const googleButtonRef = useRef(null);

  const handleGoogleCredentialResponse = useCallback(async (credential) => {
    if (!credential) {
      setFormError('Gagal menerima ID Token dari Google Cloud Console.');
      return;
    }

    setGoogleLoading(true);
    setFormError('');
    try {
      const result = await apiService.googleLogin({ credential });
      if (result.success && result.user) {
        onClose();
        if (onGoogleSuccess) {
          await onGoogleSuccess(result.user);
        }
      } else {
        setFormError(result.message || 'Pendaftaran dengan Google gagal diverifikasi di server.');
      }
    } catch (err) {
      setFormError(err?.message || 'Terjadi kesalahan saat mendaftar dengan akun Google.');
    } finally {
      setGoogleLoading(false);
    }
  }, [onClose, onGoogleSuccess]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const mountGoogleButton = async () => {
      if (!googleButtonRef.current) return;
      const ok = await renderGoogleSignInButton(googleButtonRef.current, {
        text: 'signup_with',
        onCredential: (credential) => {
          if (active) handleGoogleCredentialResponse(credential);
        },
        onError: (err) => {
          if (active) setGoogleLoadError(err?.message || 'Tombol Daftar dengan Google tidak dapat dimuat.');
        }
      });
      if (active && ok) {
        setGoogleReady(true);
        setGoogleLoadError('');
      }
    };

    mountGoogleButton();
    return () => {
      active = false;
    };
  }, [isOpen, handleGoogleCredentialResponse]);

  if (!isOpen) return null;

  const handleSubmitAccount = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
      setFormError('Format alamat email tidak valid. Gunakan email aktif untuk login.');
      return;
    }
    if (!formData.phone.trim() || formData.phone.trim().length < 8) {
      setFormError('Nomor WhatsApp aktif wajib diisi (minimal 8 digit).');
      return;
    }
    if (!formData.password || formData.password.length < 6) {
      setFormError('Kata sandi minimal 6 karakter demi keamanan akun Anda.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        password: formData.password,
        gender: formData.gender,
        goal: formData.goal,
        age: Number(formData.age) || 23,
        height: Number(formData.height) || 172,
        weight: Number(formData.weight) || 68
      };

      if (onRegisterComplete) {
        await onRegisterComplete(payload, true);
      }
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Gagal membuat akun member. Silakan periksa data Anda.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoToLogin = () => {
    onClose();
    if (onOpenLogin) onOpenLogin();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg card-luxury animate-scale-in rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Modal */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-[#0E1016]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-white/[0.08] flex items-center justify-center overflow-hidden p-1">
              <img src="/logo.png" alt="Trisis Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Buat Akun Member <span className="text-amber-400">Trisis Gym</span>
              </h3>
              <p className="text-[11px] text-zinc-400 font-medium">
                Daftar akun dulu, lalu lengkapi profil &amp; pilih paket di dalam portal member
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal buat akun"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 md:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Info Alur Pendaftaran */}
          <div className="p-3.5 rounded-xl bg-amber-400/[0.07] border border-amber-400/25 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-amber-100/90 leading-relaxed">
              <strong className="text-amber-300 font-bold block mb-0.5">
                Buat Akun Dulu, Pilih Paket di Dalam Akun
              </strong>
              Anda bisa mendaftar cepat dengan <strong>Akun Google</strong> (nanti lengkapi profil fisik di halaman Edit Profil) atau isi form email di bawah. Pemilihan paket &amp; pembayaran dilakukan setelah akun aktif di Dashboard Member.
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-950/50 border border-rose-800/60 text-xs text-rose-200 font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Opsi 1: Daftar Cepat dengan Google Identity Services (Resmi) */}
          <div className="space-y-2">
            <div className="flex flex-col items-center justify-center rounded-xl bg-zinc-900/80 border border-white/[0.08] p-3">
              {googleLoading ? (
                <div className="flex items-center gap-2 py-2 text-xs text-amber-300 font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi akun Google...</span>
                </div>
              ) : (
                <div ref={googleButtonRef} className="w-full flex justify-center min-h-[42px]" />
              )}
              {!googleReady && !googleLoadError && !googleLoading && (
                <p className="text-[11px] text-zinc-400 mt-1">Memuat tombol resmi Google Sign-Up...</p>
              )}
              {googleLoadError && (
                <p className="text-[11px] text-amber-300/90 text-center mt-1 leading-relaxed">
                  {googleLoadError}
                </p>
              )}
            </div>
            <p className="text-[10px] text-center text-zinc-500">
              Daftar pakai Google hanya mengambil nama &amp; email — setelah masuk Anda akan langsung diarahkan ke halaman <strong>Edit Profil</strong>.
            </p>
          </div>

          {/* Pemisah */}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-white/[0.08]" />
            <span className="shrink-0 mx-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
              atau daftar dengan email
            </span>
            <div className="flex-grow border-t border-white/[0.08]" />
          </div>

          {/* Opsi 2: Form Buat Akun Email & Sandi */}
          <form onSubmit={handleSubmitAccount} className="space-y-4">
            <div className="space-y-3">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Alamat Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="nama@email.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Nomor WhatsApp *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="0812-3456-7890"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Kata Sandi Akun * (Minimal 6 karakter)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Buat kata sandi yang aman"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Profil Kebugaran Awal (Ringkas) */}
            <div className="pt-3 border-t border-white/[0.06] space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
                Profil Kebugaran Awal (Dapat Diubah Kapan Saja)
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="reg-gender" className="block text-[11px] text-zinc-400 mb-1">Gender</label>
                  <select
                    id="reg-gender"
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/60"
                  >
                    <option value="male">Pria</option>
                    <option value="female">Wanita</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-age" className="block text-[11px] text-zinc-400 mb-1">Usia (th)</label>
                  <input
                    id="reg-age"
                    type="number"
                    min={15}
                    max={80}
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/60"
                  />
                </div>

                <div>
                  <label htmlFor="reg-height" className="block text-[11px] text-zinc-400 mb-1">Tinggi (cm)</label>
                  <input
                    id="reg-height"
                    type="number"
                    min={120}
                    max={230}
                    value={formData.height}
                    onChange={(e) => setFormData({ ...formData, height: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/60"
                  />
                </div>

                <div>
                  <label htmlFor="reg-weight" className="block text-[11px] text-zinc-400 mb-1">Berat (kg)</label>
                  <input
                    id="reg-weight"
                    type="number"
                    min={35}
                    max={220}
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/60"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-goal" className="block text-[11px] text-zinc-400 mb-1">Tujuan Utama Latihan</label>
                <select
                  id="reg-goal"
                  value={formData.goal}
                  onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/60"
                >
                  <option value="muscle_building">Pertumbuhan Otot (Muscle Building)</option>
                  <option value="fat_loss">Penurunan Lemak (Fat Loss)</option>
                  <option value="general_fitness">Kebugaran Umum (Maintenance)</option>
                </select>
              </div>
            </div>

            {/* Submit CTA */}
            <div className="pt-2 space-y-3">
              <button
                type="submit"
                disabled={isSubmitting || googleLoading}
                className="w-full py-3.5 px-4 rounded-xl btn-gold-luxury text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-neutral-950" />
                    <span>Membuat Akun Member...</span>
                  </>
                ) : (
                  <>
                    <span>Buat Akun &amp; Pilih Paket di Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
                <span className="flex items-center gap-1.5 text-zinc-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sandi dienkripsi bcrypt</span>
                </span>
                <span>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={handleGoToLogin}
                    className="text-amber-400 hover:text-amber-300 font-bold underline cursor-pointer"
                  >
                    Masuk di sini
                  </button>
                </span>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
