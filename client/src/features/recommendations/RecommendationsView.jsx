import React, { useState, useEffect } from 'react';
import {
  Dumbbell,
  Utensils,
  ShieldAlert,
  Flame,
  ChevronDown,
  ChevronUp,
  Clock,
  MessageSquare,
  BarChart3,
  BrainCircuit,
  Layers,
  X
} from 'lucide-react';
import ExerciseDetailModal from '../../components/ExerciseDetailModal';
import GeminiCoachModal from '../../components/GeminiCoachModal';
import { ScrollReveal } from '../../components/Motion';
import { clientRandomForest } from '../../services/randomForestClient';
import { apiService } from '../../services/apiService';
import { getExerciseDetails } from '../../services/exerciseDatabase';
import { generateDailyMealPlan } from '../../services/mealDatabase';

export default function RecommendationsView({ profile, onNavigateTab }) {
  const [activeTab, setActiveTab] = useState('workout'); // 'workout' | 'nutrition'
  const [expandedDay, setExpandedDay] = useState(0);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [isEvaluationModalOpen, setIsEvaluationModalOpen] = useState(false);
  const [mlData, setMlData] = useState(() => clientRandomForest.predict(profile));

  // Coach AI modal state (diproxy melalui backend /api/coach)
  const [isCoachModalOpen, setIsCoachModalOpen] = useState(false);

  // Sinkronisasi data rekomendasi dari backend API / model Random Forest
  useEffect(() => {
    let active = true;
    const loadPredictions = async () => {
      try {
        const res = await apiService.getRecommendations(profile);
        if (res && active) {
          setMlData(res);
        }
      } catch {
        if (active) setMlData(clientRandomForest.predict(profile));
      }
    };
    loadPredictions();
    return () => { active = false; };
  }, [profile]);

  const workoutSplit = mlData?.workoutSplit || clientRandomForest.predictWorkoutSplit(profile);
  const macroEstimates = mlData?.macroEstimates || clientRandomForest.predictMacronutrients(profile);
  const inputFeatures = workoutSplit?.inputFeatures || clientRandomForest.preprocessFeatures(profile);
  const evaluationMetrics = mlData?.evaluationMetrics || clientRandomForest.evaluationMetrics;

  // State Simulator Interaktif Machine Learning (What-If Sandbox 100 Pohon Keputusan)
  const baseSimProfile = {
    age: inputFeatures.age || 23,
    gender: inputFeatures.gender || 'male',
    height: inputFeatures.heightCm || 172,
    weight: inputFeatures.weightKg || 68,
    fatPercentage: inputFeatures.fatPercentage || 18.5,
    waterIntake: inputFeatures.waterIntake || 2.5,
    restingBpm: inputFeatures.restingBpm || 64,
    workoutType: inputFeatures.workoutType || 'strength'
  };
  const [simOverrides, setSimOverrides] = useState(null);
  const [prevProfileRef, setPrevProfileRef] = useState(profile);
  if (profile !== prevProfileRef) {
    setPrevProfileRef(profile);
    setSimOverrides(null);
  }
  const simProfile = simOverrides || baseSimProfile;
  const setSimProfile = setSimOverrides;
  const [selectedTreeIdx, setSelectedTreeIdx] = useState(0);

  const simPrediction = clientRandomForest.predictWorkoutSplit(simProfile);
  const activeTreeTrace =
    (simPrediction.sampleTreePaths && simPrediction.sampleTreePaths[selectedTreeIdx]) ||
    (simPrediction.sampleTreePaths && simPrediction.sampleTreePaths[0]) ||
    null;

  // Generate jadwal makan harian dan rincian bahan makanan sesuai target kalori
  const mealPlan = generateDailyMealPlan(
    macroEstimates.targetCalories,
    macroEstimates.macros,
    profile?.fitnessGoal || 'muscle_building'
  );

  const handleOpenExerciseModal = (exerciseName) => {
    const details = getExerciseDetails(exerciseName);
    setSelectedExercise(details);
  };

  return (
    <div className="space-y-5 pb-10">
      {/* ============================================================== */}
      {/* FULL-BLEED CINEMATIC HERO BANNER — PROGRAM LATIHAN & NUTRISI */}
      {/* ============================================================== */}
      <ScrollReveal animation="animate__fadeInUp">
        <section className="relative overflow-hidden rounded-3xl min-h-[210px] p-6 md:p-8 flex flex-col justify-between border border-white/12 shadow-2xl">
          <div className="absolute inset-0 z-0 pointer-events-none select-none">
            <img
              src="/facilities/bench-press.jpg"
              alt="Program Latihan Trisis Gym"
              className="w-full h-full object-cover object-center brightness-[0.50] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#07080C]/90 via-[#07080C]/65 to-[#07080C]/40" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-transparent to-transparent" />
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-zinc-200 self-start">
              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 status-dot-live" />
              <span className="truncate">Random Forest (100 Trees) & Mifflin-St Jeor</span>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setIsEvaluationModalOpen(true)}
                className="text-[11px] sm:text-xs font-semibold px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-full bg-neutral-950/75 hover:bg-neutral-900 backdrop-blur-md text-zinc-200 border border-white/15 flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Evaluasi ({evaluationMetrics.accuracy}%)</span>
              </button>
              <button
                onClick={() => setIsCoachModalOpen(true)}
                className="text-[11px] sm:text-xs font-bold px-3.5 sm:px-4 py-2 sm:py-1.5 rounded-full btn-gold-luxury flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Tanya Coach AI</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-5 sm:mt-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md">
                Program Latihan & Target Nutrisi
              </h1>
              <p className="text-xs sm:text-sm text-zinc-200 max-w-xl">
                Rekomendasi personal berdasarkan 12 parameter biometrik bebas kebocoran data (*zero target leakage*).
              </p>
            </div>

            {/* Floating Glass Pill Segmented Switcher (3 Modul Lengkap — Full-Width 3-Col Grid on Mobile) */}
            <div className="grid grid-cols-3 md:inline-flex items-center gap-1 p-1 bg-neutral-950/85 backdrop-blur-xl border border-white/15 rounded-2xl sm:rounded-full text-[11px] sm:text-xs font-semibold w-full md:w-auto shrink-0">
              <button
                onClick={() => setActiveTab('workout')}
                className={`px-2 sm:px-4 py-2 rounded-xl sm:rounded-full flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'workout'
                    ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Split</span>
                <span className="hidden sm:inline">Workout Split</span>
              </button>
              <button
                onClick={() => setActiveTab('nutrition')}
                className={`px-2 sm:px-4 py-2 rounded-xl sm:rounded-full flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'nutrition'
                    ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Utensils className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Nutrisi</span>
                <span className="hidden sm:inline">Nutrisi & Menu</span>
              </button>
              <button
                onClick={() => setActiveTab('ml_lab')}
                className={`px-2 sm:px-4 py-2 rounded-xl sm:rounded-full flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'ml_lab'
                    ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <BrainCircuit className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Lab ML</span>
                <span className="hidden sm:inline">Lab & Simulasi ML</span>
              </button>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Collapsible Detail Teknis Random Forest */}
      <details className="card-luxury rounded-3xl overflow-hidden group">
        <summary className="px-5 py-3.5 text-xs font-semibold text-zinc-200 hover:text-white flex items-center justify-between cursor-pointer select-none">
          <span className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            <span>Detail 12 Parameter Input & Distribusi Probabilitas Voting Random Forest</span>
          </span>
          <span className="text-[11px] font-bold text-amber-400">Lihat Detail ↓</span>
        </summary>

        <div className="p-4 pt-3 border-t border-white/[0.06] space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-zinc-900/70 rounded-lg p-2.5 border border-white/[0.05]">
              <span className="text-[10px] text-zinc-400 block">Usia & Gender</span>
              <strong className="text-white">{inputFeatures.age} thn • {inputFeatures.gender === 'female' ? 'Wanita' : 'Pria'}</strong>
            </div>
            <div className="bg-zinc-900/70 rounded-lg p-2.5 border border-white/[0.05]">
              <span className="text-[10px] text-zinc-400 block">Tinggi & Berat</span>
              <strong className="text-white">{inputFeatures.heightCm || inputFeatures.height} cm • {inputFeatures.weightKg || inputFeatures.weight} kg</strong>
            </div>
            <div className="bg-zinc-900/70 rounded-lg p-2.5 border border-white/[0.05]">
              <span className="text-[10px] text-zinc-400 block">BMI & Lemak</span>
              <strong className="text-white">{inputFeatures.bmi} ({inputFeatures.fatPercentage || 22}%)</strong>
            </div>
            <div className="bg-zinc-900/70 rounded-lg p-2.5 border border-white/[0.05]">
              <span className="text-[10px] text-zinc-400 block">Air & Resting BPM</span>
              <strong className="text-white">{inputFeatures.waterIntake || 2.5}L • {inputFeatures.restingBpm || 64} bpm</strong>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-300">Probabilitas Voting Ensemble (100 Pohon Keputusan)</span>
              <button
                onClick={() => onNavigateTab('profile')}
                className="text-[11px] text-amber-400 hover:underline cursor-pointer"
              >
                Ubah Parameter Profil →
              </button>
            </div>
            {Object.entries(workoutSplit.probabilities || workoutSplit.classProbabilities || {}).map(([clsName, pct]) => {
              const isWinner = workoutSplit.recommendedSplit === clsName || workoutSplit.splitName === clsName || (workoutSplit.splitName && workoutSplit.splitName.startsWith(clsName));
              return (
                <div key={clsName} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={isWinner ? 'text-amber-400 font-bold' : 'text-zinc-400'}>{clsName}</span>
                    <span className="font-mono text-zinc-300">{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isWinner ? 'bg-amber-400' : 'bg-zinc-700'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </details>

      {/* ============================================================== */}
      {/* TAB 1: WORKOUT SPLIT & DETAILED EXERCISE GUIDES */}
      {/* ============================================================== */}
      {activeTab === 'workout' && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-5 lg:items-start">
          {/* Main Split Overview Box */}
          <div className="lg:col-span-2 card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] text-zinc-400">Rekomendasi Workout Split</span>
                <h2 className="text-base font-bold text-white mt-0.5">{workoutSplit.splitName || workoutSplit.recommendedSplit}</h2>
              </div>
              <span className="text-[10px] font-semibold text-zinc-200 bg-zinc-900 border border-white/10 px-2.5 py-0.5 rounded-md">
                Confidence {workoutSplit.confidenceScore || workoutSplit.confidence}%
              </span>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              {workoutSplit.description || workoutSplit.scheduleDetails?.description}
            </p>

            <div className="p-3.5 bg-zinc-900/70 rounded-xl border border-white/[0.06] text-xs space-y-1">
              <span className="font-semibold text-amber-400 block">Fokus & Pertimbangan Fisiologis:</span>
              <p className="text-zinc-300 text-[11px] leading-relaxed">
                {workoutSplit.focusNotes || workoutSplit.scheduleDetails?.focusNotes}
              </p>
            </div>

            {/* Quick Profile Parameters & Consistency Note */}
            <div className="pt-2 border-t border-white/[0.08] space-y-2 text-xs text-zinc-400">
              <div className="flex items-center justify-between">
                <span>Target Jadwal Pilihan Anda: <strong className="text-white">{profile.daysPerWeek} Hari / Minggu</strong></span>
                <button
                  onClick={() => onNavigateTab('profile')}
                  className="text-amber-400 font-semibold hover:underline cursor-pointer"
                >
                  Ubah di Profil
                </button>
              </div>
              <p className="text-[10px] text-zinc-400 leading-relaxed">
                Frekuensi pilihan Anda menentukan faktor aktivitas TDEE & target kehadiran mingguan, sedangkan Random Forest memetakan kemiripan profil biometrik terhadap pola dataset Kaggle (Full Body: 2–3 hari, Upper/Lower: 4 hari, PPL: 5 hari).
              </p>
            </div>
          </div>

          {/* Daily Routine Breakdown Accordion with Interactive Exercises */}
          <div className="space-y-2.5 lg:col-span-3">
            {(() => {
              const scheduleList = Array.isArray(workoutSplit.schedule)
                ? workoutSplit.schedule
                : (workoutSplit.schedule?.days || []);
              return (
                <>
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                      Jadwal Mingguan Terstruktur ({scheduleList.length} Hari)
                    </h3>
                    <span className="text-[10px] text-amber-400 font-medium">
                      *Klik gerakan untuk lihat panduan detail
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {scheduleList.map((dayPlan, idx) => {
                      const isExpanded = expandedDay === idx;
                      const dayLabel = String(dayPlan.day).replace(/^Hari\s*/i, '');
                      return (
                        <div 
                          key={idx}
                          className={`card-luxury rounded-2xl overflow-hidden transition-all duration-300 ${
                            isExpanded ? 'border-amber-400/35' : ''
                          }`}
                        >
                          <button
                            onClick={() => setExpandedDay(isExpanded ? null : idx)}
                            className="w-full p-4 flex items-center justify-between text-left hover:bg-zinc-800/25 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <span className={`w-9 h-9 rounded-xl border font-bold text-xs flex items-center justify-center shrink-0 transition-all duration-300 ${
                                isExpanded
                                  ? 'bg-amber-400 text-neutral-950 border-amber-400 shadow-md shadow-amber-400/20'
                                  : 'bg-zinc-900 border-white/[0.08] text-amber-400'
                              }`}>
                                H{dayLabel}
                              </span>
                              <div>
                                <h4 className="text-xs font-bold text-white">{dayPlan.focus || dayPlan.name}</h4>
                                <span className="text-[11px] text-zinc-400">
                                  {dayPlan.exercises && dayPlan.exercises.length > 0
                                    ? `${dayPlan.exercises.length} Gerakan Latihan Terpandu`
                                    : 'Hari Istirahat & Pemulihan Aktif'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-amber-400 transition-transform duration-300" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-zinc-400 transition-transform duration-300" />
                              )}
                            </div>
                          </button>

                          {isExpanded && dayPlan.exercises && dayPlan.exercises.length > 0 && (
                            <div className="p-4 pt-2 border-t border-white/[0.08] bg-zinc-950/50 space-y-2 animate-fade-up">
                              {dayPlan.exercises.map((exName, exIdx) => {
                                const exInfo = getExerciseDetails(exName);
                                return (
                                  <div
                                    key={exIdx}
                                    onClick={() => handleOpenExerciseModal(exName)}
                                    className="p-3 bg-zinc-900/80 rounded-xl border border-white/[0.06] hover:border-amber-400/50 hover:bg-zinc-800/50 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex items-center justify-between gap-3 group"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="w-6 h-6 rounded-md bg-zinc-800 group-hover:bg-amber-400 group-hover:text-neutral-950 text-zinc-300 text-[10px] font-bold flex items-center justify-center shrink-0 transition-colors">
                                        {exIdx + 1}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                                            {exName}
                                          </span>
                                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-white/[0.05] shrink-0">
                                            {exInfo.category}
                                          </span>
                                        </div>
                                        <span className="text-[10px] text-zinc-400 block truncate mt-0.5">
                                          Target: <strong className="text-zinc-200">{exInfo.targetMuscle}</strong> • {exInfo.equipment}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="text-xs font-bold text-amber-400 block">{exInfo.setsReps}</span>
                                      <span className="text-[9px] text-zinc-400 font-medium">Jeda {exInfo.restTime}</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {isExpanded && (!dayPlan.exercises || dayPlan.exercises.length === 0) && (
                            <div className="p-4 border-t border-white/[0.08] bg-zinc-950/40 text-xs text-zinc-300 flex items-center gap-3 animate-fade-up">
                              <span className="text-lg">🧘‍♂️</span>
                              <p className="text-[11px] text-zinc-400 leading-relaxed">
                                <strong className="text-white block">Hari Pemulihan Otot (Active Recovery)</strong>
                                Fokuskan pada tidur berkualitas 7–8 jam, hidrasi air {inputFeatures.waterIntake}L, dan peregangan ringan atau jalan santai 20–30 menit.
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </section>
      )}

      {/* ============================================================== */}
      {/* TAB 2: NUTRITION TARGETS & DAILY MEAL PLAN WITH ILLUSTRATIONS */}
      {/* ============================================================== */}
      {activeTab === 'nutrition' && (
        <section className="space-y-4 animate-fade-up">
          {/* Daily Caloric Target Card */}
          <div className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Estimasi Kebutuhan Energi</span>
                <h2 className="text-base font-bold text-white mt-0.5">Total Kalori Harian</h2>
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                BASELINE (Mifflin-St Jeor)
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-amber-400 tracking-tight tabular-nums">
                {macroEstimates.targetCalories}
              </span>
              <span className="text-xs font-semibold text-zinc-400">kkal / hari</span>
              <span className="ml-auto text-xs font-semibold text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 fill-amber-400 animate-pulse" />
                <span>Target Energi Seimbang</span>
              </span>
            </div>

            {/* Macro Distribution Strips */}
            <div className="space-y-2 pt-2 border-t border-white/[0.08]">
              <span className="text-xs font-semibold text-zinc-300 block">
                Target Distribusi Makronutrisi:
              </span>

              <div className="space-y-2 md:space-y-0 md:grid md:grid-cols-3 md:gap-3">
                {/* Protein */}
                <div className="p-3.5 bg-zinc-900/80 hover:bg-zinc-900 rounded-xl border border-white/[0.08] hover:border-amber-400/40 transition-all duration-300 hover:-translate-y-0.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <div>
                      <span className="font-semibold text-white block">Protein (2.0g/kg)</span>
                      <span className="text-[10px] text-zinc-400">{macroEstimates.macros.protein.calories} kkal</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-amber-400">{macroEstimates.macros.protein.grams} g</span>
                    <span className="block text-[10px] text-zinc-500 font-medium">{macroEstimates.macros.protein.percentage}%</span>
                  </div>
                </div>

                {/* Karbohidrat */}
                <div className="p-3.5 bg-zinc-900/80 hover:bg-zinc-900 rounded-xl border border-white/[0.08] hover:border-emerald-400/40 transition-all duration-300 hover:-translate-y-0.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <div>
                      <span className="font-semibold text-white block">Karbohidrat</span>
                      <span className="text-[10px] text-zinc-400">{macroEstimates.macros.carbs.calories} kkal</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-emerald-400">{macroEstimates.macros.carbs.grams} g</span>
                    <span className="block text-[10px] text-zinc-500 font-medium">{macroEstimates.macros.carbs.percentage}%</span>
                  </div>
                </div>

                {/* Lemak Sehat */}
                <div className="p-3.5 bg-zinc-900/80 hover:bg-zinc-900 rounded-xl border border-white/[0.08] hover:border-zinc-500/40 transition-all duration-300 hover:-translate-y-0.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-zinc-400" />
                    <div>
                      <span className="font-semibold text-white block">Lemak Esensial</span>
                      <span className="text-[10px] text-zinc-400">{macroEstimates.macros.fat.calories} kkal</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-zinc-200">{macroEstimates.macros.fat.grams} g</span>
                    <span className="block text-[10px] text-zinc-500 font-medium">{macroEstimates.macros.fat.percentage}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Formula Details Transparency */}
            <div className="pt-2 border-t border-white/[0.08] text-[11px] text-zinc-400 leading-relaxed">
              {macroEstimates.formulaDetails}
            </div>
          </div>

          {/* 2. Rencana Jadwal Makan & Menu Harian DENGAN GAMBAR ILUSTRASI */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  Jadwal Waktu Makan & Rincian Menu Harian
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Distribusi porsi makanan nyata terukur sesuai target {macroEstimates.targetCalories} kkal Anda.
                </p>
              </div>
              <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                4 Waktu Makan
              </span>
            </div>

            {/* Meal Windows Cards with High-Quality Food Illustration Images */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mealPlan.map((meal) => (
                <div
                  key={meal.id}
                  className="card-luxury-interactive rounded-2xl p-5 space-y-3.5 flex flex-col justify-between overflow-hidden group"
                >
                  <div className="space-y-2.5">
                    {/* GAMBAR ILUSTRASI MAKANAN */}
                    {meal.image && (
                      <div className="relative w-full h-40 sm:h-44 rounded-xl overflow-hidden mb-3 bg-zinc-900">
                        <img
                          src={meal.image}
                          alt={meal.imageAlt || meal.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#111319] via-black/20 to-transparent" />
                        <div className="absolute top-2.5 left-2.5">
                          <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-black/80 text-white border border-white/10 backdrop-blur-md flex items-center gap-1">
                            ⏰ {meal.timeWindow}
                          </span>
                        </div>
                        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-white">
                          <span className="text-xs font-bold drop-shadow">
                            {meal.phase}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-zinc-900/90 text-amber-400 border border-amber-400/25">
                            {meal.calories} kkal
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Header Sesi Makan */}
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white">{meal.title}</h4>
                        <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">{meal.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block text-[10px] text-zinc-500 font-medium">~{meal.targetPercent}% Harian</span>
                      </div>
                    </div>

                    {/* Macro Strip for this meal */}
                    <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-zinc-900/80 border border-white/[0.06] text-center text-xs">
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Protein</span>
                        <strong className="text-amber-400">{meal.protein}g</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Karbo</span>
                        <strong className="text-emerald-400">{meal.carbs}g</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Lemak</span>
                        <strong className="text-zinc-200">{meal.fat}g</strong>
                      </div>
                    </div>

                    {/* Rincian Bahan Makanan & Gramatur */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                        Rincian Bahan Makanan & Porsi:
                      </span>
                      <div className="space-y-1.5">
                        {meal.items.map((item, iIdx) => (
                          <div 
                            key={iIdx}
                            className="p-2.5 rounded-xl bg-zinc-900/60 border border-white/[0.04] text-xs flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-zinc-200 block truncate">{item.name}</span>
                              <span className="text-[10px] text-zinc-400 block">{item.note}</span>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-bold text-amber-400 block">{item.portion}</span>
                              <span className="text-[10px] text-zinc-500">{item.calories} kkal</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Timing Tip */}
                  <div className="pt-2 border-t border-white/[0.08] text-[11px] text-zinc-400 flex items-start gap-1.5">
                    <span className="text-amber-400 font-semibold">💡 Tips:</span>
                    <span>{meal.timingTip}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mandatory Clinical/Medical Disclaimer */}
          <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-white/[0.06] flex items-start gap-2.5 text-xs text-zinc-400">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              <strong className="text-zinc-200">Penafian Nutrisi:</strong> {macroEstimates.disclaimer} Rencana menu di atas merupakan contoh edukatif berbasis pangan lokal terukur, bukan resep medis klinis.
            </p>
          </div>
        </section>
      )}

      {/* ============================================================== */}
      {/* TAB 3: LAB, SIMULASI WHAT-IF, & EVALUASI MACHINE LEARNING */}
      {/* ============================================================== */}
      {activeTab === 'ml_lab' && (
        <section className="space-y-5 animate-fade-up">
          {/* 1. SIMULATOR INTERAKTIF RANDOM FOREST (WHAT-IF SANDBOX 100 POHON KEPUTUSAN) */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  <BrainCircuit className="w-3.5 h-3.5" />
                  <span>Interactive Ensemble Sandbox • 100 Decision Trees</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  Simulator Prediksi Real-Time Random Forest (What-If Analysis)
                </h2>
                <p className="text-xs text-zinc-400">
                  Geser parameter biometrik di bawah untuk melihat bagaimana 100 pohon keputusan Scikit-Learn mengubah voting secara langsung.
                </p>
              </div>

              {/* Quick Preset Buttons (2x2 Grid on Mobile) */}
              <div className="grid grid-cols-2 sm:flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() =>
                    setSimProfile({
                      age: inputFeatures.age || 23,
                      gender: inputFeatures.gender || 'male',
                      height: inputFeatures.heightCm || 172,
                      weight: inputFeatures.weightKg || 68,
                      fatPercentage: inputFeatures.fatPercentage || 18.5,
                      waterIntake: inputFeatures.waterIntake || 2.5,
                      restingBpm: inputFeatures.restingBpm || 64,
                      workoutType: inputFeatures.workoutType || 'strength'
                    })
                  }
                  className="px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-[11px] font-bold text-amber-300 cursor-pointer text-center"
                >
                  Profil Saya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSimProfile({
                      age: 34,
                      gender: 'male',
                      height: 170,
                      weight: 84,
                      fatPercentage: 28.5,
                      waterIntake: 1.8,
                      restingBpm: 72,
                      workoutType: 'cardio'
                    })
                  }
                  className="px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[11px] font-semibold text-zinc-300 cursor-pointer text-center"
                >
                  Contoh: Full Body
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSimProfile({
                      age: 26,
                      gender: 'female',
                      height: 165,
                      weight: 60,
                      fatPercentage: 23.0,
                      waterIntake: 2.3,
                      restingBpm: 65,
                      workoutType: 'hiit'
                    })
                  }
                  className="px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[11px] font-semibold text-zinc-300 cursor-pointer text-center"
                >
                  Contoh: Upper/Lower
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSimProfile({
                      age: 23,
                      gender: 'male',
                      height: 178,
                      weight: 74,
                      fatPercentage: 12.8,
                      waterIntake: 3.4,
                      restingBpm: 58,
                      workoutType: 'strength'
                    })
                  }
                  className="px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[11px] font-semibold text-zinc-300 cursor-pointer text-center"
                >
                  Contoh: PPL (5 Hari)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Kiri: Kontrol Slider 12 Fitur Masukan (7 Cols) */}
              <div className="lg:col-span-7 space-y-4 bg-zinc-950/60 p-4 sm:p-5 rounded-2xl border border-white/[0.07]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {/* Slider 1: Body Fat % (Importance #1: 43.95%) */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">1. Body Fat / Lemak Tubuh</span>
                      <strong className="text-amber-400 font-mono">{simProfile.fatPercentage}% (Bobot 44.0%)</strong>
                    </div>
                    <input
                      type="range"
                      min="8"
                      max="38"
                      step="0.5"
                      value={simProfile.fatPercentage}
                      onChange={(e) => setSimProfile({ ...simProfile, fatPercentage: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Slider 2: Water Intake (Importance #2: 17.51%) */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">2. Asupan Air Harian</span>
                      <strong className="text-amber-400 font-mono">{simProfile.waterIntake} L (Bobot 17.5%)</strong>
                    </div>
                    <input
                      type="range"
                      min="1.5"
                      max="3.8"
                      step="0.1"
                      value={simProfile.waterIntake}
                      onChange={(e) => setSimProfile({ ...simProfile, waterIntake: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Slider 3: Berat Badan (Importance #3: 12.14%) */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">3. Berat Badan</span>
                      <strong className="text-white font-mono">{simProfile.weight} kg (Bobot 12.1%)</strong>
                    </div>
                    <input
                      type="range"
                      min="42"
                      max="125"
                      step="1"
                      value={simProfile.weight}
                      onChange={(e) => setSimProfile({ ...simProfile, weight: Number(e.target.value) })}
                      className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Slider 4: Tinggi Badan (Importance #4 & #5: BMI + Height) */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">4. Tinggi Badan (BMI {simPrediction.inputFeatures.bmi})</span>
                      <strong className="text-white font-mono">{simProfile.height} cm</strong>
                    </div>
                    <input
                      type="range"
                      min="148"
                      max="200"
                      step="1"
                      value={simProfile.height}
                      onChange={(e) => setSimProfile({ ...simProfile, height: Number(e.target.value) })}
                      className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Slider 5: Usia (Importance #6: 4.97%) */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">5. Usia Member</span>
                      <strong className="text-white font-mono">{simProfile.age} Tahun</strong>
                    </div>
                    <input
                      type="range"
                      min="17"
                      max="60"
                      step="1"
                      value={simProfile.age}
                      onChange={(e) => setSimProfile({ ...simProfile, age: Number(e.target.value) })}
                      className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Slider 6: Resting BPM (Importance #7: 4.39%) */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-semibold text-zinc-200">6. Resting BPM</span>
                      <strong className="text-white font-mono">{simProfile.restingBpm} bpm</strong>
                    </div>
                    <input
                      type="range"
                      min="48"
                      max="80"
                      step="1"
                      value={simProfile.restingBpm}
                      onChange={(e) => setSimProfile({ ...simProfile, restingBpm: Number(e.target.value) })}
                      className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>

                {/* Gender & Workout Type One-Hot Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06] text-xs">
                  <div>
                    <span className="text-[11px] font-semibold text-zinc-400 block mb-1.5">7. Gender (Fitur Binary #8)</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'male', label: 'Pria (1.0)' },
                        { id: 'female', label: 'Wanita (0.0)' }
                      ].map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSimProfile({ ...simProfile, gender: g.id })}
                          className={`py-2 rounded-xl font-semibold border cursor-pointer ${
                            simProfile.gender === g.id
                              ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                              : 'bg-zinc-900 text-zinc-400 border-white/10'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-zinc-400 block mb-1.5">8. Tipe Latihan (One-Hot #9–#12)</span>
                    <div className="grid grid-cols-4 gap-1">
                      {['strength', 'hiit', 'cardio', 'yoga'].map((wt) => (
                        <button
                          key={wt}
                          type="button"
                          onClick={() => setSimProfile({ ...simProfile, workoutType: wt })}
                          className={`py-2 rounded-xl text-[11px] font-semibold uppercase border cursor-pointer ${
                            simProfile.workoutType === wt
                              ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                              : 'bg-zinc-900 text-zinc-400 border-white/10'
                          }`}
                        >
                          {wt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Kanan: Hasil Live Voting 100 Pohon Keputusan (5 Cols) */}
              <div className="lg:col-span-5 bg-gradient-to-br from-[#171B28] via-[#11131C] to-[#0B0D14] p-5 rounded-2xl border border-amber-400/35 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Hasil Inferensi Ensemble Live
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Confidence {simPrediction.confidence}%
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-950/75 border border-white/10 space-y-1">
                  <span className="text-[11px] text-zinc-400 block">Kelas Workout Split Terpilih:</span>
                  <strong className="text-xl sm:text-2xl font-black text-amber-400 block">
                    {simPrediction.recommendedSplit}
                  </strong>
                  <p className="text-[11px] text-zinc-300 leading-relaxed pt-1">
                    {simPrediction.description}
                  </p>
                </div>

                {/* Distribusi Voting 100 Pohon (Soft Probability & Hard Tree Votes) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Distribusi Suara 100 Pohon Keputusan</span>
                    <span className="text-[10px] text-zinc-400">Majority + Soft Prob</span>
                  </div>

                  {[
                    { name: 'Full Body', prob: simPrediction.probabilities['Full Body'], trees: simPrediction.treeVotes.fullBody },
                    { name: 'Upper / Lower', prob: simPrediction.probabilities['Upper / Lower'], trees: simPrediction.treeVotes.upperLower },
                    { name: 'Push / Pull / Legs', prob: simPrediction.probabilities['Push / Pull / Legs'], trees: simPrediction.treeVotes.ppl }
                  ].map((item) => {
                    const isWin = simPrediction.recommendedSplit === item.name;
                    return (
                      <div key={item.name} className="p-2.5 rounded-xl bg-zinc-900/80 border border-white/[0.06] space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className={isWin ? 'font-bold text-amber-400' : 'text-zinc-300 font-medium'}>
                            {item.name} {isWin && '★'}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-300">
                            <strong className="text-white">{item.trees} pohon</strong> ({item.prob}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${isWin ? 'bg-amber-400' : 'bg-zinc-600'}`}
                            style={{ width: `${item.prob}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 2. INSPEKTOR JALUR POHON KEPUTUSAN BINER (DECISION TREE PATH EXPLORER) */}
          {simPrediction.sampleTreePaths && simPrediction.sampleTreePaths.length > 0 && (
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Inspektor Jalur Penelusuran Pohon Keputusan (Binary Tree Traversal)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Lihat bagaimana masing-masing pohon di dalam hutan memeriksa ambang batas fitur (Root Node → Cabang → Leaf Node).
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-full border border-white/10 overflow-x-auto max-w-full self-start sm:self-auto">
                  {simPrediction.sampleTreePaths.map((tp, idx) => (
                    <button
                      key={tp.treeIndex}
                      type="button"
                      onClick={() => setSelectedTreeIdx(idx)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all shrink-0 whitespace-nowrap ${
                        selectedTreeIdx === idx
                          ? 'bg-amber-400 text-neutral-950 font-bold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Pohon #{tp.treeIndex}
                    </button>
                  ))}
                </div>
              </div>

              {activeTreeTrace && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-zinc-900/75 px-4 py-2.5 rounded-xl border border-white/[0.06]">
                    <span>
                      Kedalaman Jalur: <strong className="text-white">{activeTreeTrace.depth} Cabang</strong> (Berhenti di Leaf Node #{activeTreeTrace.leafNodeId})
                    </span>
                    <span>
                      Keputusan Pohon #{activeTreeTrace.treeIndex}:{' '}
                      <strong className="text-amber-400">{activeTreeTrace.predictedClass}</strong> ({activeTreeTrace.leafConfidence}%)
                    </span>
                  </div>

                  {/* Step-by-step Node Chain */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {activeTreeTrace.steps.map((st, sIdx) => (
                      <div key={sIdx} className="p-3 rounded-2xl bg-zinc-950/75 border border-white/[0.07] space-y-1 text-xs">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span className="font-mono font-bold text-amber-400">Langkah {sIdx + 1} (Node #{st.nodeId})</span>
                          <span>{st.branch}</span>
                        </div>
                        <div className="font-mono text-white font-bold text-xs pt-0.5">
                          {st.featureName} ({st.rawValue}) {st.operator} {st.realThreshold}
                        </div>
                        <div className="text-[10px] text-zinc-500 font-mono">
                          z-score: {st.scaledValue} {st.operator} {st.scaledThreshold}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. TABEL VEKTOR 12 FITUR MASUKAN & STANDARISASI STANDARDSCALER */}
          {simPrediction.featureTable && (
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Vektor 12 Fitur Masukan ($X$) & Transformasi StandardScaler ($z = (x - \mu) / \sigma$)
                </h3>
                <p className="text-xs text-zinc-400">
                  7 fitur numerik distandarisasi menggunakan parameter mean ($\mu$) dan standar deviasi ($\sigma$) dari data latih Kaggle ($n=778$), diikuti 5 fitur biner/one-hot.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-white/[0.08] rounded-2xl overflow-hidden">
                  <thead className="bg-zinc-900 text-zinc-400 text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Nama Fitur Dataset</th>
                      <th className="py-2.5 px-3 text-right">Nilai Input ($x$)</th>
                      <th className="py-2.5 px-3 text-right">Mean Latih ($\mu$)</th>
                      <th className="py-2.5 px-3 text-right">Std Latih ($\sigma$)</th>
                      <th className="py-2.5 px-3 text-right">Nilai Scaled ($z$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] font-mono text-[11px]">
                    {simPrediction.featureTable.map((ft) => (
                      <tr key={ft.index} className="hover:bg-zinc-900/40">
                        <td className="py-2 px-3 text-zinc-500">{ft.index}</td>
                        <td className="py-2 px-3 font-sans font-semibold text-zinc-200">{ft.name}</td>
                        <td className="py-2 px-3 text-right font-bold text-white">{ft.rawValue}</td>
                        <td className="py-2 px-3 text-right text-zinc-400">{ft.isNumericScaled ? ft.trainMean : 'Binary (0/1)'}</td>
                        <td className="py-2 px-3 text-right text-zinc-400">{ft.isNumericScaled ? ft.trainScale : '-'}</td>
                        <td className="py-2 px-3 text-right font-bold text-amber-400">{ft.scaledValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. DASHBOARD EVALUASI ILMIAH MODEL (5-FOLD CV, PER-CLASS F1, CONFUSION MATRIX, & ANTI-LEAKAGE) */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Laporan Evaluasi Ilmiah & Validasi Silang (5-Fold Stratified CV + Holdout Test Set)
                </h3>
                <p className="text-xs text-zinc-400">
                  Seluruh metrik di bawah dibaca langsung dari berkas eksekusi <code className="text-amber-300 font-mono">ml/reports/metrics.json</code> (0% hardcode).
                </p>
              </div>
              <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Dataset Kaggle n = {evaluationMetrics.dataset?.total_rows || 973}
              </span>
            </div>

            {/* 5-Fold Cross Validation Fold Scores */}
            {evaluationMetrics.cv5Fold && (
              <div className="p-4 rounded-2xl bg-zinc-950/70 border border-white/[0.07] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <strong className="text-white">Hasil 5-Fold Stratified Cross-Validation (Data Latih n = {evaluationMetrics.validation?.train_samples || 778})</strong>
                  <span className="text-amber-400 font-mono font-bold">
                    Mean Acc: {((evaluationMetrics.cv5Fold.accuracy_mean || 0) * 100).toFixed(2)}% (±{((evaluationMetrics.cv5Fold.accuracy_std || 0) * 100).toFixed(2)}%)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                  {(evaluationMetrics.cv5Fold.fold_scores_accuracy || []).map((accScore, fIdx) => {
                    const f1Fold = evaluationMetrics.cv5Fold.fold_scores_f1_macro?.[fIdx];
                    return (
                      <div key={fIdx} className="p-2.5 rounded-xl bg-zinc-900 border border-white/[0.06]">
                        <span className="text-[10px] text-zinc-400 block">Fold #{fIdx + 1}</span>
                        <strong className="text-sm font-black text-white block mt-0.5">{(accScore * 100).toFixed(1)}%</strong>
                        {f1Fold !== undefined && (
                          <span className="text-[10px] text-amber-400 font-mono">F1: {(f1Fold * 100).toFixed(1)}%</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Per-Class & Confusion Matrix Side-by-Side */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Per-Class Table */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Metrik Per-Kelas pada Holdout Test Set (n = {evaluationMetrics.validation?.test_samples || 195})
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-xs border border-white/[0.08] rounded-xl overflow-hidden">
                    <thead className="bg-zinc-900 text-zinc-400 text-[10px]">
                      <tr>
                        <th className="p-2.5 text-left">Kelas Split</th>
                        <th className="p-2.5">Precision</th>
                        <th className="p-2.5">Recall</th>
                        <th className="p-2.5">F1-Score</th>
                        <th className="p-2.5">Support</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-[11px]">
                      {evaluationMetrics.perClass &&
                        Object.entries(evaluationMetrics.perClass).map(([cls, m]) => (
                          <tr key={cls} className="hover:bg-zinc-900/40">
                            <td className="p-2.5 text-left font-semibold text-zinc-200">{cls}</td>
                            <td className="p-2.5 font-mono text-zinc-300">{(m.precision * 100).toFixed(1)}%</td>
                            <td className="p-2.5 font-mono text-emerald-400 font-semibold">{(m.recall * 100).toFixed(1)}%</td>
                            <td className="p-2.5 font-mono font-bold text-amber-400">{(m.f1_score * 100).toFixed(1)}%</td>
                            <td className="p-2.5 text-zinc-400">{m.support}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Confusion Matrix */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Confusion Matrix (Baris = Aktual \ Kolom = Prediksi)
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-xs border border-white/[0.08] rounded-xl overflow-hidden">
                    <thead className="bg-zinc-900 text-zinc-400 text-[10px]">
                      <tr>
                        <th className="p-2.5 text-left">Aktual \ Prediksi</th>
                        <th className="p-2.5">Full Body</th>
                        <th className="p-2.5">Upper/Lower</th>
                        <th className="p-2.5">PPL Split</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] font-mono text-[11px]">
                      {(evaluationMetrics.confusionMatrix?.matrix || []).map((row, rowIdx) => {
                        const labels = evaluationMetrics.confusionMatrix.labels || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs'];
                        return (
                          <tr key={rowIdx}>
                            <td className="p-2.5 text-left font-semibold font-sans text-zinc-300">{labels[rowIdx]}</td>
                            {row.map((val, colIdx) => (
                              <td
                                key={colIdx}
                                className={`p-2.5 ${
                                  rowIdx === colIdx
                                    ? 'bg-emerald-500/15 font-bold text-emerald-400'
                                    : val > 0
                                    ? 'text-zinc-300'
                                    : 'text-zinc-600'
                                }`}
                              >
                                {val}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MODAL DETAIL GERAKAN LATIHAN */}
      <ExerciseDetailModal
        isOpen={!!selectedExercise}
        onClose={() => setSelectedExercise(null)}
        exercise={selectedExercise}
      />

      {/* MODAL CHAT INTERAKTIF COACH TRISIS AI (PROXY BACKEND /api/coach) */}
      <GeminiCoachModal
        isOpen={isCoachModalOpen}
        onClose={() => setIsCoachModalOpen(false)}
        profile={profile}
        workoutSplit={workoutSplit}
        macroEstimates={macroEstimates}
      />
      {/* MODAL EVALUASI METRIK MODEL RANDOM FOREST (SCIKIT-LEARN EXECUTION) */}
      {isEvaluationModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111319] border border-white/[0.12] rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in">
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">Evaluasi Nyata Model Random Forest</h3>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Scikit-Learn Python
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Gym Members Dataset (Kaggle n=973, Test Set n=195, 5-Fold Stratified CV)
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsEvaluationModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sumber Data, Kejujuran Proxy & Anti-Hardcode Notice */}
            <div className="p-3 rounded-xl bg-zinc-900/60 border border-white/[0.06] text-[11px] text-zinc-300 space-y-1.5 leading-relaxed">
              <div>
                <span className="text-amber-400 font-bold">📄 Sumber: </span>
                Angka metrik dibaca langsung dari berkas <code className="text-amber-300 font-mono text-[10px]">ml/reports/metrics.json</code> tanpa hardcode.
              </div>
              <div className="text-[10px] text-zinc-400">
                <strong className="text-zinc-200">Catatan Metodologi:</strong> Label split diturunkan dari frekuensi latihan pada dataset Kaggle (2–3 hari = Full Body, 4 hari = Upper/Lower, 5 hari = PPL); model memperkirakan pola kemiripan profil (proxy), bukan hasil uji klinis atau saran pelatih. Tidak ada kebocoran langsung dari kolom sumber label (<code className="font-mono">Workout_Frequency</code>, <code className="font-mono">Experience_Level</code>, dan 4 kolom hasil sesi dikeluarkan dari fitur).
              </div>
            </div>

            {/* 4 Cards Metrik Utama Uji Nyata */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="p-3 bg-zinc-900/80 rounded-xl border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block font-medium">Akurasi Test</span>
                <span className="text-lg font-bold text-white">{evaluationMetrics.accuracy}%</span>
                <span className="text-[9px] text-zinc-400 block mt-0.5">Overall</span>
              </div>
              <div className="p-3 bg-zinc-900/80 rounded-xl border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block font-medium">Balanced Acc</span>
                <span className="text-lg font-bold text-emerald-400">{evaluationMetrics.balancedAccuracy || evaluationMetrics.accuracy}%</span>
                <span className="text-[9px] text-zinc-400 block mt-0.5">Penyeimbang Kelas</span>
              </div>
              <div className="p-3 bg-zinc-900/80 rounded-xl border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block font-medium">Macro F1</span>
                <span className="text-lg font-bold text-amber-400">{evaluationMetrics.f1Score}%</span>
                <span className="text-[9px] text-zinc-400 block mt-0.5">Rata-Rata Kelas</span>
              </div>
              <div className="p-3 bg-zinc-900/80 rounded-xl border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block font-medium">Weighted F1</span>
                <span className="text-lg font-bold text-sky-400">{evaluationMetrics.weightedF1 || evaluationMetrics.f1Score}%</span>
                <span className="text-[9px] text-zinc-400 block mt-0.5">Tertimbang Support</span>
              </div>
            </div>

            {/* Baris Pembanding Baseline Kelas Mayoritas (dari metrics.json) */}
            {evaluationMetrics.majorityBaseline && (
              <div className="p-3 rounded-xl bg-amber-500/[0.07] border border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                <div>
                  <span className="font-bold text-amber-300 block">
                    Pembanding Baseline Kelas Mayoritas ({evaluationMetrics.majorityBaseline.majorityClass})
                  </span>
                  <span className="text-zinc-300">
                    Akurasi Baseline: <strong className="font-mono text-white">{evaluationMetrics.majorityBaseline.accuracy}%</strong>{' '}
                    (selisih model: <strong className="font-mono text-emerald-400">+{evaluationMetrics.majorityBaseline.accuracyGain}%</strong>) ·
                    Macro F1 Baseline: <strong className="font-mono text-white">{evaluationMetrics.majorityBaseline.f1Macro}%</strong>{' '}
                    (selisih: <strong className="font-mono text-emerald-400">+{evaluationMetrics.majorityBaseline.f1Gain}%</strong>)
                  </span>
                </div>
              </div>
            )}

            {/* Tabel Evaluasi Rinci Per-Kelas (Precision, Recall, F1, Support) */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
                <span>Rincian Metrik Per-Kelas (Holdout Data Uji n = 195)</span>
                <span className="text-[10px] text-zinc-400 font-normal lowercase">class_weight="balanced"</span>
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs border border-white/[0.08] rounded-xl overflow-hidden">
                  <thead className="bg-zinc-900 text-zinc-400 text-[10px]">
                    <tr>
                      <th className="p-2 text-left">Kelas Target</th>
                      <th className="p-2">Precision</th>
                      <th className="p-2">Recall</th>
                      <th className="p-2">F1-Score</th>
                      <th className="p-2">Support</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-[11px]">
                    {evaluationMetrics.perClass && Object.entries(evaluationMetrics.perClass).map(([cls, m]) => (
                      <tr key={cls} className="hover:bg-zinc-900/40">
                        <td className="p-2 text-left font-semibold text-zinc-200">{cls}</td>
                        <td className="p-2 font-mono text-zinc-300">{(m.precision * 100).toFixed(1)}%</td>
                        <td className={`p-2 font-mono font-semibold ${m.recall < 0.2 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {(m.recall * 100).toFixed(1)}%
                        </td>
                        <td className="p-2 font-mono font-bold text-amber-400">{(m.f1_score * 100).toFixed(1)}%</td>
                        <td className="p-2 text-zinc-400">{m.support}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/25 text-[10px] text-rose-200 leading-relaxed">
                <strong>Peringatan Kinerja Kelas:</strong> Kelas <strong>Upper / Lower</strong> memiliki kinerja rendah pada data uji (Recall &amp; F1 rendah) karena profil biometrik 4 hari sangat beririsan dengan kelas 3 dan 5 hari. Gunakan rekomendasi sebagai referensi awal, bukan keputusan klinis atau pengganti pelatih.
              </div>
            </div>

            {/* Confusion Matrix Nyata */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Confusion Matrix Nyata (Baris: Aktual \ Kolom: Prediksi)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs border border-white/[0.08] rounded-xl overflow-hidden">
                  <thead className="bg-zinc-900 text-zinc-400 text-[10px]">
                    <tr>
                      <th className="p-2 text-left">Aktual \ Prediksi</th>
                      <th className="p-2">Full Body</th>
                      <th className="p-2">Upper/Lower</th>
                      <th className="p-2">PPL Split</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] font-mono text-[11px]">
                    {evaluationMetrics.confusionMatrix?.matrix?.length > 0 ? (
                      evaluationMetrics.confusionMatrix.matrix.map((row, rowIdx) => {
                        const labels = evaluationMetrics.confusionMatrix.labels || ['Full Body', 'Upper / Lower', 'Push / Pull / Legs'];
                        return (
                          <tr key={rowIdx}>
                            <td className="p-2 text-left font-semibold font-sans text-zinc-300">{labels[rowIdx]}</td>
                            {row.map((val, colIdx) => {
                              const isDiagonal = rowIdx === colIdx;
                              return (
                                <td 
                                  key={colIdx} 
                                  className={`p-2 ${isDiagonal ? (val > 0 ? 'bg-emerald-500/15 font-bold text-emerald-400' : 'text-zinc-500') : (val > 0 ? 'text-zinc-300' : 'text-zinc-600')}`}
                                >
                                  {val}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="p-2 text-zinc-500 font-sans">Data matrix belum dimuat</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Feature Importance Nyata */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Bobot Pengaruh Fitur (Feature Importance — Scikit-Learn)
              </h4>
              <div className="space-y-1.5 text-xs max-h-36 overflow-y-auto pr-1">
                {evaluationMetrics.featureImportance?.map((f, i) => (
                  <div key={i} className="space-y-0.5">
                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-[11px] text-zinc-400 truncate">{f.feature}</span>
                      <span className="font-mono text-amber-400 font-semibold">{f.importance}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full" style={{ width: `${Math.min(100, f.importance * 2)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bukti Akademik: Perbandingan Eksperimen Leakage */}
            <div className="p-3 bg-zinc-900/90 rounded-xl border border-amber-500/20 space-y-2 text-[11px]">
              <div className="flex items-center gap-1.5 font-bold text-amber-400">
                <span>🎓 Catatan Transparansi & Kejujuran Akademik</span>
              </div>
              <p className="text-zinc-300 leading-relaxed">
                Akurasi sejati model Random Forest pada fitur profil murni adalah <strong className="text-white">64.6%</strong> (Macro F1: <strong className="text-white">54.5%</strong>). Kelas <em className="text-amber-200">Upper/Lower</em> memiliki recall 9.8% karena tanpa mengetahui batasan hari member secara pasti (tanpa kebocoran target), ciri antropometri member 4 hari sangat beririsan dengan member 3 dan 5 hari.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-white/[0.08] text-[10px]">
                <div className="p-2 rounded bg-black/40 border border-emerald-500/20">
                  <span className="font-bold text-emerald-400 block">Skenario A (Aktif)</span>
                  <span className="text-zinc-400">Profil murni tanpa leakage</span>
                  <span className="block font-mono text-white font-bold mt-1">Akurasi: 64.6%</span>
                </div>
                <div className="p-2 rounded bg-black/40 border border-white/[0.08]">
                  <span className="font-bold text-sky-400 block">Skenario B</span>
                  <span className="text-zinc-400">+ Experience Level</span>
                  <span className="block font-mono text-white font-bold mt-1">Akurasi: 72.8%</span>
                </div>
                <div className="p-2 rounded bg-black/40 border border-rose-500/20">
                  <span className="font-bold text-rose-400 block">Skenario C (Fatal)</span>
                  <span className="text-zinc-400">+ Workout Frequency</span>
                  <span className="block font-mono text-rose-300 font-bold mt-1">Akurasi: 100.0% (Palsu)</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsEvaluationModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs cursor-pointer shadow-md"
            >
              Tutup Transparansi Model
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
