import React, { useState } from 'react';
import { KeyRound, Mail, ArrowRight, ArrowLeft, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { ScrollReveal } from '../../components/Motion';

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
    <div className="min-h-[100dvh] text-zinc-100 flex flex-col px-4 pb-safe relative overflow-x-clip">
      <div className="absolute inset-0 overflow-hidden">
        <img src="/gym-hero-banner.jpg" alt="" className="w-full h-full object-cover object-[center_28%]" />
        <div className="absolute inset-0 bg-[#07080C]/80" />
      </div>

      <header className="relative z-10 pt-safe w-full max-w-6xl mx-auto min-h-[64px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img src="/logo-mark.png" alt="" className="h-11 w-11" />
          <span className="text-lg font-extrabold text-white whitespace-nowrap">Trisis Gym</span>
        </div>
        {onBackToLanding && (
          <button
            type="button"
            onClick={onBackToLanding}
            className="min-h-[44px] px-2 inline-flex items-center gap-2 text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Beranda
          </button>
        )}
      </header>

      <div className="w-full max-w-md mx-auto my-auto space-y-5 relative z-10">
        {/* Header Title */}
        <ScrollReveal animation="animate__fadeInUp" className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-white">Masuk admin</h1>
          <p className="text-base text-zinc-300">Khusus pengelola dan kasir Trisis Gym.</p>
        </ScrollReveal>

        {/* Dedicated Admin Login Card */}
        <ScrollReveal animation="animate__fadeInUp" delay={80}>
          <div className="card-luxury rounded-2xl p-5 sm:p-6 space-y-5">
            {isDevOrDemo && (
              <p className="text-sm text-amber-200 bg-amber-400/10 rounded-xl px-3.5 py-2.5">
                Mode pengembangan: pakai akun admin dari <code>ADMIN_SEED_PASSWORD</code> di server.
              </p>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-sm font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-zinc-300 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@trisisgym.com"
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-3 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-zinc-300 mb-1.5">
                  Kata sandi
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-3 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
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
                className="btn-gold-luxury w-full min-h-[48px] rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                    <span>Memeriksa akun...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk</span>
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
                  className="text-sm text-zinc-400 hover:text-amber-300 font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>Bukan pengelola? Masuk sebagai member</span>
                </button>
              </div>
            )}
          </div>
        </ScrollReveal>

      </div>
    </div>
  );
}

