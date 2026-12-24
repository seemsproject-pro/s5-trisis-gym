import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  UserCheck,
  CreditCard,
  Sparkles,
  Loader2
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { renderGoogleSignInButton } from '../../utils/googleAuth';
import { ScrollReveal, Tilt3DCard } from '../../components/Motion';

export default function LoginView({ onLoginSuccess, onBackToLanding }) {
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
        text: 'continue_with',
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
            type="button"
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
            Masuk &amp; Daftar <span className="text-amber-400">via Google</span>
          </h1>
          <p className="text-xs text-zinc-300 max-w-sm mx-auto leading-relaxed">
            Satu pintu cepat tanpa ribet membuat kata sandi. Akun baru otomatis terdaftar, member lama langsung masuk.
          </p>
        </ScrollReveal>

        {/* Google-Only Member Auth Card */}
        <ScrollReveal animation="animate__fadeInUp" delay={80}>
          <Tilt3DCard intensity={4} scale={1.005} className="rounded-3xl bg-neutral-950/85 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-6 sm:p-7 space-y-5">
            <div className="space-y-1 text-center">
              <h2 className="text-base font-bold text-white">Lanjutkan dengan Akun Google</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Seluruh pendaftaran, akses kartu member, hingga pemilihan paket &amp; pembayaran dilakukan di dalam akun Google Anda masing-masing.
              </p>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/35 text-rose-200 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* TOMBOL RESMI GOOGLE IDENTITY SERVICES (SATU-SATUNYA JALUR DAFTAR & LOGIN MEMBER) */}
            <div className="rounded-2xl bg-zinc-900/80 border border-amber-400/25 p-4 space-y-2.5">
              {googleLoading ? (
                <div className="w-full min-h-[44px] rounded-full bg-zinc-950 border border-amber-400/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi Akun Google di server...</span>
                </div>
              ) : (
                <div
                  ref={googleButtonRef}
                  className="w-full flex justify-center min-h-[44px]"
                />
              )}

              {!googleReady && !googleLoadError && !googleLoading && (
                <p className="text-[11px] text-center text-zinc-400">
                  Memuat tombol resmi Google Sign-In...
                </p>
              )}

              {googleLoadError && (
                <p className="text-[11px] text-center text-amber-300/90 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2 leading-relaxed">
                  {googleLoadError}
                </p>
              )}
            </div>

            {/* Alur 3 Langkah Transparan */}
            <div className="space-y-2.5 pt-1 border-t border-white/[0.08]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Alur Menjadi Member Trisis Gym
              </span>
              <div className="space-y-2 text-[11px] text-zinc-300">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <strong className="text-white block flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      Daftar / Masuk 1 Klik via Google
                    </strong>
                    <span className="text-zinc-400">Belum punya akun? Otomatis dibuatkan saat Anda login pertama kali.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <strong className="text-white block flex items-center gap-1.5">
                      <UserCheck className="w-3 h-3 text-emerald-400" />
                      Lengkapi Profil Umum &amp; Kebugaran
                    </strong>
                    <span className="text-zinc-400">Isi nomor WhatsApp serta tinggi/berat badan untuk rekomendasi workout &amp; nutrisi.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <span className="w-5 h-5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <strong className="text-white block flex items-center gap-1.5">
                      <CreditCard className="w-3 h-3 text-sky-400" />
                      Pilih Paket &amp; Bayar di Dalam Akun
                    </strong>
                    <span className="text-zinc-400">Aktivasi Per-Visit, Bulanan, atau Tahunan dilakukan di Dashboard Member Anda.</span>
                  </div>
                </div>
              </div>
            </div>
          </Tilt3DCard>
        </ScrollReveal>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400 pt-1 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Verifikasi Kriptografis Google ID Token &amp; Cookie HttpOnly Aktif</span>
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
}
