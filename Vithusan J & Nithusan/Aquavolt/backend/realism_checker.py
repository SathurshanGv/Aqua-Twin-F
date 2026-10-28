#!/usr/bin/env python3
"""
realism_checker.py
Aquavolt Gate-10 scorer — spawned by server.js per accepted reading.

Usage:
    python realism_checker.py <ph> <temp> <hour> <prev_ph> <prev_temp> <speciesKey>

speciesKey → station:
    murrel → station1 · catla → station2 · everything else → station3 (multispecies)

stdout: {"realism_score": 0.0-1.0}  or  {"realism_score": null} on any failure —
        server.js treats null as "gate skipped", never blocks the pipeline.
"""

import sys
import json
import os
import warnings

warnings.filterwarnings('ignore')

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SPECIES_TO_STATION = {
    'murrel': 'station1', 'catla': 'station2',
    'mudcrab': 'station4', 'mud_crab': 'station4', 'scylla': 'station4',
}
DEFAULT_STATION = 'station3'

try:
    import joblib
except ImportError:
    print(json.dumps({'realism_score': None}))
    sys.exit(0)


def emit(score):
    print(json.dumps({'realism_score': score}))
    sys.exit(0)


def main():
    if len(sys.argv) < 6:
        emit(None)

    try:
        ph = float(sys.argv[1])
        temp = float(sys.argv[2])
        hour = float(sys.argv[3])
        prev_ph = float(sys.argv[4])
        prev_temp = float(sys.argv[5])
        species_key = (sys.argv[6] if len(sys.argv) > 6 else '').lower()
    except (ValueError, IndexError):
        emit(None)

    # NaN-safe deltas — mirrors make_features() in the trainer.
    import math
    d_ph = abs(ph - prev_ph) if math.isfinite(prev_ph) else 0.0
    d_temp = abs(temp - prev_temp) if math.isfinite(prev_temp) else 0.0

    station = SPECIES_TO_STATION.get(species_key, DEFAULT_STATION)
    model_path = os.path.join(SCRIPT_DIR, 'models', 'realism', f'realism_{station}.joblib')
    if not os.path.exists(model_path):
        emit(None)

    try:
        clf = joblib.load(model_path)
        proba = clf.predict_proba([[ph, temp, hour, d_ph, d_temp]])[0]
        # Class order isn't guaranteed — find the index of class 1 (realistic).
        classes = list(clf.classes_)
        score = float(proba[classes.index(1)]) if 1 in classes else float(proba[-1])
        emit(round(score, 4))
    except Exception:
        emit(None)


if __name__ == '__main__':
    main()
