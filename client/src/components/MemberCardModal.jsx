import React, { useState, useEffect } from 'react';
import { X, QrCode, Award, Calendar, CheckCircle2, Zap, Lock, AlertTriangle, RotateCw, ShieldCheck } from 'lucide-react';
import QrCodeCanvas from './QrCodeCanvas';
import { apiService } from '../services/apiService';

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

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full sm:max-w-sm card-luxury rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-(--sheet-max-h) flex flex-col animate-scale-in">
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 bg-zinc-900/60 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/18" />
        </div>
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-zinc-900/60 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-zinc-800 text-amber-400 border border-amber-400/25 flex items-center justify-center">
              <Award className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-xs font-semibold tracking-wider text-zinc-100">Kartu Member Digital 3D</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsFlipped((prev) => !prev)}
              className="px-2.5 py-1 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 border border-amber-400/30 text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
              title="Putar Kartu 3D"
            >
              <RotateCw className={`w-3 h-3 transition-transform duration-500 ${isFlipped ? 'rotate-180' : ''}`} />
              <span>{isFlipped ? 'Sisi Depan' : 'Putar 3D'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official Card Banner */}
        <div className={`px-4 py-2 flex items-center justify-between border-b border-white/[0.08] ${
          isPaid ? 'bg-zinc-900/80 text-zinc-300' : 'bg-amber-950/30 text-amber-300'
        }`}>
          <div className="flex items-center gap-2">
            {isPaid ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <p className="text-[10px] font-bold tracking-wider uppercase text-zinc-200">
                  DEMO — BUKAN KARTU KEANGGOTAAN RESMI
                </p>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <p className="text-[10px] font-bold tracking-wider uppercase">
                  STATUS: MENUNGGU PEMBAYARAN PAKET
                </p>
              </>
            )}
          </div>
          <span className="text-[9px] text-amber-400/80 font-medium">Klik kartu untuk balik</span>
        </div>

        {/* Card Body */}
        <div className="p-4 sm:p-5 modal-sheet-safe overflow-y-auto space-y-4">
          {/* 3D Interactive Flip Container */}
          <div
            onClick={() => setIsFlipped((prev) => !prev)}
            className="perspective-1000 cursor-pointer select-none"
            title="Klik untuk membalik kartu member 3D"
          >
            <div className={`relative w-full min-h-[235px] transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
              {/* ================= SISI DEPAN (FRONT PASS) ================= */}
              <div className="backface-hidden relative rounded-2xl p-5 bg-gradient-to-br from-[#141722] via-[#0B0D14] to-[#090A0E] text-white border border-amber-400/35 shadow-xl overflow-hidden">
                {/* Ambient Gold Corner Glow */}
                <div className=" -top-12 -right-12 w-36 h-36 rounded-full bg-amber-400/15 blur-2xl pointer-events-none absolute" />
                {/* Top Amber Accent Line */}
                <div className={`absolute top-0 left-0 right-0 h-1 ${isPaid ? 'bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 progress-shimmer' : 'bg-zinc-600'}`} />

                <div className="relative z-10 flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-zinc-900/90 border border-amber-400/30 p-1.5 shrink-0 shadow-md">
                      <img src="/logo.png" alt="Trisis Gym Logo" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h4 className="text-[10px] font-bold tracking-widest text-amber-400 uppercase">TRISIS GYM • EST. BOGOR</h4>
                      <p className="text-base font-bold tracking-tight text-white mt-0.5">{user?.name || 'Budi Santoso'}</p>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 font-semibold rounded-full text-[10px] px-2.5 py-0.5 shrink-0 ${
                    isPaid 
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25' 
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/25'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full status-dot-live ${isPaid ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                    {isPaid ? 'AKTIF' : 'MENUNGGU BAYAR'}
                  </span>
                </div>

                {/* Member Details Grid */}
                <div className="relative z-10 grid grid-cols-2 gap-3 text-xs mb-4">
                  <div>
                    <span className="block text-[10px] text-zinc-500 font-medium uppercase">Nomor Member</span>
                    <span className="font-mono font-bold text-amber-300 text-xs">{user?.memberId || 'TRISIS-2026-089'}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500 font-medium uppercase">Paket Membership</span>
                    <span className="font-semibold text-zinc-200 truncate block text-xs">
                      {isPaid ? (user?.planName || 'Paket Bulanan (Monthly Pass)') : 'Belum Ada Paket'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500 font-medium uppercase">Masa Berlaku</span>
                    <span className="font-medium text-white flex items-center gap-1 text-xs">
                      <Calendar className="w-3 h-3 text-amber-400" />
                      {isPaid ? (user?.validUntil || '30 Hari') : 'Belum Aktif'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-zinc-500 font-medium uppercase">Tipe Akses</span>
                    <span className={`font-medium flex items-center gap-1 text-xs ${
                      isPaid ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {isPaid ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          Semua Fasilitas
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          Akses Terkunci
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* QR Area */}
                <div className="relative z-10 pt-3 border-t border-white/[0.08] flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-mono text-zinc-300">ID: {user?.qrCodeSeed || user?.memberId || 'TRISIS-QR-089'}</span>
                    <p className="text-[9px] text-zinc-400">
                      {hasMemberQr ? 'Ketuk kartu untuk balik & tampilkan QR ke kasir' : 'QR aktif setelah paket pertama dibayar'}
                    </p>
                  </div>
                  <div className="relative p-2 bg-white rounded-xl shadow-md">
                    <QrCode className="w-8 h-8 text-neutral-950" />
                    {!hasMemberQr && (
                      <div className="absolute inset-0 bg-neutral-950/70 rounded-xl flex items-center justify-center">
                        <Lock className="w-4 h-4 text-amber-400" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* ================= SISI BELAKANG (BACK PASS 3D) ================= */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 rounded-2xl bg-gradient-to-br from-[#0F111A] via-[#090A0E] to-[#141722] text-white border border-amber-400/35 shadow-xl overflow-hidden flex flex-col justify-between">
                {/* Magnetic Strip */}
                <div className="w-full h-8 bg-gradient-to-r from-neutral-950 via-zinc-900 to-neutral-950 border-b border-white/[0.08] mt-3 flex items-center justify-between px-4">
                  <span className="text-[9px] font-mono tracking-widest text-amber-400/80 uppercase">AUTHORIZED MEMBER PASS</span>
                  <span className="text-[9px] font-mono text-zinc-500">TRISIS-BOGOR</span>
                </div>

                <div className="px-5 py-3 flex items-center gap-4">
                  <div className="relative p-2 bg-white rounded-xl shadow-lg shrink-0">
                    <QrCodeCanvas
                      value={qrToken ? `${user.memberId}|${qrToken}` : user?.memberId || 'TRISIS-2026-089'}
                      size={104}
                      errorCorrectionLevel="M"
                      ariaLabel={`QR Kartu Member ${user?.memberId || 'TRISIS-2026-089'}`}
                      className="rounded-md"
                    />
                    {!hasMemberQr && (
                      <div className="absolute inset-0 bg-neutral-950/75 rounded-xl flex items-center justify-center">
                        <Lock className="w-5 h-5 text-amber-400" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 text-left">
                    <div className="flex items-center gap-1.5 text-amber-400 text-xs font-bold">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Verifikasi Presensi Kasir</span>
                    </div>
                    <p className="text-[10px] text-zinc-400 leading-relaxed">
                      Kartu ini bersifat personal untuk <strong className="text-zinc-200">{user?.name || 'Budi Santoso'}</strong>. Tunjukkan kode QR pada terminal kasir Trisis Gym saat check-in.
                    </p>
                    <span className="inline-block font-mono text-[10px] text-amber-300 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded">
                      {user?.memberId || 'TRISIS-2026-089'}
                    </span>
                  </div>
                </div>

                <div className="px-5 py-2.5 bg-zinc-900/70 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-400">
                  <span>Jam Operasional: 06:00 – 22:00 WIB</span>
                  <span className="text-amber-400 font-semibold">Ketuk untuk balik ↺</span>
                </div>
              </div>
            </div>
          </div>

          {/* Usage Notice */}
          <div className="rounded-xl bg-zinc-900/60 p-3.5 border border-white/[0.06] text-xs text-zinc-400 space-y-1">
            <span className="font-semibold text-zinc-200 block">Informasi Kartu Digital:</span>
            <p className="text-[11px] leading-relaxed">
              {isPaid 
                ? 'Tunjukkan barcode QR kartu digital ini ke pemindai optik turnstile atau kasir saat memasuki area latihan Trisis Gym Centre Bogor.'
                : 'Kartu keanggotaan ini belum aktif. Silakan pilih salah satu dari 3 paket membership (Per-Visit, Bulanan, atau Tahunan) untuk mengaktifkan akses gym Anda.'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            {!isPaid ? (
              <button
                onClick={() => {
                  onClose();
                  if (onOpenPayment) {
                    onOpenPayment({
                      id: 'bulanan',
                      name: 'Paket Bulanan (Monthly Pass)',
                      price: 100000,
                      priceStr: 'Rp 100.000',
                      durationStr: '30 Hari Penuh'
                    });
                  }
                }}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-950/20"
              >
                <Zap className="w-4 h-4 text-neutral-950" />
                <span>Pilih & Bayar Paket Membership (QRIS)</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  onClose();
                  if (onOpenPayment) {
                    onOpenPayment({
                      id: user?.planId || 'bulanan',
                      name: user?.planName || 'Paket Bulanan (Monthly Pass)',
                      price: user?.planId === 'tahunan' ? 1200000 : user?.planId === 'per_visit' ? 25000 : 100000,
                      priceStr: user?.planId === 'tahunan' ? 'Rp 1.200.000' : user?.planId === 'per_visit' ? 'Rp 25.000' : 'Rp 100.000',
                      durationStr: user?.planId === 'tahunan' ? '365 Hari' : user?.planId === 'per_visit' ? '1 Hari' : '30 Hari'
                    });
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 border border-amber-400/30 font-bold text-xs transition-all cursor-pointer"
              >
                Perpanjang / Ganti Paket
              </button>
            )}

            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700/80 text-zinc-200 font-semibold text-xs transition-colors cursor-pointer border border-white/[0.08]"
            >
              Tutup Kartu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
