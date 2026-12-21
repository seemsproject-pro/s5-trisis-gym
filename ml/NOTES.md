# Catatan Metodologi & Eksperimen Machine Learning (Trisis Gym)

Dokumen ini merupakan catatan resmi metodologi, pemilihan fitur, penanganan kebocoran data (*data leakage*), dan evaluasi model Machine Learning untuk proyek:
**"Penerapan Algoritma Random Forest untuk Rekomendasi Program Latihan (Workout Split) dan Target Makronutrisi Berdasarkan Profil Kebugaran (Studi Kasus: Trisis Gym)"**.

---

## 1. Sumber Data & Analisis Kolom Dataset

- **Dataset:** *Gym Members Exercise Dataset* (Kaggle).
- **Jumlah Data:** 973 baris, 15 kolom, 0 missing values.
- **Daftar Kolom Asli:**
  1. `Age` (Numerik: 18 – 59 tahun)
  2. `Gender` (Kategorikal: Male, Female)
  3. `Weight (kg)` (Numerik: 40.0 – 129.9 kg)
  4. `Height (m)` (Numerik: 1.50 – 2.00 m)
  5. `Max_BPM` (Numerik: 160 – 200 bpm)
  6. `Avg_BPM` (Numerik: 120 – 170 bpm)
  7. `Resting_BPM` (Numerik: 50 – 74 bpm)
  8. `Session_Duration (hours)` (Numerik: 0.5 – 2.0 jam)
  9. `Calories_Burned` (Numerik: 400 – 1800 kcal)
  10. `Workout_Type` (Kategorikal: Cardio, HIIT, Strength, Yoga)
  11. `Fat_Percentage` (Numerik: 10.0 – 35.0%)
  12. `Water_Intake (liters)` (Numerik: 1.5 – 3.7 liter)
  13. `Workout_Frequency (days/week)` (Numerik diskret: 2, 3, 4, 5 hari)
  14. `Experience_Level` (Ordinal: 1, 2, 3)
  15. `BMI` (Numerik: 13.88 – 43.40)

### Catatan Kritis Terkait Kolom:
- **`Fitness Goal` TIDAK ADA dalam dataset Kaggle.** Field tujuan kebugaran pada profil aplikasi (*Fat Loss*, *Muscle Gain*, *Endurance*, *Maintenance*) disimpan di profil member untuk modul Baseline Makronutrisi (Mifflin-St Jeor), namun **dikeluarkan dari input Random Forest** agar model jujur dan tidak mengasumsikan fitur yang tidak dilatih.
- **Kolom Hasil Sesi Latihan (*Post-Session Outcomes*):**
  `Calories_Burned`, `Avg_BPM`, `Max_BPM`, dan `Session_Duration` adalah data hasil setelah seseorang selesai berolahraga dengan monitor detak jantung. Kolom ini **tidak tersedia saat member baru mendaftar di Trisis Gym**. Memasukkan kolom ini ke model rekomendasi registrasi adalah kesalahan metodologis fatal (*look-ahead bias*), sehingga **wajib dikeluarkan dari fitur masukan $X$**.

---

## 2. Derivasi Label Target (*Workout Split*) & Pencegahan Target Leakage

Dataset asli tidak memiliki kolom label kategori latihan (*workout split*). Label diturunkan secara deterministik dari frekuensi latihan mingguan (`Workout_Frequency`):
- **2 – 3 hari/minggu** $\rightarrow$ **Full Body** (565 baris / 58.1%)
- **4 hari/minggu** $\rightarrow$ **Upper / Lower** (306 baris / 31.4%)
- **5 hari/minggu** $\rightarrow$ **Push / Pull / Legs (PPL)** (102 baris / 10.5%)

### Aturan Pencegahan Kebocoran Label (*Target Leakage*):
Karena label `Workout_Split` diciptakan langsung dari `Workout_Frequency`, maka kolom `Workout_Frequency` **DILARANG KERAS** dijadikan fitur input $X$.
Jika `Workout_Frequency` ikut masuk ke dalam $X$, Random Forest hanya akan mempelajari aturan sepele (*trivial memorization*): `if freq <= 3 then Full Body`, menghasilkan akurasi palsu 100% tanpa nilai prediksi riil.

### Analisis Kolom `Experience_Level`:
Berdasarkan tabulasi silang (*cross-tabulation*):
- Frekuensi 2 hari $\rightarrow$ 100% Level 1
- Frekuensi 5 hari $\rightarrow$ 100% Level 3
- Frekuensi 3 hari $\rightarrow$ Terbagi Level 1 & 2
- Frekuensi 4 hari $\rightarrow$ Terbagi Level 2 & 3
- Korelasi Pearson antara `Experience_Level` dan `Workout_Frequency` mencapai **0.837** (sangat tinggi). Memasukkan `Experience_Level` berpotensi membocorkan sebagian label. Oleh karena itu, skenario utama model mengeluarkannya demi validitas ilmiah.

---

## 3. Skenario Eksperimen Fitur & Hasil Komparasi

Untuk membuktikan secara ilmiah dampak kebocoran data (*data leakage*), dilakukan 3 skenario eksperimen dengan seed identik (`random_state=42`) dan pembagian *Stratified Split 80:20*:

| Skenario | Deskripsi Fitur $X$ | Akurasi Test | Macro F1 | Status Ilmiah |
| :--- | :--- | :---: | :---: | :--- |
| **Skenario A (Utama / Tanpa Kebocoran Langsung)** | 7 Fitur Fisik & Kebiasaan (`Age`, `Weight`, `Height`, `BMI`, `Fat_Percentage`, `Water_Intake`, `Resting_BPM`) + `Gender` (Binary) + `Workout_Type` (One-Hot 4 kelas). Total 12 fitur. | **64.62%** | **0.5450** | **Dipakai di Aplikasi.** Tidak ada kebocoran langsung dari kolom sumber label (`Workout_Frequency`, `Experience_Level`, dan 4 kolom hasil sesi dikeluarkan dari fitur); label turunan tetap merupakan *proxy*. |
| **Skenario B (Korelasi Pengalaman)** | Skenario A + `Experience_Level` | 72.82% | 0.7069 | Model terbantu oleh korelasi 0.84 dengan frekuensi, namun ada risiko bias pengalaman. |
| **Skenario C (Kebocoran Fatal / Naif)** | Skenario A + `Workout_Frequency` | 100.0% | 1.0000 | **Kebocoran target 100%.** Model tidak melakukan estimasi melainkan hanya membaca label terselubung. |

---

## 4. Metodologi Pelatihan & Validasi (Skenario A)

1. **Pemisahan Data (*Stratified Holdout Split*):**
   - 80% Data Latih (778 sampel)
   - 20% Data Uji (195 sampel)
   - Dilakukan dengan `stratify=y` sebelum tahapan *scaling* atau *encoding* untuk mencegah kebocoran informasi distribusi (*data snooping*).
2. **Pra-pemrosesan Data:**
   - Standarisasi `StandardScaler` hanya di-*fit* pada data latih, kemudian di-*transform* ke data uji. *(Catatan metodologis: `StandardScaler` tidak memengaruhi hasil pemisahan pohon keputusan pada Random Forest; dipertahankan hanya untuk konsistensi inspeksi Z-score fitur pada UI.)*
   - Variabel kategorikal di-*one-hot encode*.
3. **Penanganan Ketidakseimbangan Kelas (*Class Imbalance*):**
   - Kelas Full Body (58.1%) mendominasi dibanding PPL (10.5%).
   - Random Forest dikonfigurasi dengan `class_weight="balanced"` untuk memberi penalti bobot lebih besar pada kesalahan klasifikasi kelas minoritas.
4. **5-Fold Stratified Cross-Validation (pada Data Latih, sesuai `ml/reports/metrics.json`):**
   - Skor Akurasi per fold: `[0.6282, 0.6410, 0.6859, 0.6000, 0.6387]`
   - Rata-rata Akurasi CV: **63.88% ($\pm$ 2.77%)**
   - Rata-rata Balanced Accuracy CV: **62.79% ($\pm$ 2.88%)**
   - Rata-rata Macro F1 CV: **0.5346 ($\pm$ 0.0146)**

---

## 5. Hasil Evaluasi Nyata pada Data Uji (Test Set 195 Sampel)

Hasil eksekusi nyata dari `ml/train.py` (tersimpan di `ml/reports/metrics.json`, tanpa angka hardcode):

- **Overall Accuracy:** **64.62%** (vs Baseline Kelas Mayoritas `Full Body`: **57.95%**, selisih **+6.67%**)
- **Balanced Accuracy:** **65.82%**
- **Macro F1-Score:** **0.5450** (vs Baseline Kelas Mayoritas: **0.2446**, selisih **+0.3004**)
- **Weighted F1-Score:** **0.5831**
- **Catatan Proxy Label:** Label `Workout_Split` diturunkan secara deterministik dari `Workout_Frequency` (`2–3` → Full Body, `4` → Upper/Lower, `5` → Push/Pull/Legs). Tidak ada kebocoran langsung dari kolom sumber label, namun label turunan tetap merupakan *proxy* kebiasaan latihan, bukan kurasi klinis atau pelatih.

### Rincian Per-Kelas:
| Kelas Split | Precision | Recall | F1-Score | Support (Jumlah Data Uji) |
| :--- | :---: | :---: | :---: | :---: |
| **Full Body** | 0.7333 | 0.8761 | 0.7984 | 113 |
| **Upper / Lower** | 0.3000 | 0.0984 | 0.1481 | 61 |
| **Push / Pull / Legs** | 0.5250 | 1.0000 | 0.6885 | 21 |

### Confusion Matrix Nyata:
*Baris = Kelas Aktual, Kolom = Prediksi Model*
- Label urut: `['Full Body', 'Upper / Lower', 'Push / Pull / Legs']`

$$\begin{pmatrix}
99 & 14 & 0 \\
36 & 6 & 19 \\
0 & 0 & 21
\end{pmatrix}$$

### Analisis Kejujuran Akademik:
1. **Mengapa Upper / Lower memiliki recall rendah (0.0984)?**
   Dari 61 member aktual kelas Upper/Lower (frekuensi 4 hari), sebanyak 36 diklasifikasikan sebagai Full Body dan 19 sebagai PPL. Hal ini wajar secara fisiologis karena tanpa mengetahui batasan waktu/hari komitmen member, profil antropometri seseorang yang berlatih 4 hari sangat beririsan dengan mereka yang berlatih 3 hari atau 5 hari.
2. **Mengapa Push / Pull / Legs memiliki recall 1.0000?**
   Seluruh 21 member PPL di data uji berhasil dideteksi karena member yang berlatih 5 hari memiliki ciri fisik yang sangat spesifik dalam dataset: persentase lemak tubuh (`Fat_Percentage`) yang signifikan lebih rendah dan asupan air (`Water_Intake`) yang tinggi.

### Kepentingan Fitur (*Feature Importances*):
1. `Fat_Percentage`: **43.95%** (fitur pembeda paling dominan)
2. `Water_Intake (liters)`: **17.51%**
3. `Weight (kg)`: **12.14%**
4. `BMI`: **7.84%**
5. `Height (m)`: **5.39%**
6. `Age`: **4.97%**
7. `Resting_BPM`: **4.39%**
8. `Gender_Is_Male`: **1.47%**
9. `Workout_Type_*`: Total < **2.5%**

---

## 6. Integrasi Model ke Node.js & UI Frontend

- Model Random Forest yang telah dilatih diekspor langsung ke berkas JSON portabel: `ml/models/random_forest_split.json`.
- Berkas JSON tersebut memuat parameter standarisasi, daftar fitur, dan struktur lengkap ke-100 pohon keputusan (*binary tree nodes, thresholds, child pointers, dan class distributions*).
- Backend Node.js Express membaca `ml/models/random_forest_split.json` dan menjalankan algoritma penelusuran pohon biner secara langsung (*in-memory tree traversal*) sehingga menghasilkan probabilitas voting dan prediksi yang **100% identik secara matematis dengan Scikit-Learn Python**.
- Frontend modal evaluasi membaca langsung dari `ml/reports/metrics.json` via endpoint backend `/api/recommendations/metrics`.
- Disediakan pula script microservice Python FastAPI `ml/api.py` jika pengguna ingin mendemonstrasikan inferensi via server Python.
