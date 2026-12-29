import React from 'react';
import { ChevronDown } from 'lucide-react';

const MACROS = [
  { key: 'protein', label: 'Protein', color: 'bg-amber-400' },
  { key: 'carbs', label: 'Karbohidrat', color: 'bg-emerald-400' },
  { key: 'fat', label: 'Lemak', color: 'bg-sky-400' }
];

export default function NutritionPlan({ macroEstimates, mealPlan, hydrationLiters, onOpenLab }) {
  return (
    <section className="space-y-6 animate-fade-up">
      <div className="card-luxury rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-sm text-zinc-300">Kebutuhan harian Anda</h2>
          <p className="mt-1">
            <strong className="text-4xl font-extrabold text-white tabular-nums">{macroEstimates.targetCalories.toLocaleString('id-ID')}</strong>
            <span className="text-base text-zinc-300"> kkal</span>
          </p>
        </div>

        <div className="flex h-2 gap-1" aria-hidden="true">
          {MACROS.map(({ key, color }) => (
            <span key={key} className={`rounded-full ${color}`} style={{ width: `${macroEstimates.macros[key].percentage}%` }} />
          ))}
        </div>

        <dl className="grid grid-cols-3 gap-3">
          {MACROS.map(({ key, label, color }) => (
            <div key={key}>
              <dt className="text-xs text-zinc-400 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full shrink-0 ${color}`} aria-hidden="true" />
                {label}
              </dt>
              <dd className="text-lg font-extrabold text-white mt-0.5 tabular-nums">{macroEstimates.macros[key].grams} g</dd>
            </div>
          ))}
        </dl>

        <p className="text-sm text-zinc-300">
          Minum air sekitar <strong className="text-white">{Number(hydrationLiters).toLocaleString('id-ID')} liter</strong> per hari.
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="px-1 text-base font-bold text-white">Contoh menu sehari</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {mealPlan.map((meal) => (
            <article key={meal.id} className="card-luxury rounded-2xl overflow-hidden">
              <div className="relative h-36 sm:h-44 flex items-end p-5">
                <img src={meal.image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F17] via-[#0D0F17]/60 to-transparent" />
                <div className="relative">
                  <h3 className="text-lg font-extrabold text-white leading-tight">{meal.title.replace(/\s*\(.*\)$/, '')}</h3>
                  <p className="text-sm text-zinc-200 mt-0.5">{meal.timeWindow} • {meal.calories} kkal</p>
                </div>
              </div>

              <details className="group">
                <summary className="min-h-[48px] px-5 py-3 flex items-center justify-between gap-3 text-sm font-semibold text-white cursor-pointer select-none list-none">
                  <span>Lihat bahan dan porsi</span>
                  <ChevronDown className="w-4 h-4 text-amber-400 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="px-5 pb-5">
                  <ul className="divide-y divide-white/[0.07]">
                    {meal.items.map((item) => (
                      <li key={item.name} className="py-3 flex items-start justify-between gap-3 text-sm">
                        <span className="min-w-0">
                          <span className="block text-zinc-100">{item.name}</span>
                          <span className="block text-xs text-zinc-400 mt-0.5">{item.note}</span>
                        </span>
                        <span className="text-right font-semibold text-amber-300 shrink-0 max-w-[45%]">{item.portion}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="pt-3 text-sm text-zinc-300">
                    Protein {meal.protein} g • Karbohidrat {meal.carbs} g • Lemak {meal.fat} g
                  </p>
                  <p className="pt-2 text-xs text-zinc-400 leading-relaxed">{meal.timingTip}</p>
                </div>
              </details>
            </article>
          ))}
        </div>
      </div>

      <p className="px-1 text-xs text-zinc-400 leading-relaxed">
        Estimasi baseline dengan rumus Mifflin-St Jeor dari data profil Anda. Bukan pengganti konsultasi ahli gizi atau tenaga kesehatan.{' '}
        <button type="button" onClick={onOpenLab} className="font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
          Lihat perhitungannya
        </button>
      </p>
    </section>
  );
}
