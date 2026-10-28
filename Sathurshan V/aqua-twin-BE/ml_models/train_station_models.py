#!/usr/bin/env python3
"""
train_station_models.py
AquaTwin - Per-Station Model Training (3 species × 2 model types)

Trains 6 models total:
  station1_rf_model.joblib    + station1_rf_scaler.joblib    (murrel, Random Forest)
  station1_lstm_model.h5      + station1_lstm_scaler.joblib  (murrel, LSTM)
  station2_rf_model.joblib    + station2_rf_scaler.joblib    (catla)
  station2_lstm_model.h5      + station2_lstm_scaler.joblib  (catla)
  station3_rf_model.joblib    + station3_rf_scaler.joblib    (multispecies)
  station3_lstm_model.h5      + station3_lstm_scaler.joblib  (multispecies)

Also saves per-station threshold JSON files:
  station1_thresholds.json
  station2_thresholds.json
  station3_thresholds.json

Usage:
    # Step 1 — build clean dataset (if not done yet)
    python ml_models/build_from_pondsdata.py

    # Step 2 — train all station models
    python ml_models/train_station_models.py --data data/cleaned_unified_pond_data_v2.csv

    OR for quick test:
    python ml_models/train_station_models.py --data data/training_sample_10k.csv

Requirements: scikit-learn, pandas, numpy, joblib, tensorflow
"""

import argparse
import json
import os
import sys
import warnings
warnings.filterwarnings('ignore')

import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor
from sklearn.multioutput import MultiOutputRegressor
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

try:
    import tensorflow as tf
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import LSTM, Dense, Dropout
    from tensorflow.keras.callbacks import EarlyStopping
    TF_AVAILABLE = True
except ImportError:
    TF_AVAILABLE = False

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))

# ─────────────────────────────────────────────
# Station metadata
# ─────────────────────────────────────────────
STATIONS = {
    'station1': {
        'species':     'murrel',
        'display':     'Station 1 - Murrel (Channa striata)',
        'optimal_ph':  (6.5, 8.0),   # murrel tolerates slightly acidic
        'optimal_do':  (4.0, 9.0),   # murrel is air-breathing, tolerates low DO
        'optimal_temp': (24.0, 32.0),
        'optimal_ammonia': (0.0, 0.5),
    },
    'station2': {
        'species':     'catla',
        'display':     'Station 2 - Catla (Catla catla)',
        'optimal_ph':  (7.0, 8.5),   # catla prefers neutral to slightly alkaline
        'optimal_do':  (5.0, 12.0),
        'optimal_temp': (25.0, 32.0),
        'optimal_ammonia': (0.0, 0.3),
    },
    'station3': {
        'species':     'multispecies',
        'display':     'Station 3 - Multispecies composite',
        'optimal_ph':  (6.5, 8.5),
        'optimal_do':  (5.0, 10.0),
        'optimal_temp': (24.0, 31.0),
        'optimal_ammonia': (0.0, 0.4),
    },
    'station4': {
        'species':     'mudcrab',
        'display':     'Station 4 - Mud crab (Scylla spp.)',
        'optimal_ph':  (7.0, 8.4),   # composite Scylla band (literature)
        'optimal_do':  (4.0, 8.0),
        'optimal_temp': (25.0, 32.0),
        'optimal_ammonia': (0.0, 0.4),
    },
}

# Per-station external source files — appended to the main dataset
# after loading (station4 is built by build_station4_mudcrab.py).
EXTRA_STATION_SOURCES = {
    'station4': os.path.join(SCRIPT_DIR, '..', 'data', 'station4_mudcrab.csv'),
}

# Features used for RF training — lag features encode temporal sequence
FEATURE_COLS = [
    'temperature', 'ph', 'dissolved_oxygen', 'ammonia',
    'turbidity', 'nitrate', 'manganese',
    # Lag 1 (20 min ago)
    'dissolved_oxygen_lag1', 'ammonia_lag1', 'ph_lag1',
    'temperature_lag1', 'turbidity_lag1',
    # Lag 3 (1 hour ago)
    'dissolved_oxygen_lag3', 'ammonia_lag3', 'ph_lag3',
    # Lag 6 (2 hours ago)
    'dissolved_oxygen_lag6', 'ammonia_lag6',
    # Rolling stats
    'dissolved_oxygen_roll3_mean', 'ammonia_roll3_mean', 'ph_roll3_mean',
    'dissolved_oxygen_roll3_std',
    # Trend (rate of change)
    'ammonia_trend', 'do_trend', 'ph_trend', 'temperature_trend',
    # Interaction
    'do_temp_ratio', 'ammonia_do_risk',
    # Temporal
    'hour_of_day', 'is_daytime', 'month',
]

# LSTM sequence parameters
SEQ_LENGTH = 6  # 2 hours of 20-min readings
LSTM_FEATURES = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                 'turbidity', 'nitrate', 'manganese']

TARGET_COLS = [
    'dissolved_oxygen_next',
    'ammonia_next',
    'ph_next',
    'temperature_next',
    'turbidity_next',
    'nitrate_next',
]


# ─────────────────────────────────────────────
# Prepare features for a single station
# ─────────────────────────────────────────────
def prepare_station_data(df: pd.DataFrame, station_id: str):
    station_df = df[df['station_id'].str.lower() == station_id.lower()].copy()

    if len(station_df) < 100:
        print(f'  [WARN] {station_id}: only {len(station_df)} rows - skipping')
        return None, None

    # Keep only columns that exist
    available_features = [c for c in FEATURE_COLS if c in station_df.columns]
    available_targets  = [c for c in TARGET_COLS if c in station_df.columns]

    if len(available_targets) < 3:
        print(f'  [WARN] {station_id}: missing target columns. Did you run build_from_pondsdata.py first?')
        return None, None

    # Drop rows missing any target or more than 30% of features
    subset = station_df[available_features + available_targets].copy()
    subset.dropna(subset=available_targets, inplace=True)

    # Fill remaining feature NaNs with column median (safer than dropping)
    for col in available_features:
        if subset[col].isna().any():
            subset[col].fillna(subset[col].median(), inplace=True)

    subset.dropna(inplace=True)

    if len(subset) < 50:
        print(f'  [WARN] {station_id}: only {len(subset)} clean rows after filtering')
        return None, None

    X = subset[available_features].values
    y = subset[available_targets].values

    print(f'  {station_id}: {len(subset):,} training rows, '
          f'{len(available_features)} features -> {len(available_targets)} targets')
    return X, y


# ─────────────────────────────────────────────
# Prepare sequences for LSTM (3D: samples x timesteps x features)
# ─────────────────────────────────────────────
def prepare_station_sequences(df: pd.DataFrame, station_id: str, seq_length: int = 6):
    """Build 3D sequences for LSTM training from time-ordered station data."""
    station_df = df[df['station_id'].str.lower() == station_id.lower()].copy()

    if len(station_df) < seq_length + 10:
        print(f'  [WARN] {station_id}: only {len(station_df)} rows for LSTM (need >{seq_length})')
        return None, None, None, None

    if 'timestamp' in station_df.columns:
        station_df.sort_values('timestamp', inplace=True)
        station_df.reset_index(drop=True, inplace=True)

    available_features = [c for c in LSTM_FEATURES if c in station_df.columns]
    available_targets  = [c for c in TARGET_COLS if c in station_df.columns]

    if len(available_targets) < 3:
        print(f'  [WARN] {station_id}: missing target columns for LSTM')
        return None, None, None, None

    subset = station_df[available_features + available_targets].copy()
    subset.dropna(subset=available_targets, inplace=True)

    for col in available_features:
        if subset[col].isna().any():
            subset[col].fillna(subset[col].median(), inplace=True)
    subset.dropna(inplace=True)

    if len(subset) < seq_length + 1:
        print(f'  [WARN] {station_id}: only {len(subset)} clean rows for LSTM')
        return None, None, None, None

    feature_vals = subset[available_features].values
    target_vals  = subset[available_targets].values

    X_seqs = []
    y_seqs = []
    for i in range(len(feature_vals) - seq_length + 1):
        X_seqs.append(feature_vals[i:i + seq_length])
        y_seqs.append(target_vals[i + seq_length - 1])

    X_3d = np.array(X_seqs)
    y    = np.array(y_seqs)

    print(f'  {station_id} [LSTM]: {len(X_3d):,} sequences, '
          f'{len(available_features)} features x {seq_length} timesteps -> {len(available_targets)} targets')

    return X_3d, y, available_features, available_targets


# ─────────────────────────────────────────────
# Random Forest model
# ─────────────────────────────────────────────
def train_rf(X_train, y_train, X_test, y_test, station_id, target_names):
    print(f'\n  [RF] Training Random Forest for {station_id} ...')

    base = RandomForestRegressor(
        n_estimators=200,
        max_depth=12,
        min_samples_leaf=3,
        max_features='sqrt',
        random_state=42,
        n_jobs=-1,
    )
    model = MultiOutputRegressor(base, n_jobs=-1)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    mae  = mean_absolute_error(y_test, y_pred)
    r2   = r2_score(y_test, y_pred)

    print(f'  [RF] {station_id} - MAE: {mae:.4f}  R2: {r2:.4f}')

    # Per-target metrics
    for i, tname in enumerate(target_names):
        t_mae = mean_absolute_error(y_test[:, i], y_pred[:, i])
        t_r2  = r2_score(y_test[:, i], y_pred[:, i])
        print(f'       {tname:<30} MAE={t_mae:.4f}  R2={t_r2:.4f}')

    return model


# ─────────────────────────────────────────────
# LSTM model (real sequential model via TensorFlow/Keras)
# ─────────────────────────────────────────────
def train_lstm(X_train, y_train, X_test, y_test, station_id, target_names,
               seq_length, n_features):
    print(f'\n  [LSTM] Training LSTM for {station_id} ...')

    model = Sequential([
        LSTM(128, return_sequences=True, input_shape=(seq_length, n_features)),
        Dropout(0.2),
        LSTM(64),
        Dropout(0.2),
        Dense(64, activation='relu'),
        Dense(len(target_names))
    ])
    model.compile(optimizer='adam', loss='mse', metrics=['mae'])

    early_stop = EarlyStopping(monitor='val_loss', patience=20, restore_best_weights=True)

    model.fit(
        X_train, y_train,
        epochs=100,
        batch_size=64,
        validation_split=0.1,
        callbacks=[early_stop],
        verbose=1,
    )

    y_pred = model.predict(X_test, verbose=0)
    mae = mean_absolute_error(y_test, y_pred)
    r2  = r2_score(y_test, y_pred)

    print(f'  [LSTM] {station_id} - MAE: {mae:.4f}  R2: {r2:.4f}')

    for i, tname in enumerate(target_names):
        t_mae = mean_absolute_error(y_test[:, i], y_pred[:, i])
        t_r2  = r2_score(y_test[:, i], y_pred[:, i])
        print(f'       {tname:<30} MAE={t_mae:.4f}  R2={t_r2:.4f}')

    return model


# ─────────────────────────────────────────────
# Compute and save per-station thresholds
# (learned from actual data, not hardcoded)
# ─────────────────────────────────────────────
def compute_thresholds(df: pd.DataFrame, station_id: str) -> dict:
    station_df = df[df['station_id'].str.lower() == station_id.lower()]
    meta = STATIONS.get(station_id, {})

    thresholds = {
        'station_id': station_id,
        'species': meta.get('species', 'unknown'),
        'row_count': len(station_df),
        'parameters': {}
    }

    params = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia', 'turbidity', 'nitrate']
    for param in params:
        if param not in station_df.columns:
            continue
        s = station_df[param].dropna()
        if len(s) < 10:
            continue
        p5,  p25, p50, p75, p95 = np.percentile(s, [5, 25, 50, 75, 95])
        thresholds['parameters'][param] = {
            'mean':       round(float(s.mean()), 4),
            'std':        round(float(s.std()), 4),
            'min':        round(float(s.min()), 4),
            'max':        round(float(s.max()), 4),
            'p5':         round(float(p5), 4),
            'p95':        round(float(p95), 4),
            'data_optimal': [round(float(p25), 4), round(float(p75), 4)],
            'acceptable':   [round(float(p5),  4), round(float(p95), 4)],
        }

    # Merge with species-specific overrides from STATIONS metadata
    for param_key, (lo, hi) in [
        ('ph',               meta.get('optimal_ph', (6.5, 8.5))),
        ('dissolved_oxygen', meta.get('optimal_do', (5.0, 10.0))),
        ('temperature',      meta.get('optimal_temp', (24.0, 30.0))),
        ('ammonia',          meta.get('optimal_ammonia', (0.0, 0.5))),
    ]:
        if param_key in thresholds['parameters']:
            thresholds['parameters'][param_key]['species_optimal'] = [lo, hi]

    return thresholds


# ─────────────────────────────────────────────
# Main training loop
# ─────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description='Train per-station RF + NN models')
    parser.add_argument('--data', default='data/cleaned_unified_pond_data_v2.csv',
                        help='Path to cleaned dataset')
    parser.add_argument('--station', default=None,
                        help='Train a single station id (e.g. station4); default trains all')
    args = parser.parse_args()

    data_path = os.path.join(os.path.dirname(SCRIPT_DIR), args.data) \
                if not os.path.isabs(args.data) else args.data

    # Also try relative to SCRIPT_DIR parent
    if not os.path.exists(data_path):
        data_path = os.path.join(os.path.dirname(SCRIPT_DIR), 'aqua-twin-BE', args.data)
    if not os.path.exists(data_path):
        data_path = args.data

    if not os.path.exists(data_path):
        print(f'ERROR: Dataset not found: {data_path}')
        print('Run: python ml_models/build_from_pondsdata.py first')
        sys.exit(1)

    print(f'\n{"="*65}')
    print('AquaTwin - Per-Station Model Training')
    print(f'{len(STATIONS)} stations x 2 models (RF + LSTM)')
    print(f'{"="*65}')
    print(f'\nLoading: {data_path}')

    df = pd.read_csv(data_path, low_memory=False)
    df.columns = df.columns.str.strip().str.lower()

    # Normalise station_id column name
    station_col = next((c for c in df.columns if 'station' in c), None)
    if station_col and station_col != 'station_id':
        df.rename(columns={station_col: 'station_id'}, inplace=True)

    if 'station_id' not in df.columns:
        print('ERROR: No station_id column found. Run build_from_pondsdata.py first.')
        sys.exit(1)

    print(f'Rows: {len(df):,} | Stations: {sorted(df["station_id"].str.lower().unique())}')

    # Append external station sources (e.g. station4 mud crab)
    for sid, src in EXTRA_STATION_SOURCES.items():
        if os.path.exists(src):
            ex = pd.read_csv(src, low_memory=False)
            ex.columns = ex.columns.str.strip().str.lower()
            ex['station_id'] = sid
            df = pd.concat([df, ex], ignore_index=True)
            print(f'  + {sid}: appended {len(ex):,} rows from {os.path.basename(src)}')
        else:
            print(f'  {sid}: external source not found ({src}) — skipped')

    results_summary = []

    for station_id, meta in STATIONS.items():
        if args.station and station_id.lower() != args.station.lower():
            continue
        print(f'\n{"-"*65}')
        print(f'{meta["display"]}')
        print(f'{"-"*65}')

        X, y = prepare_station_data(df, station_id)
        if X is None:
            print(f'  Skipping {station_id} - insufficient data')
            continue

        # Determine which targets are available
        station_df = df[df['station_id'].str.lower() == station_id.lower()]
        available_targets = [c for c in TARGET_COLS if c in station_df.columns]

        # Scale features
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)

        # Train/test split (80/20, no shuffle - preserve time order)
        split_idx = int(len(X_scaled) * 0.8)
        X_train, X_test = X_scaled[:split_idx], X_scaled[split_idx:]
        y_train, y_test = y[:split_idx], y[split_idx:]

        print(f'  Train: {len(X_train):,} rows | Test: {len(X_test):,} rows')

        # ── Random Forest ──
        rf_model = train_rf(X_train, y_train, X_test, y_test, station_id, available_targets)

        artifact_dir = os.path.join(SCRIPT_DIR, 'artifacts', 'stations')
        os.makedirs(artifact_dir, exist_ok=True)
        rf_model_path  = os.path.join(artifact_dir, f'{station_id}_rf_model.joblib')
        rf_scaler_path = os.path.join(artifact_dir, f'{station_id}_rf_scaler.joblib')
        joblib.dump(rf_model, rf_model_path)
        joblib.dump(scaler,   rf_scaler_path)
        print(f'  Saved: {rf_model_path}')

        # ── LSTM ──
        if TF_AVAILABLE:
            X_seq, y_seq, lstm_features, lstm_targets = prepare_station_sequences(df, station_id, SEQ_LENGTH)
            if X_seq is not None:
                n_lstm_features = X_seq.shape[2]
                lstm_scaler = StandardScaler()
                X_seq_flat = X_seq.reshape(-1, n_lstm_features)
                X_seq_scaled = lstm_scaler.fit_transform(X_seq_flat).reshape(X_seq.shape)

                split_idx_seq = int(len(X_seq_scaled) * 0.8)
                X_seq_train = X_seq_scaled[:split_idx_seq]
                X_seq_test  = X_seq_scaled[split_idx_seq:]
                y_seq_train = y_seq[:split_idx_seq]
                y_seq_test  = y_seq[split_idx_seq:]

                print(f'  LSTM Train: {len(X_seq_train):,} seqs | Test: {len(X_seq_test):,} seqs')

                lstm_model = train_lstm(X_seq_train, y_seq_train, X_seq_test, y_seq_test,
                                        station_id, lstm_targets, SEQ_LENGTH, n_lstm_features)

                lstm_model_path  = os.path.join(artifact_dir, f'{station_id}_lstm_model.h5')
                lstm_scaler_path = os.path.join(artifact_dir, f'{station_id}_lstm_scaler.joblib')
                lstm_model.save(lstm_model_path)
                joblib.dump(lstm_scaler, lstm_scaler_path)
                print(f'  Saved: {lstm_model_path}')
            else:
                print(f'  [SKIP] Insufficient sequence data for LSTM at {station_id}')
        else:
            print(f'  [SKIP] TensorFlow not installed — skipping LSTM for {station_id}')
            print(f'         Install with: pip install tensorflow')

        # ── Thresholds JSON ──
        thresholds = compute_thresholds(df, station_id)
        thresh_path = os.path.join(artifact_dir, f'{station_id}_thresholds.json')
        with open(thresh_path, 'w') as f:
            json.dump(thresholds, f, indent=2)
        print(f'  Saved: {thresh_path}')

        results_summary.append({
            'station': station_id,
            'species': meta['species'],
            'rows':    len(X),
            'status':  'OK',
        })

    # ── Summary ──
    print(f'\n{"="*65}')
    print('TRAINING COMPLETE')
    print(f'{"="*65}')
    for r in results_summary:
        print(f'  {r["station"]} ({r["species"]}): {r["rows"]:,} rows -- OK')

    print(f'\nArtifacts saved to: {SCRIPT_DIR}')
    print('\nGenerated files:')
    for station_id in STATIONS:
        if any(r['station'] == station_id for r in results_summary):
            for suffix in ['rf_model', 'rf_scaler']:
                print(f'  {station_id}_{suffix}.joblib')
            print(f'  {station_id}_lstm_model.h5')
            print(f'  {station_id}_lstm_scaler.joblib')
            print(f'  {station_id}_thresholds.json')

    print(f'\nNext step: Restart backend - models auto-load on next prediction request')
    print(f'           python ml_models/build_from_pondsdata.py  (if not done yet)')


if __name__ == '__main__':
    main()
