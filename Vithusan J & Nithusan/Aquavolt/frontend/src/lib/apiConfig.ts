// Centralized API configuration for the integrated Aquavolt + AquaTwin system.
// Aquavolt backend (port 3001): live MQTT + DO prediction + Socket.IO.
// AquaTwin backend (port 3002): persistence, scenario ML, advisor, readiness, training.

export const AQUAVOLT_BE_URL =
  process.env.NEXT_PUBLIC_AQUAVOLT_BE_URL || 'http://localhost:3001';

export const AQUATWIN_BE_URL =
  process.env.NEXT_PUBLIC_AQUATWIN_BE_URL || 'http://localhost:3002';

export const FARM_ID = process.env.NEXT_PUBLIC_FARM_ID || 'aquavolt-farm';
export const POND_ID = process.env.NEXT_PUBLIC_POND_ID || 'aquavolt-pond-1';

export const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_MODE === 'true';

/**
 * Maps Aquavolt species ids (from speciesConfig.ts) to Sathurshan V species keys
 * (from scenario_predictor.py SPECIES_PROFILES). After adding all 10 Aquavolt
 * species to the ML profiles, this is a 1:1 identity map — kept explicit for clarity
 * and to catch any future id drift.
 */
export const SPECIES_KEY_MAP: Record<string, string> = {
  vannamei: 'vannamei',
  monodon: 'monodon',
  tilapia: 'tilapia',
  seabass: 'seabass',
  mudcrab: 'mudcrab',
  scampi: 'scampi',
  milkfish: 'milkfish',
  grouper: 'grouper',
  snapper: 'snapper',
  pearlspot: 'pearlspot',
};

export function speciesKeyFor(aquavoltId: string): string {
  return SPECIES_KEY_MAP[aquavoltId] || 'tilapia';
}
