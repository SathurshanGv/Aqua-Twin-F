#!/usr/bin/env python3
"""
fish_behavior_predictor.py
AquaTwin Digital Twin - Fish Behavior & Feeding Response Model

Reads JSON input from stdin:
{
  "pondState": { <PondState fields> },
  "feedSchedule": {
    "dailyRationGrams": <number>,
    "feedingTimesPerDay": <number>,
    "feedType": "pellet" | "powder" | "natural"
  }
}

Outputs JSON to stdout:
{
  "feedingResponse": "excellent" | "good" | "reduced" | "suppressed",
  "feedConversionRatio": <number>,
  "stressIndex": <0-1>,
  "behaviorAlerts": [ { "type": "...", "message": "...", "severity": "..." } ],
  "recommendations": [ "..." ],
  "optimalFeedingWindow": { "start": "HH:MM", "end": "HH:MM" },
  "confidence": <0-1>
}
"""

import sys
import json
import os

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'artifacts', 'fish_behavior', 'fish_behavior_model.joblib')
SCALER_PATH = os.path.join(os.path.dirname(__file__), 'artifacts', 'fish_behavior', 'fish_behavior_scaler.joblib')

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
# Stress factor computation
# Each parameter contributes a stress score 0–1
# ─────────────────────────────────────────────

def do_stress(do_val):
    """Dissolved oxygen stress factor."""
    if do_val >= 6.0:
        return 0.0
    if do_val >= 4.0:
        return (6.0 - do_val) / 2.0 * 0.5
    return min(1.0, (4.0 - do_val) / 2.0 + 0.5)

def ammonia_stress(ammonia):
    """Ammonia stress factor (TAN toxicity)."""
    if ammonia <= 0.1:
        return 0.0
    if ammonia <= 0.5:
        return (ammonia - 0.1) / 0.4 * 0.4
    return min(1.0, 0.4 + (ammonia - 0.5) / 0.5 * 0.6)

def temperature_stress(temp):
    """Temperature stress factor — optimal 26–30°C for vannamei."""
    if 26 <= temp <= 30:
        return 0.0
    if 24 <= temp < 26:
        return (26 - temp) / 2.0 * 0.3
    if 30 < temp <= 32:
        return (temp - 30) / 2.0 * 0.3
    if 22 <= temp < 24:
        return 0.3 + (24 - temp) / 2.0 * 0.4
    if 32 < temp <= 35:
        return 0.3 + (temp - 32) / 3.0 * 0.4
    return 1.0

def ph_stress(ph):
    """pH stress factor."""
    if 7.5 <= ph <= 8.5:
        return 0.0
    if 7.0 <= ph < 7.5:
        return (7.5 - ph) / 0.5 * 0.3
    if 8.5 < ph <= 9.0:
        return (ph - 8.5) / 0.5 * 0.3
    return min(1.0, 0.3 + 0.7)

def turbidity_stress(turbidity):
    """Turbidity stress — affects feeding visibility."""
    if 20 <= turbidity <= 50:
        return 0.0
    if turbidity < 20:
        return (20 - turbidity) / 20.0 * 0.2
    if turbidity <= 100:
        return (turbidity - 50) / 50.0 * 0.3
    return min(1.0, 0.3 + (turbidity - 100) / 100.0 * 0.5)


def compute_stress_index(state):
    """Combined stress index 0–1."""
    weights = {
        'do': 0.35,
        'ammonia': 0.30,
        'temperature': 0.20,
        'ph': 0.10,
        'turbidity': 0.05,
    }
    scores = {
        'do': do_stress(state.get('dissolvedOxygen', 7.0)),
        'ammonia': ammonia_stress(state.get('ammonia', 0.1)),
        'temperature': temperature_stress(state.get('temperature', 28.0)),
        'ph': ph_stress(state.get('ph', 7.5)),
        'turbidity': turbidity_stress(state.get('turbidity', 25.0)),
    }
    return round(sum(weights[k] * scores[k] for k in weights), 3)


def feeding_response_from_stress(stress_index):
    if stress_index <= 0.15:
        return 'excellent'
    if stress_index <= 0.35:
        return 'good'
    if stress_index <= 0.60:
        return 'reduced'
    return 'suppressed'


def estimate_fcr(stress_index, feed_type='pellet'):
    """
    Feed Conversion Ratio estimate.
    Baseline FCR for vannamei: 1.3–1.6 (good conditions).
    Stress increases FCR (more feed needed per kg gain).
    """
    base_fcr = {'pellet': 1.4, 'powder': 1.6, 'natural': 2.0}.get(feed_type, 1.4)
    stress_multiplier = 1.0 + stress_index * 0.8
    return round(base_fcr * stress_multiplier, 2)


def generate_behavior_alerts(state, stress_index):
    alerts = []
    do_val = state.get('dissolvedOxygen', 7.0)
    ammonia = state.get('ammonia', 0.1)
    temp = state.get('temperature', 28.0)
    turbidity = state.get('turbidity', 25.0)

    if do_val < 4.0:
        alerts.append({
            'type': 'hypoxia',
            'message': f'Critical DO level ({do_val} mg/L). Fish will surface-gulp, stop feeding, mass mortality risk.',
            'severity': 'critical'
        })
    elif do_val < 6.0:
        alerts.append({
            'type': 'low_oxygen',
            'message': f'Low DO ({do_val} mg/L). Feeding activity and growth rate significantly reduced.',
            'severity': 'high'
        })

    if ammonia > 0.5:
        alerts.append({
            'type': 'ammonia_toxicity',
            'message': f'Elevated ammonia ({ammonia} mg/L). Gill damage, erratic swimming, reduced immunity.',
            'severity': 'high' if ammonia < 1.0 else 'critical'
        })

    if temp > 32:
        alerts.append({
            'type': 'heat_stress',
            'message': f'High temperature ({temp}°C). Increased oxygen demand, reduced appetite, disease susceptibility.',
            'severity': 'high'
        })
    elif temp < 24:
        alerts.append({
            'type': 'cold_stress',
            'message': f'Low temperature ({temp}°C). Metabolism slowed, reduced feeding activity.',
            'severity': 'medium'
        })

    if turbidity > 80:
        alerts.append({
            'type': 'poor_visibility',
            'message': f'High turbidity ({turbidity} NTU). Reduced feeding efficiency due to poor visibility.',
            'severity': 'medium'
        })

    if stress_index > 0.6:
        alerts.append({
            'type': 'compound_stress',
            'message': 'Multiple stressors detected simultaneously. Immediate water quality correction required.',
            'severity': 'critical'
        })

    return alerts


def generate_recommendations(state, stress_index, feeding_response, feed_schedule):
    recs = []
    do_val = state.get('dissolvedOxygen', 7.0)
    ammonia = state.get('ammonia', 0.1)
    temp = state.get('temperature', 28.0)

    if feeding_response == 'suppressed':
        recs.append('Suspend feeding until water quality parameters are corrected.')
    elif feeding_response == 'reduced':
        recs.append('Reduce daily ration by 30–50% until conditions improve.')

    if do_val < 5.0:
        recs.append('Activate emergency aeration immediately.')
    if ammonia > 0.3:
        recs.append('Perform 20–30% water exchange to dilute ammonia.')
    if temp > 31:
        recs.append('Increase aeration (evaporative cooling effect).')
    if temp < 25:
        recs.append('Delay morning feeding until water warms to >26°C.')

    rations = feed_schedule.get('dailyRationGrams', 0) if feed_schedule else 0
    if rations > 0 and feeding_response in ('reduced', 'suppressed'):
        suggested = round(rations * (0.5 if feeding_response == 'suppressed' else 0.7), 1)
        recs.append(f'Suggested daily ration under current conditions: {suggested}g (normal: {rations}g).')

    if not recs:
        recs.append('Conditions are optimal. Maintain current feeding schedule.')

    return recs


def optimal_feeding_window(temp):
    """
    Estimate best feeding time based on temperature.
    Avoid early morning (cold/low DO) and midday (peak heat).
    """
    if temp >= 30:
        return {'start': '06:00', 'end': '08:00', 'note': 'Feed early to avoid peak heat stress.'}
    if temp <= 25:
        return {'start': '09:00', 'end': '11:00', 'note': 'Allow water to warm before feeding.'}
    return {'start': '07:00', 'end': '09:00', 'note': 'Standard morning feeding window.'}


def predict_rules(state, feed_schedule):
    stress_index = compute_stress_index(state)
    feeding_response = feeding_response_from_stress(stress_index)
    feed_type = feed_schedule.get('feedType', 'pellet') if feed_schedule else 'pellet'
    fcr = estimate_fcr(stress_index, feed_type)
    alerts = generate_behavior_alerts(state, stress_index)
    recommendations = generate_recommendations(state, stress_index, feeding_response, feed_schedule)
    window = optimal_feeding_window(state.get('temperature', 28.0))
    confidence = max(0.65, 0.90 - stress_index * 0.2)

    return {
        'feedingResponse': feeding_response,
        'feedConversionRatio': fcr,
        'stressIndex': stress_index,
        'behaviorAlerts': alerts,
        'recommendations': recommendations,
        'optimalFeedingWindow': window,
        'confidence': round(confidence, 3),
    }


def predict_ml(state, feed_schedule):
    features = [
        state.get('ph', 7.5),
        state.get('dissolvedOxygen', 7.0),
        state.get('ammonia', 0.1),
        state.get('temperature', 28.0),
        state.get('turbidity', 25.0),
        state.get('nitrite', 0.0),
        state.get('salinity', 15.0),
        (feed_schedule or {}).get('dailyRationGrams', 0),
        (feed_schedule or {}).get('feedingTimesPerDay', 2),
    ]
    X = scaler.transform([features])
    y = model.predict(X)[0]

    stress_index = float(y)
    feeding_response = feeding_response_from_stress(stress_index)
    fcr = estimate_fcr(stress_index, (feed_schedule or {}).get('feedType', 'pellet'))
    alerts = generate_behavior_alerts(state, stress_index)
    recommendations = generate_recommendations(state, stress_index, feeding_response, feed_schedule)
    window = optimal_feeding_window(state.get('temperature', 28.0))

    return {
        'feedingResponse': feeding_response,
        'feedConversionRatio': fcr,
        'stressIndex': round(stress_index, 3),
        'behaviorAlerts': alerts,
        'recommendations': recommendations,
        'optimalFeedingWindow': window,
        'confidence': 0.88,
    }


def main():
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw)
        state = payload.get('pondState', {})
        feed_schedule = payload.get('feedSchedule', {})

        if USE_ML_MODEL:
            result = predict_ml(state, feed_schedule)
        else:
            result = predict_rules(state, feed_schedule)

        print(json.dumps(result))

    except Exception as e:
        print(json.dumps({
            'error': str(e),
            'feedingResponse': 'good',
            'feedConversionRatio': 1.5,
            'stressIndex': 0.2,
            'behaviorAlerts': [],
            'recommendations': ['Prediction failed. Manual assessment recommended.'],
            'optimalFeedingWindow': {'start': '07:00', 'end': '09:00'},
            'confidence': 0.0,
        }))
        sys.exit(1)


if __name__ == '__main__':
    main()
