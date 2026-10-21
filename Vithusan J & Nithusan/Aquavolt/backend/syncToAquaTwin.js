// Syncs live Aquavolt readings (DO as %) to the Sathurshan V AquaTwin backend
// (which expects DO in mg/L). Fire-and-forget: never blocks the live broadcast
// and never throws — failures are logged only.

const { doPercentToMgL } = require('./doConversion');

const AQUATWIN_BE_URL = process.env.AQUATWIN_BE_URL || 'http://localhost:3002';
const AQUATWIN_FARM_ID = process.env.AQUATWIN_FARM_ID || 'aquavolt-farm';
const AQUATWIN_POND_ID = process.env.AQUATWIN_POND_ID || 'aquavolt-pond-1';
const AQUAVOLT_INGEST_KEY = process.env.AQUAVOLT_INGEST_KEY || '';
const SYNC_ENABLED = (process.env.SYNC_TO_AQUATWIN || 'true') !== 'false';

/**
 * @param {object} reading
 * @param {number} reading.temperature  °C (measured)
 * @param {number} reading.ph           (measured)
 * @param {number} reading.doPercent    DO as 0-100 (Aquavolt's RF output — predicted, not measured)
 * @param {string} [reading.recordedAt]  ThingSpeak created_at (sensor time)
 * @param {string} [reading.source]      'virtual_sensor' | 'manual_test' | 'real_sensor'
 * @param {string} [reading.dataQuality] 'good' | 'low_confidence' — validator verdict
 * @param {number} [reading.ammonia]    only if a real sensor provides it
 * @param {number} [reading.turbidity]  only if a real sensor provides it
 */
async function syncReading(reading) {
  if (!SYNC_ENABLED) return;

  const { temperature, ph, doPercent, recordedAt, source, dataQuality, ...extra } = reading;
  const doMgL = doPercentToMgL(doPercent, temperature);

  const payload = {
    farmId: AQUATWIN_FARM_ID,
    pondId: AQUATWIN_POND_ID,
    temperature,
    ph,
    dissolvedOxygen: Number(doMgL.toFixed(3)),
    timestamp: recordedAt || new Date().toISOString(),
    source: source || 'virtual_sensor',
    ...(dataQuality && { dataQuality }),
    // Optional params are forwarded only when a real sensor supplies them —
    // no hardcoded stand-ins stored as real data.
    ...(extra.ammonia !== undefined && { ammonia: extra.ammonia }),
    ...(extra.turbidity !== undefined && { turbidity: extra.turbidity }),
    ...(extra.nitrite !== undefined && { nitrite: extra.nitrite }),
    ...(extra.salinity !== undefined && { salinity: extra.salinity }),
  };

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (AQUAVOLT_INGEST_KEY) headers['x-ingest-key'] = AQUAVOLT_INGEST_KEY;
    const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/ingest`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    console.log(
      `[sync → aqua-twin-be] ${res.status} { ph:${payload.ph} temp:${payload.temperature}°C ` +
      `DO:${payload.dissolvedOxygen}mg/L src:${payload.source}${dataQuality ? ` q:${dataQuality}` : ''} }`
    );
    if (!res.ok) {
      console.warn(`[sync] AquaTwin ingest returned ${res.status}`);
    }
  } catch (err) {
    console.warn(`[sync] Failed to push reading to AquaTwin BE: ${err.message}`);
  }
}

/**
 * Reports sensor-health state to AquaTwin so the mobile app can show a
 * Live / Unstable / Offline badge. Fire-and-forget like syncReading.
 * @param {object} health { status, consecutiveRejects, lastReason, lastAcceptedAt }
 */
async function syncHealth(health) {
  if (!SYNC_ENABLED) return;
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (AQUAVOLT_INGEST_KEY) headers['x-ingest-key'] = AQUAVOLT_INGEST_KEY;
    const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/ingest/health`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        farmId: AQUATWIN_FARM_ID,
        pondId: AQUATWIN_POND_ID,
        ...health,
      }),
    });
    if (!res.ok) {
      console.warn(`[sync] AquaTwin health ingest returned ${res.status}`);
    }
  } catch (err) {
    console.warn(`[sync] Failed to push sensor health: ${err.message}`);
  }
}

module.exports = { syncReading, syncHealth };
