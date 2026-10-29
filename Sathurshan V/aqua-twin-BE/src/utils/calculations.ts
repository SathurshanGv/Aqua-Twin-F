export interface PondMetrics {
  ph: number;
  temperature: number;
  dissolvedOxygen: number;
  ammonia?: number;
  toxicAmmonia?: number;
  nitrite?: number;
  turbidity?: number;
  salinity?: number;
}

type RiskLevelShort = 'low' | 'medium' | 'high';

export interface RiskFactors {
  phRisk: RiskLevelShort;
  oxygenRisk: RiskLevelShort;
  ammoniaRisk?: RiskLevelShort;
  temperatureRisk: RiskLevelShort;
  turbidityRisk?: RiskLevelShort;
  nitriteRisk?: RiskLevelShort;
}

export interface ParamBand {
  min: number;
  max: number;
}

/**
 * Continuous per-parameter score (0–100) for farm readiness.
 * 100 inside the optimal band; linear falloff reaching 0 at hard edges
 * derived from the band width (hardMin = min − 0.75·span, hardMax = max +
 * 0.75·span, clamped ≥ 0 for physically non-negative params).
 * Replaces the coarse {low:100, medium:60, high:20} step scoring.
 */
export function scoreParamContinuous(value: number, band: ParamBand): number {
  const { min, max } = band;
  if (value >= min && value <= max) return 100;
  const span = Math.max(max - min, 0.1);
  if (value < min) {
    const hardMin = Math.max(min - span * 0.75, 0);
    if (hardMin === min) return value >= min ? 100 : 0;
    return Math.max(0, Math.round(100 * (value - hardMin) / (min - hardMin)));
  }
  const hardMax = max + span * 0.75;
  return Math.max(0, Math.round(100 * (hardMax - value) / (hardMax - max)));
}

export interface TrendData {
  ph?: number[];
  dissolvedOxygen?: number[];
  ammonia?: number[];
  temperature?: number[];
  turbidity?: number[];
}

function assessPhRisk(ph: number): RiskLevelShort {
  if (ph < 6.5 || ph > 9) return 'high';
  if (ph < 7 || ph > 8.5) return 'medium';
  return 'low';
}

function assessOxygenRisk(doLevel: number): RiskLevelShort {
  if (doLevel < 4) return 'high';
  if (doLevel < 6) return 'medium';
  return 'low';
}

function assessAmmoniaRisk(ammonia: number): RiskLevelShort {
  if (ammonia > 1) return 'high';
  if (ammonia > 0.5) return 'medium';
  return 'low';
}

/**
 * Unionized (toxic) ammonia fraction of total ammonia nitrogen (TAN) —
 * Emerson et al. (1975) equilibrium chemistry, not a model guess.
 * Ammonia exists as NH4+ (ionized, low toxicity) <=> NH3 (unionized, the
 * gill-crossing lethal form). The fraction explodes with pH and temperature:
 *
 *   pKa(T) = 0.09018 + 2729.92 / T(K)
 *   f_NH3  = 1 / (1 + 10^(pKa - pH))
 *
 * The same TAN is roughly 4x more toxic at pH 8.5 / 30C than pH 7.0 / 25C.
 */
export function unionizedAmmoniaFraction(tempC: number, ph: number): number {
  const tempK = tempC + 273.15;
  const pKa = 0.09018 + 2729.92 / tempK;
  return 1 / (1 + Math.pow(10, pKa - ph));
}

/** Toxic NH3 mg/L = TAN (from the farmer's test kit) x unionized fraction. */
export function toxicAmmoniaMgL(tanMgL: number, tempC: number, ph: number): number {
  return tanMgL * unionizedAmmoniaFraction(tempC, ph);
}

function assessToxicAmmoniaRisk(nh3MgL: number): RiskLevelShort {
  if (nh3MgL > 0.05) return 'high';   // chronic-toxicity line for most finfish
  if (nh3MgL > 0.02) return 'medium'; // sensitive-species caution line
  return 'low';
}

function assessTemperatureRisk(temp: number): RiskLevelShort {
  if (temp < 20 || temp > 32) return 'high';
  if (temp < 24 || temp > 30) return 'medium';
  return 'low';
}

function assessTurbidityRisk(turbidity: number): RiskLevelShort {
  if (turbidity > 120 || turbidity < 5) return 'high';
  if (turbidity > 80 || turbidity < 10) return 'medium';
  return 'low';
}

function assessNitriteRisk(nitrite: number): RiskLevelShort {
  if (nitrite > 0.5) return 'high';
  if (nitrite > 0.3) return 'medium';
  return 'low';
}

export function calculateRisk(metrics: PondMetrics): RiskFactors {
  return {
    phRisk: assessPhRisk(metrics.ph),
    oxygenRisk: assessOxygenRisk(metrics.dissolvedOxygen),
    // Risk factors are computed only for params that were actually measured —
    // an absent sensor shouldn't silently score as 'low'.
    // Derived NH3 is preferred — it is the actually-toxic fraction of TAN.
    ammoniaRisk: metrics.toxicAmmonia !== undefined
      ? assessToxicAmmoniaRisk(metrics.toxicAmmonia)
      : metrics.ammonia !== undefined
        ? assessAmmoniaRisk(metrics.ammonia)
        : undefined,
    temperatureRisk: assessTemperatureRisk(metrics.temperature),
    turbidityRisk: metrics.turbidity !== undefined ? assessTurbidityRisk(metrics.turbidity) : undefined,
    nitriteRisk: metrics.nitrite !== undefined ? assessNitriteRisk(metrics.nitrite) : undefined,
  };
}

/**
 * Calculate a trend penalty (0–15 points) based on the last 3 readings.
 * If a parameter is worsening across readings, apply a penalty.
 */
export function calculateTrendPenalty(trends: TrendData): number {
  let penalty = 0;

  function isWorsening(values: number[], direction: 'up' | 'down'): boolean {
    if (values.length < 2) return false;
    const recent = values.slice(-3);
    if (direction === 'up') {
      return recent.every((v, i) => i === 0 || v > recent[i - 1]);
    }
    return recent.every((v, i) => i === 0 || v < recent[i - 1]);
  }

  // Ammonia going up is bad
  if (trends.ammonia && isWorsening(trends.ammonia, 'up')) penalty += 5;
  // DO going down is bad
  if (trends.dissolvedOxygen && isWorsening(trends.dissolvedOxygen, 'down')) penalty += 5;
  // Turbidity going up past threshold
  if (trends.turbidity && isWorsening(trends.turbidity, 'up') &&
      trends.turbidity[trends.turbidity.length - 1] > 60) penalty += 3;
  // pH drifting far from neutral
  if (trends.ph && isWorsening(trends.ph, 'up') &&
      trends.ph[trends.ph.length - 1] > 8.5) penalty += 2;

  return Math.min(penalty, 15);
}

/**
 * Stability bonus (0–10 points) if all key parameters have stayed within
 * acceptable ranges for all provided readings (last 24h).
 */
export function calculateStabilityBonus(trends: TrendData): number {
  const isStable = (values: number[] | undefined, lo: number, hi: number): boolean => {
    if (!values || values.length < 2) return false;
    return values.every((v) => v >= lo && v <= hi);
  };

  let bonus = 0;
  if (isStable(trends.dissolvedOxygen, 5, 12)) bonus += 3;
  if (isStable(trends.ph, 7.0, 8.5)) bonus += 3;
  if (isStable(trends.ammonia, 0, 0.5)) bonus += 2;
  if (isStable(trends.temperature, 24, 31)) bonus += 2;

  return bonus;
}

/**
 * Enhanced farm readiness score using weighted parameters + trend analysis.
 *
 * Weights (updated):
 *  - Dissolved Oxygen: 30%
 *  - Ammonia:          20%
 *  - pH:               20%
 *  - Temperature:      15%
 *  - Turbidity:        10%
 *  - Nitrite:           5%
 * Then ± trend penalty / stability bonus.
 */
export function calculateFarmReadinessScore(metrics: PondMetrics, trends?: TrendData): number {
  const risk = calculateRisk(metrics);

  const scoreMap: Record<string, number> = { low: 100, medium: 60, high: 20 };

  // Weights are renormalized over the params actually present, so a missing
  // sensor neither inflates nor deflates the score.
  const entries: [RiskLevelShort, number][] = [
    [risk.oxygenRisk, 30],
    [risk.phRisk, 20],
    [risk.temperatureRisk, 15],
    ...(risk.ammoniaRisk ? ([[risk.ammoniaRisk, 20]] as [RiskLevelShort, number][]) : []),
    ...(risk.turbidityRisk ? ([[risk.turbidityRisk, 10]] as [RiskLevelShort, number][]) : []),
    ...(risk.nitriteRisk ? ([[risk.nitriteRisk, 5]] as [RiskLevelShort, number][]) : []),
  ];
  const totalWeight = entries.reduce((s, [, w]) => s + w, 0);
  const baseScore = entries.reduce((s, [r, w]) => s + scoreMap[r] * w, 0) / totalWeight;

  const trendPenalty = trends ? calculateTrendPenalty(trends) : 0;
  const stabilityBonus = trends ? calculateStabilityBonus(trends) : 0;

  const finalScore = baseScore - trendPenalty + stabilityBonus;
  return Math.round(Math.max(0, Math.min(100, finalScore)));
}

export function overallRiskLevel(risk: RiskFactors): 'low' | 'medium' | 'high' | 'critical' {
  const allLevels = [
    risk.phRisk,
    risk.oxygenRisk,
    risk.temperatureRisk,
    ...(risk.ammoniaRisk ? [risk.ammoniaRisk] : []),
    ...(risk.turbidityRisk ? [risk.turbidityRisk] : []),
    ...(risk.nitriteRisk ? [risk.nitriteRisk] : []),
  ];
  if (allLevels.filter((l) => l === 'high').length >= 2) return 'critical';
  if (allLevels.includes('high')) return 'high';
  if (allLevels.filter((l) => l === 'medium').length >= 2) return 'medium';
  return 'low';
}
