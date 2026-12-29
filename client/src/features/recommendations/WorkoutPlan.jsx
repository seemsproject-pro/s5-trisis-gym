import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { getExerciseDetails } from '../../services/exerciseDatabase';
import { summarizeWeek, pickWorkoutSession, wibDateKey } from '../../utils/weeklyProgress';
import { findSession } from '../../utils/workoutLog';
import { photosForSchedule } from '../../utils/workoutPhotos';

const SPLIT_SUMMARY = {
  'Full Body': 'Semua otot besar dilatih di setiap sesi.',
  'Upper / Lower': 'Tubuh bagian atas dan bawah dilatih bergantian.',
  'Push / Pull / Legs': 'Latihan dibagi jadi gerakan dorong, tarik, dan kaki.'
};

export default function WorkoutPlan({ workoutSplit, week, workoutLogs, onStartWorkout, onNavigateTab, onOpenLab, onSelectExercise }) {
  const schedule = Array.isArray(workoutSplit.schedule) ? workoutSplit.schedule : workoutSplit.schedule?.days || [];
  const session = pickWorkoutSession(schedule, week || summarizeWeek([]));
  const todayIndex = session && !session.completed ? session.number - 1 : -1;
  const [openIndex, setOpenIndex] = useState(todayIndex);
  const photos = photosForSchedule(schedule);
  const restDays = workoutSplit.scheduleDetails?.restDaysOutsideGym ?? Math.max(1, 7 - schedule.length);

  return (
    <section className="space-y-5 animate-fade-up">
      <div className="px-1 space-y-1.5">
        <h2 className="text-xl font-extrabold text-white">{workoutSplit.recommendedSplit}</h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          {SPLIT_SUMMARY[workoutSplit.recommendedSplit]} {schedule.length} hari latihan, {restDays} hari istirahat per minggu.
        </p>
        <button
          type="button"
          onClick={() => onNavigateTab('profile')}
          className="min-h-[44px] -my-1.5 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
        >
          Ubah target latihan
        </button>
      </div>

      <ol className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {schedule.map((plan, index) => {
          const isOpen = openIndex === index;
          const exercises = plan.exercises || [];
          return (
            <li key={plan.day || index} className="card-luxury rounded-2xl overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
                className="relative w-full min-h-[156px] p-5 flex items-end justify-between gap-3 text-left cursor-pointer"
              >
                <img src={photos[index].src} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover object-[center_30%]" />
                <span className="absolute inset-0 bg-gradient-to-t from-[#0D0F17] via-[#0D0F17]/65 to-[#0D0F17]/10" />
                <span className="relative min-w-0">
                  <span className="block text-sm font-semibold text-amber-300">
                    Sesi {index + 1}{index === todayIndex ? ' • Hari ini' : ''}
                  </span>
                  <span className="block text-lg font-extrabold text-white leading-tight mt-0.5">{plan.name || plan.focus}</span>
                  <span className="block text-sm text-zinc-200 mt-1">
                    {exercises.length} gerakan{plan.targetDurationMin ? ` • sekitar ${plan.targetDurationMin} menit` : ''}
                  </span>
                </span>
                <ChevronDown className={`relative w-5 h-5 text-white shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              {isOpen && (
                <>
                  <ul className="px-5 py-1 divide-y divide-white/[0.07]">
                  {exercises.map((name) => {
                    const info = getExerciseDetails(name);
                    return (
                      <li key={name}>
                        <button
                          type="button"
                          onClick={() => onSelectExercise(name)}
                          className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left cursor-pointer group"
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-white group-hover:text-amber-300">{name}</span>
                            <span className="block text-xs text-zinc-400 mt-0.5">{info.setsReps} • jeda {info.restTime}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="px-5 pt-2 pb-5">
                  <button type="button" onClick={() => onStartWorkout(plan)} className="w-full min-h-[48px] rounded-xl btn-gold-luxury text-sm cursor-pointer">
                    {findSession(workoutLogs, { date: wibDateKey(), sessionName: plan.name || plan.focus }) ? 'Lanjutkan catatan latihan' : 'Mulai latihan'}
                  </button>
                </div>
                </>
              )}
            </li>
          );
        })}
      </ol>

      <p className="px-1 text-xs text-zinc-400 leading-relaxed">
        Disusun model rekomendasi dari profil Anda. Konsultasikan dengan pelatih bila punya cedera atau kondisi khusus.{' '}
        <button type="button" onClick={onOpenLab} className="font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
          Lihat cara kerjanya
        </button>
      </p>
    </section>
  );
}
