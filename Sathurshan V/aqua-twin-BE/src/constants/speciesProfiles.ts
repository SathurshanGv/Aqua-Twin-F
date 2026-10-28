// Species profiles shared by the advisor prompt + farm readiness scoring.
// Bands are the optimal ranges — DO in mg/L, ammonia in mg/L, temp in °C.

export interface SpeciesProfile {
  name: string;
  optimalPh: { min: number; max: number };
  optimalTemperature: { min: number; max: number };
  optimalDissolvedOxygen: { min: number; max: number };
  optimalAmmonia: { min: number; max: number };
  description: string;
}

export const SPECIES_PROFILES: Record<string, SpeciesProfile> = {
  tilapia: { name: 'Nile Tilapia', optimalPh: { min: 6.5, max: 8.5 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.5 }, description: 'Hardy freshwater fish, widely farmed in tropical regions.' },
  catfish: { name: 'African Catfish', optimalPh: { min: 6.5, max: 8.0 }, optimalTemperature: { min: 25, max: 30 }, optimalDissolvedOxygen: { min: 3.5, max: 7.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Fast-growing, air-breathing catfish tolerant of low DO.' },
  carp: { name: 'Common Carp', optimalPh: { min: 6.5, max: 9.0 }, optimalTemperature: { min: 20, max: 30 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.6 }, description: 'Omnivorous and adaptable to various water conditions.' },
  murrel: { name: 'Murrel (Channa striata)', optimalPh: { min: 6.5, max: 8.0 }, optimalTemperature: { min: 24, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.5 }, description: 'Air-breathing predatory fish. Tolerant of low DO. Station 1 — Guntur, AP.' },
  catla: { name: 'Catla (Catla catla)', optimalPh: { min: 7.0, max: 8.5 }, optimalTemperature: { min: 25, max: 32 }, optimalDissolvedOxygen: { min: 5.0, max: 12.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Fast-growing surface feeder. Sensitive to low DO. Station 2 — Guntur, AP.' },
  multispecies: { name: 'Multi-species Pond', optimalPh: { min: 6.5, max: 8.5 }, optimalTemperature: { min: 24, max: 31 }, optimalDissolvedOxygen: { min: 5.0, max: 10.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Mixed species pond. Uses composite thresholds. Station 3 — Guntur, AP.' },
  vannamei: { name: 'Whiteleg Shrimp', optimalPh: { min: 7.5, max: 8.5 }, optimalTemperature: { min: 28, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Pacific whiteleg shrimp. Widely farmed in brackish water. Sensitive to low DO.' },
  monodon: { name: 'Black Tiger Shrimp', optimalPh: { min: 7.5, max: 8.5 }, optimalTemperature: { min: 28, max: 30 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Giant tiger prawn. High-value brackish water species. Fast-growing.' },
  seabass: { name: 'Asian Seabass', optimalPh: { min: 7.0, max: 8.0 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Barramundi. Euryhaline — tolerates fresh and brackish water. Premium market fish.' },
  mudcrab: { name: 'Mud Crab', optimalPh: { min: 7.5, max: 8.5 }, optimalTemperature: { min: 28, max: 31 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Scylla serrata. Mangrove crab. Bottom-dwelling, high market demand.' },
  scampi: { name: 'Giant Prawn', optimalPh: { min: 7.0, max: 8.5 }, optimalTemperature: { min: 28, max: 30 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Macrobrachium rosenbergii. Freshwater prawn. Lower-mid water dweller.' },
  milkfish: { name: 'Milkfish', optimalPh: { min: 7.5, max: 8.3 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Chanos chanos. Brackish/freshwater. Surface feeder. Tolerates wide salinity.' },
  grouper: { name: 'Grouper', optimalPh: { min: 7.5, max: 8.3 }, optimalTemperature: { min: 27, max: 30 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Epinephelus spp. Reef fish. Bottom dweller. High-value export species.' },
  snapper: { name: 'Mangrove Snapper', optimalPh: { min: 7.0, max: 8.0 }, optimalTemperature: { min: 26, max: 30 }, optimalDissolvedOxygen: { min: 5.0, max: 9.0 }, optimalAmmonia: { min: 0, max: 0.3 }, description: 'Lutjanus argentimaculatus. Euryhaline. Mid-water. Popular in Asian markets.' },
  pearlspot: { name: 'Pearlspot', optimalPh: { min: 7.0, max: 8.0 }, optimalTemperature: { min: 26, max: 32 }, optimalDissolvedOxygen: { min: 4.0, max: 8.0 }, optimalAmmonia: { min: 0, max: 0.4 }, description: 'Etroplus suratensis (Karimeen). Brackish water. State fish of Kerala.' },
};

// Generic fallback bands — used when a pond has no speciesKey configured.
export const GENERIC_PROFILE: SpeciesProfile = {
  name: 'Generic Pond',
  optimalPh: { min: 7.0, max: 8.5 },
  optimalTemperature: { min: 24, max: 31 },
  optimalDissolvedOxygen: { min: 5.0, max: 12.0 },
  optimalAmmonia: { min: 0, max: 0.5 },
  description: 'Default tropical pond bands when no species is configured.',
};

export function getSpeciesProfile(speciesKey?: string): SpeciesProfile {
  return (speciesKey && SPECIES_PROFILES[speciesKey.toLowerCase()]) || GENERIC_PROFILE;
}
