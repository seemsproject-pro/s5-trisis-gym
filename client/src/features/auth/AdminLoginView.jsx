import React, { useState } from 'react';
import { KeyRound, Mail, ArrowRight, ShieldCheck, ArrowLeft, AlertCircle, Eye, EyeOff, Lock, UserCheck } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { ScrollReveal, Tilt3DCard } from '../../components/Motion';

export default function AdminLoginView({ onLoginSuccess, onBackToLanding, onGoToMemberLogin }) {
  const isDevOrDemo = Boolean(import.meta.env.DEV || import.meta.env.VITE_APP_ENV === 'demo');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAdminLogin = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      setError('Harap masukkan email administrator dan kata sandi.');
      setLoading(false);
      return;
    }

    try {
      const result = await apiService.login(cleanEmail, password.trim());
      if (result.success && result.user) {
        if (result.user.role !== 'admin') {
          await apiService.logout();
          setError('Akses ditolak: Akun ini bukan akun Administrator. Silakan masuk melalui halaman Login Member.');
          setLoading(false);
          return;
        }
        onLoginSuccess(result.user);
      } else {
        setError(result.message || 'Autentikasi admin gagal. Periksa kembali kredensial Anda.');
      }
    } catch (err) {
      setError(err.message || 'Login gagal. Periksa kembali email dan kata sandi administrator.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#07080C] text-zinc-100 flex flex-col justify-between px-3.5 sm:px-4 pt-[calc(var(--safe-top)+5rem)] sm:pt-[calc(var(--safe-top)+5.5rem)] pb-safe relative overflow-x-clip">
      {/* Full-Screen Gym Backdrop */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <img
          src="/gym-hero-banner.jpg"
          alt="Portal Admin Trisis Gym"
          className="w-full h-full object-cover object-[center_28%] brightness-[0.38] contrast-[1.1] saturate-[0.95] scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07080C]/90 via-[#07080C]/65 to-[#07080C]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(7,8,12,0.3)_0%,rgba(7,8,12,0.88)_100%)]" />
      </div>

      {/* Floating Glass Top Dock Bar */}
      <header className="fixed top-[max(0.75rem,var(--safe-top))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] max-w-5xl rounded-full bg-neutral-950/80 backdrop-blur-2xl border border-white/15 shadow-[0_14px_36px_rgba(0,0,0,0.8)] px-3.5 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <img src="/logo.png" alt="Trisis Gym Logo" className="h-8 w-auto object-contain shrink-0" />
          <div className="flex items-center gap-2">
            <span className="font-black text-[13px] sm:text-sm tracking-tight text-white whitespace-nowrap">
              TRISIS<span className="text-amber-400">GYM</span>
            </span>
            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300">
              Admin
            </span>
          </div>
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
        {/* Header Title */}
        <ScrollReveal animation="animate__fadeInUp" className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/80 backdrop-blur-md border border-amber-400/30 text-[11px] font-semibold text-amber-300">
            <Lock className="w-3 h-3 text-amber-400" />
            <span>Akses Internal Manajemen & Resepsionis</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-lg">
            Portal <span className="text-amber-400">Admin Gym</span>
          </h1>
        </ScrollReveal>

        {/* Dedicated Admin Login Card */}
        <ScrollReveal animation="animate__fadeInUp" delay={80}>
          <Tilt3DCard intensity={4} scale={1.005} className="rounded-3xl bg-neutral-950/80 backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-6 sm:p-7 space-y-4">
            <div className="border-b border-white/[0.08] pb-3">
              <h2 className="text-base font-bold text-white">Login Pengelola & Kasir</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Masuk untuk mengatur konten beranda, dashboard member, harga paket, dan presensi kasir.
              </p>
              {isDevOrDemo && (
                <p className="text-[11px] text-amber-300/90 mt-2 bg-amber-400/10 border border-amber-400/25 rounded-lg px-2.5 py-1.5">
                  Mode Development/Demo: gunakan kredensial admin yang dikonfigurasi pada <code className="font-mono">ADMIN_SEED_PASSWORD</code> di server.
                </p>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Email Administrator
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@trisisgym.com"
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-3 bg-zinc-900/85 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Kata Sandi Admin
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
                    aria-label={showPassword ? 'Sembunyikan Kata Sandi' : 'Lihat Kata Sandi'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-gold-luxury w-full min-h-[48px] rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                    <span>Memverifikasi Otorisasi Admin...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Panel Admin</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {onGoToMemberLogin && (
              <div className="pt-3 border-t border-white/[0.08] text-center">
                <button
                  type="button"
                  onClick={onGoToMemberLogin}
                  className="text-xs text-zinc-400 hover:text-amber-300 font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Bukan pengelola? Masuk di Halaman Login Member →</span>
                </button>
              </div>
            )}
          </Tilt3DCard>
        </ScrollReveal>

        <div className="flex items-center gap-2 justify-center text-xs text-zinc-400 font-medium">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Otorisasi Role-Based Access Control (RBAC) & JWT Aktif</span>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="relative z-10 text-center font-black tracking-tighter leading-none text-[12vw] text-white/[0.03] select-none pointer-events-none mt-6"
      >
        TRISIS ADMIN
      </div>
    </div>
  );
}

