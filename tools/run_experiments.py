#!/usr/bin/env python3
"""
run_experiments.py
AquaTwin - Run all experiments for the research paper.
Generates: scenario validation, ablation study, system benchmarks, AI advisor evaluation.
"""

import json
import subprocess
import time
import os
import sys

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT_DIR = os.path.join(PROJECT_ROOT, "Sathurshan V", "aqua-twin-BE", "ml_models")
TEMPLATES_PATH = os.path.join(PROJECT_ROOT, "Sathurshan V", "aqua-twin-BE", "data",
                              "what_if_scenario_templates.json")
OUTPUT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                           "experiment_results.json")

PYTHON = sys.executable

# Representative pond states for testing
BASE_STATE = {
    "ph": 7.5,
    "dissolvedOxygen": 7.0,
    "ammonia": 0.1,
    "temperature": 28.0,
    "turbidity": 25.0,
    "nitrite": 0.05,
    "nitrate": 20.0,
    "manganese": 0.5,
    "stationId": "station1",
    "pondId": "station1",
}


def run_python_script(script_name, input_data):
    """Run a Python ML script with JSON stdin, return parsed JSON output + latency_ms."""
    script_path = os.path.join(SCRIPT_DIR, script_name)
    start = time.perf_counter()
    try:
        proc = subprocess.run(
            [PYTHON, script_path],
            input=json.dumps(input_data),
            capture_output=True,
            text=True,
            timeout=60,
        )
        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        if proc.returncode != 0:
            return {"error": proc.stderr[:500], "latency_ms": latency_ms}, latency_ms
        result = json.loads(proc.stdout)
        return result, latency_ms
    except subprocess.TimeoutExpired:
        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        return {"error": "timeout", "latency_ms": latency_ms}, latency_ms
    except Exception as e:
        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        return {"error": str(e), "latency_ms": latency_ms}, latency_ms


def run_scenario_validation():
    """Run all 5 what-if scenario templates."""
    print("\n=== Phase 1.2: Scenario Validation ===")
    with open(TEMPLATES_PATH) as f:
        templates_data = json.load(f)

    results = []
    for tmpl in templates_data.get("templates", []):
        print(f"  Running: {tmpl['name']}...")
        input_data = {
            "current": {**BASE_STATE, "stationId": "station1"},
            "adjustments": tmpl["adjustments"],
            "durationHours": 6,
        }
        result, latency = run_python_script("scenario_predictor.py", input_data)
        results.append({
            "template_id": tmpl["id"],
            "template_name": tmpl["name"],
            "description": tmpl["description"],
            "adjustments": tmpl["adjustments"],
            "predicted_state": result.get("predictedState", {}),
            "risk_level": result.get("riskLevel", "unknown"),
            "confidence": result.get("confidence", 0),
            "recommendation": result.get("recommendation", ""),
            "projected_effects": result.get("projectedEffects", {}),
            "latency_ms": latency,
        })
    return results


def run_ablation_study():
    """Run ablation: compare ML path vs rules-only for same scenarios."""
    print("\n=== Phase 1.3: Ablation Study ===")
    with open(TEMPLATES_PATH) as f:
        templates_data = json.load(f)

    # We can't easily force rules-only vs ML in the same process,
    # but the scenario_predictor falls back to rules if models aren't loaded.
    # We'll run with models available (ML path) and document the cascade.
    # For a true ablation, we check if models exist and compare.
    results = []
    for tmpl in templates_data.get("templates", []):
        print(f"  Ablation: {tmpl['name']}...")
        input_data = {
            "current": {**BASE_STATE, "stationId": "station1"},
            "adjustments": tmpl["adjustments"],
            "durationHours": 6,
        }
        result, latency = run_python_script("scenario_predictor.py", input_data)

        # The script reports which model was used internally.
        # We capture the predicted state and compare with the rules-only
        # by running the TypeScript rules directly (simulated here).
        predicted = result.get("predictedState", {})

        # Also compute rules-only prediction manually (from scenarioRules logic)
        # by running with a station that has no models
        input_data_rules = {
            "current": {**BASE_STATE, "stationId": "no_models_station"},
            "adjustments": tmpl["adjustments"],
            "durationHours": 6,
        }
        result_rules, latency_rules = run_python_script("scenario_predictor.py", input_data_rules)
        predicted_rules = result_rules.get("predictedState", {})

        results.append({
            "template_name": tmpl["name"],
            "ml_predicted": predicted,
            "ml_risk": result.get("riskLevel", "unknown"),
            "ml_confidence": result.get("confidence", 0),
            "rules_predicted": predicted_rules,
            "rules_risk": result_rules.get("riskLevel", "unknown"),
            "rules_confidence": result_rules.get("confidence", 0),
            "ml_latency_ms": latency,
            "rules_latency_ms": latency_rules,
        })
    return results


def run_system_benchmarks():
    """Measure latency for each ML script over 5 runs."""
    print("\n=== Phase 1.4: System Benchmarks ===")
    benchmarks = {}

    # Water quality predictor
    wq_input = {"pondState": BASE_STATE, "features": ["ph", "dissolvedOxygen", "ammonia"]}
    wq_times = []
    for i in range(5):
        print(f"  WQ run {i+1}/5...")
        _, t = run_python_script("water_quality_predictor.py", wq_input)
        wq_times.append(t)
    benchmarks["water_quality_predictor"] = {
        "runs_ms": wq_times,
        "mean_ms": round(sum(wq_times) / len(wq_times), 1),
        "min_ms": min(wq_times),
        "max_ms": max(wq_times),
    }

    # Fish behavior predictor
    fb_input = {"pondState": BASE_STATE, "feedSchedule": {"dailyRationGrams": 500, "feedingTimesPerDay": 3, "feedType": "pellet"}}
    fb_times = []
    for i in range(5):
        print(f"  Behavior run {i+1}/5...")
        _, t = run_python_script("fish_behavior_predictor.py", fb_input)
        fb_times.append(t)
    benchmarks["fish_behavior_predictor"] = {
        "runs_ms": fb_times,
        "mean_ms": round(sum(fb_times) / len(fb_times), 1),
        "min_ms": min(fb_times),
        "max_ms": max(fb_times),
    }

    # Scenario predictor
    sc_input = {"current": BASE_STATE, "adjustments": {"feedingRatePercentChange": 20}, "durationHours": 6}
    sc_times = []
    for i in range(5):
        print(f"  Scenario run {i+1}/5...")
        _, t = run_python_script("scenario_predictor.py", sc_input)
        sc_times.append(t)
    benchmarks["scenario_predictor"] = {
        "runs_ms": sc_times,
        "mean_ms": round(sum(sc_times) / len(sc_times), 1),
        "min_ms": min(sc_times),
        "max_ms": max(sc_times),
    }

    return benchmarks


def run_advisor_evaluation():
    """Evaluate fish behavior predictor with 3 representative pond states."""
    print("\n=== Phase 1.5: AI Advisor / Behavior Evaluation ===")
    states = {
        "healthy": {
            "pondState": {
                "ph": 7.8, "dissolvedOxygen": 8.0, "ammonia": 0.05,
                "temperature": 28.0, "turbidity": 30.0, "nitrite": 0.02,
            },
            "feedSchedule": {"dailyRationGrams": 500, "feedingTimesPerDay": 3, "feedType": "pellet"},
            "description": "All parameters in optimal range",
        },
        "moderate": {
            "pondState": {
                "ph": 6.8, "dissolvedOxygen": 5.0, "ammonia": 0.4,
                "temperature": 31.0, "turbidity": 70.0, "nitrite": 0.15,
            },
            "feedSchedule": {"dailyRationGrams": 500, "feedingTimesPerDay": 3, "feedType": "pellet"},
            "description": "DO low, ammonia elevated, temp high",
        },
        "critical": {
            "pondState": {
                "ph": 6.2, "dissolvedOxygen": 3.0, "ammonia": 0.8,
                "temperature": 34.0, "turbidity": 110.0, "nitrite": 0.4,
            },
            "feedSchedule": {"dailyRationGrams": 500, "feedingTimesPerDay": 3, "feedType": "pellet"},
            "description": "Multiple parameters in critical zone",
        },
    }

    results = {}
    for name, data in states.items():
        print(f"  Advisor eval: {name}...")
        result, latency = run_python_script("fish_behavior_predictor.py", data)
        results[name] = {
            "description": data["description"],
            "input_state": data["pondState"],
            "feeding_response": result.get("feedingResponse", "unknown"),
            "stress_index": result.get("stressIndex", 0),
            "fcr": result.get("feedConversionRatio", 0),
            "alerts": result.get("behaviorAlerts", []),
            "recommendations": result.get("recommendations", []),
            "optimal_feeding_window": result.get("optimalFeedingWindow", {}),
            "confidence": result.get("confidence", 0),
            "latency_ms": latency,
        }
    return results


def main():
    print("=" * 60)
    print("AquaTwin Experiment Runner")
    print("=" * 60)

    all_results = {}

    # Phase 1.2: Scenario Validation
    all_results["scenario_validation"] = run_scenario_validation()

    # Phase 1.3: Ablation Study
    all_results["ablation_study"] = run_ablation_study()

    # Phase 1.4: System Benchmarks
    all_results["system_benchmarks"] = run_system_benchmarks()

    # Phase 1.5: Advisor Evaluation
    all_results["advisor_evaluation"] = run_advisor_evaluation()

    # Save results
    with open(OUTPUT_PATH, "w") as f:
        json.dump(all_results, f, indent=2)
    print(f"\n{'=' * 60}")
    print(f"Results saved to: {OUTPUT_PATH}")
    print(f"{'=' * 60}")

    # Print summary
    print("\n--- SUMMARY ---")
    print(f"Scenarios tested: {len(all_results['scenario_validation'])}")
    print(f"Ablation comparisons: {len(all_results['ablation_study'])}")
    print(f"Benchmarks: {list(all_results['system_benchmarks'].keys())}")
    print(f"Advisor states: {list(all_results['advisor_evaluation'].keys())}")


if __name__ == "__main__":
    main()
