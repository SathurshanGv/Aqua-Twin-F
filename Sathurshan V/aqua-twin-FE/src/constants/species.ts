export interface SpeciesProfile {
  name: string;
  optimalPh: { min: number; max: number };
  optimalTemperature: { min: number; max: number };
  optimalDissolvedOxygen: { min: number; max: number };
  optimalAmmonia: { min: number; max: number };
  optimalNitrite: { min: number; max: number };
  optimalTurbidity: { min: number; max: number };
  optimalSalinity?: { min: number; max: number };
  description: string;
}

export interface StationProfile {
  stationId: string;
  speciesKey: string;
  displayName: string;
  icon: string;
}

export const STATION_MAP: StationProfile[] = [
  { stationId: 'station1', speciesKey: 'murrel',       displayName: 'Murrel (Channa striata)',    icon: '🐟' },
  { stationId: 'station2', speciesKey: 'catla',        displayName: 'Catla (Catla catla)',        icon: '🐠' },
  { stationId: 'station3', speciesKey: 'multispecies', displayName: 'Multi-species Pond',         icon: '🌊' },
  // Aquavolt species (integrated)
  { stationId: 'aquavolt-1', speciesKey: 'vannamei',  displayName: 'Whiteleg Shrimp',           icon: '🦐' },
  { stationId: 'aquavolt-2', speciesKey: 'monodon',   displayName: 'Black Tiger Shrimp',        icon: '🦐' },
  { stationId: 'aquavolt-3', speciesKey: 'tilapia',   displayName: 'Nile Tilapia',              icon: '🐟' },
  { stationId: 'aquavolt-4', speciesKey: 'seabass',   displayName: 'Asian Seabass',             icon: '🐟' },
  { stationId: 'aquavolt-5', speciesKey: 'mudcrab',  displayName: 'Mud Crab',                  icon: '🦀' },
  { stationId: 'aquavolt-6', speciesKey: 'scampi',    displayName: 'Giant Prawn',               icon: '🦐' },
  { stationId: 'aquavolt-7', speciesKey: 'milkfish', displayName: 'Milkfish',                  icon: '🐟' },
  { stationId: 'aquavolt-8', speciesKey: 'grouper',  displayName: 'Grouper',                   icon: '🐟' },
  { stationId: 'aquavolt-9', speciesKey: 'snapper',  displayName: 'Mangrove Snapper',           icon: '🐟' },
  { stationId: 'aquavolt-10', speciesKey: 'pearlspot', displayName: 'Pearlspot',               icon: '🐟' },
];

export function getStationForSpecies(speciesKey: string): string {
  return STATION_MAP.find((s) => s.speciesKey === speciesKey)?.stationId ?? 'station1';
}

export const FishSpecies: Record<string, SpeciesProfile> = {
  tilapia: {
    name: 'Nile Tilapia',
    optimalPh: { min: 6.5, max: 8.5 },
    optimalTemperature: { min: 26, max: 32 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.5 },
    optimalNitrite: { min: 0, max: 0.2 },
    optimalTurbidity: { min: 0, max: 40 },
    description: 'Hardy freshwater fish, widely farmed in tropical regions.',
  },
  catfish: {
    name: 'African Catfish',
    optimalPh: { min: 6.5, max: 8.0 },
    optimalTemperature: { min: 25, max: 30 },
    optimalDissolvedOxygen: { min: 3.5, max: 7.0 },
    optimalAmmonia: { min: 0, max: 0.4 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 0, max: 50 },
    description: 'Fast-growing, air-breathing catfish tolerant of low DO.',
  },
  carp: {
    name: 'Common Carp',
    optimalPh: { min: 6.5, max: 9.0 },
    optimalTemperature: { min: 20, max: 30 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.6 },
    optimalNitrite: { min: 0, max: 0.25 },
    optimalTurbidity: { min: 0, max: 60 },
    description: 'Omnivorous and adaptable to various water conditions.',
  },
  murrel: {
    name: 'Murrel (Channa striata)',
    optimalPh: { min: 6.5, max: 8.0 },
    optimalTemperature: { min: 24, max: 32 },
    optimalDissolvedOxygen: { min: 4.0, max: 9.0 },
    optimalAmmonia: { min: 0, max: 0.5 },
    optimalNitrite: { min: 0, max: 0.2 },
    optimalTurbidity: { min: 10, max: 80 },
    description: 'Air-breathing predatory fish. Tolerant of low DO. Station 1 — Guntur, AP.',
  },
  catla: {
    name: 'Catla (Catla catla)',
    optimalPh: { min: 7.0, max: 8.5 },
    optimalTemperature: { min: 25, max: 32 },
    optimalDissolvedOxygen: { min: 5.0, max: 12.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 10, max: 70 },
    description: 'Fast-growing surface feeder. Sensitive to low DO. Station 2 — Guntur, AP.',
  },
  multispecies: {
    name: 'Multi-species Pond',
    optimalPh: { min: 6.5, max: 8.5 },
    optimalTemperature: { min: 24, max: 31 },
    optimalDissolvedOxygen: { min: 5.0, max: 10.0 },
    optimalAmmonia: { min: 0, max: 0.4 },
    optimalNitrite: { min: 0, max: 0.2 },
    optimalTurbidity: { min: 10, max: 80 },
    description: 'Mixed species pond. Uses composite thresholds. Station 3 — Guntur, AP.',
  },
  // ── Aquavolt species (integrated) ──
  // DO ranges in mg/L, derived from Aquavolt's DO% via (DO% / 100) × saturation(28°C) ≈ 8.0 mg/L.
  vannamei: {
    name: 'Whiteleg Shrimp',
    optimalPh: { min: 7.5, max: 8.5 },
    optimalTemperature: { min: 28, max: 32 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.1 },
    optimalTurbidity: { min: 10, max: 60 },
    optimalSalinity: { min: 5, max: 35 },
    description: 'Pacific whiteleg shrimp. Widely farmed in brackish water. Sensitive to low DO.',
  },
  monodon: {
    name: 'Black Tiger Shrimp',
    optimalPh: { min: 7.5, max: 8.5 },
    optimalTemperature: { min: 28, max: 30 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.1 },
    optimalTurbidity: { min: 10, max: 60 },
    optimalSalinity: { min: 10, max: 35 },
    description: 'Giant tiger prawn. High-value brackish water species. Fast-growing.',
  },
  seabass: {
    name: 'Asian Seabass',
    optimalPh: { min: 7.0, max: 8.0 },
    optimalTemperature: { min: 26, max: 32 },
    optimalDissolvedOxygen: { min: 5.0, max: 9.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 10, max: 50 },
    optimalSalinity: { min: 0, max: 40 },
    description: 'Barramundi. Euryhaline — tolerates fresh and brackish water. Premium market fish.',
  },
  mudcrab: {
    name: 'Mud Crab',
    optimalPh: { min: 7.5, max: 8.5 },
    optimalTemperature: { min: 28, max: 31 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.4 },
    optimalNitrite: { min: 0, max: 0.2 },
    optimalTurbidity: { min: 10, max: 80 },
    optimalSalinity: { min: 10, max: 35 },
    description: 'Scylla serrata. Mangrove crab. Bottom-dwelling, high market demand.',
  },
  scampi: {
    name: 'Giant Prawn',
    optimalPh: { min: 7.0, max: 8.5 },
    optimalTemperature: { min: 28, max: 30 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 10, max: 60 },
    description: 'Macrobrachium rosenbergii. Freshwater prawn. Lower-mid water dweller.',
  },
  milkfish: {
    name: 'Milkfish',
    optimalPh: { min: 7.5, max: 8.3 },
    optimalTemperature: { min: 26, max: 32 },
    optimalDissolvedOxygen: { min: 5.0, max: 9.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 10, max: 50 },
    optimalSalinity: { min: 0, max: 40 },
    description: 'Chanos chanos. Brackish/freshwater. Surface feeder. Tolerates wide salinity.',
  },
  grouper: {
    name: 'Grouper',
    optimalPh: { min: 7.5, max: 8.3 },
    optimalTemperature: { min: 27, max: 30 },
    optimalDissolvedOxygen: { min: 5.0, max: 9.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 10, max: 50 },
    optimalSalinity: { min: 15, max: 35 },
    description: 'Epinephelus spp. Reef fish. Bottom dweller. High-value export species.',
  },
  snapper: {
    name: 'Mangrove Snapper',
    optimalPh: { min: 7.0, max: 8.0 },
    optimalTemperature: { min: 26, max: 30 },
    optimalDissolvedOxygen: { min: 5.0, max: 9.0 },
    optimalAmmonia: { min: 0, max: 0.3 },
    optimalNitrite: { min: 0, max: 0.15 },
    optimalTurbidity: { min: 10, max: 50 },
    optimalSalinity: { min: 0, max: 40 },
    description: 'Lutjanus argentimaculatus. Euryhaline. Mid-water. Popular in Asian markets.',
  },
  pearlspot: {
    name: 'Pearlspot',
    optimalPh: { min: 7.0, max: 8.0 },
    optimalTemperature: { min: 26, max: 32 },
    optimalDissolvedOxygen: { min: 4.0, max: 8.0 },
    optimalAmmonia: { min: 0, max: 0.4 },
    optimalNitrite: { min: 0, max: 0.2 },
    optimalTurbidity: { min: 10, max: 60 },
    optimalSalinity: { min: 0, max: 20 },
    description: 'Etroplus suratensis (Karimeen). Brackish water. State fish of Kerala.',
  },
};
