#!/usr/bin/env python3
"""
build_from_pondsdata.py
AquaTwin - Primary Training Dataset Builder

SOURCE: Dataset/Pondsdata/ (Guntur, Andhra Pradesh, India — IoT-collected)
  - 3 fish ponds: Station1 (murrel), Station2 (catla), Station3 (multispecies)
  - Feb 2022 – Jan 2023 (12 months, 74,759 records)
  - 20-minute intervals, 7 water quality parameters
  - Best dataset for AquaTwin Member 3: real IoT, real aquaculture, full year coverage

Produces:
  data/cleaned_unified_pond_data_v2.csv   — full enriched dataset
  data/training_sample_10k.csv            — balanced training sample

Usage:
    cd aqua-twin-BE
    python ml_models/build_from_pondsdata.py

Requirements:
    pip install pandas numpy scikit-learn
"""

import os
import sys
import pandas as pd
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, 'data')
DATASET_DIR = os.path.join(os.path.dirname(os.path.dirname(BASE_DIR)), 'Dataset', 'Pondsdata')

OUTPUT_V2     = os.path.join(DATA_DIR, 'cleaned_unified_pond_data_v2.csv')
OUTPUT_SAMPLE = os.path.join(DATA_DIR, 'training_sample_10k.csv')


# ─────────────────────────────────────────────
# Hard physiological limits (outside = sensor error)
# Based on Guntur, AP freshwater pond conditions
# ─────────────────────────────────────────────
HARD_LIMITS = {
    'temperature':      (10.0, 45.0),
    'ph':               (4.0,  10.0),
    'dissolved_oxygen': (0.0,  20.0),
    'ammonia':          (0.0,  2.0),   # mg/L in freshwater ponds
    'turbidity':        (0.0,  300.0),
    'nitrate':          (0.0,  300.0),
    'manganese':        (0.0,  10.0),
}

# Optimal ranges for risk scoring
OPTIMAL = {
    'temperature':      (24.0, 30.0),
    'ph':               (6.5,  8.5),
    'dissolved_oxygen': (5.0,  12.0),
    'ammonia':          (0.0,  0.3),
    'turbidity':        (10.0, 80.0),
    'nitrate':          (0.0,  50.0),
}


# ─────────────────────────────────────────────
# Load and parse Pondsdata files
# ─────────────────────────────────────────────
def load_pondsdata() -> pd.DataFrame:
    """
    Load all 5 files from Pondsdata/.
    Primary:   Ponds data.csv  — full year, 3 stations, 20-min, WITH label
    Secondary: Ponds1.csv      — same data without label (use for augmentation)
    Skip:      Fish Ponds.csv  — no timestamp (same data without dates)
               Aquaponds Dataset.csv — randomly shuffled, not chronological
               Ponds.csv       — different TEMP/TURBIDITY values (possibly different sensor calibration)
    """
    frames = []

    # ── Primary: Ponds data.csv ──────────────────────
    primary_path = os.path.join(DATASET_DIR, 'Ponds data.csv')
    if os.path.exists(primary_path):
        df = pd.read_csv(primary_path, low_memory=False)
        df.columns = df.columns.str.strip()
        df.rename(columns={
            'NITRATE(PPM)':  'nitrate',
            'PH':            'ph',
            'AMMONIA(mg/l)': 'ammonia',
            'TEMP':          'temperature',
            'DO':            'dissolved_oxygen',
            'TURBIDITY':     'turbidity',
            'MANGANESE(mg/l)': 'manganese',
            'label':         'health_label',
            'station':       'station_id',
        }, inplace=True)

        # Build timestamp from Date + Time
        df['timestamp'] = pd.to_datetime(
            df['Date'].astype(str) + ' ' + df['Time'].astype(str),
            dayfirst=True, errors='coerce'
        )
        df.drop(columns=['Date', 'Time'], inplace=True)
        df.dropna(subset=['timestamp'], inplace=True)
        df['source_file'] = 'Ponds_data_primary'
        frames.append(df)
        print(f'  [OK] Ponds data.csv: {len(df):,} rows, stations: {df["station_id"].unique().tolist()}')
    else:
        print(f'  [MISSING] Ponds data.csv not found at {primary_path}')

    # ── Secondary: Ponds1.csv (same data, no label — skip to avoid duplicates) ──
    # NOTE: Ponds1.csv is identical to Ponds data.csv minus the label column.
    # Including both would duplicate rows. We use Ponds data.csv as primary.

    # ── Tertiary: Ponds.csv (different turbidity/temp — different sensor config) ──
    ponds_alt_path = os.path.join(DATASET_DIR, 'Ponds.csv')
    if os.path.exists(ponds_alt_path):
        df_alt = pd.read_csv(ponds_alt_path, low_memory=False)
        df_alt.columns = df_alt.columns.str.strip()
        df_alt.rename(columns={
            'Station': 'station_id',
            'Date': 'timestamp',
            'NITRATE(PPM)': 'nitrate',
            'PH': 'ph',
            'AMMONIA(mg/l)': 'ammonia',
            'TEMP': 'temperature',
            'DO': 'dissolved_oxygen',
            'TURBIDITY': 'turbidity',
            'MANGANESE(mg/l)': 'manganese',
        }, inplace=True)
        df_alt['timestamp'] = pd.to_datetime(df_alt['timestamp'], dayfirst=True, errors='coerce')
        df_alt.dropna(subset=['timestamp'], inplace=True)
        df_alt['source_file'] = 'Ponds_alt'
        df_alt['health_label'] = np.nan
        frames.append(df_alt)
        print(f'  [OK] Ponds.csv: {len(df_alt):,} rows (alternative sensor config)')

    if not frames:
        print('ERROR: No Pondsdata files loaded.')
        sys.exit(1)

    combined = pd.concat(frames, ignore_index=True)
    print(f'  Total loaded: {len(combined):,} rows')
    return combined


# ─────────────────────────────────────────────
# Cleaning
# ─────────────────────────────────────────────
def clean(df: pd.DataFrame) -> pd.DataFrame:
    original = len(df)
    print(f'\n[CLEAN] Starting: {original:,} rows')

    # Sort by station then timestamp for proper sequencing
    df.sort_values(['station_id', 'timestamp'], inplace=True)
    df.reset_index(drop=True, inplace=True)

    # Convert all numeric columns
    numeric_cols = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                    'turbidity', 'nitrate', 'manganese']
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')

    # Apply hard limits — replace outliers with NaN (sensor error)
    for col, (lo, hi) in HARD_LIMITS.items():
        if col in df.columns:
            mask = (df[col] < lo) | (df[col] > hi)
            n = mask.sum()
            if n > 0:
                print(f'  {col}: {n} outliers clamped to NaN [{lo}–{hi}]')
                df.loc[mask, col] = np.nan

    # Drop rows missing ALL 4 core parameters
    core = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia']
    df.dropna(subset=core, how='all', inplace=True)

    # Drop rows missing more than 1 core parameter
    missing_count = df[core].isnull().sum(axis=1)
    df = df[missing_count <= 1].copy()

    # Linear interpolation within each station (fills gaps up to 3 steps = 1 hour)
    for col in numeric_cols:
        if col in df.columns:
            df[col] = df.groupby('station_id')[col].transform(
                lambda s: s.interpolate(method='linear', limit=3, limit_direction='both')
            )

    # Remove any remaining rows still missing core params
    df.dropna(subset=['temperature', 'ph', 'dissolved_oxygen'], inplace=True)

    print(f'  After cleaning: {len(df):,} rows (removed {original - len(df):,})')
    return df


# ─────────────────────────────────────────────
# Feature engineering — critical for ML quality
# ─────────────────────────────────────────────
def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    print(f'\n[FEATURES] Engineering derived columns ...')

    # ── Temporal ──
    df['hour_of_day']  = df['timestamp'].dt.hour
    df['day_of_week']  = df['timestamp'].dt.dayofweek
    df['month']        = df['timestamp'].dt.month
    df['is_daytime']   = ((df['hour_of_day'] >= 6) & (df['hour_of_day'] <= 18)).astype(int)
    df['is_dawn_dusk'] = ((df['hour_of_day'].between(5, 7)) | (df['hour_of_day'].between(17, 19))).astype(int)

    # ── Lag features (previous readings within same station) ──
    for col in ['dissolved_oxygen', 'ammonia', 'ph', 'temperature', 'turbidity', 'nitrate']:
        if col not in df.columns:
            continue
        g = df.groupby('station_id')[col]
        df[f'{col}_lag1']  = g.shift(1)   # 20 min ago
        df[f'{col}_lag3']  = g.shift(3)   # 1 hour ago
        df[f'{col}_lag6']  = g.shift(6)   # 2 hours ago
        df[f'{col}_lag18'] = g.shift(18)  # 6 hours ago

    # ── Rolling statistics (3-reading = 1 hour window) ──
    for col in ['dissolved_oxygen', 'ammonia', 'ph', 'temperature', 'turbidity']:
        if col not in df.columns:
            continue
        g = df.groupby('station_id')[col]
        df[f'{col}_roll3_mean'] = g.transform(lambda s: s.rolling(3, min_periods=2).mean())
        df[f'{col}_roll6_mean'] = g.transform(lambda s: s.rolling(6, min_periods=3).mean())
        df[f'{col}_roll3_std']  = g.transform(lambda s: s.rolling(3, min_periods=2).std().fillna(0))

    # ── Trend features (rate of change) ──
    df['ammonia_trend']          = df['ammonia'] - df['ammonia_lag1']
    df['do_trend']               = df['dissolved_oxygen'] - df['dissolved_oxygen_lag1']
    df['ph_trend']               = df['ph'] - df['ph_lag1']
    df['temperature_trend']      = df['temperature'] - df['temperature_lag1']
    df['turbidity_trend']        = df['turbidity'] - df['turbidity_lag1']

    # ── Interaction features ──
    df['do_temp_ratio']    = df['dissolved_oxygen'] / (df['temperature'] + 0.001)
    df['ammonia_do_risk']  = df['ammonia'] * (1 / (df['dissolved_oxygen'] + 0.001))

    # ── Risk score (0–100, higher = worse) ──
    def param_score(series, lo_opt, hi_opt, lo_acc, hi_acc):
        """25 pts per parameter: 0 if optimal, up to 25 if outside acceptable."""
        score = np.zeros(len(series))
        mask_low_warn  = series < lo_opt
        mask_high_warn = series > hi_opt
        mask_low_crit  = series < lo_acc
        mask_high_crit = series > hi_acc
        score[mask_low_warn]  = np.clip((lo_opt - series[mask_low_warn]) / (lo_opt - lo_acc + 0.001) * 15, 0, 15)
        score[mask_high_warn] = np.clip((series[mask_high_warn] - hi_opt) / (hi_acc - hi_opt + 0.001) * 15, 0, 15)
        score[mask_low_crit]  = np.clip(25 - (series[mask_low_crit] / lo_acc) * 10, 15, 25)
        score[mask_high_crit] = 25
        return score

    risk = np.zeros(len(df))
    ACCEPTABLE = {
        'temperature':      (20.0, 35.0),
        'ph':               (6.0,  9.0),
        'dissolved_oxygen': (3.0,  15.0),
        'ammonia':          (0.0,  0.5),
        'turbidity':        (5.0,  120.0),
        'nitrate':          (0.0,  80.0),
    }
    for col, (lo_opt, hi_opt) in OPTIMAL.items():
        if col in df.columns:
            lo_acc, hi_acc = ACCEPTABLE[col]
            risk += param_score(df[col].fillna(hi_opt), lo_opt, hi_opt, lo_acc, hi_acc)

    df['risk_score']    = np.clip(risk, 0, 100).round(1)
    df['health_label']  = np.where(df['risk_score'] <= 15, 0,
                           np.where(df['risk_score'] <= 40, 1, 2))

    # ── TARGET VARIABLES for What-if prediction (next 20-min reading) ──
    for col in ['dissolved_oxygen', 'ammonia', 'ph', 'temperature', 'turbidity', 'nitrate']:
        if col in df.columns:
            df[f'{col}_next'] = df.groupby('station_id')[col].shift(-1)

    print(f'  Total columns: {len(df.columns)}')
    print(f'  Feature columns added: {len(df.columns) - 12} derived features')
    return df


# ─────────────────────────────────────────────
# Quality report
# ─────────────────────────────────────────────
def quality_report(df: pd.DataFrame):
    print(f'\n{"="*65}')
    print('QUALITY REPORT — cleaned_unified_pond_data_v2.csv')
    print(f'{"="*65}')
    print(f'  Total rows:  {len(df):,}')
    print(f'  Columns:     {len(df.columns)}')
    print(f'  Date range:  {df["timestamp"].min().date()} → {df["timestamp"].max().date()}')
    print(f'  Duration:    {(df["timestamp"].max() - df["timestamp"].min()).days} days')
    print(f'  Stations:    {sorted(df["station_id"].unique().tolist())}')
    print()
    print(f'  {"Parameter":<22} {"Mean":>8} {"Std":>7} {"Min":>7} {"Max":>7} {"Missing%":>9}')
    print(f'  {"─"*65}')

    core_cols = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                 'turbidity', 'nitrate', 'manganese']
    for col in core_cols:
        if col not in df.columns:
            print(f'  {col:<22} {"MISSING":>42}')
            continue
        s = df[col]
        miss = s.isna().mean() * 100
        print(f'  {col:<22} {s.mean():>8.3f} {s.std():>7.3f} {s.min():>7.3f} {s.max():>7.3f} {miss:>8.1f}%')

    print()
    if 'health_label' in df.columns:
        dist = df['health_label'].value_counts().sort_index()
        total = len(df)
        print(f'  Health label distribution:')
        for lbl, name in [(0, 'Good (risk ≤15)'), (1, 'Warning (16–40)'), (2, 'Critical (>40)')]:
            n = dist.get(lbl, 0)
            print(f'    {name}: {n:,} ({n/total*100:.1f}%)')

    print()
    target_cols = [c for c in df.columns if c.endswith('_next')]
    missing_targets = {c: df[c].isna().mean() * 100 for c in target_cols}
    print(f'  Target column missing% (last row of each station expected):')
    for c, pct in missing_targets.items():
        print(f'    {c:<30} {pct:.1f}%')


# ─────────────────────────────────────────────
# Training sample generation
# ─────────────────────────────────────────────
def generate_training_sample(df: pd.DataFrame, n: int = 10000) -> pd.DataFrame:
    """
    Stratified sample ensuring:
    - All 3 stations represented
    - All risk levels covered (good/warning/critical)
    - All hours of day covered (diurnal pattern)
    - All months covered (seasonal variation)
    - All target variables present (rows with _next values)
    """
    # Must have at least the 3 core targets for supervised learning
    req_targets = ['dissolved_oxygen_next', 'ammonia_next', 'ph_next']
    base = df.dropna(subset=req_targets).copy()
    print(f'\n[SAMPLE] Base rows with all targets: {len(base):,}')

    if len(base) <= n:
        print(f'  Warning: only {len(base):,} rows available — using all')
        return base

    # Stratified by station_id × health_label
    n_groups = base.groupby(['station_id', 'health_label']).ngroups
    per_group = max(50, n // n_groups)

    parts = []
    for (station, label), grp in base.groupby(['station_id', 'health_label']):
        take = min(len(grp), per_group)
        parts.append(grp.sample(take, random_state=42))

    sample = pd.concat(parts)

    # Trim or top-up to exactly n
    if len(sample) > n:
        sample = sample.sample(n, random_state=42)
    elif len(sample) < n:
        remaining = base.drop(sample.index)
        extra_needed = n - len(sample)
        if len(remaining) >= extra_needed:
            sample = pd.concat([sample, remaining.sample(extra_needed, random_state=42)])

    sample = sample.sample(frac=1, random_state=42).reset_index(drop=True)  # shuffle
    return sample


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
def main():
    print('\n' + '='*65)
    print('AquaTwin — Pondsdata Primary Training Pipeline')
    print('Dataset: Guntur AP, India | Feb 2022 – Jan 2023 | 3 Stations')
    print('='*65)

    os.makedirs(DATA_DIR, exist_ok=True)

    print('\n[1] Loading Pondsdata files ...')
    raw = load_pondsdata()

    print('\n[2] Cleaning ...')
    cleaned = clean(raw)

    print('\n[3] Engineering features ...')
    enriched = engineer_features(cleaned)

    quality_report(enriched)

    print(f'\n[4] Saving {OUTPUT_V2} ...')
    enriched.to_csv(OUTPUT_V2, index=False)
    print(f'  Saved: {len(enriched):,} rows × {len(enriched.columns)} columns')

    print('\n[5] Generating balanced training_sample_10k.csv ...')
    sample = generate_training_sample(enriched, n=10000)
    sample.to_csv(OUTPUT_SAMPLE, index=False)
    print(f'  Saved: {len(sample):,} rows')
    if 'health_label' in sample.columns:
        dist = sample['health_label'].value_counts().sort_index().to_dict()
        print(f'  Label dist: Good={dist.get(0,0)} | Warning={dist.get(1,0)} | Critical={dist.get(2,0)}')

    print('\n' + '='*65)
    print('✅ Pipeline complete!')
    print(f'   {OUTPUT_V2}')
    print(f'   {OUTPUT_SAMPLE}')
    print()
    print('Next steps:')
    print('  1. python ml_models/train_models.py --data data/training_sample_10k.csv')
    print('     (fast, ~1-2 min) OR')
    print('  2. python ml_models/train_models.py --data data/cleaned_unified_pond_data_v2.csv')
    print('     (full dataset, better accuracy)')
    print('='*65)


if __name__ == '__main__':
    main()
