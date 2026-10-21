# Aqua Twin — Complete Project Documentation

**Integrated aquaculture monitoring platform** — real-time water quality sensing on ESP32 hardware, ML-based dissolved oxygen prediction, and a native mobile app for pond management.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Member Breakdown](#member-breakdown)
- [Part 1 — Sathurshan V: Aqua Twin Backend](#part-1--sathurshan-v-aqua-twin-backend)
- [Part 2 — Sathurshan V: Mobile App (aqua-twin-FE)](#part-2--sathurshan-v-mobile-app-aqua-twin-fe)
- [Part 3 — Vithusan J & Nithusan: Aquavolt](#part-3--vithusan-j--nithusan-aquavolt)
- [Integration Layer](#integration-layer)
- [Data Flow](#data-flow)
- [Verification Status](#verification-status)
- [Known Limitations & Pending Work](#known-limitations--pending-work)

---

## System Architecture

```
┌─────────────────────────────── HARDWARE ───────────────────────────────┐
│  ESP32 (firmware/esp32_aquavolt.ino)                                   │
│   ├─ PH-4502C pH probe → GPIO35 → median-of-5 reads                    │
│   └─ DS18B20 temp probe → GPIO4 → fault retry (-127/85)                │
│        firmware gates: pH∈[0,14] · temp sane · skip on fault            │
└──────────────┬─────────────────────────────────────────────────────────┘
               │
        ┌──────┴──────┐
        │             │
        ▼ MQTT:1883   ▼ HTTPS:443
   ThingSpeak      Upstash Redis
   channel 3497183 queue pond:readings
   (archive/hist)  (instant path ~1-2s)
        │             │
        │ poll        │ BRPOP
        │ 20s         ▼
        │    ┌───────────────────────────────┐
        └───►│ AQUAVOLT BACKEND :3001        │
             │  validateReading.js           │
             │   ├─ range / spike / stuck    │
             │   ├─ DS18B20 fault codes      │
             │   ├─ 3-tier verdict           │
             │   │   accept / flag / reject  │
             │   └─ health state machine     │
             │  predict.py → DO%             │
             │   ├─ RF model (virtual_do_*)  │
             │   └─ tropical fallback >20°C  │
             │  DO clamp 0–130%              │
             │  syncToAquaTwin.js            │
             └───────────────┬───────────────┘
                             │ POST /api/v1/ingest
                             │ POST /api/v1/ingest/health (60s)
                             ▼
             ┌───────────────────────────────┐
             │ AQUATWIN BACKEND :3002        │
             │  /ingest → zod schema         │
             │   └─ updatePondState()        │
             │       ├─ PondReading → MongoDB│
             │       ├─ emit pond:update     │
             │       └─ threshold→farm:alert │
             │  sensorHealthService          │
             │   └─ emit sensor:health       │
             │                               │
             │  Public REST (dev):           │
             │   /ponds/:id/public           │
             │   /history/public?days&limit  │
             │   /profile/public (speciesKey)│
             │   /sensor-health/public       │
             │   /scenario/predict           │
             │   /advisor/state/public       │
             │   /readiness · /training-…    │
             └─────┬──────────────┬──────────┘
                   │              │
              MongoDB          Socket.IO
                   │              │
                   └──────┬───────┘
                          ▼
             ┌───────────────────────────────┐
             │ MOBILE APP (aqua-twin-FE)     │
             │  Dashboard — live cards,      │
             │   AquaTank, species picker,   │
             │   AI status, health badge,    │
             │   farm alerts, trend charts   │
             │  Scenario / Advisor / Progress│
             │  / Readiness / Profile        │
             └───────────────────────────────┘
```

---

## Member Breakdown

| Member | Owns | Location |
|--------|------|----------|
| **Sathurshan V** | Aqua Twin backend + mobile app + datasets | `Sathurshan V/` |
| **Vithusan J** | Aquavolt backend + firmware (ESP32) | `Vithusan J & Nithusan/Aquavolt/backend`, `/firmware` |
| **Nithusan** | Aquavolt frontend + ML pipeline | `Vithusan J & Nithusan/Aquavolt/frontend`, notebooks + models at root |

*(Vithusan & Nithusan share the Aquavolt module — split shown by subsystem.)*

---

## Part 1 — Sathurshan V: Aqua Twin Backend

**`Sathurshan V/aqua-twin-BE/`** — TypeScript/Express + MongoDB, the persistence + intelligence hub.

### Routes (`src/routes/`)

| Route | Purpose |
|-------|---------|
| `ingestRoutes.ts` | `POST /api/v1/ingest` (readings) + `POST /ingest/health` (sensor health) |
| `pondRoutes.ts` | Pond state, history (`?days&limit` downsampled), profile, sensor-health — all `/public` variants |
| `scenarioRoutes.ts` | `POST /scenario/predict` — scenario engine |
| `advisorRoutes.ts` | Gemini advisor — `/advisor/state/public`, `/advisor/chat` |
| `chatSessionRoutes.ts` | Chat session persistence |
| `readinessRoutes.ts` | Farm readiness score (`GET` + `POST /calculate`) |
| `trainingRoutes.ts` | Training sessions + stats |
| `predictionRoutes.ts` | ML predictions |
| `storageRoutes.ts`, `authRoutes.ts` | File storage, auth |

### Services (`src/services/`)

| Service | Role |
|---------|------|
| `pondService.ts` | `updatePondState()` — persist + emit + threshold alerts |
| `sensorHealthService.ts` | Health state machine → `emitSensorHealth` |
| `websocketService.ts` | Socket.IO — `join:pond`, `join:farm` rooms, `pond:update`, `farm:alert` |
| `scenarioService.ts` | Scenario prediction orchestration |
| `geminiService.ts` + `integrations/gemini.ts` | Gemini advisor |
| `chatSessionService.ts` | MongoDB chat persistence |
| `readinessService.ts` | Farm readiness scoring |
| `trainingSessionService.ts` | Scenario run history |
| `pythonBridgeService.ts` + `integrations/pythonBridge.ts` | Spawn Python predictors |
| `queueService.ts`, `emailService.ts`, `smsService.ts`, `storageService.ts` | Notifications + storage |
| `authService.ts` | JWT auth |

### Models (`src/models/`)

`PondReading` · `PondProfile` · `ChatSession` · `Scenario` · `TrainingSession` · `FarmReadiness` · `User`

### ML models (`ml_models/`)

| Model | Type |
|-------|------|
| `station1–3_{lstm,nn,rf}_model` | Per-station water-quality predictors |
| `tropical_{vannamei,monodon,tilapia,seabass,mudcrab,scampi,milkfish,grouper,snapper,pearlspot}_rf_model` | 10 species-specific RF predictors |
| `fish_behavior_model` + `fish_behavior_predictor.py` | Behavior classification |
| `water_quality_model` + `water_quality_predictor.py` | Composite quality |
| `scenario_predictor.py` | What-if simulation |

Trained on `Sathurshan V/Dataset/` (4 research datasets — pond water, tilapia IoT, Pondsdata, aquaponics).

---

## Part 2 — Sathurshan V: Mobile App (aqua-twin-FE)

**`Sathurshan V/aqua-twin-FE/`** — React Native / Expo. Primary user-facing surface.

### Screens (`src/screens/`)

| Screen | What it does |
|--------|--------------|
| `DashboardScreen.tsx` | Live parameter cards (pH/temp/DO/ammonia/nitrite/turbidity), **AquaTank**, **AI Status** (species-aware), **SensorHealthBadge**, **SpeciesPicker**, farm alerts, **Trends** charts (24H/7D/30D/3M/6M) |
| `ScenarioScreen.tsx` | What-if controls → `/scenario/predict`, species station picker |
| `AdvisorScreen.tsx` | Gemini chat + session history + markdown rendering |
| `PredictionResultScreen.tsx` | Scenario result detail |
| `ProgressScreen.tsx` | Training sessions + stats |
| `ReadinessScreen.tsx` | Farm readiness score + risk breakdown |
| `AuthScreen.tsx`, `ProfileScreen.tsx` | Auth + profile |

### Key components (`src/components/`)

| Component | Role |
|-----------|------|
| `dashboard/AquaTank.tsx` | Animated tank — creatures swim at depths by `classifyBehavior` state, bubbles, scan line, AI tags, crustacean wall-climbing |
| `dashboard/SpeciesPicker.tsx` | Emoji chip → modal picker → persists to `PondProfile.speciesKey` |
| `dashboard/LiveParameterCard.tsx` | Per-parameter card + EST badge for low-confidence readings |
| `dashboard/SensorHealthBadge.tsx` | Live/Unstable/Offline pill |
| `dashboard/ParameterChart.tsx` | `react-native-chart-kit` line chart + date/time labels + downsampling-aware |
| `dashboard/RealVsSimulatedToggle.tsx` | Live vs simulated switch |
| `advisor/*`, `scenario/*`, `common/*` | Chat UI, scenario cards, shared UI |

### Services & store

| | Role |
|--|------|
| `services/pondService.ts` | `fetchPondHistory`, `fetchCurrentPond` |
| `services/pondProfileService.ts` | `GET/PUT /profile/public` — speciesKey |
| `services/websocketService.ts` | Socket.IO — `join:pond`, `pond:update`, `sensor:health`, `farm:alert` |
| `services/chatService.ts` | Advisor chat sessions |
| `services/api.ts` + `api/axiosInstance.ts` | HTTP client, scenario prediction |
| `store/usePondStore.ts` | `currentPond`, `sensorHealth`, `selectedSpeciesId`, `pondHistory` |
| `store/useAdvisorStore.ts` · `useScenarioStore.ts` | Chat + scenario state |
| `hooks/useRealTimePond.ts` | Socket `pond:update` + 10s poll fallback |
| `constants/aquavoltSpecies.ts` | 10 species + `classifyBehavior` + zone positions |
| `constants/species.ts` | `FishSpecies` profiles + `STATION_MAP` |
| `utils/doConversion.ts` | mg/L ↔ % saturation |

---

## Part 3 — Vithusan J & Nithusan: Aquavolt

**`Vithusan J & Nithusan/Aquavolt/`** — Hardware sensing + gateway + DO model + web frontend.

### `backend/` — ThingSpeak/Upstash gateway

| File | Role |
|------|------|
| `server.js` | Express + Socket.IO on :3001. Polls ThingSpeak REST `feeds/last.json` every 20s **and** BRPOPs the Upstash queue. Shared `handleIncoming()` → `validateReading` → `predict.py` → `syncToAquaTwin`. Emits `sensor_update`/`sensor_rejected`. Health heartbeat every 60s. |
| `validateReading.js` | 3-tier validator — accept/flag/reject. Range, spike (ΔpH>0.5, Δtemp>2), stuck-value, freshness, night-pH, pH-temp divergence, DS18B20 fault codes. |
| `predict.py` | RF regressor (`virtual_do_regressor.pkl`) → DO%; tropical physics fallback for T>20°C |
| `doConversion.js` | `saturationMgL`, `doPercentToMgL`, `doMgLToPercent` |
| `syncToAquaTwin.js` | `POST /api/v1/ingest` (readings) + `POST /ingest/health` (status) |
| `upstashClient.js` | `BRPOP pond:readings` consumer — instant path |

### `firmware/esp32_aquavolt.ino`

- PH-4502C on GPIO35 — **median-of-5** reads
- DS18B20 on GPIO4 — **fault retry** (rejects -127/85)
- pH sanity gate `[0,14]` — skips impossible values
- Dual publish: **ThingSpeak MQTT** (archive) + **Upstash HTTPS `RPUSH`** (instant, ~2s)
- NTP `configTime` for real `ts` in queue payload
- Non-blocking MQTT retry — Upstash keeps flowing if MQTT drops

### `frontend/` — Next.js web dashboard *(secondary — optional)*

- `components/Dashboard.tsx` — live `sensor_update` socket, species dropdown, scenario engine, advisor, readiness, training panels
- `components/AdvancedTank.tsx` — the tank spec ported to mobile's `AquaTank`
- `components/speciesConfig.ts` — 10-species behavior model (ported to mobile `aquavoltSpecies.ts`)
- `lib/api.ts` + `apiConfig.ts` — AquaTwin API client + species→key map

### ML pipeline (repo root of Aquavolt)

- `updated_aquaculture_virtual_sensor_pipeline.ipynb` — DO model training
- `virtual_do_regressor.pkl` / `.joblib` — trained model
- `Production cycle *.csv` — training data
- `plot_*.png` — correlation, residuals, importance, comparison charts

---

## Integration Layer

The bridge between Aquavolt (Vithusan/Nithusan) and Aqua Twin (Sathurshan):

| Piece | Owner file | What it does |
|-------|-----------|--------------|
| Validation | `backend/validateReading.js` | 3-tier verdict before prediction |
| Sync | `backend/syncToAquaTwin.js` | POST to `/api/v1/ingest` + `/ingest/health` |
| Instant path | `backend/upstashClient.js` + firmware `publishToUpstash` | Redis queue → ~2s end-to-end |
| Health propagation | Aquavolt validator → AquaTwin `sensorHealthService` → mobile `SensorHealthBadge` | Live/Unstable/Offline state |
| Species model | `aquavoltSpecies.ts` + `PondProfile.speciesKey` | Shared species awareness → tank + advisor + scenario |
| DO units | `doConversion` (both sides) | % (Aquavolt model) ↔ mg/L (AquaTwin storage) |
| `dataQuality` | Whole chain | `good` / `low_confidence` persisted + EST badge |

---

## Data Flow

| Stage | pH | Temp | DO | Quality |
|-------|-----|------|-----|---------|
| ESP32 | analog→median | DS18B20 | — | gates |
| ThingSpeak | `field1` | `field2` | — | — |
| Upstash | `{"ph",...}` | `{"temp",...}` | — | instant |
| Aquavolt BE | validated | validated | **% predicted** | 3-tier |
| `/ingest` | 0–14 | –10..60 | **%→mg/L** | `dataQuality` |
| MongoDB | stored | stored | stored mg/L | stored |
| Mobile | card + chart | card + chart | **mg/L + ≈%** | EST badge |

---

## Verification Status

| Item | Status |
|------|--------|
| ESP32 → Upstash → backend → MongoDB → mobile | ✅ **verified end-to-end** (~2s) |
| ESP32 → ThingSpeak MQTT | ✅ entry 49396+ landed after device auth fix |
| Validation (accept/flag/reject) | ✅ 21 unit paths + live rejects observed |
| Sensor health propagation | ✅ `offline → ok` transitions observed live |
| Species picker → PondProfile | ✅ PUT/GET verified |
| History `?days` + downsampling | ✅ verified 1–180d |
| Physical ESP32 flash | ✅ flashed, live readings arriving |
| Aquavolt Next.js frontend | ⚠️ dropped — `&` path issue, mobile is primary |
| DO model retraining on tropical data | ⏳ future — needs real DO labels |

---

## Known Limitations & Pending Work

| Item | Note |
|------|------|
| ThingSpeak MQTT on `SG UNIVERSE 2` | Port 1883 may be blocked — REST fallback or authorized device works |
| pH probe calibration | PH-4502C needs Po-pot adjustment + buffer calibration (was reading ~13.9, calibrated to ~8.9) |
| Ammonia/turbidity/nitrite | No sensors — displayed as static defaults |
| DO model | RF trained on cold-water data — tropical fallback for >20°C; retrain when real DO labels available |
| Web frontend | Optional; mobile is the product |

---

## Quick Commands

| Task | Command |
|------|---------|
| Start all | `start-all.bat` |
| Status | `status.bat` |
| Backfill history | `aqua-twin-BE`: `npx ts-node src/scripts/backfillThingSpeak.ts` |
| Validation stats | `curl http://localhost:3001/api/validation-stats` |
| Sensor health | `curl http://localhost:3002/api/v1/farms/aquavolt-farm/ponds/aquavolt-pond-1/sensor-health/public` |
