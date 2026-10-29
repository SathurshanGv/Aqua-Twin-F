#!/usr/bin/env python3
"""
scenario_predictor.py
AquaTwin Digital Twin - Scenario Prediction Model

Reads JSON input from stdin:
{
  "current": { <PondState fields> },
  "adjustments": { <ScenarioAdjustment fields> },
  "durationHours": <number>
}

Outputs JSON to stdout:
{
  "predictedState": { <PondState fields> },
  "riskLevel": "low" | "medium" | "high" | "critical",
  "confidence": <0-1>,
  "recommendation": "<string>",
  "projectedEffects": { <param>: { direction, magnitudePercent, rationale } }
}
"""

import sys
import json
import os
import math

SCRIPT_DIR = os.path.dirname(__file__)

# Station-to-species mapping
STATION_SPECIES = {
    'station1': 'murrel',
    'station2': 'catla',
    'station3': 'multispecies',
    'station4': 'mudcrab',
}

# Per-station model cache: { station_id: { 'rf': model, 'lstm': model, 'scaler': scaler } }
_model_cache = {}

USE_ML_MODEL = False

try:
    import joblib
    import numpy as np

    # TensorFlow for LSTM models
    try:
        from tensorflow.keras.models import load_model as tf_load_model
        TF_AVAILABLE = True
    except ImportError:
        TF_AVAILABLE = False

    # LSTM sequence parameters (must match train_station_models.py)
    SEQ_LENGTH = 6
    LSTM_FEATURES = ['temperature', 'ph', 'dissolved_oxygen', 'ammonia',
                     'turbidity', 'nitrate', 'manganese']

    def _load_station_models(station_id: str) -> dict:
        """Load RF + LSTM models for a given station. Returns {} if not found."""
        if station_id in _model_cache:
            return _model_cache[station_id]

        sid = station_id.lower().replace(' ', '')
        artifact_dir = os.path.join(SCRIPT_DIR, 'artifacts', 'stations')
        rf_path      = os.path.join(artifact_dir, f'{sid}_rf_model.joblib')
        lstm_path    = os.path.join(artifact_dir, f'{sid}_lstm_model.h5')
        rf_scaler    = os.path.join(artifact_dir, f'{sid}_rf_scaler.joblib')
        lstm_scaler  = os.path.join(artifact_dir, f'{sid}_lstm_scaler.joblib')
        thresh_path  = os.path.join(artifact_dir, f'{sid}_thresholds.json')

        entry = {}
        # Prefer LSTM (smaller, captures temporal patterns). Load RF eagerly
        # only when the LSTM is missing — the station4 RF is ~137 MB and
        # loading it per spawn exceeds the bridge timeout / container memory.
        if TF_AVAILABLE and os.path.exists(lstm_path) and os.path.exists(lstm_scaler):
            try:
                entry['lstm']        = tf_load_model(lstm_path, compile=False)
                entry['lstm_scaler'] = joblib.load(lstm_scaler)
            except Exception:
                pass  # LSTM model incompatible with current Keras version; skip
        if 'lstm' not in entry and os.path.exists(rf_path) and os.path.exists(rf_scaler):
            try:
                entry['rf']     = joblib.load(rf_path)
                entry['scaler'] = joblib.load(rf_scaler)
            except Exception:
                pass  # oversized or incompatible artifact; fall through to rules
        if os.path.exists(thresh_path):
            with open(thresh_path) as f:
                entry['thresholds'] = json.load(f)

        _model_cache[sid] = entry
        return entry

    # Pre-check: are any station models available?
    for _sid in ['station1', 'station2', 'station3', 'station4']:
        _m = _load_station_models(_sid)
        if 'rf' in _m or 'lstm' in _m:
            USE_ML_MODEL = True
            break

except ImportError:
    joblib = None
    np = None
    TF_AVAILABLE = False
    def _load_station_models(station_id):
        return {}

# ─────────────────────────────────────────────
# Tropical species models (trained on synthetic rule-engine data)
# ─────────────────────────────────────────────
TROPICAL_SPECIES = [
    'vannamei', 'monodon', 'tilapia', 'seabass', 'mudcrab',
    'scampi', 'milkfish', 'grouper', 'snapper', 'pearlspot',
]
_tropical_model_cache = {}

def _load_tropical_model(species_key):
    """Load a tropical species RF model. Returns {} if not found."""
    sid = species_key.lower().replace(' ', '')
    if sid in _tropical_model_cache:
        return _tropical_model_cache[sid]

    artifact_dir = os.path.join(SCRIPT_DIR, 'artifacts', 'tropical')
    model_path   = os.path.join(artifact_dir, f'tropical_{sid}_rf_model.joblib')
    scaler_path  = os.path.join(artifact_dir, f'tropical_{sid}_rf_scaler.joblib')

    entry = {}
    if os.path.exists(model_path) and os.path.exists(scaler_path):
        entry['rf']     = joblib.load(model_path)
        entry['scaler'] = joblib.load(scaler_path)
        _tropical_model_cache[sid] = entry
    return entry


# ─────────────────────────────────────────────
# Risk assessment helpers
# ─────────────────────────────────────────────

def assess_ph_risk(ph):
    if ph < 6.5 or ph > 9.0: return 'high'
    if ph < 7.0 or ph > 8.5: return 'medium'
    return 'low'

def assess_do_risk(do_val):
    if do_val < 4.0: return 'high'
    if do_val < 6.0: return 'medium'
    return 'low'

def assess_ammonia_risk(ammonia):
    if ammonia > 1.0: return 'high'
    if ammonia > 0.5: return 'medium'
    return 'low'

def assess_temp_risk(temp):
    if temp < 20 or temp > 32: return 'high'
    if temp < 24 or temp > 30: return 'medium'
    return 'low'

RISK_ORDER = {'low': 0, 'medium': 1, 'high': 2, 'critical': 3}

def overall_risk(ph, do_val, ammonia, temp):
    risks = [assess_ph_risk(ph), assess_do_risk(do_val),
             assess_ammonia_risk(ammonia), assess_temp_risk(temp)]
    high_count = risks.count('high')
    if high_count >= 2: return 'critical'
    if high_count >= 1: return 'high'
    if risks.count('medium') >= 2: return 'medium'
    return 'low'


# ─────────────────────────────────────────────
# Species-aware risk assessment
# ─────────────────────────────────────────────

# Species-specific optimal ranges (matches FishSpecies in frontend)
# NOTE: DO values here are in mg/L. Aquavolt's speciesConfig.ts uses DO as a
# percentage of saturation. Conversion at ~28°C freshwater: mg/L ≈ (DO% / 100) * 8.0.
# So optimalDo 85% → ~6.8 mg/L. Ranges below are derived from that, widened to a band.
SPECIES_PROFILES = {
    'tilapia': {
        'optimalPh': {'min': 6.5, 'max': 8.5},
        'optimalTemperature': {'min': 26, 'max': 32},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.5},
        'optimalTurbidity': {'min': 0, 'max': 40},
    },
    'catfish': {
        'optimalPh': {'min': 6.5, 'max': 8.0},
        'optimalTemperature': {'min': 25, 'max': 30},
        'optimalDissolvedOxygen': {'min': 3.5, 'max': 7.0},
        'optimalAmmonia': {'min': 0, 'max': 0.4},
        'optimalTurbidity': {'min': 0, 'max': 50},
    },
    'carp': {
        'optimalPh': {'min': 6.5, 'max': 9.0},
        'optimalTemperature': {'min': 20, 'max': 30},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.6},
        'optimalTurbidity': {'min': 0, 'max': 60},
    },
    'murrel': {
        'optimalPh': {'min': 6.5, 'max': 8.0},
        'optimalTemperature': {'min': 24, 'max': 32},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 9.0},
        'optimalAmmonia': {'min': 0, 'max': 0.5},
        'optimalTurbidity': {'min': 10, 'max': 80},
    },
    'catla': {
        'optimalPh': {'min': 7.0, 'max': 8.5},
        'optimalTemperature': {'min': 25, 'max': 32},
        'optimalDissolvedOxygen': {'min': 5.0, 'max': 12.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 70},
    },
    'multispecies': {
        'optimalPh': {'min': 6.5, 'max': 8.5},
        'optimalTemperature': {'min': 24, 'max': 31},
        'optimalDissolvedOxygen': {'min': 5.0, 'max': 10.0},
        'optimalAmmonia': {'min': 0, 'max': 0.4},
        'optimalTurbidity': {'min': 10, 'max': 80},
    },
    # ── Aquavolt species (added for integration) ──
    # DO bands derived from Aquavolt optimalDo% via (DO% / 100) * 8.0 mg/L at ~28°C.
    'vannamei': {  # Whiteleg Shrimp, optimalDo 85% → ~6.8 mg/L
        'optimalPh': {'min': 7.5, 'max': 8.5},
        'optimalTemperature': {'min': 28, 'max': 32},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 60},
    },
    'monodon': {  # Black Tiger Shrimp, optimalDo 80% → ~6.4 mg/L
        'optimalPh': {'min': 7.5, 'max': 8.5},
        'optimalTemperature': {'min': 28, 'max': 30},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 60},
    },
    'seabass': {  # Asian Seabass, optimalDo 85% → ~6.8 mg/L
        'optimalPh': {'min': 7.0, 'max': 8.0},
        'optimalTemperature': {'min': 26, 'max': 32},
        'optimalDissolvedOxygen': {'min': 5.0, 'max': 9.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 50},
    },
    'mudcrab': {  # Mud Crab, optimalDo 80% → ~6.4 mg/L
        'optimalPh': {'min': 7.5, 'max': 8.5},
        'optimalTemperature': {'min': 28, 'max': 31},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.4},
        'optimalTurbidity': {'min': 10, 'max': 80},
    },
    'scampi': {  # Giant Prawn, optimalDo 82% → ~6.6 mg/L
        'optimalPh': {'min': 7.0, 'max': 8.5},
        'optimalTemperature': {'min': 28, 'max': 30},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 60},
    },
    'milkfish': {  # Milkfish, optimalDo 80% → ~6.4 mg/L
        'optimalPh': {'min': 7.5, 'max': 8.3},
        'optimalTemperature': {'min': 26, 'max': 32},
        'optimalDissolvedOxygen': {'min': 5.0, 'max': 9.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 50},
    },
    'grouper': {  # Grouper, optimalDo 85% → ~6.8 mg/L
        'optimalPh': {'min': 7.5, 'max': 8.3},
        'optimalTemperature': {'min': 27, 'max': 30},
        'optimalDissolvedOxygen': {'min': 5.0, 'max': 9.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 50},
    },
    'snapper': {  # Mangrove Snapper, optimalDo 80% → ~6.4 mg/L
        'optimalPh': {'min': 7.0, 'max': 8.0},
        'optimalTemperature': {'min': 26, 'max': 30},
        'optimalDissolvedOxygen': {'min': 5.0, 'max': 9.0},
        'optimalAmmonia': {'min': 0, 'max': 0.3},
        'optimalTurbidity': {'min': 10, 'max': 50},
    },
    'pearlspot': {  # Pearlspot, optimalDo 75% → ~6.0 mg/L
        'optimalPh': {'min': 7.0, 'max': 8.0},
        'optimalTemperature': {'min': 26, 'max': 32},
        'optimalDissolvedOxygen': {'min': 4.0, 'max': 8.0},
        'optimalAmmonia': {'min': 0, 'max': 0.4},
        'optimalTurbidity': {'min': 10, 'max': 60},
    },
}

def _get_species_profile(species_key):
    """Get species profile, defaulting to tilapia if not found."""
    return SPECIES_PROFILES.get(species_key, SPECIES_PROFILES['tilapia'])

def _assess_param_risk_species(value, param_key, species_key):
    """Assess risk for a parameter based on species-specific optimal range."""
    profile = _get_species_profile(species_key)
    range_info = profile.get(param_key)
    if not range_info:
        # Fall back to generic thresholds
        return 'medium'

    min_val, max_val = range_info['min'], range_info['max']
    range_size = max_val - min_val

    # Calculate tolerance bands (20% outside optimal = warning, 40% = high risk)
    warning_buffer = range_size * 0.2
    critical_buffer = range_size * 0.4

    warning_min = min_val - warning_buffer
    warning_max = max_val + warning_buffer
    critical_min = min_val - critical_buffer
    critical_max = max_val + critical_buffer

    if min_val <= value <= max_val:
        return 'low'
    elif warning_min <= value <= warning_max:
        return 'medium'
    elif critical_min <= value <= critical_max:
        return 'high'
    else:
        return 'critical'

def assess_ph_risk_species(ph, species_key):
    return _assess_param_risk_species(ph, 'optimalPh', species_key)

def assess_do_risk_species(do_val, species_key):
    return _assess_param_risk_species(do_val, 'optimalDissolvedOxygen', species_key)

def assess_ammonia_risk_species(ammonia, species_key):
    return _assess_param_risk_species(ammonia, 'optimalAmmonia', species_key)

def assess_temp_risk_species(temp, species_key):
    return _assess_param_risk_species(temp, 'optimalTemperature', species_key)

def overall_risk_species(ph, do_val, ammonia, temp, species_key):
    """Calculate overall risk using species-specific thresholds."""
    risks = [
        assess_ph_risk_species(ph, species_key),
        assess_do_risk_species(do_val, species_key),
        assess_ammonia_risk_species(ammonia, species_key),
        assess_temp_risk_species(temp, species_key)
    ]

    critical_count = risks.count('critical')
    high_count = risks.count('high')
    medium_count = risks.count('medium')

    if critical_count >= 1 or high_count >= 2:
        return 'critical'
    if high_count >= 1:
        return 'high'
    if medium_count >= 2:
        return 'medium'
    return 'low'

def clamp(val, lo, hi):
    return max(lo, min(hi, val))

def round_to(val, decimals):
    factor = 10 ** decimals
    return round(val * factor) / factor


# ─────────────────────────────────────────────
# Physics-based prediction (rule engine)
# ─────────────────────────────────────────────

def predict_rules(current, adjustments, duration_hours):
    ph = current.get('ph', 7.5)
    do_val = current.get('dissolvedOxygen', 7.0)
    ammonia = current.get('ammonia', 0.1)
    temp = current.get('temperature', 28.0)
    turbidity = current.get('turbidity', 20.0)
    nitrite = current.get('nitrite', 0.0)

    # Get species key from adjustments or derive from station
    species_key = adjustments.get('speciesKey')
    if not species_key:
        station_id = current.get('stationId', current.get('pondId', 'station1')).lower()
        species_key = STATION_SPECIES.get(station_id, 'tilapia')

    period = duration_hours / 6.0
    effects = {}

    # Feeding rate change
    feed_change = adjustments.get('feedingRatePercentChange', 0) / 100.0
    if feed_change != 0:
        ammonia_delta = 0.03 * feed_change * period if feed_change > 0 else 0
        do_delta = -(0.02 * feed_change * period) if feed_change > 0 else 0.01 * abs(feed_change) * period
        turb_delta = 0.5 * feed_change * period if feed_change > 0 else 0
        ammonia = clamp(ammonia + ammonia_delta, 0, 5)
        do_val = clamp(do_val + do_delta, 0, 20)
        turbidity = clamp(turbidity + turb_delta, 0, 200)
        effects['ammonia'] = {
            'direction': 'increase' if feed_change > 0 else 'decrease',
            'magnitudePercent': round(abs(ammonia_delta / max(current.get('ammonia', 0.1), 0.001)) * 100),
            'rationale': 'Higher feeding increases organic waste, elevating ammonia.' if feed_change > 0
                         else 'Reduced feeding decreases organic load, lowering ammonia.'
        }
        effects['dissolvedOxygen'] = {
            'direction': 'decrease' if feed_change > 0 else 'increase',
            'magnitudePercent': round(abs(do_delta / max(current.get('dissolvedOxygen', 1), 0.001)) * 100),
            'rationale': 'Decomposing feed consumes oxygen through bacterial respiration.'
        }

    # Aeration hours change
    aeration_change = adjustments.get('aerationHoursChange', 0)
    if aeration_change != 0:
        do_delta = aeration_change * 0.4
        ammonia_delta = -(0.01 * aeration_change * period) if aeration_change > 0 else 0
        do_val = clamp(do_val + do_delta, 0, 20)
        ammonia = clamp(ammonia + ammonia_delta, 0, 5)
        effects['dissolvedOxygen'] = {
            'direction': 'increase' if aeration_change > 0 else 'decrease',
            'magnitudePercent': round(abs(do_delta / max(current.get('dissolvedOxygen', 1), 0.001)) * 100),
            'rationale': 'Aeration directly controls gas exchange at the water surface.'
        }

    # Stock density change
    density_change = adjustments.get('stockDensityPercentChange', 0) / 100.0
    if density_change != 0:
        do_delta = -(0.015 * density_change * period) if density_change > 0 else 0
        ammonia_delta = 0.02 * density_change * period if density_change > 0 else 0
        nitrite_delta = 0.005 * density_change * period if density_change > 0 else 0
        do_val = clamp(do_val + do_delta, 0, 20)
        ammonia = clamp(ammonia + ammonia_delta, 0, 5)
        nitrite = clamp(nitrite + nitrite_delta, 0, 2)
        effects['dissolvedOxygen'] = {
            'direction': 'decrease' if density_change > 0 else 'increase',
            'magnitudePercent': round(abs(do_delta / max(current.get('dissolvedOxygen', 1), 0.001)) * 100),
            'rationale': 'Increased stocking density raises oxygen demand.'
        }

    # Temperature offset
    temp_offset = adjustments.get('temperatureOffsetCelsius', 0)
    if temp_offset != 0:
        temp = clamp(temp + temp_offset, 15, 40)
        do_val = clamp(do_val - temp_offset * 0.2, 0, 20)
        ammonia = clamp(ammonia + (temp_offset * 0.015 if temp_offset > 0 else 0), 0, 5)
        ph = clamp(ph - temp_offset * 0.05, 5, 10)
        effects['temperature'] = {
            'direction': 'increase' if temp_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(temp_offset / max(current.get('temperature', 28), 0.001)) * 100),
            'rationale': 'Water temperature affects oxygen solubility and metabolic rates.'
        }

    # Turbidity offset
    turb_offset = adjustments.get('turbidityOffsetNTU', 0)
    if turb_offset != 0:
        turbidity = clamp(turbidity + turb_offset, 0, 200)
        if turb_offset > 0:
            do_val = clamp(do_val - turb_offset * 0.01, 0, 20)
        effects['turbidity'] = {
            'direction': 'increase' if turb_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(turb_offset / max(current.get('turbidity', 1), 0.001)) * 100),
            'rationale': 'Turbidity affects light penetration and photosynthesis.'
        }

    # ── Pondsdata property offsets ──
    # pH offset (direct adjustment)
    ph_offset = adjustments.get('phOffset', 0)
    if ph_offset != 0:
        ph = clamp(ph + ph_offset, 4, 10)
        effects['ph'] = {
            'direction': 'increase' if ph_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(ph_offset / max(current.get('ph', 7.5), 0.001)) * 100),
            'rationale': 'Direct pH adjustment (liming or acidification).'
        }

    # DO offset (direct adjustment)
    do_offset = adjustments.get('dissolvedOxygenOffset', 0)
    if do_offset != 0:
        do_val = clamp(do_val + do_offset, 0, 20)
        effects['dissolvedOxygen'] = {
            'direction': 'increase' if do_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(do_offset / max(current.get('dissolvedOxygen', 7), 0.001)) * 100),
            'rationale': 'Direct dissolved oxygen adjustment (aeration or oxygenation).'
        }

    # Ammonia offset (direct adjustment)
    ammonia_offset = adjustments.get('ammoniaOffset', 0)
    if ammonia_offset != 0:
        ammonia = clamp(ammonia + ammonia_offset, 0, 5)
        effects['ammonia'] = {
            'direction': 'increase' if ammonia_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(ammonia_offset / max(current.get('ammonia', 0.1), 0.001)) * 100),
            'rationale': 'Direct ammonia adjustment (water change or biofilter).'
        }

    # Nitrate offset
    nitrate_offset = adjustments.get('nitrateOffset', 0)
    if nitrate_offset != 0:
        nitrite = clamp(nitrite + nitrate_offset * 0.1, 0, 10)
        effects['nitrate'] = {
            'direction': 'increase' if nitrate_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(nitrate_offset / max(current.get('nitrate', 10), 0.001)) * 100),
            'rationale': 'Direct nitrate adjustment (fertilization or water change).'
        }

    # Manganese offset
    manganese_offset = adjustments.get('manganeseOffset', 0)
    if manganese_offset != 0:
        effects['manganese'] = {
            'direction': 'increase' if manganese_offset > 0 else 'decrease',
            'magnitudePercent': round(abs(manganese_offset / max(current.get('manganese', 0.5), 0.001)) * 100),
            'rationale': 'Direct manganese adjustment (sediment treatment or water change).'
        }

    predicted = {
        'ph': round_to(ph, 2),
        'dissolvedOxygen': round_to(do_val, 2),
        'ammonia': round_to(ammonia, 3),
        'temperature': round_to(temp, 1),
        'turbidity': round_to(turbidity, 1),
        'nitrite': round_to(nitrite, 3),
        'nitrate': round_to(current.get('nitrate', 0) + adjustments.get('nitrateOffset', 0), 2),
        'manganese': round_to(current.get('manganese', 0.5) + adjustments.get('manganeseOffset', 0), 3),
    }

    risk = overall_risk_species(ph, do_val, ammonia, temp, species_key)
    confidence = compute_confidence(adjustments, duration_hours)
    recommendation = generate_recommendation_species(risk, predicted, adjustments, species_key)

    return predicted, risk, confidence, recommendation, effects


# ─────────────────────────────────────────────
# ML model prediction path (station-specific)
# Priority: LSTM → RF (random forest) → rules
# ─────────────────────────────────────────────

def _build_feature_vector(current, adjustments, duration_hours):
    """Build the same feature vector used during RF training."""
    do_val  = current.get('dissolvedOxygen', 7.0)
    ammonia = current.get('ammonia', 0.1)
    ph      = current.get('ph', 7.5)
    temp    = current.get('temperature', 28.0)
    turb    = current.get('turbidity', 20.0)
    nitrate = current.get('nitrate', 0.0)
    mangan  = current.get('manganese', 0.5)

    # Simulate lag features from current state (best approximation without history)
    # When no history is available, lag = current value (conservative estimate)
    history = current.get('_history', {})
    do_lag1  = history.get('dissolvedOxygen_lag1', do_val)
    amm_lag1 = history.get('ammonia_lag1', ammonia)
    ph_lag1  = history.get('ph_lag1', ph)
    temp_lag1= history.get('temperature_lag1', temp)
    turb_lag1= history.get('turbidity_lag1', turb)
    do_lag3  = history.get('dissolvedOxygen_lag3', do_val)
    amm_lag3 = history.get('ammonia_lag3', ammonia)
    ph_lag3  = history.get('ph_lag3', ph)
    do_lag6  = history.get('dissolvedOxygen_lag6', do_val)
    amm_lag6 = history.get('ammonia_lag6', ammonia)

    import datetime
    now = datetime.datetime.now()

    return [
        temp, ph, do_val, ammonia, turb, nitrate, mangan,
        do_lag1, amm_lag1, ph_lag1, temp_lag1, turb_lag1,
        do_lag3, amm_lag3, ph_lag3,
        do_lag6, amm_lag6,
        do_val,              # roll3_mean approx
        ammonia,             # roll3_mean approx
        ph,                  # roll3_mean approx
        0.0,                 # roll3_std approx
        ammonia - amm_lag1,  # ammonia_trend
        do_val  - do_lag1,   # do_trend
        ph      - ph_lag1,   # ph_trend
        temp    - temp_lag1, # temperature_trend
        do_val / (temp + 0.001),      # do_temp_ratio
        ammonia / (do_val + 0.001),   # ammonia_do_risk
        now.hour,            # hour_of_day
        1 if 6 <= now.hour <= 18 else 0,  # is_daytime
        now.month,           # month
    ]


def _build_lstm_sequence(current, lstm_scaler):
    """Build a 3D sequence (1, SEQ_LENGTH, n_features) for LSTM prediction."""
    temp    = current.get('temperature', 28.0)
    ph      = current.get('ph', 7.5)
    do_val  = current.get('dissolvedOxygen', 7.0)
    ammonia = current.get('ammonia', 0.1)
    turb    = current.get('turbidity', 20.0)
    nitrate = current.get('nitrate', 0.0)
    mangan  = current.get('manganese', 0.5)

    history = current.get('_history', {})

    # Current reading vector: [temp, ph, do, ammonia, turb, nitrate, manganese]
    current_vec = [temp, ph, do_val, ammonia, turb, nitrate, mangan]

    # Lag 1 (20 min ago)
    lag1_vec = [
        history.get('temperature_lag1', temp),
        history.get('ph_lag1', ph),
        history.get('dissolvedOxygen_lag1', do_val),
        history.get('ammonia_lag1', ammonia),
        history.get('turbidity_lag1', turb),
        history.get('nitrate_lag1', nitrate),
        history.get('manganese_lag1', mangan),
    ]

    # Lag 3 (1 hour ago)
    lag3_vec = [
        history.get('temperature_lag3', temp),
        history.get('ph_lag3', ph),
        history.get('dissolvedOxygen_lag3', do_val),
        history.get('ammonia_lag3', ammonia),
        history.get('turbidity_lag3', turb),
        history.get('nitrate_lag3', nitrate),
        history.get('manganese_lag3', mangan),
    ]

    # Lag 6 (2 hours ago)
    lag6_vec = [
        history.get('temperature_lag6', temp),
        history.get('ph_lag6', ph),
        history.get('dissolvedOxygen_lag6', do_val),
        history.get('ammonia_lag6', ammonia),
        history.get('turbidity_lag6', turb),
        history.get('nitrate_lag6', nitrate),
        history.get('manganese_lag6', mangan),
    ]

    # Interpolate missing timesteps
    def interp(a, b, steps, idx):
        return [a[i] + (b[i] - a[i]) * idx / max(steps, 1) for i in range(len(a))]

    # Sequence: [lag6, interp, lag3, interp, lag1, current]
    sequence = [
        lag6_vec,
        interp(lag6_vec, lag3_vec, 2, 1),
        lag3_vec,
        interp(lag3_vec, lag1_vec, 2, 1),
        lag1_vec,
        current_vec,
    ]

    X = np.array([sequence])  # (1, 6, 7)

    # Scale: flatten to 2D, transform, reshape back
    n_features = X.shape[2]
    X_flat = X.reshape(-1, n_features)

    # Pad/trim features to match scaler's expected count
    expected_n = lstm_scaler.n_features_in_
    if n_features < expected_n:
        X_flat = np.hstack([X_flat, np.zeros((X_flat.shape[0], expected_n - n_features))])
    elif n_features > expected_n:
        X_flat = X_flat[:, :expected_n]

    X_scaled = lstm_scaler.transform(X_flat)
    X_3d = X_scaled.reshape(1, SEQ_LENGTH, expected_n)

    return X_3d


def _effective_state(current, adjustments, period):
    """
    Perturb the current pond state by the scenario adjustments BEFORE
    model inference — the station models consume the 7 water-chemistry
    features, so every slider must move the input vector or the
    prediction stays frozen. Uses the same deltas as the rule engine
    for operational changes (feeding / aeration / density).
    """
    temp_offset = adjustments.get('temperatureOffsetCelsius', 0) or 0
    turb_offset = adjustments.get('turbidityOffsetNTU', 0) or 0
    feed_change = (adjustments.get('feedingRatePercentChange', 0) or 0) / 100.0
    aeration_change = adjustments.get('aerationHoursChange', 0) or 0
    density_change = (adjustments.get('stockDensityPercentChange', 0) or 0) / 100.0

    eff = dict(current)
    eff['temperature'] = clamp(
        current.get('temperature', 28.0) + temp_offset, 15, 40)
    eff['ph'] = clamp(
        current.get('ph', 7.5) + (adjustments.get('phOffset', 0) or 0), 4, 10)
    eff['dissolvedOxygen'] = clamp(
        current.get('dissolvedOxygen', 7.0) + (adjustments.get('dissolvedOxygenOffset', 0) or 0),
        0, 20)
    eff['ammonia'] = clamp(
        current.get('ammonia', 0.1) + (adjustments.get('ammoniaOffset', 0) or 0), 0, 5)
    eff['turbidity'] = clamp(
        current.get('turbidity', 20.0) + turb_offset, 0, 200)
    eff['nitrate'] = clamp(
        current.get('nitrate', 0.0) + (adjustments.get('nitrateOffset', 0) or 0), 0, 150)
    eff['manganese'] = clamp(
        current.get('manganese', 0.5) + (adjustments.get('manganeseOffset', 0) or 0), 0, 10)

    # Cross-parameter couplings (same physics as predict_rules)
    if temp_offset != 0:
        eff['dissolvedOxygen'] = clamp(eff['dissolvedOxygen'] - temp_offset * 0.2, 0, 20)
        eff['ph'] = clamp(eff['ph'] - temp_offset * 0.05, 4, 10)
        if temp_offset > 0:
            eff['ammonia'] = clamp(eff['ammonia'] + temp_offset * 0.015, 0, 5)
    if turb_offset > 0:
        eff['dissolvedOxygen'] = clamp(eff['dissolvedOxygen'] - turb_offset * 0.01, 0, 20)

    if feed_change != 0:
        eff['ammonia'] = clamp(eff['ammonia'] + (
            0.03 * feed_change * period if feed_change > 0 else 0), 0, 5)
        eff['dissolvedOxygen'] = clamp(eff['dissolvedOxygen'] + (
            -(0.02 * feed_change * period) if feed_change > 0
            else 0.01 * abs(feed_change) * period), 0, 20)
        if feed_change > 0:
            eff['turbidity'] = clamp(eff['turbidity'] + 0.5 * feed_change * period, 0, 200)

    if aeration_change != 0:
        eff['dissolvedOxygen'] = clamp(eff['dissolvedOxygen'] + aeration_change * 0.4, 0, 20)
        if aeration_change > 0:
            eff['ammonia'] = clamp(eff['ammonia'] - 0.01 * aeration_change * period, 0, 5)

    if density_change > 0:
        eff['dissolvedOxygen'] = clamp(eff['dissolvedOxygen'] - 0.015 * density_change * period, 0, 20)
        eff['ammonia'] = clamp(eff['ammonia'] + 0.02 * density_change * period, 0, 5)
        eff['turbidity'] = clamp(eff['turbidity'] + 0.5 * density_change * period, 0, 200)

    return eff


def predict_tropical(current, adjustments, duration_hours, species_key):
    """Predict using a tropical species RF model. Returns None if model unavailable."""
    models = _load_tropical_model(species_key)
    if not models or 'rf' not in models or 'scaler' not in models:
        return None

    # Build simple feature vector: current state + adjustments + duration
    do_val  = current.get('dissolvedOxygen', 7.0)
    ammonia = current.get('ammonia', 0.1)
    ph      = current.get('ph', 7.5)
    temp    = current.get('temperature', 28.0)
    turb    = current.get('turbidity', 20.0)

    feature_vector = [
        temp, ph, do_val, ammonia, turb,
        adjustments.get('feedingRatePercentChange', 0),
        adjustments.get('aerationHoursChange', 0),
        adjustments.get('stockDensityPercentChange', 0),
        adjustments.get('temperatureOffsetCelsius', 0),
        adjustments.get('turbidityOffsetNTU', 0),
        duration_hours,
    ]

    scaler = models['scaler']
    rf_model = models['rf']

    # Pad/trim to scaler's expected feature count
    expected_n = scaler.n_features_in_
    if len(feature_vector) < expected_n:
        feature_vector += [0.0] * (expected_n - len(feature_vector))
    elif len(feature_vector) > expected_n:
        feature_vector = feature_vector[:expected_n]

    X = scaler.transform([feature_vector])
    y_pred = rf_model.predict(X)[0]

    # Map output indices to parameter names
    param_map = ['dissolvedOxygen', 'ammonia', 'ph', 'temperature', 'turbidity']
    predicted = {}
    for i, param in enumerate(param_map):
        if i < len(y_pred):
            predicted[param] = round_to(float(y_pred[i]), 3)

    # Apply physics constraints
    predicted['dissolvedOxygen'] = clamp(predicted.get('dissolvedOxygen', 7.0), 0, 20)
    predicted['ammonia']         = clamp(predicted.get('ammonia', 0.1), 0, 5)
    predicted['ph']              = clamp(predicted.get('ph', 7.5), 4, 10)
    predicted['temperature']     = clamp(predicted.get('temperature', 28.0), 10, 45)
    predicted['turbidity']       = clamp(predicted.get('turbidity', 20.0), 0, 300)

    risk = overall_risk_species(predicted['ph'], predicted['dissolvedOxygen'],
                                predicted['ammonia'], predicted['temperature'], species_key)
    confidence = 0.85
    recommendation = generate_recommendation_species(risk, predicted, adjustments, species_key)
    recommendation = f'[{species_key} / tropical-model] ' + recommendation

    return predicted, risk, confidence, recommendation, {'model_used': 'tropical-rf', 'species': species_key}


def predict_ml(current, adjustments, duration_hours):
    """
    Station-aware ML prediction.
    Tries LSTM first (better at temporal patterns), falls back to RF, then rules.
    Also checks for tropical species models (trained on synthetic rule-engine data).
    """
    period = duration_hours / 6.0
    # Perturb the pond state by every adjustment before inference —
    # without this the model input never changes and every scenario
    # returns the identical predicted state.
    eff = _effective_state(current, adjustments, period)

    species_key = adjustments.get('speciesKey', '')

    # Station selection: the UI picks a real-data station chip and sends
    # it in adjustments.stationId — that explicit choice beats the pond's
    # embedded stationId/pondId and beats the tropical models.
    station_id = (adjustments.get('stationId')
                  or current.get('stationId')
                  or current.get('pondId')
                  or '').lower()

    if station_id in ('station1', 'station2', 'station3', 'station4'):
        models = _load_station_models(station_id)
        if models and ('rf' in models or 'lstm' in models):
            pass  # continue to station model path below
        else:
            # No artifact for this station — try tropical, else rules
            if species_key.lower() in TROPICAL_SPECIES:
                tropical_result = predict_tropical(eff, adjustments, duration_hours, species_key)
                if tropical_result is not None:
                    return tropical_result
            return None
    else:
        # No station chosen — tropical species model, else default station
        if species_key.lower() in TROPICAL_SPECIES:
            tropical_result = predict_tropical(eff, adjustments, duration_hours, species_key)
            if tropical_result is not None:
                return tropical_result
        station_id = 'station1'
        models = _load_station_models(station_id)
        if not models or ('rf' not in models and 'lstm' not in models):
            return None  # caller falls back to rules

    # Try LSTM first (better at capturing temporal patterns)
    lstm_model  = models.get('lstm')
    lstm_scaler = models.get('lstm_scaler')

    if lstm_model is not None and lstm_scaler is not None:
        try:
            X_3d = _build_lstm_sequence(eff, lstm_scaler)
            y_pred = lstm_model.predict(X_3d, verbose=0)[0]
            model_used = 'lstm'
            confidence = 0.88
        except Exception:
            lstm_model = None  # fall through to RF

    if lstm_model is None:
        rf_model = models.get('rf')
        scaler   = models.get('scaler')
        if rf_model is None or scaler is None:
            return None

        feature_vector = _build_feature_vector(eff, adjustments, duration_hours)

        # Pad/trim to scaler's expected feature count
        expected_n = scaler.n_features_in_
        if len(feature_vector) < expected_n:
            feature_vector += [0.0] * (expected_n - len(feature_vector))
        elif len(feature_vector) > expected_n:
            feature_vector = feature_vector[:expected_n]

        X = scaler.transform([feature_vector])
        y_pred = rf_model.predict(X)[0]
        model_used = 'rf'
        confidence = 0.82

    # Map output indices to parameter names
    # Order must match TARGET_COLS from train_station_models.py:
    # [do_next, ammonia_next, ph_next, temp_next, turbidity_next, nitrate_next]
    param_map = ['dissolvedOxygen', 'ammonia', 'ph', 'temperature', 'turbidity', 'nitrate']
    predicted = {}
    for i, param in enumerate(param_map):
        if i < len(y_pred):
            predicted[param] = round_to(float(y_pred[i]), 3)

    # Apply physics constraints to ML output
    predicted['dissolvedOxygen'] = clamp(predicted.get('dissolvedOxygen', 7.0), 0, 20)
    predicted['ammonia']         = clamp(predicted.get('ammonia', 0.1), 0, 5)
    predicted['ph']              = clamp(predicted.get('ph', 7.5), 4, 10)
    predicted['temperature']     = clamp(predicted.get('temperature', 28.0), 10, 45)
    predicted['turbidity']       = clamp(predicted.get('turbidity', 20.0), 0, 300)

    # Get species key for species-aware risk assessment
    species_key = adjustments.get('speciesKey')
    if not species_key:
        species_key = STATION_SPECIES.get(station_id, 'tilapia')

    risk = overall_risk_species(predicted['ph'], predicted['dissolvedOxygen'],
                                predicted['ammonia'], predicted['temperature'], species_key)
    recommendation = generate_recommendation_species(risk, predicted, adjustments, species_key)

    species = STATION_SPECIES.get(station_id, 'unknown')
    recommendation = f'[{station_id} / {species}] ' + recommendation

    return predicted, risk, confidence, recommendation, {'model_used': model_used, 'station': station_id, 'species': species_key}


# ─────────────────────────────────────────────
# Helper functions
# ─────────────────────────────────────────────

def compute_confidence(adjustments, duration_hours):
    n_adjustments = sum(1 for v in adjustments.values() if v and v != 0)
    duration_penalty = min(duration_hours / 24.0, 0.3)
    complexity_penalty = min(n_adjustments * 0.05, 0.2)
    return max(0.5, 0.9 - duration_penalty - complexity_penalty)


def generate_recommendation(risk_level, predicted, adjustments):
    lines = []
    if risk_level in ('critical', 'high'):
        lines.append('⚠️ This scenario creates high-risk conditions. Consider a more moderate adjustment.')
    elif risk_level == 'medium':
        lines.append('⚡ This scenario requires close monitoring. Check parameters every 2 hours.')
    else:
        lines.append('✅ This scenario appears safe. Standard monitoring applies.')

    if predicted.get('dissolvedOxygen', 10) < 5:
        lines.append('- Increase aeration before implementing this change.')
    if predicted.get('ammonia', 0) > 0.5:
        lines.append('- Consider a partial water change to manage ammonia buildup.')
    if predicted.get('ph', 7.5) < 7.0 or predicted.get('ph', 7.5) > 8.5:
        lines.append('- Monitor pH closely and prepare pH adjustment compounds.')
    if adjustments.get('stockDensityPercentChange', 0) > 20:
        lines.append('- Phase stock density increases gradually over multiple days.')

    return '\n'.join(lines)


def generate_recommendation_species(risk_level, predicted, adjustments, species_key):
    """Generate species-aware recommendations based on risk levels."""
    lines = []
    species_name = species_key.capitalize()

    if risk_level in ('critical', 'high'):
        lines.append(f'⚠️ This scenario creates high-risk conditions for {species_name}. Consider a more moderate adjustment.')
    elif risk_level == 'medium':
        lines.append(f'⚡ This scenario requires close monitoring for {species_name}. Check parameters every 2 hours.')
    else:
        lines.append(f'✅ This scenario appears safe for {species_name}. Standard monitoring applies.')

    # Check species-specific risk for each parameter
    do_val = predicted.get('dissolvedOxygen', 10)
    ammonia = predicted.get('ammonia', 0)
    ph = predicted.get('ph', 7.5)
    temp = predicted.get('temperature', 28)

    if assess_do_risk_species(do_val, species_key) in ('high', 'critical'):
        lines.append('- Increase aeration before implementing this change. Oxygen is low for this species.')
    if assess_ammonia_risk_species(ammonia, species_key) in ('high', 'critical'):
        lines.append('- Consider a partial water change to manage ammonia buildup. Ammonia is toxic for this species.')
    if assess_ph_risk_species(ph, species_key) in ('high', 'critical'):
        lines.append('- Monitor pH closely and prepare pH adjustment compounds. pH is outside safe range for this species.')
    if assess_temp_risk_species(temp, species_key) in ('high', 'critical'):
        lines.append('- Temperature is outside optimal range for this species. Consider shading or heating.')
    if adjustments.get('stockDensityPercentChange', 0) > 20:
        lines.append('- Phase stock density increases gradually over multiple days.')

    return '\n'.join(lines)


# ─────────────────────────────────────────────
# Main entry point
# ─────────────────────────────────────────────

def main():
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw)
        current = payload.get('current', {})
        adjustments = payload.get('adjustments', {})
        duration_hours = float(payload.get('durationHours', 6))
        use_ponds_data = payload.get('usePondsData', True)

        # Only use trained ML models when usePondsData is true (Pondsdata mode).
        # When false (ThingSpeak pH-only), force the rule engine.
        ml_result = predict_ml(current, adjustments, duration_hours) if (USE_ML_MODEL and use_ponds_data) else None
        if ml_result is not None:
            predicted, risk, confidence, recommendation, effects = ml_result
            source = 'ml-model'
        else:
            predicted, risk, confidence, recommendation, effects = predict_rules(current, adjustments, duration_hours)
            source = 'rule-based'

        # Get species key for output
        species_key = adjustments.get('speciesKey')
        if not species_key:
            station_id = current.get('stationId', current.get('pondId', 'station1')).lower()
            species_key = STATION_SPECIES.get(station_id, 'tilapia')

        output = {
            'predictedState': predicted,
            'riskLevel': risk,
            'confidence': round(confidence, 3),
            'recommendation': recommendation,
            'projectedEffects': effects,
            'source': source,
            'speciesKey': species_key,
        }
        print(json.dumps(output))

    except Exception as e:
        error_output = {
            'error': str(e),
            'predictedState': {},
            'riskLevel': 'medium',
            'confidence': 0.5,
            'recommendation': 'Prediction failed. Manual review recommended.',
            'projectedEffects': {},
        }
        print(json.dumps(error_output))
        sys.exit(1)


if __name__ == '__main__':
    main()
