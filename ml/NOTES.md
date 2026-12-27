# Catatan Metodologi & Eksperimen Machine Learning (Trisis Gym)

Dokumen ini merupakan catatan resmi metodologi, pemilihan fitur, penanganan kebocoran data (*data leakage*), optimasi *hyperparameter*, kalibrasi referensi empiris dataset Kaggle, dan evaluasi model Machine Learning untuk proyek:
**"Penerapan Algoritma Random Forest untuk Rekomendasi Program Latihan (Workout Split) dan Target Makronutrisi Berdasarkan Profil Kebugaran (Studi Kasus: Trisis Gym)"**.

---

## 1. Sumber Data & Analisis Kolom Dataset

- **Dataset:** *Gym Members Exercise Dataset* (Kaggle — `gym_members_exercise_tracking.csv`).
- **Jumlah Data:** 973 baris, 15 kolom asli, 0 *missing values*.
- **Daftar Kolom Asli:**
  1. `Age` (Numerik: 18 – 59 tahun)
  2. `Gender` (Kategorikal: `Male`, `Female`)
  3. `Weight (kg)` (Numerik: 40.0 – 129.9 kg)
  4. `Height (m)` (Numerik: 1.50 – 2.00 m)
  5. `Max_BPM` (Numerik: 160 – 199 bpm)
  6. `Avg_BPM` (Numerik: 120 – 169 bpm)
  7. `Resting_BPM` (Numerik: 50 – 74 bpm)
  8. `Session_Duration (hours)` (Numerik: 0.50 – 2.00 jam)
  9. `Calories_Burned` (Numerik: 303 – 1783 kkal/sesi)
  10. `Workout_Type` (Kategorikal: `Cardio`, `HIIT`, `Strength`, `Yoga`)
  11. `Fat_Percentage` (Numerik: 10.0 – 35.0%)
  12. `Water_Intake (liters)` (Numerik: 1.5 – 3.7 liter/hari)
  13. `Workout_Frequency (days/week)` (Numerik diskret: 2, 3, 4, 5 hari/minggu)
  14. `Experience_Level` (Ordinal pra-sesi: `1` = Pemula, `2` = Menengah, `3` = Lanjutan)
  15. `BMI` (Numerik: 12.32 – 49.84 kg/m²)

### Catatan Kritis Pemisahan Fitur (*Anti-Leakage*):
1. **Kolom Sumber Penentu Label (`Workout_Frequency`):**
   Karena label target `Workout_Split` diturunkan secara deterministik dari `Workout_Frequency (days/week)`, maka kolom `Workout_Frequency` **DILARANG KERAS** dimasukkan ke dalam fitur masukan $X$ pada `RandomForestClassifier`.
2. **Kolom Hasil Sesi Latihan (*Post-Session Sensor Outcomes*):**
   `Calories_Burned`, `Avg_BPM`, `Max_BPM`, dan `Session_Duration (hours)` adalah hasil pengukuran sensor setelah sesi latihan selesai. Keempat kolom ini **wajib dikeluarkan dari vektor fitur $X$ klasifikasi split** agar tidak terjadi *look-ahead bias*. Namun, distribusi empiris keempat kolom ini pada 973 sampel Kaggle diekstrak secara sah sebagai **Referensi Kohort Empiris** (target durasi menit sesi, zona detak jantung latihan, dan model estimasi pembakaran kalori per sesi gym).
3. **`Fitness Goal`:**
   Tidak terdapat pada dataset Kaggle, sehingga hanya dipakai pada kalkulator **Baseline Makronutrisi (Mifflin-St Jeor)** untuk menentukan defisit/surplus kalori dan rasio protein, serta tidak dimasukkan ke vektor input Random Forest.

---

## 2. Derivasi Label Target & Peran Fisiologis `Experience_Level`

Label `Workout_Split` diturunkan dari `Workout_Frequency (days/week)`:
- **2 – 3 hari/minggu** $\rightarrow$ **Full Body** (565 baris / 58.1%)
- **4 hari/minggu** $\rightarrow$ **Upper / Lower** (306 baris / 31.4%)
- **5 hari/minggu** $\rightarrow$ **Push / Pull / Legs** (102 baris / 10.5%)

### Keputusan Pemilihan 13 Fitur Pra-Sesi (Termasuk `Experience_Level`):
Berdasarkan audit tabulasi silang pada dataset Kaggle (`n = 973`):
- `Experience_Level = 1` (Pemula): 376 Full Body, 0 Upper/Lower, 0 PPL.
- `Experience_Level = 2` (Menengah): 189 Full Body (46.6%), 217 Upper/Lower (53.4%), 0 PPL.
- `Experience_Level = 3` (Lanjutan): 0 Full Body, 89 Upper/Lower (46.6%), 102 PPL (53.4%).

Analisis ilmiah:
1. `Experience_Level` **bukan** kolom hasil sesi dan **bukan** kolom penentu label (`Workout_Frequency`). `Experience_Level` adalah atribut asesmen pra-sesi yang secara eksplisit diinput member pada formulir **Profil Kebugaran** (`Pemula`, `Menengah`, `Lanjutan`).
2. Tanpa `Experience_Level` (ablasi 12 fitur biometrik saja), distribusi antropometri member *Full Body* (`Fat_Percentage` 20.0–35.0%) dan *Upper / Lower* (`Fat_Percentage` 10.0–34.9%) tumpang tindih hampir sempurna pada rentang lemak $\ge 20\%$, menyebabkan recall kelas *Upper / Lower* jatuh ke **9.84%** (`F1 = 0.1481`).
3. Dengan menyertakan `Experience_Level` bersama 12 fitur biometrik & preferensi gaya latihan (total **13 fitur pra-sesi**, tetap tanpa `Workout_Frequency` dan tanpa 4 kolom hasil sesi), model menggabungkan tingkat pengalaman latihan (`44.29%` importance) dengan komposisi lemak tubuh (`39.90%` importance) dan hidrasi (`3.95%` importance) untuk memisahkan ketiga kelas split secara seimbang. Perlu dicatat secara transparan bahwa `Experience_Level` memiliki korelasi Pearson $r = 0.837$ terhadap frekuensi latihan di dataset Kaggle, namun setiap level pengalaman menengah dan lanjutan tetap terbagi hampir 50:50 di antara dua kelas split sehingga keputusan akhir tetap ditentukan oleh kombinasi biometrik member.

---

## 3. Optimasi Hyperparameter & Komparasi Skenario

Pemilihan *hyperparameter* dilakukan murni melalui **5-Fold Stratified Cross-Validation pada 80% Data Latih (`n = 778`)** tanpa mengintip 20% Data Uji (`n = 195`):
- `n_estimators = 100`
- `criterion = "entropy"`
- `max_depth = 5`
- `min_samples_split = 6`
- `min_samples_leaf = 3`
- `max_features = 0.6`
- `class_weight = "balanced"`
- `random_state = 42`

| Skenario | Deskripsi Fitur $X$ | Akurasi Test | Macro F1 | Catatan Metodologi |
| :--- | :--- | :---: | :---: | :--- |
| **Skenario A (Ablasi Biometrik)** | 12 fitur biometrik & tipe latihan (tanpa `Experience_Level`) | 64.62% | 0.5450 | Recall *Upper / Lower* rendah (9.84%) karena irisan biometrik pemula vs menengah. |
| **Skenario B (Model Aktif)** | **13 fitur profil & asesmen pra-sesi** (`Age`, `Weight`, `Height`, `BMI`, `Fat_Percentage`, `Water_Intake`, `Resting_BPM`, `Experience_Level`, `Gender`, 4 `Workout_Type`) | **72.31%** | **0.7047** | **Dipakai di Aplikasi.** Bebas `Workout_Frequency` & kolom hasil sesi; seluruh 3 kelas split terprediksi seimbang. |
| **Skenario C (Kebocoran Fatal)** | 13 fitur + `Workout_Frequency (days/week)` | 100.0% | 1.0000 | **Target leakage 100%** (dilarang digunakan karena menghafal aturan sumber label). |

---

## 4. Hasil Evaluasi Nyata pada Data Latih (5-Fold CV) & Data Uji (Holdout Test Set)

Seluruh angka dihasilkan langsung oleh eksekusi `ml/train.py` dan disimpan ke `ml/reports/metrics.json`:

### A. 5-Fold Stratified Cross-Validation (Data Latih `n = 778`)
- **Mean CV Accuracy:** **70.95% ($\pm$ 2.31%)**
- **Mean CV Balanced Accuracy:** **76.47% ($\pm$ 2.54%)**
- **Mean CV Macro F1-Score:** **0.6921 ($\pm$ 0.0268)**

### B. Holdout Test Set (`n = 195`)
- **Overall Test Accuracy:** **72.31%** (vs Baseline Kelas Mayoritas `Full Body`: **57.95%**, peningkatan **+14.36%**)
- **Balanced Accuracy:** **79.29%**
- **Macro F1-Score:** **0.7047** (vs Baseline Kelas Mayoritas: **0.2446**, peningkatan **+0.4601**)
- **Weighted F1-Score:** **0.7379**

### C. Metrik Per-Kelas (`n = 195`)
| Kelas Split | Precision | Recall | F1-Score | Support |
| :--- | :---: | :---: | :---: | :---: |
| **Full Body** | 1.0000 | 0.6903 | **0.8168** | 113 |
| **Upper / Lower** | 0.5455 | 0.6885 | **0.6087** | 61 |
| **Push / Pull / Legs** | 0.5250 | 1.0000 | **0.6885** | 21 |

### D. Confusion Matrix Nyata (`Baris = Aktual, Kolom = Prediksi`)
Urutan label: `['Full Body', 'Upper / Lower', 'Push / Pull / Legs']`

$$\begin{pmatrix}
78 & 35 & 0 \\
0 & 42 & 19 \\
0 & 0 & 21
\end{pmatrix}$$

Tidak terdapat kesalahan klasifikasi ekstrem lintas dua tingkat (*0 Full Body diklasifikasikan sebagai PPL, dan 0 PPL diklasifikasikan sebagai Full Body*).

### E. Urutan Kepentingan Fitur (*Feature Importances*)
1. `Experience_Level`: **44.29%**
2. `Fat_Percentage`: **39.90%**
3. `Water_Intake (liters)`: **3.95%**
4. `Weight (kg)`: **2.78%**
5. `BMI`: **2.69%**
6. `Age`: **2.11%**
7. `Resting_BPM`: **1.80%**
8. `Height (m)`: **1.72%**
9. `Gender_Is_Male` & `Workout_Type_*`: **0.76%**

---

## 5. Kalibrasi Nutrisi, Hidrasi & Estimasi Pembakaran Kalori Sesi dari Dataset Kaggle

1. **Makronutrisi Harian (Baseline Transparan Mifflin-St Jeor):**
   Karena dataset Kaggle tidak memuat kolom konsumsi gram protein/karbohidrat/lemak harian, perhitungan BMR, TDEE, *Safety Floor* (`1400 kkal` pria / `1200 kkal` wanita), dan distribusi makronutrisi tetap menggunakan persamaan ilmiah **Mifflin-St Jeor** secara transparan sesuai `AGENTS.md` §9.
2. **Model Estimasi Pembakaran Kalori Sesi Gym (`Calories_Burned` Dataset Kaggle):**
   Pada pembagian data uji 20% yang sama (`n = 195`), dilakukan evaluasi prediksi `Calories_Burned` per sesi latihan dari fitur profil pra-sesi + durasi latihan terencana (tanpa `Avg_BPM` dan `Max_BPM`):
   - *Mean Baseline*: `MAE = 207.91 kkal`, `RMSE = 267.70 kkal`, $R^2 = -0.0020$
   - *RandomForestRegressor*: `MAE = 81.67 kkal`, `RMSE = 103.55 kkal`, $R^2 = 0.8501$
   - *Ridge Calibrated Estimator*: `MAE = 80.92 kkal`, `RMSE = 98.94 kkal`, $R^2 = 0.8631$
   Parameter terkalibrasi ini diekspor ke `metrics.json` dan `random_forest_split.json` untuk memberikan estimasi pembakaran kalori per sesi gym dan kontribusi kalori mingguan latihan pada halaman Workout Split dan Nutrisi.
3. **Referensi Empiris Kohort Kaggle (`n = 973`):**
   Statistik median dan rentang interkuartil (`P25 – P75`) untuk durasi sesi (`68 mnt` Full Body, `81 mnt` Upper/Lower, `107 mnt` PPL), asupan air (`2.4 L`, `2.7 L`, `3.5 L`), zona detak jantung latihan (`Avg_BPM` ~131–157 bpm), dan persentase lemak tubuh diekspor langsung ke `ml/reports/metrics.json` dan disinkronkan ke `server/src/ml/` serta `client/src/data/` tanpa angka *hardcode*.
