import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  AlertCircle,
  Loader2,
  Mail,
  KeyRound,
  User,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { renderGoogleSignInButton } from '../../utils/googleAuth';
import { ScrollReveal } from '../../components/Motion';

export default function LoginView({ onLoginSuccess, onBackToLanding, initialMode = 'login' }) {
  const [authTab, setAuthTab] = useState(initialMode === 'register' ? 'register' : 'login'); // 'login' | 'register'

  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);

  // Shared Status
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleLoadError, setGoogleLoadError] = useState('');
  const [error, setError] = useState('');
  const [suggestSwitchTab, setSuggestSwitchTab] = useState(null); // 'register' | 'login' | null

  const googleButtonRef = useRef(null);

  const switchTab = (nextTab) => {
    setAuthTab(nextTab);
    setGoogleReady(false);
    setError('');
    setSuggestSwitchTab(null);
  };

  const handleGoogleCredentialResponse = useCallback(async (credential) => {
    if (!credential) {
      setError('Gagal menerima ID Token dari Google Cloud Console.');
      return;
    }

    setGoogleLoading(true);
    setGoogleLoadError('');
    setError('');
    setSuggestSwitchTab(null);

    try {
      const result = await apiService.googleLogin({
        credential,
        intent: authTab === 'register' ? 'register' : 'login'
      });

      if (result.success && result.user) {
        onLoginSuccess(result.user);
      } else {
        setError(result.message || 'Verifikasi ID Token Google gagal di server.');
      }
    } catch (err) {
      if (err?.code === 'ACCOUNT_NOT_REGISTERED' || err?.status === 404) {
        setSuggestSwitchTab('register');
      } else if (err?.code === 'ACCOUNT_ALREADY_EXISTS' || err?.status === 409) {
        setSuggestSwitchTab('login');
      }
      setError(err?.message || 'Terjadi kesalahan saat memverifikasi akun Google ke database.');
    } finally {
      setGoogleLoading(false);
    }
  }, [authTab, onLoginSuccess]);

  // Wadah tombol dilepas selama verifikasi, jadi tombol dirender ulang begitu googleLoading selesai
  useEffect(() => {
    if (googleLoading) return undefined;
    let active = true;

    const mountGoogleButton = async () => {
      if (!googleButtonRef.current) return;
      const ok = await renderGoogleSignInButton(googleButtonRef.current, {
        text: authTab === 'register' ? 'signup_with' : 'signin_with',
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
  }, [authTab, googleLoading, handleGoogleCredentialResponse]);

  const handleManualLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuggestSwitchTab(null);

    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !loginPassword) {
      setError('Masukkan email dan kata sandi akun member Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiService.login(cleanEmail, loginPassword);
      if (result?.success && result?.user) {
        if (result.user.role === 'admin') {
          await apiService.logout();
          setError('Akun Administrator hanya dapat masuk melalui halaman /admin.');
          return;
        }
        onLoginSuccess(result.user);
      } else {
        setError(result?.message || 'Email atau kata sandi tidak valid.');
      }
    } catch (err) {
      setError(err?.message || 'Login gagal. Pastikan akun Anda sudah terdaftar di database.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuggestSwitchTab(null);

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanPhone = regPhone.trim();

    if (!cleanName || cleanName.length < 2) {
      setError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Format alamat email tidak valid.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 9) {
      setError('Nomor WhatsApp wajib diisi minimal 9 digit.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Kata sandi minimal 6 karakter demi keamanan akun Anda.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiService.register({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password: regPassword
      });
      if (result?.success && result?.user) {
        onLoginSuccess(result.user);
      } else {
        setError(result?.message || 'Pendaftaran akun gagal.');
      }
    } catch (err) {
      if (err?.status === 409) {
        setSuggestSwitchTab('login');
      }
      setError(err?.message || 'Gagal mendaftarkan akun baru ke database.');
    } finally {
      setSubmitting(false);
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

      <div className="w-full max-w-md mx-auto my-auto space-y-4 relative z-10">
        {/* Brand Header */}
        <ScrollReveal animation="animate__fadeInUp" className="text-center space-y-1.5">
          <h1 className="text-3xl font-extrabold text-white">{authTab === 'login' ? 'Masuk' : 'Daftar member'}</h1>
          <p className="text-base text-zinc-300">
            {authTab === 'login' ? 'Pakai akun member Trisis Gym Anda.' : 'Buat akun dulu, paketnya dipilih setelah masuk.'}
          </p>
        </ScrollReveal>

        {/* Auth Card: Tab Masuk vs Tab Daftar */}
        <ScrollReveal animation="animate__fadeInUp" delay={60}>
          <div className="card-luxury rounded-2xl p-5 sm:p-6 space-y-5">
            {/* Switcher 2 Tab Tegas: LOGIN vs DAFTAR */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white/[0.06] text-sm font-semibold">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`min-h-[44px] rounded-xl transition-colors cursor-pointer ${
                  authTab === 'login'
                    ? 'bg-amber-400 text-neutral-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className={`min-h-[44px] rounded-xl transition-colors cursor-pointer ${
                  authTab === 'register'
                    ? 'bg-amber-400 text-neutral-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Daftar</span>
              </button>
            </div>

            {error && (
              <div role="alert" className="p-3.5 rounded-xl bg-rose-950/55 border border-rose-500/40 text-rose-200 text-sm font-medium space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                  <span>{error}</span>
                </div>
                {suggestSwitchTab === 'register' && (
                  <button
                    type="button"
                    onClick={() => switchTab('register')}
                    className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Daftar akun baru</span>
                  </button>
                )}
                {suggestSwitchTab === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchTab('login')}
                    className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Masuk ke akun ini</span>
                  </button>
                )}
              </div>
            )}

            {/* JALUR GOOGLE (Otomatis menyesuaikan intent 'login' vs 'register') */}
            <div className="space-y-1.5">
              <div className="space-y-2">
                {googleLoading ? (
                  <div key="google-loading" className="w-full min-h-[44px] rounded-full bg-zinc-950 border border-amber-400/30 text-amber-300 text-sm font-semibold flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {authTab === 'login'
                        ? 'Mengecek akun Google...'
                        : 'Mendaftarkan akun Google baru...'}
                    </span>
                  </div>
                ) : (
                  <div key="google-button" ref={googleButtonRef} className="w-full flex justify-center min-h-[44px] overflow-hidden" />
                )}

                {!googleReady && !googleLoadError && !googleLoading && (
                  <p className="text-xs text-center text-zinc-400">
                    Memuat tombol Google...
                  </p>
                )}

                {googleLoadError && (
                  <p className="text-xs text-center text-amber-300/90 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2 leading-relaxed">
                    {googleLoadError}
                  </p>
                )}
              </div>
            </div>

            {/* Divider */}
            <div className="relative flex items-center">
              <div className="flex-grow border-t border-white/10" />
              <span className="mx-3 shrink-0 text-sm text-zinc-400">
                {authTab === 'login' ? 'atau pakai email' : 'atau isi data sendiri'}
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            {authTab === 'login' ? (
              /* ================= FORM LOGIN MANUAL (KHUSUS AKUN TERDAFTAR) ================= */
              <form onSubmit={handleManualLogin} className="space-y-3.5">
                <div>
                  <label className="block text-sm font-semibold text-zinc-300 mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-300 mb-1">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showLoginPw ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full pl-10 pr-10 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((p) => !p)}
                      aria-label={showLoginPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="btn-gold-luxury w-full min-h-[48px] rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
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
            ) : (
              /* ================= FORM DAFTAR AKUN BARU MANUAL ================= */
              <form onSubmit={handleManualRegister} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Nama Lengkap *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Contoh: Rizky Pratama"
                      autoComplete="name"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Email Aktif *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="nama@email.com"
                        autoComplete="email"
                        className="w-full pl-10 pr-3 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Nomor WhatsApp *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        autoComplete="tel"
                        className="w-full pl-10 pr-3 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Buat Kata Sandi *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showRegPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        autoComplete="new-password"
                        className="w-full pl-10 pr-9 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        {showRegPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Ulangi Kata Sandi *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showRegPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Ketik ulang sandi"
                        autoComplete="new-password"
                        className="w-full pl-10 pr-3 py-2.5 bg-zinc-900/85 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="btn-gold-luxury w-full min-h-[48px] rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Membuat akun...</span>
                    </>
                  ) : (
                    <>
                      <span>Buat akun</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </ScrollReveal>

      </div>

      <div className="h-4" />
    </div>
  );
}
