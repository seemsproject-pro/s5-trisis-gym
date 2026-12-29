import React from 'react';
import { ArrowRight } from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import NotificationSettingsCard from './NotificationSettingsCard';
import {
  GOAL_LABELS,
  EXPERIENCE_LABELS,
  WORKOUT_TYPE_LABELS,
  GENDER_LABELS,
  buildGeneralForm,
  buildFitnessForm,
  getInitials,
  computeSystemPhysiology
} from './profileHelpers';

const EMPTY = 'Belum diisi';

const formatNumber = (value) => Number(value).toLocaleString('id-ID', { maximumFractionDigits: 1 });

function Section({ title, badge, actionLabel, onAction, children }) {
  return (
    <section className="card-luxury rounded-2xl px-5 pt-3 pb-2 sm:px-6">
      <div className="flex items-center justify-between gap-3 min-h-[44px]">
        <h2 className="text-base font-bold text-white whitespace-nowrap">{title}</h2>
        {badge}
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            aria-label={`${actionLabel} ${title.toLowerCase()}`}
            className="min-h-[44px] pl-4 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Rows({ items }) {
  return (
    <dl className="divide-y divide-white/[0.07]">
      {items.map(([label, value]) => (
        <div key={label} className="py-3 flex items-start justify-between gap-4 text-sm">
          <dt className="text-zinc-400 shrink-0">{label}</dt>
          <dd className={`min-w-0 text-right break-words ${value ? 'font-semibold text-white' : 'text-zinc-400'}`}>
            {value || EMPTY}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function ProfileView({
  user,
  profile,
  gymSettings,
  onOpenEditProfile,
  onOpenCard,
  onOpenPayment,
  onEnablePush,
  onLogout
}) {
  const needsCompletion = user?.role === 'member' && user?.profileCompleted === false;
  const isPaid = Boolean(user?.hasPaid || (user?.status === 'Aktif' && user?.planId));
  const isExpired = user?.status === 'Kadaluarsa';

  const general = buildGeneralForm(profile, user);
  const fitness = buildFitnessForm(profile);
  const sys = computeSystemPhysiology(fitness);
  // Server mengirim angka bawaan untuk member baru; jangan tampilkan sebagai data mereka.
  const isFilled = profile?.fitnessFilled ?? !needsCompletion;
  const filled = (value) => (isFilled ? value : null);

  const displayName = general.name || 'Member Trisis Gym';

  const openPlan = () =>
    onOpenPayment({
      id: user?.planId || 'bulanan',
      name: isPaid ? user?.planName : undefined
    });

  const bodyRows = [
    ['Usia', filled(`${fitness.age} tahun`)],
    ['Jenis kelamin', filled(GENDER_LABELS[fitness.gender])],
    ['Tinggi badan', filled(`${formatNumber(fitness.height)} cm`)],
    ['Berat badan', filled(`${formatNumber(fitness.weight)} kg`)]
  ];
  if (isFilled && gymSettings?.showProfileBmiCard !== false) {
    bodyRows.push(
      ['BMI', <>{formatNumber(sys.bmiVal)} ({sys.bmiCategory})</>],
      ['Rentang berat normal', `${formatNumber(sys.minNormalKg)}–${formatNumber(sys.maxNormalKg)} kg`],
      ['Lemak tubuh', fitness.fatPercentage ? `${formatNumber(fitness.fatPercentage)}%` : `sekitar ${formatNumber(sys.estFat)}%`],
      ['Air minum per hari', fitness.waterIntake ? `${formatNumber(fitness.waterIntake)} liter` : `sekitar ${formatNumber(sys.estWater)} liter`],
      ['Detak jantung istirahat', `${Math.round(Number(fitness.restingBpm))} per menit`]
    );
  }
  bodyRows.push(['Catatan cedera', filled(fitness.medicalNotes || 'Tidak ada')]);

  return (
    <div className="space-y-6 pb-10">
      <header className="px-1 pt-1 flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
          {general.avatarUrl ? (
            <img src={general.avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-xl font-extrabold text-amber-400" aria-hidden="true">{getInitials(displayName)}</span>
          )}
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight break-words">{displayName}</h1>
          <p className="text-sm text-zinc-400 mt-0.5 break-words">{general.email}</p>
        </div>
      </header>

      {needsCompletion ? (
        <button
          type="button"
          onClick={() => onOpenEditProfile?.('general')}
          className="w-full min-h-[44px] rounded-2xl bg-amber-400/10 border border-amber-400/35 p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <span>
            <span className="block text-sm font-bold text-amber-300">Lengkapi profil Anda</span>
            <span className="block text-xs text-zinc-300 mt-0.5 leading-relaxed">Isi nomor WhatsApp dan data tubuh supaya rekomendasinya sesuai.</span>
          </span>
          <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
        </button>
      ) : (
        gymSettings?.profileCoachNote && (
          <p className="px-1 text-sm text-zinc-300 leading-relaxed">{gymSettings.profileCoachNote}</p>
        )
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <Section
            title="Paket membership"
            badge={<StatusBadge status={isPaid ? 'AKTIF' : isExpired ? 'KADALUARSA' : 'MENUNGGU BAYAR'} size="xs" />}
          >
            <Rows
              items={[
                ['Paket', user?.planName || 'Belum ada'],
                [isExpired ? 'Berakhir' : 'Berlaku sampai', user?.validUntil || '-'],
                ['ID member', user?.memberId || '-'],
                ['Bergabung sejak', user?.joinedDate || '-']
              ]}
            />
            <div className="flex divide-x divide-white/10 border-t border-white/[0.07]">
              {onOpenCard && (
                <button type="button" onClick={onOpenCard} className="flex-1 min-h-[52px] text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer">
                  Lihat kartu
                </button>
              )}
              {onOpenPayment && (
                <button type="button" onClick={openPlan} className="flex-1 min-h-[52px] text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
                  {isPaid ? 'Perpanjang paket' : 'Pilih paket'}
                </button>
              )}
            </div>
          </Section>

          <Section title="Data diri" actionLabel="Ubah" onAction={() => onOpenEditProfile?.('general')}>
            <Rows
              items={[
                ['WhatsApp', general.phone],
                ['Kontak darurat', general.emergencyContact],
                ['Alamat', general.address]
              ]}
            />
          </Section>
        </div>

        <div className="space-y-6 min-w-0">
          <Section title="Target latihan" actionLabel="Ubah" onAction={() => onOpenEditProfile?.('fitness')}>
            <Rows
              items={[
                ['Tujuan', filled(GOAL_LABELS[fitness.fitnessGoal]?.replace(/\s*\(.*\)$/, ''))],
                ['Pengalaman', filled(EXPERIENCE_LABELS[fitness.experienceLevel])],
                ['Jadwal', filled(`${fitness.daysPerWeek} hari per minggu`)],
                ['Jenis latihan', filled(WORKOUT_TYPE_LABELS[fitness.workoutType])]
              ]}
            />
          </Section>

          <Section title="Data tubuh" actionLabel="Ubah" onAction={() => onOpenEditProfile?.('fitness')}>
            <p className="pb-2 text-xs text-zinc-400 leading-relaxed">Dipakai untuk menyusun latihan dan kebutuhan nutrisi Anda.</p>
            <Rows items={bodyRows} />
          </Section>
        </div>
      </div>

      {onEnablePush && <NotificationSettingsCard onEnablePush={onEnablePush} />}

      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] text-sm font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
        >
          Keluar dari akun
        </button>
      )}
    </div>
  );
}
