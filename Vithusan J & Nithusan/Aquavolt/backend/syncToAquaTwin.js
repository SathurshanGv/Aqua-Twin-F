// Syncs live Aquavolt readings (DO as %) to the Sathurshan V AquaTwin backend
// (which expects DO in mg/L). Fire-and-forget: never blocks the live broadcast
// and never throws — failures are logged only.

const { doPercentToMgL } = require('./doConversion');

const AQUATWIN_BE_URL = process.env.AQUATWIN_BE_URL || 'http://localhost:3002';
const AQUATWIN_FARM_ID = process.env.AQUATWIN_FARM_ID || 'aquavolt-farm';
const AQUATWIN_POND_ID = process.env.AQUATWIN_POND_ID || 'aquavolt-pond-1';
const SYNC_ENABLED = (process.env.SYNC_TO_AQUATWIN || 'true') !== 'false';

/**
 * @param {object} reading
 * @param {number} reading.temperature  °C
 * @param {number} reading.ph
 * @param {number} reading.doPercent    DO as 0-100 (Aquavolt's RF output)
 * @param {number} [reading.ammonia=0.1]
 * @param {number} [reading.turbidity=20]
 */
async function syncReading(reading) {
  if (!SYNC_ENABLED) return;

  const { temperature, ph, doPercent, ammonia = 0.1, turbidity = 20 } = reading;
  const doMgL = doPercentToMgL(doPercent, temperature);

  const payload = {
    farmId: AQUATWIN_FARM_ID,
    pondId: AQUATWIN_POND_ID,
    temperature,
    ph,
    dissolvedOxygen: Number(doMgL.toFixed(3)),
    ammonia,
    turbidity,
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${AQUATWIN_BE_URL}/api/v1/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.warn(`[sync] AquaTwin ingest returned ${res.status}`);
    }
  } catch (err) {
    console.warn(`[sync] Failed to push reading to AquaTwin BE: ${err.message}`);
  }
}

module.exports = { syncReading };
