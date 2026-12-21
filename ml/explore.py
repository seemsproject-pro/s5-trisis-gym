import pandas as pd
import numpy as np

df = pd.read_csv("gym_members_exercise_tracking.csv")
print("Dataset shape:", df.shape)
print("\nColumns:", df.columns.tolist())
print("\nMissing values:\n", df.isnull().sum())

print("\n--- Workout_Frequency distribution ---")
print(df['Workout_Frequency (days/week)'].value_counts().sort_index())

print("\n--- Experience_Level vs Workout_Frequency crosstab ---")
print(pd.crosstab(df['Experience_Level'], df['Workout_Frequency (days/week)']))

print("\n--- Workout_Type distribution ---")
print(df['Workout_Type'].value_counts())

print("\n--- Summary Statistics (Numeric) ---")
numeric_cols = ['Age', 'Weight (kg)', 'Height (m)', 'BMI', 'Fat_Percentage', 'Water_Intake (liters)', 'Resting_BPM']
print(df[numeric_cols].describe())

# Check correlations with Workout_Frequency
print("\n--- Correlation with Workout_Frequency ---")
corr = df[numeric_cols + ['Workout_Frequency (days/week)', 'Experience_Level']].corr()
print(corr['Workout_Frequency (days/week)'].sort_values(ascending=False))
