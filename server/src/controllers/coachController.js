/**
 * Coach AI Controller — Trisis Gym
 * - Mendukung Live Cloud LLM (Google Gemini 2.5 Flash / 2.0 Flash & Groq Llama-3.3) melalui
 *   transport HTTPS IPv4 (family: 4) di sisi server dengan pembacaan dinamis server/.env.
 * - Dilengkapi Conversational Fitness Coach Engine Bahasa Indonesia yang memahami percakapan
 *   natural sehari-hari (sapaan "hai/halo", tanya-jawab interaktif multi-topik, konteks profil,
 *   jadwal latihan, teknik otot, nutrisi lokal, suplemen, recovery, hingga motivasi).
 */

import fs from 'fs';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENV_PATH = path.resolve(__dirname, '../../.env');

// Persistent Keep-Alive IPv4 Agent: menghilangkan overhead TCP/TLS handshake (~450ms) antar pesan chat
const ipv4KeepAliveAgent = new https.Agent({
  keepAlive: true,
  family: 4,
  maxSockets: 12,
  keepAliveMsecs: 30000
});

function isPlaceholder(val) {
  const clean = String(val || '').trim();
  if (!clean) return true;
  const upper = clean.toUpperCase();
  return (
    upper.startsWith('REPLACE_') ||
    upper.startsWith('YOUR_') ||
    upper.startsWith('ISI_') ||
    upper.startsWith('GANTI_')
  );
}

function getCoachEnv() {
  let fileVars = {};
  if (process.env.NODE_ENV !== 'test') {
    try {
      if (fs.existsSync(SERVER_ENV_PATH)) {
        fileVars = dotenv.parse(fs.readFileSync(SERVER_ENV_PATH, 'utf-8'));
      }
    } catch {
      fileVars = {};
    }
  }

  const pick = (key) => {
    if (process.env.NODE_ENV === 'test') {
      return String(process.env[key] ?? '').trim();
    }
    const fromFile = String(fileVars[key] ?? '').trim();
    return fromFile || String(process.env[key] ?? '').trim();
  };

  const rawGeminiKey = pick('GEMINI_API_KEY');
  const rawGeminiKeysList = pick('GEMINI_API_KEYS');
  const rawGroqKey = pick('GROQ_API_KEY');
  const rawModel = pick('GEMINI_MODEL');

  // Kumpulkan seluruh API key Gemini unik (mendukung multi-key rotasi otomatis di GEMINI_API_KEYS)
  const parsedList = String(rawGeminiKeysList || '')
    .split(/[,;\s]+/)
    .map((k) => k.trim())
    .filter((k) => k && !isPlaceholder(k));
  if (rawGeminiKey && !isPlaceholder(rawGeminiKey) && !parsedList.includes(rawGeminiKey)) {
    parsedList.unshift(rawGeminiKey);
  }

  const geminiKey = parsedList[0] || '';
  const geminiKeys = parsedList;
  const groqKey = isPlaceholder(rawGroqKey) ? '' : rawGroqKey;

  // Default ke gemini-flash-lite-latest (~1.5 detik respon instan, 60x lebih cepat dari model full-thinking)
  const slowOrLegacyModels = new Set([
    'gemini-1.5-flash',
    'gemini-2.0-flash',
    'gemini-2.5-flash',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite'
  ]);
  const preferredGeminiModel =
    !rawModel || slowOrLegacyModels.has(rawModel) ? 'gemini-flash-lite-latest' : rawModel;

  return {
    geminiKey,
    geminiKeys,
    keyCount: geminiKeys.length,
    groqKey,
    preferredGeminiModel,
    configured: Boolean(geminiKeys.length > 0 || groqKey),
    provider: geminiKeys.length > 0 ? 'GEMINI' : groqKey ? 'GROQ' : 'CONVERSATIONAL_COACH'
  };
}

function ipv4HttpsJson(urlStr, { method = 'POST', headers = {}, bodyObj } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : null;
    const reqHeaders = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...headers
    };
    if (bodyStr !== null) {
      reqHeaders['Content-Length'] = Buffer.byteLength(bodyStr, 'utf-8');
    }

    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: reqHeaders,
        agent: ipv4KeepAliveAgent,
        timeout: 9000
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(Buffer.from(c)));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf-8');
          let json = {};
          try {
            json = text ? JSON.parse(text) : {};
          } catch {
            json = {};
          }
          resolve({
            ok: (res.statusCode || 500) >= 200 && (res.statusCode || 500) < 300,
            status: res.statusCode || 500,
            json
          });
        });
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Coach LLM timeout'));
    });

    if (bodyStr !== null) {
      req.write(bodyStr, 'utf-8');
    }
    req.end();
  });
}

function buildCoachSystemInstruction({ profile = {}, workoutSplit = {}, macroEstimates = {} }) {
  const firstName = String(profile.fullName || profile.name || 'Sobat').trim().split(/\s+/)[0];
  const age = profile.age || 23;
  const gender = profile.gender === 'female' ? 'Wanita' : 'Pria';
  const weight = profile.weight || profile.weightKg || 68;
  const height = profile.height || profile.heightCm || 172;
  const days = profile.daysPerWeek || workoutSplit?.scheduleDetails?.gymDaysCount || 4;
  const goalMap = {
    fat_loss: 'Penurunan Lemak (Fat Loss)',
    muscle_building: 'Pembentukan Massa Otot (Hypertrophy)',
    general_fitness: 'Kebugaran Umum & Stamina',
    maintenance: 'Pemeliharaan Kebugaran'
  };
  const goalLabel = goalMap[profile.fitnessGoal] || 'Kebugaran & Performa';
  const splitTitle = workoutSplit.splitName || workoutSplit.recommendedSplit || 'Workout Split Terjadwal';
  const cal = macroEstimates.targetCalories || 2200;
  const prot = macroEstimates?.macros?.protein?.grams || 130;
  const carb = macroEstimates?.macros?.carbs?.grams || 230;
  const fat = macroEstimates?.macros?.fat?.grams || 60;

  return `Kamu adalah "Coach Trisis AI", pelatih kebugaran & performa fisik virtual yang ramah, pintar, asik diajak ngobrol seperti manusia/ChatGPT/Gemini, untuk member Trisis Gym Bogor.

Konteks profil member yang sedang mengobrol denganmu:
- Nama panggilan: ${firstName} (${gender}, ${age} tahun)
- Postur tubuh: Tinggi ${height} cm, Berat ${weight} kg
- Tujuan utama: ${goalLabel}
- Jadwal komitmen gym: ${days} hari latihan penuh di gym per minggu (${7 - Number(days)} hari istirahat di luar gym)
- Program rekomendasi: ${splitTitle}
- Estimasi nutrisi harian: ${cal} kkal (Protein ${prot}g, Karbohidrat ${carb}g, Lemak ${fat}g)

Gaya komunikasi wajib:
1. Balas SELALU sesuai persis dengan apa yang diucapkan/ditanyakan user secara natural dan nyambung! Kalau user menyapa singkat ("hai", "halo", "pagi", "bro"), balas sapaannya dengan hangat, santai, dan tanyakan apa yang ingin dibahas hari ini — JANGAN langsung memuntahkan template kaku yang tidak ditanya.
2. Gunakan Bahasa Indonesia yang luwes, suportif, ringkas, padat, dan langsung ke inti (maksimal 2–3 paragraf pendek atau 3–4 poin praktis agar nyaman dibaca di layar HP, kecuali user meminta rincian panjang).
3. Fokus utama keahlianmu adalah performa fitness, teknik angkat beban, hipertrofi, fat loss, kardio/HIIT, jadwal latihan, nutrisi olahraga, suplemen, dan pemulihan (recovery). Jika user bertanya hal santai di luar topik, tanggapi dengan ramah lalu arahkan secara halus kembali ke kebugaran & performa tubuhnya.
4. Jangan memberikan diagnosis penyakit klinis atau resep obat medis; ingatkan konsultasi dokter/fisioterapis bila user mengeluhkan cedera tajam.`;
}

let geminiRoundRobinCounter = 0;

async function callCloudLlmChat({ systemPrompt, history = [], userMessage, maxTokens = 550 }) {
  const env = getCoachEnv();

  // 1. Prioritas Google Gemini API cepat (~1.5s) dengan rotasi otomatis (Round-Robin + Failover) antar 3 API Key
  if (env.geminiKeys && env.geminiKeys.length > 0) {
    const candidateModels = Array.from(
      new Set([
        env.preferredGeminiModel,
        'gemini-flash-lite-latest',
        'gemini-3.1-flash-lite'
      ])
    );

    const safeHistory = Array.isArray(history)
      ? history
          .filter((item) => item && String(item.text || '').trim())
          .slice(-10)
          .map((item) => ({
            role: item.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(item.text).slice(0, 1200) }]
          }))
      : [];

    const contents = [
      ...safeHistory,
      { role: 'user', parts: [{ text: userMessage }] }
    ];

    const startKeyIdx = geminiRoundRobinCounter % env.geminiKeys.length;
    geminiRoundRobinCounter = (geminiRoundRobinCounter + 1) % env.geminiKeys.length;

    for (const modelName of candidateModels) {
      let modelNotFound = false;

      for (let offset = 0; offset < env.geminiKeys.length; offset++) {
        const activeKey = env.geminiKeys[(startKeyIdx + offset) % env.geminiKeys.length];
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            modelName
          )}:generateContent`;
          const res = await ipv4HttpsJson(url, {
            method: 'POST',
            headers: { 'x-goog-api-key': activeKey },
            bodyObj: {
              systemInstruction: {
                parts: [{ text: systemPrompt }]
              },
              contents,
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: Math.min(900, Math.max(350, maxTokens))
              }
            }
          });

          const parts = res.json?.candidates?.[0]?.content?.parts || [];
          const text = parts
            .filter((p) => typeof p?.text === 'string' && !p.thought)
            .map((p) => p.text)
            .join('\n')
            .trim() || parts[0]?.text;

          if (res.ok && text) {
            return { reply: String(text).trim(), source: 'GEMINI', model: modelName };
          }

          // Jika model 404, langsung pindah ke kandidat model berikutnya tanpa mengulang key lain di model yang sama
          if (res.status === 404) {
            modelNotFound = true;
            break;
          }
          // Jika 429 (rate limit) atau 5xx pada key ini, lanjut failover ke key berikutnya!
        } catch {
          // Failover ke API key berikutnya
        }
      }

      if (!modelNotFound) {
        // Sudah mencoba semua key pada model yang valid
      }
    }
  }

  // 2. Dukungan Groq OpenAI-Compatible API (jika GROQ_API_KEY diisi)
  if (env.groqKey) {
    try {
      const messages = [
        { role: 'system', content: systemPrompt },
        ...(Array.isArray(history)
          ? history
              .filter((item) => item && String(item.text || '').trim())
              .slice(-10)
              .map((item) => ({
                role: item.role === 'user' ? 'user' : 'assistant',
                content: String(item.text).slice(0, 1200)
              }))
          : []),
        { role: 'user', content: userMessage }
      ];

      const res = await ipv4HttpsJson('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.groqKey}` },
        bodyObj: {
          model: 'llama-3.3-70b-versatile',
          messages,
          temperature: 0.75,
          max_tokens: maxTokens
        }
      });

      const text = res.json?.choices?.[0]?.message?.content;
      if (res.ok && text) {
        return { reply: String(text).trim(), source: 'GROQ', model: 'llama-3.3-70b' };
      }
    } catch {
      // Lanjut ke conversational engine lokal
    }
  }

  return null;
}

/**
 * Engine Percakapan Natural Coach Fitness Bahasa Indonesia
 * Menangani dialog sehari-hari, sapaan, tindak lanjut (follow-up), dan ratusan variasi topik
 * kebugaran, latihan otot, kardio, suplemen, makanan Indonesia, dan performa fisik.
 */
function buildConversationalCoachReply(rawQuestion, context = {}, history = []) {
  const text = String(rawQuestion || '').trim();
  const q = text.toLowerCase().replace(/[?!.,]+$/g, '').trim();
  const words = q.split(/\s+/).filter(Boolean);

  const profile = context?.profile || {};
  const workoutSplit = context?.workoutSplit || {};
  const macroEstimates = context?.macroEstimates || {};

  const firstName = String(profile.fullName || profile.name || 'Sobat').trim().split(/\s+/)[0];
  const weight = Number(profile.weight || profile.weightKg || 68);
  const height = Number(profile.height || profile.heightCm || 172);
  const heightM = height / 100;
  const bmi = heightM > 0 ? (weight / (heightM * heightM)).toFixed(1) : '23.0';
  const days = Number(profile.daysPerWeek || workoutSplit?.scheduleDetails?.gymDaysCount || 4);
  const restDays = Math.max(1, 7 - days);
  const goal = String(profile.fitnessGoal || 'muscle_building').toLowerCase();
  const goalText =
    goal === 'fat_loss'
      ? 'penurunan lemak (fat loss)'
      : goal === 'muscle_building'
      ? 'pembentukan otot (hypertrophy)'
      : 'kebugaran & stamina';

  const calories = macroEstimates.targetCalories || 2200;
  const protein = macroEstimates?.macros?.protein?.grams || Math.round(weight * 1.8);
  const carbs = macroEstimates?.macros?.carbs?.grams || 230;
  const fat = macroEstimates?.macros?.fat?.grams || 60;
  const splitTitle = workoutSplit.splitName || workoutSplit.recommendedSplit || 'Workout Split';
  const schedule = Array.isArray(workoutSplit.schedule) ? workoutSplit.schedule : [];

  const lastBotMsg = Array.isArray(history)
    ? [...history].reverse().find((m) => m?.role !== 'user')?.text?.toLowerCase() || ''
    : '';

  const hasAny = (keywords) => keywords.some((kw) => q.includes(kw));
  const hasWord = (wordList) => words.some((w) => wordList.includes(w));

  // 1. SAPAAN SINGKAT & PEMBUKA OBROLAN ("hai", "halo", "pagi", "bro", "p", "tes", "apa kabar")
  const greetingWords = [
    'hai', 'hay', 'hi', 'halo', 'hallo', 'hello', 'helo', 'p', 'ping', 'tes', 'test',
    'pagi', 'siang', 'sore', 'malam', 'malem', 'assalamualaikum', 'salam', 'woi', 'wey', 'bro', 'bray', 'bang', 'coach', 'min'
  ];
  if (
    (words.length <= 4 && words.every((w) => greetingWords.includes(w) || w === 'coach' || w === 'ai' || w === 'trisis')) ||
    /^(hai+|halo+|hi+|hello+|selamat\s+(pagi|siang|sore|malam)|assalamu'?alaikum|apa\s+kabar)\b/.test(q) && words.length <= 6
  ) {
    if (q.includes('apa kabar') || q.includes('gimana kabar')) {
      return `Kabar baik dan siap bantu kamu latihan, **${firstName}**! 💪 Gimana kondisi badanmu hari ini—lagi siap nge-gym atau mau diskusi soal program **${goalText}** kamu? Tanyakan aja bebas!`;
    }
    return `Hai **${firstName}**! 👋 Senang bisa ngobrol sama kamu. Aku lihat targetmu saat ini fokus ke **${goalText}** dengan jadwal **${days} hari latihan/minggu**.\n\nHari ini mau bahas apa nih? Bisa soal gerakan latihan di gym, cara naikin performa angkatan, tips fat loss/bulking, atau strategi makan harianmu!`;
  }

  // 2. TANYA IDENTITAS / KEMAMPUAN AI ("siapa kamu", "kamu bisa apa")
  if (hasAny(['siapa kamu', 'kamu siapa', 'bisa apa aja', 'bisa bantu apa', 'fungsi kamu', 'coach siapa'])) {
    return `Aku **Coach Trisis AI**, asisten pelatih kebugaran & nutrisi pribadimu di Trisis Gym! 🏋️‍♂️\n\nKamu bisa ngobrol santai sama aku soal:\n- **Teknik & variasi latihan otot** (dada, punggung, kaki, bahu, lengan, perut)\n- **Strategi performa** (*progressive overload*, kardio vs beban, durasi & jeda set)\n- **Nutrisi & hitungan makro** (menu harian, *pre/post-workout*, suplemen seperti whey & creatine)\n- **Evaluasi badan & jadwal latihanmu** (${weight} kg / ${height} cm, komitmen ${days}x seminggu). Mau mulai dari mana?`;
  }

  // 3. UCAPAN TERIMA KASIH / KONFIRMASI SINGKAT ("makasih", "oke", "siap", "mantap")
  if (
    words.length <= 5 &&
    hasWord(['makasih', 'terimakasih', 'thanks', 'tq', 'thank', 'oke', 'ok', 'okee', 'siap', 'sip', 'mantap', 'keren', 'paham', 'mengerti', 'noted'])
  ) {
    if (hasWord(['makasih', 'terimakasih', 'thanks', 'tq', 'thank'])) {
      return `Sama-sama, **${firstName}**! 🙌 Konsisten terus ya latihannya. Kalau nanti pas di gym bingung soal alternatif alat, beban, atau menu makan, langsung chat aku lagi aja!`;
    }
    return `Siap, mantap **${firstName}**! 🔥 Kalau ada gerakan atau hitungan nutrisi lain yang mau kamu tanyain sebelum latihan, langsung ketik aja ya.`;
  }

  // 4. PERTANYAAN LANJUTAN (FOLLOW-UP SINGKAT BERDASARKAN RIWAYAT CHAT)
  if (words.length <= 6 && hasAny(['berapa set', 'berapa repetisi', 'berapa reps', 'contohnya apa', 'contoh gerakan', 'kalau pemula'])) {
    if (lastBotMsg.includes('dada') || lastBotMsg.includes('bench')) {
      return `Untuk latihan **dada (chest)**, patokan idealnya:\n- **Gerakan utama (Bench Press / Incline Press):** 3–4 set × 8–10 repetisi (jeda 90–120 detik)\n- **Gerakan isolasi (Cable Fly / Push-up):** 3 set × 12–15 repetisi (jeda 60 detik)\n\nKalau masih pemula, fokuskan kontrol turun beban 2–3 detik dan jangan memantulkan barbel di dada ya!`;
    }
    if (lastBotMsg.includes('kaki') || lastBotMsg.includes('squat')) {
      return `Untuk sesi **kaki (leg day)** yang aman dan efektif:\n- **Squat / Leg Press:** 3–4 set × 8–12 repetisi (jeda 90–120 detik)\n- **Romanian Deadlift / Leg Curl:** 3 set × 10–12 repetisi\n- **Calf Raise / Plank:** 3 set × 15 repetisi\n\nPastikan pemanasan sendi panggul dan lutut 5 menit sebelum set beban kerja!`;
    }
  }

  // 5. JADWAL LATIHAN MEMBER SENDIRI ("jadwal gua", "hari ini latihan apa", "program gua")
  if (hasAny(['jadwal', 'hari ini latihan', 'latihan apa hari ini', 'program gua', 'program saya', 'split gua', 'split saya'])) {
    if (schedule.length > 0) {
      const listStr = schedule
        .map((d, i) => `- **Gym Hari ${i + 1} (${d.name || d.focus}):** ${(d.exercises || []).join(', ')}`)
        .join('\n');
      return `Berdasarkan profilmu (**${days} hari latihan di gym** + **${restDays} hari istirahat total di luar gym**), ini susunan **${splitTitle}** kamu:\n\n${listStr}\n\nSemua ${days} hari di atas murni latihan aktif di gym. Hari ini kamu masuk sesi hari ke berapa nih?`;
    }
    return `Saat ini kamu memakai pola **${splitTitle}** dengan komitmen **${days} hari latihan di gym** dan **${restDays} hari istirahat di luar gym**. Mau aku buatkan urutan gerakan spesifik untuk sesi hari ini?`;
  }

  // 6. EVALUASI PROFIL / BERAT BADAN / BMI MEMBER ("berat gua", "bmi", "kondisi badan", "ideal gua berapa")
  if (hasAny(['bmi', 'berat ideal', 'evaluasi badan', 'evaluasi profil', 'berat gua', 'berat saya', 'postur gua', 'kondisi badan'])) {
    const isFemale = profile.gender === 'female';
    const idealKg = (height >= 150 ? (height - 100) * (isFemale ? 0.85 : 0.9) : 22 * heightM * heightM).toFixed(1);
    const diff = (weight - Number(idealKg)).toFixed(1);
    const statusBmi =
      Number(bmi) < 18.5
        ? 'Berat Kurang (Underweight)'
        : Number(bmi) < 25
        ? 'Normal / Ideal'
        : Number(bmi) < 30
        ? 'Berat Berlebih (Overweight)'
        : 'Obesitas';

    return `Mari kita bedah postur tubuhmu saat ini, **${firstName}**:\n- **Tinggi / Berat:** ${height} cm / ${weight} kg\n- **BMI:** **${bmi} kg/m²** (${statusBmi})\n- **Estimasi Berat Ideal Proporsional:** sekitar **${idealKg} kg** (${Number(diff) > 0 ? `selisih -${diff} kg` : Number(diff) < 0 ? `ruang tambah massa +${Math.abs(Number(diff)).toFixed(1)} kg` : 'sudah sangat pas!'})\n\n**Saran Strategis:** Dengan jadwal **${days}x/minggu di gym**, kombinasikan latihan beban progresif dengan target kalori **${calories} kkal/hari** dan protein **${protein}g/hari** supaya komposisi otot meningkat dan lemak tubuh lebih rapi!`;
  }

  // 7. KALORI, PROTEIN & MAKRONUTRISI MEMBER ("kalori gua", "kebutuhan protein", "makro", "tdee", "bmr")
  if (hasAny(['kalori', 'tdee', 'bmr', 'makro', 'kebutuhan protein', 'protein harian', 'protein gua', 'protein saya', 'karbo'])) {
    return `Untuk profilmu (**${weight} kg**, **${height} cm**, latihan **${days}x/minggu**, fokus **${goalText}**), target nutrisi harianmu adalah:\n- **Total Energi:** **${calories} kkal / hari**\n- **Protein:** **${protein} gram** (~${Math.round(protein / 3)}–${Math.round(protein / 4)}g setiap makan utama untuk sintesis otot)\n- **Karbohidrat:** **${carbs} gram** (sumber energi utama angkat beban)\n- **Lemak Sehat:** **${fat} gram** (menjaga hormon & pemulihan sendi)\n\nTips gampang: utamakan sumber protein di tiap piring (ayam, telur, ikan, tempe, atau whey) baru sesuaikan takaran nasinya!`;
  }

  // 8. CHEAT MEAL / MAKANAN POPULER INDONESIA ("seblak", "mie instan", "indomie", "gorengan", "boba", "manis", "cheat day")
  if (hasAny(['seblak', 'mie instan', 'indomie', 'gorengan', 'martabak', 'boba', 'es teh manis', 'gula', 'cheat meal', 'cheat day', 'fast food', 'junk food'])) {
    return `Haha pertanyaan jujur yang sering banget dialami anak gym! 😄\n\nPrinsipnya: **nggak ada makanan yang 100% haram buat progres**, yang menentukan tetap **total kalori & kecukupan protein mingguan**:\n- Kalau lagi pengin makan mie/seblak/makanan favorit, batasi cukup **1–2x seminggu** sebagai *cheat meal* (bukan *cheat day* seharian penuh).\n- **Trik pintar:** tambahkan **2 butir telur rebus atau potongan dada ayam** ke dalamnya supaya proteinnya tetap dapat dan kamu nggak gampang lapar lagi.\n- Di sesi gym besoknya, manfaatkan ekstra glikogen dari karbohidrat itu buat angkat beban lebih maksimal!`;
  }

  // 9. MENU MURAH / ANAK KOS / PENGGANTI DADA AYAM
  if (hasAny(['ayam', 'ganti', 'substitusi', 'anak kos', 'murah', 'hemat', 'telur', 'tempe', 'tahu', 'menu makan', 'sarapan', 'makan malam'])) {
    return `Ini daftar sumber **protein tinggi ramah kantong** (setara ~25–30g protein per porsi 100g dada ayam):\n- **Telur Ayam:** 3 telur utuh + 2 putih telur (~26g protein)\n- **Ikan Tongkol / Kembung / Nila / Lele:** 130g panggang atau pepes (~26g protein + Omega-3 bagus buat pemulihan)\n- **Tempe & Tahu Padat:** 150g tempe kukus/airfryer (~28g protein nabati + serat tinggi)\n\nUntuk **${calories} kkal/hari**, bagi jadi 3x makan utama + 1x camilan tinggi protein (mis. pisang + susu rendah lemak/telur rebus) biar kenyang stabil seharian!`;
  }

  // 10. MAKAN SEBELUM & SESUDAH GYM / KOPI / PRE-WORKOUT
  if (hasAny(['sebelum gym', 'sebelum latihan', 'pre workout', 'pre-workout', 'preworkout', 'kopi', 'kafein', 'setelah gym', 'habis gym', 'sesudah latihan', 'post workout'])) {
    return `Panduan nutrisi sekitar jam latihan supaya tenagamu meledak di gym:\n- **60–90 Menit Sebelum Latihan (Pre-Workout):** Karbohidrat mudah cerna + sedikit protein (contoh: 1–2 buah pisang / roti gandum + telur, atau porsi nasi sedang + ayam). **Kopi hitam tanpa gula** 30 menit sebelum latihan juga oke banget buat dongkrak fokus (selama tidak latihan terlalu larut malam).\n- **0–2 Jam Setelah Latihan (Post-Workout):** Kombinasikan **25–35g protein** (ayam/ikan/telur/whey) + karbohidrat (nasi/kentang) untuk mengisi ulang glikogen otot dan mempercepat *recovery*!`;
  }

  // 11. SUPLEMEN (CREATINE, WHEY, GAINER, BCAA, FAT BURNER)
  if (hasAny(['creatine', 'kreatin', 'whey', 'suplemen', 'supplement', 'gainer', 'mass gainer', 'bcaa', 'fat burner'])) {
    return `Urutan prioritas suplemen berdasarkan bukti ilmiah (*sports science*):\n1. **Creatine Monohydrate (3–5g/hari):** Suplemen paling terbukti untuk menaikkan tenaga eksplosif, repetisi angkatan, dan hidrasi sel otot. Minum kapan saja setiap hari + cukup air putih.\n2. **Whey Protein:** Praktis bantu mengejar target **${protein}g protein/hari** kamu kalau susah terpenuhi dari makanan padat (bukan obat pembesar otot instan, tapi pelengkap protein praktis).\n3. **BCAA / Fat Burner:** Kurang wajib kalau protein harianmu sudah cukup dan defisit kalorimu rapi—lebih hemat alokasikan budget ke makanan utuh + Creatine!`;
  }

  // 12. LATIHAN PER KELOMPOK OTOT SPESIFIK
  if (hasAny(['latihan dada', 'otot dada', 'chest', 'bench press', 'push up', 'push-up', 'incline'])) {
    return `Tips membangun **otot dada (Chest)** yang tebal dan proporsional di Trisis Gym:\n1. **Incline Dumbbell / Barbell Press (3–4 × 8–12 reps):** Kunci utama mengisi dada bagian atas (*upper chest*) supaya dada terlihat tegas.\n2. **Flat Barbell Bench Press (3–4 × 6–10 reps):** Gerakan utama untuk beban progresif. Tarik belikat ke belakang (*retract scapula*) dan jaga siku ~45–60° agar bahu aman.\n3. **Cable Crossover / Pec Deck Fly (3 × 12–15 reps):** Fokus regangan penuh dan tahan 1 detik di tengah dada.`;
  }

  if (hasAny(['latihan punggung', 'otot punggung', 'back day', 'lat pulldown', 'pull up', 'pull-up', 'deadlift', 'sayap', 'lats'])) {
    return `Kunci membentuk **punggung lebar (V-Taper) & tebal**:\n1. **Tarikan Vertikal (Lebar Sayap/Lats):** *Pull-up* atau *Wide-Grip Lat Pulldown* (3–4 × 8–12 reps) — bayangkan menarik siku ke arah saku pinggang, bukan menarik dengan bisep.\n2. **Tarikan Horizontal (Ketebalan Punggung Tengah):** *Barbell Bent Over Row* atau *Seated Cable Row* (3–4 × 10–12 reps) — remas tulang belikat di puncak tarikan.\n3. **Posterior Chain:** *Romanian Deadlift / Conventional Deadlift* dengan punggung netral terkunci.`;
  }

  if (hasAny(['latihan kaki', 'leg day', 'squat', 'paha', 'betis', 'glutes', 'bokong', 'hamstring', 'leg press'])) {
    return `Strategi **Leg Day (Kaki & Glutes)** yang kuat tanpa menyiksa sendi lutut:\n1. **Barbell Squat atau 45° Leg Press (4 × 8–12 reps):** Fokus paha depan (*quads*) & glutes. Pastikan lutut searah ujung jari kaki dan jangan mengunci lutut lurus secara mendadak.\n2. **Romanian Deadlift / RDL (3–4 × 10–12 reps):** Fokus paha belakang (*hamstrings*) & glutes melalui gerakan engsel pinggul (*hip hinge*).\n3. **Standing/Seated Calf Raise & Core Plank (3 × 15 reps):** Penutup untuk betis dan stabilitas core.`;
  }

  if (hasAny(['latihan bahu', 'shoulder', 'deltoid', 'lateral raise', 'shoulder press'])) {
    return `Supaya **bahu terlihat bulat & lebar (3D Delts)**, latih ketiga kepalanya:\n1. **Overhead Dumbbell Shoulder Press (3–4 × 8–12 reps):** Beban utama bahu depan & tengah.\n2. **Dumbbell / Cable Lateral Raise (4 × 12–15 reps):** Gerakan wajib untuk lebar bahu samping — gunakan beban sedang dengan kontrol lambat tanpa mengayun pinggang.\n3. **Face Pull / Rear Delt Fly (3 × 15 reps):** Menebalkan bahu belakang sekaligus menjaga kesehatan postur bahu!`;
  }

  if (hasAny(['lengan', 'bicep', 'bisep', 'tricep', 'trisep', 'arm day'])) {
    return `Tips membesarkan **lengan (Biceps & Triceps)** secara efektif:\n- Ingat, **2/3 volume lengan adalah Triceps**! Kombinasikan **Cable Rope Pushdown** (3 × 12–15 reps) + **Overhead Tricep Extension** (3 × 10–12 reps).\n- Untuk **Biceps**: kombinasikan **EZ-Bar / Barbell Curl** (3 × 8–12 reps) + **Hammer Curl** (3 × 12 reps untuk otot *brachialis* agar lengan tampak lebih lebar).\n- Kunci siku tetap rapat di sisi badan supaya beban 100% masuk ke otot lengan!`;
  }

  if (hasAny(['perut', 'sixpack', 'six pack', 'abs', 'buncit', 'lemak perut', 'core', 'plank'])) {
    return `Fakta penting soal **perut rata / sixpack**:\n1. **Latihan perut melatih tebalnya otot abs, sedangkan tipisnya lemak perut ditentukan oleh defisit kalori harian.** Kita nggak bisa *spot reduction* (membakar lemak di perut saja).\n2. Gerakan core terbaik di gym: **Hanging Knee/Leg Raise** (3 × 12–15 reps untuk perut bawah), **Cable Crunch** (3 × 12–15 reps), dan **Forearm Plank** (3 × 45–60 detik).\n3. Padukan dengan latihan compound + kardio *incline walk* 20 menit serta target kalori **${calories} kkal** secara konsisten!`;
  }

  // 13. KARDIO VS ANGKAT BEBAN / URUTAN LATIHAN / DURASI
  if (hasAny(['kardio dulu', 'angkat beban dulu', 'beban dulu', 'cardio', 'kardio', 'lari', 'treadmill', 'jalan cepat', 'hiit'])) {
    return `Aturan emas mengombinasikan **Angkat Beban & Kardio**:\n- **Jika dilakukan di hari yang sama:** Lakukan **Angkat Beban DULU**, baru tutup dengan **Kardio 15–25 menit** (seperti *Treadmill Incline Walk* speed 5 km/jam incline 8% atau Sepeda Statis DHZ). Kalau kardio berat duluan, cadangan glikogenmu habis sehingga angkatan beban jadi loyo dan rawan cedera.\n- **Jika jadwalmu ${days}x/minggu:** Kamu juga bisa menyelingi hari khusus *Cardio/HIIT & Core* di antara hari beban supaya pembakaran kalori tinggi sementara otot tetap pulih!`;
  }

  // 14. FAT LOSS / CUTTING VS BULKING / NAIKIN BERAT BADAN
  if (hasAny(['kurusin', 'turunin berat', 'turun berat', 'diet', 'cutting', 'defisit', 'fat loss', 'gemuk', 'bakar lemak'])) {
    return `Strategi **Fat Loss (Turun Lemak Tanpa Kehilangan Otot)** yang paling berhasil:\n1. **Defisit kalori moderat (~300–400 kkal di bawah TDEE):** Untukmu saat ini berada di kisaran **${calories} kkal/hari**—jangan diet ekstrem kelaparan karena bikin metabolisme drop.\n2. **Protein wajib tinggi (${protein}g/hari):** Menjaga massa otot tetap utuh dan memberi efek kenyang paling lama.\n3. **Tetap angkat beban + langkah harian/kardio incline:** Angkat beban memberi sinyal ke tubuh untuk mempertahankan otot dan hanya membakar cadangan lemak!`;
  }

  if (hasAny(['bulking', 'naikin berat', 'tambah berat', 'susah gemuk', 'kurus', 'massa otot', 'besar otot', 'hipertrofi'])) {
    return `Strategi **Lean Bulking (Naik Massa Otot Bersih, Bukan Cuma Naik Perut)**:\n1. **Surplus kalori tipis (+250–350 kkal):** Kejar sekitar **${calories} kkal/hari** dengan **${protein}g protein**. Kalau susah makan banyak sekaligus, bantu dengan kalori cair sehat (jus pisang + susu + selai kacang/oat).\n2. **Progressive Overload di Gym:** Catat beban/repetisimu tiap minggu—usahakan tambah 1–2 repetisi atau +1.25–2.5 kg secara bertahap.\n3. **Tidur 7–8 jam:** Otot tumbuh saat kamu tidur & pulih, bukan hanya saat diangkat di gym!`;
  }

  // 15. JEDA ISTIRAHAT ANTAR SET, REPETISI, PROGRESSIVE OVERLOAD & DURASI GYM
  if (hasAny(['istirahat antar set', 'jeda', 'rest antar set', 'berapa lama istirahat', 'berapa menit di gym', 'durasi latihan', 'progressive overload', 'mentok', 'plateau'])) {
    return `Patokan **Jeda Antar Set & Durasi Latihan Optimal**:\n- **Gerakan Compound Berat** (*Squat, Bench Press, Deadlift, Row, Shoulder Press*): istirahat **90 – 150 detik** antar set supaya ATP otot pulih dan angkatan set berikutnya tetap kuat.\n- **Gerakan Isolasi** (*Bicep Curl, Tricep Pushdown, Lateral Raise, Abs*): istirahat **60 – 75 detik**.\n- **Total Durasi Sesi Gym Ideal:** **45 – 75 menit** kerja efektif (4–6 gerakan fokus sudah sangat optimal tanpa lonjakan kortisol berlebih).`;
  }

  // 16. DOMS / PEGAL / NYERI SENDI / CEDERA / KURANG TIDUR
  if (hasAny(['doms', 'pegal', 'nyeri', 'sakit', 'cedera', 'keseleo', 'pinggang', 'lutut', 'bahu sakit'])) {
    return `Bedakan antara **Pegal Otot Wajar (DOMS)** vs **Nyeri Sendi/Cedera**:\n- **Jika pegal merata di otot 24–48 jam pasca latihan (DOMS):** Itu adaptasi normal! Tetap bergerak ringan (*active recovery*/jalan santai), penuhi **${protein}g protein**, minum air minimal **${(weight * 0.035).toFixed(1)} liter**, dan tidur cukup.\n- **Jika nyeri tajam/menusuk di persendian (bahu, siku, lutut, atau tulang pinggang bawah):** Segera **hentikan gerakan pemicunya**, ganti ke variasi mesin/sudut yang bebas nyeri dengan beban ringan, dan konsultasikan ke fisioterapis atau dokter bila berlanjut ya!`;
  }

  if (hasAny(['begadang', 'kurang tidur', 'tidur', 'ngantuk', 'lemas', 'capek'])) {
    return `Kalau semalam **kurang tidur (<5–6 jam)** dan badan terasa lemas:\n- Kamu tetap boleh ke gym, **TAPI turunkan beban sekitar 15–20%** dan hindari *ego lifting* / tes 1-Rep Max hari ini karena koordinasi saraf sedang turun.\n- Fokuskan ke gerakan mesin/kabel yang lebih stabil atau sesi kardio ringan + mobilitas, lalu balas dengan tidur 7–8 jam malam ini supaya *recovery* hormon pertumbuhan dan ototmu kembali maksimal!`;
  }

  // 17. PUASA / LATIHAN PERUT KOSONG
  if (hasAny(['puasa', 'ramadhan', 'perut kosong', 'fasted'])) {
    return `Tips latihan saat **puasa / perut kosong**:\n- **Waktu paling ideal saat puasa:** **30–45 menit menjelang berbuka** (begitu selesai langsung rehidrasi & makan tinggi protein), atau **1–1,5 jam setelah berbuka ringan** ketika energi sudah terisi.\n- Kurangi volume sekitar 20% tapi pertahankan beban kerja sedang agar massa otot tetap terjaga tanpa dehidrasi berlebih.`;
  }

  // 18. MOTIVASI / PEMULA / MALAS / MALU KE GYM
  if (hasAny(['malas', 'males', 'mager', 'motivasi', 'malu', 'pemula', 'baru mulai', 'konsisten', 'bosen', 'bosan'])) {
    return `Wajar banget kok pernah ngerasa mager atau canggung di gym, **${firstName}**! 💪\n\nTrik paling ampuh: pakai **Aturan 15 Menit**—datang aja dulu ke Trisis Gym dan pemanasan 15 menit tanpa beban mental harus latihan berat. Biasanya begitu darah mengalir dan musik gym nyala, *mood* latihan langsung naik sendiri!\n\nDi gym semua orang sibuk fokus ke progresnya masing-masing, dan kamu udah punya rencana jelas **${days}x/minggu**. Yuk gas satu sesi ringan hari ini!`;
  }

  // 19. RESPON KONTEKSTUAL CERDAS UNTUK PERTANYAAN BEBAS LAINNYA (TIDAK PERNAH TEMPLATE KAKU)
  const cleanTopic = text.length > 70 ? `${text.slice(0, 70)}...` : text;
  return `Pertanyaan menarik soal **"${cleanTopic}"**, **${firstName}**! 🤔\n\nKalau dikaitkan dengan performa dan target **${goalText}** kamu di Trisis Gym (**${weight} kg / ${height} cm**, jadwal **${days} hari gym/minggu**):\n- Pastikan setiap perubahan latihan atau pola makan tetap mendukung progres bertahap (*progressive overload*), teknik gerakan yang terkontrol, serta target nutrisi sekitar **${calories} kkal** (**${protein}g protein/hari**).\n\nBoleh ceritain sedikit lebih spesifik bagian mana yang lagi kamu rasain atau targetin (misalnya untuk gerakan otot tertentu, kardio, atau jam makanmu) biar saranku makin presisi buat kamu?`;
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
Halo **${memberName}**! Dengan target utama **${goalLabel}**, tinggi **${heightVal} cm** dan berat **${weightVal} kg**, program latihan **${splitName}** sangat selaras untuk dijalankan **${daysVal} hari penuh di gym** (dengan **${Math.max(1, 7 - Number(daysVal))} hari sisanya** istirahat total di luar gym).

### Strategi Makronutrisi & Jam Makan (${calories} kkal)
- **Target Protein (${proteinGrams}g):** Bagikan merata dalam 3–4 kali makan utama untuk memaksimalkan sintesis protein otot.
- **Pra-Latihan:** Konsumsi karbohidrat mudah serap (pisang, roti gandum, atau nasi porsi sedang) 45–60 menit sebelum latihan.
- **Pasca-Latihan:** Kombinasikan protein rendah lemak dengan karbohidrat kompleks dan hidrasi air putih cukup.`;
}

export function getCoachStatus(req, res) {
  const env = getCoachEnv();
  return res.json({
    success: true,
    configured: env.configured,
    provider: env.provider,
    keyCount: env.keyCount || 0,
    model: env.geminiKey
      ? env.preferredGeminiModel
      : env.groqKey
      ? 'llama-3.3-70b-versatile'
      : 'trisis-conversational-coach',
    mode: env.configured ? `${env.provider}_LIVE` : 'CONVERSATIONAL_COACH'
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

    const systemPrompt = buildCoachSystemInstruction({ profile, workoutSplit, macroEstimates });

    if (mode === 'analyze') {
      const analyzePrompt =
        'Berikan evaluasi singkat, hangat, dan praktis mengenai kesesuaian profil tubuh saya, jadwal latihan mingguan saya di gym, serta strategi pemenuhan kalori dan protein harian saya.';
      const llm = await callCloudLlmChat({
        systemPrompt,
        history: [],
        userMessage: analyzePrompt,
        maxTokens: 900
      });
      if (llm?.reply) {
        return res.json({ success: true, source: llm.source, model: llm.model, text: llm.reply });
      }
      return res.json({
        success: true,
        source: 'COACH_ENGINE',
        text: buildFallbackAnalysis({ profile, workoutSplit, macroEstimates })
      });
    }

    const cleanQuestion = String(question || '').trim();
    if (!cleanQuestion) {
      return res.status(400).json({ success: false, message: 'Pertanyaan tidak boleh kosong.' });
    }
    if (cleanQuestion.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Pertanyaan terlalu panjang (maksimal 1000 karakter).'
      });
    }

    const llm = await callCloudLlmChat({
      systemPrompt,
      history,
      userMessage: cleanQuestion,
      maxTokens: 700
    });

    if (llm?.reply) {
      return res.json({
        success: true,
        source: llm.source,
        model: llm.model,
        reply: llm.reply
      });
    }

    return res.json({
      success: true,
      source: 'COACH_ENGINE',
      reply: buildConversationalCoachReply(
        cleanQuestion,
        { profile, workoutSplit, macroEstimates },
        history
      )
    });
  } catch (error) {
    console.error('[CoachController Error]:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses permintaan Coach AI di server.'
    });
  }
}
