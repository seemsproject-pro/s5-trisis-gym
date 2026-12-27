/**
 * Coach AI Service — Trisis Gym Member App
 * Seluruh percakapan Coach AI diproses melalui endpoint server (/api/coach).
 */

import { apiService } from './apiService';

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
      provider: res?.provider || 'CONVERSATIONAL_COACH',
      model: res?.model || 'trisis-conversational-coach',
      mode: res?.mode || 'CONVERSATIONAL_COACH'
    };
  } catch {
    return {
      configured: false,
      provider: 'CONVERSATIONAL_COACH',
      model: 'trisis-conversational-coach',
      mode: 'CONVERSATIONAL_COACH'
    };
  }
}

export async function generateGeminiCoachAnalysis({ profile, workoutSplit, macroEstimates }) {
  const res = await apiService.callCoach({
    mode: 'analyze',
    profile,
    workoutSplit,
    macroEstimates
  });
  return {
    success: true,
    source: res?.source || 'COACH_ENGINE',
    text: res?.text || ''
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
        source: res.source || 'COACH_ENGINE',
        model: res.model || null,
        reply: res.reply
      };
    }
  } catch (err) {
    if (err?.status === 429) {
      return {
        success: false,
        source: 'RATE_LIMITED',
        reply: err.message || 'Batas pesan tercapai sementara. Tunggu sebentar lalu kirim lagi ya!'
      };
    }
    throw err;
  }

  throw new Error('Tidak dapat terhubung ke server Coach AI.');
}
