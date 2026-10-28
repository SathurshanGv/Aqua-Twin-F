#!/usr/bin/env python3
"""
train_water_quality_model.py
Trains the Water Quality Prediction model using the unified pond dataset.

Input features:  ph, dissolved_oxygen, ammonia, temperature, turbidity, nitrate, salinity, feedRate
Output targets:  ph_next, dissolved_oxygen_next, ammonia_next, temperature_next, turbidity_next, nitrate_next

Model: MultiOutputRegressor with GradientBoostingRegressor base
Saves: water_quality_model.joblib, water_quality_scaler.joblib
"""

import os
import sys
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.multioutput import MultiOutputRegressor
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import r2_score, mean_absolute_error
import joblib

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(SCRIPT_DIR, '..', 'data', 'training_sample_10k.csv')
MODEL_PATH = os.path.join(SCRIPT_DIR, 'artifacts', 'water_quality', 'water_quality_model.joblib')
SCALER_PATH = os.path.join(SCRIPT_DIR, 'artifacts', 'water_quality', 'water_quality_scaler.joblib')

def main():
    print("Loading training data...")
    df = pd.read_csv(DATA_PATH)
    print(f"  Loaded {len(df)} rows")

    # Input features (matching water_quality_predictor.py forecast_ml)
    feature_cols = ['ph', 'dissolved_oxygen', 'ammonia', 'temperature', 'turbidity', 'nitrate']
    # Add salinity and feedRate as defaults (not in dataset)
    df['salinity'] = 15.0
    df['feedRate'] = 0.0
    feature_cols.extend(['salinity', 'feedRate'])

    # Target columns
    target_cols = ['ph_next', 'dissolved_oxygen_next', 'ammonia_next',
                   'temperature_next', 'turbidity_next', 'nitrate_next']

    # Drop rows with NaN in features or targets
    df_clean = df.dropna(subset=feature_cols + target_cols)
    print(f"  After dropping NaN: {len(df_clean)} rows")

    X = df_clean[feature_cols].values
    y = df_clean[target_cols].values

    # Train/test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    print(f"  Train: {len(X_train)}, Test: {len(X_test)}")

    # Scale features
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # Train model
    print("Training MultiOutputRegressor with GradientBoosting...")
    base = GradientBoostingRegressor(
        n_estimators=150,
        max_depth=5,
        learning_rate=0.1,
        subsample=0.8,
        random_state=42
    )
    model = MultiOutputRegressor(base)
    model.fit(X_train_scaled, y_train)

    # Evaluate
    y_pred = model.predict(X_test_scaled)
    print("\n--- Evaluation ---")
    for i, col in enumerate(target_cols):
        r2 = r2_score(y_test[:, i], y_pred[:, i])
        mae = mean_absolute_error(y_test[:, i], y_pred[:, i])
        print(f"  {col}: R²={r2:.4f}, MAE={mae:.4f}")

    # Overall
    r2_overall = r2_score(y_test, y_pred)
    mae_overall = mean_absolute_error(y_test, y_pred)
    print(f"  Overall: R²={r2_overall:.4f}, MAE={mae_overall:.4f}")

    # Save
    joblib.dump(model, MODEL_PATH)
    joblib.dump(scaler, SCALER_PATH)
    print(f"\nSaved model to {MODEL_PATH}")
    print(f"Saved scaler to {SCALER_PATH}")

if __name__ == '__main__':
    main()
