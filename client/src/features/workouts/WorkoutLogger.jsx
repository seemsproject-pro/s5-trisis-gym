import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import ExerciseDetailModal from '../../components/ExerciseDetailModal';
import { AnimatedCounter } from '../../components/Motion';
import { getExerciseDetails } from '../../services/exerciseDatabase';
import {
  UNIT_LABELS, findRecords, formatDate, formatSet, lastPerformance, readSet, restSecondsOf, startRows, summarize, toExercises, unitOf
} from '../../utils/workoutLog';
import ExerciseSets from './ExerciseSets';
import RestTimer from './RestTimer';

const MAX_SETS = 12;
const isFinished = (item) => item.rows.every((row) => row.done);

const buildItems = ({ plan, saved, previousLogs }) => {
  // Set yang sudah tersimpan tetap tampil walau susunan program berubah di hari yang sama
  const names = [...new Set([...(plan.exercises || []), ...saved.map((exercise) => exercise.name)])];
  return names.map((name) => {
    const info = getExerciseDetails(name);
    const unit = unitOf(name);
    const previous = lastPerformance(previousLogs, name);
    const rows = startRows({ info, unit, saved: saved.find((exercise) => exercise.name === name)?.sets, previous: previous?.sets });
    return { name, info, unit, previous, rows };
  });
};

export default function WorkoutLogger({ session, status, onSave, onRetry, onClose }) {
  const [items, setItems] = useState(() => buildItems(session));
  const [openIndex, setOpenIndex] = useState(() => items.findIndex((item) => !isFinished(item)));
  const [invalid, setInvalid] = useState(null);
  const [rest, setRest] = useState(null);
  const [guide, setGuide] = useState(null);
  const [isDone, setIsDone] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const exercises = toExercises(items);
  const doneCount = items.reduce((total, item) => total + item.rows.filter((row) => row.done).length, 0);
  const setTotal = items.reduce((total, item) => total + item.rows.length, 0);

  const updateRows = (index, rows) => {
    const next = items.map((item, i) => (i === index ? { ...item, rows } : item));
    setItems(next);
    return next;
  };
  const save = (next) =>
    onSave({ date: session.date, sessionName: session.sessionName, partial: session.partial, exercises: toExercises(next) });

  const editRow = (index, rowIndex, changes) => {
    const { rows } = items[index];
    const wasDone = rows[rowIndex].done;
    setInvalid(null);
    const next = updateRows(index, rows.map((row, i) => (i === rowIndex ? { ...row, ...changes, done: false } : row)));
    if (wasDone) save(next);
  };

  const toggleRow = (index, rowIndex) => {
    const { rows, unit, info } = items[index];
    const row = rows[rowIndex];
    if (!row.done && !readSet(row, unit)) {
      setInvalid({ index, rowIndex });
      listRef.current?.querySelector(`#set-${index}-${rowIndex}`)?.focus();
      return;
    }
    setInvalid(null);
    const nextRows = rows.map((other, i) => {
      if (i === rowIndex) return { ...other, done: !row.done };
      // Set berikutnya yang masih kosong ikut angka barusan supaya tidak mengetik ulang
      const isEmpty = !other.done && !other.weight && !other.amount;
      return !row.done && i > rowIndex && isEmpty ? { ...other, weight: row.weight, amount: row.amount } : other;
    });
    const next = updateRows(index, nextRows);
    save(next);
    if (row.done) {
      setRest(null);
      return;
    }

    const nextOpen = next.findIndex((item) => !isFinished(item));
    if (isFinished(next[index])) setOpenIndex(nextOpen);
    const seconds = restSecondsOf(info);
    setRest(seconds > 0 && nextOpen !== -1 ? { id: `${index}-${rowIndex}`, seconds } : null);
  };

  const addRow = (index) => {
    const { rows } = items[index];
    updateRows(index, [...rows, { ...rows.at(-1), done: false }]);
  };

  const dialogProps = {
    role: 'dialog',
    'aria-modal': true,
    'aria-labelledby': 'workout-title',
    className: 'fixed inset-0 z-50 bg-[#07080C] flex flex-col animate-in fade-in duration-200'
  };

  if (isDone) {
    return (
      <div {...dialogProps}>
        <WorkoutSummary exercises={exercises} records={findRecords(exercises, session.previousLogs)} status={status} onRetry={onRetry} onClose={onClose} />
      </div>
    );
  }

  return (
    <>
      <div {...dialogProps}>
        <header className="shrink-0 pt-[var(--safe-top)] border-b border-white/[0.08]">
          <div className="max-w-2xl mx-auto pl-4 pr-2 py-3 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h1 id="workout-title" className="text-lg font-extrabold text-white leading-tight">{session.sessionName}</h1>
              <p className="text-sm text-zinc-400 mt-0.5">{doneCount} dari {setTotal} set selesai</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Tutup catatan latihan" className="w-11 h-11 shrink-0 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer">
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-1 bg-white/[0.08]" aria-hidden="true">
            <div className="h-full bg-amber-400 origin-left transition-transform duration-500" style={{ transform: `scaleX(${setTotal ? doneCount / setTotal : 0})` }} />
          </div>
        </header>

        <div ref={listRef} className="flex-1 overflow-y-auto">
          <ol className="max-w-2xl mx-auto px-4 divide-y divide-white/[0.08]">
            {items.map((item, index) => (
              <ExerciseItem
                key={item.name}
                item={item}
                index={index}
                isOpen={openIndex === index}
                invalidRow={invalid?.index === index ? invalid.rowIndex : -1}
                onToggleOpen={() => setOpenIndex(openIndex === index ? -1 : index)}
                onEdit={(rowIndex, changes) => editRow(index, rowIndex, changes)}
                onToggleRow={(rowIndex) => toggleRow(index, rowIndex)}
                onAddRow={() => addRow(index)}
                onOpenGuide={() => setGuide(item.info)}
              />
            ))}
          </ol>
        </div>

        <footer className="shrink-0 border-t border-white/[0.08] bg-[#0D0F15] pt-3 pb-[calc(var(--safe-bottom)+0.75rem)]">
          <div className="max-w-2xl mx-auto px-4">
            {rest && (
              <RestTimer key={rest.id} seconds={rest.seconds} onStop={() => setRest(null)} />
            )}
            <SaveStatus status={status} onRetry={onRetry} />
            <button
              type="button"
              onClick={() => (doneCount > 0 ? setIsDone(true) : onClose())}
              className={`w-full min-h-[50px] rounded-xl text-sm font-bold cursor-pointer ${doneCount > 0 ? 'btn-gold-luxury' : 'bg-white/[0.07] hover:bg-white/[0.11] text-white'}`}
            >
              {doneCount > 0 ? 'Selesai latihan' : 'Nanti saja'}
            </button>
          </div>
        </footer>
      </div>
      <ExerciseDetailModal isOpen={Boolean(guide)} exercise={guide} onClose={() => setGuide(null)} />
    </>
  );
}

function ExerciseItem({ item, index, isOpen, invalidRow, onToggleOpen, onEdit, onToggleRow, onAddRow, onOpenGuide }) {
  const { name, info, unit, previous, rows } = item;
  const done = rows.filter((row) => row.done).length;
  const hasWeight = unit === 'reps';
  const columns = hasWeight ? 'grid-cols-[1.75rem_1fr_1fr_3rem]' : 'grid-cols-[1.75rem_1fr_3rem]';

  return (
    <li className="py-1">
      <button type="button" aria-expanded={isOpen} onClick={onToggleOpen} className="w-full min-h-[64px] py-3 flex items-center gap-3 text-left cursor-pointer">
        <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${isFinished(item) ? 'tick-pop bg-amber-400 text-neutral-950' : 'bg-white/[0.08] text-zinc-300'}`}>
          {isFinished(item) ? <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" /> : index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-white leading-snug">{name}</span>
          <span className="block text-sm text-zinc-400 mt-0.5">{done > 0 ? `${done} dari ${rows.length} set selesai` : info.setsReps}</span>
        </span>
        <ChevronDown className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="pb-4 animate-in fade-in duration-200">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-zinc-300 leading-relaxed py-2.5">
              {previous ? `Terakhir (${formatDate(previous.date)}): ${previous.sets.map(formatSet).join(', ')}` : 'Belum pernah dicatat.'}
            </p>
            <button type="button" onClick={onOpenGuide} className="min-h-[44px] shrink-0 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
              Cara melakukan
            </button>
          </div>

          <div className={`grid ${columns} gap-2 text-xs text-zinc-400 text-center pb-1.5`} aria-hidden="true">
            <span>Set</span>
            {hasWeight && <span>Beban (kg)</span>}
            <span>{UNIT_LABELS[unit]}</span>
            <span>Selesai</span>
          </div>
          <ul className="space-y-2">
            {rows.map((row, rowIndex) => {
              const isInvalid = invalidRow === rowIndex;
              const input = `w-full min-w-0 h-12 rounded-xl text-center text-base font-bold tabular-nums border focus:outline-none focus:border-amber-400 ${
                row.done ? 'bg-amber-400/10 border-transparent text-amber-300' : `bg-white/[0.06] text-white ${isInvalid ? 'border-rose-400' : 'border-transparent'}`
              }`;
              return (
                <li key={rowIndex}>
                  <div className={`grid ${columns} gap-2 items-center`}>
                    <span className="text-sm font-semibold text-zinc-400 text-center">{rowIndex + 1}</span>
                    {hasWeight && (
                      <input
                        inputMode="decimal"
                        autoComplete="off"
                        maxLength={6}
                        aria-label={`Beban set ${rowIndex + 1} dalam kilogram`}
                        value={row.weight}
                        placeholder="0"
                        onChange={(event) => onEdit(rowIndex, { weight: event.target.value })}
                        className={input}
                      />
                    )}
                    <input
                      id={`set-${index}-${rowIndex}`}
                      inputMode={unit === 'minutes' ? 'decimal' : 'numeric'}
                      autoComplete="off"
                      maxLength={5}
                      aria-label={`${UNIT_LABELS[unit]} set ${rowIndex + 1}`}
                      aria-invalid={isInvalid}
                      aria-describedby={isInvalid ? `set-error-${index}` : undefined}
                      value={row.amount}
                      placeholder="0"
                      onChange={(event) => onEdit(rowIndex, { amount: event.target.value })}
                      className={input}
                    />
                    <button
                      type="button"
                      aria-pressed={row.done}
                      aria-label={`Set ${rowIndex + 1} selesai`}
                      onClick={() => onToggleRow(rowIndex)}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center cursor-pointer ${row.done ? 'tick-pop bg-amber-400 text-neutral-950' : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400'}`}
                    >
                      <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
                    </button>
                  </div>
                  {isInvalid && (
                    <p id={`set-error-${index}`} role="alert" className="text-sm text-rose-300 pt-1.5 pl-9">
                      {hasWeight ? 'Isi repetisi 1 sampai 200 dan beban paling berat 500 kg.' : `Isi dulu ${UNIT_LABELS[unit].toLowerCase()}nya.`}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {rows.length < MAX_SETS && (
            <button type="button" onClick={onAddRow} className="mt-1 min-h-[44px] flex items-center gap-1.5 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah set</span>
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function SaveStatus({ status, onRetry }) {
  if (status === 'rejected') {
    return <p role="alert" className="pb-3 text-sm text-rose-300">Catatan terakhir tidak bisa disimpan. Cek lagi angkanya, lalu centang ulang.</p>;
  }
  if (status !== 'waiting') return null;
  return (
    <div role="status" className="pb-2 flex items-center justify-between gap-3 text-sm text-zinc-300">
      <p>Sinyal putus. Catatan aman di HP, nanti terkirim sendiri.</p>
      <button type="button" onClick={onRetry} className="min-h-[44px] shrink-0 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer">
        Kirim ulang
      </button>
    </div>
  );
}

function WorkoutSummary({ exercises, records, status, onRetry, onClose }) {
  const { setCount, volume } = summarize(exercises);
  return (
    <>
      <div className="flex-1 overflow-y-auto pt-[calc(var(--safe-top)+2.5rem)] pb-8">
        <div className="max-w-md mx-auto px-5">
          <span className="tick-pop w-16 h-16 rounded-full bg-amber-400 text-neutral-950 flex items-center justify-center">
            <Check className="w-8 h-8" strokeWidth={3} aria-hidden="true" />
          </span>
          <h1 id="workout-title" className="mt-5 text-3xl font-extrabold text-white">Latihan selesai</h1>
          <dl className="mt-6 flex gap-10">
            <div>
              <dt className="text-sm text-zinc-400">Set</dt>
              <dd className="text-3xl font-extrabold text-white"><AnimatedCounter value={setCount} duration={700} /></dd>
            </div>
            {volume > 0 && (
              <div>
                <dt className="text-sm text-zinc-400">Total beban</dt>
                <dd className="text-3xl font-extrabold text-white"><AnimatedCounter value={Math.round(volume)} duration={900} formatLocale /> kg</dd>
              </div>
            )}
          </dl>

          {records.length > 0 && (
            <section className="mt-8 rounded-2xl bg-amber-400 text-neutral-950 p-5 animate-fade-up">
              <h2 className="text-base font-extrabold">Rekor baru Anda</h2>
              <ul className="mt-2 space-y-1.5">
                {records.map(({ name, set }) => (
                  <li key={name} className="flex items-baseline justify-between gap-4 text-sm font-semibold">
                    <span>{name}</span>
                    <span className="shrink-0">{formatSet(set)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ExerciseSets exercises={exercises} />
        </div>
      </div>
      <footer className="shrink-0 border-t border-white/[0.08] bg-[#0D0F15] pt-3 pb-[calc(var(--safe-bottom)+0.75rem)]">
        <div className="max-w-md mx-auto px-5">
          <SaveStatus status={status} onRetry={onRetry} />
          <button type="button" onClick={onClose} className="w-full min-h-[50px] rounded-xl btn-gold-luxury text-sm cursor-pointer">Kembali</button>
        </div>
      </footer>
    </>
  );
}
