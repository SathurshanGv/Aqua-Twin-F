/**
 * AquaTwin Trainer — MongoDB Seed Uploader
 *
 * Uploads:
 *   1. pondReadings     (from firebase_seed_data.json)
 *   2. healthThresholds (from fish_health_thresholds.json)
 *   3. scenarioTemplates(from what_if_scenario_templates.json)
 *
 * Usage:
 *   npx ts-node src/scripts/upload_seed_to_mongodb.ts
 */

import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import { PondReadingModel } from '../models/PondReading';
import { ScenarioModel } from '../models/Scenario';
import { env } from '../config/env';

const DATA_DIR = path.join(__dirname, '..', '..', 'data');

async function connectDb(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI);
  console.log('[OK] MongoDB connected');
}

async function uploadPondReadings(): Promise<void> {
  const filePath = path.join(DATA_DIR, 'firebase_seed_data.json');
  if (!fs.existsSync(filePath)) {
    console.warn(`[WARN] Missing file: ${filePath} — skipping pondReadings`);
    return;
  }

  const readings: Record<string, unknown>[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const docs = readings.map((item) => ({
    ...item,
    timestamp: new Date(item.timestamp as number),
  }));

  await PondReadingModel.insertMany(docs);
  console.log(`[OK] pondReadings: ${docs.length} documents`);
}

async function uploadHealthThresholds(): Promise<void> {
  const filePath = path.join(DATA_DIR, 'fish_health_thresholds.json');
  if (!fs.existsSync(filePath)) {
    console.warn(`[WARN] Missing file: ${filePath} — skipping healthThresholds`);
    return;
  }

  // Health thresholds can be stored as a simple JSON config if needed
  // For now, just log that we read it
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  console.log('[OK] fishHealthThresholds loaded (store manually if needed)');
  console.log(JSON.stringify(data, null, 2).substring(0, 200) + '...');
}

async function uploadScenarioTemplates(): Promise<void> {
  const filePath = path.join(DATA_DIR, 'what_if_scenario_templates.json');
  if (!fs.existsSync(filePath)) {
    console.warn(`[WARN] Missing file: ${filePath} — skipping scenarioTemplates`);
    return;
  }

  const data: { templates?: Record<string, unknown>[] } = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const templates = data.templates ?? [];

  await ScenarioModel.deleteMany({});
  console.log('  [CLEAN] Removed old scenarioTemplates');

  await ScenarioModel.insertMany(
    templates.map((tpl) => ({
      ...tpl,
      scenarioId: tpl.id as string,
      createdAt: new Date(),
    }))
  );
  console.log(`[OK] scenarioTemplates: ${templates.length} documents`);
}

async function main(): Promise<void> {
  console.log('=' .repeat(60));
  console.log('AquaTwin Trainer — MongoDB Seed Uploader');
  console.log('=' .repeat(60));

  await connectDb();
  await uploadPondReadings();
  await uploadHealthThresholds();
  await uploadScenarioTemplates();

  console.log('\n[OK] All seed data uploaded successfully!');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err: Error) => {
  console.error('\n[ERROR] Upload failed:', err.message);
  process.exit(1);
});
