import React, { useState } from 'react';
import { CalendarClock, ChevronRight, Dumbbell, QrCode, Sparkles, UserCog } from 'lucide-react';
import { ScrollReveal, AnimatedCounter } from '../../components/Motion';
import { groupByDay } from '../../utils/activityGroups';
import { mergeActivities, progressByExercise } from '../../utils/workoutLog';
import { ProgressList, ProgressSheet, WorkoutSheet } from '../workouts/WorkoutSheets';

const FILTERS = [
  { id: 'ALL', label: 'Semua', types: null },
  { id: 'CHECK_IN', label: 'Presensi', types: ['CHECK_IN'] },
  { id: 'WORKOUT', label: 'Latihan', types: ['WORKOUT'] }
];

const ICONS = { CHECK_IN: QrCode, WORKOUT: Dumbbell, RECOMMENDATION: Sparkles, PROFILE_UPDATE: UserCog };

export default function ActivityView({ activities: records, workoutLogs, onRemoveWorkout, onOpenCheckIn }) {
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [openLog, setOpenLog] = useState(null);
  const [openProgress, setOpenProgress] = useState(null);
  const activities = mergeActivities(records, workoutLogs);
  const progress = progressByExercise(workoutLogs).filter((item) => item.points.length > 0);
  const { types } = FILTERS.find((filter) => filter.id === activeFilter);
  const days = groupByDay(types ? activities.filter((item) => types.includes(item.type)) : activities);
  const checkInCount = activities.filter((item) => item.type === 'CHECK_IN').length;

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 px-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Aktivitas</h1>
          <p className="text-sm text-zinc-300 mt-1">
            {checkInCount > 0 ? (
              <>
                Anda sudah hadir <strong className="text-white"><AnimatedCounter value={checkInCount} /> kali</strong> di gym.
              </>
            ) : (
              'Kehadiran Anda di gym akan tercatat di sini.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCheckIn}
          className="min-h-[44px] px-5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <QrCode className="w-4 h-4" aria-hidden="true" />
          <span>Tampilkan QR masuk</span>
        </button>
      </div>

      <div role="group" aria-label="Saring aktivitas" className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white/[0.06] sm:max-w-md">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeFilter === id}
            onClick={() => setActiveFilter(id)}
            className={`min-h-[44px] rounded-xl text-sm cursor-pointer transition-colors ${
              activeFilter === id ? 'bg-amber-400 text-neutral-950 font-bold' : 'text-zinc-300 hover:text-white font-semibold'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeFilter === 'WORKOUT' && progress.length > 0 && <ProgressList items={progress} onSelect={setOpenProgress} />}

      {days.length === 0 ? (
        <div className="px-1 py-10 text-center">
          <h2 className="text-base font-bold text-white">Belum ada catatan di sini</h2>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm mx-auto">
            {activeFilter === 'WORKOUT'
              ? 'Buka Beranda, lalu ketuk Mulai latihan untuk mencatat beban dan repetisi Anda.'
              : 'Tunjukkan QR Anda ke kamera kasir saat datang ke gym, nanti kehadirannya langsung tercatat.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6 lg:max-w-3xl">
          {days.map(({ day, items }, index) => (
            <ScrollReveal key={`${activeFilter}-${day}`} delay={Math.min(index * 60, 240)}>
              <section>
                <h2 className="text-sm font-semibold text-zinc-400 px-1 pb-2">{day}</h2>
                <ul className="card-luxury rounded-2xl divide-y divide-white/[0.07]">
                  {items.map((item, itemIndex) => {
                    const Icon = ICONS[item.type] || CalendarClock;
                    return (
                      <li key={item.id || itemIndex} className="p-4 sm:px-5 flex items-start gap-3.5">
                        <Icon
                          className={`w-5 h-5 mt-0.5 shrink-0 ${['CHECK_IN', 'WORKOUT'].includes(item.type) ? 'text-amber-400' : 'text-zinc-400'}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                            {item.time && <span className="text-xs text-zinc-400 whitespace-nowrap">{item.time}</span>}
                          </div>
                          <p className="text-sm text-zinc-400 mt-0.5">{item.description}</p>
                          {item.type === 'RECOMMENDATION' && item.methodBadge && (
                            <p className="text-xs text-zinc-400 mt-1">Metode: {item.methodBadge}</p>
                          )}
                          {item.type === 'WORKOUT' && (
                            <button
                              type="button"
                              onClick={() => setOpenLog(item.log)}
                              className="min-h-[44px] -mb-3 flex items-center gap-1 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                            >
                              <span>Lihat catatan</span>
                              <ChevronRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </ScrollReveal>
          ))}
        </div>
      )}

      {openProgress && <ProgressSheet progress={openProgress} onClose={() => setOpenProgress(null)} />}
      {openLog && <WorkoutSheet log={openLog} onRemove={onRemoveWorkout} onClose={() => setOpenLog(null)} />}
    </div>
  );
}
