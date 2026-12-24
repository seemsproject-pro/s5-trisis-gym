import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  ShieldCheck,
  Loader2,
  Info,
  AlertCircle,
  UserCheck,
  CreditCard,
  Sparkles
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { renderGoogleSignInButton } from '../utils/googleAuth';

export default function RegisterMemberModal({
  isOpen,
  onClose,
  onGoogleSuccess
}) {
  const [formError, setFormError] = useState('');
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
        setFormError(result.message || 'Autentikasi Google gagal diverifikasi di server.');
      }
    } catch (err) {
      setFormError(err?.message || 'Terjadi kesalahan saat masuk/mendaftar dengan akun Google.');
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
        text: 'continue_with',
        onCredential: (credential) => {
          if (active) handleGoogleCredentialResponse(credential);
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
  }, [isOpen, handleGoogleCredentialResponse]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md card-luxury animate-scale-in rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Modal */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-[#0E1016]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-white/[0.08] flex items-center justify-center overflow-hidden p-1">
              <img src="/logo.png" alt="Trisis Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                Masuk / Daftar <span className="text-amber-400">Trisis Gym</span>
              </h3>
              <p className="text-[11px] text-zinc-400 font-medium">
                Gunakan Akun Google untuk membuat atau masuk ke akun member Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal masuk dan daftar"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 md:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Info Alur Pendaftaran & Pembayaran */}
          <div className="p-3.5 rounded-xl bg-amber-400/[0.07] border border-amber-400/25 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-amber-100/90 leading-relaxed">
              <strong className="text-amber-300 font-bold block mb-0.5">
                Punya Akun Dulu via Google, Pilih Paket di Dalam Akun
              </strong>
              Baik pendaftaran member baru maupun login cukup menggunakan <strong>Akun Google</strong> agar cepat tanpa membuat kata sandi. Pemilihan paket &amp; pembayaran dilakukan setelah Anda masuk ke Dashboard Member masing-masing.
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

          {/* Tombol Resmi Google Identity Services (Satu-satunya jalur daftar & login member) */}
          <div className="space-y-2">
            <div className="flex flex-col items-center justify-center rounded-2xl bg-zinc-900/90 border border-amber-400/25 p-4">
              {googleLoading ? (
                <div className="flex items-center gap-2 py-2 text-xs text-amber-300 font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi akun Google Anda...</span>
                </div>
              ) : (
                <div ref={googleButtonRef} className="w-full flex justify-center min-h-[44px]" />
              )}
              {!googleReady && !googleLoadError && !googleLoading && (
                <p className="text-[11px] text-zinc-400 mt-1.5">Memuat tombol resmi Google...</p>
              )}
              {googleLoadError && (
                <p className="text-[11px] text-amber-300/90 text-center mt-1.5 leading-relaxed">
                  {googleLoadError}
                </p>
              )}
            </div>
          </div>

          {/* Ringkasan 3 Langkah Alur */}
          <div className="space-y-2 pt-1 text-[11px] text-zinc-300">
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">1. Masuk / Daftar 1 Klik:</strong> Akun Google baru otomatis terdaftar sebagai member (status awal <em>Belum Aktif</em>).
              </span>
            </div>
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <UserCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">2. Lengkapi Profil:</strong> Isi WhatsApp &amp; data kebugaran di menu <strong>Profil</strong> akun Anda.
              </span>
            </div>
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <CreditCard className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">3. Pilih Paket &amp; Bayar:</strong> Seluruh pemilihan paket (Per-Visit, Bulanan, Tahunan) &amp; pembayaran dilakukan di dalam akun member Anda.
              </span>
            </div>
          </div>

          {/* Footer Keamanan */}
          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Diverifikasi server (Google ID Token) • Tanpa perlu buat kata sandi</span>
          </div>
        </div>
      </div>
    </div>
  );
}
