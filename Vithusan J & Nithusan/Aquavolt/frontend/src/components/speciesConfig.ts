export interface SpeciesConfig {
  id: string;
  name: string;
  scientificName: string;
  type: 'shrimp' | 'fish' | 'crab' | 'prawn';
  optimalDo: number;
  criticalDo: number;
  tempRange: [number, number];
  phRange: [number, number];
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

/* ═══ THE 10 SPECIES ═══ */
export const SPECIES: SpeciesConfig[] = [
  {
    id: 'vannamei',
    name: 'Whiteleg Shrimp',
    scientificName: 'Litopenaeus vannamei',
    type: 'shrimp',
    optimalDo: 85,
    criticalDo: 75,
    tempRange: [28.0, 32.0],
    phRange: [7.5, 8.5],
    healthyPosition: 'bottom',
    emoji: '🦐',
  },
  {
    id: 'monodon',
    name: 'Black Tiger Shrimp',
    scientificName: 'Penaeus monodon',
    type: 'shrimp',
    optimalDo: 80,
    criticalDo: 70,
    tempRange: [28.0, 30.0],
    phRange: [7.5, 8.5],
    healthyPosition: 'deep-bottom',
    emoji: '🦐',
  },
  {
    id: 'tilapia',
    name: 'Nile Tilapia',
    scientificName: 'Oreochromis niloticus',
    type: 'fish',
    optimalDo: 75,
    criticalDo: 60,
    tempRange: [27.0, 32.0],
    phRange: [6.5, 8.5],
    healthyPosition: 'mid',
    emoji: '🐟',
  },
  {
    id: 'seabass',
    name: 'Asian Seabass',
    scientificName: 'Lates calcarifer (Modha)',
    type: 'fish',
    optimalDo: 85,
    criticalDo: 75,
    tempRange: [26.0, 32.0],
    phRange: [7.0, 8.0],
    healthyPosition: 'top-mid',
    emoji: '🐟',
  },
  {
    id: 'mudcrab',
    name: 'Mud Crab',
    scientificName: 'Scylla serrata',
    type: 'crab',
    optimalDo: 80,
    criticalDo: 65,
    tempRange: [28.0, 31.0],
    phRange: [7.5, 8.5],
    healthyPosition: 'deep-bottom',
    emoji: '🦀',
  },
  {
    id: 'scampi',
    name: 'Giant Prawn',
    scientificName: 'Macrobrachium rosenbergii',
    type: 'prawn',
    optimalDo: 82,
    criticalDo: 75,
    tempRange: [28.0, 30.0],
    phRange: [7.0, 8.5],
    healthyPosition: 'lower-mid',
    emoji: '🦐',
  },
  {
    id: 'milkfish',
    name: 'Milkfish',
    scientificName: 'Chanos chanos',
    type: 'fish',
    optimalDo: 80,
    criticalDo: 65,
    tempRange: [26.0, 32.0],
    phRange: [7.5, 8.3],
    healthyPosition: 'top',
    emoji: '🐟',
  },
  {
    id: 'grouper',
    name: 'Grouper',
    scientificName: 'Epinephelus spp.',
    type: 'fish',
    optimalDo: 85,
    criticalDo: 75,
    tempRange: [27.0, 30.0],
    phRange: [7.5, 8.3],
    healthyPosition: 'bottom',
    emoji: '🐟',
  },
  {
    id: 'snapper',
    name: 'Mangrove Snapper',
    scientificName: 'Lutjanus argentimaculatus',
    type: 'fish',
    optimalDo: 80,
    criticalDo: 70,
    tempRange: [26.0, 30.0],
    phRange: [7.0, 8.0],
    healthyPosition: 'mid',
    emoji: '🐟',
  },
  {
    id: 'pearlspot',
    name: 'Pearlspot',
    scientificName: 'Etroplus suratensis (Karimeen)',
    type: 'fish',
    optimalDo: 75,
    criticalDo: 65,
    tempRange: [26.0, 32.0],
    phRange: [7.0, 8.0],
    healthyPosition: 'mid',
    emoji: '🐟',
  },
];

/* ═══ BEHAVIOR STATE CLASSIFIER ═══ */
export type BehaviorState = 0 | 1 | 2; // 0=Healthy, 1=Stress, 2=Critical

export function classifyBehavior(
  species: SpeciesConfig,
  predictedDo: number,
  temperature: number,
  pH: number,
): BehaviorState {
  // Critical: DO below critical threshold
  if (predictedDo < species.criticalDo) return 2;

  // Mild Stress: DO below optimal OR temp/pH out of bounds
  if (
    predictedDo < species.optimalDo ||
    temperature < species.tempRange[0] ||
    temperature > species.tempRange[1] ||
    pH < species.phRange[0] ||
    pH > species.phRange[1]
  ) return 1;

  // Healthy
  return 0;
}

/* ═══ BEHAVIOR LABELS ═══ */
export const BEHAVIOR_LABELS: Record<BehaviorState, { label: string; color: string; bgClass: string; borderClass: string; textClass: string; dotClass: string }> = {
  0: { label: 'Healthy', color: '#22C55E', bgClass: 'bg-emerald-50', borderClass: 'border-emerald-200', textClass: 'text-emerald-600', dotClass: 'bg-emerald-500' },
  1: { label: 'Mild Stress', color: '#F59E0B', bgClass: 'bg-amber-50', borderClass: 'border-amber-200', textClass: 'text-amber-600', dotClass: 'bg-amber-500' },
  2: { label: 'Critical', color: '#EF4444', bgClass: 'bg-red-50', borderClass: 'border-red-200', textClass: 'text-red-600', dotClass: 'bg-red-500' },
};
