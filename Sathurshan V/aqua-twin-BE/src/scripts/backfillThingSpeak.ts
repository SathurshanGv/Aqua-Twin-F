/**
 * Backfill ThingSpeak channel 3497183 (Aqua-volt) history into MongoDB.
 *
 * Reads thingspeak_6months.csv (pH + temperature, 5-min intervals) from the
 * workspace root, estimates dissolved oxygen from temperature solubility +
 * diurnal photosynthesis cycle, dedups against existing PondReading docs,
 * and bulk-inserts — much faster than replaying /api/v1/ingest and it skips
 * WebSocket/alert side-effects.
 *
 * Usage:
 *   npx ts-node src/scripts/backfillThingSpeak.ts
 *   npx ts-node src/scripts/backfillThingSpeak.ts "C:\path\to\other.csv"
 */

import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import { PondReadingModel } from '../models/PondReading';
import { env } from '../config/env';

const FARM_ID = 'aquavolt-farm';
const POND_ID = 'aquavolt-pond-1';
const BATCH = 1000;

// CSV lives in the workspace root, two levels above aqua-twin-BE
const DEFAULT_CSV = path.resolve(__dirname, '..', '..', '..', '..', 'thingspeak_6months.csv');
const CSV_PATH = process.argv[2] || DEFAULT_CSV;

interface CsvRow {
  timestamp: Date;
  ph: number;
  temperature: number;
}

/** Freshwater DO saturation (mg/L at 1 atm) — same fit as doConversion.js */
function saturationMgL(tempC: number): number {
  return 14.76 - 0.41 * tempC + 0.0085 * tempC * tempC;
}

/**
 * Estimated DO in mg/L: saturation scaled by a diurnal % cycle driven by
 * photosynthesis — lowest pre-dawn (~75%), peak mid-afternoon (~105%).
 */
function estimateDoMgL(tempC: number, ts: Date): number {
  const hour = ts.getHours() + ts.getMinutes() / 60;
  const satPct = 0.9 + 0.18 * Math.sin((2 * Math.PI * (hour - 9)) / 24);
  const noise = (Math.random() - 0.5) * 0.04;
  const pct = Math.min(1.1, Math.max(0.7, satPct + noise));
  return Number((saturationMgL(tempC) * pct).toFixed(3));
}

/** "2026-03-21 12:04:00 +0530" → Date */
function parseTimestamp(raw: string): Date {
  const m = raw.match(/^(.*?) ([+-])(\d{2})(\d{2})$/);
  if (!m) return new Date(NaN);
  const iso = `${m[1].replace(' ', 'T')}${m[2]}${m[3]}:${m[4]}`;
  return new Date(iso);
}

function loadCsv(): CsvRow[] {
  const rows: CsvRow[] = [];
  const lines = fs.readFileSync(CSV_PATH, 'utf-8').split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const [tsRaw, phRaw, tempRaw] = line.split(',');
    const timestamp = parseTimestamp(tsRaw);
    const ph = parseFloat(phRaw);
    const temperature = parseFloat(tempRaw);
    if (isNaN(timestamp.getTime()) || isNaN(ph) || isNaN(temperature)) continue;
    rows.push({ timestamp, ph, temperature });
  }
  return rows;
}

async function main(): Promise<void> {
  console.log('='.repeat(60));
  console.log('ThingSpeak → MongoDB backfill');
  console.log(`CSV:  ${CSV_PATH}`);
  console.log(`Pond: ${FARM_ID}/${POND_ID}`);
  console.log('='.repeat(60));

  if (!fs.existsSync(CSV_PATH)) {
    console.error(`[ERROR] CSV not found: ${CSV_PATH}`);
    process.exit(1);
  }

  const rows = loadCsv();
  console.log(`[OK] Parsed ${rows.length} CSV rows`);

  await mongoose.connect(env.MONGODB_URI);
  console.log('[OK] MongoDB connected');

  // Dedup: load existing timestamps for this pond into a Set
  const existing = await PondReadingModel
    .find({ farmId: FARM_ID, pondId: POND_ID }, { timestamp: 1 })
    .lean();
  const seen = new Set(existing.map((d) => d.timestamp.getTime()));
  console.log(`[OK] ${seen.size} existing readings — will skip duplicates`);

  const fresh = rows.filter((r) => !seen.has(r.timestamp.getTime()));
  console.log(`[OK] ${fresh.length} new readings to insert`);

  let inserted = 0;
  for (let i = 0; i < fresh.length; i += BATCH) {
    const batch = fresh.slice(i, i + BATCH).map((r) => ({
      farmId: FARM_ID,
      pondId: POND_ID,
      timestamp: r.timestamp,
      ph: r.ph,
      temperature: r.temperature,
      dissolvedOxygen: estimateDoMgL(r.temperature, r.timestamp),
      ammonia: 0.1,
      nitrite: 0,
      turbidity: 20,
      source: 'thingspeak-backfill',
    }));
    await PondReadingModel.insertMany(batch, { ordered: false });
    inserted += batch.length;
    console.log(`  Inserted ${inserted}/${fresh.length}`);
  }

  const total = await PondReadingModel.countDocuments({ farmId: FARM_ID, pondId: POND_ID });
  console.log(`\n[OK] Done. Pond now has ${total} total readings.`);

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err: Error) => {
  console.error('\n[ERROR] Backfill failed:', err.message);
  process.exit(1);
});
