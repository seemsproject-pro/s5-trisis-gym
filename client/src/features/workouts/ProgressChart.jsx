import React, { useState } from 'react';
import { formatDate, formatValue } from '../../utils/workoutLog';

const WIDTH = 340;
const HEIGHT = 170;
const PLOT = { left: 34, right: 328, top: 14, bottom: 142 };
const STEPS = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 500, 1000];

function niceTicks(min, max) {
  const step = STEPS.find((size) => (max - min) / size <= 3) || Math.ceil((max - min) / 3);
  const low = Math.max(0, Math.floor(min / step) * step - (min === max ? step : 0));
  const high = Math.max(Math.ceil(max / step) * step, low + step);
  return Array.from({ length: Math.round((high - low) / step) + 1 }, (_, index) => low + index * step);
}

/** Satu garis untuk satu gerakan. Geser atau ketuk grafik untuk membaca tiap latihan. */
export default function ProgressChart({ points, measure, label }) {
  const [active, setActive] = useState(points.length - 1);
  const values = points.map((point) => point.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const times = points.map((point) => Date.parse(point.date));
  const span = times.at(-1) - times[0];
  const x = (index) => PLOT.left + 8 + (span ? (times[index] - times[0]) / span : index / (points.length - 1)) * (PLOT.right - PLOT.left - 16);
  const y = (value) => PLOT.bottom - ((value - ticks[0]) / (ticks.at(-1) - ticks[0])) * (PLOT.bottom - PLOT.top);

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    setActive(points.reduce((best, _, index) => (Math.abs(x(index) - at) < Math.abs(x(best) - at) ? index : best), 0));
  };
  const onKeyDown = (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move) setActive(Math.min(points.length - 1, Math.max(0, active + move)));
  };

  return (
    <figure className="pt-4">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-2xl font-extrabold text-white">{formatValue(points[active].value, measure)}</span>
        <span className="text-sm text-zinc-400">{formatDate(points[active].date)}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${label}: ${points.map((point) => `${formatDate(point.date)} ${formatValue(point.value, measure)}`).join(', ')}`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={pick}
        onPointerMove={pick}
        className="w-full mt-2 touch-pan-y cursor-crosshair rounded-lg focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PLOT.left} x2={PLOT.right} y1={y(tick)} y2={y(tick)} stroke="#ffffff" strokeOpacity="0.09" />
            <text x={PLOT.left - 6} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="#a1a1aa">{tick.toLocaleString('id-ID')}</text>
          </g>
        ))}
        <line x1={x(active)} x2={x(active)} y1={PLOT.top} y2={PLOT.bottom} stroke="#ffffff" strokeOpacity="0.28" />
        <polyline points={points.map((point, index) => `${x(index)},${y(point.value)}`).join(' ')} fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point, index) => (
          <circle key={`${point.date}-${index}`} cx={x(index)} cy={y(point.value)} r={index === active ? 6 : 4} fill="#FBBF24" stroke="#12141B" strokeWidth="2" />
        ))}
        <text x={PLOT.left} y={HEIGHT - 8} fontSize="12" fill="#a1a1aa">{formatDate(points[0].date)}</text>
        <text x={PLOT.right} y={HEIGHT - 8} textAnchor="end" fontSize="12" fill="#a1a1aa">{formatDate(points.at(-1).date)}</text>
      </svg>
    </figure>
  );
}
