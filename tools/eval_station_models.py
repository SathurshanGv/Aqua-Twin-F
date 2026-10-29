#!/usr/bin/env python3
"""
eval_station_models.py — evaluate the DEPLOYED station models on their own
held-out 20% temporal slice, replicating train_station_models.py's protocol
exactly (same features, same median-fill, same chronological split).

Produces docs/diagrams/models/station_metrics.json with per-target
MAE + R2 for every artifact that exists:
  station1: RF + NN + LSTM   station2: RF + NN + LSTM   station4: RF + LSTM

Usage:  python tools/eval_station_models.py
"""

import os, json, warnings
warnings.filterwarnings("ignore")
import numpy as np
import pandas as pd
import joblib
from sklearn.metrics import mean_absolute_error, r2_score

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
BE = os.path.join(ROOT, "Sathurshan V", "aqua-twin-BE")
ART = os.path.join(BE, "ml_models", "artifacts", "stations")
OUT = os.path.join(ROOT, "docs", "diagrams", "models", "station_metrics.json")

FEATURE_COLS = [
    'temperature', 'ph', 'dissolved_oxygen', 'ammonia',
    'turbidity', 'nitrate', 'manganese',
    'dissolved_oxygen_lag1', 'ammonia_lag1', 'ph_lag1',
    'temperature_lag1', 'turbidity_lag1',
    'dissolved_oxygen_lag3', 'ammonia_lag3', 'ph_lag3',
    'dissolved_oxygen_lag6', 'ammonia_lag6',
    'dissolved_oxygen_roll3_mean', 'ammonia_roll3_mean', 'ph_roll3_mean',
    'dissolved_oxygen_roll3_std',
    'ammonia_trend', 'do_trend', 'ph_trend', 'temperature_trend',
    'do_temp_ratio', 'ammonia_do_risk',
    'hour_of_day', 'is_daytime', 'month',
]
TARGET_COLS = ['dissolved_oxygen_next', 'ammonia_next', 'ph_next',
               'temperature_next', 'turbidity_next', 'nitrate_next']
LSTM_FEATURES = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                 'turbidity', 'nitrate', 'manganese']
SEQ_LENGTH = 6
STATIONS = ['station1', 'station2', 'station4']


def load_data():
    df = pd.read_csv(os.path.join(BE, 'data', 'cleaned_unified_pond_data_v2.csv'),
                     low_memory=False)
    df.columns = df.columns.str.strip().str.lower()
    src = os.path.join(BE, 'data', 'station4_mudcrab.csv')
    ex = pd.read_csv(src, low_memory=False)
    ex.columns = ex.columns.str.strip().str.lower()
    ex['station_id'] = 'station4'
    return pd.concat([df, ex], ignore_index=True)


def prepare(df, station_id):
    sdf = df[df['station_id'].str.lower() == station_id].copy()
    feats = [c for c in FEATURE_COLS if c in sdf.columns]
    tgts = [c for c in TARGET_COLS if c in sdf.columns]
    sub = sdf[feats + tgts].copy()
    sub.dropna(subset=tgts, inplace=True)
    for c in feats:
        if sub[c].isna().any():
            sub[c].fillna(sub[c].median(), inplace=True)
    sub.dropna(inplace=True)
    return sub[feats].values, sub[tgts].values, feats, tgts


def prepare_seq(df, station_id):
    sdf = df[df['station_id'].str.lower() == station_id].copy()
    if 'timestamp' in sdf.columns:
        sdf.sort_values('timestamp', inplace=True)
        sdf.reset_index(drop=True, inplace=True)
    feats = [c for c in LSTM_FEATURES if c in sdf.columns]
    tgts = [c for c in TARGET_COLS if c in sdf.columns]
    sub = sdf[feats + tgts].copy()
    sub.dropna(subset=tgts, inplace=True)
    for c in feats:
        if sub[c].isna().any():
            sub[c].fillna(sub[c].median(), inplace=True)
    sub.dropna(inplace=True)
    fv, tv = sub[feats].values, sub[tgts].values
    X = np.array([fv[i:i + SEQ_LENGTH] for i in range(len(fv) - SEQ_LENGTH + 1)])
    y = np.array([tv[i + SEQ_LENGTH - 1] for i in range(len(fv) - SEQ_LENGTH + 1)])
    return X, y, tgts


def per_target(y_test, y_pred, names):
    return {t: {'mae': round(float(mean_absolute_error(y_test[:, i], y_pred[:, i])), 4),
                'r2': round(float(r2_score(y_test[:, i], y_pred[:, i])), 4)}
            for i, t in enumerate(names)}


def main():
    df = load_data()
    results = {}
    for sid in STATIONS:
        results[sid] = {}

        # ── RF + NN (same 30-feature protocol) ──
        X, y, feats, tgts = prepare(df, sid)
        split = int(len(X) * 0.8)
        for kind, mdl, scl in [
            ('rf', f'{sid}_rf_model.joblib', f'{sid}_rf_scaler.joblib'),
            ('nn', f'{sid}_nn_model.joblib', f'{sid}_nn_scaler.joblib'),
        ]:
            mp, sp = os.path.join(ART, mdl), os.path.join(ART, scl)
            if not (os.path.exists(mp) and os.path.exists(sp)):
                results[sid][kind] = None
                continue
            scaler = joblib.load(sp)
            Xs = scaler.transform(X)
            model = joblib.load(mp)
            pred = model.predict(Xs[split:])
            results[sid][kind] = per_target(y[split:], pred, tgts)
            print(f'{sid} [{kind.upper():4}] overall '
                  f'R2={r2_score(y[split:], pred):.4f}  '
                  f'MAE={mean_absolute_error(y[split:], pred):.4f}')

        # ── LSTM (7-feature seq windows) ──
        mp, sp = os.path.join(ART, f'{sid}_lstm_model.h5'), \
                 os.path.join(ART, f'{sid}_lstm_scaler.joblib')
        if os.path.exists(mp) and os.path.exists(sp):
            import tensorflow as tf
            Xs, ys, tgts2 = prepare_seq(df, sid)
            scaler = joblib.load(sp)
            n_feat = Xs.shape[2]
            Xsc = scaler.transform(Xs.reshape(-1, n_feat)).reshape(Xs.shape)
            split = int(len(Xsc) * 0.8)
            model = tf.keras.models.load_model(mp, compile=False)
            pred = model.predict(Xsc[split:], verbose=0)
            results[sid]['lstm'] = per_target(ys[split:], pred, tgts2)
            print(f'{sid} [LSTM] overall '
                  f'R2={r2_score(ys[split:], pred):.4f}  '
                  f'MAE={mean_absolute_error(ys[split:], pred):.4f}')
        else:
            results[sid]['lstm'] = None

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        json.dump(results, f, indent=2)
    print('saved', OUT)


if __name__ == '__main__':
    main()
