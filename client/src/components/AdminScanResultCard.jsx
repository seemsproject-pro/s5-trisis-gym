import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, UserCheck, QrCode } from 'lucide-react';

const GOAL_LABELS = {
  muscle_building: 'Bentuk otot',
  fat_loss: 'Turunkan lemak',
  maintenance: 'Jaga kebugaran',
  general_fitness: 'Kebugaran umum'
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

function ResultHeader({ Icon, tone, title, time }) {
  return (
    <div role="status" className={`flex items-center gap-3 px-5 py-4 ${tone}`}>
      <Icon className="w-7 h-7 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-lg font-bold leading-tight">{title}</p>
        {time && <p className="text-sm mt-0.5">{time}</p>}
      </div>
    </div>
  );
}

function NextScanButton({ onReset }) {
  return (
    <button
      type="button"
      onClick={onReset}
      className="w-full min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.11] text-sm font-semibold text-white cursor-pointer"
    >
      Scan berikutnya
    </button>
  );
}

export default function AdminScanResultCard({ scanResult, onReset }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!scanResult) {
    return (
      <div className="rounded-2xl bg-zinc-900/50 border border-white/[0.07] p-7 text-center space-y-3">
        <QrCode className="w-8 h-8 mx-auto text-zinc-500" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-base font-bold text-white">Siap scan</p>
          <p className="text-sm text-zinc-400">Data member dan masa aktif paketnya muncul di sini.</p>
        </div>
      </div>
    );
  }

  if (scanResult.status === 'NOT_FOUND' || scanResult.status === 'SERVER_ERROR') {
    return (
      <div className="rounded-2xl border border-rose-500/50 overflow-hidden animate-in fade-in duration-200">
        <ResultHeader Icon={XCircle} tone="bg-rose-900 text-white" title={scanResult.title || 'QR tidak dikenali'} time={scanResult.time} />
        <div className="p-5 space-y-4 bg-zinc-950/60">
          <p className="text-sm text-zinc-200 leading-relaxed">{scanResult.message}</p>
          {scanResult.scannedCode && (
            <p className="text-sm text-zinc-400 break-all">
              Kode terbaca: <span className="text-zinc-100">{scanResult.scannedCode}</span>
            </p>
          )}
          <NextScanButton onReset={onReset} />
        </div>
      </div>
    );
  }

  const member = scanResult.member || {};
  const membership = scanResult.membership || {};
  const fitness = member.fitnessProfile || null;
  const isExpired = scanResult.status === 'EXPIRED';
  const isUnpaid = scanResult.status === 'UNPAID';

  const result =
    scanResult.status === 'SUCCESS'
      ? { border: 'border-emerald-500/50', tone: 'bg-emerald-800 text-white', title: 'Silakan masuk', Icon: CheckCircle2 }
      : scanResult.status === 'DUPLICATE'
      ? { border: 'border-sky-500/50', tone: 'bg-sky-800 text-white', title: 'Boleh masuk, sudah absen hari ini', Icon: UserCheck }
      : isExpired
      ? { border: 'border-rose-500/50', tone: 'bg-rose-900 text-white', title: 'Tidak bisa masuk, paket sudah berakhir', Icon: AlertTriangle }
      : { border: 'border-rose-500/50', tone: 'bg-rose-900 text-white', title: 'Tidak bisa masuk, belum bayar paket', Icon: XCircle };

  const rows = [
    ['Paket', membership.planName || 'Belum ada paket'],
    membership.durationLabel && ['Masa aktif', membership.durationLabel],
    membership.endDate && [isExpired ? 'Berakhir' : 'Berlaku sampai', membership.endDate],
    ['Total hadir', `${member.totalCheckIns ?? 0} kali`],
    member.phone && member.phone !== '-' && ['WhatsApp', member.phone],
    fitness && ['Target', GOAL_LABELS[fitness.goal] || fitness.goal || 'Kebugaran umum'],
    fitness?.experienceLevel && ['Level', LEVEL_LABELS[fitness.experienceLevel] || fitness.experienceLevel]
  ].filter(Boolean);

  return (
    <div className={`rounded-2xl border overflow-hidden animate-in fade-in duration-200 ${result.border}`}>
      <ResultHeader Icon={result.Icon} tone={result.tone} title={result.title} time={scanResult.time} />

      <div className="p-5 bg-zinc-950/60">
        <div className="flex items-center gap-4">
          {member.avatarUrl && !imgFailed ? (
            <img
              src={member.avatarUrl}
              alt=""
              onError={() => setImgFailed(true)}
              className="w-14 h-14 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-white/[0.08] text-amber-400 font-bold text-lg flex items-center justify-center shrink-0">
              {getInitials(member.name)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-lg font-bold text-white leading-tight break-words">{member.name || 'Member Trisis Gym'}</p>
            <p className="text-sm text-zinc-400 mt-0.5">{member.memberId}</p>
          </div>
        </div>

        {(isExpired || isUnpaid) && scanResult.tip && (
          <p className="mt-4 text-sm text-amber-300 leading-relaxed">{scanResult.tip}</p>
        )}

        <dl className="mt-4 divide-y divide-white/[0.07] border-t border-white/[0.07]">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <dt className="text-zinc-400 shrink-0">{label}</dt>
              <dd className="font-semibold text-white text-right">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4">
          <NextScanButton onReset={onReset} />
        </div>
      </div>
    </div>
  );
}
