export interface PondMetrics {
  ph: number;
  temperature: number;
  dissolvedOxygen: number;
  ammonia: number;
  nitrite: number;
  turbidity: number;
  salinity?: number;
}

type RiskLevelShort = 'low' | 'medium' | 'high';

export interface RiskFactors {
  phRisk: RiskLevelShort;
  oxygenRisk: RiskLevelShort;
  ammoniaRisk: RiskLevelShort;
  temperatureRisk: RiskLevelShort;
  turbidityRisk?: RiskLevelShort;
  nitriteRisk?: RiskLevelShort;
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
    ammoniaRisk: assessAmmoniaRisk(metrics.ammonia),
    temperatureRisk: assessTemperatureRisk(metrics.temperature),
    turbidityRisk: assessTurbidityRisk(metrics.turbidity),
    nitriteRisk: assessNitriteRisk(metrics.nitrite),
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

  const weights = { oxygen: 30, ammonia: 20, ph: 20, temperature: 15, turbidity: 10, nitrite: 5 };
  const scoreMap: Record<string, number> = { low: 100, medium: 60, high: 20 };

  const baseScore =
    (scoreMap[risk.oxygenRisk] * weights.oxygen +
      scoreMap[risk.ammoniaRisk] * weights.ammonia +
      scoreMap[risk.phRisk] * weights.ph +
      scoreMap[risk.temperatureRisk] * weights.temperature +
      scoreMap[risk.turbidityRisk ?? 'low'] * weights.turbidity +
      scoreMap[risk.nitriteRisk ?? 'low'] * weights.nitrite) /
    100;

  const trendPenalty = trends ? calculateTrendPenalty(trends) : 0;
  const stabilityBonus = trends ? calculateStabilityBonus(trends) : 0;

  const finalScore = baseScore - trendPenalty + stabilityBonus;
  return Math.round(Math.max(0, Math.min(100, finalScore)));
}

export function overallRiskLevel(risk: RiskFactors): 'low' | 'medium' | 'high' | 'critical' {
  const primaryLevels = [risk.phRisk, risk.oxygenRisk, risk.ammoniaRisk, risk.temperatureRisk];
  const allLevels = [
    ...primaryLevels,
    ...(risk.turbidityRisk ? [risk.turbidityRisk] : []),
    ...(risk.nitriteRisk ? [risk.nitriteRisk] : []),
  ];
  if (allLevels.filter((l) => l === 'high').length >= 2) return 'critical';
  if (allLevels.includes('high')) return 'high';
  if (allLevels.filter((l) => l === 'medium').length >= 2) return 'medium';
  return 'low';
}
