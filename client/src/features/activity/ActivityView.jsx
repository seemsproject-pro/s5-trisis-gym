import React, { useState } from 'react';
import {
  CalendarClock,
  Sparkles,
  UserCog,
  PlusCircle,
  Inbox,
  QrCode,
  CheckCircle2
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { ScrollReveal, Tilt3DCard, AnimatedCounter } from '../../components/Motion';

export default function ActivityView({ activities, onOpenCheckIn }) {
  const [activeFilter, setActiveFilter] = useState('ALL'); // 'ALL' | 'CHECK_IN' | 'RECOMMENDATION'

  const filteredActivities = activities.filter((item) => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'CHECK_IN') return item.type === 'CHECK_IN';
    if (activeFilter === 'RECOMMENDATION') return item.type === 'RECOMMENDATION' || item.type === 'PROFILE_UPDATE';
    return true;
  });

  const checkInCount = activities.filter((i) => i.type === 'CHECK_IN').length;

  const getIcon = (type) => {
    switch (type) {
      case 'CHECK_IN':
        return <QrCode className="w-4 h-4 text-emerald-400" />;
      case 'RECOMMENDATION':
        return <Sparkles className="w-4 h-4 text-amber-400" />;
      case 'PROFILE_UPDATE':
        return <UserCog className="w-4 h-4 text-zinc-300" />;
      default:
        return <CalendarClock className="w-4 h-4 text-zinc-400" />;
    }
  };

  const getIconBg = (type) => {
    switch (type) {
      case 'CHECK_IN':
        return 'bg-emerald-500/15 border border-emerald-500/30';
      case 'RECOMMENDATION':
        return 'bg-amber-400/15 border border-amber-400/30';
      case 'PROFILE_UPDATE':
        return 'bg-zinc-800 border border-white/10';
      default:
        return 'bg-zinc-800 border border-white/10';
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* ============================================================== */}
      {/* FULL-BLEED CINEMATIC HERO BANNER — RIWAYAT AKTIVITAS & PRESENSI */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp">
        <section className="relative overflow-hidden rounded-3xl min-h-[205px] p-5 sm:p-6 md:p-8 flex flex-col justify-between border border-white/12 shadow-2xl">
          <div className="absolute inset-0 z-0 pointer-events-none select-none">
            <img
              src="/facilities/dumbbell-rack.jpg"
              alt="Area Latihan Trisis Gym"
              className="w-full h-full object-cover object-[center_35%] brightness-[0.48] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#07080C]/90 via-[#07080C]/65 to-[#07080C]/40" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-transparent to-transparent" />
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-200 self-start">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 status-dot-live" />
              <span className="truncate">Log Kehadiran & Aktivitas Database</span>
            </div>

            <button
              onClick={onOpenCheckIn}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 text-xs font-bold px-4 py-2.5 sm:py-2 rounded-full btn-gold-luxury flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>Tampilkan QR Masuk Gym</span>
            </button>
          </div>

          <div className="relative z-10 mt-5 sm:mt-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md">
                Riwayat Presensi & Aktivitas
              </h1>
              <p className="text-xs sm:text-sm text-zinc-200 max-w-xl">
                Tercatat <strong className="text-amber-400"><AnimatedCounter value={checkInCount} /> sesi kehadiran</strong> dan total <strong className="text-white"><AnimatedCounter value={activities.length} /> log aktivitas</strong> di akun Anda.
              </p>
            </div>

            {/* Floating Glass Filter Pills (Full-Width 3-Col Grid on Mobile) */}
            <div className="grid grid-cols-3 md:inline-flex items-center gap-1 p-1 bg-neutral-950/85 backdrop-blur-xl border border-white/15 rounded-2xl sm:rounded-full text-[11px] sm:text-xs font-semibold w-full md:w-auto shrink-0">
              {[
                { id: 'ALL', label: 'Semua', shortLabel: 'Semua' },
                { id: 'CHECK_IN', label: 'Presensi Gym', shortLabel: 'Presensi' },
                { id: 'RECOMMENDATION', label: 'Program & Profil', shortLabel: 'Program' }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setActiveFilter(f.id)}
                  className={`min-h-[38px] sm:min-h-0 px-2 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full whitespace-nowrap transition-all cursor-pointer text-center ${
                    activeFilter === f.id
                      ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{f.shortLabel}</span>
                  <span className="hidden sm:inline">{f.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Activity Timeline Bento Cards */}
      {filteredActivities.length === 0 ? (
        <ScrollReveal animation="animate__fadeInUp" delay={80}>
          <div className="card-luxury rounded-3xl p-10 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-400">
              <Inbox className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Belum Ada Aktivitas pada Kategori Ini</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Tunjukkan QR member Anda ke kamera kasir saat tiba di Trisis Gym untuk mencatat kehadiran.
              </p>
            </div>
            <button
              onClick={onOpenCheckIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full btn-gold-luxury font-bold text-xs cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Tampilkan QR Masuk Gym</span>
            </button>
          </div>
        </ScrollReveal>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredActivities.map((act, idx) => (
            <ScrollReveal key={act.id || idx} animation="animate__fadeInUp" delay={Math.min(idx * 60, 300)}>
              <Tilt3DCard
                intensity={5}
                scale={1.01}
                className="card-luxury-interactive rounded-3xl p-5 flex items-start gap-4 h-full"
              >
                <div className={`p-3 rounded-2xl ${getIconBg(act.type)} shrink-0 mt-0.5`}>
                  {getIcon(act.type)}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-white truncate">{act.title}</h4>
                    <StatusBadge status={act.methodBadge || 'RESMI'} size="xs" />
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {act.description}
                  </p>
                  <div className="pt-1 flex items-center gap-1.5 text-[11px] text-zinc-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{act.timestamp}</span>
                  </div>
                </div>
              </Tilt3DCard>
            </ScrollReveal>
          ))}
        </div>
      )}
    </div>
  );
}
