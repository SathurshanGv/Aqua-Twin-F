# AquaTwin + Aquavolt — Quick Commands

## One-Click Start/Stop

| Action | Command |
|--------|---------|
| **Start all** | Double-click `start-all.bat` or run `.\start-all.ps1` |
| **Stop all** | Double-click `stop-all.bat` |
| **Check status** | Double-click `status.bat` |

## Individual Services

| Service | Script | Port |
|---------|--------|------|
| AquaTwin Backend | `start-backend.bat` | 3002 |
| Aquavolt Backend | `start-aquavolt-be.bat` | 3001 |
| Aquavolt Frontend | `start-aquavolt-fe.bat` | 3000 |
| AquaTwin Frontend | `start-frontend.bat` | 8081 |

## Manual Commands

| Service | Command | Port |
|---------|---------|------|
| **AquaTwin Backend** | `cd "Sathurshan V\aqua-twin-BE" && PORT=3002 npm run dev` | 3002 |
| **Aquavolt Backend** | `cd "Vithusan J & Nithusan\Aquavolt\backend" && npm start` | 3001 |
| **Aquavolt Frontend** | `cd "Vithusan J & Nithusan\Aquavolt\frontend" && npm run dev` | 3000 |
| **AquaTwin Frontend** | `cd "Sathurshan V\aqua-twin-FE" && npx expo start --web` | 8081 |

## Environment

| File | Purpose |
|------|---------|
| `aqua-twin-BE\.env` | Backend config (MongoDB, Gemini key, port) |
| `aqua-twin-FE\.env` | Frontend config (API URL, feature flags) |
| `Aquavolt\backend\.env` | Aquavolt config (ThingSpeak, MQTT, validation thresholds below) |
| `Aquavolt\frontend\.env` | Aquavolt frontend config (backend URLs) |

### Validation thresholds (Aquavolt `backend\.env`, all optional)

| Var | Default | Purpose |
|-----|---------|---------|
| `VAL_PH_MIN` / `VAL_PH_MAX` | `4.0` / `10.0` | Acceptable pH range |
| `VAL_TEMP_MIN_C` / `VAL_TEMP_MAX_C` | `15` / `40` | Acceptable temperature range (°C) |
| `VAL_MAX_FEED_AGE_MS` | `120000` | Max age of a ThingSpeak entry |
| `VAL_MAX_PH_STEP` / `VAL_MAX_TEMP_STEP` | `0.5` / `2.0` | Spike threshold vs median of last accepted readings |
| `VAL_BASELINE_WINDOW` | `5` | Readings kept for the spike baseline |
| `VAL_SPIKE_RESET_AFTER` | `5` | Consecutive spike rejects before baseline resets (regime change) |
| `VAL_STUCK_LIMIT` | `10` | Identical consecutive readings before sensor-fault reject |

### Data-path env (optional)

| Var | File | Purpose |
|-----|------|---------|
| `AQUAVOLT_INGEST_KEY` | both `.env` files | Shared secret for `/api/v1/ingest` (`x-ingest-key` header). Unset = open dev |
| `AQUATWIN_FARM_ID` / `AQUATWIN_POND_ID` | `Aquavolt\backend\.env` | Target pond for synced readings (defaults `aquavolt-farm`/`aquavolt-pond-1`) |

### Ingest payload notes

- `ammonia`, `turbidity`, `nitrite`, `salinity` are **optional** — stored only when a real sensor supplies them (mobile shows `--` when absent).
- `source` tags provenance: `real_sensor` | `virtual_sensor` (predicted DO) | `manual_test` | `simulated`.
- `timestamp` should be the sensor's `created_at`, not receipt time.

## API Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /health` | Backend health check |
| `POST /api/v1/advisor/state/public` | Get AI advice (Gemini) |
| `POST /api/v1/scenario/predict` | Run scenario prediction |
| `GET /api/v1/chat-sessions/public` | List chat sessions |
| `POST /api/v1/chat-sessions/public` | Create chat session |
| `GET /api/v1/chat-sessions/public/:id` | Get session |
| `POST /api/v1/chat-sessions/public/:id/messages` | Add message |
| `DELETE /api/v1/chat-sessions/public/:id` | Delete session |
| `POST /api/v1/ingest` | Ingest sensor data (from Aquavolt) |
| `GET /api/v1/farms/:farmId/ponds/:pondId/public` | Get pond state |
| `GET /api/v1/farms/:farmId/ponds/:pondId/profile/public` | Get pond profile (thresholds, species later) |
| `PUT /api/v1/farms/:farmId/ponds/:pondId/profile/public` | Upsert pond profile |
| `GET /api/validation-stats` (port 3001) | Aquavolt validation counters |

### Backfill ThingSpeak → MongoDB

```bash
cd "Sathurshan V\aqua-twin-BE"
npm run backfill:thingspeak
```

Imports all channel history into `PondReadings` for the mobile app's history/charts:

- Validates each entry (pH 4–10, temp 15–40 °C) — sensor-fault noise (e.g. pH −4.1) is dropped
- Predicts DO with the same heuristic as the live path
- Tags `source: 'simulated'` for the seeded series, `'virtual_sensor'` for real ESP32 data
- Idempotent — `entryId` dedupe means re-runs don't duplicate; safe after new real data arrives
- Env overrides: `TS_CHANNEL_ID`, `TS_READ_API_KEY`, `AQUATWIN_FARM_ID`, `AQUATWIN_POND_ID`
