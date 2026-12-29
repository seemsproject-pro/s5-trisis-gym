import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  RefreshCw,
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
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 ${
        isClosing ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-qr-pass-title"
    >
      <div
        className={`relative w-full sm:max-w-sm bg-[#12141B] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col max-h-(--sheet-max-h) ${
          isClosing ? 'modal-card-exit' : 'modal-card-enter'
        }`}
      >
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/18" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
          <h2 id="member-qr-pass-title" className="font-bold text-lg text-white">
            QR masuk gym
          </h2>
          <button
            type="button"
            onClick={handleAnimatedClose}
            aria-label="Tutup QR"
            className="w-11 h-11 -mr-3 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 modal-sheet-safe overflow-y-auto space-y-4">
          {checkedInAt ? (
            <CheckInSuccess time={checkedInAt} onClose={handleAnimatedClose} />
          ) : hasMemberQr ? (
            <>
              {/* Kartu Putih QR Code Kontras Tinggi untuk Kamera Kasir */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 text-center relative overflow-hidden">
                <strong className="block text-base font-bold text-neutral-900 truncate mb-2">{user?.name || 'Member Trisis Gym'}</strong>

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
                <div className="pt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm whitespace-nowrap">
                  <span className="font-semibold text-neutral-900">
                    {activeMemberId}
                  </span>
                  <span className="flex items-center gap-1.5 text-neutral-600">
                    <RefreshCw className={`w-3.5 h-3.5 ${tokenLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Ganti dalam {countdown} dtk</span>
                  </span>
                </div>
              </div>

              <p className="text-sm text-zinc-300 text-center leading-relaxed">
                Arahkan ke kamera di meja kasir. Kehadiran Anda langsung tercatat.
              </p>

              <button
                type="button"
                onClick={handleAnimatedClose}
                className="w-full min-h-[48px] rounded-xl bg-white/[0.07] hover:bg-white/[0.11] text-white font-semibold text-sm cursor-pointer"
              >
                Tutup
              </button>
            </>
          ) : (
            /* State Akun Baru yang Sama Sekali Belum Pernah Membeli Paket */
            <div className="py-3 text-center space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">
                  QR belum tersedia
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Pilih dan bayar paket membership dulu. Setelah itu QR Anda muncul di sini.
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
                  className="w-full min-h-[48px] rounded-xl btn-gold-luxury text-sm cursor-pointer"
                >
                  Pilih paket
                </button>

                <button
                  type="button"
                  onClick={handleAnimatedClose}
                  className="w-full min-h-[48px] rounded-xl bg-white/[0.07] hover:bg-white/[0.11] text-white font-semibold text-sm cursor-pointer"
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
