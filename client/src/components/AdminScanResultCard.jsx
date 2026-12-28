import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  QrCode,
  Database,
  Calendar,
  Clock,
  Mail,
  Phone,
  Activity,
  Lock,
  Unlock,
  Dumbbell
} from 'lucide-react';

const GOAL_LABELS = {
  muscle_building: 'Pembentukan Otot (Muscle Building)',
  fat_loss: 'Penurunan Lemak (Fat Loss)',
  maintenance: 'Pemeliharaan Kebugaran (Maintenance)',
  general_fitness: 'Kebugaran Umum'
};

const LEVEL_LABELS = {
  beginner: 'Pemula',
  intermediate: 'Menengah',
  advanced: 'Lanjutan'
};

function getInitials(name) {
  const parts = String(name || 'M').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return String(name || 'M').slice(0, 2).toUpperCase();
}

export default function AdminScanResultCard({ scanResult, onReset }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!scanResult) {
    return (
      <div className="rounded-2xl bg-zinc-900/50 border border-white/[0.07] p-7 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 mx-auto flex items-center justify-center text-emerald-400">
          <QrCode className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">
            Layar Verifikasi Database Siaga
          </p>
          <p className="text-xs text-zinc-400 leading-relaxed max-w-md mx-auto">
            Arahkan QR Code dari HP member ke kamera webcam di sebelah kiri. Sistem langsung membaca profil member, sisa waktu membership, dan status aktif/kadaluarsa dari database.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-950/80 border border-white/10 text-[10px] font-semibold text-zinc-300">
          <Database className="w-3 h-3 text-amber-400" />
          <span>Verifikasi Real-Time ke Database Member</span>
        </div>
      </div>
    );
  }

  if (scanResult.status === 'NOT_FOUND' || scanResult.status === 'SERVER_ERROR') {
    return (
      <div className="rounded-2xl bg-rose-950/35 border-2 border-rose-500/45 p-5 space-y-3 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-500/35 text-rose-400 flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-300 bg-rose-500/20 px-2 py-0.5 rounded border border-rose-500/30">
                {scanResult.badgeLabel || 'AKSES DITOLAK • TIDAK TERDAFTAR'}
              </span>
              <h4 className="text-base font-black text-white mt-1">
                {scanResult.title || 'Kode QR Tidak Ditemukan di Database'}
              </h4>
            </div>
          </div>
          {scanResult.time && (
            <span className="font-mono text-xs font-bold text-rose-300 shrink-0">{scanResult.time}</span>
          )}
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed">{scanResult.message}</p>

        {scanResult.scannedCode && (
          <div className="px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/10 text-[11px] flex items-center justify-between">
            <span className="text-zinc-400">Kode QR Terbaca:</span>
            <span className="font-mono font-bold text-amber-300">{scanResult.scannedCode}</span>
          </div>
        )}

        <div className="pt-1 flex items-center justify-between text-xs text-rose-300">
          <span className="flex items-center gap-1.5 font-medium">
            <Lock className="w-4 h-4 text-rose-400" />
            Palang turnstile tetap terkunci
          </span>
          <button
            type="button"
            onClick={onReset}
            className="text-[11px] text-zinc-300 hover:text-white underline cursor-pointer"
          >
            Siap Scan Berikutnya
          </button>
        </div>
      </div>
    );
  }

  const member = scanResult.member || {};
  const membership = scanResult.membership || {};
  const fitness = member.fitnessProfile || null;
  const isSuccess = scanResult.status === 'SUCCESS';
  const isDuplicate = scanResult.status === 'DUPLICATE';
  const isExpired = scanResult.status === 'EXPIRED';
  const isUnpaid = scanResult.status === 'UNPAID';

  const theme = isSuccess
    ? {
        card: 'bg-emerald-950/30 border-emerald-500/55',
        divider: 'border-emerald-500/20',
        iconBox: 'bg-emerald-500/20 border-emerald-500/35 text-emerald-400',
        badge: 'bg-emerald-500/20 border-emerald-500/35 text-emerald-300',
        timeText: 'text-emerald-300',
        badgeLabel: 'BOLEH MASUK GYM • MEMBER MASIH AKTIF',
        headline: 'SILAKAN MASUK! MEMBER AKTIF',
        Icon: CheckCircle2
      }
    : isDuplicate
    ? {
        card: 'bg-sky-950/35 border-sky-500/50',
        divider: 'border-sky-500/20',
        iconBox: 'bg-sky-500/20 border-sky-500/35 text-sky-400',
        badge: 'bg-sky-500/20 border-sky-500/35 text-sky-300',
        timeText: 'text-sky-300',
        badgeLabel: 'BOLEH MASUK GYM • SUDAH ABSEN HARI INI',
        headline: 'MEMBER AKTIF — SUDAH SCAN HARI INI',
        Icon: UserCheck
      }
    : isExpired
    ? {
        card: 'bg-rose-950/40 border-rose-500/60',
        divider: 'border-rose-500/25',
        iconBox: 'bg-rose-500/20 border-rose-500/40 text-rose-400',
        badge: 'bg-rose-500/25 border-rose-500/40 text-rose-200',
        timeText: 'text-rose-300',
        badgeLabel: 'TIDAK BISA MASUK GYM • MASA AKTIF HABIS',
        headline: 'MEMBER SUDAH KADALUARSA — HARUS DIPERPANJANG!',
        Icon: AlertTriangle
      }
    : {
        card: 'bg-rose-950/35 border-rose-500/55',
        divider: 'border-rose-500/20',
        iconBox: 'bg-rose-500/20 border-rose-500/35 text-rose-400',
        badge: 'bg-rose-500/20 border-rose-500/35 text-rose-300',
        timeText: 'text-rose-300',
        badgeLabel: 'TIDAK BISA MASUK GYM • BELUM BAYAR PAKET',
        headline: 'MEMBER BELUM AKTIF — WAJIB PILIH PAKET DULU',
        Icon: XCircle
      };

  const StatusIcon = theme.Icon;
  const showAvatarImg = Boolean(member.avatarUrl) && !imgFailed;

  return (
    <div className={`rounded-2xl border-2 p-4 sm:p-5 space-y-4 animate-in zoom-in-95 duration-200 ${theme.card}`}>
      {/* Header Status Verifikasi */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b ${theme.divider}`}>
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${theme.iconBox}`}>
            <StatusIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded border ${theme.badge}`}>
                {theme.badgeLabel}
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-zinc-900/90 border border-white/10 text-zinc-300 inline-flex items-center gap-1">
                <Database className="w-2.5 h-2.5 text-amber-400" />
                {scanResult.databaseSource === 'mysql' ? 'MYSQL LIVE' : 'DATABASE SERVER'}
              </span>
            </div>
            <h4 className="text-base sm:text-lg font-black text-white mt-1 leading-tight">
              {theme.headline}
            </h4>
          </div>
        </div>
        <div className="sm:text-right shrink-0">
          <span className="text-[10px] text-zinc-400 block">Waktu Scan</span>
          <span className={`font-mono text-xs font-bold ${theme.timeText}`}>{scanResult.time}</span>
        </div>
      </div>

      {/* Blok 1: Profil Member Asli dari Database */}
      <div className="rounded-xl bg-zinc-950/75 border border-white/[0.08] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {showAvatarImg ? (
            <img
              src={member.avatarUrl}
              alt={member.name || 'Foto Member'}
              onError={() => setImgFailed(true)}
              className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400/40 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/25 to-amber-600/15 border border-amber-400/35 text-amber-300 font-black text-lg flex items-center justify-center shrink-0">
              {getInitials(member.name)}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h5 className="text-sm sm:text-base font-black text-white truncate">
                {member.name || 'Member Trisis Gym'}
              </h5>
              <span className="font-mono text-[11px] font-bold text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-md">
                {member.memberId}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
              {member.email && (
                <span className="inline-flex items-center gap-1 truncate">
                  <Mail className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span className="truncate">{member.email}</span>
                </span>
              )}
              {member.phone && member.phone !== '-' && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span>{member.phone}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06] shrink-0">
          <span className="text-[10px] uppercase tracking-wider text-zinc-400">Total Kehadiran</span>
          <span className="text-sm font-black text-white inline-flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            {member.totalCheckIns ?? 0}x Kunjungan
          </span>
        </div>
      </div>

      {/* Blok 2: STATUS & SISA WAKTU MEMBERSHIP (Highlight Utama Kasir) */}
      <div
        className={`rounded-xl p-4 border space-y-3 ${
          membership.isActive
            ? 'bg-emerald-950/45 border-emerald-500/35'
            : membership.isExpired
            ? 'bg-rose-950/45 border-rose-500/40'
            : 'bg-zinc-900/90 border-rose-500/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
              Status &amp; Sisa Waktu Membership
            </span>
            <p className="text-sm font-bold text-white mt-0.5">
              {membership.planName || 'Belum Ada Paket'}
            </p>
          </div>

          <div
            className={`px-3 py-1.5 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-1.5 border ${
              membership.isActive
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{membership.durationLabel || (membership.isActive ? 'Aktif' : 'Kadaluarsa')}</span>
          </div>
        </div>

        {/* Bar Visual Sisa Masa Aktif (saat Aktif) */}
        {membership.isActive && membership.daysRemaining !== null && (
          <div className="space-y-1">
            <div className="w-full h-2 rounded-full bg-zinc-900/90 overflow-hidden border border-white/[0.06]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  membership.daysRemaining <= 3
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                }`}
                style={{ width: `${Math.max(5, Math.min(100, membership.remainingPercent || 100))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-400" />
                Mulai: <strong className="text-white">{membership.startDate || '-'}</strong>
              </span>
              <span>
                Berlaku s/d: <strong className="text-emerald-300">{membership.endDate || '-'}</strong>
              </span>
            </div>
          </div>
        )}

        {/* Detail Tanggal Kadaluarsa */}
        {membership.isExpired && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-rose-500/20">
            <span className="text-zinc-300">
              Masa berlaku berakhir pada:{' '}
              <strong className="text-rose-300">{membership.endDate || '-'}</strong>
            </span>
            <span className="text-[11px] font-bold text-amber-300">Perlu Perpanjangan Paket</span>
          </div>
        )}

        {/* Info Duplikat Hari Ini */}
        {isDuplicate && (
          <div className="p-2.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-xs text-sky-200">
            {scanResult.message}
          </div>
        )}

        {/* Petunjuk Kasir saat Expired / Unpaid */}
        {(isExpired || isUnpaid) && scanResult.tip && (
          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 leading-relaxed">
            <strong>Petunjuk Kasir:</strong> {scanResult.tip}
          </div>
        )}
      </div>

      {/* Blok 3: Ringkasan Profil Kebugaran (jika member sudah melengkapi) */}
      {fitness && (
        <div className="rounded-xl bg-zinc-950/60 border border-white/[0.06] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
            <Dumbbell className="w-3.5 h-3.5 text-amber-400" />
            <span>{GOAL_LABELS[fitness.goal] || fitness.goal || 'Kebugaran Umum'}</span>
          </span>
          <div className="flex flex-wrap items-center gap-2 text-zinc-400">
            {fitness.weight && fitness.height && (
              <span>{fitness.weight} kg / {fitness.height} cm</span>
            )}
            {fitness.daysPerWeek && <span>• {fitness.daysPerWeek}x/minggu</span>}
            {fitness.experienceLevel && (
              <span>• {LEVEL_LABELS[fitness.experienceLevel] || fitness.experienceLevel}</span>
            )}
          </div>
        </div>
      )}

      {/* Footer Status Akses Masuk Gym + Tombol Reset */}
      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
        <span className={`flex items-center gap-1.5 font-bold ${isSuccess || isDuplicate ? 'text-emerald-300' : 'text-rose-300'}`}>
          {isSuccess || isDuplicate ? (
            <>
              <Unlock className="w-4 h-4 text-emerald-400" />
              <span>{isSuccess ? 'DIIZINKAN MASUK GYM (Presensi tercatat)' : 'DIIZINKAN MASUK GYM (Sudah absen hari ini)'}</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 text-rose-400" />
              <span>{isExpired ? 'TIDAK BISA MASUK GYM — Wajib Perpanjang Paket' : 'TIDAK BISA MASUK GYM — Belum Bayar Paket'}</span>
            </>
          )}
        </span>

        <button
          type="button"
          onClick={onReset}
          className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/10 text-[11px] font-semibold transition-colors cursor-pointer"
        >
          Siap Scan Berikutnya
        </button>
      </div>
    </div>
  );
}
