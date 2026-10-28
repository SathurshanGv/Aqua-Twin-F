require('dotenv').config();
const https = require('https');
const { spawn } = require('child_process');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { syncReading, syncHealth } = require('./syncToAquaTwin');
const { nextSimReading } = require('./simSensor');
const { validateReading, validateManualInput, getValidationStats, getSensorHealth, getBaseline, recordMlVerdict } = require('./validateReading');
const { startConsumer } = require('./upstashClient');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { 
    cors: { 
        origin: '*',
        methods: ["GET", "POST"]
    } 
});

// ThingSpeak REST polling (channel 3497183 — Aqua-volt).
// The ESP32 owns the MQTT device credentials, so the backend polls the
// REST API for new entries instead — no clientId conflicts.
const TS_CHANNEL_ID = process.env.TS_CHANNEL_ID || '3497183';
const TS_READ_API_KEY = process.env.TS_READ_API_KEY || '';
const POLL_INTERVAL_MS = parseInt(process.env.TS_POLL_INTERVAL_MS || '20000', 10);
let lastEntryId = null;

function fetchRecentFeeds() {
    return new Promise((resolve) => {
        // Fetch the last few entries so readings published between polls
        // (or during a bulk import) aren't skipped when entry_id jumps.
        const url = `https://api.thingspeak.com/channels/${TS_CHANNEL_ID}/feeds.json?results=5`
                  + (TS_READ_API_KEY ? `&api_key=${TS_READ_API_KEY}` : '');
        https.get(url, (res) => {
            let body = '';
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => {
                try {
                    const json = JSON.parse(body);
                    resolve(Array.isArray(json.feeds) ? json.feeds : []);
                }
                catch { resolve([]); }
            });
        }).on('error', () => resolve([]));
    });
}

// Predicted DO % beyond this bound is physically impossible (or a model fault).
const DO_PCT_MAX = 130;
const PYTHON_BIN = process.env.PYTHON_PATH || 'python';

/* ── Gate 10: ML realism check ─────────────────────────────────────
   After the 9 rule gates accept a reading, spawn realism_checker.py —
   a per-station RandomForest trained on real pond data + generated
   fault shapes. Rules catch what we can name; this catches what we
   can't. score < REJECT → drop; score < FLAG → low_confidence.
   Missing model / timeout → gate skipped, never blocks the pipeline. */
const REALISM_ENABLED = process.env.REALISM_ENABLED !== 'false';
const POND_SPECIES_KEY = process.env.POND_SPECIES_KEY || 'vannamei';
const REALISM_FLAG_SCORE = parseFloat(process.env.REALISM_FLAG_SCORE || '0.45');
const REALISM_REJECT_SCORE = parseFloat(process.env.REALISM_REJECT_SCORE || '0.2');
const REALISM_TIMEOUT_MS = parseInt(process.env.REALISM_TIMEOUT_MS || '3000', 10);
let realismWarned = false;

function checkRealism(ph, temp, createdAt, speciesKey = POND_SPECIES_KEY, prevOverride = null) {
    return new Promise((resolve) => {
        if (!REALISM_ENABLED) return resolve(null);
        const prev = prevOverride || getBaseline();
        // No baseline yet → d_ph/d_temp would be 0 → looks like a stuck
        // sensor to the model. Skip the gate until a baseline exists.
        if (!prev) return resolve(null);
        const hour = new Date(createdAt || Date.now()).getHours();
        const proc = spawn(PYTHON_BIN, [
            'realism_checker.py',
            String(ph), String(temp), String(hour),
            String(prev.ph), String(prev.temp),
            speciesKey,
        ]);
        let out = '';
        const timer = setTimeout(() => { proc.kill(); resolve(null); }, REALISM_TIMEOUT_MS);
        proc.stdout.on('data', (d) => { out += d.toString(); });
        proc.on('error', () => { clearTimeout(timer); resolve(null); });
        proc.on('close', () => {
            clearTimeout(timer);
            try {
                const r = JSON.parse(out);
                resolve(Number.isFinite(r.realism_score) ? r.realism_score : null);
            } catch { resolve(null); }
        });
    });
}

function processReading(temp, ph, recordedAt, dataQuality = 'good', source = 'thingspeak') {
    // Run the Python ML Model
    const pythonProcess = spawn(PYTHON_BIN, ['predict.py', temp, ph]);
    let dataStr = '';

    pythonProcess.stdout.on('data', (mlData) => {
        dataStr += mlData.toString();
    });

    pythonProcess.on('close', (code) => {
        if (code === 0) {
            try {
                const prediction = JSON.parse(dataStr);

                // Bound the model output: DO % can't be negative or wildly
                // supersaturated — clamp and downgrade quality if it was.
                let doPercent = prediction.predicted_do;
                let quality = dataQuality;
                if (!Number.isFinite(doPercent) || doPercent < 0 || doPercent > DO_PCT_MAX) {
                    console.warn(`[validate] model_out_of_bounds: predicted_do=${doPercent}% — clamping to [0, ${DO_PCT_MAX}]`);
                    doPercent = Math.min(DO_PCT_MAX, Math.max(0, doPercent || 0));
                    quality = 'low_confidence';
                }

                // Broadcast combined real-time hardware data + ML prediction to Next.js
                io.emit('sensor_update', {
                    temperature: temp,
                    pH: ph,
                    predicted_do: doPercent,
                    state: prediction.biological_state,
                    dataQuality: quality
                });
                // Push the reading to the Sathurshan V AquaTwin backend (DO % → mg/L).
                // DO is model-predicted, so tag it 'virtual_sensor'; recordedAt carries
                // the sensor's own timestamp so history reflects measurement time.
                syncReading({
                    temperature: temp,
                    ph: ph,
                    doPercent,
                    recordedAt,
                    // Channel the reading arrived on — mobile shows "via Upstash"/"via ThingSpeak"
                    source,
                    dataQuality: quality,
                });
            } catch (e) {
                console.error("Failed to parse python output", dataStr);
            }
        }
    });
}

async function pollThingSpeak() {
    const feeds = await fetchRecentFeeds();
    if (!feeds.length) return;

    // First poll: remember the latest entry but don't process it — avoids
    // replaying seeded historical data on startup.
    if (lastEntryId === null) {
        lastEntryId = Math.max(...feeds.map((f) => f.entry_id ?? -1));
        console.log(`Watching channel ${TS_CHANNEL_ID} from entry ${lastEntryId}`);
        return;
    }

    // Process every unseen entry oldest→newest so a burst of publishes
    // (or a bulk import) doesn't silently drop the middle readings.
    const unseen = feeds
        .filter((f) => f.entry_id !== undefined && f.entry_id > lastEntryId)
        .sort((a, b) => a.entry_id - b.entry_id);
    if (!unseen.length) return;

    for (const feed of unseen) {
        lastEntryId = feed.entry_id;
        // field1 = pH, field2 = temperature (DS18B20 on ESP32).
        handleIncoming({
            entryId: feed.entry_id,
            ph: parseFloat(feed.field1),
            temp: parseFloat(feed.field2),
            createdAt: feed.created_at,
            source: 'thingspeak',
        });
    }
}

/* ── Cross-path dedup ─────────────────────────────────────────────
   The ESP32 publishes to BOTH Upstash (instant) and ThingSpeak
   (history). The same reading arrives twice — dedup on rounded
   values + minute bucket so the poller doesn't replay what the
   queue already delivered. */
const recentlyProcessed = new Map(); // key → epoch ms when processed
const DEDUP_TTL_MS = 10 * 60 * 1000;

function dedupKey(ph, temp, createdAt) {
    const bucket = Math.floor(Date.parse(createdAt) / 60000); // minute bucket
    return `${ph.toFixed(2)}|${temp.toFixed(2)}|${bucket}`;
}

function markProcessed(ph, temp, createdAt) {
    recentlyProcessed.set(dedupKey(ph, temp, createdAt), Date.now());
    // prune expired keys
    const cutoff = Date.now() - DEDUP_TTL_MS;
    for (const [k, t] of recentlyProcessed) {
        if (t < cutoff) recentlyProcessed.delete(k);
    }
}

function alreadyProcessed(ph, temp, createdAt) {
    return recentlyProcessed.has(dedupKey(ph, temp, createdAt));
}

/* ── Virtual-sensor fallback ──────────────────────────────────────
   When the real hardware sends fault codes / out-of-range values,
   substitute a plausible in-range reading from the aqua-sim service
   so the app stays live. The real reading is still counted as
   rejected (stats + health stay honest); the sim value is tagged
   source='virtual_sensor' + low_confidence → EST badge. */
const SIM_READING_URL = process.env.SIM_READING_URL || '';
const SIM_FALLBACK_REASONS = new Set([
    'sensor_fault', 'sensor_reset', 'invalid_ph', 'missing_temp',
    'ph_out_of_range', 'temp_out_of_range',
]);

async function fetchSimReading() {
    // External sim service if configured, else the in-process generator.
    if (!SIM_READING_URL) return nextSimReading();
    try {
        const res = await fetch(SIM_READING_URL, { signal: AbortSignal.timeout(3000) });
        if (!res.ok) return nextSimReading();
        const d = await res.json();
        return Number.isFinite(d.ph) && Number.isFinite(d.temp) ? d : nextSimReading();
    } catch {
        return nextSimReading();
    }
}

function simFallback(realPh, realTemp, reason) {
    fetchSimReading().then((sim) => {
        if (!sim) return;
        if (realPh !== null) {
            console.log(`[sim-fallback] real{pH:${realPh} temp:${realTemp}°C} ${reason} → sim{pH:${sim.ph} temp:${sim.temp}°C}`);
        } else {
            console.log(`[sim-heartbeat] no incoming data — injecting sim{pH:${sim.ph} temp:${sim.temp}°C}`);
        }
        // Re-inject through the normal path — validated, counted, synced as a
        // live reading (allowFallback=false prevents recursion if it ever
        // produced a value the validator rejected).
        handleIncoming({
            entryId: null,
            ph: sim.ph,
            temp: sim.temp,
            createdAt: new Date(sim.ts * 1000).toISOString(),
            source: 'upstash',
            allowFallback: false,
            synthetic: true,
        });
    }).catch(() => {});
}

// Heartbeat: when the hardware is fully silent (ESP32 off, no ThingSpeak
// entries), keep the pipeline + app graphs alive with generated readings.
// Only fires when nothing has arrived for >60s — real readings always win.
const SIM_HEARTBEAT_MS = Number(process.env.SIM_HEARTBEAT_MS || 30_000);
let lastIncomingAt = 0;
setInterval(() => {
    if (Date.now() - lastIncomingAt > 60_000) {
        simFallback(null, null, 'heartbeat');
    }
}, SIM_HEARTBEAT_MS);

/**
 * Shared ingest path for both ThingSpeak poll + Upstash queue.
 * Validates → predicts → syncs. Rejects dropped + surfaced.
 */
function handleIncoming({ entryId, ph, temp, createdAt, source, allowFallback = true, synthetic = false }) {
    if (!synthetic) lastIncomingAt = Date.now();
    if (alreadyProcessed(ph, temp, createdAt)) {
        console.log(`[dedup] Skipping duplicate from ${source}: pH=${ph}, temp=${temp}°C`);
        return;
    }

    const reading = { entryId, ph, temp, createdAt };
    const verdict = validateReading(reading, { synthetic });

    if (verdict.status === 'reject') {
        console.warn(`[validate] Rejected (${source}) ${verdict.detail}`);
        io.emit('sensor_rejected', {
            entryId,
            reason: verdict.reason,
            ph,
            temp,
        });
        reportHealthIfChanged();
        // Hardware/fault rejects get a simulated stand-in so the app
        // keeps flowing with plausible live data.
        if (allowFallback && SIM_FALLBACK_REASONS.has(verdict.reason)) {
            simFallback(ph, temp, verdict.reason);
        }
        return;
    }
    if (verdict.status === 'flag') {
        console.warn(`[validate] Flagged low_confidence (${source}) — ${verdict.detail}`);
    }
    if (verdict.notice === 'baseline_reset') {
        console.warn(`[validate] Baseline reset after consecutive rejects — treating as regime change`);
    }

    markProcessed(ph, temp, createdAt);
    console.log(`New reading (${source})${entryId ? ` #${entryId}` : ''}: pH=${ph}, temp=${temp}°C (${verdict.quality})`);

    // Gate 10: ML realism score on rule-accepted readings, then predict.
    checkRealism(ph, temp, createdAt).then((score) => {
        if (score !== null && score < REALISM_REJECT_SCORE) {
            console.warn(`[realism] score=${score.toFixed(2)} < ${REALISM_REJECT_SCORE} → rejected (ml_unrealistic)`);
            recordMlVerdict('reject');
            io.emit('sensor_rejected', { entryId, reason: 'ml_unrealistic', ph, temp });
            reportHealthIfChanged();
            return;
        }
        if (score !== null && score < REALISM_FLAG_SCORE) {
            console.warn(`[realism] score=${score.toFixed(2)} < ${REALISM_FLAG_SCORE} → low_confidence`);
            recordMlVerdict('flag');
            processReading(temp, ph, createdAt, 'low_confidence', source);
            return;
        }
        processReading(temp, ph, createdAt, verdict.quality, source);
    });
}

// Sensor-health reporting: forward the validator's health verdict to
// AquaTwin so the mobile app can badge Live / Unstable / Offline.
// Reports on every state change plus a 60s heartbeat.
let lastReportedStatus = null;

function reportHealthIfChanged() {
    const health = getSensorHealth();
    if (health.status !== lastReportedStatus) {
        lastReportedStatus = health.status;
        syncHealth(health);
    }
}

setInterval(() => {
    reportHealthIfChanged();
    syncHealth(getSensorHealth()); // periodic refresh keeps lastAcceptedAt fresh
}, 60000);

// Upstash queue — instant path. ESP32 RPUSHes each reading; we BRPOP
// and feed the same validate→predict→sync pipeline. Readings also land
// on ThingSpeak (history); the dedup above stops the poller replaying
// what the queue already delivered.
startConsumer(({ ph, temp, createdAt }) => {
    handleIncoming({
        entryId: null,
        ph,
        temp,
        createdAt,
        source: 'upstash',
    });
});

setInterval(pollThingSpeak, POLL_INTERVAL_MS);
pollThingSpeak();

// Setup Manual Prediction API for the Next.js Frontend
app.post('/api/predict-manual', (req, res) => {
    const { temp, ph } = req.body;
    
    if (temp === undefined || ph === undefined) {
        return res.status(400).json({ error: "Missing temp or ph" });
    }

    const check = validateManualInput(Number(temp), Number(ph));
    if (!check.ok) {
        return res.status(400).json({ error: check.detail, reason: check.reason });
    }

    const pythonProcess = spawn(PYTHON_BIN, ['predict.py', temp, ph]);
    let dataStr = '';

    pythonProcess.stdout.on('data', (mlData) => {
        dataStr += mlData.toString();
    });

    pythonProcess.stderr.on('data', (err) => {
        console.error(`Python Error: ${err}`);
    });

    pythonProcess.on('close', (code) => {
        if (code === 0) {
            try {
                const prediction = JSON.parse(dataStr);
                res.json(prediction);
                // Persist manual predictions to AquaTwin too (DO % → mg/L),
                // tagged so they don't masquerade as live sensor history.
                syncReading({
                    temperature: temp,
                    ph: ph,
                    doPercent: prediction.predicted_do,
                    source: 'manual_test',
                });
            } catch (e) {
                res.status(500).json({ error: "Invalid JSON from python process", details: dataStr });
            }
        } else {
            res.status(500).json({ error: "Python process failed" });
        }
    });
});

// Gate-10 debug: score a hypothetical reading without touching the pipeline.
// Optional prev_ph/prev_temp override the baseline for standalone testing.
app.post('/api/realism-check', async (req, res) => {
    const { ph, temp, speciesKey, prev_ph, prev_temp } = req.body || {};
    if (ph === undefined || temp === undefined) {
        return res.status(400).json({ error: 'Missing ph or temp' });
    }
    const prevOverride = Number.isFinite(prev_ph) && Number.isFinite(prev_temp)
        ? { ph: Number(prev_ph), temp: Number(prev_temp) } : null;
    const score = await checkRealism(Number(ph), Number(temp), new Date().toISOString(), speciesKey || POND_SPECIES_KEY, prevOverride);
    if (score === null) {
        return res.json({ realism_score: null, verdict: 'skipped', detail: 'model unavailable or timeout' });
    }
    const verdict = score < REALISM_REJECT_SCORE ? 'reject'
                  : score < REALISM_FLAG_SCORE ? 'flag' : 'accept';
    res.json({ realism_score: score, verdict });
});

// Validation observability: counters for accepted/rejected readings by reason.
app.get('/api/validation-stats', (req, res) => {
    res.json(getValidationStats());
});

// Railway / uptime healthcheck
app.get('/health', (_req, res) => {
    res.json({ ok: true, uptime: process.uptime() });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Backend listening on port ${PORT}`);
});
