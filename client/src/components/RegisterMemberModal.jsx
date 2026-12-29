import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  ShieldCheck,
  Loader2,
  Info,
  AlertCircle,
  User,
  Mail,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  LogIn
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { renderGoogleSignInButton } from '../utils/googleAuth';

function evaluatePasswordStrength(pw) {
  const s = String(pw || '');
  if (!s) return { score: 0, label: '', color: 'bg-zinc-700' };
  let score = 0;
  if (s.length >= 6) score += 1;
  if (s.length >= 8) score += 1;
  if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score += 1;
  if (/\d/.test(s) || /[^A-Za-z0-9]/.test(s)) score += 1;

  if (s.length < 6) return { score: 1, label: 'Terlalu pendek (min. 6 karakter)', color: 'bg-rose-500' };
  if (score <= 2) return { score: 2, label: 'Cukup', color: 'bg-amber-400' };
  if (score === 3) return { score: 3, label: 'Kuat', color: 'bg-emerald-400' };
  return { score: 4, label: 'Sangat Kuat', color: 'bg-emerald-400' };
}

export default function RegisterMemberModal({
  isOpen,
  onClose,
  onGoogleSuccess,
  onSwitchToLogin
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [alreadyRegisteredHint, setAlreadyRegisteredHint] = useState(false);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleLoadError, setGoogleLoadError] = useState('');
  const googleButtonRef = useRef(null);

  const resetForm = useCallback(() => {
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setFormError('');
    setAlreadyRegisteredHint(false);
  }, []);

  const handleGoogleRegisterResponse = useCallback(async (credential) => {
    if (!credential) {
      setFormError('Gagal menerima ID Token dari Google Cloud Console.');
      return;
    }

    setGoogleLoading(true);
    setGoogleLoadError('');
    setFormError('');
    setAlreadyRegisteredHint(false);

    try {
      const result = await apiService.googleLogin({
        credential,
        intent: 'register'
      });
      if (result.success && result.user) {
        resetForm();
        onClose();
        if (onGoogleSuccess) {
          await onGoogleSuccess(result.user);
        }
      } else {
        setFormError(result.message || 'Pendaftaran cepat Google gagal diverifikasi di server.');
      }
    } catch (err) {
      if (err?.code === 'ACCOUNT_ALREADY_EXISTS' || err?.status === 409) {
        setAlreadyRegisteredHint(true);
      }
      setFormError(err?.message || 'Terjadi kesalahan saat mendaftar dengan akun Google.');
    } finally {
      setGoogleLoading(false);
    }
  }, [onClose, onGoogleSuccess, resetForm]);

  useEffect(() => {
    if (!isOpen || googleLoading) return;
    let active = true;

    const mountGoogleButton = async () => {
      if (!googleButtonRef.current) return;
      const ok = await renderGoogleSignInButton(googleButtonRef.current, {
        text: 'signup_with',
        onCredential: (credential) => {
          if (active) handleGoogleRegisterResponse(credential);
        },
        onError: (err) => {
          if (active) setGoogleLoadError(err?.message || 'Tombol Google tidak dapat dimuat.');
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
  }, [isOpen, googleLoading, handleGoogleRegisterResponse]);

  if (!isOpen) return null;

  const pwStrength = evaluatePasswordStrength(password);

  const handleManualRegister = async (e) => {
    e.preventDefault();
    setFormError('');
    setAlreadyRegisteredHint(false);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (!cleanName || cleanName.length < 2) {
      setFormError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Masukkan alamat email yang valid.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 9) {
      setFormError('Masukkan nomor WhatsApp aktif (minimal 9 digit).');
      return;
    }
    if (password.length < 6) {
      setFormError('Kata sandi minimal 6 karakter demi keamanan akun Anda.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Konfirmasi kata sandi tidak sama dengan kata sandi yang dibuat.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiService.register({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password
      });
      if (result?.success && result?.user) {
        resetForm();
        onClose();
        if (onGoogleSuccess) {
          await onGoogleSuccess(result.user);
        }
      } else {
        setFormError(result?.message || 'Gagal mendaftarkan akun member baru.');
      }
    } catch (err) {
      if (err?.status === 409) {
        setAlreadyRegisteredHint(true);
      }
      setFormError(err?.message || 'Gagal mendaftarkan akun baru ke database.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full sm:max-w-md card-luxury animate-scale-in rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-(--sheet-max-h)">
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 bg-[#0E1016] shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/18" />
        </div>
        {/* Header Modal */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-[#0E1016]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-white/[0.08] flex items-center justify-center overflow-hidden p-1">
              <img src="/logo.png" alt="Trisis Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Daftar Akun <span className="text-amber-400">Member Baru</span>
              </h3>
              <p className="text-[11px] text-zinc-400 font-medium">
                Pilih daftar cepat via Google atau isi data diri manual
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pendaftaran member"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 md:p-6 modal-sheet-safe overflow-y-auto space-y-4 flex-1">
          {/* Info Alur Pendaftaran & Pembayaran */}
          <div className="p-3 rounded-xl bg-amber-400/[0.07] border border-amber-400/25 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-100/90 leading-relaxed">
              <strong className="text-amber-300 font-bold">Buat Akun Dulu, Pilih Paket di Dalam:</strong>{' '}
              Member baru wajib mendaftarkan akun ke database terlebih dahulu. Pemilihan paket (Per-Visit, Bulanan, Tahunan) &amp; pembayaran dilakukan setelah akun aktif.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 font-medium space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
              {alreadyRegisteredHint && onSwitchToLogin && (
                <button
                  type="button"
                  onClick={onSwitchToLogin}
                  className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Akun Sudah Terdaftar — Pindah ke Halaman Login</span>
                </button>
              )}
            </div>
          )}

          {/* OPSI 1: DAFTAR CEPAT VIA GOOGLE */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
              Pilihan 1 — Daftar Cepat 1 Klik via Google
            </span>
            <div className="flex flex-col items-center justify-center rounded-2xl bg-zinc-900/90 border border-amber-400/25 p-3.5">
              {googleLoading ? (
                <div key="google-loading" className="flex items-center gap-2 py-2 text-xs text-amber-300 font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mendaftarkan akun Google Anda ke database...</span>
                </div>
              ) : (
                <div key="google-button" ref={googleButtonRef} className="w-full flex justify-center min-h-[44px] overflow-hidden" />
              )}
              {!googleReady && !googleLoadError && !googleLoading && (
                <p className="text-[11px] text-zinc-400 mt-1">Memuat tombol resmi Google...</p>
              )}
              {googleLoadError && (
                <p className="text-[11px] text-amber-300/90 text-center mt-1 leading-relaxed">
                  {googleLoadError}
                </p>
              )}
            </div>
          </div>

          {/* PEMISAH */}
          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-white/10" />
            <span className="mx-3 shrink-0 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Atau Pilihan 2 — Isi Data Diri Manual
            </span>
            <div className="flex-grow border-t border-white/10" />
          </div>

          {/* OPSI 2: FORM DAFTAR MANUAL */}
          <form onSubmit={handleManualRegister} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                Nama Lengkap *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Rizky Pratama"
                  autoComplete="name"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Email Aktif *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    autoComplete="email"
                    className="w-full pl-10 pr-3 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Nomor WhatsApp *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    autoComplete="tel"
                    className="w-full pl-10 pr-3 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Buat Kata Sandi *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 karakter"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-9 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Ulangi Kata Sandi *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang sandi"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-3 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              </div>
            </div>

            {password && (
              <div className="space-y-1">
                <div className="flex gap-1 h-1">
                  {[1, 2, 3, 4].map((lvl) => (
                    <div
                      key={lvl}
                      className={`flex-1 rounded-full ${pwStrength.score >= lvl ? pwStrength.color : 'bg-zinc-800'}`}
                    />
                  ))}
                </div>
                <span className="text-[10px] text-zinc-400 block">
                  Kekuatan kata sandi: <strong className="text-zinc-200">{pwStrength.label}</strong>
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full min-h-[48px] rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan Akun ke Database...</span>
                </>
              ) : (
                <>
                  <span>Daftar Akun Member Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Pindah ke Login bila sudah punya akun */}
          {onSwitchToLogin && (
            <div className="pt-2 border-t border-white/[0.08] text-center">
              <button
                type="button"
                onClick={onSwitchToLogin}
                className="text-xs text-zinc-300 hover:text-amber-300 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-400" />
                <span>Sudah punya akun member? Masuk (Login) di sini →</span>
              </button>
            </div>
          )}

          {/* Footer Keamanan */}
          <div className="pt-1 flex items-center justify-center gap-1.5 text-[10px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Tersinkron ke Database MySQL • Sandi Terenkripsi Bcrypt &amp; Cookie HttpOnly</span>
          </div>
        </div>
      </div>
    </div>
  );
}
