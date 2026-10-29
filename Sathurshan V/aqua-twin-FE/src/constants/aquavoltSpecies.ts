// Aquavolt species behavior model — ported from
// Aquavolt/frontend/src/components/speciesConfig.ts verbatim.
// Drives the tank visualization + composite species-aware AI status.

export interface SpeciesConfig {
  id: string;
  name: string;
  scientificName: string;
  type: 'shrimp' | 'fish' | 'crab' | 'prawn';
  optimalDo: number;
  criticalDo: number;
  tempRange: [number, number];
  phRange: [number, number];
  // TAN-scale ammonia bands (mg/L) and turbidity bands (NTU) — same
  // station-data thresholds used by the trained models.
  optimalAmmonia: number;
  criticalAmmonia: number;
  turbidityRange: [number, number];
  criticalTurbidity: number;
  healthyPosition: 'top' | 'top-mid' | 'mid' | 'lower-mid' | 'bottom' | 'deep-bottom';
  emoji: string;
}

/* Position map: healthyPosition → Y% in tank */
export const POSITION_Y: Record<string, number> = {
  'top': 18,
  'top-mid': 30,
  'mid': 48,
  'lower-mid': 62,
  'bottom': 78,
  'deep-bottom': 88,
};

/* Stress positions by creature type */
export const STRESS_POSITIONS: Record<string, number> = {
  fish: 78,      // sink to bottom
  shrimp: 78,    // stay bottom, pace
  crab: 78,      // pace near walls
  prawn: 78,     // sink to bottom
};

/* Critical positions by creature type */
export const CRITICAL_POSITIONS: Record<string, number> = {
  fish: 5,       // shoot to surface (gasping)
  shrimp: 5,     // climb walls toward top
  crab: 5,       // climb walls toward top
  prawn: 5,      // shoot to surface
};

// Only species backed by real-data-trained models are selectable:
// stations 1-4 (murrel, catla, multispecies composite, mud crab).
// The synthetic-trained tropical set was removed from the dashboard picker.
export const SPECIES: SpeciesConfig[] = [
  {
    id: 'murrel',
    name: 'Murrel',
    scientificName: 'Channa striata',
    type: 'fish',
    // Air-breathing snakehead — tolerates low DO better than most fish.
    optimalDo: 55,
    criticalDo: 35,
    tempRange: [24.0, 32.0],
    phRange: [6.5, 8.0],
    optimalAmmonia: 0.5,
    criticalAmmonia: 1.0,
    turbidityRange: [10, 80],
    criticalTurbidity: 160,
    healthyPosition: 'lower-mid',
    emoji: '🐟',
  },
  {
    id: 'catla',
    name: 'Catla',
    scientificName: 'Catla catla',
    type: 'fish',
    // Surface feeder — sensitive to low DO.
    optimalDo: 70,
    criticalDo: 50,
    tempRange: [25.0, 32.0],
    phRange: [7.0, 8.5],
    optimalAmmonia: 0.3,
    criticalAmmonia: 0.8,
    turbidityRange: [10, 70],
    criticalTurbidity: 140,
    healthyPosition: 'top',
    emoji: '🐠',
  },
  {
    id: 'multispecies',
    name: 'Multi-species Pond',
    scientificName: 'Composite pond',
    type: 'fish',
    optimalDo: 65,
    criticalDo: 45,
    tempRange: [24.0, 31.0],
    phRange: [6.5, 8.5],
    optimalAmmonia: 0.4,
    criticalAmmonia: 0.9,
    turbidityRange: [10, 80],
    criticalTurbidity: 160,
    healthyPosition: 'mid',
    emoji: '🐟',
  },
  {
    id: 'mudcrab',
    name: 'Mud Crab',
    scientificName: 'Scylla serrata',
    type: 'crab',
    optimalDo: 65,
    criticalDo: 40,
    tempRange: [28.0, 31.0],
    phRange: [7.5, 8.5],
    optimalAmmonia: 0.4,
    criticalAmmonia: 0.8,
    turbidityRange: [10, 80],
    criticalTurbidity: 160,
    healthyPosition: 'deep-bottom',
    emoji: '🦀',
  },
];

/* Behavior state classifier — DO thresholds are in % saturation */
export type BehaviorState = 0 | 1 | 2; // 0=Healthy, 1=Stress, 2=Critical

export function classifyBehavior(
  species: SpeciesConfig,
  predictedDo: number,
  temperature: number,
  pH: number,
  ammonia?: number,
  turbidity?: number,
): BehaviorState {
  // Critical: any single lethal driver — suffocation, acute ammonia, or
  // water so turbid the animal can't function.
  if (
    predictedDo < species.criticalDo ||
    (ammonia !== undefined && ammonia > species.criticalAmmonia) ||
    (turbidity !== undefined && turbidity > species.criticalTurbidity)
  ) return 2;
  if (
    predictedDo < species.optimalDo ||
    temperature < species.tempRange[0] ||
    temperature > species.tempRange[1] ||
    pH < species.phRange[0] ||
    pH > species.phRange[1] ||
    (ammonia !== undefined && ammonia > species.optimalAmmonia) ||
    (turbidity !== undefined &&
      (turbidity < species.turbidityRange[0] || turbidity > species.turbidityRange[1]))
  ) return 1;
  return 0;
}

export const BEHAVIOR_COLORS: Record<BehaviorState, {
  label: string;
  color: string;
  bg: string;
  dot: string;
}> = {
  0: { label: 'Healthy',      color: '#059669', bg: '#D1FAE5', dot: '#10B981' },
  1: { label: 'Mild Stress',  color: '#D97706', bg: '#FEF3C7', dot: '#F59E0B' },
  2: { label: 'Critical',     color: '#DC2626', bg: '#FEE2E2', dot: '#EF4444' },
};
