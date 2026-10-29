import type { RiskLevel } from '../types';
import { FishSpecies, type SpeciesProfile } from './species';

interface Range {
  good: [number, number];
  warning: [number, number];
  high: [number, number];
}

/** Tilapia / Carp friendly thresholds (mg/L, °C, NTU, pH) */
export const ParameterThresholds: Record<string, Range> = {
  ph: {
    good: [6.5, 8.5],
    warning: [6.0, 9.0],
    high: [0, 14],
  },
  temperature: {
    good: [24, 30],
    warning: [20, 35],
    high: [15, 40],
  },
  dissolvedOxygen: {
    good: [5.0, 12.0],
    warning: [3.0, 15.0],
    high: [0, 20.0],
  },
  ammonia: {
    good: [0, 0.25],
    warning: [0, 0.5],
    high: [0, 2.0],
  },
  // Unionized NH3 (derived from TAN) — much tighter than the TAN-scale band:
  // 0.02 sensitive-species caution, 0.05 chronic-toxicity line, 0.1 acute.
  toxicAmmonia: {
    good: [0, 0.02],
    warning: [0, 0.05],
    high: [0, 0.1],
  },
  nitrite: {
    good: [0, 0.1],
    warning: [0, 0.3],
    high: [0, 0.5],
  },
  nitrate: {
    good: [0, 10.0],
    warning: [0, 25.0],
    high: [0, 50.0],
  },
  turbidity: {
    good: [0, 20],
    warning: [0, 50],
    high: [0, 200],
  },
};

/**
 * Return risk level for a parameter value.
 * green = safe, yellow = warning, red = critical
 */
export function getRiskLevel(parameter: string, value: number): RiskLevel {
  const t = ParameterThresholds[parameter];
  if (!t) return 'low';

  if (value >= t.good[0] && value <= t.good[1]) return 'low';
  if (value >= t.warning[0] && value <= t.warning[1]) return 'medium';
  if (value >= t.high[0] && value <= t.high[1]) return 'high';
  return 'critical';
}

/** Farmer-friendly label for a risk level */
export function getRiskLabel(level: RiskLevel): string {
  switch (level) {
    case 'low':
      return 'Good';
    case 'medium':
      return 'Warning';
    case 'high':
      return 'Risk';
    case 'critical':
      return 'Critical';
  }
}

/** Tailwind color class for a risk level */
export function getRiskColorClass(level: RiskLevel): string {
  switch (level) {
    case 'low':
      return 'text-emerald-600';
    case 'medium':
      return 'text-amber-600';
    case 'high':
      return 'text-orange-600';
    case 'critical':
      return 'text-red-600';
  }
}

/** Get a short advice string for a parameter in warning/critical state */
export function getParameterAdvice(parameter: string, value: number): string {
  const risk = getRiskLevel(parameter, value);
  if (risk === 'low') return '';

  const advice: Record<string, string> = {
    ph: 'Check lime dosing. pH is outside safe range.',
    temperature: 'Shade pond or increase water flow. Temperature is extreme.',
    dissolvedOxygen: 'Turn on aerators immediately. Oxygen is too low.',
    ammonia: 'Stop feeding. Do a partial water change. Ammonia is toxic.',
    toxicAmmonia: 'Toxic ammonia rising — reduce feeding and do a partial water change. High pH/heat makes it worse.',
    nitrate: 'Reduce feeding and improve filtration.',
    turbidity: 'Check for algae bloom or suspended solids.',
  };

  return advice[parameter] ?? 'Check this parameter immediately.';
}

// ─────────────────────────────────────────────
// Species-aware risk assessment
// ─────────────────────────────────────────────

/** Map species key to species profile for risk assessment */
export function getSpeciesProfile(speciesKey: string): SpeciesProfile | null {
  return FishSpecies[speciesKey] ?? null;
}

/** Get risk level for a parameter value based on species-specific optimal ranges */
export function getSpeciesRiskLevel(
  parameter: keyof SpeciesProfile,
  value: number,
  speciesKey: string
): RiskLevel {
  const profile = getSpeciesProfile(speciesKey);
  if (!profile || !(parameter in profile)) {
    // Fall back to generic thresholds
    return getRiskLevel(parameter as string, value);
  }

  const range = profile[parameter] as { min: number; max: number };
  const { min, max } = range;

  // Calculate tolerance bands (20% outside optimal range = warning, 40% = high risk)
  const rangeSize = max - min;
  const warningBuffer = rangeSize * 0.2;
  const criticalBuffer = rangeSize * 0.4;

  const warningMin = min - warningBuffer;
  const warningMax = max + warningBuffer;
  const criticalMin = min - criticalBuffer;
  const criticalMax = max + criticalBuffer;

  if (value >= min && value <= max) return 'low';
  if (value >= warningMin && value <= warningMax) return 'medium';
  if (value >= criticalMin && value <= criticalMax) return 'high';
  return 'critical';
}

/** Get overall risk level for a pond state based on species */
export function getOverallSpeciesRisk(
  state: {
    temperature: number;
    ph: number;
    dissolvedOxygen: number;
    ammonia: number;
    turbidity?: number;
    nitrite?: number;
  },
  speciesKey: string
): RiskLevel {
  const risks: RiskLevel[] = [
    getSpeciesRiskLevel('optimalTemperature', state.temperature, speciesKey),
    getSpeciesRiskLevel('optimalPh', state.ph, speciesKey),
    getSpeciesRiskLevel('optimalDissolvedOxygen', state.dissolvedOxygen, speciesKey),
    getSpeciesRiskLevel('optimalAmmonia', state.ammonia, speciesKey),
  ];

  if (state.turbidity !== undefined) {
    risks.push(getSpeciesRiskLevel('optimalTurbidity', state.turbidity, speciesKey));
  }
  if (state.nitrite !== undefined) {
    risks.push(getSpeciesRiskLevel('optimalNitrite', state.nitrite, speciesKey));
  }

  const riskPriority: Record<RiskLevel, number> = {
    low: 0,
    medium: 1,
    high: 2,
    critical: 3,
  };

  const maxPriority = Math.max(...risks.map((r) => riskPriority[r]));
  return maxPriority === 3 ? 'critical' : maxPriority === 2 ? 'high' : maxPriority === 1 ? 'medium' : 'low';
}
