import React, { useState } from 'react';
import { X } from 'lucide-react';
import { describeChange, describeWorkout, formatDate, formatSet, formatValue } from '../../utils/workoutLog';
import ExerciseSets from './ExerciseSets';
import ProgressChart from './ProgressChart';

function Sheet({ title, subtitle, onClose, children }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-sheet-title"
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/80 animate-in fade-in duration-200"
    >
      <div className="w-full sm:max-w-md card-luxury rounded-t-3xl sm:rounded-2xl overflow-hidden max-h-(--sheet-max-h) flex flex-col animate-scale-in">
        <div className="flex items-start justify-between gap-3 pl-5 pr-2 pt-4 shrink-0">
          <div className="min-w-0 pt-1">
            <h2 id="workout-sheet-title" className="text-lg font-bold text-white leading-tight">{title}</h2>
            <p className="text-sm text-zinc-400 mt-1">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-11 h-11 shrink-0 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="px-5 modal-sheet-safe overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ProgressSheet({ progress, onClose }) {
  const { name, measure, points } = progress;
  return (
    <Sheet title={name} subtitle={describeChange(progress)} onClose={onClose}>
      {points.length > 1 ? (
        <ProgressChart points={points} measure={measure} label={`Hasil terbaik ${name} tiap latihan`} />
      ) : (
        <p className="py-5 text-sm text-zinc-300">Grafiknya muncul setelah gerakan ini dicatat dua kali.</p>
      )}
      <table className="w-full mt-2 text-sm">
        <thead>
          <tr className="text-left text-zinc-400">
            <th scope="col" className="py-2 font-medium">Tanggal</th>
            <th scope="col" className="py-2 font-medium text-right">Set terbaik</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
          {[...points].reverse().map(({ date, best }, index) => (
            <tr key={`${date}-${index}`}>
              <td className="py-2.5 text-zinc-300">{formatDate(date)}</td>
              <td className="py-2.5 text-right font-semibold text-white">{formatSet(best)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}

export function WorkoutSheet({ log, onRemove, onClose }) {
  const [step, setStep] = useState('idle');
  const remove = async () => {
    setStep('removing');
    try {
      await onRemove(log.id);
      onClose();
    } catch {
      setStep('failed');
    }
  };

  return (
    <Sheet title={log.sessionName} subtitle={`${formatDate(log.date)} • ${describeWorkout(log.exercises)}`} onClose={onClose}>
      <div className="-mt-3"><ExerciseSets exercises={log.exercises} /></div>
      {step === 'idle' ? (
        <button type="button" onClick={() => setStep('asking')} className="min-h-[44px] text-sm font-semibold text-rose-300 hover:text-rose-200 cursor-pointer">
          Hapus catatan ini
        </button>
      ) : (
        <div className="pt-2">
          <p role="alert" className="text-sm text-zinc-200">
            {step === 'failed' ? 'Gagal menghapus. Cek koneksi internet, lalu coba lagi.' : 'Hapus catatan ini? Tidak bisa dikembalikan.'}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setStep('idle')} className="min-h-[46px] rounded-xl bg-white/[0.07] hover:bg-white/[0.11] text-sm font-semibold text-white cursor-pointer">Batal</button>
            <button type="button" disabled={step === 'removing'} onClick={remove} className="min-h-[46px] rounded-xl bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-sm font-semibold text-white cursor-pointer">
              {step === 'removing' ? 'Menghapus...' : 'Hapus'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function ProgressList({ items, onSelect }) {
  return (
    <section className="lg:max-w-3xl">
      <h2 className="text-lg font-bold text-white px-1">Perkembangan</h2>
      <ul className="mt-3 card-luxury rounded-2xl divide-y divide-white/[0.07]">
        {items.map((item) => (
          <li key={item.name}>
            <button type="button" onClick={() => onSelect(item)} className="w-full min-h-[64px] p-4 sm:px-5 flex items-center justify-between gap-4 text-left cursor-pointer group">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white group-hover:text-amber-300">{item.name}</span>
                <span className="block text-sm text-zinc-400 mt-0.5">{describeChange(item)}</span>
              </span>
              <span className="text-base font-extrabold text-white shrink-0">{formatValue(item.points.at(-1).value, item.measure)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
