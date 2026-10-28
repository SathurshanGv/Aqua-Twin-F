"""
ThingSpeak historical data seeder for channel 3497183 (Aqua-volt).

Phase 1 (--generate): Generate 6 months of pH + temperature data (5-min
                      intervals, normal tropical pond) → CSV file.
Phase 2 (--upload):   Upload the CSV to ThingSpeak via bulk_update.
                      Saves progress so it can resume if interrupted.
"""

import argparse
import csv
import json
import math
import random
import sys
import time
import urllib.request
import urllib.error
from datetime import datetime, timedelta, timezone

# ---------- CONFIG ----------
CHANNEL_ID = "3497183"
WRITE_API_KEY = "JPQQZLPTLGBOBO08"
READ_API_KEY = "TN3F2TV6O9U0YC1K"

DAYS = 180              # ~6 months
INTERVAL_MIN = 5        # minutes between readings
BATCH_SIZE = 200        # updates per bulk_update call
DELAY_SEC = 16          # seconds between API calls (rate limit)

CSV_FILE = "thingspeak_6months.csv"
PROGRESS_FILE = "thingspeak_progress.json"

# Local timezone offset for timestamps (Sri Lanka = UTC+5:30)
TZ = timezone(timedelta(hours=5, minutes=30))
# ----------------------------


def generate_readings():
    """Generate realistic tropical-pond pH + temperature series."""
    random.seed(42)
    now = datetime.now(TZ).replace(microsecond=0, second=0)
    start = now - timedelta(days=DAYS)
    readings = []

    total = int(DAYS * 24 * 60 / INTERVAL_MIN)
    for i in range(total):
        t = start + timedelta(minutes=i * INTERVAL_MIN)
        day_frac = i * INTERVAL_MIN / 1440.0          # days since start
        hour = t.hour + t.minute / 60.0

        # ---- Temperature (°C) ----
        # Seasonal component: peaks ~month 2, dips ~month 5 (monsoon)
        seasonal = 28.5 + 2.0 * math.sin(2 * math.pi * (day_frac / DAYS) - 0.6)
        # Daily cycle: min ~05:30, max ~14:30, amplitude ~2.5°C
        daily = 2.5 * math.sin(2 * math.pi * (hour - 9.5) / 24.0)
        # Occasional cloudy/rainy day (cooler)
        rainy = -1.5 if random.random() < 0.02 else 0.0
        temp = seasonal + daily + rainy + random.uniform(-0.25, 0.25)
        temp = round(max(24.0, min(32.5, temp)), 2)

        # ---- pH ----
        # Daily cycle driven by photosynthesis:
        # lowest ~06:00 (~6.9-7.2), peak ~15:00 (~7.9-8.2)
        ph_base = 7.45 + 0.55 * math.sin(2 * math.pi * (hour - 8.0) / 24.0)
        # Warmer sunny days push afternoon pH slightly higher
        ph_temp_effect = 0.015 * (temp - 28.0)
        # Small multi-day drift
        ph_drift = 0.1 * math.sin(day_frac / 9.0)
        ph = ph_base + ph_temp_effect + ph_drift + random.uniform(-0.06, 0.06)
        ph = round(max(6.6, min(8.4, ph)), 2)

        readings.append({
            "created_at": t.strftime("%Y-%m-%d %H:%M:%S %z"),
            "field1": f"{ph:.2f}",
            "field2": f"{temp:.2f}",
        })

    return readings


def cmd_generate():
    print(f"Generating {DAYS} days of data @ {INTERVAL_MIN}-min intervals...")
    readings = generate_readings()
    print(f"Generated {len(readings)} readings")
    print(f"  From: {readings[0]['created_at']}")
    print(f"  To:   {readings[-1]['created_at']}")

    with open(CSV_FILE, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["created_at", "field1_pH", "field2_Temperature"])
        for r in readings:
            writer.writerow([r["created_at"], r["field1"], r["field2"]])

    print(f"\nSaved to {CSV_FILE}")

    # Quick stats
    phs = [float(r["field1"]) for r in readings]
    temps = [float(r["field2"]) for r in readings]
    print(f"\nStats:")
    print(f"  pH:   min={min(phs):.2f}  max={max(phs):.2f}  "
          f"avg={sum(phs)/len(phs):.2f}")
    print(f"  Temp: min={min(temps):.2f}  max={max(temps):.2f}  "
          f"avg={sum(temps)/len(temps):.2f}")


def load_csv():
    readings = []
    with open(CSV_FILE, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            readings.append({
                "created_at": row["created_at"],
                "field1": row["field1_pH"],
                "field2": row["field2_Temperature"],
            })
    return readings


def post_batch(updates, retries=3):
    """POST one bulk_update batch; returns True on success."""
    url = f"https://api.thingspeak.com/channels/{CHANNEL_ID}/bulk_update.json"
    payload = json.dumps({
        "write_api_key": WRITE_API_KEY,
        "updates": updates,
    }).encode()

    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url, data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = json.loads(resp.read().decode())
                return body.get("success", True)
        except urllib.error.HTTPError as e:
            detail = e.read().decode()[:200]
            wait = DELAY_SEC * (attempt + 1) * 2
            print(f"    HTTP {e.code}: {detail} — retrying in {wait}s")
            time.sleep(wait)
        except Exception as e:
            print(f"    Error: {e} — retrying in {DELAY_SEC}s")
            time.sleep(DELAY_SEC)
    return False


def cmd_upload():
    readings = load_csv()
    total = len(readings)
    print(f"Loaded {total} readings from {CSV_FILE}")

    # Load progress (resume support)
    start_idx = 0
    try:
        with open(PROGRESS_FILE) as f:
            start_idx = json.load(f).get("last_index", 0)
    except FileNotFoundError:
        pass

    if start_idx >= total:
        print("All readings already uploaded. Done.")
        return

    print(f"Resuming from index {start_idx}. "
          f"~{(total - start_idx + BATCH_SIZE - 1) // BATCH_SIZE} batches to go.\n")

    idx = start_idx
    while idx < total:
        batch = readings[idx:idx + BATCH_SIZE]
        if not post_batch(batch):
            print("Batch failed after retries. Progress saved — "
                  "re-run to resume.")
            return

        idx += len(batch)
        with open(PROGRESS_FILE, "w") as f:
            json.dump({"last_index": idx}, f)

        pct = idx * 100 / total
        print(f"  Uploaded {idx}/{total} ({pct:.1f}%) — "
              f"last: {batch[-1]['created_at']}")
        if idx < total:
            time.sleep(DELAY_SEC)

    print("\nDone! All historical data uploaded to ThingSpeak.")


def main():
    parser = argparse.ArgumentParser(description="ThingSpeak seeder")
    parser.add_argument("--generate", action="store_true",
                        help="Generate CSV with 6 months of data")
    parser.add_argument("--upload", action="store_true",
                        help="Upload CSV to ThingSpeak")
    args = parser.parse_args()

    if args.generate:
        cmd_generate()
    elif args.upload:
        cmd_upload()
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
