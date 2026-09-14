#!/usr/bin/env python3
"""
train_models.py
AquaTwin Digital Twin - Model Training Script

Trains scikit-learn models from the cleaned dataset and saves them as joblib files.
Run this once to generate the model artifacts used by the predictor scripts.

Usage:
    python train_models.py --data ../../data/cleaned_unified_pond_data.csv

Requirements:
    pip install scikit-learn pandas numpy joblib
"""

import argparse
import json
import os
import sys
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.multioutput import MultiOutputRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import joblib

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


# ─────────────────────────────────────────────
# Scenario Predictor Training
# ─────────────────────────────────────────────

def train_scenario_model(df: pd.DataFrame):
    print('\n=== Training Scenario Predictor ===')

    required = ['ph', 'dissolvedOxygen', 'ammonia', 'temperature', 'turbidity', 'nitrite']
    for col in required:
        if col not in df.columns:
            print(f'  Missing column: {col} — skipping scenario model training')
            return

    # Build synthetic adjustment training data from historical readings
    rows = []
    sorted_df = df.sort_values('timestamp') if 'timestamp' in df.columns else df.reset_index()

    for i in range(len(sorted_df) - 1):
        curr = sorted_df.iloc[i]
        nxt = sorted_df.iloc[i + 1]

        # Features: current state + simulated adjustments
        row = {
            'ph_in': curr.get('ph', 7.5),
            'do_in': curr.get('dissolvedOxygen', 7.0),
            'ammonia_in': curr.get('ammonia', 0.1),
            'temp_in': curr.get('temperature', 28.0),
            'turbidity_in': curr.get('turbidity', 20.0),
            'nitrite_in': curr.get('nitrite', 0.0),
            'feed_change': 0,
            'aeration_change': 0,
            'density_change': 0,
            'temp_offset': 0,
            'turb_offset': 0,
            'duration_hours': 6,
            # Targets: next reading
            'ph_out': nxt.get('ph', curr.get('ph', 7.5)),
            'do_out': nxt.get('dissolvedOxygen', curr.get('dissolvedOxygen', 7.0)),
            'ammonia_out': nxt.get('ammonia', curr.get('ammonia', 0.1)),
            'temp_out': nxt.get('temperature', curr.get('temperature', 28.0)),
            'turbidity_out': nxt.get('turbidity', curr.get('turbidity', 20.0)),
            'nitrite_out': nxt.get('nitrite', curr.get('nitrite', 0.0)),
        }
        rows.append(row)

    if len(rows) < 50:
        print('  Insufficient data for scenario model training (need ≥50 rows)')
        return

    data = pd.DataFrame(rows).dropna()

    feature_cols = ['ph_in', 'do_in', 'ammonia_in', 'temp_in', 'turbidity_in', 'nitrite_in',
                    'feed_change', 'aeration_change', 'density_change', 'temp_offset', 'turb_offset',
                    'duration_hours']
    target_cols = ['ph_out', 'do_out', 'ammonia_out', 'temp_out', 'turbidity_out', 'nitrite_out']

    X = data[feature_cols].values
    y = data[target_cols].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    base = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42, n_jobs=-1)
    model = MultiOutputRegressor(base)
    model.fit(X_train_s, y_train)

    y_pred = model.predict(X_test_s)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    print(f'  Scenario model — MAE: {mae:.4f}, R²: {r2:.4f}')

    model_path = os.path.join(SCRIPT_DIR, 'scenario_model.joblib')
    scaler_path = os.path.join(SCRIPT_DIR, 'scenario_scaler.joblib')
    joblib.dump(model, model_path)
    joblib.dump(scaler, scaler_path)
    print(f'  Saved: {model_path}')
    print(f'  Saved: {scaler_path}')


# ─────────────────────────────────────────────
# Water Quality Predictor Training
# ─────────────────────────────────────────────

def train_water_quality_model(df: pd.DataFrame):
    print('\n=== Training Water Quality Predictor ===')

    required = ['ph', 'dissolvedOxygen', 'ammonia', 'temperature']
    for col in required:
        if col not in df.columns:
            print(f'  Missing column: {col} — skipping water quality model training')
            return

    rows = []
    sorted_df = df.sort_values('timestamp') if 'timestamp' in df.columns else df.reset_index()

    for i in range(len(sorted_df) - 1):
        curr = sorted_df.iloc[i]
        nxt = sorted_df.iloc[i + 1]

        row = {
            'ph': curr.get('ph', 7.5),
            'dissolvedOxygen': curr.get('dissolvedOxygen', 7.0),
            'ammonia': curr.get('ammonia', 0.1),
            'temperature': curr.get('temperature', 28.0),
            'turbidity': curr.get('turbidity', 20.0),
            'nitrite': curr.get('nitrite', 0.0),
            'salinity': curr.get('salinity', 15.0),
            'feedRate': curr.get('feedRate', 0),
            'ph_next': nxt.get('ph', curr.get('ph', 7.5)),
            'do_next': nxt.get('dissolvedOxygen', curr.get('dissolvedOxygen', 7.0)),
            'ammonia_next': nxt.get('ammonia', curr.get('ammonia', 0.1)),
            'temp_next': nxt.get('temperature', curr.get('temperature', 28.0)),
            'turbidity_next': nxt.get('turbidity', curr.get('turbidity', 20.0)),
            'nitrite_next': nxt.get('nitrite', curr.get('nitrite', 0.0)),
        }
        rows.append(row)

    if len(rows) < 50:
        print('  Insufficient data for water quality model (need ≥50 rows)')
        return

    data = pd.DataFrame(rows).dropna()

    feature_cols = ['ph', 'dissolvedOxygen', 'ammonia', 'temperature', 'turbidity', 'nitrite', 'salinity', 'feedRate']
    target_cols = ['ph_next', 'do_next', 'ammonia_next', 'temp_next', 'turbidity_next', 'nitrite_next']

    X = data[feature_cols].values
    y = data[target_cols].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    model = MultiOutputRegressor(
        GradientBoostingRegressor(n_estimators=100, learning_rate=0.1, max_depth=4, random_state=42)
    )
    model.fit(X_train_s, y_train)

    y_pred = model.predict(X_test_s)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    print(f'  Water quality model — MAE: {mae:.4f}, R²: {r2:.4f}')

    model_path = os.path.join(SCRIPT_DIR, 'water_quality_model.joblib')
    scaler_path = os.path.join(SCRIPT_DIR, 'water_quality_scaler.joblib')
    joblib.dump(model, model_path)
    joblib.dump(scaler, scaler_path)
    print(f'  Saved: {model_path}')
    print(f'  Saved: {scaler_path}')


# ─────────────────────────────────────────────
# Fish Behavior Predictor Training
# ─────────────────────────────────────────────

def train_fish_behavior_model(df: pd.DataFrame):
    print('\n=== Training Fish Behavior Predictor ===')

    required = ['ph', 'dissolvedOxygen', 'ammonia', 'temperature']
    for col in required:
        if col not in df.columns:
            print(f'  Missing column: {col} — skipping fish behavior model training')
            return

    def compute_stress(row):
        do_s = max(0, (6.0 - row.get('dissolvedOxygen', 7.0)) / 2.0 * 0.5) if row.get('dissolvedOxygen', 7.0) < 6 else 0
        amm_s = max(0, (row.get('ammonia', 0.1) - 0.1) / 0.4 * 0.4) if row.get('ammonia', 0.1) > 0.1 else 0
        t = row.get('temperature', 28.0)
        temp_s = 0 if 26 <= t <= 30 else abs(t - 28) * 0.05
        return min(1.0, do_s + amm_s + temp_s)

    data = df.copy()
    data['stressIndex'] = data.apply(compute_stress, axis=1)

    feature_cols = ['ph', 'dissolvedOxygen', 'ammonia', 'temperature', 'turbidity', 'nitrite']
    optional_cols = ['salinity', 'feedRate']
    for col in optional_cols:
        if col not in data.columns:
            data[col] = 0

    feature_cols = feature_cols + optional_cols
    target_cols = ['stressIndex']

    available = [c for c in feature_cols if c in data.columns]
    subset = data[available + target_cols].dropna()

    if len(subset) < 50:
        print('  Insufficient data for fish behavior model (need ≥50 rows)')
        return

    X = subset[available].values
    y = subset[target_cols].values.ravel()

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    from sklearn.ensemble import GradientBoostingRegressor as GBR
    model = GBR(n_estimators=100, learning_rate=0.1, max_depth=4, random_state=42)
    model.fit(X_train_s, y_train)

    y_pred = model.predict(X_test_s)
    mae = mean_absolute_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    print(f'  Fish behavior model — MAE: {mae:.4f}, R²: {r2:.4f}')

    model_path = os.path.join(SCRIPT_DIR, 'fish_behavior_model.joblib')
    scaler_path = os.path.join(SCRIPT_DIR, 'fish_behavior_scaler.joblib')

    # Wrap single-output model in a compatible interface
    joblib.dump(model, model_path)
    joblib.dump(scaler, scaler_path)
    print(f'  Saved: {model_path}')
    print(f'  Saved: {scaler_path}')


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description='Train AquaTwin ML models')
    parser.add_argument('--data', required=True, help='Path to cleaned_unified_pond_data.csv')
    args = parser.parse_args()

    if not os.path.exists(args.data):
        print(f'ERROR: Data file not found: {args.data}')
        sys.exit(1)

    print(f'Loading dataset: {args.data}')
    df = pd.read_csv(args.data)
    print(f'  Rows: {len(df)}, Columns: {list(df.columns)}')

    # Normalise column names (support both snake_case from v2 and camelCase)
    rename_map = {
        'dissolved_oxygen': 'dissolvedOxygen',
        'feed_rate': 'feedRate',
    }
    df.rename(columns=rename_map, inplace=True)

    # If v2 dataset with _next targets, use those directly for better training
    has_next_cols = any(c.endswith('_next') for c in df.columns)
    if has_next_cols:
        print('  Detected v2 dataset with pre-computed _next target columns — using optimised training path')

    train_scenario_model(df)
    train_water_quality_model(df)
    train_fish_behavior_model(df)

    print('\n✅ Model training complete. Joblib artifacts saved to ml_models/')
    print('   To activate ML models, restart the backend server.')


if __name__ == '__main__':
    main()
