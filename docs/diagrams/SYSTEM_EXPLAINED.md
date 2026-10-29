# AquaTwin — Complete System Architecture, Explained

Companion to `system_complete.png`. The diagram shows the whole pipeline on one
canvas; this document explains every lane, the numbered flow, the data
contracts between services, and the failure modes the design anticipates.

---

## 1. The five lanes

### Lane 1 — INTERVAL 1 · Edge (Vithusan)

**ESP32 firmware** (`Aquavolt/firmware/` or onboard source) reads a pH probe on
an analog pin and a DS18B20 on a 1-wire bus every 20 seconds.

- **median-of-5 pH**: five ADC samples are sorted and the middle value kept —
  a single noise spike can never reach pH output.
- **Fault signatures**: the DS18B20 returns `-127 °C` (probe disconnected) and
  `85 °C` (power-on reset) as literal values; firmware flags them before
  publish instead of letting them look like real temperatures.
- **Calibration**: `V_true = 2·(ADC/4095·3.3)` then `pH = −5.70·V_true + 21.34`
  — derived from two-point buffer calibration.
- **On-device gates**: pH outside `[0,14]` is refused at the source. The
  pipeline trusts the edge only up to physically possible values.

**simSensor fallback** — when the hardware is unavailable, a gateway-side
generator produces tagged readings (`simulated: true`). They go through the
*same* validator — simulation is never silent and never bypasses QA.

**Virtual DO** (`predict.py`) — Vithusan's model but it runs *at the gateway*.
A small Random Forest regressor over `(T, pH, T², pH², T×pH)` predicts DO%
saturation (trained on 476 cold-water RAS rows). Above 20 °C it hands off to
the tropical fallback `85 − |pH−7|·5`, because the trained band is
out-of-distribution for tropical ponds — the honest-boundary design.

### Lane 2 — Transports (deliberate redundancy)

Two independent paths carry every reading:

| Path | Role | Latency |
|------|------|---------|
| **Upstash Redis** `RPUSH pond:readings` | live path — what drives the UI | ~1 s |
| **ThingSpeak MQTT** channel `3497183` | durable archive + backup consumer | 20 s poll |

If one service dies the other still delivers. ThingSpeak is **not** training
data — it is live ingestion history (51,841 readings archived).

### Lane 3 — INTERVAL 2 · Quality Gateway (Nithusan, `aquavolt-backend`)

**Dual consumers** BRPOP the Redis queue and poll ThingSpeak REST — the same
schema enters both paths so downstream logic is transport-agnostic.

**validateReading.js — nine gates, two tiers:**

| Tier | Gates | Failure action |
|------|-------|----------------|
| 1–6 hard | schema · fault sigs · range · freshness <120 s · spike · stuck | reject |
| 7–9 soft | plausibility · night-pH · source divergence | flag (kept, marked) |

Verdicts are **accept / flag / reject** — flagged readings stay visible with a
quality marker; "flagged ≠ hidden" is a deliberate UX/data-integrity choice.

**Gate 10 — ML realism** (`realism_checker.py`): after the nine rule gates, a
per-station Random Forest scores whether the reading's *pattern* is plausible
(station1–4, 95.4–98.4 % held-out accuracy). Score below `REALISM_REJECT_SCORE`
→ reject; below `REALISM_FLAG_SCORE` → flag.

**Sensor-health FSM**: `ok → degraded → offline` driven by a rolling-20 reject
ratio ≥30 %, 8 consecutive rejects, or 5 min stale. The state machine is what
turns individual verdicts into a health narrative.

**syncToAquaTwin.js** POSTs `/ingest` + `/ingest/health` — the only contract
between the two services. What crosses: reading + verdict + realism score +
virtual DO + health state.

### Lane 4 — INTERVAL 3 · Digital Twin Core (Sathurshan, `aqua-twin-be`)

- **Express API** (~40 modules): auth, ponds, predict, scenario, readiness.
- **MongoDB Atlas** — the real-mode source of truth.
- **Socket.IO + Redis adapter** — broadcasts into `farm:{id}` rooms:
  `sensor:update`, `sensor:health`, `readiness:update`.
- **Python bridge** — predictors are spawned child processes, so Python ML and
  TypeScript API ship in one Railway service.
- **Priority chain** (`scenario_predictor.py`):
  `tropical-RF → station-LSTM → station-RF → physics rules`
  with honest confidence 0.85 / 0.88 / 0.82 / rules-fallback.
- **Readiness composite**:
  `0.40·WQ + 0.20·sensorHealth + 0.15·connectivity + 0.15·config + 0.10·stability`.
- **Gemini advisor** converts structured results into ordered action plans —
  verdict, why, 0–2 h actions, 24 h plan, monitoring checklist.

### Lane 5 — Clients (mobile-first)

- **Expo mobile — 9 screens**: Dashboard with `AquaTank` (`classifyBehavior`
  maps DO%/T/pH → Healthy/mild/critical posture per species), Simulation Lab
  (5 sliders), Scenario, Advisor, Readiness, Progress, Profile, Auth, Result.
- **aqua-twin-web** — the same screens as a static Expo web bundle.
- **Aquavolt dashboard** (Next.js) — live feed, gate verdicts, health FSM,
  validation stats: the monitoring view.
- **Marketing site** (Vercel) — research pages, datasets, thesis + checklist
  downloads.

---

## 2. One reading's journey (the numbered flow)

| # | Step | What happens |
|---|------|--------------|
| 1 | ESP32 → ThingSpeak | median pH + fault-checked temp published over MQTT |
| 2 | ESP32 → Upstash | same reading RPUSHed — the ~1 s live path |
| 3 | Transports → gateway | BRPOP + REST poll converge on one schema |
| 4 | Gates 1–9 → Gate 10 | rule verdicts first, then the per-station realism RF scores it |
| 5 | Model attach | `predict.py` adds virtual DO% (tropical fallback >20 °C) |
| 6 | Sync contract | reading + verdict + realism + DO + health → `POST /ingest` |
| 7 | Persist + broadcast | MongoDB write; Socket.IO fan-out to `farm:{id}` |
| 8 | Live render | mobile re-runs `classifyBehavior`, moves the tank, extends charts |
| 9 | Intelligence | spawned predictors answer scenario/WQ/behavior queries |
| 10 | Advisory | Gemini turns results into ordered actions |

Total latency on the live path: **~2–4 s** probe-to-phone.

---

## 3. Failure modes the diagram encodes

| Failure | Containment |
|---------|-------------|
| pH probe noise spike | median-of-5 at the edge |
| DS18B20 disconnect | −127/85 °C fault gates 1–2 |
| Physically impossible value | on-device range refusal + gateway range gate |
| One transport dies | the other still delivers (dual consumers) |
| Subtle sensor drift | Gate 10 realism RF catches pattern anomalies rules miss |
| Hardware fully offline | `simSensor` tagged fallback → FSM `offline` |
| Cold-water model in tropics | virtual-DO tropical fallback |
| LSTM can't load old `.h5` | `compile=False` + station-RF → rules chain |
| Big RF OOMs the container | LSTM-first load order |

---

## 4. Datasets → models (bottom strip)

| Dataset | Size | Trains |
|---------|------|--------|
| PondData Guntur | 74,759 + 18,102 → 92,691 | station1–3 forecasters + realism positives |
| Mud crab sources | 6,705 real → 15,000 frame | station4 + realism4 (mud crab) |
| RAS cycles 2–5 | 476 rows, 5–20 °C | virtual DO regressor |
| Rule-engine synthetic | 1,000 × 10 species | tropical scenario RFs (mudcrab = real pool) |
| Generated negatives | fault taxonomy | realism classifier negatives |
| ThingSpeak archive | 51,841 | live history only — **not** training data |

Models live on two Railway volumes: `/app/models` (aquavolt — realism ×4 +
virtual_do) and `/app/ml_models/artifacts` (aqua-twin-be — 46 files).

---

*Generated by `tools/gen_system_diagram.py` — rerun to regenerate the PNG.*
