#!/usr/bin/env python3
"""
water_quality_predictor.py
AquaTwin Digital Twin - Water Quality Prediction Model

Reads JSON input from stdin:
{
  "pondState": { <PondState fields> },
  "features": ["ph", "dissolvedOxygen", ...]   // optional filter
}

Outputs JSON to stdout:
{
  "predictions": {
    "ph": <predicted_next_ph>,
    "dissolvedOxygen": <predicted_next_do>,
    "ammonia": <predicted_next_ammonia>,
    "temperature": <predicted_next_temp>,
    "turbidity": <predicted_next_turbidity>
  },
  "riskLevel": "low" | "medium" | "high" | "critical",
  "anomalies": [ { "param": "...", "message": "..." } ],
  "confidence": <0-1>
}
"""

import sys
import json
import os
import math

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'artifacts', 'water_quality', 'water_quality_model.joblib')
SCALER_PATH = os.path.join(os.path.dirname(__file__), 'artifacts', 'water_quality', 'water_quality_scaler.joblib')

USE_ML_MODEL = False
model = None
scaler = None

try:
    import joblib
    import numpy as np
    import warnings
    warnings.filterwarnings('ignore')
    if os.path.exists(MODEL_PATH) and os.path.exists(SCALER_PATH):
        model = joblib.load(MODEL_PATH)
        scaler = joblib.load(SCALER_PATH)
        USE_ML_MODEL = True
except Exception:
    pass


# ─────────────────────────────────────────────
# Thresholds (optimal ranges for vannamei shrimp / tilapia)
# ─────────────────────────────────────────────

THRESHOLDS = {
    'ph':               {'optimal': (7.5, 8.5), 'acceptable': (7.0, 9.0), 'critical': (6.5, 9.5)},
    'dissolvedOxygen':  {'optimal': (6.0, 9.0), 'acceptable': (5.0, 12.0), 'critical': (4.0, 15.0)},
    'ammonia':          {'optimal': (0.0, 0.1), 'acceptable': (0.0, 0.5), 'critical': (0.0, 1.0)},
    'temperature':      {'optimal': (26.0, 30.0), 'acceptable': (24.0, 32.0), 'critical': (20.0, 35.0)},
    'turbidity':        {'optimal': (20.0, 40.0), 'acceptable': (10.0, 80.0), 'critical': (5.0, 120.0)},
    'nitrite':          {'optimal': (0.0, 0.1), 'acceptable': (0.0, 0.3), 'critical': (0.0, 0.5)},
    'salinity':         {'optimal': (10.0, 25.0), 'acceptable': (5.0, 35.0), 'critical': (0.0, 40.0)},
}


def assess_param_risk(param, value):
    t = THRESHOLDS.get(param)
    if not t:
        return 'low'
    lo_crit, hi_crit = t['critical']
    lo_acc, hi_acc = t['acceptable']
    lo_opt, hi_opt = t['optimal']
    if value < lo_crit or value > hi_crit:
        return 'critical'
    if value < lo_acc or value > hi_acc:
        return 'high'
    if value < lo_opt or value > hi_opt:
        return 'medium'
    return 'low'


def overall_risk_from_params(state):
    risks = [
        assess_param_risk('ph', state.get('ph', 7.5)),
        assess_param_risk('dissolvedOxygen', state.get('dissolvedOxygen', 7.0)),
        assess_param_risk('ammonia', state.get('ammonia', 0.1)),
        assess_param_risk('temperature', state.get('temperature', 28.0)),
    ]
    order = {'low': 0, 'medium': 1, 'high': 2, 'critical': 3}
    critical_count = risks.count('critical')
    high_count = risks.count('high')
    if critical_count >= 1:
        return 'critical'
    if high_count >= 2:
        return 'critical'
    if high_count >= 1:
        return 'high'
    if risks.count('medium') >= 2:
        return 'medium'
    return 'low'


def detect_anomalies(state):
    anomalies = []
    for param, value in state.items():
        if param in THRESHOLDS and isinstance(value, (int, float)):
            risk = assess_param_risk(param, value)
            if risk in ('high', 'critical'):
                lo, hi = THRESHOLDS[param]['acceptable']
                direction = 'too low' if value < lo else 'too high'
                anomalies.append({
                    'param': param,
                    'value': value,
                    'risk': risk,
                    'message': f'{param} is {direction} ({value}). Acceptable range: {lo}–{hi}.'
                })
    return anomalies


# ─────────────────────────────────────────────
# Physics-based next-reading forecast
# Simulates natural drift over ~1 hour without intervention
# ─────────────────────────────────────────────

def forecast_rules(state):
    ph = state.get('ph', 7.5)
    do_val = state.get('dissolvedOxygen', 7.0)
    ammonia = state.get('ammonia', 0.1)
    temp = state.get('temperature', 28.0)
    turbidity = state.get('turbidity', 20.0)
    nitrite = state.get('nitrite', 0.0)
    feed_rate = state.get('feedRate', 0)

    # Natural DO diurnal drift (daytime algae photosynthesis)
    # Simplified: assume slight decrease over next reading period
    do_drift = -0.05 - (feed_rate * 0.002 if feed_rate else 0)
    do_val = max(0, do_val + do_drift)

    # Ammonia: slight natural increase from biological waste
    ammonia_drift = 0.002 + (feed_rate * 0.001 if feed_rate else 0)
    ammonia = min(5.0, ammonia + ammonia_drift)

    # Nitrite follows ammonia with a lag
    nitrite = min(2.0, nitrite + ammonia_drift * 0.3)

    # pH: carbonate buffering tends to pull toward 7.8
    ph_target = 7.8
    ph = ph + (ph_target - ph) * 0.02

    # Turbidity: slight settling
    turbidity = max(5.0, turbidity - 0.1)

    return {
        'ph': round(ph, 3),
        'dissolvedOxygen': round(do_val, 3),
        'ammonia': round(ammonia, 4),
        'temperature': round(temp, 2),
        'turbidity': round(turbidity, 2),
        'nitrite': round(nitrite, 4),
    }


def forecast_ml(state):
    features = [
        state.get('ph', 7.5),
        state.get('dissolvedOxygen', 7.0),
        state.get('ammonia', 0.1),
        state.get('temperature', 28.0),
        state.get('turbidity', 20.0),
        state.get('nitrite', 0.0),
        state.get('salinity', 15.0),
        state.get('feedRate', 0),
    ]
    X = scaler.transform([features])
    y = model.predict(X)[0]
    return {
        'ph': round(float(y[0]), 3),
        'dissolvedOxygen': round(float(y[1]), 3),
        'ammonia': round(float(y[2]), 4),
        'temperature': round(float(y[3]), 2),
        'turbidity': round(float(y[4]), 2),
        'nitrite': round(float(y[5]), 4),
    }


def main():
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw)
        state = payload.get('pondState', {})
        requested_features = payload.get('features', [])

        if USE_ML_MODEL:
            predictions = forecast_ml(state)
            confidence = 0.85
        else:
            predictions = forecast_rules(state)
            confidence = 0.75

        # Filter to requested features if specified
        if requested_features:
            predictions = {k: v for k, v in predictions.items() if k in requested_features}

        risk = overall_risk_from_params(state)
        anomalies = detect_anomalies(state)

        output = {
            'predictions': predictions,
            'riskLevel': risk,
            'anomalies': anomalies,
            'confidence': confidence,
            'thresholds': {
                k: {'optimal': list(v['optimal']), 'acceptable': list(v['acceptable'])}
                for k, v in THRESHOLDS.items()
            },
        }
        print(json.dumps(output))

    except Exception as e:
        print(json.dumps({
            'error': str(e),
            'predictions': {},
            'riskLevel': 'medium',
            'anomalies': [],
            'confidence': 0.0,
        }))
        sys.exit(1)


if __name__ == '__main__':
    main()
