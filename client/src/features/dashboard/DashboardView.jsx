import React from 'react';
import { ArrowRight, Check, ChevronRight, Megaphone, QrCode } from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { calculateWorkoutSplit } from '../../services/randomForestClient';
import { summarizeWeek, pickWorkoutSession, wibDateKey } from '../../utils/weeklyProgress';
import { findSession } from '../../utils/workoutLog';
import { photosForSchedule, REST_DAY_PHOTO } from '../../utils/workoutPhotos';
import { ScrollReveal, AnimatedCounter } from '../../components/Motion';

const DAY_LABELS = [
  ['S', 'Senin'],
  ['S', 'Selasa'],
  ['R', 'Rabu'],
  ['K', 'Kamis'],
  ['J', 'Jumat'],
  ['S', 'Sabtu'],
  ['M', 'Minggu']
];

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export default function DashboardView({
  user,
  profile,
  stats,
  workoutLogs,
  onStartWorkout,
  onOpenCheckIn,
  onOpenCard,
  onNavigateTab,
  onOpenEditProfile,
  onOpenPayment
}) {
  const settings = stats?.gymSettings || {};
  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));
  const isExpired = user?.status === 'Kadaluarsa';
  const hasMemberQr = Boolean(isPaid || user?.planId || isExpired);

  const pricePerVisit = Number(settings.pricePerVisit ?? 25000);
  const priceMonthly = Number(settings.priceMonthly ?? 100000);
  const priceAnnual = Number(settings.priceAnnual ?? 1200000);

  const targetDays = Number(profile?.daysPerWeek) || 4;
  const week = stats?.week || summarizeWeek([]);
  const schedule = calculateWorkoutSplit(profile)?.schedule || [];
  const session = pickWorkoutSession(schedule, week);
  const workoutPhoto = !session || session.completed ? REST_DAY_PHOTO : photosForSchedule(schedule)[session.number - 1].src;
  const exercises = session?.plan?.exercises || [];
  const isWorkoutStarted = Boolean(session && findSession(workoutLogs, { date: wibDateKey(), sessionName: session.plan.name || session.plan.focus }));

  const isOpen = settings.isOpen !== false;
  const gymStatus = [
    isOpen ? `Gym buka ${settings.openingHours || ''}`.trim() : 'Gym tutup sementara',
    isOpen && settings.maxCapacity ? `${settings.currentOccupancy ?? 0} dari ${settings.maxCapacity} orang` : null
  ].filter(Boolean).join(' • ');

  const showCard = settings.showMemberDigitalPass !== false;
  const showWorkout = settings.showMemberWorkoutPreview !== false && Boolean(session);
  const showWeek = settings.showMemberActivityRing !== false;

  const openRenewal = () => onOpenPayment({
    id: user?.planId || 'bulanan',
    name: user?.planName && user?.planId ? user.planName : (settings.planMonthlyName || 'Paket Bulanan (Monthly Pass)'),
    numericPrice: user?.planId === 'tahunan' ? priceAnnual : user?.planId === 'per_visit' ? pricePerVisit : priceMonthly
  });

  return (
    <div className="space-y-6 pb-10">
      <header className="space-y-1.5 px-1 pt-1">
        <p className="text-sm text-zinc-300">{getTimeGreeting()},</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight break-words">{user?.name || 'Member'}</h1>
        <p className="text-xs text-zinc-400 leading-relaxed">{gymStatus}</p>
      </header>

      {settings.announcementActive && settings.announcementText && (
        <p className="flex items-start gap-2.5 px-1 text-sm text-zinc-200 leading-relaxed">
          <Megaphone className="w-4 h-4 mt-0.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>{settings.announcementText}</span>
        </p>
      )}

      {user?.role === 'member' && user?.profileCompleted === false && (
        <button
          type="button"
          onClick={() => (onOpenEditProfile ? onOpenEditProfile('general') : onNavigateTab?.('profile'))}
          className="w-full min-h-[44px] rounded-2xl bg-amber-400/10 border border-amber-400/35 p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <span>
            <span className="block text-sm font-bold text-amber-300">Lengkapi profil Anda</span>
            <span className="block text-xs text-zinc-300 mt-0.5 leading-relaxed">Supaya rekomendasi latihan dan nutrisinya sesuai.</span>
          </span>
          <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
        </button>
      )}

      {!isPaid && (
        <section id="dashboard-choose-plan" className="space-y-3 scroll-mt-24">
          <div className="px-1">
            <h2 className="text-lg font-bold text-white">{isExpired ? 'Paket Anda sudah berakhir' : 'Pilih paket membership'}</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isExpired ? 'Pilih paket untuk bisa masuk gym lagi.' : 'Kartu member dan QR masuk aktif setelah pembayaran.'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { id: 'per_visit', name: settings.planPerVisitName || 'Per-Visit (Harian)', price: pricePerVisit, durationStr: '1 hari kunjungan', desc: settings.planPerVisitDesc || 'Akses penuh seluruh alat beban & kardio seharian.' },
              { id: 'bulanan', name: settings.planMonthlyName || 'Paket Bulanan (Monthly)', price: priceMonthly, durationStr: '30 hari penuh', desc: settings.planMonthlyDesc || 'Akses tak terbatas 30 hari + kartu QR & program latihan.', popular: true },
              { id: 'tahunan', name: settings.planAnnualName || 'Paket Tahunan (Annual)', price: priceAnnual, durationStr: '365 hari (1 tahun)', desc: settings.planAnnualDesc || 'Akses 1 tahun penuh + prioritas loker & sesi trainer.' }
            ].map(({ popular, ...item }) => {
              const priceStr = `Rp ${item.price.toLocaleString('id-ID')}`;
              return (
                <div key={item.id} className={`card-luxury rounded-2xl p-5 flex flex-col justify-between gap-4 ${popular ? 'border-amber-400/50' : ''}`}>
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.name}</h3>
                    <p className="mt-1.5">
                      <strong className="text-xl font-extrabold text-amber-400">{priceStr}</strong>
                      <span className="text-xs text-zinc-400"> / {item.durationStr}</span>
                    </p>
                    <p className="text-xs text-zinc-300 mt-2 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPayment({ ...item, numericPrice: item.price, priceStr, popular })}
                    className={`w-full min-h-[44px] rounded-xl font-bold text-sm cursor-pointer ${popular ? 'btn-gold-luxury' : 'bg-zinc-800 hover:bg-zinc-700 text-white'}`}
                  >
                    Pilih paket ini
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className={`grid grid-cols-1 gap-6 items-start ${showWorkout ? 'lg:grid-cols-12 lg:grid-rows-[auto_1fr]' : ''}`}>
        {hasMemberQr && (
          <section
            aria-label="Paket dan QR masuk"
            className={`card-luxury rounded-2xl p-5 sm:p-6 space-y-5 ${showWorkout ? 'lg:col-span-5 lg:col-start-8 lg:row-start-1' : ''}`}
          >
            {showCard && (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white leading-snug">{user?.planName || 'Paket membership'}</h2>
                  {user?.validUntil && (
                    <p className="text-sm text-zinc-300 mt-1">
                      {isPaid ? 'Berlaku sampai' : 'Berakhir'} <span className="text-amber-300 font-semibold">{user.validUntil}</span>
                    </p>
                  )}
                </div>
                <StatusBadge status={isPaid ? 'AKTIF' : isExpired ? 'KADALUARSA' : 'MENUNGGU BAYAR'} size="xs" />
              </div>
            )}

            <button
              type="button"
              onClick={onOpenCheckIn}
              className="w-full min-h-[52px] rounded-2xl btn-gold-luxury text-sm flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <QrCode className="w-5 h-5" aria-hidden="true" />
              <span>Tampilkan QR Masuk Gym</span>
            </button>

            {showCard && (
              <div className="grid grid-cols-2 divide-x divide-white/10 -my-2">
                <button type="button" onClick={onOpenCard} className="min-h-[44px] text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer">
                  Lihat kartu
                </button>
                <button type="button" onClick={openRenewal} className="min-h-[44px] text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
                  Perpanjang paket
                </button>
              </div>
            )}
          </section>
        )}

        {showWorkout && (
          <ScrollReveal animation="animate__fadeInUp" className="lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:row-span-2">
            <section className="card-luxury rounded-2xl overflow-hidden">
              <div className="relative min-h-[190px] sm:min-h-[230px] flex items-end p-5 sm:p-6">
                <img
                  src={workoutPhoto}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover object-[center_30%]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F17] via-[#0D0F17]/70 to-[#0D0F17]/15" />
                <div className="relative space-y-1">
                  <p className="text-sm font-semibold text-amber-300">
                    {session.completed ? 'Target minggu ini tercapai' : 'Latihan hari ini'}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
                    {session.completed ? 'Waktunya istirahat' : session.plan.name || session.plan.focus}
                  </h2>
                  <p className="text-sm text-zinc-200">
                    {session.completed
                      ? 'Program baru dimulai lagi hari Senin.'
                      : [
                          `Sesi ${session.number}`,
                          `${exercises.length} gerakan`,
                          session.plan.targetDurationMin ? `sekitar ${session.plan.targetDurationMin} menit` : null
                        ].filter(Boolean).join(' • ')}
                  </p>
                </div>
              </div>

              <div className="px-5 sm:px-6 pb-5 sm:pb-6">
                {!session.completed && (
                  <ol className="divide-y divide-white/[0.07]">
                    {exercises.map((exercise, index) => (
                      <li key={exercise} className="py-3 flex gap-3 text-sm text-zinc-200 leading-snug">
                        <span className="w-5 shrink-0 text-zinc-500 tabular-nums">{index + 1}</span>
                        <span>{exercise}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {!session.completed && <p className="pt-2 text-xs text-zinc-400">Disusun model rekomendasi dari profil Anda.</p>}
                {!session.completed && (
                  <button
                    type="button"
                    onClick={() => onStartWorkout(session.plan)}
                    className="mt-4 w-full min-h-[50px] rounded-xl btn-gold-luxury text-sm cursor-pointer"
                  >
                    {isWorkoutStarted ? 'Lanjutkan catatan latihan' : 'Mulai latihan'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigateTab('recommendations')}
                  className="mt-2 w-full min-h-[44px] rounded-xl hover:bg-white/[0.06] text-sm font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Lihat program lengkap</span>
                  <ChevronRight className="w-4 h-4 text-amber-400" aria-hidden="true" />
                </button>
              </div>
            </section>
          </ScrollReveal>
        )}

        {showWeek && (
          <section className={`px-1 lg:px-6 space-y-4 ${showWorkout ? 'lg:col-span-5 lg:col-start-8' : ''}`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-bold text-white">Minggu ini</h2>
              <p className="text-sm text-zinc-300">
                <strong className="text-white"><AnimatedCounter value={week.count} duration={700} /></strong> dari {targetDays} sesi
              </p>
            </div>
            <ol className="grid grid-cols-7 gap-1.5">
              {DAY_LABELS.map(([label, name], index) => {
                const attended = week.days[index];
                const isToday = index === week.todayIndex;
                return (
                  <li
                    key={name}
                    aria-label={`${name}${isToday ? ', hari ini' : ''}: ${attended ? 'hadir' : 'belum hadir'}`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span
                      style={attended ? { animationDelay: `${180 + index * 70}ms` } : undefined}
                      className={`w-9 h-9 rounded-full flex items-center justify-center ${
                        attended
                          ? 'tick-pop bg-amber-400 text-neutral-950'
                          : isToday
                            ? 'border-2 border-amber-400/70'
                            : 'bg-white/[0.06]'
                      }`}
                    >
                      {attended && <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" />}
                    </span>
                    <span className={`text-xs ${isToday ? 'text-white font-bold' : 'text-zinc-400'}`}>{label}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
