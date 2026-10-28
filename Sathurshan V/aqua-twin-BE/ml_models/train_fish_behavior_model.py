#!/usr/bin/env python3
"""
train_fish_behavior_model.py
Trains the Fish Behavior Prediction model using the unified pond dataset.

Input features:  ph, dissolved_oxygen, ammonia, temperature, turbidity, nitrate, salinity, dailyRationGrams, feedingTimesPerDay
Output target:   stress_index (0-1, computed from water quality parameters)

Model: RandomForestClassifier for feeding response + RandomForestRegressor for stress index
Saves: fish_behavior_model.joblib, fish_behavior_scaler.joblib
"""

import os
import sys
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import r2_score, mean_absolute_error, accuracy_score
import joblib

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(SCRIPT_DIR, '..', 'data', 'training_sample_10k.csv')
MODEL_PATH = os.path.join(SCRIPT_DIR, 'artifacts', 'fish_behavior', 'fish_behavior_model.joblib')
SCALER_PATH = os.path.join(SCRIPT_DIR, 'artifacts', 'fish_behavior', 'fish_behavior_scaler.joblib')

# Stress computation functions (matching fish_behavior_predictor.py)
def do_stress(do_val):
    if do_val >= 6.0:
        return 0.0
    if do_val >= 4.0:
        return (6.0 - do_val) / 2.0 * 0.5
    return min(1.0, (4.0 - do_val) / 2.0 + 0.5)

def ammonia_stress(ammonia):
    if ammonia <= 0.1:
        return 0.0
    if ammonia <= 0.5:
        return (ammonia - 0.1) / 0.4 * 0.4
    return min(1.0, 0.4 + (ammonia - 0.5) / 0.5 * 0.6)

def temperature_stress(temp):
    if 26 <= temp <= 30:
        return 0.0
    if 24 <= temp < 26:
        return (26 - temp) / 2.0 * 0.3
    if 30 < temp <= 32:
        return (temp - 30) / 2.0 * 0.3
    if 22 <= temp < 24:
        return 0.3 + (24 - temp) / 2.0 * 0.4
    if 32 < temp <= 35:
        return 0.3 + (temp - 32) / 3.0 * 0.4
    return 1.0

def ph_stress(ph):
    if 7.5 <= ph <= 8.5:
        return 0.0
    if 7.0 <= ph < 7.5:
        return (7.5 - ph) / 0.5 * 0.3
    if 8.5 < ph <= 9.0:
        return (ph - 8.5) / 0.5 * 0.3
    return min(1.0, 0.3 + 0.7)

def turbidity_stress(turbidity):
    if 20 <= turbidity <= 50:
        return 0.0
    if turbidity < 20:
        return (20 - turbidity) / 20.0 * 0.2
    if turbidity <= 100:
        return (turbidity - 50) / 50.0 * 0.3
    return min(1.0, 0.3 + (turbidity - 100) / 100.0 * 0.5)

def compute_stress_index(row):
    weights = {'do': 0.35, 'ammonia': 0.30, 'temperature': 0.20, 'ph': 0.10, 'turbidity': 0.05}
    scores = {
        'do': do_stress(row['dissolved_oxygen']),
        'ammonia': ammonia_stress(row['ammonia']),
        'temperature': temperature_stress(row['temperature']),
        'ph': ph_stress(row['ph']),
        'turbidity': turbidity_stress(row['turbidity']),
    }
    return sum(weights[k] * scores[k] for k in weights)

def main():
    print("Loading training data...")
    df = pd.read_csv(DATA_PATH)
    print(f"  Loaded {len(df)} rows")

    # Input features (matching fish_behavior_predictor.py predict_ml)
    feature_cols = ['ph', 'dissolved_oxygen', 'ammonia', 'temperature', 'turbidity', 'nitrate']
    # Add defaults for fields not in dataset
    df['salinity'] = 15.0
    df['dailyRationGrams'] = 0.0
    df['feedingTimesPerDay'] = 2
    feature_cols.extend(['salinity', 'dailyRationGrams', 'feedingTimesPerDay'])

    # Drop rows with NaN in features
    df_clean = df.dropna(subset=feature_cols).copy()
    print(f"  After dropping NaN: {len(df_clean)} rows")

    # Compute stress index as target
    df_clean['stress_index'] = df_clean.apply(compute_stress_index, axis=1)

    X = df_clean[feature_cols].values
    y = df_clean['stress_index'].values

    # Train/test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    print(f"  Train: {len(X_train)}, Test: {len(X_test)}")

    # Scale features
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # Train model
    print("Training RandomForestRegressor for stress index...")
    model = RandomForestRegressor(
        n_estimators=150,
        max_depth=12,
        min_samples_split=5,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train_scaled, y_train)

    # Evaluate
    y_pred = model.predict(X_test_scaled)
    r2 = r2_score(y_test, y_pred)
    mae = mean_absolute_error(y_test, y_pred)
    print(f"\n--- Evaluation ---")
    print(f"  Stress Index: R²={r2:.4f}, MAE={mae:.4f}")

    # Classify feeding response from stress index
    def feeding_response(si):
        if si <= 0.15: return 'excellent'
        if si <= 0.35: return 'good'
        if si <= 0.60: return 'reduced'
        return 'suppressed'

    y_test_class = [feeding_response(s) for s in y_test]
    y_pred_class = [feeding_response(s) for s in y_pred]
    acc = accuracy_score(y_test_class, y_pred_class)
    print(f"  Feeding Response Accuracy: {acc:.4f}")

    # Save
    joblib.dump(model, MODEL_PATH)
    joblib.dump(scaler, SCALER_PATH)
    print(f"\nSaved model to {MODEL_PATH}")
    print(f"Saved scaler to {SCALER_PATH}")

if __name__ == '__main__':
    main()
