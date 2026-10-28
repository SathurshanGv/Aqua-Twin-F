# Railway Deployment Guide

Two Railway services from the same GitHub repo (`SathurshanGv/Aqua-Twin-F`):

```
Railway project
├── aqua-twin-be        → root: Sathurshan V/aqua-twin-BE        (Dockerfile)
└── aquavolt-backend    → root: Vithusan J & Nithusan/Aquavolt/backend (Dockerfile)
```

ESP32 and Upstash stay unchanged — the ESP32 already pushes to Upstash over HTTPS, and the Aquavolt service BRPOPs from Upstash cloud.

---

## 0. Prereqs

1. **Commit & push** — the new Dockerfiles + `server.js` port fix must reach GitHub:
   ```bash
   git add -A && git commit -m "chore: Railway deployment configs" && git push
   ```
2. **MongoDB Atlas** → Network Access → add `0.0.0.0/0` (Railway IPs are dynamic).
3. Note your Upstash TCP URL (`rediss://default:<token>@quick-imp-95615.upstash.io:6379`).

---

## 1. Service: `aqua-twin-be` — DEPLOYED ✅

**Live:** `https://aqua-twin-be-production.up.railway.app` · health: `/health` ✅

Deploy was done via `railway up` (CLI upload) — but `railway up` 413s above ~200MB, so the 545MB of `.joblib` models were **excluded from the build** and pushed separately:

- **Volume** `aqua-twin-be-volume` mounted at `/app/ml_models` (survives redeploys)
- `.railwayignore` excludes `*.joblib` / `*.h5` — only code + predictors ship in the image
- `start.sh` seeds the volume with baked-in small files on first boot
- Models were **xz-compressed** (545MB → 129MB — `joblib.load` reads compressed files transparently) and streamed one-by-one via `railway ssh`:
  ```bash
  cat station1_rf_model.joblib | railway ssh "cat > /app/ml_models/station1_rf_model.joblib"
  ```
- All 36 `.joblib` + 3 `.h5` files are on the volume (135MB used / 500MB)

**Redeploy later** with `railway up` from `aqua-twin-BE/` — volume keeps models; no re-upload needed.

### Env vars

| Var | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | your Atlas connection string |
| `JWT_SECRET` | your secret |
| `JWT_EXPIRES_IN` | `7d` (or current value) |
| `GEMINI_API_KEY` | your key |
| `AWS_REGION` / `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `SES_FROM_EMAIL` | your SES config (notifications) |
| `SMSLENS_API_KEY` / `SMSLENS_SENDER_ID` | SMS config |
| `SQS_NOTIFICATION_QUEUE_URL` | SQS queue URL |
| `REDIS_URL` | `rediss://default:<token>@quick-imp-95615.upstash.io:6379` |
| `PYTHON_PATH` | `python3` |
| `ML_MODELS_PATH` | `/app/ml_models` |
| `MOCK_MODE` | `false` |
| `AQUAVOLT_INGEST_PUBLIC` | `true` |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Upstash REST creds |

`PORT` is injected by Railway — `server.ts` already reads it and binds `0.0.0.0`. ✅

### Settings

- **Healthcheck path:** `/health`
- **Networking → Generate Domain** → note the URL, e.g. `https://aqua-twin-be-production.up.railway.app`

> ⚠️ First build is slow — the TensorFlow layer in `ml_models/requirements.txt` is ~500 MB. If deploy times out, bump the build timeout in settings.

---

## 2. Service: `aquavolt-backend` — DEPLOYED ✅

**Live:** `https://aquavolt-backend-production.up.railway.app` · health: `/health` ✅

Deployed via `railway up` from `Aquavolt/backend/` — its model (`virtual_do_regressor.pkl`, 136KB) ships inside the image, no volume needed. Logs confirm: `Upstash connected · Watching channel 3497183`.

### Env vars

| Var | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `PYTHON_PATH` | `python3` |
| `AQUATWIN_BE_URL` | `https://aqua-twin-be-production.up.railway.app` ← your domain from step 1 |
| `AQUATWIN_FARM_ID` | `aquavolt-farm` |
| `AQUATWIN_POND_ID` | `aquavolt-pond-1` |
| `SYNC_TO_AQUATWIN` | `true` |
| `TS_CHANNEL_ID` | `3497183` |
| `TS_READ_API_KEY` | `TN3F2TV6O9U0YC1K` |
| `TS_POLL_INTERVAL_MS` | `20000` |
| `UPSTASH_REDIS_URL` | `rediss://default:<token>@quick-imp-95615.upstash.io:6379` |
| `UPSTASH_QUEUE_KEY` | `pond:readings` |

`VAL_*` overrides optional — defaults are baked in.

- **Healthcheck path:** `/health` (newly added)
- No public domain strictly needed — it only *makes outbound* calls (ThingSpeak poll, Upstash BRPOP, POST to aqua-twin-be). Generate one anyway if you want the web dashboard/validation-stats reachable.

---

## 3. Point the mobile app at Railway

`Sathurshan V/aqua-twin-FE/.env`:

```env
API_BASE_URL=https://aqua-twin-be-production.up.railway.app/api/v1
```

Socket.IO URL derives from this automatically (`websocketService.ts` strips `/api/v1`). Restart Expo — live readings flow again, now from cloud.

---

## 4. Verify

```bash
# backend health
curl https://aqua-twin-be-production.up.railway.app/health

# latest reading flowing through
curl https://aqua-twin-be-production.up.railway.app/api/v1/farms/aquavolt-farm/ponds/aquavolt-pond-1/public

# Aquavolt gateway accepting
curl https://<aquavolt-domain>/api/validation-stats
```

Watch Railway logs for `New reading (upstash)` / `New reading (thingspeak)` — same pipeline as local.

---

## Caveats

- **`&` in path**: `Vithusan J & Nithusan/` works as a Railway root directory, but if the build can't resolve it, rename the folder (e.g. `Vithusan-Nithusan`) or split the backend into its own repo.
- **No persistent disk**: `server.log`/`logs/` won't survive restarts — use Railway log drain if needed.
- **CORS is open** (`cors()` in twin BE, open Socket.IO in Aquavolt) — tighten `origin:` lists once you know your frontends' domains.
- **TensorFlow**: ~500 MB image. If the scenario models aren't used in prod, drop `tensorflow` from `ml_models/requirements.txt` for faster builds.
- **Rotate exposed secrets**: Upstash token, ThingSpeak keys, and Gemini key were shared in plaintext — regenerate before real users hit this.
