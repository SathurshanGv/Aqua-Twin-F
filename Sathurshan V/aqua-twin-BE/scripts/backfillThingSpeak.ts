import dotenv from 'dotenv';
import axios from 'axios';
import { connectDatabase } from '../src/config';
import { PondReadingModel } from '../src/models/PondReading';

dotenv.config();

/**
 * Backfills PondReadings from the ThingSpeak channel into MongoDB.
 *
 * - Paginates feeds.json (8,000/page max) via `end=<datetime>` windows.
 * - Validates each entry (schema + physical range; freshness intentionally
 *   skipped — history is old by definition). Noise like pH = -4.1 is dropped.
 * - Predicts DO with the same heuristic the live path uses (predict.py
 *   tropical branch + doPercentToMgL) so history is consistent.
 * - Tags provenance: entries before channel.created_at are the seeded
 *   synthetic series → 'simulated'; after → 'virtual_sensor'.
 * - Idempotent: entryIds already in MongoDB are skipped; safe to re-run.
 * - Writes via insertMany directly — no websocket emits or alert checks.
 */

const TS_CHANNEL_ID = process.env.TS_CHANNEL_ID || '3497183';
const TS_READ_API_KEY = process.env.TS_READ_API_KEY || '';
const FARM_ID = process.env.AQUATWIN_FARM_ID || 'aquavolt-farm';
const POND_ID = process.env.AQUATWIN_POND_ID || 'aquavolt-pond-1';

const PAGE_SIZE = 8000;
const INSERT_BATCH = 1000;

// Same bounds as the Aquavolt live validator (validateReading.js) minus the
// freshness check — history is old by definition.
function isPlausible(ph: number, temp: number): boolean {
  return (
    Number.isFinite(ph) &&
    Number.isFinite(temp) &&
    ph >= 4 &&
    ph <= 10 &&
    temp >= 15 &&
    temp <= 40
  );
}

// Mirrors predict.py's tropical estimate + doConversion.doPercentToMgL.
function predictDoPercent(ph: number, temp: number): number {
  const estimate = temp > 20 ? 85 - Math.abs(ph - 7) * 5 : 75 - Math.abs(ph - 7) * 5;
  return Math.max(0, Math.min(100, estimate));
}

function doPercentToMgL(doPercent: number, temp: number): number {
  const sat = 14.76 - 0.41 * temp + 0.0085 * temp * temp;
  return Math.round(((doPercent / 100) * sat) * 1000) / 1000;
}

interface ThingSpeakFeed {
  created_at: string;
  entry_id: number;
  field1?: string | null;
  field2?: string | null;
}

interface FeedsResponse {
  channel: { created_at: string; last_entry_id: number };
  feeds: ThingSpeakFeed[];
}

async function fetchPage(end?: string): Promise<FeedsResponse> {
  const url =
    `https://api.thingspeak.com/channels/${TS_CHANNEL_ID}/feeds.json` +
    `?results=${PAGE_SIZE}` +
    (TS_READ_API_KEY ? `&api_key=${TS_READ_API_KEY}` : '') +
    (end ? `&end=${encodeURIComponent(end)}` : '');
  const res = await axios.get<FeedsResponse>(url, { timeout: 60_000 });
  return res.data;
}

async function main() {
  await connectDatabase();

  // Existing entryIds for this pond — skip dupes so re-runs are safe.
  const existing = new Set(
    (
      await PondReadingModel.find({ farmId: FARM_ID, pondId: POND_ID, entryId: { $exists: true } })
        .select('entryId')
        .lean()
    ).map((d) => d.entryId as number)
  );
  console.log(`Existing docs with entryId for ${POND_ID}: ${existing.size}`);

  let end: string | undefined;
  let channelCreatedAt = '';
  let minEntryIdSeen = Infinity;
  let stagnantPages = 0;
  let fetched = 0;
  let skippedNoise = 0;
  let skippedDupe = 0;
  let inserted = 0;
  let batch: object[] = [];

  const flush = async () => {
    if (!batch.length) return;
    const res = await PondReadingModel.insertMany(batch, { ordered: false });
    inserted += res.length;
    batch = [];
  };

  // Page backward through history.
  for (let page = 1; ; page++) {
    const data = await fetchPage(end);
    if (!channelCreatedAt) channelCreatedAt = data.channel.created_at;
    const feeds = data.feeds ?? [];
    if (!feeds.length) break;
    fetched += feeds.length;

    // Feeds arrive oldest→newest; the oldest entry of this page becomes the
    // `end` cursor for the next page (minus 1s to avoid overlap).
    const oldest = feeds[0];
    const boundary = new Date(channelCreatedAt).getTime();

    for (const feed of feeds) {
      if (existing.has(feed.entry_id)) {
        skippedDupe++;
        continue;
      }
      const ph = parseFloat(feed.field1 ?? '');
      const temp = parseFloat(feed.field2 ?? '');
      if (!isPlausible(ph, temp)) {
        skippedNoise++;
        continue;
      }
      const ts = new Date(feed.created_at);
      batch.push({
        pondId: POND_ID,
        farmId: FARM_ID,
        entryId: feed.entry_id,
        timestamp: ts,
        ph,
        temperature: temp,
        dissolvedOxygen: doPercentToMgL(predictDoPercent(ph, temp), temp),
        source: ts.getTime() < boundary ? 'simulated' : 'virtual_sensor',
      });
      existing.add(feed.entry_id);
      if (batch.length >= INSERT_BATCH) await flush();
    }

    console.log(
      `page ${page}: +${feeds.length} feeds (total ${fetched}), ` +
        `inserted ${inserted}, noise ${skippedNoise}, dupes ${skippedDupe}`
    );

    // Safety: feeds[0].entry_id must strictly decrease page over page;
    // if it stalls twice, `end` isn't paging and continuing would loop forever.
    if (feeds[0].entry_id < minEntryIdSeen) {
      minEntryIdSeen = feeds[0].entry_id;
      stagnantPages = 0;
    } else if (++stagnantPages >= 2) {
      console.warn('Pagination stalled — stopping (end param may be ignored).');
      break;
    }

    if (feeds.length < PAGE_SIZE) break;
    const cursor = new Date(new Date(oldest.created_at).getTime() - 1000);
    end = cursor.toISOString();
  }

  await flush();
  console.log(
    `Done. fetched=${fetched} inserted=${inserted} ` +
      `skipped-noise=${skippedNoise} skipped-dupe=${skippedDupe}`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
