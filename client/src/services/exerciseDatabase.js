/**
 * Exercise Database — Trisis Gym Member App
 * Database panduan gerakan latihan, anatomi otot primer/sekunder, parameter set/reps,
 * instruksi teknik eksekusi, dan video tutorial.
 */

export const EXERCISE_DATABASE = {
  'Bench Press': {
    name: 'Flat Barbell Bench Press',
    category: 'Push (Dada)',
    equipment: 'Barbell & Flat Bench',
    primaryMuscles: ['Dada Utama (Pectoralis Major)'],
    secondaryMuscles: ['Bahu Depan (Anterior Deltoid)', 'Triceps Brachii'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '8 - 12 Repetisi',
    restSeconds: '90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/rT7DgCr-3pg',
    steps: [
      'Berbaring di bench datar dengan mata sejajar tepat di bawah barbel.',
      'Genggam barbel sedikit lebih lebar dari lebar bahu, tarik bahu ke belakang dan ke bawah (retract scapula).',
      'Turunkan barbel terkontrol ke bagian tengah dada (sekitar puting susu), jaga sudut siku ~45-70 derajat.',
      'Dorong barbel kembali ke atas dengan mengontraksikan otot dada tanpa mengunci siku secara ekstrem.'
    ],
    tips: 'Kaki harus menapak kokoh di lantai untuk menghasilkan leg drive yang stabil.'
  },
  'Barbell Bench Press': {
    name: 'Barbell Bench Press',
    category: 'Push (Dada)',
    equipment: 'Barbell & Flat Bench',
    primaryMuscles: ['Dada Utama (Pectoralis Major)'],
    secondaryMuscles: ['Bahu Depan (Anterior Deltoid)', 'Triceps Brachii'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '6 - 10 Repetisi',
    restSeconds: '90 - 120 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/rT7DgCr-3pg',
    steps: [
      'Posisikan badan di flat bench dengan 5 titik tumpuan (kepala, punggung atas, bokong, kaki kanan, kaki kiri).',
      'Tarik skapula ke belakang dan kencangkan otot punggung atas.',
      'Tarik napas dalam, turunkan beban secara perlahan hingga menyentuh dada secara lembut.',
      'Dorong ke atas sambil menghembuskan napas kuat.'
    ],
    tips: 'Hindari memantulkan barbel dari tulang dada.'
  },
  'Incline DB Press': {
    name: 'Incline Dumbbell Press',
    category: 'Push (Dada Atas)',
    equipment: 'Dumbbell & Incline Bench (30-45°)',
    primaryMuscles: ['Dada Bagian Atas (Clavicular Pectoralis)'],
    secondaryMuscles: ['Bahu Depan (Anterior Deltoid)', 'Triceps'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '10 - 12 Repetisi',
    restSeconds: '60 - 90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/8iPEnn-ltC8',
    steps: [
      'Atur kemiringan bench pada sudut 30 hingga 45 derajat.',
      'Bawa dumbel ke posisi awal di samping dada bagian atas dengan telapak tangan menghadap ke depan.',
      'Dorong dumbel ke atas mengikuti lengkungan alami hingga dumbel hampir bertemu di atas dada.',
      'Turunkan kembali dumbel secara perlahan hingga merasakan regangan pada otot dada atas.'
    ],
    tips: 'Kemiringan bench jangan terlalu tegak (>45°) agar fokus tidak bergeser ke bahu.'
  },
  'Dumbbell Shoulder Press': {
    name: 'Seated Dumbbell Shoulder Press',
    category: 'Push (Bahu)',
    equipment: 'Dumbbells & 90° Bench',
    primaryMuscles: ['Bahu Depan & Samping (Anterior & Lateral Deltoid)'],
    secondaryMuscles: ['Triceps Brachii', 'Trapezius Atas'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '8 - 12 Repetisi',
    restSeconds: '60 - 90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/qEwKCR5JCog',
    steps: [
      'Duduk tegak dengan punggung menempel erat pada sandaran kursi.',
      'Angkat dumbel setinggi telinga dengan siku membentuk sudut 90 derajat.',
      'Dorong dumbel lurus ke atas hingga lengan hampir lurus di atas kepala.',
      'Turunkan dumbel terkendali kembali ke ketinggian telinga.'
    ],
    tips: 'Kunci otot perut (core) agar pinggang tidak melengkung secara berlebihan.'
  },
  'Triceps Rope Pushdown': {
    name: 'Cable Triceps Rope Pushdown',
    category: 'Push (Trisep)',
    equipment: 'Cable Machine & Tali Rope',
    primaryMuscles: ['Triceps (Lateral & Medial Head)'],
    secondaryMuscles: ['Otot Lengan Bawah (Forearms)'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '12 - 15 Repetisi',
    restSeconds: '60 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/vB5OHsJ3EME',
    steps: [
      'Berdiri menghadap cable machine dengan tali terpasang di pulley atas.',
      'Posisikan siku terkunci rapat di samping pinggang sepanjang gerakan.',
      'Dorong tali ke bawah dan pisahkan ujung tali di bagian bawah untuk kontraksi puncak.',
      'Kembali ke posisi awal perlahan sampai lengan bawah sejajar lantai.'
    ],
    tips: 'Jangan biarkan siku bergerak maju-mundur; hanya lengan bawah yang bergerak.'
  },
  'Barbell Deadlift': {
    name: 'Conventional Barbell Deadlift',
    category: 'Pull (Rantai Posterior)',
    equipment: 'Olympic Barbell & Weight Plates',
    primaryMuscles: ['Punggung Bawah (Erector Spinae)', 'Gluteus (Bokong)', 'Hamstrings'],
    secondaryMuscles: ['Punggung Atas (Latissimus & Traps)', 'Core & Forearms'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '5 - 8 Repetisi',
    restSeconds: '120 - 180 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/op9kVnSso6Q',
    steps: [
      'Berdiri dengan telapak kaki selebar pinggul, barbel tepat di atas pertengahan telapak kaki.',
      'Engsel pinggul ke belakang, pegang barbel dengan punggung lurus dan dada dibusungkan.',
      'Tarik napas dalam, dorong lantai dengan kaki sambil menarik barbel meluncur dekat tulang kering.',
      'Kunci pinggul di puncak gerakan tanpa membusungkan pinggang ke belakang secara berlebihan.'
    ],
    tips: 'Jaga tulang punggung selalu dalam posisi netral (tidak membungkuk).'
  },
  'Pull-up / Lat Pulldown': {
    name: 'Cable Lat Pulldown / Pull-up',
    category: 'Pull (Punggung Lebar)',
    equipment: 'Cable Machine Wide Bar / Pull-Up Bar',
    primaryMuscles: ['Sayap Punggung (Latissimus Dorsi)'],
    secondaryMuscles: ['Biceps Brachii', 'Rhomboids', 'Bahu Belakang'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '8 - 12 Repetisi',
    restSeconds: '60 - 90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/CAwf7n6Luuc',
    steps: [
      'Genggam palang dengan pegangan lebar, telapak tangan menghadap ke depan.',
      'Duduk dan kunci paha di bawah bantalan penahan.',
      'Tarik palang ke bawah menuju dada bagian atas dengan memeras tulang belikat ke bawah.',
      'Lepaskan beban perlahan ke atas hingga otot sayap terasa meregang penuh.'
    ],
    tips: 'Hindari mengayunkan badan terlalu jauh ke belakang.'
  },
  'Seated Cable Row': {
    name: 'Seated Cable Row',
    category: 'Pull (Ketebalan Punggung)',
    equipment: 'Cable Machine & V-Bar',
    primaryMuscles: ['Punggung Tengah (Rhomboids & Mid-Traps)'],
    secondaryMuscles: ['Latissimus Dorsi', 'Biceps'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '10 - 12 Repetisi',
    restSeconds: '60 - 90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/GZbfZ033f74',
    steps: [
      'Duduk dengan lutut sedikit ditekuk dan kaki bertumpu pada pijakan.',
      'Tarik pegangan ke arah perut bawah dengan siku ditarik ke belakang sedalam mungkin.',
      'Tahan kontraksi selama 1 detik, lalu kembalikan beban ke depan dengan terkendali.'
    ],
    tips: 'Pertahankan dada tetap tegak dan hindari membungkukkan punggung saat merentang.'
  },
  'Barbell Bicep Curl': {
    name: 'Standing Barbell Bicep Curl',
    category: 'Pull (Bisep)',
    equipment: 'EZ-Bar atau Straight Barbell',
    primaryMuscles: ['Biceps Brachii (Long & Short Head)'],
    secondaryMuscles: ['Brachialis', 'Otot Lengan Bawah'],
    recommendedSets: '3 Set',
    recommendedReps: '10 - 12 Repetisi',
    restSeconds: '60 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/kwG2ipFRgfo',
    steps: [
      'Berdiri tegak, pegang barbel selebar bahu dengan telapak tangan menghadap ke atas.',
      'Jaga siku tetap diam di sisi tubuh.',
      'Angkat barbel ke arah dada dengan hanya menggerakkan lengan bawah.',
      'Rem beban saat turun secara perlahan (fase eksentrik 2-3 detik).'
    ],
    tips: 'Hindari mengayunkan pinggang untuk mengangkat beban yang terlalu berat.'
  },
  'Barbell Squat': {
    name: 'Barbell Back Squat',
    category: 'Legs (Kaki Menyeluruh)',
    equipment: 'Squat Rack & Olympic Barbell',
    primaryMuscles: ['Paha Depan (Quadriceps)', 'Bokong (Gluteus Maximus)'],
    secondaryMuscles: ['Hamstrings', 'Betis (Calves)', 'Core & Abdominals'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '8 - 12 Repetisi',
    restSeconds: '90 - 120 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/bEv6CCg2BC8',
    steps: [
      'Posisikan barbel di punggung atas (otot trapezius), bukan di tulang leher.',
      'Buka kaki selebar bahu dengan ujung jari sedikit menyerong keluar.',
      'Tarik napas, tekuk pinggul dan lutut bersamaan seperti hendak duduk di kursi hingga paha minimal sejajar lantai.',
      'Dorong melalui seluruh telapak kaki untuk kembali berdiri tegak.'
    ],
    tips: 'Jaga lutut tetap sejajar dengan arah jari kaki; jangan biarkan lutut tertekuk ke dalam (valgus).'
  },
  'Romanian Deadlift': {
    name: 'Romanian Deadlift (RDL)',
    category: 'Legs (Paha Belakang)',
    equipment: 'Barbell atau Dumbbells',
    primaryMuscles: ['Paha Belakang (Hamstrings)', 'Bokong (Gluteus Maximus)'],
    secondaryMuscles: ['Erector Spinae (Punggung Bawah)'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '10 - 12 Repetisi',
    restSeconds: '75 - 90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/JCXUYuzwNrM',
    steps: [
      'Pegang beban setinggi paha dengan lutut sedikit ditekuk lembut (soft bend).',
      'Dorong pinggul jauh ke belakang sambil menurunkan beban meluncur di sepanjang paha hingga tulang kering atas.',
      'Rasakan regangan kuat pada paha belakang saat beban berada di bawah lutut.',
      'Dorong pinggul kembali ke depan untuk kembali ke posisi awal.'
    ],
    tips: 'Gerakan ini adalah engsel pinggul (hip hinge), bukan jongkok (squat).'
  },
  'Leg Press': {
    name: '45-Degree Leg Press',
    category: 'Legs (Paha & Bokong)',
    equipment: 'Leg Press Machine',
    primaryMuscles: ['Quadriceps (Paha Depan)'],
    secondaryMuscles: ['Gluteus', 'Hamstrings'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '10 - 15 Repetisi',
    restSeconds: '75 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/IZxyjW7MPJQ',
    steps: [
      'Duduk di mesin leg press dengan punggung dan kepala menempel rata pada bantalan.',
      'Tempatkan kaki selebar bahu di platform depan.',
      'Buka kunci pengaman dan turunkan platform perlahan hingga lutut membentuk sudut 90 derajat.',
      'Dorong platform kembali ke atas tanpa mengunci sendi lutut.'
    ],
    tips: 'Jangan pernah mengunci lutut lurus secara tiba-tiba di bagian atas gerakan.'
  },
  'Plank': {
    name: 'Core Forearm Plank',
    category: 'Core (Perut & Stabilitas)',
    equipment: 'Matras Yoga',
    primaryMuscles: ['Otot Perut Dalam (Transverse Abdominis)', 'Rectus Abdominis'],
    secondaryMuscles: ['Bahu', 'Otot Gluteus', 'Punggung Bawah'],
    recommendedSets: '3 Set',
    recommendedReps: '30 - 60 Detik Tahan',
    restSeconds: '45 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/ASdvN_XEl_c',
    steps: [
      'Posisikan lengan bawah di lantai dengan siku tepat di bawah bahu.',
      'Luruskan kaki ke belakang dan topang tubuh pada ujung jari kaki.',
      'Kencangkan perut, bokong, dan paha agar tubuh membentuk satu garis lurus sempurna dari kepala hingga tumit.',
      'Bernapas teratur dan tahan posisi tanpa membiarkan pinggul melorot atau terangkat terlalu tinggi.'
    ],
    tips: 'Fokus pada kontraksi perut yang stabil dan pernapasan ritmis.'
  },
  'Barbell Bent Over Row': {
    name: 'Barbell Bent Over Row',
    category: 'Strength • Pull (Punggung)',
    equipment: 'Olympic Barbell & Weight Plates',
    primaryMuscles: ['Punggung Tengah & Lats (Latissimus Dorsi, Rhomboids)'],
    secondaryMuscles: ['Biceps Brachii', 'Bahu Belakang', 'Erector Spinae'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '8 - 12 Repetisi',
    restSeconds: '75 - 90 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/FWJR5Ve8bnQ',
    steps: [
      'Berdiri selebar bahu, tekuk pinggul ke belakang ~45 derajat dengan punggung lurus netral.',
      'Genggam barbel sedikit lebih lebar dari bahu dengan lengan tergantung lurus.',
      'Tarik barbel ke arah pusar sambil memeras tulang belikat di puncak gerakan.',
      'Turunkan barbel kembali secara terkendali tanpa mengayunkan punggung.'
    ],
    tips: 'Kunci otot core sepanjang set agar pinggang bawah tetap aman dan stabil.'
  },
  'Lateral Raise (Dumbbell)': {
    name: 'Dumbbell Lateral Raise',
    category: 'Strength • Push (Bahu Samping)',
    equipment: 'Sepasang Dumbbell',
    primaryMuscles: ['Bahu Samping (Lateral Deltoid)'],
    secondaryMuscles: ['Bahu Depan', 'Trapezius Atas'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '12 - 15 Repetisi',
    restSeconds: '60 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/3VcKaXpzqRo',
    steps: [
      'Berdiri tegak memegang dumbbell di sisi paha dengan siku sedikit ditekuk.',
      'Angkat lengan menyamping hingga sejajar bahu seperti gerakan menuang air perlahan.',
      'Tahan sejenak di puncak, lalu turunkan beban secara terkontrol 2-3 detik.'
    ],
    tips: 'Gunakan beban moderat agar fokus tetap di otot bahu samping, bukan diayun oleh traps.'
  },
  'Treadmill Incline Walk / Jogging': {
    name: 'Treadmill Incline Walk / Steady Jogging',
    category: 'Cardio (Pembakaran Kalori)',
    equipment: 'Treadmill Elektrik Area Kardio',
    primaryMuscles: ['Kardiovaskular (Jantung & Paru)', 'Betis & Hamstrings'],
    secondaryMuscles: ['Gluteus', 'Quadriceps', 'Core'],
    recommendedSets: '1 Sesi Kardio',
    recommendedReps: '20 - 30 Menit',
    restSeconds: 'Pendinginan 3 Menit',
    videoUrl: 'https://www.youtube-nocookie.com/embed/8iPEnn-ltC8',
    steps: [
      'Mulai pemanasan jalan santai 3 menit di kecepatan 4.0 km/jam incline 1%.',
      'Naikkan incline ke 6% - 10% dengan jalan cepat (5.0 - 6.0 km/jam) atau jogging stabil (7.5 - 9.0 km/jam).',
      'Pertahankan detak jantung di zona pembakaran lemak / aerobik (Zona 2-3, ~125-150 BPM).',
      'Akhiri dengan jalan pelan 3 menit untuk menurunkan detak jantung secara bertahap.'
    ],
    tips: 'Jangan berpegangan terus-menerus pada handrail treadmill agar pembakaran kalori tetap optimal.'
  },
  'Stationary Bike Interval (DHZ)': {
    name: 'Stationary Bike Interval (DHZ Fitness)',
    category: 'Cardio / HIIT (Stamina)',
    equipment: 'Sepeda Statis DHZ Fitness',
    primaryMuscles: ['Quadriceps', 'Sistem Kardiovaskular'],
    secondaryMuscles: ['Hamstrings', 'Betis (Calves)', 'Gluteus'],
    recommendedSets: '6 - 8 Putaran',
    recommendedReps: '45 Detik Cepat / 45 Detik Sedang',
    restSeconds: 'Kayuhan Ringan',
    videoUrl: 'https://www.youtube-nocookie.com/embed/vB5OHsJ3EME',
    steps: [
      'Sesuaikan tinggi sadel sepeda statis DHZ sejajar tulang pinggul Anda.',
      'Kayuh pemanasan ringan selama 3 menit pada resistensi rendah.',
      'Naikkan resistensi ke level menengah-berat dan kayuh cepat selama 45 detik.',
      'Turunkan resistensi selama 45 detik untuk pemulihan aktif, lalu ulangi 6-8 putaran.'
    ],
    tips: 'Sangat ramah bagi persendian lutut (low-impact) sekaligus efektif membakar kalori.'
  },
  'Kettlebell / Dumbbell Circuit HIIT': {
    name: 'Dumbbell Thruster & Swing HIIT Circuit',
    category: 'HIIT (Metabolic Conditioning)',
    equipment: 'Dumbbell / Kettlebell Area Fungsional',
    primaryMuscles: ['Seluruh Tubuh (Glutes, Paha, Bahu, Core)'],
    secondaryMuscles: ['Sistem Aerobik & Anaerobik', 'Punggung Atas'],
    recommendedSets: '4 Putaran Sirkuit',
    recommendedReps: '40 Detik Kerja',
    restSeconds: '20 - 30 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/bEv6CCg2BC8',
    steps: [
      'Pegang sepasang dumbbell ringan-sedang setinggi bahu.',
      'Lakukan gerakan squat penuh lalu dorong dumbbell ke atas kepala dalam satu alur ritmis.',
      'Jaga tempo napas teratur selama 40 detik kerja, lalu istirahat 20-30 detik antar set.',
      'Selesaikan 4 putaran penuh untuk lonjakan pembakaran kalori (EPOC).'
    ],
    tips: 'Pilih beban yang tetap memungkinkan teknik squat dan dorongan bahu tetap rapi hingga detik terakhir.'
  },
  'Mountain Climber & Burpee Flow': {
    name: 'Mountain Climber & Conditioning Flow',
    category: 'HIIT (Kardio & Core)',
    equipment: 'Matras Area Fungsional Gym',
    primaryMuscles: ['Core & Hip Flexors', 'Kardiovaskular'],
    secondaryMuscles: ['Bahu', 'Dada', 'Quadriceps'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '40 Detik Aktif',
    restSeconds: '30 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/ASdvN_XEl_c',
    steps: [
      'Mulai dari posisi high plank dengan telapak tangan tepat di bawah bahu.',
      'Tarik lutut kanan dan kiri secara bergantian ke arah dada dengan tempo cepat namun terkontrol.',
      'Jaga pinggul tetap sejajar bahu dan tidak terangkat terlalu tinggi.',
      'Istirahat 30 detik setelah 40 detik kerja aktif.'
    ],
    tips: 'Kunci otot perut sepanjang durasi agar beban tidak bertumpu di pinggang bawah.'
  },
  'Hanging Knee Raise / Cable Crunch': {
    name: 'Hanging Knee Raise / Cable Crunch',
    category: 'Core (Otot Perut)',
    equipment: 'Pull-Up Bar / Cable Machine',
    primaryMuscles: ['Perut Bawah & Atas (Rectus Abdominis)'],
    secondaryMuscles: ['Obliques (Perut Samping)', 'Grip / Forearms'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '12 - 15 Repetisi',
    restSeconds: '45 - 60 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/CAwf7n6Luuc',
    steps: [
      'Bergantung stabil pada palang pull-up (atau berlutut di depan tali cable machine atas).',
      'Angkat lutut ke arah dada sambil menggulung panggul ke atas untuk mengontraksikan perut.',
      'Tahan 1 detik di puncak kontraksi, lalu turunkan kaki perlahan tanpa mengayun badan.'
    ],
    tips: 'Hindari memakai momentum ayunan kaki; fokuskan gerakan dari gulungan otot perut.'
  },
  'Dynamic Mobility & Yoga Stretch': {
    name: 'Dynamic Gym Mobility & Yoga Flow',
    category: 'Yoga & Mobility (Fleksibilitas)',
    equipment: 'Matras Yoga Area Fungsional',
    primaryMuscles: ['Mobilitas Panggul, Tulang Belakang Torakal & Bahu'],
    secondaryMuscles: ['Hamstrings', 'Core Dalam', 'Postur Tubuh'],
    recommendedSets: '3 Rangkaian',
    recommendedReps: '8 - 10 Menit Terpandu',
    restSeconds: '30 Detik Transisi',
    videoUrl: 'https://www.youtube-nocookie.com/embed/ASdvN_XEl_c',
    steps: [
      'Lakukan rangkaian Cat-Cow & Thoracic Rotation 10 repetisi untuk membuka punggung atas.',
      'Lanjutkan ke World’s Greatest Stretch & Downward Dog untuk memanjangkan hamstring dan betis.',
      'Tahan Hip Flexor Lunge Stretch 30 detik di tiap sisi sambil mengatur pernapasan diafragma dalam.'
    ],
    tips: 'Sangat baik meningkatkan jangkauan gerak (ROM) squat dan bench press di sesi berikutnya.'
  }
};

/**
 * Mencari data panduan latihan berdasarkan nama gerakan
 */
export function getExerciseDetails(exerciseName) {
  if (!exerciseName) return null;
  let item = EXERCISE_DATABASE[exerciseName];

  if (!item) {
    const foundKey = Object.keys(EXERCISE_DATABASE).find(k => 
      exerciseName.toLowerCase().includes(k.toLowerCase()) || 
      k.toLowerCase().includes(exerciseName.toLowerCase())
    );
    if (foundKey) {
      item = EXERCISE_DATABASE[foundKey];
    }
  }

  if (item) {
    return {
      ...item,
      targetMuscle: item.primaryMuscles?.[0] || 'Otot Utama',
      setsReps: `${item.recommendedSets} × ${item.recommendedReps}`,
      restTime: item.restSeconds
    };
  }

  // Fallback generik jika belum ada di database
  return {
    name: exerciseName,
    category: 'Latihan Terpandu',
    equipment: 'Standar Gym Trisis',
    targetMuscle: 'Kelompok Otot Target',
    setsReps: '3 - 4 Set × 8 - 12 Reps',
    restTime: '60 - 90 Detik',
    primaryMuscles: ['Kelompok Otot Target'],
    secondaryMuscles: ['Otot Pendukung & Stabilitas'],
    recommendedSets: '3 - 4 Set',
    recommendedReps: '8 - 12 Repetisi',
    restSeconds: '60 Detik',
    videoUrl: 'https://www.youtube-nocookie.com/embed/rT7DgCr-3pg',
    steps: [
      'Lakukan pemanasan ringan sebelum mengangkat beban kerja.',
      'Posisikan tubuh dengan tumpuan yang kokoh dan punggung netral.',
      'Kendalikan beban pada fase penurunan (eksentrik) selama 2-3 detik.',
      'Hembuskan napas saat mendorong/menarik beban dan rasakan kontraksi otot target.'
    ],
    tips: 'Utamakan teknik form yang tepat daripada beban yang terlalu berat.'
  };
}
