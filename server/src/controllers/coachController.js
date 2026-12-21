/**
 * Coach AI Controller (Server-Side Proxy untuk Google Gemini API)
 * Kunci API GEMINI_API_KEY hanya dibaca dari environment server —
 * tidak pernah dikirim ke browser atau masuk ke bundle frontend.
 */

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

function getServerGeminiKey() {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

function buildFallbackAnalysis({ profile = {}, workoutSplit = {}, macroEstimates = {} }) {
  const goalLabel =
    profile.fitnessGoal === 'fat_loss'
      ? 'Penurunan Lemak Tubuh (Fat Loss)'
      : profile.fitnessGoal === 'muscle_building'
      ? 'Membangun Massa Otot (Hypertrophy)'
      : 'Kebugaran Umum & Stamina';

  const memberName = profile.fullName || profile.name || 'Member Trisis';
  const heightVal = profile.height || profile.heightCm || 172;
  const weightVal = profile.weight || profile.weightKg || 68;
  const daysVal = profile.daysPerWeek || 4;
  const splitName = workoutSplit.splitName || 'Program Latihan Terjadwal';
  const calories = macroEstimates.targetCalories || 2200;
  const proteinGrams = macroEstimates?.macros?.protein?.grams || 130;

  return `### Evaluasi Biometrik & Kesesuaian Program
Halo **${memberName}**! Dengan target utama **${goalLabel}**, tinggi **${heightVal} cm** dan berat **${weightVal} kg**, program latihan **${splitName}** dapat disesuaikan dengan jadwal **${daysVal} hari per minggu**.

---

### Strategi Makronutrisi & Jam Makan (${calories} kkal)
- **Target Protein (${proteinGrams}g):** Bagikan asupan protein secara merata dalam 3–4 kali makan utama untuk membantu pemulihan otot.
- **Pra-Latihan:** Konsumsi karbohidrat mudah serap (pisang, roti gandum, atau nasi porsi sedang) 45–60 menit sebelum latihan.
- **Pemulihan Pasca-Latihan:** Kombinasikan protein rendah lemak dengan karbohidrat kompleks dan hidrasi cukup.

---

### Variasi Pangan Lokal Bergizi
- **Telur Utuh & Putih Telur** sebagai sumber protein terjangkau.
- **Tempe & Tahu** (dikukus/panggang) sebagai sumber protein nabati dan serat.
- **Ikan Tongkol, Kembung, atau Nila** untuk variasi protein hewani dan lemak sehat.

---

> *Catatan: Respon ini dihasilkan dari Smart Knowledge Base lokal server (non-LLM) karena GEMINI_API_KEY belum diaktifkan di server. Estimasi ini bukan pengganti konsultasi pelatih bersertifikat atau ahli gizi klinis.*`;
}

function buildFallbackChatReply(question, context = {}) {
  const q = String(question || '').toLowerCase();
  const calories = context?.macroEstimates?.targetCalories || 2200;

  if (q.includes('istirahat') || q.includes('jeda') || q.includes('rest')) {
    return 'Untuk latihan hipertrofi/kekuatan, jeda istirahat umum adalah 90–120 detik untuk gerakan compound (Squat, Bench Press, Deadlift) dan 60–90 detik untuk gerakan isolasi (Bicep Curl, Lateral Raise).';
  }
  if (q.includes('ayam') || q.includes('ganti') || q.includes('substitusi')) {
    return 'Alternatif protein tinggi pengganti dada ayam: 100g dada ayam kurang lebih setara proteinnya dengan 120g ikan nila/tongkol, 4 putih telur + 1 telur utuh, atau 150g tempe padat.';
  }
  if (q.includes('kopi') || q.includes('pre workout') || q.includes('minum')) {
    return 'Kopi hitam tanpa gula 30–45 menit sebelum latihan umumnya membantu fokus dan kewaspadaan, selama tidak mengganggu tidur atau memicu keluhan lambung/jantung.';
  }
  if (q.includes('doms') || q.includes('pegal') || q.includes('nyeri')) {
    return 'Untuk membantu meredakan pegal (DOMS) setelah latihan: lakukan pemulihan aktif ringan (jalan kaki/mobilitas), pastikan asupan protein dan cairan tercukupi, serta tidur 7–8 jam. Hentikan latihan jika nyeri tajam pada sendi.';
  }

  return `Dengan estimasi target energi ${calories} kkal/hari, fokus utama adalah konsistensi latihan, kecukupan protein harian, teknik gerakan yang aman, dan istirahat cukup. Konsultasikan keluhan khusus dengan pelatih atau tenaga kesehatan.`;
}

async function callGeminiServer(contents, maxOutputTokens = 700) {
  const apiKey = getServerGeminiKey();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens
      }
    })
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
}

export function getCoachStatus(req, res) {
  const configured = Boolean(getServerGeminiKey());
  return res.json({
    success: true,
    configured,
    mode: configured ? 'GEMINI_SERVER' : 'SMART_FALLBACK'
  });
}

export async function handleCoachRequest(req, res) {
  try {
    const {
      mode = 'chat',
      question = '',
      profile = {},
      workoutSplit = {},
      macroEstimates = {},
      history = []
    } = req.body || {};

    if (mode === 'analyze') {
      const prompt = `Anda adalah "Coach Trisis AI", asisten kebugaran untuk aplikasi Trisis Gym di Indonesia.
Profil member: Usia ${profile.age || 23} thn, Gender ${profile.gender === 'female' ? 'Wanita' : 'Pria'}, BB ${profile.weight || 68} kg, TB ${profile.height || 172} cm, Goal ${profile.fitnessGoal || 'general_fitness'}, Frekuensi ${profile.daysPerWeek || 4} hari/minggu.
Program split: ${workoutSplit.splitName || 'Full Body'}.
Target nutrisi estimasi: ${macroEstimates.targetCalories || 2200} kkal (Protein ${macroEstimates?.macros?.protein?.grams || 130}g, Karbo ${macroEstimates?.macros?.carbs?.grams || 220}g, Lemak ${macroEstimates?.macros?.fat?.grams || 60}g).
Berikan saran kebugaran ringkas, praktis, dalam Bahasa Indonesia yang jelas, serta sertakan pengingat bahwa ini bukan saran medis klinis.`;

      const geminiText = await callGeminiServer([{ parts: [{ text: prompt }] }], 1000).catch(() => null);
      if (geminiText) {
        return res.json({ success: true, source: 'GEMINI', text: geminiText });
      }
      return res.json({
        success: true,
        source: 'FALLBACK',
        text: buildFallbackAnalysis({ profile, workoutSplit, macroEstimates })
      });
    }

    const cleanQuestion = String(question || '').trim();
    if (!cleanQuestion) {
      return res.status(400).json({ success: false, message: 'Pertanyaan tidak boleh kosong.' });
    }
    if (cleanQuestion.length > 1000) {
      return res.status(400).json({ success: false, message: 'Pertanyaan terlalu panjang (maksimal 1000 karakter).' });
    }

    const systemContext = `Anda adalah "Coach Trisis AI", asisten kebugaran di Trisis Gym. Goal member: ${profile.fitnessGoal || 'kebugaran umum'}, Target Kalori estimasi: ${macroEstimates.targetCalories || 2200} kkal, Split: ${workoutSplit.splitName || 'terjadwal'}. Jawab ringkas dalam Bahasa Indonesia tanpa membuat diagnosis medis.`;

    const safeHistory = Array.isArray(history)
      ? history.slice(-8).map((item) => ({
          role: item?.role === 'user' ? 'user' : 'model',
          parts: [{ text: String(item?.text || '').slice(0, 800) }]
        }))
      : [];

    const contents = [
      ...safeHistory,
      { role: 'user', parts: [{ text: `${systemContext}\n\nPertanyaan: ${cleanQuestion}` }] }
    ];

    const geminiReply = await callGeminiServer(contents, 600).catch(() => null);
    if (geminiReply) {
      return res.json({ success: true, source: 'GEMINI', reply: geminiReply });
    }

    return res.json({
      success: true,
      source: 'FALLBACK',
      reply: buildFallbackChatReply(cleanQuestion, { profile, workoutSplit, macroEstimates })
    });
  } catch (error) {
    console.error('[CoachController Error]:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses permintaan Coach AI di server.'
    });
  }
}
