#!/usr/bin/env python3
"""
train_tropical_models.py
AquaTwin — Tropical Species Scenario Model Training

Generates synthetic training data from the rule engine (predict_rules in
scenario_predictor.py), then trains a Random Forest (MultiOutput) model for
each of the 10 tropical Aquavolt species.

Output files (per species):
  tropical_{species}_rf_model.joblib
  tropical_{species}_rf_scaler.joblib
  tropical_{species}_thresholds.json

Usage:
    python ml_models/train_tropical_models.py

Requirements: scikit-learn, pandas, numpy, joblib
"""

import os
import sys
import json
import random
import warnings
warnings.filterwarnings('ignore')

import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor
from sklearn.multioutput import MultiOutputRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))

# Import the rule engine and species profiles from scenario_predictor
sys.path.insert(0, SCRIPT_DIR)
from scenario_predictor import predict_rules, SPECIES_PROFILES

# ─────────────────────────────────────────────
# Tropical species to train
# ─────────────────────────────────────────────
TROPICAL_SPECIES = [
    'vannamei', 'monodon', 'tilapia', 'seabass', 'mudcrab',
    'scampi', 'milkfish', 'grouper', 'snapper', 'pearlspot',
]

# Features: current state + adjustments
FEATURE_COLS = [
    'temperature', 'ph', 'dissolvedOxygen', 'ammonia', 'turbidity',
    'feedingRatePercentChange', 'aerationHoursChange',
    'stockDensityPercentChange', 'temperatureOffsetCelsius',
    'turbidityOffsetNTU', 'durationHours',
]

# Targets: predicted state
TARGET_COLS = [
    'dissolvedOxygen', 'ammonia', 'ph', 'temperature', 'turbidity',
]

N_SAMPLES_PER_SPECIES = 1000
RANDOM_SEED = 42

random.seed(RANDOM_SEED)
np.random.seed(RANDOM_SEED)


def generate_random_state(species_key):
    """Generate a random pond state within the species' optimal ranges."""
    profile = SPECIES_PROFILES[species_key]
    ph_range = profile['optimalPh']
    temp_range = profile['optimalTemperature']
    do_range = profile['optimalDissolvedOxygen']
    amm_range = profile['optimalAmmonia']
    turb_range = profile['optimalTurbidity']

    # Sample within optimal range, with some spread outside (±20%)
    def sample(range_dict, spread=0.2):
        lo, hi = range_dict['min'], range_dict['max']
        margin = (hi - lo) * spread
        return random.uniform(lo - margin, hi + margin)

    return {
        'temperature': round(sample(temp_range), 1),
        'ph': round(sample(ph_range), 2),
        'dissolvedOxygen': round(max(0.5, sample(do_range)), 2),
        'ammonia': round(max(0.01, sample(amm_range, 0.3)), 3),
        'turbidity': round(max(0, sample(turb_range, 0.3)), 1),
    }


def generate_random_adjustments():
    """Generate random scenario adjustments."""
    return {
        'feedingRatePercentChange': random.choice([0, 0, random.randint(-50, 50)]),
        'aerationHoursChange': random.choice([0, 0, random.randint(-6, 6)]),
        'stockDensityPercentChange': random.choice([0, 0, random.randint(-50, 200)]),
        'temperatureOffsetCelsius': random.choice([0, 0, random.randint(-5, 10)]),
        'turbidityOffsetNTU': random.choice([0, 0, random.randint(-50, 50)]),
    }


def generate_synthetic_data(species_key, n_samples):
    """Generate synthetic training data for a species using the rule engine."""
    rows = []
    for _ in range(n_samples):
        state = generate_random_state(species_key)
        adjustments = generate_random_adjustments()
        duration = random.choice([1, 3, 6, 12, 24, 48])

        # Run the rule engine
        predicted, risk, confidence, recommendation, effects = predict_rules(
            state,
            {**adjustments, 'speciesKey': species_key},
            duration,
        )

        row = {
            'temperature': state['temperature'],
            'ph': state['ph'],
            'dissolvedOxygen': state['dissolvedOxygen'],
            'ammonia': state['ammonia'],
            'turbidity': state['turbidity'],
            'feedingRatePercentChange': adjustments['feedingRatePercentChange'],
            'aerationHoursChange': adjustments['aerationHoursChange'],
            'stockDensityPercentChange': adjustments['stockDensityPercentChange'],
            'temperatureOffsetCelsius': adjustments['temperatureOffsetCelsius'],
            'turbidityOffsetNTU': adjustments['turbidityOffsetNTU'],
            'durationHours': duration,
            # Targets
            'pred_dissolvedOxygen': predicted['dissolvedOxygen'],
            'pred_ammonia': predicted['ammonia'],
            'pred_ph': predicted['ph'],
            'pred_temperature': predicted['temperature'],
            'pred_turbidity': predicted['turbidity'],
        }
        rows.append(row)
    return pd.DataFrame(rows)


def train_species_model(species_key, df):
    """Train a MultiOutput RF model for a species."""
    X = df[FEATURE_COLS].values
    y = df[[f'pred_{c}' for c in TARGET_COLS]].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=RANDOM_SEED
    )

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    model = MultiOutputRegressor(RandomForestRegressor(
        n_estimators=200,
        max_depth=12,
        min_samples_split=5,
        min_samples_leaf=2,
        random_state=RANDOM_SEED,
        n_jobs=-1,
    ))
    model.fit(X_train_s, y_train)

    y_pred = model.predict(X_test_s)

    # Metrics per target
    metrics = {}
    for i, col in enumerate(TARGET_COLS):
        r2 = r2_score(y_test[:, i], y_pred[:, i])
        mae = mean_absolute_error(y_test[:, i], y_pred[:, i])
        metrics[col] = {'r2': round(r2, 4), 'mae': round(mae, 4)}

    return model, scaler, metrics


def save_thresholds(species_key):
    """Save species thresholds as JSON."""
    profile = SPECIES_PROFILES[species_key]
    thresholds = {
        'species': species_key,
        'optimalPh': profile['optimalPh'],
        'optimalTemperature': profile['optimalTemperature'],
        'optimalDissolvedOxygen': profile['optimalDissolvedOxygen'],
        'optimalAmmonia': profile['optimalAmmonia'],
        'optimalTurbidity': profile['optimalTurbidity'],
    }
    path = os.path.join(SCRIPT_DIR, f'tropical_{species_key}_thresholds.json')
    with open(path, 'w') as f:
        json.dump(thresholds, f, indent=2)
    return path


def main():
    print('=' * 70)
    print('  TROPICAL SPECIES SCENARIO MODEL TRAINING')
    print('=' * 70)

    all_metrics = {}

    for species in TROPICAL_SPECIES:
        print(f'\n--- {species} ---')

        # Generate synthetic data
        df = generate_synthetic_data(species, N_SAMPLES_PER_SPECIES)
        print(f'  Generated {len(df)} synthetic samples')

        # Train
        model, scaler, metrics = train_species_model(species, df)
        print(f'  Model metrics: {metrics}')

        # Save model + scaler
        model_path = os.path.join(SCRIPT_DIR, f'tropical_{species}_rf_model.joblib')
        scaler_path = os.path.join(SCRIPT_DIR, f'tropical_{species}_rf_scaler.joblib')
        joblib.dump(model, model_path)
        joblib.dump(scaler, scaler_path)

        # Save thresholds
        thresh_path = save_thresholds(species)

        print(f'  Saved: {os.path.basename(model_path)}, {os.path.basename(scaler_path)}, {os.path.basename(thresh_path)}')

        all_metrics[species] = metrics

    # Summary
    print('\n' + '=' * 70)
    print('  TRAINING SUMMARY')
    print('=' * 70)
    print(f'{"Species":<15} {"DO R²":>8} {"Amm R²":>8} {"pH R²":>8} {"Temp R²":>8} {"Turb R²":>8}')
    print('-' * 70)
    for species, m in all_metrics.items():
        print(f'{species:<15} {m["dissolvedOxygen"]["r2"]:>8.3f} {m["ammonia"]["r2"]:>8.3f} '
              f'{m["ph"]["r2"]:>8.3f} {m["temperature"]["r2"]:>8.3f} {m["turbidity"]["r2"]:>8.3f}')

    avg_r2 = np.mean([m['dissolvedOxygen']['r2'] for m in all_metrics.values()])
    print(f'\nAverage DO R²: {avg_r2:.3f}')
    print(f'Models saved to: {SCRIPT_DIR}')
    print('Done.')


if __name__ == '__main__':
    main()
