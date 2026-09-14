"""
AquaTwin Trainer — Training Asset Generator
============================================
Generates:
  1. Fish Health Threshold Rules (JSON)
  2. Firebase Seed Data (JSON) — 500 real + 500 simulated readings
  3. What-if Scenario Templates (JSON)

Author: Sathurshan (Member 3)
"""

import os
import json
import random
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INPUT_CSV = os.path.join(BASE_DIR, 'data', 'cleaned_unified_pond_data.csv')
OUTPUT_DIR = os.path.join(BASE_DIR, 'data')
os.makedirs(OUTPUT_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. FISH HEALTH THRESHOLD RULES
# ---------------------------------------------------------------------------
THRESHOLDS = {
    "species": ["tilapia", "carp"],
    "version": "1.0.0",
    "updated_at": datetime.utcnow().isoformat() + "Z",
    "parameters": {
        "temperature": {
            "unit": "celsius",
            "ranges": {
                "good": {"min": 24.0, "max": 30.0, "score": 100},
                "warning_low": {"min": 20.0, "max": 24.0, "score": 70, "flag": "temp_low"},
                "warning_high": {"min": 30.0, "max": 32.0, "score": 70, "flag": "temp_high"},
                "critical_low": {"max": 20.0, "score": 30, "flag": "temp_critical_low"},
                "critical_high": {"min": 32.0, "score": 30, "flag": "temp_critical_high"}
            },
            "advice": {
                "temp_low": "Water is too cold. Reduce feeding and consider pond insulation or heating during early morning.",
                "temp_high": "Water is warm. Increase aeration and monitor dissolved oxygen closely.",
                "temp_critical_low": "CRITICAL: Fish may stop feeding. Immediate heating or water exchange required.",
                "temp_critical_high": "CRITICAL: Risk of thermal stress and oxygen crash. Shade pond and increase water flow."
            }
        },
        "ph": {
            "unit": "pH",
            "ranges": {
                "good": {"min": 6.5, "max": 8.5, "score": 100},
                "warning_low": {"min": 6.0, "max": 6.5, "score": 70, "flag": "ph_low"},
                "warning_high": {"min": 8.5, "max": 9.0, "score": 70, "flag": "ph_high"},
                "critical_low": {"max": 6.0, "score": 30, "flag": "ph_critical_low"},
                "critical_high": {"min": 9.0, "score": 30, "flag": "ph_critical_high"}
            },
            "advice": {
                "ph_low": "pH is acidic. Add agricultural lime or check for acid runoff.",
                "ph_high": "pH is alkaline. Partial water exchange or add organic matter.",
                "ph_critical_low": "CRITICAL: Acidic water damages gills. Immediate buffering needed.",
                "ph_critical_high": "CRITICAL: Ammonia toxicity increases at high pH. Urgent water exchange."
            }
        },
        "dissolved_oxygen": {
            "unit": "mg/L",
            "ranges": {
                "good": {"min": 5.0, "max": 12.0, "score": 100},
                "warning": {"min": 3.0, "max": 5.0, "score": 60, "flag": "do_low"},
                "critical": {"max": 3.0, "score": 20, "flag": "do_critical"}
            },
            "advice": {
                "do_low": "Oxygen is dropping. Turn on aerators or paddle wheels. Reduce feeding.",
                "do_critical": "CRITICAL: Fish gasping at surface. Emergency aeration + stop feeding immediately."
            }
        },
        "ammonia": {
            "unit": "mg/L",
            "ranges": {
                "good": {"min": 0.0, "max": 0.5, "score": 100},
                "warning": {"min": 0.5, "max": 1.0, "score": 60, "flag": "ammonia_high"},
                "critical": {"min": 1.0, "score": 20, "flag": "ammonia_critical"}
            },
            "advice": {
                "ammonia_high": "Ammonia rising. Check biofilter, reduce protein feed, partial water change.",
                "ammonia_critical": "CRITICAL: Toxic ammonia levels. Stop feeding, flush 30% water, add zeolite."
            }
        },
        "nitrate": {
            "unit": "mg/L",
            "ranges": {
                "good": {"min": 0.0, "max": 50.0, "score": 100},
                "warning": {"min": 50.0, "max": 100.0, "score": 70, "flag": "nitrate_high"},
                "critical": {"min": 100.0, "score": 40, "flag": "nitrate_critical"}
            },
            "advice": {
                "nitrate_high": "Nitrate accumulating. Increase water plants or do partial water change.",
                "nitrate_critical": "CRITICAL: Poor nitrogen cycle. Major water exchange + check filtration."
            }
        },
        "turbidity": {
            "unit": "NTU",
            "ranges": {
                "good": {"min": 10.0, "max": 60.0, "score": 100},
                "warning": {"min": 60.0, "max": 100.0, "score": 70, "flag": "turbidity_high"},
                "critical": {"min": 100.0, "score": 40, "flag": "turbidity_critical"},
                "low": {"max": 10.0, "score": 70, "flag": "turbidity_low"}
            },
            "advice": {
                "turbidity_high": "Water is muddy. Check erosion, settle solids, use settling pond.",
                "turbidity_critical": "CRITICAL: Suspended solids blocking gills. Flocculate or exchange water.",
                "turbidity_low": "Very clear water — may lack plankton. Consider light fertilization."
            }
        }
    },
    "composite_scoring": {
        "description": "Overall pond health score is a weighted average of individual parameter scores.",
        "weights": {
            "dissolved_oxygen": 0.30,
            "temperature": 0.20,
            "ph": 0.20,
            "ammonia": 0.15,
            "nitrate": 0.075,
            "turbidity": 0.075
        }
    }
}

# ---------------------------------------------------------------------------
# 2. FIREBASE SEED DATA GENERATOR
# ---------------------------------------------------------------------------
def generate_firebase_seed(df: pd.DataFrame, n_real: int = 500, n_sim: int = 500) -> list:
    """Create realistic seed readings for Firebase."""
    records = []
    base_time = datetime(2024, 6, 1, 6, 0, 0)

    # Real sensor readings — sample from cleaned data
    real_df = df.dropna(subset=['temperature', 'ph', 'dissolved_oxygen']).sample(n=min(n_real, len(df)), random_state=42)
    for idx, row in real_df.iterrows():
        ts = base_time + timedelta(minutes=random.randint(0, 1440 * 30))  # spread over ~30 days
        records.append({
            "pondId": f"pond_{random.choice(['alpha', 'beta', 'gamma'])}",
            "timestamp": int(ts.timestamp() * 1000),
            "temperature": round(float(row['temperature']), 2) if pd.notna(row['temperature']) else None,
            "ph": round(float(row['ph']), 2) if pd.notna(row['ph']) else None,
            "dissolvedOxygen": round(float(row['dissolved_oxygen']), 2) if pd.notna(row['dissolved_oxygen']) else None,
            "ammonia": round(float(row['ammonia']), 3) if pd.notna(row['ammonia']) else None,
            "turbidity": round(float(row['turbidity']), 1) if pd.notna(row['turbidity']) else None,
            "nitrate": round(float(row['nitrate']), 1) if pd.notna(row['nitrate']) else None,
            "population": int(row['population']) if pd.notna(row['population']) else None,
            "fishLength": round(float(row['fish_length']), 2) if pd.notna(row['fish_length']) else None,
            "fishWeight": round(float(row['fish_weight']), 2) if pd.notna(row['fish_weight']) else None,
            "source": "real_sensor"
        })

    # Simulated readings — add ±10% noise to sampled real readings
    sim_df = df.dropna(subset=['temperature', 'ph', 'dissolved_oxygen']).sample(n=min(n_sim, len(df)), random_state=24)
    for idx, row in sim_df.iterrows():
        ts = base_time + timedelta(minutes=random.randint(0, 1440 * 30))
        noise = lambda x, pct: round(x * (1 + random.uniform(-pct, pct)), 2) if pd.notna(x) else None
        records.append({
            "pondId": f"pond_{random.choice(['alpha', 'beta', 'gamma'])}",
            "timestamp": int(ts.timestamp() * 1000),
            "temperature": noise(row['temperature'], 0.10),
            "ph": noise(row['ph'], 0.05),
            "dissolvedOxygen": noise(row['dissolved_oxygen'], 0.15),
            "ammonia": noise(row['ammonia'], 0.20),
            "turbidity": noise(row['turbidity'], 0.10),
            "nitrate": noise(row['nitrate'], 0.10),
            "population": int(row['population']) if pd.notna(row['population']) else random.choice([50, 75]),
            "fishLength": noise(row['fish_length'], 0.05),
            "fishWeight": noise(row['fish_weight'], 0.10),
            "source": "simulated"
        })

    random.shuffle(records)
    return records

# ---------------------------------------------------------------------------
# 3. WHAT-IF SCENARIO TEMPLATES
# ---------------------------------------------------------------------------
SCENARIOS = {
    "version": "1.0.0",
    "templates": [
        {
            "id": "scenario_feeding_increase",
            "name": "Increase Feeding by 20%",
            "description": "Simulate the effect of increasing daily feed ration by 20%. Expected ammonia rise and faster fish growth.",
            "adjustments": {
                "feedingRatePercentChange": 20,
                "aerationHoursChange": 0,
                "stockDensityPercentChange": 0
            },
            "projectedEffects": {
                "ammonia": {"direction": "increase", "magnitudePercent": 25, "rationale": "More feed = more waste = higher ammonia"},
                "dissolvedOxygen": {"direction": "decrease", "magnitudePercent": 10, "rationale": "Higher metabolism consumes more O2"},
                "fishWeight": {"direction": "increase", "magnitudePercent": 15, "rationale": "More nutrition supports faster growth"},
                "riskFlags": ["ammonia_high"]
            },
            "recommendedActions": [
                "Monitor ammonia every 2 hours for 24h",
                "Ensure biofilter is at max capacity",
                "Have emergency water exchange ready"
            ]
        },
        {
            "id": "scenario_aeration_off",
            "name": "Aeration System Failure",
            "description": "Simulate 6-hour aerator shutdown during warm afternoon.",
            "adjustments": {
                "feedingRatePercentChange": 0,
                "aerationHoursChange": -6,
                "stockDensityPercentChange": 0
            },
            "projectedEffects": {
                "dissolvedOxygen": {"direction": "decrease", "magnitudePercent": 40, "rationale": "No aeration + warm water holds less O2"},
                "temperature": {"direction": "increase", "magnitudePercent": 2, "rationale": "Reduced mixing allows surface warming"},
                "fishStress": {"direction": "increase", "magnitudePercent": 50, "rationale": "Low DO causes gasping and stress"},
                "riskFlags": ["do_critical", "temp_high"]
            },
            "recommendedActions": [
                "Stop feeding immediately",
                "Emergency paddle-wheel or spray aeration",
                "Shade pond surface if possible"
            ]
        },
        {
            "id": "scenario_high_density",
            "name": "Overstocking (+50% Fish Density)",
            "description": "Simulate adding 50% more fingerlings than recommended.",
            "adjustments": {
                "feedingRatePercentChange": 40,
                "aerationHoursChange": 2,
                "stockDensityPercentChange": 50
            },
            "projectedEffects": {
                "dissolvedOxygen": {"direction": "decrease", "magnitudePercent": 25, "rationale": "More fish = higher oxygen demand"},
                "ammonia": {"direction": "increase", "magnitudePercent": 35, "rationale": "More biomass = more waste"},
                "turbidity": {"direction": "increase", "magnitudePercent": 15, "rationale": "Increased bottom disturbance"},
                "fishWeight": {"direction": "decrease", "magnitudePercent": 10, "rationale": "Competition reduces individual growth"},
                "riskFlags": ["do_low", "ammonia_high"]
            },
            "recommendedActions": [
                "Upgrade aeration before adding fish",
                "Increase biofilter surface area",
                "Plan partial harvest at 60% target weight"
            ]
        },
        {
            "id": "scenario_cold_shock",
            "name": "Sudden Cold Snap",
            "description": "Simulate overnight temperature drop of 8°C due to weather front.",
            "adjustments": {
                "feedingRatePercentChange": -30,
                "aerationHoursChange": 0,
                "stockDensityPercentChange": 0,
                "temperatureOffsetCelsius": -8
            },
            "projectedEffects": {
                "temperature": {"direction": "decrease", "magnitudePercent": 25, "rationale": "Cold weather front"},
                "dissolvedOxygen": {"direction": "increase", "magnitudePercent": 15, "rationale": "Cold water holds more O2"},
                "fishAppetite": {"direction": "decrease", "magnitudePercent": 50, "rationale": "Metabolism slows in cold water"},
                "riskFlags": ["temp_critical_low"]
            },
            "recommendedActions": [
                "Reduce feed to 50% immediately",
                "Cover pond with plastic sheeting if possible",
                "Do not handle fish until temperature stabilizes"
            ]
        },
        {
            "id": "scenario_algae_bloom",
            "name": "Algae Bloom Event",
            "description": "Simulate excessive algae growth causing daytime DO swings and night crashes.",
            "adjustments": {
                "feedingRatePercentChange": 0,
                "aerationHoursChange": 4,
                "stockDensityPercentChange": 0,
                "turbidityOffsetNTU": 40
            },
            "projectedEffects": {
                "turbidity": {"direction": "increase", "magnitudePercent": 60, "rationale": "Algae biomass clouds water"},
                "dissolvedOxygen": {"direction": "decrease", "magnitudePercent": 30, "rationale": "Nighttime respiration crashes DO"},
                "ph": {"direction": "increase", "magnitudePercent": 10, "rationale": "Daytime photosynthesis spikes pH"},
                "riskFlags": ["do_critical", "turbidity_critical", "ph_high"]
            },
            "recommendedActions": [
                "Add aeration during night hours",
                "Use barley straw or alum flocculation",
                "Reduce light exposure with shade nets"
            ]
        }
    ]
}

# ---------------------------------------------------------------------------
# MAIN
# ---------------------------------------------------------------------------
def main():
    print("=" * 60)
    print("AquaTwin Trainer — Training Asset Generator")
    print("=" * 60)

    # --- 1. Thresholds ---
    thresholds_path = os.path.join(OUTPUT_DIR, 'fish_health_thresholds.json')
    with open(thresholds_path, 'w', encoding='utf-8') as f:
        json.dump(THRESHOLDS, f, indent=2)
    print(f"\n[OK] Threshold rules: {thresholds_path}")

    # --- 2. Firebase Seed ---
    print(f"\nLoading cleaned data from {INPUT_CSV} ...")
    df = pd.read_csv(INPUT_CSV, parse_dates=['timestamp'])
    print(f"Loaded {len(df):,} rows.")

    seed_data = generate_firebase_seed(df, n_real=500, n_sim=500)
    seed_path = os.path.join(OUTPUT_DIR, 'firebase_seed_data.json')
    with open(seed_path, 'w', encoding='utf-8') as f:
        json.dump(seed_data, f, indent=2)
    print(f"[OK] Firebase seed data: {seed_path}  ({len(seed_data)} records)")

    # Also export as CSV for easy inspection
    seed_csv_path = os.path.join(OUTPUT_DIR, 'firebase_seed_data.csv')
    pd.DataFrame(seed_data).to_csv(seed_csv_path, index=False)
    print(f"[OK] Firebase seed CSV: {seed_csv_path}")

    # --- 3. Scenario Templates ---
    scenarios_path = os.path.join(OUTPUT_DIR, 'what_if_scenario_templates.json')
    with open(scenarios_path, 'w', encoding='utf-8') as f:
        json.dump(SCENARIOS, f, indent=2)
    print(f"[OK] Scenario templates: {scenarios_path}")

    print("\nDone.")


if __name__ == '__main__':
    main()
