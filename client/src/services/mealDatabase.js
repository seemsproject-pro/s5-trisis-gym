/**
 * Meal & Nutrition Database — Trisis Gym Member App
 * Menyusun jadwal makan harian terstruktur, alokasi kalori dan makronutrisi per waktu makan,
 * serta rincian porsi bahan makanan nyata khas Indonesia yang terkalibrasi secara proporsional
 * sehingga jumlah kalori tiap bahan selaras tepat dengan target kalori sesi makan & harian.
 */

function allocateItemMacros(mealCalories, mealProtein, mealCarbs, mealFat, templates) {
  const weightSum = templates.reduce((acc, t) => acc + t.calShare, 0) || 1;
  let runningCal = 0;

  return templates.map((tpl, idx) => {
    const isLast = idx === templates.length - 1;
    const share = tpl.calShare / weightSum;
    const itemCal = tpl.zeroCal
      ? 0
      : isLast
      ? Math.max(0, mealCalories - runningCal)
      : Math.round(mealCalories * share);
    if (!tpl.zeroCal) runningCal += itemCal;

    // Skala gramatur bahan makanan berdasarkan kepadatan kalori riil per 100g (TKPI/USDA)
    const rawGrams = tpl.kcalPer100g > 0 ? Math.max(tpl.minGrams || 25, Math.round((itemCal / tpl.kcalPer100g) * 100)) : 0;
    const portionText = tpl.formatPortion ? tpl.formatPortion(rawGrams, itemCal) : `${rawGrams} gram`;

    return {
      name: tpl.name,
      portion: portionText,
      protein: tpl.zeroCal ? 0 : Math.round(mealProtein * (tpl.pShare ?? share)),
      carbs: tpl.zeroCal ? 0 : Math.round(mealCarbs * (tpl.cShare ?? share)),
      fat: tpl.zeroCal ? 0 : Math.round(mealFat * (tpl.fShare ?? share)),
      calories: itemCal,
      note: tpl.note
    };
  });
}

/**
 * Menghitung dan menyusun rencana jadwal makan harian berdasarkan target kalori dan makro
 * @param {number} targetCalories - Total target kalori harian (Mifflin-St Jeor)
 * @param {Object} macros - Rincian makro harian { protein: { grams }, carbs: { grams }, fat: { grams } }
 * @param {string} fitnessGoal - Tujuan ('fat_loss', 'muscle_building', 'general_fitness')
 * @param {number} hydrationLiters - Target hidrasi harian terkalibrasi dataset Kaggle (liter)
 * @returns {Array} Daftar 4 sesi makan dengan jam, alokasi kalori, makro, dan rincian bahan makanan
 */
export function generateDailyMealPlan(
  targetCalories = 2200,
  macros = null,
  fitnessGoal = 'general_fitness',
  hydrationLiters = 2.6
) {
  const safeCal = Math.max(1200, Number(targetCalories) || 2200);
  const totalProtein = macros?.protein?.grams || Math.round((safeCal * 0.25) / 4);
  const totalCarbs = macros?.carbs?.grams || Math.round((safeCal * 0.50) / 4);
  const totalFat = macros?.fat?.grams || Math.round((safeCal * 0.25) / 9);
  const isFatLoss = String(fitnessGoal || '').toLowerCase().includes('loss');

  const bCal = Math.round(safeCal * 0.25);
  const lCal = Math.round(safeCal * 0.35);
  const sCal = Math.round(safeCal * 0.15);
  const dCal = Math.max(250, safeCal - bCal - lCal - sCal);

  const perMealWaterMl = Math.round(((Number(hydrationLiters) || 2.6) * 1000) / 5 / 50) * 50;

  return [
    {
      id: 'sarapan',
      timeWindow: '07.00 - 08.00 WIB',
      title: 'Sarapan Pagi (Breakfast)',
      phase: 'Energi Awal & Anti-Katabolik',
      targetPercent: 25,
      calories: bCal,
      protein: Math.round(totalProtein * 0.25),
      carbs: Math.round(totalCarbs * 0.25),
      fat: Math.round(totalFat * 0.25),
      iconColor: 'bg-amber-100 text-amber-700',
      image: '/images/meals/breakfast.jpg',
      imageAlt: 'Ilustrasi sarapan sehat: mangkuk oatmeal, potongan pisang segar, telur rebus, dan air putih',
      description: 'Asupan bernutrisi untuk memecah puasa tidur malam dan menjaga sintesis protein pagi hari.',
      items: allocateItemMacros(
        bCal,
        Math.round(totalProtein * 0.25),
        Math.round(totalCarbs * 0.25),
        Math.round(totalFat * 0.25),
        [
          {
            name: isFatLoss ? 'Putih Telur + Telur Ayam Rebus' : 'Telur Ayam Utuh (Rebus / Orak-Arik)',
            calShare: 0.36,
            pShare: 0.62,
            cShare: 0.04,
            fShare: 0.68,
            kcalPer100g: 155,
            minGrams: 100,
            formatPortion: (g) => `${Math.max(2, Math.round(g / 55))} butir (~${g} g)`,
            note: 'Protein hewani bioavailabilitas tinggi (leusin alami)'
          },
          {
            name: 'Oatmeal Utuh / Roti Gandum',
            calShare: 0.42,
            pShare: 0.28,
            cShare: 0.60,
            fShare: 0.26,
            kcalPer100g: 375,
            minGrams: 35,
            formatPortion: (g) => `${g} gram kering`,
            note: 'Karbohidrat kompleks indeks glikemik rendah'
          },
          {
            name: 'Pisang Ambon / Cavendish Segar',
            calShare: 0.22,
            pShare: 0.10,
            cShare: 0.36,
            fShare: 0.06,
            kcalPer100g: 89,
            minGrams: 80,
            formatPortion: (g) => `${Math.max(1, Math.round(g / 105))} buah (~${g} g)`,
            note: 'Sumber kalium & elektrolit alami otot'
          },
          {
            name: 'Air Putih Hangat Pagi',
            calShare: 0,
            zeroCal: true,
            kcalPer100g: 0,
            formatPortion: () => `${perMealWaterMl} ml (~2 gelas)`,
            note: `Mendukung target hidrasi harian ${hydrationLiters} L`
          }
        ]
      ),
      timingTip: 'Konsumsi 30–60 menit setelah bangun tidur untuk mengaktifkan metabolisme harian.'
    },
    {
      id: 'siang',
      timeWindow: '12.00 - 13.00 WIB',
      title: 'Makan Siang Utama (Lunch)',
      phase: 'Puncak Volume Nutrisi & Sintesis Otot',
      targetPercent: 35,
      calories: lCal,
      protein: Math.round(totalProtein * 0.35),
      carbs: Math.round(totalCarbs * 0.35),
      fat: Math.round(totalFat * 0.35),
      iconColor: 'bg-emerald-100 text-emerald-700',
      image: '/images/meals/lunch.jpg',
      imageAlt: 'Ilustrasi menu makan siang: dada ayam panggang, nasi merah/putih terukur, brokoli kukus, dan tempe',
      description: 'Porsi makan utama terbesar untuk memasok asam amino esensial dan cadangan glikogen latihan.',
      items: allocateItemMacros(
        lCal,
        Math.round(totalProtein * 0.35),
        Math.round(totalCarbs * 0.35),
        Math.round(totalFat * 0.35),
        [
          {
            name: 'Dada Ayam Fillet Tanpa Kulit (Panggang / Tumis Ringan)',
            calShare: 0.36,
            pShare: 0.65,
            cShare: 0.0,
            fShare: 0.35,
            kcalPer100g: 165,
            minGrams: 110,
            formatPortion: (g) => `${g} gram matang`,
            note: 'Sumber protein rendah lemak utama (±31g protein/100g)'
          },
          {
            name: isFatLoss ? 'Nasi Merah Kukus Terukur' : 'Nasi Putih / Nasi Merah Pulen',
            calShare: 0.38,
            pShare: 0.10,
            cShare: 0.78,
            fShare: 0.08,
            kcalPer100g: 130,
            minGrams: 100,
            formatPortion: (g) => `${g} gram matang`,
            note: 'Bahan bakar glikogen utama untuk performa sesi gym'
          },
          {
            name: 'Tempe / Tahu Panggang Airfryer',
            calShare: 0.17,
            pShare: 0.19,
            cShare: 0.10,
            fShare: 0.45,
            kcalPer100g: 192,
            minGrams: 50,
            formatPortion: (g) => `${Math.max(2, Math.round(g / 35))} potong (~${g} g)`,
            note: 'Kombinasi protein nabati lengkap & isoflavon'
          },
          {
            name: 'Sayur Brokoli, Wortel & Buncis Kukus',
            calShare: 0.09,
            pShare: 0.06,
            cShare: 0.12,
            fShare: 0.12,
            kcalPer100g: 45,
            minGrams: 100,
            formatPortion: (g) => `1 mangkuk (~${g} g)`,
            note: 'Serat pangan, vitamin C & magnesium pemulihan saraf'
          }
        ]
      ),
      timingTip: `Sertai air putih ${perMealWaterMl} ml di sela makan siang agar pencernaan dan hidrasi optimal.`
    },
    {
      id: 'snack',
      timeWindow: '16.00 - 16.45 WIB',
      title: 'Snack Pre-Workout (Booster Gym)',
      phase: 'Bahan Bakar Pra-Latihan Gym',
      targetPercent: 15,
      calories: sCal,
      protein: Math.round(totalProtein * 0.15),
      carbs: Math.round(totalCarbs * 0.15),
      fat: Math.round(totalFat * 0.15),
      iconColor: 'bg-purple-100 text-[#6D28D9]',
      image: '/images/meals/snack.jpg',
      imageAlt: 'Ilustrasi pre-workout snack: roti gandum panggang selai kacang dan susu rendah lemak',
      description: 'Camilan terukur sebelum berangkat ke Trisis Gym agar tenaga angkat beban & kardio stabil.',
      items: allocateItemMacros(
        sCal,
        Math.round(totalProtein * 0.15),
        Math.round(totalCarbs * 0.15),
        Math.round(totalFat * 0.15),
        [
          {
            name: 'Roti Gandum Panggang + Selai Kacang Murni',
            calShare: 0.62,
            pShare: 0.48,
            cShare: 0.66,
            fShare: 0.72,
            kcalPer100g: 295,
            minGrams: 45,
            formatPortion: (g) => `${Math.max(1, Math.round(g / 45))} tangkup (~${g} g)`,
            note: 'Energi pelepasan bertahap sepanjang durasi latihan'
          },
          {
            name: 'Susu UHT Low-Fat / Susu Kedelai Tinggi Protein',
            calShare: 0.38,
            pShare: 0.52,
            cShare: 0.34,
            fShare: 0.28,
            kcalPer100g: 48,
            minGrams: 180,
            formatPortion: (g) => `${Math.round(g / 10) * 10} ml`,
            note: 'Asam amino cepat serap & hidrasi pra-latihan'
          },
          {
            name: 'Kopi Hitam Tanpa Gula + Air Pra-Latihan',
            calShare: 0,
            zeroCal: true,
            kcalPer100g: 0,
            formatPortion: () => `1 cangkir + ${perMealWaterMl} ml air`,
            note: 'Opsional: fokus sistem saraf pusat saat sesi latihan'
          }
        ]
      ),
      timingTip: 'Konsumsi 45–60 menit sebelum sesi latihan di Trisis Gym agar lambung nyaman.'
    },
    {
      id: 'malam',
      timeWindow: '19.30 - 20.30 WIB',
      title: 'Makan Malam Post-Workout (Recovery)',
      phase: 'Regenerasi Otot & Pemulihan Tidur',
      targetPercent: 25,
      calories: dCal,
      protein: Math.max(15, totalProtein - Math.round(totalProtein * 0.25) - Math.round(totalProtein * 0.35) - Math.round(totalProtein * 0.15)),
      carbs: Math.max(15, totalCarbs - Math.round(totalCarbs * 0.25) - Math.round(totalCarbs * 0.35) - Math.round(totalCarbs * 0.15)),
      fat: Math.max(8, totalFat - Math.round(totalFat * 0.25) - Math.round(totalFat * 0.35) - Math.round(totalFat * 0.15)),
      iconColor: 'bg-blue-100 text-blue-700',
      image: '/images/meals/dinner.jpg',
      imageAlt: 'Ilustrasi recovery dinner: ikan bakar fillet, ubi jalar/kentang kukus, dan sayur bening bayam',
      description: 'Nutrisi pemulihan pasca-latihan untuk memperbaiki jaringan otot dan mengisi ulang glikogen.',
      items: allocateItemMacros(
        dCal,
        Math.max(15, totalProtein - Math.round(totalProtein * 0.75)),
        Math.max(15, totalCarbs - Math.round(totalCarbs * 0.75)),
        Math.max(8, totalFat - Math.round(totalFat * 0.75)),
        [
          {
            name: 'Ikan Nila / Tongkol Bakar atau Daging Sapi Tanpa Lemak',
            calShare: 0.45,
            pShare: 0.78,
            cShare: 0.0,
            fShare: 0.78,
            kcalPer100g: 145,
            minGrams: 110,
            formatPortion: (g) => `${g} gram matang`,
            note: 'Protein pemulihan malam & omega-3 anti-inflamasi'
          },
          {
            name: 'Ubi Jalar / Kentang Kukus atau Nasi Merah',
            calShare: 0.41,
            pShare: 0.12,
            cShare: 0.80,
            fShare: 0.08,
            kcalPer100g: 90,
            minGrams: 110,
            formatPortion: (g) => `${g} gram kukus`,
            note: 'Pemulihan glikogen otot pasca-latihan tanpa lonjakan gula'
          },
          {
            name: 'Sayur Bening Bayam, Jagung & Tomat',
            calShare: 0.14,
            pShare: 0.10,
            cShare: 0.20,
            fShare: 0.14,
            kcalPer100g: 38,
            minGrams: 120,
            formatPortion: (g) => `1 mangkuk (~${g} g)`,
            note: 'Zat besi, antioksidan & cairan elektrolit pemulihan'
          }
        ]
      ),
      timingTip: 'Selesaikan makan malam minimal 2 jam sebelum tidur untuk kualitas pemulihan hormon optimal.'
    }
  ];
}
