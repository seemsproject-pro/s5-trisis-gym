import React, { useState, useEffect } from 'react';
import { X, QrCode } from 'lucide-react';
import QrCodeCanvas from './QrCodeCanvas';
import { apiService } from '../services/apiService';

const MONTHLY_PLAN = {
  id: 'bulanan',
  name: 'Paket Bulanan (Monthly Pass)',
  price: 100000,
  priceStr: 'Rp 100.000',
  durationStr: '30 Hari Penuh'
};

export default function MemberCardModal({ isOpen, onClose, user, onOpenPayment }) {
  const [isFlipped, setIsFlipped] = useState(false);

  const [qrToken, setQrToken] = useState('');

  // QR kartu memakai token dinamis yang sama dengan QR Masuk Gym agar diterima kamera kasir
  useEffect(() => {
    if (!isOpen || !user?.memberId) return undefined;
    let active = true;
    let timer = null;
    const refreshToken = async () => {
      let waitSeconds = 10;
      try {
        const res = await apiService.fetchCheckInToken();
        if (!active) return;
        setQrToken(res?.token || '');
        waitSeconds = Number(res?.expiresInSeconds) || 60;
      } catch {
        if (!active) return;
        setQrToken('');
      }
      timer = setTimeout(refreshToken, waitSeconds * 1000);
    };
    refreshToken();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, user?.memberId]);

  if (!isOpen) return null;

  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));
  const hasMemberQr = Boolean(isPaid || user?.planId || user?.status === 'Kadaluarsa');

  const memberName = user?.name || 'Member Trisis Gym';
  const currentPlan = {
    id: user?.planId || 'bulanan',
    name: user?.planName || MONTHLY_PLAN.name,
    price: user?.planId === 'tahunan' ? 1200000 : user?.planId === 'per_visit' ? 25000 : 100000,
    priceStr: user?.planId === 'tahunan' ? 'Rp 1.200.000' : user?.planId === 'per_visit' ? 'Rp 25.000' : 'Rp 100.000',
    durationStr: user?.planId === 'tahunan' ? '365 Hari' : user?.planId === 'per_visit' ? '1 Hari' : '30 Hari'
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-card-title"
    >
      <div className="relative w-full sm:max-w-md card-luxury rounded-t-3xl sm:rounded-2xl overflow-hidden max-h-(--sheet-max-h) flex flex-col animate-scale-in">
        <div className="sm:hidden flex justify-center pt-2.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/18" />
        </div>
        <div className="flex items-center justify-between pl-5 pr-2 pt-2 shrink-0">
          <h2 id="member-card-title" className="text-lg font-bold text-white">Kartu member</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kartu"
            className="w-11 h-11 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 modal-sheet-safe overflow-y-auto space-y-4">
          <button
            type="button"
            onClick={() => setIsFlipped((prev) => !prev)}
            aria-label={isFlipped ? 'Lihat sisi depan kartu' : 'Lihat QR di belakang kartu'}
            className="perspective-1000 block w-full text-left cursor-pointer select-none"
          >
            <span className={`relative block w-full min-h-[216px] transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
              {/* Sisi depan */}
              <span
                className={`backface-hidden absolute inset-0 rounded-2xl p-5 flex flex-col justify-between text-neutral-950 ${
                  isPaid ? 'bg-amber-400' : 'bg-zinc-400'
                }`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-xl font-extrabold leading-tight line-clamp-2">{memberName}</span>
                    <span className="block text-sm font-medium mt-1">{user?.memberId || '-'}</span>
                  </span>
                  <img src="/logo-mark.png" alt="" className="w-16 h-16 -mt-1 -mr-1 shrink-0" />
                </span>
                <span className="flex items-end justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="block font-bold">{isPaid ? user?.planName || 'Paket membership' : 'Belum aktif'}</span>
                    <span className="block font-medium">{isPaid ? `Berlaku sampai ${user?.validUntil || '-'}` : 'Menunggu pembayaran paket'}</span>
                  </span>
                  <QrCode className="w-8 h-8 shrink-0" aria-hidden="true" />
                </span>
              </span>

              {/* Sisi belakang */}
              <span className="backface-hidden rotate-y-180 absolute inset-0 rounded-2xl bg-white flex items-center justify-center">
                {hasMemberQr ? (
                  <QrCodeCanvas
                    value={qrToken ? `${user.memberId}|${qrToken}` : user?.memberId || '-'}
                    size={184}
                    errorCorrectionLevel="M"
                    ariaLabel={`QR Kartu Member ${user?.memberId || ''}`}
                  />
                ) : (
                  <span className="px-8 text-center text-sm font-semibold text-neutral-800">QR aktif setelah paket pertama dibayar.</span>
                )}
              </span>
            </span>
          </button>

          <div className="text-center text-sm">
            <p className="text-zinc-200">
              {isFlipped ? 'Arahkan ke kamera kasir. Ketuk untuk membalik.' : 'Ketuk kartu untuk melihat QR.'}
            </p>
            <p className="text-zinc-400 mt-0.5">Kartu DEMO, bukan kartu keanggotaan resmi.</p>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPayment?.(isPaid ? currentPlan : MONTHLY_PLAN);
            }}
            className={`w-full min-h-[48px] rounded-xl text-sm font-semibold cursor-pointer ${
              isPaid ? 'bg-white/[0.07] hover:bg-white/[0.11] text-white' : 'btn-gold-luxury'
            }`}
          >
            {isPaid ? 'Perpanjang atau ganti paket' : 'Pilih paket'}
          </button>
        </div>
      </div>
    </div>
  );
}
