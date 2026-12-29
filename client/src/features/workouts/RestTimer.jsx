import React, { useEffect, useState } from 'react';

const pad = (value) => String(value).padStart(2, '0');

/** Hitung mundur jeda. Memakai jam selesai, jadi tetap benar walau layar HP sempat mati. */
export default function RestTimer({ seconds, onStop }) {
  const [now, setNow] = useState(() => Date.now());
  const [endsAt, setEndsAt] = useState(() => Date.now() + seconds * 1000);
  const [total, setTotal] = useState(seconds);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const isOver = left === 0;
  const extend = () => {
    setEndsAt(endsAt + 15000);
    setTotal(total + 15);
  };

  return (
    <div className="pb-3 -mt-1">
      <div className="flex items-center gap-1">
        <p className="flex-1 min-w-0 flex items-baseline gap-2.5 text-sm font-semibold text-white">
          {!isOver && (
            <span role="timer" className="text-2xl font-extrabold text-amber-400 tabular-nums">
              {Math.floor(left / 60)}:{pad(left % 60)}
            </span>
          )}
          <span role="status">{isOver ? 'Jeda selesai, lanjut!' : 'Istirahat'}</span>
        </p>
        {!isOver && (
          <button type="button" onClick={extend} aria-label="Tambah jeda 15 detik" className="min-h-[44px] px-2.5 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer">
            +15 dtk
          </button>
        )}
        <button type="button" onClick={onStop} className="min-h-[44px] pl-2.5 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
          {isOver ? 'Tutup' : 'Lewati'}
        </button>
      </div>
      <div className="h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
        <div className="h-full bg-amber-400 origin-left transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${Math.min(1, left / total)})` }} />
      </div>
    </div>
  );
}
