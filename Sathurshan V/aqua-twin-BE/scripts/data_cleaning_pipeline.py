"""
AquaTwin Trainer — Data Cleaning Pipeline
=========================================
Loads all raw CSV datasets, standardizes columns, cleans outliers,
unifies units, and exports cleaned files for the Digital Twin platform.

Author: Sathurshan (Member 3)
Target: React Native + Node.js + Firebase stack
"""

import os
import glob
import pandas as pd
import numpy as np
from datetime import datetime

# ---------------------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATASET_DIR = os.path.join(BASE_DIR, '..', '..', 'Dataset')
OUTPUT_DIR = os.path.join(BASE_DIR, 'data')

IOT_POND_GLOB = os.path.join(DATASET_DIR, 'Sensor Based Aquaponics Fish Pond Datasets', 'IoTPond*.csv')
PONDS_DATA_PATH = os.path.join(DATASET_DIR, 'Pondsdata', 'Ponds data.csv')

os.makedirs(OUTPUT_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# COLUMN NAME MAPPINGS
# ---------------------------------------------------------------------------
COLUMN_MAP_IOT = {
    # temperature
    'Temperature (C)': 'temperature',
    'Temperature(C)': 'temperature',
    'temperature(C)': 'temperature',
    'temperature (C)': 'temperature',
    'TEMPERATURE': 'temperature',
    # ph
    'PH': 'ph',
    'pH': 'ph',
    # dissolved oxygen
    'Dissolved Oxygen(g/ml)': 'dissolved_oxygen',
    'Dissolved Oxygen (g/ml)': 'dissolved_oxygen',
    'Dissolved Oxygen(g/ml) ': 'dissolved_oxygen',
    'Dissolved Oxygen (mg/L)': 'dissolved_oxygen',
    'Dissolved Oxygen (mg/L)\n': 'dissolved_oxygen',
    'DISOLVED OXYGEN': 'dissolved_oxygen',
    'Dissolved Oxygen (g/ml)': 'dissolved_oxygen',
    # ammonia
    'Ammonia(g/ml)': 'ammonia',
    'Ammonia (mg/L)': 'ammonia',
    'Ammonia (mg/L)\n': 'ammonia',
    'AMMONIA': 'ammonia',
    # turbidity
    'Turbidity (NTU)': 'turbidity',
    'Turbidity(NTU)': 'turbidity',
    'turbidity (NTU)': 'turbidity',
    'TURBIDITY': 'turbidity',
    # nitrate
    'Nitrate(g/ml)': 'nitrate',
    'Nitrate (mg/L)': 'nitrate',
    'Nitrate (mg/L)\n': 'nitrate',
    'NITRATE': 'nitrate',
    # population
    'Population': 'population',
    # fish length
    'Fish_Length (cm)': 'fish_length',
    'Fish_Length(cm)': 'fish_length',
    'Fish_length(cm)': 'fish_length',
    'Length': 'fish_length',
    'Lenght': 'fish_length',
    'Total_length (cm)': 'fish_length',
    # fish weight
    'Fish_Weight(g)': 'fish_weight',
    'Fish_Weight (g)': 'fish_weight',
    'Fish_weight(g)': 'fish_weight',
    'Weight (g)': 'fish_weight',
    'Weight': 'fish_weight',
    # timestamp
    'created_at': 'timestamp',
    'Date': 'timestamp_date',
}

COLUMN_MAP_PONDS = {
    'Date': 'timestamp_date',
    'Time': 'timestamp_time',
    'TEMP': 'temperature',
    'PH': 'ph',
    'DO': 'dissolved_oxygen',
    'AMMONIA(mg/l)': 'ammonia',
    'TURBIDITY': 'turbidity',
    'NITRATE(PPM)': 'nitrate',
    'MANGANESE(mg/l)': 'manganese',
    'label': 'health_label',
}

# ---------------------------------------------------------------------------
# OUTLIER / VALIDATION RANGES
# ---------------------------------------------------------------------------
VALID_RANGES = {
    'temperature': (10.0, 40.0),          # °C
    'ph': (4.0, 11.0),
    'dissolved_oxygen': (0.0, 20.0),      # mg/L
    'turbidity': (0.0, 200.0),            # NTU
    'ammonia': (0.0, 10.0),               # mg/L
    'nitrate': (0.0, 200.0),            # mg/L
    'fish_length': (1.0, 100.0),        # cm
    'fish_weight': (1.0, 2000.0),       # g
}

# ---------------------------------------------------------------------------
# HELPERS
# ---------------------------------------------------------------------------
def normalize_column_name(col: str) -> str:
    """Strip whitespace and map known aliases."""
    col = str(col).strip()
    return col


def coerce_timestamp(series: pd.Series, fmt_hint: str = None) -> pd.Series:
    """Try multiple datetime formats."""
    cleaned = pd.to_datetime(series, errors='coerce')
    # If most failed, try explicit formats
    if cleaned.isna().sum() > len(series) * 0.5 and fmt_hint:
        cleaned = pd.to_datetime(series, format=fmt_hint, errors='coerce')
    return cleaned


def clip_outliers(df: pd.DataFrame, col: str, low: float, high: float) -> pd.DataFrame:
    """Replace values outside [low, high] with NaN."""
    if col in df.columns:
        before = df[col].notna().sum()
        df[col] = df[col].where((df[col] >= low) & (df[col] <= high))
        after = df[col].notna().sum()
        if before != after:
            print(f"    [CLIP] {col}: {before - after} rows clipped outside [{low}, {high}]")
    return df


def clean_iot_file(path: str) -> pd.DataFrame:
    """Load and clean a single IoTPond CSV."""
    print(f"\n  Loading {os.path.basename(path)} ...")
    df = pd.read_csv(path, encoding='utf-8', low_memory=False)
    original_rows = len(df)
    print(f"    Original rows: {original_rows}")

    # Preserve Unnamed: 0 if it looks like a timestamp (e.g. IoTPond8)
    if 'Unnamed: 0' in df.columns:
        sample = str(df['Unnamed: 0'].dropna().iloc[0]) if not df['Unnamed: 0'].dropna().empty else ''
        if 'T' in sample or '+' in sample or '-' in sample[:10]:
            df = df.rename(columns={'Unnamed: 0': 'created_at'})
            print(f"    [INFO] Renamed 'Unnamed: 0' -> 'created_at' (looks like timestamp)")

    # Drop remaining completely empty unnamed columns
    unnamed = [c for c in df.columns if 'Unnamed' in str(c)]
    if unnamed:
        df = df.drop(columns=unnamed)
        print(f"    Dropped unnamed columns: {unnamed}")

    # Rename columns via mapping
    df = df.rename(columns={k: v for k, v in COLUMN_MAP_IOT.items() if k in df.columns})

    # Handle timestamp: strip timezone abbreviations like CET / UTC before parsing
    ts_col = None
    if 'timestamp' in df.columns:
        ts_col = 'timestamp'
    elif 'created_at' in df.columns:
        ts_col = 'created_at'
    elif 'timestamp_date' in df.columns:
        ts_col = 'timestamp_date'
    else:
        date_cols = [c for c in df.columns if 'date' in c.lower() or 'time' in c.lower() or 'created' in c.lower()]
        if date_cols:
            ts_col = date_cols[0]

    if ts_col and ts_col in df.columns:
        # Strip timezone strings like CET, UTC, GMT
        cleaned_series = df[ts_col].astype(str).str.replace(r'\s+(CET|UTC|GMT)\b', '', regex=True, case=False)
        df['timestamp'] = pd.to_datetime(cleaned_series, errors='coerce')
        if ts_col != 'timestamp':
            df = df.drop(columns=[ts_col])

    # Drop rows with unparseable timestamp
    before_ts = len(df)
    df = df.dropna(subset=['timestamp'])
    if len(df) < before_ts:
        print(f"    Dropped {before_ts - len(df)} rows with bad timestamps")

    # Ensure target columns exist (fill missing with NaN)
    target_cols = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                   'turbidity', 'nitrate', 'population', 'fish_length', 'fish_weight']
    for col in target_cols:
        if col not in df.columns:
            df[col] = np.nan
            print(f"    [WARN] Missing column '{col}' — filled with NaN")

    # Convert numeric
    for col in target_cols:
        df[col] = pd.to_numeric(df[col], errors='coerce')

    # Clip outliers
    for col, (low, high) in VALID_RANGES.items():
        df = clip_outliers(df, col, low, high)

    # Handle the -127 temperature sentinel explicitly
    if 'temperature' in df.columns:
        neg_temps = (df['temperature'] < -50).sum()
        if neg_temps > 0:
            df.loc[df['temperature'] < -50, 'temperature'] = np.nan
            print(f"    [FIX] Replaced {neg_temps} sentinel temps (-127) with NaN")

    # Drop rows where ALL water params are missing
    water_params = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia', 'turbidity', 'nitrate']
    df = df.dropna(subset=water_params, how='all')

    print(f"    Cleaned rows: {len(df)}  (retention: {len(df)/original_rows:.1%})")
    return df


def clean_ponds_data(path: str) -> pd.DataFrame:
    """Load and clean the Ponds data.csv reference dataset."""
    print(f"\n  Loading {os.path.basename(path)} ...")
    df = pd.read_csv(path, encoding='utf-8', low_memory=False)
    original_rows = len(df)
    print(f"    Original rows: {original_rows}")

    # Rename
    df = df.rename(columns={k: v for k, v in COLUMN_MAP_PONDS.items() if k in df.columns})

    # Build timestamp from Date + Time
    if 'timestamp_date' in df.columns and 'timestamp_time' in df.columns:
        df['timestamp'] = pd.to_datetime(
            df['timestamp_date'].astype(str) + ' ' + df['timestamp_time'].astype(str),
            errors='coerce',
            dayfirst=True  # e.g. 01-02-2022
        )
        df = df.drop(columns=['timestamp_date', 'timestamp_time'])
    elif 'timestamp_date' in df.columns:
        df['timestamp'] = pd.to_datetime(df['timestamp_date'], errors='coerce', dayfirst=True)
        df = df.drop(columns=['timestamp_date'])

    before_ts = len(df)
    df = df.dropna(subset=['timestamp'])
    if len(df) < before_ts:
        print(f"    Dropped {before_ts - len(df)} rows with bad timestamps")

    # Ensure target columns
    for col in ['temperature', 'ph', 'dissolved_oxygen', 'ammonia', 'turbidity', 'nitrate']:
        if col not in df.columns:
            df[col] = np.nan
    for col in ['population', 'fish_length', 'fish_weight']:
        if col not in df.columns:
            df[col] = np.nan  # Pondsdata has no fish growth metrics

    # Convert numeric
    for col in ['temperature', 'ph', 'dissolved_oxygen', 'ammonia', 'turbidity', 'nitrate', 'manganese']:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')

    # Clip outliers
    for col, (low, high) in VALID_RANGES.items():
        df = clip_outliers(df, col, low, high)

    # Drop rows with no water params
    water_params = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia', 'turbidity', 'nitrate']
    df = df.dropna(subset=water_params, how='all')

    print(f"    Cleaned rows: {len(df)}  (retention: {len(df)/original_rows:.1%})")
    return df


# ---------------------------------------------------------------------------
# MAIN
# ---------------------------------------------------------------------------
def main():
    print("=" * 60)
    print("AquaTwin Trainer — Data Cleaning Pipeline")
    print("=" * 60)

    all_frames = []

    # 1. IoTPond files
    iot_paths = sorted(glob.glob(IOT_POND_GLOB))
    print(f"\nFound {len(iot_paths)} IoTPond files.")
    for p in iot_paths:
        df = clean_iot_file(p)
        if len(df) > 0:
            all_frames.append(df)

    # 2. Ponds data.csv
    if os.path.exists(PONDS_DATA_PATH):
        df = clean_ponds_data(PONDS_DATA_PATH)
        if len(df) > 0:
            all_frames.append(df)
    else:
        print(f"\n  [WARN] Not found: {PONDS_DATA_PATH}")

    if not all_frames:
        print("\n[ERROR] No dataframes to merge. Exiting.")
        return

    # -----------------------------------------------------------------------
    # UNIFY & DEDUPLICATE
    # -----------------------------------------------------------------------
    print("\n" + "=" * 60)
    print("Merging datasets ...")
    unified = pd.concat(all_frames, ignore_index=True, sort=False)

    # Normalize timestamps: force to UTC then strip timezone so all are tz-naive
    unified['timestamp'] = pd.to_datetime(unified['timestamp'], utc=True, errors='coerce').dt.tz_localize(None)

    # Keep only the standard columns (plus metadata we want to keep)
    keep_cols = ['timestamp', 'temperature', 'ph', 'dissolved_oxygen',
                 'ammonia', 'turbidity', 'nitrate',
                 'population', 'fish_length', 'fish_weight',
                 'manganese', 'health_label']
    keep_cols = [c for c in keep_cols if c in unified.columns]
    unified = unified[keep_cols]

    # Sort by timestamp
    unified = unified.sort_values('timestamp').reset_index(drop=True)

    # Optional: drop exact duplicates
    before_dedup = len(unified)
    unified = unified.drop_duplicates(subset=['timestamp'] + [c for c in keep_cols if c != 'timestamp'], keep='first')
    after_dedup = len(unified)
    if after_dedup < before_dedup:
        print(f"  Dropped {before_dedup - after_dedup} duplicate rows")

    print(f"\nUnified dataset shape: {unified.shape}")
    print("Column summary:")
    for col in unified.columns:
        non_null = unified[col].notna().sum()
        print(f"  {col:20s}: {non_null:>10,} / {len(unified):,} non-null ({non_null/len(unified):.1%})")

    # -----------------------------------------------------------------------
    # SAVE
    # -----------------------------------------------------------------------
    main_out = os.path.join(OUTPUT_DIR, 'cleaned_unified_pond_data.csv')
    unified.to_csv(main_out, index=False)
    print(f"\n[OK] Saved main file: {main_out}")

    # Sample (stratified by month to keep temporal spread)
    unified['year_month'] = unified['timestamp'].dt.to_period('M')
    sample_size = min(1000, len(unified))
    if sample_size < len(unified):
        sample = unified.groupby('year_month').apply(
            lambda x: x.sample(min(len(x), max(1, int(sample_size * len(x) / len(unified)))))
        ).reset_index(drop=True)
        sample = sample.drop(columns=['year_month'], errors='ignore')
    else:
        sample = unified.copy()
    sample = sample.drop(columns=['year_month'], errors='ignore')

    sample_out = os.path.join(OUTPUT_DIR, 'cleaned_sample.csv')
    sample.to_csv(sample_out, index=False)
    print(f"[OK] Saved sample file: {sample_out}  ({len(sample)} rows)")

    # -----------------------------------------------------------------------
    # QUICK STATS
    # -----------------------------------------------------------------------
    print("\n" + "=" * 60)
    print("Numeric Summary (Unified)")
    print("=" * 60)
    numeric = unified.select_dtypes(include=[np.number])
    if not numeric.empty:
        print(numeric.describe().T[['min', 'max', 'mean', 'std']].round(2).to_string())

    print("\nDone.")


if __name__ == '__main__':
    main()
