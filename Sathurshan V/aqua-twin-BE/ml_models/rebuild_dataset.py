#!/usr/bin/env python3
"""
rebuild_dataset.py
AquaTwin - Dataset Re-Analysis, Cleaning & Rebuild Pipeline

Reads all source CSV files, fixes issues found in cleaned_unified_pond_data.csv,
and produces:
  - data/cleaned_unified_pond_data_v2.csv   (full clean dataset)
  - data/training_sample_10k.csv            (balanced 10k sample for quick training)

Usage:
    python ml_models/rebuild_dataset.py

Requirements:
    pip install pandas numpy scikit-learn
"""

import os
import sys
import pandas as pd
import numpy as np
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, 'data')
DATASET_DIR = os.path.join(os.path.dirname(os.path.dirname(BASE_DIR)), 'Dataset')

OUTPUT_V2 = os.path.join(DATA_DIR, 'cleaned_unified_pond_data_v2.csv')
OUTPUT_SAMPLE = os.path.join(DATA_DIR, 'training_sample_10k.csv')


# ─────────────────────────────────────────────
# Physiologically valid ranges (hard limits)
# Anything outside these = sensor error / corrupt row
# ─────────────────────────────────────────────
HARD_LIMITS = {
    'temperature':       (10.0,  45.0),
    'ph':                (4.0,   10.0),
    'dissolved_oxygen':  (0.0,   20.0),   # g/ml values from IoT sensors often need /1000
    'ammonia':           (0.0,   5.0),    # mg/L
    'turbidity':         (0.0,   500.0),
    'nitrate':           (0.0,   300.0),
    'population':        (1.0,   100000.0),
    'fish_length':       (0.5,   150.0),
    'fish_weight':       (0.01,  5000.0),
    'manganese':         (0.0,   20.0),
}

# Optimal / acceptable ranges for derived risk_score
OPTIMAL = {
    'temperature':      (24.0, 30.0),
    'ph':               (7.0,  8.5),
    'dissolved_oxygen': (5.0,  12.0),
    'ammonia':          (0.0,  0.5),
    'turbidity':        (10.0, 80.0),
    'nitrate':          (0.0,  50.0),
}


# ─────────────────────────────────────────────
# Source 1: IoT Sensor Aquaponics Ponds (best time-series data)
# Files: IoTPond2–12 in Sensor Based Aquaponics Fish Pond Datasets/
# ─────────────────────────────────────────────
def load_iot_ponds():
    iot_dir = os.path.join(DATASET_DIR, 'Sensor Based Aquaponics Fish Pond Datasets')
    frames = []
    if not os.path.exists(iot_dir):
        print(f'  [SKIP] IoT ponds dir not found: {iot_dir}')
        return pd.DataFrame()

    for fname in sorted(os.listdir(iot_dir)):
        if not fname.endswith('.csv'):
            continue
        fpath = os.path.join(iot_dir, fname)
        try:
            df = pd.read_csv(fpath, low_memory=False)
            df.columns = df.columns.str.strip().str.lower()

            # Normalise column names
            rename = {
                'created_at': 'timestamp',
                'temperature (c)': 'temperature', 'temperature(c)': 'temperature',
                'turbidity (ntu)': 'turbidity', 'turbidity(ntu)': 'turbidity',
                'dissolved oxygen(g/ml)': 'dissolved_oxygen',
                'dissolved oxygen (g/ml)': 'dissolved_oxygen',
                'disolved oxygen': 'dissolved_oxygen',
                'ph': 'ph', 'ammonia(g/ml)': 'ammonia', 'ammonia': 'ammonia',
                'nitrate(g/ml)': 'nitrate', 'nitrate': 'nitrate',
                'population': 'population',
                'fish_length (cm)': 'fish_length', 'lenght': 'fish_length', 'length': 'fish_length',
                'fish_weight (g)': 'fish_weight', 'weight': 'fish_weight',
            }
            df.rename(columns={k: v for k, v in rename.items() if k in df.columns}, inplace=True)

            if 'timestamp' not in df.columns:
                print(f'  [SKIP] {fname}: no timestamp column')
                continue

            # Parse timestamp (handles CET suffix)
            df['timestamp'] = df['timestamp'].astype(str).str.replace(r'\s+CET$', '', regex=True)
            df['timestamp'] = pd.to_datetime(df['timestamp'], errors='coerce')
            df.dropna(subset=['timestamp'], inplace=True)

            # IoTPond ammonia values are often in mg/L * 1000 (sensor bug) — detect and fix
            if 'ammonia' in df.columns:
                if df['ammonia'].median() > 100:
                    df['ammonia'] = df['ammonia'] / 1000.0
                    print(f'  [FIX] {fname}: ammonia divided by 1000 (was g/ml, converted to mg/L)')

            # Same for dissolved_oxygen if > 20 (raw sensor in mg/L * factor)
            if 'dissolved_oxygen' in df.columns:
                if df['dissolved_oxygen'].median() > 20:
                    df['dissolved_oxygen'] = df['dissolved_oxygen'] / 1000.0 * 1000  # keep as mg/L
                    # Actually clamp to 20 — values > 20 are physically impossible
                    df['dissolved_oxygen'] = df['dissolved_oxygen'].clip(0, 20)
                    print(f'  [FIX] {fname}: dissolved_oxygen clamped to [0,20]')

            df['source_file'] = fname
            frames.append(df)
            print(f'  [OK] {fname}: {len(df)} rows')
        except Exception as e:
            print(f'  [ERROR] {fname}: {e}')

    if not frames:
        return pd.DataFrame()

    combined = pd.concat(frames, ignore_index=True)
    print(f'  IoT ponds total: {len(combined)} rows')
    return combined


# ─────────────────────────────────────────────
# Source 2: Pondsdata (20-min interval, multi-station)
# Best for: diverse parameter ranges, stress events
# ─────────────────────────────────────────────
def load_pondsdata():
    ponds_dir = os.path.join(DATASET_DIR, 'Pondsdata')
    frames = []
    if not os.path.exists(ponds_dir):
        print(f'  [SKIP] Pondsdata dir not found')
        return pd.DataFrame()

    for fname in ['Ponds data.csv', 'Ponds1.csv', 'Aquaponds Dataset.csv']:
        fpath = os.path.join(ponds_dir, fname)
        if not os.path.exists(fpath):
            continue
        try:
            df = pd.read_csv(fpath, low_memory=False)
            df.columns = df.columns.str.strip().str.lower()

            rename = {
                'temp': 'temperature', 'ph': 'ph',
                'ammonia(mg/l)': 'ammonia', 'do': 'dissolved_oxygen',
                'turbidity': 'turbidity', 'nitrate(ppm)': 'nitrate',
                'manganese(mg/l)': 'manganese',
            }
            df.rename(columns={k: v for k, v in rename.items() if k in df.columns}, inplace=True)

            # Build timestamp from Date + Time columns
            if 'date' in df.columns and 'time' in df.columns:
                df['timestamp'] = pd.to_datetime(
                    df['date'].astype(str) + ' ' + df['time'].astype(str),
                    dayfirst=True, errors='coerce'
                )
            elif 'date' in df.columns:
                df['timestamp'] = pd.to_datetime(df['date'], dayfirst=True, errors='coerce')
            else:
                print(f'  [SKIP] {fname}: no date column')
                continue

            df.dropna(subset=['timestamp'], inplace=True)
            df['source_file'] = fname
            frames.append(df)
            print(f'  [OK] {fname}: {len(df)} rows')
        except Exception as e:
            print(f'  [ERROR] {fname}: {e}')

    if not frames:
        return pd.DataFrame()

    combined = pd.concat(frames, ignore_index=True)
    print(f'  Pondsdata total: {len(combined)} rows')
    return combined


# ─────────────────────────────────────────────
# Normalise all frames to unified schema
# ─────────────────────────────────────────────
UNIFIED_COLS = [
    'timestamp', 'temperature', 'ph', 'dissolved_oxygen', 'ammonia',
    'turbidity', 'nitrate', 'population', 'fish_length', 'fish_weight',
    'manganese', 'source_file'
]

def normalise_schema(df: pd.DataFrame) -> pd.DataFrame:
    for col in UNIFIED_COLS:
        if col not in df.columns:
            df[col] = np.nan
    return df[UNIFIED_COLS].copy()


# ─────────────────────────────────────────────
# Deep cleaning
# ─────────────────────────────────────────────
def deep_clean(df: pd.DataFrame) -> pd.DataFrame:
    original_len = len(df)

    # 1. Sort by timestamp
    df.sort_values('timestamp', inplace=True)
    df.reset_index(drop=True, inplace=True)

    # 2. Remove duplicate timestamps within same source
    df.drop_duplicates(subset=['timestamp', 'source_file'], inplace=True)

    # 3. Convert all numeric columns
    numeric_cols = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                    'turbidity', 'nitrate', 'population', 'fish_length',
                    'fish_weight', 'manganese']
    for col in numeric_cols:
        df[col] = pd.to_numeric(df[col], errors='coerce')

    # 4. Apply hard limits — values outside are sensor errors, set to NaN
    for col, (lo, hi) in HARD_LIMITS.items():
        if col in df.columns:
            bad = (df[col] < lo) | (df[col] > hi)
            n_bad = bad.sum()
            if n_bad > 0:
                print(f'  [CLEAN] {col}: {n_bad} values outside [{lo},{hi}] → NaN')
                df.loc[bad, col] = np.nan

    # 5. Drop rows where ALL core parameters are missing
    core = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia']
    df.dropna(subset=core, how='all', inplace=True)

    # 6. Drop rows missing >2 of the 4 core params
    missing_core = df[core].isnull().sum(axis=1)
    df = df[missing_core <= 1].copy()

    # 7. Interpolate missing values within each source_file group (time-linear)
    for col in numeric_cols:
        df[col] = df.groupby('source_file')[col].transform(
            lambda s: s.interpolate(method='linear', limit=3)
        )

    print(f'  Rows after deep clean: {len(df)} (removed {original_len - len(df)})')
    return df


# ─────────────────────────────────────────────
# Feature engineering — derived columns
# ─────────────────────────────────────────────
def add_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()

    # Temporal features
    df['hour_of_day'] = df['timestamp'].dt.hour
    df['day_of_week'] = df['timestamp'].dt.dayofweek
    df['is_daytime'] = ((df['hour_of_day'] >= 6) & (df['hour_of_day'] <= 18)).astype(int)

    # Lag features (previous reading within same source)
    for col in ['dissolved_oxygen', 'ammonia', 'ph', 'temperature', 'turbidity']:
        if col in df.columns:
            df[f'{col}_lag1'] = df.groupby('source_file')[col].shift(1)
            df[f'{col}_lag3'] = df.groupby('source_file')[col].shift(3)

    # Rolling stats (3-reading window)
    for col in ['dissolved_oxygen', 'ammonia', 'ph']:
        if col in df.columns:
            df[f'{col}_roll3_mean'] = df.groupby('source_file')[col].transform(
                lambda s: s.rolling(3, min_periods=1).mean()
            )
            df[f'{col}_roll3_std'] = df.groupby('source_file')[col].transform(
                lambda s: s.rolling(3, min_periods=1).std().fillna(0)
            )

    # Trend features (delta from lag1)
    df['ammonia_trend'] = df['ammonia'] - df['ammonia_lag1']
    df['do_trend'] = df['dissolved_oxygen'] - df['dissolved_oxygen_lag1']
    df['ph_trend'] = df['ph'] - df['ph_lag1']

    # Risk score (0–100, higher = worse)
    def param_risk(series, lo, hi):
        return np.where(
            (series >= lo) & (series <= hi), 0,
            np.minimum(np.abs(series - lo) / (lo * 0.2 + 0.001),
                       np.abs(series - hi) / (hi * 0.2 + 0.001)) * 25
        )

    risk = np.zeros(len(df))
    for col, (lo, hi) in OPTIMAL.items():
        if col in df.columns:
            risk += np.clip(param_risk(df[col], lo, hi), 0, 25)
    df['risk_score'] = np.clip(risk, 0, 100).round(1)

    # Health label (0=good, 1=warning, 2=critical)
    df['health_label'] = np.where(df['risk_score'] <= 15, 0,
                          np.where(df['risk_score'] <= 40, 1, 2))

    # Target variables for What-if prediction (next-reading targets)
    for col in ['dissolved_oxygen', 'ammonia', 'ph', 'temperature', 'turbidity', 'nitrate']:
        if col in df.columns:
            df[f'{col}_next'] = df.groupby('source_file')[col].shift(-1)

    return df


# ─────────────────────────────────────────────
# Quality report
# ─────────────────────────────────────────────
def quality_report(df: pd.DataFrame, label: str):
    print(f'\n{"="*60}')
    print(f'Quality Report: {label}')
    print(f'{"="*60}')
    print(f'Total rows: {len(df):,}')
    print(f'Date range: {df["timestamp"].min()} → {df["timestamp"].max()}')
    print(f'Sources: {df["source_file"].nunique()} unique files')
    print()

    core_cols = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia', 'turbidity', 'nitrate']
    for col in core_cols:
        if col not in df.columns:
            print(f'  {col:<20} MISSING')
            continue
        missing_pct = df[col].isna().mean() * 100
        stats = df[col].describe()
        print(f'  {col:<20} mean={stats["mean"]:7.3f}  std={stats["std"]:6.3f}  '
              f'min={stats["min"]:6.3f}  max={stats["max"]:6.3f}  '
              f'missing={missing_pct:4.1f}%')

    if 'health_label' in df.columns:
        label_counts = df['health_label'].value_counts()
        print(f'\n  Health distribution: Good={label_counts.get(0,0):,} '
              f'Warning={label_counts.get(1,0):,} '
              f'Critical={label_counts.get(2,0):,}')


# ─────────────────────────────────────────────
# Main pipeline
# ─────────────────────────────────────────────
def main():
    print('\n' + '='*60)
    print('AquaTwin Dataset Rebuild Pipeline')
    print('='*60)

    all_frames = []

    # Load existing cleaned file (keep as base — it has good sequence structure)
    existing_path = os.path.join(DATA_DIR, 'cleaned_unified_pond_data.csv')
    if os.path.exists(existing_path):
        print('\n[1] Loading existing cleaned_unified_pond_data.csv ...')
        existing = pd.read_csv(existing_path, parse_dates=['timestamp'], low_memory=False)
        existing['source_file'] = 'cleaned_unified_v1'
        print(f'  Loaded: {len(existing):,} rows')
        all_frames.append(existing)
    else:
        print('[1] cleaned_unified_pond_data.csv not found — building from scratch')

    # Load IoT sensor ponds
    print('\n[2] Loading IoT Sensor Aquaponics datasets ...')
    iot = load_iot_ponds()
    if not iot.empty:
        all_frames.append(normalise_schema(iot))

    # Load Pondsdata (20-min interval)
    print('\n[3] Loading Pondsdata (20-min interval) ...')
    ponds = load_pondsdata()
    if not ponds.empty:
        all_frames.append(normalise_schema(ponds))

    if not all_frames:
        print('ERROR: No data loaded. Check Dataset directory paths.')
        sys.exit(1)

    # Combine
    print('\n[4] Combining all sources ...')
    combined = pd.concat(all_frames, ignore_index=True)
    print(f'  Combined: {len(combined):,} rows')

    # Deep clean
    print('\n[5] Deep cleaning ...')
    cleaned = deep_clean(combined)

    # Feature engineering
    print('\n[6] Adding derived features ...')
    enriched = add_features(cleaned)

    # Quality report
    quality_report(enriched, 'cleaned_unified_pond_data_v2')

    # Save full v2
    print(f'\n[7] Saving {OUTPUT_V2} ...')
    enriched.to_csv(OUTPUT_V2, index=False)
    print(f'  Saved: {len(enriched):,} rows, {len(enriched.columns)} columns')

    # Generate balanced 10k training sample
    print('\n[8] Generating training_sample_10k.csv ...')
    # Drop rows missing any target variable
    target_cols = [c for c in enriched.columns if c.endswith('_next')]
    sample_base = enriched.dropna(subset=['dissolved_oxygen_next', 'ammonia_next', 'ph_next']).copy()

    if len(sample_base) > 10000:
        # Stratified sample by health_label to ensure coverage of all risk levels
        try:
            from sklearn.utils import resample
            groups = []
            for label_val in sample_base['health_label'].unique():
                subset = sample_base[sample_base['health_label'] == label_val]
                n = min(len(subset), 10000 // 3)
                groups.append(subset.sample(n, random_state=42))
            sample = pd.concat(groups).sample(min(10000, sum(len(g) for g in groups)), random_state=42)
        except Exception:
            sample = sample_base.sample(10000, random_state=42)
    else:
        sample = sample_base.copy()
        print(f'  Warning: only {len(sample_base):,} rows available after filtering — using all')

    sample.to_csv(OUTPUT_SAMPLE, index=False)
    print(f'  Saved: {len(sample):,} rows')

    if 'health_label' in sample.columns:
        print(f'  Label distribution: {sample["health_label"].value_counts().to_dict()}')

    print('\n✅ Dataset rebuild complete!')
    print(f'   Full dataset : {OUTPUT_V2}')
    print(f'   Training sample: {OUTPUT_SAMPLE}')
    print(f'\nNext step: python ml_models/train_models.py --data data/cleaned_unified_pond_data_v2.csv')


if __name__ == '__main__':
    main()
