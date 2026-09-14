/**
 * Seed script for demo farm data
 * Creates initial pond readings for demo-farm-001 with 3 stations
 */

import { connectDatabase } from '../config';
import { updatePondState } from '../services/pondService';
import { PondState } from '../types';

const DEMO_FARM_ID = 'demo-farm-001';

// Station configurations matching the ML models
const STATIONS = [
  { pondId: 'station1', species: 'murrel', temp: 28.5, ph: 7.2, do: 6.5, ammonia: 0.2, turbidity: 15 },
  { pondId: 'station2', species: 'catla', temp: 29.0, ph: 7.5, do: 7.2, ammonia: 0.15, turbidity: 18 },
  { pondId: 'station3', species: 'multispecies', temp: 28.8, ph: 7.4, do: 6.8, ammonia: 0.18, turbidity: 16 },
];

function generatePondState(station: typeof STATIONS[0]): PondState {
  const now = new Date();
  // Add slight random variation to make it look realistic
  const variation = () => (Math.random() - 0.5) * 0.5;
  
  return {
    pondId: station.pondId,
    farmId: DEMO_FARM_ID,
    timestamp: now,
    temperature: station.temp + variation(),
    ph: station.ph + variation() * 0.2,
    dissolvedOxygen: station.do + variation(),
    ammonia: Math.max(0, station.ammonia + variation() * 0.1),
    turbidity: station.turbidity + variation() * 3,
    nitrite: 0.1 + variation(),
  };
}

async function seedDemoData() {
  try {
    await connectDatabase();
    console.log('Connected to database');

    // Create initial readings for each station
    for (const station of STATIONS) {
      const state = generatePondState(station);
      await updatePondState(state);
      console.log(`Created reading for ${station.pondId} (${station.species})`);
    }

    // Create a few historical readings
    console.log('Creating history...');
    for (let i = 0; i < 20; i++) {
      for (const station of STATIONS) {
        const state = generatePondState(station);
        state.timestamp = new Date(Date.now() - i * 20 * 60 * 1000); // 20 min intervals
        await updatePondState(state);
      }
    }

    console.log('\nSeed complete!');
    console.log(`Farm: ${DEMO_FARM_ID}`);
    console.log(`Stations: ${STATIONS.map(s => s.pondId).join(', ')}`);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  seedDemoData();
}
