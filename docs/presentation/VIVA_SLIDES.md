# AquaTwin — Final Viva Presentation (10 Slides)

> One slide per section. Speaker notes in *italic* are what to SAY, not what to show.
> Presenter column shows which member owns each slide — each member presents their own interval.

---

## Slide 1 — Title

**AquaTwin — Smart Aquaculture Monitoring & Digital Twin**

*A Multi-Module IoT and Machine-Learning Framework for Aquaculture Decision Support*

- Team: **Vithusan J** · **Nithusan** · **Sathurshan V**
- Faculty of Computing — Final Year Research Project — 2026
- Stack line: `ESP32 · ThingSpeak · MQTT · Redis · Node.js · Python ML · MongoDB · Socket.IO · Gemini · React Native/Expo · Railway · Vercel`

**Visual:** AquaTwin logo (the split droplet), a thin animated pipeline strip along the bottom: `ESP32 → Validation → Virtual DO → Mobile Twin`.

*Speaker (Vithusan): "AquaTwin turns a 200-rupee sensor node into a digital twin of an aquaculture pond. Three members, three intervals — data production, data quality, and the twin itself. I'll walk you through the edge, then Nithusan takes the quality gateway, and Sathurshan presents the twin and intelligence."*

---

## Slide 2 — Problem & Research Gap

**The problem:** Pond farmers lose stock to water-quality events they cannot see — hypoxia kills within hours, but DO probes cost $200–500 and need monthly calibration.

**What existing systems miss (the gap):**

| Existing approach | What it lacks |
|---|---|
| Cloud dashboards (ThingSpeak etc.) | Trust data blindly — no validation layer |
| Single-parameter alerts | No species-awareness, no biological reasoning |
| Academic WSN papers | Lab prototypes, no production pipeline, no fallback on sensor faults |
| Physical DO sensors | Expensive, high-maintenance — the cost barrier |

**Our answer:** A three-stage trusted pipeline — clean data at the edge, verify it through a 10-gate quality gateway, then mirror the pond in a mobile digital twin that predicts, simulates and advises.

*Speaker (Vithusan): "The gap we attack is trust. Dashboards exist; a farmer's dashboard that lies about a dead sensor is worse than no dashboard. And nobody puts a DO probe in a small pond — so we built a virtual one."*

---

## Slide 3 — System Architecture — The Three-Interval Pipeline

**One flow, three owners — each stage is decoupled and independently defensible:**

```
  INTERVAL 1 — PRODUCE            INTERVAL 2 — VERIFY               INTERVAL 3 — TWIN
  Vithusan J                      Nithusan                          Sathurshan V
  ┌──────────────────────────┐    ┌──────────────────────────┐      ┌──────────────────────────┐
  │ ESP32 + pH probe + DS18B20│   │ Aquavolt gateway (Node)   │     │ aqua-twin-BE (Express/TS) │
  │ median-of-5 · fault gates │──▶│ 10-gate validator         │ ──▶ │ MongoDB + Socket.IO       │
  │ 20 s cadence              │   │ accept / flag / reject    │     │ scenario · behavior · WQ  │
  └───┬────────────────┬─────┘    │ + Gate 10 ML realism      │     │ Gemini advisor            │
      │                │          │ + sensor-health FSM       │     │ readiness composite       │
      ▼                ▼          └────────────┬─────────────┘      └────────────┬─────────────┘
  ThingSpeak       Upstash Redis               │                                 │
  (MQTT archive)   (REST queue, ~1 s)          ▼                                 ▼
                                        validated reading              Expo mobile app (9 screens)
                                                                        Dashboard · Sim Lab · Scenario
                                                                        Advisor · Readiness · Trends
```

**Why two transports?** ThingSpeak = durable archive (51,841 real readings); Upstash Redis = low-latency live path. If one dies, the other still delivers.

*Speaker (Vithusan): "Notice the seam between intervals — readings cross as structured JSON with a verdict, a quality tag, and a predicted DO. That's the contract that lets three people own three layers without stepping on each other."*

---

## Slide 4 — Interval 1 · Vithusan J — The Hardware Edge

**"Sense, clean at source, publish — then simulate the species."**

| Component | What it does |
|---|---|
| **ESP32 firmware** | Median-of-5 pH sampling (insertion sort, 10 ms spacing) kills ADC spikes before they travel |
| **DS18B20 fault handling** | −127 °C / 85 °C signatures detected, retried once, then emitted AS faults — never as water temperature |
| **On-device gates** | pH outside [0,14] and sensor faults are refused before publishing |
| **Dual transport** | ThingSpeak MQTT (archive) + Upstash Redis REST `pond:readings` (~1 s live), 20 s cadence |
| **Virtual DO sensor** | `predict.py` — trained RF regressor maps pH+temp → DO% (5 engineered features); tropical fallback above 20 °C because the RAS training data was cold-water biased |
| **Species simulation** | `classifyBehavior` + `AdvancedTank` — real readings → per-species behavior states (Healthy / Mild Stress / Critical), animated tank at species-specific depth |
| **Mud-crab data** | Sourced 6,705 real crustacean rows: PANGAEA 971247 + Zenodo Indonesia (2,153) + Bangladesh (4,552) |

**Visual:** firmware flow diagram + a phone screenshot of the AquaTank with a mud crab.

*Speaker (Vithusan): "Defense in depth starts at the probe — the same fault codes my firmware emits are the ones gate 2 recognizes downstream. And the tank isn't decoration: position, speed and color all come from live classified state, not a canned animation."*

---

## Slide 5 — Interval 2 · Nithusan — The Quality Gateway

**"Decide whether a reading is real — and whether the sensor is still trustworthy."**

**The 10-gate pipeline (three-verdict taxonomy — suspicious data is flagged, never silently hidden):**

- **Gates 1–6 (hard reject):** schema → fault codes → physical range → freshness (<120 s) → spike vs rolling median → stuck sensor (×10 identical)
- **Gates 7–9 (soft flag):** plausibility band → **night-pH check** (pH > 8.3 at night is biologically implausible — no photosynthesis) → **pH–temp divergence** (ΔpH > 0.4 with Δtemp < 0.1 °C)
- **Gate 10 (ML realism):** per-station Random Forest classifier → probability score → accept / flag / reject

**Gate 10 results (held-out 20% test set — real numbers):**

| Station | Species | Samples | Accuracy | F1 |
|---|---|---|---|---|
| 1 | Murrel | 54,763 | **95.4%** | 0.95 |
| 2 | Catla | 57,473 | **95.6%** | 0.96 |
| 3 | Multispecies | 73,823 | **97.4%** | 0.97 |
| 4 | Mud Crab | 35,045 | **98.4%** | 0.98 |

**Sensor-health FSM:** `ok → degraded → offline` — rolling-20 verdict window, ≥30% reject ratio = degraded, 8 consecutive rejects or >5 min stale = offline. **Feeds 20% of the farm-readiness score.**

*Speaker (Nithusan): "Two layers: rules catch the impossible; the classifier catches the implausible that passes rules. And my health state is what stops a dead probe hiding behind simulated data — it travels all the way into Sathurshan's readiness score."*

---

## Slide 6 — Interval 3 · Sathurshan V — The Digital Twin

**"Store, predict, advise, present — the product lives on the phone."**

**Backend — `aqua-twin-BE` (~40 modules):** Express + TypeScript + MongoDB + Socket.IO. Every accepted reading is persisted AND broadcast to `farm:{id}` rooms — `sensor:update`, `sensor:health`, `readiness:update`.

**Three prediction surfaces (Python bridge, 30 s timeout, graceful fallback):**

| Endpoint | Model | Output |
|---|---|---|
| `/predict/water-quality` | Water-quality RF | Next-state params + risk level + anomalies |
| `/predict/fish-behavior` | Behavior model | Stress index, feeding response, FCR, feeding window |
| `/scenario/predict` | Scenario predictor | Adjustment cascade → predicted state + projected effects + recommendation |

**Station forecasters:** per-station RF (200 trees, multi-output) + LSTM (sequence 6 = 2 h at 20-min cadence, 128→64 units) on 26 engineered features — lag/roll/trend/interaction/temporal.

**Readiness composite:** `0.40·waterQuality + 0.20·sensorHealth + 0.15·connectivity + 0.15·configuration + 0.10·stability` — species-aware continuous scoring, actionable checklist.

**Mobile app (Expo, 9 screens):** Dashboard with live AquaTank → Simulation Lab (5 sliders → instant tank + model deltas) → Scenario → Gemini Advisor → Readiness → Progress → Profile → Auth → Result.

*Speaker (Sathurshan): "Every model call degrades gracefully — artifact → heuristic → mock. The farmer never sees a dead-end screen. And readiness isn't a score for its own sake — sensorHealth is literally Nithusan's FSM output, so a dead probe lowers the farm's deployment score."*

---

## Slide 7 — Models & Data — What Was Trained on What

**Model inventory (who trained / who consumes):**

| Model | Trainer | Consumer | Verified result |
|---|---|---|---|
| Virtual DO regressor | Vithusan | Gateway per reading | RF **R² = 0.575**, MAE 1.71 (cold-water RAS data → why the tropical fallback exists) |
| Realism classifiers ×4 | Nithusan | Gateway Gate 10 | **95.4–98.4% accuracy** on held-out test |
| Station forecasters (RF+LSTM) | Sathurshan | `/predict/*`, `/scenario/*` | 6 next-state params; MAE/R² per target — temporal test split |
| Tropical DO models ×10 | Vithusan + Sathurshan | predict.py | Joint retrain after validation stats exposed cold-water bias |

**Datasets:**

| Dataset | Rows | Used for |
|---|---|---|
| Guntur Pond Telemetry (Pondsdata unified v2) | **92,691** | Station forecasters + realism positives |
| Crustacean ponds (Bangladesh + Indonesia) | **6,705** | Station-4 mud-crab frame (→ 15,000-row temporal frame) |
| ThingSpeak live archive | **51,841** | Live ingestion + history — real deployments |
| RAS production cycles ×4 | 476 | Virtual DO regressor |
| PANGAEA 971247 (Scylla serrata) | experimental | Mud-crab band validation |

*Speaker (Nithusan): "Being honest about the numbers: the realism classifiers report held-out generated+real test accuracy. The DO regressor is R²=0.575 — a modest model, which is exactly why runtime switches to a physics fallback in tropical range instead of trusting out-of-distribution output."*

---

## Slide 8 — The Live Journey of One Reading (Demo)

**Follow a single reading through the whole system — this is the live demo:**

1. **ESP32** samples pH×5 → median → calibrates `pH = −5.70·V + 21.34` → reads DS18B20 → publishes to both transports (20 s)
2. **Gateway** polls Redis/ThingSpeak → runs **gates 1–9** → accepted → **Gate 10** scores realism
3. **predict.py** attaches virtual DO% → verdict + DO + health synced to backend
4. **aqua-twin-BE** persists to MongoDB → Socket.IO broadcasts `sensor:update` + `sensor:health` to `farm:{id}` room
5. **Mobile app** updates live: AquaTank creatures reposition by behavior state, charts extend, readiness recalculates (throttled 5 min), Gemini can advise on the live state

**Fault path demo:** unplug the DS18B20 → −127 °C signature → gate 2 reject → health ticks down → sim fallback marked `synthetic` → `sensor:health` flips degraded on the app. **Nothing pretends to be real.**

**Visual:** screenshot strip — dashboard live card, health badge flipping, Sim Lab screen.

*Speaker (Sathurshan): "The demo shows both paths — the happy path and the fault path — because honesty about data is the product. Watch the EST badge appear when the probe is unplugged; the app never pretends."*

---

## Slide 9 — Results, Limitations & Future Work

**What works (verified):**
- End-to-end live pipeline: edge → validation → MongoDB → socket → mobile, with <5 s app freshness on the Redis path
- Gate 10 realism classifiers: 95.4–98.4% accuracy across four stations
- Graceful degradation everywhere: model → heuristic → mock; socket works without Redis adapter; sim fallback keeps pipeline alive and tagged
- Deployment: backend on Railway (Docker, models baked in), marketing site on Vercel, Expo app + web bundle

**Honest limitations:**
- Virtual DO is a proxy — R² 0.575 on cold-water data; tropical fallback is physics-based, not learned. A real DO probe would out-perform it.
- Station forecaster metrics vary per target — nitrate/DO predict better than pH/turbidity; station-4 frame is real-anchored but temporally generated (no public crab time-series exists).
- Station3 multispecies is a legacy/composite model — product scope now presents three species (Murrel, Catla, Mud Crab).
- Species mismatch: pond species is configured, not auto-detected.

**Future work:** physical DO probe integration · temporal retrain on longer live telemetry · multi-pond deployments · farmer-facing alert channels (SMS/WhatsApp) · on-device ML at the edge.

*Speaker (Sathurshan): "We're candid about limits because the architecture anticipates them — the tropical fallback exists because we measured the bias, not because we guessed."*

---

## Slide 10 — Conclusion & Team

**AquaTwin — a trusted, mobile-first digital twin for tropical aquaculture.**

- **Interval 1 · Vithusan J:** The trustworthy edge — median-filtered sensing, fault-aware temperature, dual transport, virtual DO, species simulation, mud-crab dataset.
- **Interval 2 · Nithusan:** The quality firewall — 10 gates, three-verdict taxonomy, Gate 10 realism (95–98%), sensor-health FSM that scores the farm.
- **Interval 3 · Sathurshan V:** The digital twin — MongoDB + Socket.IO backend, three prediction surfaces, Gemini advisor, readiness composite, 9-screen mobile product.

**The thesis:** A digital twin is only as good as the data it trusts — so we built the trust layer first.

**Demo artifacts live:** GitHub repo · Railway backend · Vercel site · Expo app.

*Speaker (all three):* Open for questions — each member answers their own interval.

---

## Appendix — Quick defense answers (keep ready, don't present)

- **"Why two transports?"** Archive durability (ThingSpeak REST history) vs live latency (Redis ~1 s). Deliberate redundancy.
- **"Why flag instead of reject?"** Soft gates encode biology, not certainty — a real ammonia spike event must reach the farmer tagged, not vanish.
- **"Gate 10 trained on what?"** Real station slices + generated diurnal positives vs generated fault negatives mirroring the rule taxonomy — it learns the distribution rules approximate.
- **"What happens if the model file is missing?"** Gate is skipped (score null) — never blocks the pipeline. Same philosophy: predictors fall back to heuristics, routes fall back to mocks.
- **"Is the sim data dishonest?"** Never — every synthetic reading is tagged `simulated:true`/`source:'virtual_sensor'`, counted separately, and shown as EST in UI. The health FSM knows the difference.
