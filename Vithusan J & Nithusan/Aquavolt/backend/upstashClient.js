// Upstash Redis queue consumer — the instant path for live readings.
// ESP32 pushes via Upstash REST (RPUSH pond:readings <json>); this backend
// BRPOPs over TCP (rediss://) so readings arrive in ~1s instead of waiting
// for the ThingSpeak REST poller. Queue also buffers readings while this
// backend is down — they replay on reconnect.
//
// Payload from ESP32: {"ph": 7.42, "temp": 28.31, "ts": <epoch seconds>}

const Redis = require('ioredis');

const REDIS_URL = process.env.UPSTASH_REDIS_URL || '';
const QUEUE_KEY = process.env.UPSTASH_QUEUE_KEY || 'pond:readings';
const BRPOP_TIMEOUT = 15; // seconds — long-poll, retry loop reconnects

let client = null;

/**
 * Start consuming the queue. Calls onReading({ph, temp, createdAt}) for each
 * item; onReading may be async — errors inside it are logged, not fatal.
 */
function startConsumer(onReading) {
    if (!REDIS_URL) {
        console.log('[upstash] UPSTASH_REDIS_URL not set — instant path disabled');
        return;
    }

    client = new Redis(REDIS_URL, {
        maxRetriesPerRequest: null,  // required for blocking commands
        enableReadyCheck: true,
        retryStrategy: (times) => Math.min(times * 1000, 30000),
    });

    client.on('connect', () => console.log('[upstash] Connected — listening on', QUEUE_KEY));
    client.on('error', (err) => console.warn('[upstash] Redis error:', err.message));

    (async function loop() {
        while (true) {
            try {
                const res = await client.brpop(QUEUE_KEY, BRPOP_TIMEOUT);
                if (!res) continue; // timeout — loop again
                const raw = res[1];
                let msg;
                try { msg = JSON.parse(raw); }
                catch { console.warn('[upstash] Bad JSON, dropping:', raw.slice(0, 80)); continue; }

                const ph = parseFloat(msg.ph);
                const temp = parseFloat(msg.temp);
                // ESP32 sends epoch seconds via NTP; absent → treat as now (fresh by definition)
                const createdAt = msg.ts
                    ? new Date(Number(msg.ts) * 1000).toISOString()
                    : new Date().toISOString();

                await onReading({ ph, temp, createdAt });
            } catch (err) {
                // Connection hiccup — ioredis retryStrategy handles reconnect
                console.warn('[upstash] Consume error:', err.message);
                await new Promise((r) => setTimeout(r, 3000));
            }
        }
    })();
}

module.exports = { startConsumer };
