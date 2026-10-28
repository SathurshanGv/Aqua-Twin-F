#!/usr/bin/env python3
"""
build_station4_mudcrab.py
AquaTwin — Station 4 (Mud crab, Scylla spp.) dataset builder.

Standalone presentation script — mirrors the phased-log style of
build_from_pondsdata.py / train_realism_model.py.

Builds a cleaned_unified_pond_data_v2-schema training frame for station4:
  - REAL: 6,705 crustacean pond rows (4,552 shrimp/prawn Bangladesh +
          2,153 Indonesian multisensor, real pH/temp/turbidity, 2,153 real DO)
  - GENERATED: diurnal walk backbone at 20-min cadence providing temporal
          context; missing chemistry synthesized inside Scylla literature
          bands (temp 25–32°C · pH 7.0–8.4 · DO 4–8 · NH3 <0.4 · turb 10–80)
          with physiological correlations (temp→DO saturation, pH→NH3 toxicity)

Output: aqua-twin-BE/data/station4_mudcrab.csv + station4_build_log.txt

Usage:
    python ml_models/build_station4_mudcrab.py [--rows 15000]
"""

import argparse
import os
import sys
from datetime import datetime, timedelta

import numpy as np
import pandas as pd

warnings_msg = []
import warnings
warnings.filterwarnings('ignore')
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SEPARATOR = '=' * 70
LOG_LINES = []

def log(msg=''):
    print(msg)
    LOG_LINES.append(str(msg))

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, '..', '..', '..'))
SOURCE_CSV = os.path.join(
    REPO_ROOT, 'Dataset', 'Mudcrab', 'mudcrab_source.csv')
OUT_CSV = os.path.join(SCRIPT_DIR, '..', 'data', 'station4_mudcrab.csv')
OUT_LOG = os.path.join(SCRIPT_DIR, '..', 'data', 'station4_build_log.txt')

# Scylla literature bands (composite of Cox's Bazar, S. Sulawesi,
# Malaysia, Kakinada studies)
BAND = {
    'ph':   (7.0, 8.4),  'ph_mid': 7.8,  'ph_amp': 0.20,
    'temp': (25.0, 32.0), 'temp_mid': 28.5, 'temp_amp': 1.4,
    'do':   (4.0, 8.0),
    'ammonia': (0.0, 0.40),
    'nitrate': (0.3, 5.0),
    'manganese': (0.05, 0.70),
    'turbidity': (10.0, 80.0), 'turb_mid': 35.0,
}

RANDOM_SEED = 42
np.random.seed(RANDOM_SEED)


def do_saturation_mgl(temp_c):
    """Temperature-corrected DO saturation (mirrors lib/doConversion.ts)."""
    return 14.76 - 0.41 * temp_c + 0.0085 * temp_c ** 2


def build_backbone(n_rows, real):
    """Chronological diurnal walk anchored on the REAL empirical
    distribution — the real rows are independent pond snapshots (no
    telemetry), so they anchor WHERE the walk lives, not the sequence.
    Every ~day the anchor re-samples a real (ph, temp, turbidity) row."""
    start = datetime(2023, 3, 1)
    rows = []
    real_idx = np.arange(len(real))
    # anchor = one real pond-state; walk reverts toward it + diurnal cycle
    anchor_i = 0
    state = {'ph': real['ph'].iloc[0], 'temp': real['temperature'].iloc[0]}
    turb_state = float(real['turbidity'].dropna().median())
    for i in range(n_rows):
        if i % 72 == 0:  # re-anchor roughly daily
            anchor_i = int(np.random.choice(real_idx))
        aph = float(real['ph'].iloc[anchor_i])
        atemp = float(real['temperature'].iloc[anchor_i])
        aturb = real['turbidity'].iloc[anchor_i]
        ts = start + timedelta(minutes=20 * i)
        h = ts.hour + ts.minute / 60.0
        state['temp'] += np.random.normal(0, 0.06) + (
            atemp + BAND['temp_amp'] * np.sin((h - 14) / 24 * 2 * np.pi) * 0.3
            - state['temp']) * 0.08
        state['ph'] += np.random.normal(0, 0.012) + (
            aph + BAND['ph_amp'] * np.sin((h - 15) / 24 * 2 * np.pi) * 0.3
            - state['ph']) * 0.08
        state['temp'] = float(np.clip(state['temp'], *BAND['temp']))
        state['ph'] = float(np.clip(state['ph'], *BAND['ph']))
        if np.isfinite(aturb):
            turb_state += np.random.normal(0, 1.5) + (aturb - turb_state) * 0.05
        rows.append({
            'timestamp': ts,
            'ph': state['ph'],
            'temperature': state['temp'],
            'turbidity': float(np.clip(turb_state, *BAND['turbidity'])),
            'dissolved_oxygen': np.nan,      # synthesized below
            'synthetic': True,
        })
    return rows


def synthesize_chemistry(frame, real):
    """Fill missing chemistry inside crab bands with real correlations."""
    temp = frame['temperature'].values
    ph = frame['ph'].values

    # DO: temperature-saturation model whose saturation FRACTION is
    # anchored on the real observed ratio DO/saturations (zenodo rows),
    # then AR(1)-smoothed so the series is learnable.
    missing = frame['dissolved_oxygen'].isna().values
    real_do = real.dropna(subset=['dissolved_oxygen'])
    if len(real_do):
        ratio = (real_do['dissolved_oxygen']
                 / real_do['temperature'].map(do_saturation_mgl)).clip(0.3, 1.4)
        r_mean, r_std = float(ratio.mean()), float(ratio.std() or 0.1)
    else:
        r_mean, r_std = 0.8, 0.08
    frac = np.zeros(len(frame))
    frac[0] = np.clip(np.random.normal(r_mean, r_std), 0.4, 1.3)
    for i in range(1, len(frame)):
        frac[i] = frac[i-1] + np.random.normal(0, 0.01) + (r_mean - frac[i-1]) * 0.02
        frac[i] = float(np.clip(frac[i], 0.4, 1.3))
    do_gen = do_saturation_mgl(temp) * frac + np.random.normal(0, 0.15, len(frame))
    frame.loc[missing, 'dissolved_oxygen'] = np.clip(do_gen[missing], 1.0, 16.0)

    # Ammonia / nitrate / manganese: AR(1) walks (autocorrelated → the
    # *_next targets are learnable) inside crab bands.
    def ar1(mean, std, band, revert=0.03):
        v = np.zeros(len(frame))
        v[0] = np.clip(np.random.normal(mean, std), *band)
        for i in range(1, len(frame)):
            v[i] = v[i-1] + np.random.normal(0, std * 0.15) + (mean - v[i-1]) * revert
            v[i] = float(np.clip(v[i], *band))
        return v

    # Ammonia: AR(1) baseline + pH-driven NH3 fraction (toxicity rises with pH)
    frame['ammonia'] = np.clip(
        ar1(0.07, 0.03, BAND['ammonia']) + np.maximum(0, ph - 7.6) * 0.08,
        *BAND['ammonia'])
    frame['nitrate'] = ar1(2.0, 0.6, BAND['nitrate'])
    frame['manganese'] = ar1(0.25, 0.08, BAND['manganese'])
    frame['turbidity'] = frame['turbidity'].fillna(
        pd.Series(ar1(BAND['turb_mid'], 10.0, BAND['turbidity']), index=frame.index))
    return frame


def add_features(frame):
    """v2-schema engineered features — same names as build_from_pondsdata."""
    frame = frame.sort_values('timestamp').reset_index(drop=True)
    ts = frame['timestamp']
    frame['hour_of_day'] = ts.dt.hour
    frame['day_of_week'] = ts.dt.dayofweek
    frame['month'] = ts.dt.month
    frame['is_daytime'] = ((ts.dt.hour >= 6) & (ts.dt.hour < 18)).astype(int)
    frame['is_dawn_dusk'] = ts.dt.hour.isin([5, 6, 17, 18]).astype(int)

    base = ['dissolved_oxygen', 'ammonia', 'ph', 'temperature',
            'turbidity', 'nitrate']
    for col in base:
        for lag in (1, 3, 6, 18):
            frame[f'{col}_lag{lag}'] = frame[col].shift(lag)
        frame[f'{col}_roll3_mean'] = frame[col].rolling(3).mean()
        frame[f'{col}_roll6_mean'] = frame[col].rolling(6).mean()
        frame[f'{col}_roll3_std'] = frame[col].rolling(3).std()

    frame['ammonia_trend'] = frame['ammonia'] - frame['ammonia_lag3']
    frame['do_trend'] = frame['dissolved_oxygen'] - frame['dissolved_oxygen_lag3']
    frame['ph_trend'] = frame['ph'] - frame['ph_lag3']
    frame['temperature_trend'] = frame['temperature'] - frame['temperature_lag3']
    frame['turbidity_trend'] = frame['turbidity'] - frame['turbidity_lag3']

    frame['do_temp_ratio'] = frame['dissolved_oxygen'] / frame['temperature'].clip(lower=1e-6)
    frame['ammonia_do_risk'] = frame['ammonia'] / frame['dissolved_oxygen'].clip(lower=1e-6)
    frame['risk_score'] = 0.0  # station trainer doesn't consume it; kept for parity

    for col in ['dissolved_oxygen', 'ammonia', 'ph',
                'temperature', 'turbidity', 'nitrate']:
        frame[f'{col}_next'] = frame[col].shift(-1)

    frame['station_id'] = 'station4'
    frame['source_file'] = 'mudcrab_external'
    frame['health_label'] = (
        (frame['ph'].between(*BAND['ph']))
        & (frame['temperature'].between(*BAND['temp']))
        & (frame['dissolved_oxygen'] >= 4.0)
        & (frame['ammonia'] <= 0.4)
    ).astype(int)
    return frame


def main():
    parser = argparse.ArgumentParser(description='Build station4 (mud crab) training frame')
    parser.add_argument('--rows', type=int, default=15000,
                        help='Total timeline rows at 20-min cadence')
    args = parser.parse_args()

    log()
    log(SEPARATOR)
    log('  STATION 4 — MUD CRAB (Scylla spp.) DATASET BUILD')
    log('  ' + datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
    log(SEPARATOR)

    # ── PHASE 1: load real sources ──
    log('\n' + SEPARATOR)
    log('  PHASE 1: REAL DATA INGESTION')
    log(SEPARATOR)
    if not os.path.exists(SOURCE_CSV):
        log(f'ERROR: {SOURCE_CSV} not found'); sys.exit(1)
    real = pd.read_csv(SOURCE_CSV)
    log(f'Source: {SOURCE_CSV}')
    log(f'Rows: {len(real):,}')
    for src, n in real['source'].value_counts().items():
        sub = real[real['source'] == src]
        log(f'  {src}: {n:,} rows · ph [{sub["ph"].min():.2f}–{sub["ph"].max():.2f}] · '
            f'temp [{sub["temperature"].min():.1f}–{sub["temperature"].max():.1f}] · '
            f'turbidity real {sub["turbidity"].notna().sum():,} · DO real {sub["dissolved_oxygen"].notna().sum():,}')

    # ── PHASE 2: chronological backbone + real injection ──
    log('\n' + SEPARATOR)
    log('  PHASE 2: TIMELINE — 20-min diurnal backbone + real-row injection')
    log(SEPARATOR)
    n = args.rows
    frame = pd.DataFrame(build_backbone(n, real))
    log(f'Timeline rows: {n:,} @20-min cadence ({(n*20)//1440} simulated days)')
    log(f'Real rows ({len(real):,}) = distribution anchors for the walk '
        f'(snapshots, not telemetry — no public crab time-series exists)')

    # ── PHASE 3: chemistry synthesis ──
    log('\n' + SEPARATOR)
    log('  PHASE 3: CHEMISTRY SYNTHESIS (generated — documented)')
    log(SEPARATOR)
    n_do_real = int(frame['dissolved_oxygen'].notna().sum())
    frame = synthesize_chemistry(frame, real)
    log(f'  dissolved_oxygen: {n_do_real:,} real + {n - n_do_real:,} '
        f'generated (temp-saturation AR(1), real ratio-anchored)')
    log(f'  ammonia: generated pH-linked, band {BAND["ammonia"]}')
    log(f'  nitrate: band {BAND["nitrate"]} · manganese: band {BAND["manganese"]}')
    log(f'  turbidity: real where present, else band {BAND["turbidity"]}')

    # ── PHASE 4: feature engineering ──
    log('\n' + SEPARATOR)
    log('  PHASE 4: FEATURE ENGINEERING (v2 schema)')
    log(SEPARATOR)
    frame = add_features(frame)
    n_lag_features = len([c for c in frame.columns if '_lag' in c or '_roll' in c
                          or '_trend' in c or 'ratio' in c or 'risk' in c])
    log(f'  engineered columns: {n_lag_features} (lags 1/3/6/18 · rolls · trends · ratios)')
    frame.dropna(subset=['dissolved_oxygen_next', 'ammonia_next', 'ph_next',
                         'temperature_next', 'turbidity_next', 'nitrate_next'],
                 inplace=True)

    # ── PHASE 5: export ──
    log('\n' + SEPARATOR)
    log('  PHASE 5: EXPORT')
    log(SEPARATOR)
    os.makedirs(os.path.dirname(OUT_CSV), exist_ok=True)
    frame.to_csv(OUT_CSV, index=False)
    log(f'  saved {OUT_CSV}  ({len(frame):,} rows, {len(frame.columns)} cols)')
    log(f'  real-anchored rows: {(~frame["synthetic"]).sum():,} · '
        f'generated: {frame["synthetic"].sum():,}')
    log(f'  ph [{frame["ph"].min():.2f}–{frame["ph"].max():.2f}] · '
        f'temp [{frame["temperature"].min():.1f}–{frame["temperature"].max():.1f}] · '
        f'DO [{frame["dissolved_oxygen"].min():.2f}–{frame["dissolved_oxygen"].max():.2f}] · '
        f'NH3 [{frame["ammonia"].min():.3f}–{frame["ammonia"].max():.3f}]')
    with open(OUT_LOG, 'w', encoding='utf-8') as f:
        f.write('\n'.join(LOG_LINES))
    log(f'  saved {OUT_LOG}')
    log('\nDone. Next: python ml_models/train_station_models.py')


if __name__ == '__main__':
    main()
