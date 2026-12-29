import React from 'react';
import { formatSet } from '../../utils/workoutLog';

export default function ExerciseSets({ exercises }) {
  return (
    <ul className="mt-6 divide-y divide-white/[0.08]">
      {exercises.map(({ name, sets }) => (
        <li key={name} className="py-3">
          <h3 className="text-sm font-semibold text-white">{name}</h3>
          <p className="text-sm text-zinc-400 mt-0.5 leading-relaxed">{sets.map(formatSet).join(', ')}</p>
        </li>
      ))}
    </ul>
  );
}
