import React from 'react';
import { Check } from 'lucide-react';

export default function CheckInSuccess({ time, onClose }) {
  return (
    <div role="status" className="py-4 text-center space-y-5">
      <div className="w-20 h-20 mx-auto rounded-full bg-emerald-500/15 border-2 border-emerald-400 text-emerald-300 flex items-center justify-center animate-scale-in">
        <Check className="w-10 h-10" strokeWidth={3} aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-lg font-extrabold text-white">Check-in Berhasil</h3>
        <p className="text-sm text-zinc-300">
          Tercatat pukul <strong className="text-emerald-300">{time}</strong>. Selamat latihan!
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-[48px] rounded-2xl btn-gold-luxury text-neutral-950 font-extrabold text-sm cursor-pointer"
      >
        Mulai Latihan
      </button>
    </div>
  );
}
