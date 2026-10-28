#!/usr/bin/env python3
"""
train_realism_model.py
Aquavolt — ML realism gate (Gate 10) trainer.

Standalone presentation script: builds per-station RandomForest classifiers
that score whether a {ph, temp} reading is *plausible* for a species' pond.

Positives : real readings from the unified Pondsdata v2 dataset
            (Guntur AP, India — station1 murrel / station2 catla / station3 multi)
            + generated diurnal walks inside each station's live bands.
Negatives : generated fault shapes mirroring validateReading.js's own taxonomy —
            out-of-range / spikes / stuck / divergence / species-mismatch / noise.

Usage:
    python train_realism_model.py [--data PATH] [--out DIR]

Outputs (into --out, default: script directory):
    realism_station1.joblib / _station2 / _station3
    realism_meta.json          — feature order + thresholds + species map
    realism_training_log.txt   — this console output, mirrored
"""

import argparse
import json
import os
import sys
import warnings
from datetime import datetime

import numpy as np
import pandas as pd

warnings.filterwarnings('ignore')
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

try:
    import joblib
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.metrics import (accuracy_score, classification_report,
                                 confusion_matrix)
    from sklearn.model_selection import train_test_split
except ImportError:
    print('ERROR: pip install pandas scikit-learn joblib numpy')
    sys.exit(1)

SEPARATOR = '=' * 70
LOG_LINES = []

def log(msg=''):
    print(msg)
    LOG_LINES.append(str(msg))


# ─────────────────────────────────────────────
# Configuration
# ─────────────────────────────────────────────

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA = os.path.normpath(os.path.join(
    SCRIPT_DIR, '..', '..', '..', 'Sathurshan V', 'aqua-twin-BE',
    'data', 'cleaned_unified_pond_data_v2.csv'))

STATIONS = {
    'station1': {'species': 'murrel',       'display': 'Station 1 — Murrel (Channa striata)'},
    'station2': {'species': 'catla',        'display': 'Station 2 — Catla (Catla catla)'},
    'station3': {'species': 'multispecies', 'display': 'Station 3 — Multi-species pond'},
    'station4': {'species': 'mudcrab',      'display': 'Station 4 — Mud crab (Scylla spp.)'},
}

# Stations whose positives come from an external source file rather
# than a station_id slice of the unified Pondsdata v2 dataset.
EXTRA_SOURCES = {
    'station4': os.path.normpath(os.path.join(
        SCRIPT_DIR, '..', '..', '..', 'Dataset',
        'Mudcrab', 'mudcrab_source.csv')),
}

# Trained artifacts live in backend/models/realism/ — keeps model files
# grouped with the runtime that loads them.
DEFAULT_OUT = os.path.join(SCRIPT_DIR, 'models', 'realism')

# speciesKey → station (runtime contract with realism_checker.py)
SPECIES_TO_STATION = {
    'murrel': 'station1', 'catla': 'station2',
    'mudcrab': 'station4', 'mud_crab': 'station4', 'scylla': 'station4',
}
DEFAULT_STATION = 'station3'

FEATURES = ['ph', 'temp', 'hour', 'd_ph', 'd_temp']

# Live-band overrides: our production pond emits inside these bands
# (simSensor clamp + species config). Positives must cover them or the
# model flags its own pipeline's readings as unrealistic.
LIVE_BANDS = {
    'station3': {'ph': (7.5, 8.5), 'temp': (28.0, 32.0)},   # vannamei pond
    'station4': {'ph': (7.0, 8.4), 'temp': (25.0, 32.0)},   # composite Scylla band
}

# Negative generation targets (fractions of the positive count)
NEG_OUT_OF_RANGE = 0.25
NEG_SPIKE        = 0.20
NEG_STUCK        = 0.12
NEG_DIVERGENCE   = 0.15
NEG_MISMATCH     = 0.13
NEG_NOISE        = 0.15

GEN_WALK_ROWS = 1200   # generated plausible sequences per station
GEN_LIVE_ROWS = 8000   # extra walk rows concentrated in the live band
GEN_JITTER_ROWS = 3000 # consecutive-reading jitter pairs (tiny deltas = normal)
RANDOM_SEED = 42
np.random.seed(RANDOM_SEED)


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def station_band(df):
    """Observed p5–p95 band for a station's real data."""
    ph = df['ph'].quantile([0.05, 0.95]).tolist()
    temp = df['temperature'].quantile([0.05, 0.95]).tolist()
    return {'ph': ph, 'temp': temp}


def union_band(a, b):
    return {'ph': (min(a['ph'][0], b['ph'][0]), max(a['ph'][1], b['ph'][1])),
            'temp': (min(a['temp'][0], b['temp'][0]), max(a['temp'][1], b['temp'][1]))}


def make_features(ph, temp, hour, prev_ph, prev_temp):
    """Feature vector — identical contract to realism_checker.py."""
    d_ph = abs(ph - prev_ph) if np.isfinite(prev_ph) else 0.0
    d_temp = abs(temp - prev_temp) if np.isfinite(prev_temp) else 0.0
    return [ph, temp, hour, d_ph, d_temp]


def diurnal_walk(band, n_rows):
    """Generated plausible sequence — diurnal cycle inside band + noise.
    Mirrors simSensor.js: temp peaks ~14:00, pH peaks ~15:00."""
    rows = []
    ph_mid = np.mean(band['ph']); temp_mid = np.mean(band['temp'])
    ph_amp = (band['ph'][1] - band['ph'][0]) * 0.25
    temp_amp = (band['temp'][1] - band['temp'][0]) * 0.30
    state = {'ph': ph_mid, 'temp': temp_mid}
    for i in range(n_rows):
        hour = i % 24
        state['temp'] += (np.random.rand() - 0.5) * 0.35 + (
            temp_mid + temp_amp * np.sin((hour - 14) / 24 * 2 * np.pi) - state['temp']) * 0.10
        state['ph'] += (np.random.rand() - 0.5) * 0.06 + (
            ph_mid + ph_amp * np.sin((hour - 15) / 24 * 2 * np.pi) - state['ph']) * 0.10
        state['temp'] = float(np.clip(state['temp'], *band['temp']))
        state['ph'] = float(np.clip(state['ph'], *band['ph']))
        rows.append((state['ph'], state['temp'], hour))
    return rows


def build_positives(station_df, band):
    """Real rows + generated diurnal walks → positive feature set."""
    feats = []
    df = station_df.sort_values('timestamp') if 'timestamp' in station_df.columns \
        else station_df
    ph_arr = df['ph'].values
    temp_arr = df['temperature'].values
    hour_arr = df['hour_of_day'].fillna(12).values if 'hour_of_day' in df.columns \
        else np.full(len(df), 12)
    prev_ph = np.nan; prev_temp = np.nan
    for i in range(len(df)):
        feats.append(make_features(ph_arr[i], temp_arr[i], hour_arr[i], prev_ph, prev_temp))
        prev_ph, prev_temp = ph_arr[i], temp_arr[i]
    # generated plausible walks
    prev_ph = np.nan; prev_temp = np.nan
    for ph, temp, hour in diurnal_walk(band, GEN_WALK_ROWS):
        feats.append(make_features(ph, temp, hour, prev_ph, prev_temp))
        prev_ph, prev_temp = ph, temp
    # consecutive-reading jitter — real sensors tick with tiny deltas;
    # without these the model conflates "small delta" with "stuck"
    for _ in range(GEN_JITTER_ROWS):
        pph = float(np.random.uniform(*band['ph'])); ptemp = float(np.random.uniform(*band['temp']))
        feats.append(make_features(
            pph + float(np.random.normal(0, 0.03)),
            ptemp + float(np.random.normal(0, 0.15)),
            int(np.random.randint(0, 24)), pph, ptemp))
    return feats


def build_negatives(n_target, band, other_station_feats, rng):
    """Generated fault shapes mirroring validateReading.js taxonomy."""
    neg = []
    ph_min, ph_max = band['ph']; t_min, t_max = band['temp']
    ph_med = (ph_min + ph_max) / 2; t_med = (t_min + t_max) / 2

    def draw(n, lo_hi, kind):
        lo, hi = lo_hi
        return rng.uniform(lo, hi, n)

    # 1) out-of-range physics
    n = int(n_target * NEG_OUT_OF_RANGE)
    for _ in range(n):
        ph = float(rng.choice([rng.uniform(1, 4), rng.uniform(10, 14)]))
        temp = float(rng.choice([rng.uniform(0, 15), rng.uniform(40, 60)]))
        neg.append(make_features(ph, temp, int(rng.integers(0, 24)), ph_med, t_med))

    # 2) spike — implausible step vs previous
    n = int(n_target * NEG_SPIKE)
    for _ in range(n):
        ph = ph_med + float(rng.choice([-1, 1]) * rng.uniform(0.55, 2.0))
        temp = t_med + float(rng.choice([-1, 1]) * rng.uniform(2.1, 8.0))
        neg.append(make_features(ph, temp, int(rng.integers(0, 24)), ph_med, t_med))

    # 3) stuck — zero delta repeated
    n = int(n_target * NEG_STUCK)
    for _ in range(n):
        neg.append(make_features(float(rng.uniform(ph_min, ph_max)),
                                 float(rng.uniform(t_min, t_max)),
                                 int(rng.integers(0, 24)),
                                 0.0, 0.0))
        neg[-1][3] = 0.0; neg[-1][4] = 0.0  # d_ph = d_temp = 0

    # 4) divergence — big pH move, flat temp
    n = int(n_target * NEG_DIVERGENCE)
    for _ in range(n):
        ph = ph_med + float(rng.choice([-1, 1]) * rng.uniform(0.45, 1.5))
        temp = t_med + float(rng.uniform(-0.05, 0.05))
        neg.append(make_features(ph, temp, int(rng.integers(0, 24)),
                                 ph_med, t_med))
        neg[-1][4] = float(rng.uniform(0, 0.1))  # force tiny d_temp

    # 5) species-mismatch — plausible rows, wrong pond's distribution
    n = int(n_target * NEG_MISMATCH)
    if other_station_feats:
        idx = rng.choice(len(other_station_feats), size=min(n, len(other_station_feats)), replace=False)
        neg.extend(list(other_station_feats[i]) for i in idx)

    # 6) uniform noise — jitter beyond plausible step
    n = int(n_target * NEG_NOISE)
    for _ in range(n):
        ph = ph_med + float(rng.uniform(-0.9, 0.9))
        temp = t_med + float(rng.uniform(-6, 6))
        neg.append(make_features(ph, temp, int(rng.integers(0, 24)),
                                 ph_med + float(rng.uniform(-0.4, 0.4)),
                                 t_med + float(rng.uniform(-1.5, 1.5))))

    return neg


# ─────────────────────────────────────────────
# Main pipeline
# ─────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description='Aquavolt realism-model trainer')
    parser.add_argument('--data', default=DEFAULT_DATA, help='Path to cleaned_unified_pond_data_v2.csv')
    parser.add_argument('--out', default=DEFAULT_OUT, help='Output directory for model artifacts')
    args = parser.parse_args()

    log()
    log(SEPARATOR)
    log('  AQUAVOLT — REALISM MODEL TRAINING  (Gate 10)')
    log('  ' + datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
    log(SEPARATOR)

    # ── PHASE 1: ingestion ──
    log('\n' + SEPARATOR)
    log('  PHASE 1: DATA INGESTION')
    log(SEPARATOR)
    if not os.path.exists(args.data):
        log(f'ERROR: dataset not found: {args.data}')
        sys.exit(1)
    df = pd.read_csv(args.data, low_memory=False)
    df.columns = df.columns.str.strip().str.lower()
    df['station_id'] = df['station_id'].astype(str).str.lower()
    df = df.dropna(subset=['ph', 'temperature'])
    log(f'Dataset: {args.data}')
    log(f'Rows: {len(df):,}   Columns: {len(df.columns)}')
    for sid in sorted(df['station_id'].unique()):
        sub = df[df['station_id'] == sid]
        log(f'  {sid}: {len(sub):,} rows  '
            f'ph [{sub["ph"].min():.2f}–{sub["ph"].max():.2f}]  '
            f'temp [{sub["temperature"].min():.1f}–{sub["temperature"].max():.1f}]  '
            f'{sub["timestamp"].min()} → {sub["timestamp"].max()}')
    extra_frames = {}
    for sid, path in EXTRA_SOURCES.items():
        if os.path.exists(path):
            ex = pd.read_csv(path, low_memory=False)
            ex.columns = ex.columns.str.strip().str.lower()
            ex = ex.dropna(subset=['ph', 'temperature'])
            extra_frames[sid] = ex
            srcs = ex['source'].value_counts().to_dict() if 'source' in ex.columns else {}
            log(f'  {sid}: {len(ex):,} rows (external)  sources {srcs}')
        else:
            log(f'  {sid}: external source MISSING → {path} — station skipped')

    # ── PHASE 2: positive set ──
    log('\n' + SEPARATOR)
    log('  PHASE 2: POSITIVE SET — real rows + generated diurnal walks')
    log(SEPARATOR)
    station_pos = {}
    station_bands = {}
    for sid in STATIONS:
        sub = extra_frames[sid] if sid in extra_frames \
            else df[df['station_id'] == sid]
        if sub.empty:
            log(f'  {sid}: no rows — skipped')
            continue
        band = station_band(sub)
        if sid in LIVE_BANDS:
            band = union_band(band, LIVE_BANDS[sid])
        station_bands[sid] = band
        pos = build_positives(sub, band)
        extra = 0
        if sid in LIVE_BANDS:
            # Dense walk + jitter inside OUR live band — keeps the model
            # from flagging its own pipeline's (vannamei-range) readings.
            lb = LIVE_BANDS[sid]
            prev_ph = np.nan; prev_temp = np.nan
            for ph, temp, hour in diurnal_walk(lb, GEN_LIVE_ROWS):
                pos.append(make_features(ph, temp, hour, prev_ph, prev_temp))
                prev_ph, prev_temp = ph, temp
            for _ in range(GEN_JITTER_ROWS):
                pph = float(np.random.uniform(*lb['ph'])); ptemp = float(np.random.uniform(*lb['temp']))
                pos.append(make_features(
                    pph + float(np.random.normal(0, 0.03)),
                    ptemp + float(np.random.normal(0, 0.15)),
                    int(np.random.randint(0, 24)), pph, ptemp))
            extra = GEN_LIVE_ROWS + GEN_JITTER_ROWS
        station_pos[sid] = pos
        log(f'  {STATIONS[sid]["display"]}')
        log(f'    band: ph [{band["ph"][0]:.2f}–{band["ph"][1]:.2f}] · '
            f'temp [{band["temp"][0]:.1f}–{band["temp"][1]:.1f}]')
        log(f'    positives: {len(pos):,} ({len(sub):,} real + {GEN_WALK_ROWS:,} generated'
            + (f' + {extra:,} live-band' if extra else '') + ')')

    # ── PHASE 3: negative set (generated faults) ──
    log('\n' + SEPARATOR)
    log('  PHASE 3: NEGATIVE SET — generated fault shapes')
    log(SEPARATOR)
    rng = np.random.default_rng(RANDOM_SEED)
    for sid in STATIONS:
        log(f'    fault mix: out-of-range {NEG_OUT_OF_RANGE} · spike {NEG_SPIKE} · stuck {NEG_STUCK} · '
            f'divergence {NEG_DIVERGENCE} · species-mismatch {NEG_MISMATCH} · noise {NEG_NOISE}')
        break

    all_feats, all_labels, all_station = [], [], []
    for sid, pos in station_pos.items():
        other_feats = []
        for osid, opos in station_pos.items():
            if osid != sid:
                other_feats.extend(opos[:2000])
        neg = build_negatives(len(pos), station_bands[sid], other_feats, rng)
        all_feats.extend(pos); all_labels.extend([1] * len(pos)); all_station.extend([sid] * len(pos))
        all_feats.extend(neg); all_labels.extend([0] * len(neg)); all_station.extend([sid] * len(neg))
        log(f'  {STATIONS[sid]["display"]}: {len(pos):,} pos / {len(neg):,} neg '
            f'({len(neg)/max(len(pos),1)*100:.0f}% negative)')

    # ── PHASE 4: training ──
    log('\n' + SEPARATOR)
    log('  PHASE 4: TRAINING — RandomForestClassifier(200) per station')
    log(SEPARATOR)
    models = {}
    for sid in STATIONS:
        if sid not in station_pos:
            continue
        idx = [i for i, s in enumerate(all_station) if s == sid]
        X = np.array([all_feats[i] for i in idx])
        y = np.array([all_labels[i] for i in idx])
        X_tr, X_te, y_tr, y_te = train_test_split(
            X, y, test_size=0.2, stratify=y, random_state=RANDOM_SEED)
        clf = RandomForestClassifier(
            n_estimators=200, class_weight='balanced',
            random_state=RANDOM_SEED, n_jobs=-1)
        clf.fit(X_tr, y_tr)
        models[sid] = (clf, X_te, y_te)
        log(f'  {STATIONS[sid]["display"]}: trained on {len(X_tr):,} samples')

    # ── PHASE 5: evaluation ──
    log('\n' + SEPARATOR)
    log('  PHASE 5: EVALUATION (held-out 20%)')
    log(SEPARATOR)
    for sid, (clf, X_te, y_te) in models.items():
        pred = clf.predict(X_te)
        acc = accuracy_score(y_te, pred)
        log(f'\n  {STATIONS[sid]["display"]}')
        log(f'    accuracy: {acc:.3f}')
        log(f'    confusion (rows=true [unreal, real]):\n{confusion_matrix(y_te, pred)}')
        rep = classification_report(y_te, pred, target_names=['unrealistic', 'realistic'],
                                    output_dict=True)
        log(f'    unrealistic-class: precision {rep["unrealistic"]["precision"]:.2f} · '
            f'recall {rep["unrealistic"]["recall"]:.2f} · f1 {rep["unrealistic"]["f1-score"]:.2f}')
        imp = sorted(zip(FEATURES, clf.feature_importances_), key=lambda t: -t[1])
        log(f'    feature importance: ' + ' · '.join(f'{n} {v:.2f}' for n, v in imp))

    # ── PHASE 6: export ──
    log('\n' + SEPARATOR)
    log('  PHASE 6: EXPORT')
    log(SEPARATOR)
    os.makedirs(args.out, exist_ok=True)
    for sid, (clf, _, _) in models.items():
        path = os.path.join(args.out, f'realism_{sid}.joblib')
        joblib.dump(clf, path)
        log(f'  saved {path}')
    meta = {
        'features': FEATURES,
        'thresholds': {'flag': 0.45, 'reject': 0.2},
        'species_to_station': SPECIES_TO_STATION,
        'default_station': DEFAULT_STATION,
        'trained_at': datetime.now().isoformat(),
        'seed': RANDOM_SEED,
    }
    meta_path = os.path.join(args.out, 'realism_meta.json')
    with open(meta_path, 'w') as f:
        json.dump(meta, f, indent=2)
    log(f'  saved {meta_path}')

    log_path = os.path.join(args.out, 'realism_training_log.txt')
    with open(log_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(LOG_LINES))
    log(f'  saved {log_path}')
    log('\nDone. Deploy: spawn realism_checker.py per accepted reading (gate 10).')


if __name__ == '__main__':
    main()
