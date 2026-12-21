import React, { useState, useEffect, useRef, useCallback } from 'react';
import { KeyRound, Mail, ArrowRight, ShieldCheck, ArrowLeft, Zap, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { renderGoogleSignInButton } from '../../utils/googleAuth';
import { ScrollReveal, Tilt3DCard } from '../../components/Motion';

export default function LoginView({ onLoginSuccess, onBackToLanding, onOpenRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleLoadError, setGoogleLoadError] = useState('');
  const [error, setError] = useState('');
  const googleButtonRef = useRef(null);

  const handleGoogleCredentialResponse = useCallback(async (credential) => {
    if (!credential) {
      setError('Gagal menerima ID Token dari Google Cloud Console.');
      return;
    }

    setGoogleLoading(true);
    setError('');

    try {
      const result = await apiService.googleLogin({ credential });

      if (result.success && result.user) {
        onLoginSuccess(result.user);
      } else {
        setError(result.message || 'Verifikasi ID Token Google gagal di server.');
      }
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat memverifikasi akun Google.');
    } finally {
      setGoogleLoading(false);
    }
  }, [onLoginSuccess]);

  useEffect(() => {
    let active = true;

    const mountGoogleButton = async () => {
      if (!googleButtonRef.current) return;
      const ok = await renderGoogleSignInButton(googleButtonRef.current, {
        text: 'signin_with',
        onCredential: (credential) => {
          if (active) handleGoogleCredentialResponse(credential);
        },
        onError: (err) => {
          if (active) setGoogleLoadError(err?.message || 'Tombol Google Sign-In tidak dapat dimuat.');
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
  }, [handleGoogleCredentialResponse]);

  const handleLogin = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      setError('Harap masukkan alamat email dan kata sandi.');
      setLoading(false);
      return;
    }

    try {
      const result = await apiService.login(cleanEmail, password.trim());
      if (result.success && result.user) {
        onLoginSuccess(result.user);
      } else {
        setError(result.message || 'Login gagal. Silakan periksa kredensial Anda.');
      }
    } catch (err) {
      setError(err.message || 'Login gagal. Silakan periksa kembali email dan kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080C] text-zinc-100 flex flex-col justify-between px-4 pt-22 pb-8 relative overflow-hidden">
      {/* Full-Screen Gym Community Photo Behind Login View */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <img
          src="/gym-hero-banner.jpg"
          alt="Suasana Trisis Gym Bogor"
          className="w-full h-full object-cover object-[center_28%] brightness-[0.46] contrast-[1.08] saturate-[1.05] scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07080C]/85 via-[#07080C]/55 to-[#07080C]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(7,8,12,0.25)_0%,rgba(7,8,12,0.84)_100%)]" />
      </div>

      {/* Floating Glass Top Dock Bar */}
      <header className="fixed top-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] max-w-5xl rounded-full bg-neutral-950/80 backdrop-blur-2xl border border-white/15 shadow-[0_14px_36px_rgba(0,0,0,0.8)] px-3.5 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <img src="/logo.png" alt="Trisis Gym Logo" className="h-8 w-auto object-contain shrink-0" />
          <span className="font-black text-[13px] sm:text-sm tracking-tight text-white whitespace-nowrap">
            TRISIS<span className="text-amber-400">GYM</span>
          </span>
        </div>

        {onBackToLanding && (
          <button
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/12 text-[11px] sm:text-xs font-semibold text-zinc-200 hover:text-white transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="sm:hidden">Beranda</span>
            <span className="hidden sm:inline">Kembali ke Beranda</span>
          </button>
        )}
      </header>

      <div className="w-full max-w-md mx-auto my-auto space-y-5 relative z-10">
        {/* Brand Header Over Full-Bleed Photo */}
        <ScrollReveal animation="animate__fadeInUp" className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 status-dot-live" />
            <span>Portal Member Trisis Gym</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-lg">
            Masuk ke <span className="text-amber-400">Akun Member</span>
          </h1>
        </ScrollReveal>

        {/* Clean & Intuitive Member Login Card */}
        <ScrollReveal animation="animate__fadeInUp" delay={80}>
          <Tilt3DCard intensity={4} scale={1.005} className="rounded-3xl bg-neutral-950/80 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-6 sm:p-7 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">Masuk Akun</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Masukkan email dan kata sandi Anda untuk mengakses kartu member, jadwal latihan, & nutrisi.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {/* 1. FORM LOGIN EMAIL & KATA SANDI (DI ATAS) */}
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Alamat Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    autoComplete="email"
                    className="w-full pl-10 pr-3.5 py-3 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-3 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    title={showPassword ? 'Sembunyikan Kata Sandi' : 'Lihat Kata Sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-gold-luxury w-full min-h-[46px] rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* 2. DIVIDER */}
            <div className="flex items-center gap-3 py-0.5">
              <div className="h-[1px] bg-white/[0.08] flex-1" />
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">atau masuk dengan</span>
              <div className="h-[1px] bg-white/[0.08] flex-1" />
            </div>

            {/* 3. TOMBOL RESMI GOOGLE IDENTITY SERVICES (GOOGLE CLOUD CONSOLE) */}
            <div className="space-y-2">
              {googleLoading && (
                <div className="w-full min-h-[44px] rounded-full bg-zinc-900 border border-white/15 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                  <span>Memverifikasi ID Token Google di server...</span>
                </div>
              )}

              <div
                ref={googleButtonRef}
                className={`w-full flex justify-center min-h-[44px] ${googleLoading ? 'hidden' : ''}`}
              />

              {!googleReady && !googleLoadError && !googleLoading && (
                <p className="text-[11px] text-center text-zinc-400">
                  Memuat tombol Google Sign-In resmi...
                </p>
              )}

              {googleLoadError && (
                <p className="text-[11px] text-center text-amber-300/90 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2">
                  {googleLoadError}
                </p>
              )}
            </div>

            {/* 4. PROMPT DAFTAR MEMBER BARU */}
            {onOpenRegister && (
              <div className="p-3.5 rounded-2xl bg-amber-400/[0.06] border border-amber-400/20 text-center space-y-1">
                <span className="text-[11px] text-zinc-300 block">Belum punya akun & kartu member Trisis Gym?</span>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="text-xs font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Zap className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>Daftar Member Baru Sekarang</span>
                </button>
              </div>
            )}
          </Tilt3DCard>
        </ScrollReveal>

        {/* Security Notice */}
        <div className="flex items-center gap-2 justify-center text-xs text-zinc-400 font-medium">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Verifikasi Google ID Token, Cookie HttpOnly & Bcrypt Aktif</span>
        </div>
      </div>

      {/* Giant Subtle Architectural Watermark */}
      <div
        aria-hidden="true"
        className="relative z-10 text-center font-black tracking-tighter leading-none text-[12vw] text-white/[0.03] select-none pointer-events-none mt-6"
      >
        TRISIS GYM
      </div>
    </div>
  );
}
