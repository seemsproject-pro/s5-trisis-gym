import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  QrCode,
  RefreshCw,
  Lock,
  Zap,
  Camera
} from 'lucide-react';
import { apiService } from '../services/apiService';
import QrCodeCanvas from './QrCodeCanvas';
import CheckInSuccess from './CheckInSuccess';
import { useCheckInWatcher } from '../utils/checkInWatcher';

export default function CheckInModal({
  isOpen,
  onClose,
  onRefreshState,
  user,
  onOpenPayment
}) {
  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));
  const hasMemberQr = Boolean(isPaid || user?.planId || user?.status === 'Kadaluarsa');

  const [isClosing, setIsClosing] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [qrToken, setQrToken] = useState('');
  const [serverMemberId, setServerMemberId] = useState('');
  const [tokenLoading, setTokenLoading] = useState(false);

  const checkedInAt = useCheckInWatcher(isOpen && hasMemberQr);
  const activeMemberId = serverMemberId || user?.memberId || 'TRISIS-2026-089';

  const handleAnimatedClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    onRefreshState?.();
    setTimeout(() => {
      setIsClosing(false);
      onClose?.();
    }, 185);
  }, [isClosing, onClose, onRefreshState]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleAnimatedClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, handleAnimatedClose]);

  useEffect(() => {
    if (!isOpen || !hasMemberQr || checkedInAt) return;
    let active = true;

    const fetchDynamicToken = async () => {
      try {
        const res = await apiService.fetchCheckInToken();
        if (!active) return;
        if (res?.memberId) {
          setServerMemberId(res.memberId);
        }
        if (res?.token) {
          setQrToken(res.token);
          setCountdown(Number(res.expiresInSeconds) || 60);
        }
      } catch {
        if (active) setQrToken('');
      } finally {
        if (active) setTokenLoading(false);
      }
    };

    fetchDynamicToken();
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchDynamicToken();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isOpen, hasMemberQr, checkedInAt]);

  useEffect(() => {
    if (checkedInAt) navigator.vibrate?.(200);
  }, [checkedInAt]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAnimatedClose();
      }}
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md ${
        isClosing ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-qr-pass-title"
    >
      <div
        className={`relative w-full sm:max-w-sm bg-gradient-to-b from-[#151823] to-[#0D0F16] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl shadow-[0_28px_70px_-15px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-(--sheet-max-h) ${
          isClosing ? 'modal-card-exit' : 'modal-card-enter'
        }`}
      >
        {/* Garis Aksen Emas Halus */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-500/40 via-amber-300 to-amber-500/40 shrink-0" />

        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/18" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h2 id="member-qr-pass-title" className="font-extrabold text-sm text-white leading-tight">
                QR Masuk Gym
              </h2>
              <span className="text-[11px] text-zinc-400 font-medium">
                Pindai di Kamera Komputer Kasir
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAnimatedClose}
            aria-label="Tutup QR"
            className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 modal-sheet-safe overflow-y-auto space-y-4">
          {checkedInAt ? (
            <CheckInSuccess time={checkedInAt} onClose={handleAnimatedClose} />
          ) : hasMemberQr ? (
            <>
              {/* Kartu Putih QR Code Kontras Tinggi untuk Kamera Kasir */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 text-center relative overflow-hidden shadow-lg">
                <div className="flex items-center justify-between mb-3 text-neutral-900 border-b border-zinc-100 pb-2.5">
                  <div className="text-left min-w-0 pr-2">
                    <span className="text-[10px] font-extrabold tracking-wider text-amber-600 uppercase block">
                      TRISIS GYM PASS
                    </span>
                    <strong className="text-xs sm:text-[13px] font-extrabold text-neutral-900 block truncate">
                      {user?.name || 'Member Trisis Gym'}
                    </strong>
                  </div>
                  <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-zinc-100 text-neutral-800 border border-zinc-200 shrink-0">
                    QR MEMBER
                  </span>
                </div>

                {/* Barcode QR Murni (Responsif penuh bahkan di layar 320px) */}
                <div className="relative mx-auto w-52 h-52 min-[360px]:w-56 min-[360px]:h-56 max-w-full bg-white p-1.5 flex items-center justify-center">
                  <QrCodeCanvas
                    value={qrToken ? `${activeMemberId}|${qrToken}` : activeMemberId}
                    size={196}
                    errorCorrectionLevel="M"
                    ariaLabel={`QR Masuk Gym ${activeMemberId}`}
                    className="rounded-lg max-w-full h-auto"
                  />
                </div>

                {/* ID Member & Indikator Refresh Otomatis */}
                <div className="pt-2.5 border-t border-zinc-100 flex items-center justify-between text-[11px]">
                  <span className="font-mono font-extrabold text-neutral-900 tracking-wider">
                    {activeMemberId}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-amber-600 font-bold">
                    <RefreshCw className={`w-3 h-3 ${tokenLoading ? 'animate-spin' : ''}`} />
                    <span>Pembaruan {countdown}d</span>
                  </span>
                </div>
              </div>

              {/* Petunjuk Singkat Kasir */}
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] text-xs text-zinc-300 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Camera className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <strong className="text-white font-bold block text-xs">
                    Tunjukkan QR Ini di Meja Kasir
                  </strong>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Arahkan layar QR ke kamera komputer kasir. Sistem kasir akan otomatis mengecek masa aktif member Anda untuk akses masuk gym.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnimatedClose}
                className="w-full py-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] text-zinc-200 hover:text-white font-bold text-xs transition-colors cursor-pointer border border-white/[0.08]"
              >
                Tutup
              </button>
            </>
          ) : (
            /* State Akun Baru yang Sama Sekali Belum Pernah Membeli Paket */
            <div className="py-3 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/25 text-amber-300 flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-white">
                  QR Masuk Gym Belum Tersedia
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Pilih dan selesaikan pembayaran paket membership terlebih dahulu agar QR Code member Anda muncul dan dapat di-scan di kasir.
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenPayment?.({
                      id: 'bulanan',
                      name: 'Paket Bulanan (Monthly Pass)',
                      price: 100000,
                      numericPrice: 100000
                    });
                  }}
                  className="w-full py-3 rounded-2xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Pilih &amp; Bayar Paket Membership</span>
                </button>

                <button
                  type="button"
                  onClick={handleAnimatedClose}
                  className="w-full py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-semibold text-xs transition-colors cursor-pointer border border-white/[0.08]"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
