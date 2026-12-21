/**
 * Coach AI Service — Trisis Gym Member App
 * Seluruh panggilan ke Google Gemini kini diproxy melalui backend (/api/coach).
 * Tidak ada API key Gemini (VITE_GEMINI_API_KEY) maupun panggilan langsung ke
 * generativelanguage.googleapis.com dari browser.
 */

import { apiService } from './apiService';

// Bersihkan sisa API key lama di localStorage jika pernah tersimpan sebelumnya
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('trisis_gemini_api_key');
  }
} catch {
  // ignore
}

export async function fetchCoachServerStatus() {
  try {
    const res = await apiService.getCoachStatus();
    return {
      configured: Boolean(res?.configured),
      mode: res?.mode || 'SMART_FALLBACK'
    };
  } catch {
    return { configured: false, mode: 'SMART_FALLBACK' };
  }
}

export async function generateGeminiCoachAnalysis({ profile, workoutSplit, macroEstimates }) {
  try {
    const res = await apiService.callCoach({
      mode: 'analyze',
      profile,
      workoutSplit,
      macroEstimates
    });
    if (res?.success && res?.text) {
      return {
        success: true,
        source: res.source || 'FALLBACK',
        text: res.text
      };
    }
  } catch (err) {
    if (err?.status === 429) {
      throw err;
    }
  }

  return {
    success: true,
    source: 'FALLBACK',
    text: generateOfflineFallbackAnalysis({ profile, workoutSplit, macroEstimates })
  };
}

export async function askGeminiCoach(question, context, history = []) {
  try {
    const res = await apiService.callCoach({
      mode: 'chat',
      question,
      profile: context?.profile,
      workoutSplit: context?.workoutSplit,
      macroEstimates: context?.macroEstimates,
      history
    });
    if (res?.success && res?.reply) {
      return {
        success: true,
        source: res.source || 'FALLBACK',
        reply: res.reply
      };
    }
  } catch (err) {
    if (err?.status === 429) {
      return {
        success: false,
        source: 'RATE_LIMITED',
        reply: err.message || 'Batas permintaan Coach AI tercapai. Silakan tunggu 1 menit.'
      };
    }
  }

  return {
    success: true,
    source: 'FALLBACK',
    reply: generateOfflineFallbackReply(question, context)
  };
}

function generateOfflineFallbackAnalysis({ profile = {}, workoutSplit = {}, macroEstimates = {} }) {
  const goalLabel =
    profile.fitnessGoal === 'fat_loss'
      ? 'Penurunan Lemak Tubuh (Fat Loss)'
      : profile.fitnessGoal === 'muscle_building'
      ? 'Membangun Massa Otot (Hypertrophy)'
      : 'Kebugaran Umum & Stamina';

  const memberName = profile.fullName || profile.name || 'Member Trisis';
  const heightVal = profile.height || profile.heightCm || 172;
  const weightVal = profile.weight || profile.weightKg || 68;

  return `### Evaluasi Biometrik & Kesesuaian Program
Halo **${memberName}**! Dengan target utama **${goalLabel}**, tinggi **${heightVal} cm**, dan berat **${weightVal} kg**, program **${workoutSplit.splitName || 'Latihan Terjadwal'}** dapat disesuaikan dengan frekuensi **${profile.daysPerWeek || 4} hari per minggu**.

---

### Strategi Makronutrisi (${macroEstimates.targetCalories || 2200} kkal)
- **Target Protein (${macroEstimates?.macros?.protein?.grams || 130}g):** Distribusikan merata ke 3–4 waktu makan utama.
- **Hidrasi & Pemulihan:** Pastikan tidur 7–8 jam dan cukup minum air putih.

> *Catatan: Mode Smart Knowledge Base (offline/server fallback). Bukan pengganti konsultasi pelatih bersertifikat atau ahli gizi klinis.*`;
}

function generateOfflineFallbackReply(question, context) {
  const q = String(question || '').toLowerCase();
  const calories = context?.macroEstimates?.targetCalories || 2200;

  if (q.includes('istirahat') || q.includes('jeda') || q.includes('rest')) {
    return 'Jeda istirahat umum adalah 90–120 detik untuk gerakan compound (Squat, Bench Press) dan 60–90 detik untuk gerakan isolasi.';
  }
  if (q.includes('ayam') || q.includes('ganti') || q.includes('substitusi')) {
    return 'Alternatif pengganti dada ayam: 120g ikan nila/tongkol, 4 putih telur + 1 telur utuh, atau 150g tempe padat.';
  }
  if (q.includes('kopi') || q.includes('pre workout') || q.includes('minum')) {
    return 'Kopi hitam tanpa gula 30–45 menit sebelum latihan umumnya membantu fokus selama tidak mengganggu tidur atau lambung.';
  }
  return `Dengan estimasi target ${calories} kkal/hari, fokuslah pada konsistensi latihan, teknik aman, dan kecukupan protein harian.`;
}
