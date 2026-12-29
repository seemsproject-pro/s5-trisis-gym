import React, { useEffect, useState } from 'react';
import { openingDelay } from '../utils/openingTiming';

// Beban barbel dari dalam ke luar: jarak dari tengah, lebar, tinggi
const PLATES = [
  { offset: 48, width: 13, height: 46 },
  { offset: 64, width: 10, height: 34 },
  { offset: 77, width: 7, height: 22 }
];
const CENTER = 104;
const LEAVE_MS = 520;

/** Layar pembuka aplikasi: beban masuk ke barbel selama data disiapkan, lalu barbelnya diangkat. */
export default function OpeningScreen({ ready }) {
  const [startedAt] = useState(() => performance.now());
  const [phase, setPhase] = useState('show'); // 'show' | 'leaving' | 'done'

  useEffect(() => {
    if (phase !== 'show') return;
    const timer = setTimeout(() => setPhase('leaving'), openingDelay({ ready, elapsed: performance.now() - startedAt }));
    return () => clearTimeout(timer);
  }, [ready, phase, startedAt]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = setTimeout(() => setPhase('done'), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div role="status" aria-label="Membuka Trisis Gym" className={`opening-screen ${phase === 'leaving' ? 'is-leaving' : ''}`}>
      <img src="/logo-mark.png" alt="" className="opening-logo" />
      <svg viewBox="0 0 208 48" className="opening-barbell" aria-hidden="true">
        <rect className="opening-bar" x="4" y="22" width="200" height="4" rx="2" fill="#A1A1AA" />
        {PLATES.map(({ offset, width, height }, index) =>
          [-1, 1].map((side) => (
            <rect
              key={`${offset}${side}`}
              className="opening-plate"
              style={{ '--plate-from': `${side * 36}px`, animationDelay: `${300 + index * 240}ms` }}
              x={CENTER + side * offset - width / 2}
              y={24 - height / 2}
              width={width}
              height={height}
              rx="3"
              fill="#FBBF24"
            />
          ))
        )}
      </svg>
    </div>
  );
}
