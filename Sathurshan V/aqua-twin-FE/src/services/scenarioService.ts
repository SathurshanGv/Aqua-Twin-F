import type { PondState, ScenarioAdjustment, ScenarioResult, ProjectedEffect, RiskLevel } from '../types';
import { getRiskLevel, getOverallSpeciesRisk, getSpeciesRiskLevel } from '../constants/thresholds';

/**
 * Local What-If Scenario Simulation Engine
 * Projects pond state based on current readings + user adjustments.
 * Uses simple aquaculture heuristics — no backend required.
 */

interface SimulationState {
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  ammonia: number;
  turbidity: number;
  nitrate?: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeProjectedEffect(
  param: string,
  before: number,
  after: number
): ProjectedEffect {
  const diff = after - before;
  const pct = before === 0 ? 0 : Math.abs((diff / before) * 100);
  const direction = diff > 0.01 ? 'increase' : diff < -0.01 ? 'decrease' : 'stable';

  const rationaleMap: Record<string, string> = {
    temperature: diff > 0
      ? 'Heat input or reduced water exchange raised temperature.'
      : 'Cooling or increased flow lowered temperature.',
    ph: diff > 0
      ? 'Alkaline input or photosynthesis increased pH.'
      : 'Acidification or respiration dropped pH.',
    dissolvedOxygen: diff > 0
      ? 'Aeration or photosynthesis boosted oxygen.'
      : 'Higher metabolism or reduced aeration depleted oxygen.',
    ammonia: diff > 0
      ? 'Increased feeding or stock density raised ammonia.'
      : 'Dilution or nitrification reduced ammonia.',
    turbidity: diff > 0
      ? 'More suspended solids or algae increased turbidity.'
      : 'Settling or filtration cleared water.',
    nitrate: diff > 0
      ? 'Nitrification progressed, raising nitrate.'
      : 'Uptake or water change lowered nitrate.',
  };

  return {
    direction,
    magnitudePercent: Math.round(pct * 10) / 10,
    rationale: rationaleMap[param] ?? 'Parameter shifted due to scenario conditions.',
  };
}

export function runLocalScenario(
  baseState: PondState,
  adjustments: ScenarioAdjustment,
  durationHours: number
): ScenarioResult {
  const decay = Math.min(durationHours / 24, 1); // 0-1 scale over 24h

  const predicted: SimulationState = {
    temperature: baseState.temperature,
    ph: baseState.ph,
    dissolvedOxygen: baseState.dissolvedOxygen,
    // Unmeasured params get documented simulation baselines.
    ammonia: baseState.ammonia ?? 0.1,
    turbidity: baseState.turbidity ?? 20,
    nitrate: baseState.nitrate,
  };

  // --- Apply adjustments ---

  // Feeding rate % change → ammonia up, DO down, turbidity up
  if (adjustments.feedingRatePercentChange) {
    const feedFactor = adjustments.feedingRatePercentChange / 100;
    predicted.ammonia = clamp(
      predicted.ammonia * (1 + feedFactor * 0.6 * decay),
      0,
      5
    );
    predicted.dissolvedOxygen = clamp(
      predicted.dissolvedOxygen * (1 - feedFactor * 0.25 * decay),
      0,
      20
    );
    predicted.turbidity = clamp(
      predicted.turbidity * (1 + feedFactor * 0.15 * decay),
      0,
      200
    );
  }

  // Aeration hours change → DO directly affected
  if (adjustments.aerationHoursChange) {
    const aerationFactor = Math.abs(adjustments.aerationHoursChange) / 12;
    const direction = adjustments.aerationHoursChange < 0 ? -1 : 1;
    predicted.dissolvedOxygen = clamp(
      predicted.dissolvedOxygen + direction * aerationFactor * 3 * decay,
      0,
      20
    );
  }

  // Stock density % change → DO down, ammonia up
  if (adjustments.stockDensityPercentChange) {
    const densityFactor = adjustments.stockDensityPercentChange / 100;
    predicted.dissolvedOxygen = clamp(
      predicted.dissolvedOxygen * (1 - densityFactor * 0.3 * decay),
      0,
      20
    );
    predicted.ammonia = clamp(
      predicted.ammonia * (1 + densityFactor * 0.4 * decay),
      0,
      5
    );
  }

  // Temperature offset → direct shift
  if (adjustments.temperatureOffsetCelsius) {
    predicted.temperature = clamp(
      predicted.temperature + adjustments.temperatureOffsetCelsius * decay,
      10,
      45
    );
    // Higher temp → DO drops (inverse solubility)
    if (adjustments.temperatureOffsetCelsius > 0) {
      predicted.dissolvedOxygen = clamp(
        predicted.dissolvedOxygen - adjustments.temperatureOffsetCelsius * 0.15 * decay,
        0,
        20
      );
    }
  }

  // Turbidity offset → direct shift
  if (adjustments.turbidityOffsetNTU) {
    predicted.turbidity = clamp(
      predicted.turbidity + adjustments.turbidityOffsetNTU * decay,
      0,
      200
    );
  }

  // pH offset → direct shift
  if (adjustments.phOffset) {
    predicted.ph = clamp(
      predicted.ph + adjustments.phOffset * decay,
      4,
      10
    );
  }

  // Dissolved oxygen offset → direct shift
  if (adjustments.dissolvedOxygenOffset) {
    predicted.dissolvedOxygen = clamp(
      predicted.dissolvedOxygen + adjustments.dissolvedOxygenOffset * decay,
      0,
      20
    );
  }

  // Ammonia offset → direct shift
  if (adjustments.ammoniaOffset) {
    predicted.ammonia = clamp(
      predicted.ammonia + adjustments.ammoniaOffset * decay,
      0,
      5
    );
  }

  // Nitrate offset → direct shift
  if (adjustments.nitrateOffset) {
    predicted.nitrate = clamp(
      (predicted.nitrate ?? 0) + adjustments.nitrateOffset * decay,
      0,
      200
    );
  }

  // --- Build projected effects ---
  const projectedEffects: Record<string, ProjectedEffect> = {};
  (Object.keys(predicted) as (keyof SimulationState)[]).forEach((key) => {
    const before = baseState[key] ?? 0;
    const after = predicted[key] ?? 0;
    if (Math.abs(after - before) > 0.001) {
      projectedEffects[key] = computeProjectedEffect(key, before, after);
    }
  });

  // --- Determine risk (species-aware) ---
  const speciesKey = adjustments.speciesKey ?? 'tilapia';
  const overallRisk = getOverallSpeciesRisk(predicted, speciesKey);

  // Get species-specific optimal ranges for detailed parameter checks
  const doRisk = getSpeciesRiskLevel('optimalDissolvedOxygen', predicted.dissolvedOxygen, speciesKey);
  const ammoniaRisk = getSpeciesRiskLevel('optimalAmmonia', predicted.ammonia, speciesKey);
  const tempRisk = getSpeciesRiskLevel('optimalTemperature', predicted.temperature, speciesKey);
  const phRisk = getSpeciesRiskLevel('optimalPh', predicted.ph, speciesKey);

  // --- Recommendation (species-aware) ---
  const recommendations: string[] = [];
  if (doRisk === 'critical' || doRisk === 'high') {
    recommendations.push('Turn on aerators immediately. Oxygen is critically low for this species.');
  }
  if (ammoniaRisk === 'critical' || ammoniaRisk === 'high') {
    recommendations.push('Stop feeding and do a partial water change. Ammonia is toxic for this species.');
  }
  if (tempRisk === 'critical' || tempRisk === 'high') {
    recommendations.push('Shade the pond or increase water flow. Temperature is dangerously high for this species.');
  }
  if (phRisk === 'critical' || phRisk === 'high') {
    recommendations.push('Check lime dosing. pH is outside safe range for this species.');
  }
  if (recommendations.length === 0) {
    recommendations.push(`Conditions remain manageable for ${speciesKey}. Continue routine monitoring.`);
  }

  return {
    scenarioId: `local-${Date.now()}`,
    baseState: { ...baseState },
    predictedState: {
      ...predicted,
      pondId: baseState.pondId,
      farmId: baseState.farmId,
      timestamp: new Date().toISOString(),
      source: 'simulated',
    },
    riskLevel: overallRisk,
    confidence: 0.75,
    recommendation: recommendations.join(' '),
    projectedEffects,
    createdAt: new Date().toISOString(),
    speciesKey,
  };
}
