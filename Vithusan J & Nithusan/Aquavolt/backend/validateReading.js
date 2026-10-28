// Validation pipeline for live ThingSpeak readings (field1 = pH, field2 = temp).
// Checks run in order; the first hard failure rejects, soft failures flag the
// reading as 'low_confidence' — it is still processed and persisted, tagged
// so the app can show it honestly instead of silently dropping it.
//
// Verdict: { status: 'accept' | 'flag' | 'reject', quality, reason?, detail? }
//   reject — impossible/corrupt data (NaN, sensor fault codes, out of range)
//   flag   — implausible but possible (night-time pH spike, divergence)
//   accept — clean
//
// All thresholds are env-tunable; defaults are conservative for tropical ponds.

const BASELINE_WINDOW = parseInt(process.env.VAL_BASELINE_WINDOW || '5', 10);
const PH_MIN = parseFloat(process.env.VAL_PH_MIN || '4.0');
const PH_MAX = parseFloat(process.env.VAL_PH_MAX || '10.0');
const TEMP_MIN_C = parseFloat(process.env.VAL_TEMP_MIN_C || '15');
const TEMP_MAX_C = parseFloat(process.env.VAL_TEMP_MAX_C || '40');
const MAX_FEED_AGE_MS = parseInt(process.env.VAL_MAX_FEED_AGE_MS || '120000', 10);
const MAX_PH_STEP = parseFloat(process.env.VAL_MAX_PH_STEP || '0.5');
const MAX_TEMP_STEP = parseFloat(process.env.VAL_MAX_TEMP_STEP || '2.0');
const SPIKE_RESET_AFTER = parseInt(process.env.VAL_SPIKE_RESET_AFTER || '5', 10);
const STUCK_LIMIT = parseInt(process.env.VAL_STUCK_LIMIT || '10', 10);

// Soft (flag) thresholds — implausible but not impossible
const PH_WARN_MIN = parseFloat(process.env.VAL_PH_WARN_MIN || '5.0');
const PH_WARN_MAX = parseFloat(process.env.VAL_PH_WARN_MAX || '9.5');
const TEMP_WARN_MIN = parseFloat(process.env.VAL_TEMP_WARN_MIN || '20');
const TEMP_WARN_MAX = parseFloat(process.env.VAL_TEMP_WARN_MAX || '36');
const PH_NIGHT_MAX = parseFloat(process.env.VAL_PH_NIGHT_MAX || '8.3');
const NIGHT_START_H = parseInt(process.env.VAL_NIGHT_START_H || '20', 10); // 20:00
const NIGHT_END_H = parseInt(process.env.VAL_NIGHT_END_H || '6', 10);      // 06:00
const DIVERGENCE_PH = parseFloat(process.env.VAL_DIVERGENCE_PH || '0.4');
const DIVERGENCE_TEMP = parseFloat(process.env.VAL_DIVERGENCE_TEMP || '0.1');

// Sensor-health thresholds
const OFFLINE_REJECTS = parseInt(process.env.VAL_OFFLINE_REJECTS || '8', 10);
const OFFLINE_STALE_MS = parseInt(process.env.VAL_OFFLINE_STALE_MS || '300000', 10); // 5 min
const DEGRADED_RATIO = parseFloat(process.env.VAL_DEGRADED_RATIO || '0.3');
const HEALTH_WINDOW = 20;

// DS18B20 fault signatures: -127 = disconnected/CRC fail, 85.0 = power-on
// default (conversion never ran). Neither is real water temperature.
const DS18B20_FAULT_TEMPS = new Set([-127, 85]);

const baseline = []; // ring buffer of last accepted { ph, temp } readings
let consecutiveSpikeRejects = 0;
let consecutiveRejects = 0;
let lastIdentical = null; // { ph, temp, count }
let baselineResetPending = false;
let lastAcceptedAt = null;
let lastReason = null;
let healthSince = Date.now();
let lastStatus = 'ok';

const stats = { received: 0, accepted: 0, flagged: 0, rejected: 0, byReason: {} };
let lastReading = null; // last raw { ph, temp } received — surfaced in stats for the pipeline UI

// Hardware-fault rejects that get substituted by the virtual-sensor fallback.
// They still count in stats (honest), but are exempt from the health ratio —
// otherwise alternating fault+substitute readings would pin health at
// 'degraded' while live data flows. If the fallback itself stops working,
// 'offline' is still reached via consecutiveRejects / lastAcceptedAt staleness.
const HEALTH_EXEMPT_REASONS = new Set([
    'sensor_fault', 'sensor_reset', 'invalid_ph', 'missing_temp',
    'ph_out_of_range', 'temp_out_of_range',
]);
const recentVerdicts = []; // last HEALTH_WINDOW outcomes: 'accept'|'flag'|'reject'

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function isNight(hour) {
    return hour >= NIGHT_START_H || hour < NIGHT_END_H;
}

function trackVerdict(outcome) {
    recentVerdicts.push(outcome);
    if (recentVerdicts.length > HEALTH_WINDOW) recentVerdicts.shift();
    updateHealth();
}

function reject(reason, detail) {
    stats.rejected += 1;
    stats.byReason[reason] = (stats.byReason[reason] || 0) + 1;
    consecutiveRejects += 1;
    lastReason = reason;
    if (!HEALTH_EXEMPT_REASONS.has(reason)) trackVerdict('reject');
    return { status: 'reject', ok: false, quality: 'bad', reason, detail };
}

function flag(reason, detail) {
    stats.flagged += 1;
    stats.byReason[reason] = (stats.byReason[reason] || 0) + 1;
    lastReason = reason;
    trackVerdict('flag');
    return { status: 'flag', ok: true, quality: 'low_confidence', reason, detail };
}

function accept(ph, temp) {
    stats.accepted += 1;
    consecutiveRejects = 0;
    consecutiveSpikeRejects = 0;
    lastAcceptedAt = Date.now();
    lastReason = null;
    baseline.push({ ph, temp });
    if (baseline.length > BASELINE_WINDOW) baseline.shift();
    if (lastIdentical && lastIdentical.ph === ph && lastIdentical.temp === temp) {
        lastIdentical.count += 1;
    } else {
        lastIdentical = { ph, temp, count: 1 };
    }
    trackVerdict('accept');
    return { status: 'accept', ok: true, quality: 'good' };
}

function updateHealth() {
    const prev = lastStatus;
    const noRecentAccept = lastAcceptedAt === null || (Date.now() - lastAcceptedAt) > OFFLINE_STALE_MS;
    if (consecutiveRejects >= OFFLINE_REJECTS || noRecentAccept) {
        lastStatus = 'offline';
    } else {
        const rejects = recentVerdicts.filter((v) => v === 'reject').length;
        const ratio = recentVerdicts.length ? rejects / recentVerdicts.length : 0;
        lastStatus = ratio >= DEGRADED_RATIO ? 'degraded' : 'ok';
    }
    if (lastStatus !== prev) healthSince = Date.now();
}

function getSensorHealth() {
    updateHealth();
    return {
        status: lastStatus,
        since: new Date(healthSince).toISOString(),
        consecutiveRejects,
        lastReason,
        lastAcceptedAt: lastAcceptedAt ? new Date(lastAcceptedAt).toISOString() : null,
    };
}

/**
 * Validates a parsed ThingSpeak feed entry.
 * @param {{entryId: number, ph, temp, createdAt: string}} reading
 * @param {{synthetic?: boolean}} [opts] synthetic = sim-fallback reading —
 *        spike/stuck checks are meaningless for generated data (a range change
 *        or restart would deadlock against the stale real baseline), so they
 *        are skipped. Range/fault/freshness checks still apply.
 * @returns {{status: 'accept'|'flag'|'reject', ok: boolean, quality: string,
 *            reason?: string, detail?: string, notice?: string}}
 */
function validateReading({ entryId, ph, temp, createdAt }, opts = {}) {
    const synthetic = !!opts.synthetic;
    stats.received += 1;
    lastReading = { ph, temp };
    const label = `#${entryId}`;

    // 1. Schema: both fields required — ESP32 publishes pH + temp, so an
    //    absent field means a garbled write, not a real reading.
    if (!Number.isFinite(ph)) {
        return reject('invalid_ph', `${label}: pH '${ph}' is not a finite number`);
    }
    if (!Number.isFinite(temp)) {
        return reject('missing_temp', `${label}: temperature field2 missing/invalid`);
    }

    // 2. Sensor fault codes — check before generic ranges so logs name the fault.
    if (DS18B20_FAULT_TEMPS.has(temp)) {
        return reject('sensor_fault', `${label}: DS18B20 fault code ${temp}°C (disconnected or unconverted)`);
    }
    if (ph === 0) {
        return reject('sensor_reset', `${label}: pH=0 indicates sensor error/reset`);
    }

    // 3. Physical range.
    if (ph < PH_MIN || ph > PH_MAX) {
        return reject('ph_out_of_range', `${label}: pH=${ph} outside [${PH_MIN}, ${PH_MAX}]`);
    }
    if (temp < TEMP_MIN_C || temp > TEMP_MAX_C) {
        return reject('temp_out_of_range', `${label}: temp=${temp}°C outside [${TEMP_MIN_C}, ${TEMP_MAX_C}]`);
    }

    // 4. Freshness: feed timestamp must parse, not be in the future, and be recent.
    const created = Date.parse(createdAt);
    if (!Number.isFinite(created)) {
        return reject('bad_timestamp', `${label}: created_at '${createdAt}' unparseable`);
    }
    const age = Date.now() - created;
    if (age < 0) {
        return reject('future_timestamp', `${label}: created_at is ${(-age / 1000).toFixed(0)}s in the future`);
    }
    if (age > MAX_FEED_AGE_MS) {
        return reject('stale_feed', `${label}: feed is ${(age / 1000).toFixed(0)}s old (max ${MAX_FEED_AGE_MS / 1000}s)`);
    }

    // 5. Spike: compare against the median of recent accepted readings.
    //    Too many consecutive rejects means the pond really changed — reset
    //    the baseline instead of deadlocking on a stale reference.
    let dPh = 0;
    let dTemp = 0;
    if (!synthetic && baseline.length > 0) {
        const medPh = median(baseline.map((r) => r.ph));
        const medTemp = median(baseline.map((r) => r.temp));
        dPh = Math.abs(ph - medPh);
        dTemp = Math.abs(temp - medTemp);
        if (dPh > MAX_PH_STEP || dTemp > MAX_TEMP_STEP) {
            consecutiveSpikeRejects += 1;
            if (consecutiveSpikeRejects >= SPIKE_RESET_AFTER) {
                baseline.length = 0;
                consecutiveSpikeRejects = 0;
                baselineResetPending = true;
            } else {
                return reject(
                    'spike',
                    `${label}: ΔpH=${dPh.toFixed(2)} (max ${MAX_PH_STEP}), ` +
                    `Δtemp=${dTemp.toFixed(2)}°C (max ${MAX_TEMP_STEP}) vs median baseline`
                );
            }
        }
    }

    // 6. Stuck sensor: identical ph+temp for STUCK_LIMIT consecutive entries.
    if (!synthetic && lastIdentical && lastIdentical.ph === ph && lastIdentical.temp === temp
        && lastIdentical.count + 1 >= STUCK_LIMIT) {
        return reject('stuck_sensor', `${label}: ph+temp unchanged for ${lastIdentical.count + 1} consecutive entries`);
    }

    // Hard checks passed — record the reading, then evaluate soft checks that
    // downgrade quality to 'low_confidence' without dropping the reading.
    const result = accept(ph, temp);
    if (baselineResetPending) {
        baselineResetPending = false;
        result.notice = 'baseline_reset';
    }

    // 7. Plausibility band — outside the expected tropical-pond envelope.
    if (ph < PH_WARN_MIN || ph > PH_WARN_MAX) {
        return flag('ph_implausible', `${label}: pH=${ph} outside warning band [${PH_WARN_MIN}, ${PH_WARN_MAX}]`);
    }
    if (temp < TEMP_WARN_MIN || temp > TEMP_WARN_MAX) {
        return flag('temp_implausible', `${label}: temp=${temp}°C outside warning band [${TEMP_WARN_MIN}, ${TEMP_WARN_MAX}]`);
    }

    // 8. Time-aware pH: without photosynthesis (night), high pH is suspicious.
    const localHour = new Date(created).getHours();
    if (isNight(localHour) && ph > PH_NIGHT_MAX) {
        return flag('implausible_night_ph', `${label}: pH=${ph} > ${PH_NIGHT_MAX} at ${localHour}:00 (no photosynthesis)`);
    }

    // 9. Cross-param divergence: pH swings need an environmental driver —
    //    a big pH move while temperature sits flat is likely sensor noise.
    if (baseline.length > 1 && dPh > DIVERGENCE_PH && dTemp < DIVERGENCE_TEMP) {
        return flag(
            'ph_temp_divergence',
            `${label}: ΔpH=${dPh.toFixed(2)} with Δtemp=${dTemp.toFixed(2)}°C — swing lacks environmental driver`
        );
    }

    return result;
}

/** Range check only — for manual predictions, which are not a data stream. */
function validateManualInput(temp, ph) {
    if (!Number.isFinite(ph) || !Number.isFinite(temp)) {
        return { ok: false, reason: 'invalid_input', detail: 'temp and ph must be finite numbers' };
    }
    if (ph === 0 || ph < PH_MIN || ph > PH_MAX) {
        return { ok: false, reason: 'ph_out_of_range', detail: `pH=${ph} outside [${PH_MIN}, ${PH_MAX}]` };
    }
    if (temp < TEMP_MIN_C || temp > TEMP_MAX_C) {
        return { ok: false, reason: 'temp_out_of_range', detail: `temp=${temp}°C outside [${TEMP_MIN_C}, ${TEMP_MAX_C}]` };
    }
    return { ok: true };
}

function getValidationStats() {
    return { ...stats, lastReading, health: getSensorHealth(), byReason: { ...stats.byReason } };
}

function resetValidationState() {
    baseline.length = 0;
    consecutiveSpikeRejects = 0;
    consecutiveRejects = 0;
    lastIdentical = null;
    baselineResetPending = false;
    lastAcceptedAt = null;
    lastReason = null;
    lastStatus = 'ok';
    healthSince = Date.now();
    recentVerdicts.length = 0;
    stats.received = 0;
    stats.accepted = 0;
    stats.flagged = 0;
    stats.rejected = 0;
    stats.byReason = {};
}

/**
 * Previous accepted reading — the prev_ph/prev_temp the ML gate needs.
 * Returns index length-2 because the current reading is already the
 * last baseline entry when the gate runs (pushed on accept).
 */
function getBaseline() {
    return baseline.length > 1 ? { ...baseline[baseline.length - 2] } : null;
}

/**
 * Records a gate-10 (ML realism) verdict into stats + the health FSM.
 * outcome: 'flag' (downgrade to low_confidence) or 'reject' (drop).
 */
function recordMlVerdict(outcome) {
    stats.byReason['ml_unrealistic'] = (stats.byReason['ml_unrealistic'] || 0) + 1;
    lastReason = 'ml_unrealistic';
    if (outcome === 'reject') {
        consecutiveRejects += 1;
        trackVerdict('reject');
        return { status: 'reject', ok: false, quality: 'bad', reason: 'ml_unrealistic' };
    }
    trackVerdict('flag');
    return { status: 'flag', ok: true, quality: 'low_confidence', reason: 'ml_unrealistic' };
}

module.exports = {
    validateReading,
    validateManualInput,
    getValidationStats,
    getSensorHealth,
    resetValidationState,
    getBaseline,
    recordMlVerdict,
};
