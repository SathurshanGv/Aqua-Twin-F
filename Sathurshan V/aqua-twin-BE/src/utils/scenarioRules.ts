import { PondState, ScenarioAdjustment, ScenarioResult, ProjectedEffect } from '../types';
import { calculateRisk, overallRiskLevel } from './calculations';

interface RuleBasedPrediction {
  predictedState: Partial<PondState>;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  recommendation: string;
  projectedEffects: Record<string, ProjectedEffect>;
}

export function runRuleBasedScenario(
  currentState: PondState,
  adjustments: ScenarioAdjustment,
  durationHours: number
): RuleBasedPrediction {
  let ph = currentState.ph;
  let dissolvedOxygen = currentState.dissolvedOxygen;
  // Unmeasured params get documented simulation baselines (not stored anywhere).
  let ammonia = currentState.ammonia ?? 0.1;
  let temperature = currentState.temperature;
  let turbidity = currentState.turbidity ?? 20;
  let nitrite = currentState.nitrite ?? 0;

  const projectedEffects: Record<string, ProjectedEffect> = {};
  const periodCount = durationHours / 6;

  // --- Feeding rate change ---
  if (adjustments.feedingRatePercentChange !== undefined && adjustments.feedingRatePercentChange !== 0) {
    const feedChange = adjustments.feedingRatePercentChange / 100;
    const ammoniaIncrease = feedChange > 0 ? 0.03 * feedChange * periodCount : 0;
    const doDecrease = feedChange > 0 ? 0.02 * feedChange * periodCount : -0.01 * Math.abs(feedChange) * periodCount;
    const turbidityIncrease = feedChange > 0 ? 0.5 * feedChange * periodCount : 0;

    ammonia = clamp(ammonia + ammoniaIncrease, 0, 5);
    dissolvedOxygen = clamp(dissolvedOxygen - doDecrease, 0, 20);
    turbidity = clamp(turbidity + turbidityIncrease, 0, 200);

    projectedEffects['ammonia'] = effect(
      feedChange > 0 ? 'increase' : 'decrease',
      Math.round(Math.abs(ammoniaIncrease / (currentState.ammonia || 0.1)) * 100),
      feedChange > 0
        ? 'Higher feeding increases organic waste decomposition, raising ammonia levels.'
        : 'Reduced feeding lowers organic load, decreasing ammonia production.'
    );
    projectedEffects['dissolvedOxygen'] = effect(
      feedChange > 0 ? 'decrease' : 'increase',
      Math.round(Math.abs(doDecrease / currentState.dissolvedOxygen) * 100),
      'Decomposing feed consumes dissolved oxygen through bacterial respiration.'
    );
  }

  // --- Aeration hours change ---
  if (adjustments.aerationHoursChange !== undefined && adjustments.aerationHoursChange !== 0) {
    const aerationChange = adjustments.aerationHoursChange;
    const doChange = aerationChange * 0.4;
    const ammoniaReduction = aerationChange > 0 ? 0.01 * aerationChange * periodCount : 0;

    dissolvedOxygen = clamp(dissolvedOxygen + doChange, 0, 20);
    ammonia = clamp(ammonia - ammoniaReduction, 0, 5);

    projectedEffects['dissolvedOxygen'] = effect(
      aerationChange > 0 ? 'increase' : 'decrease',
      Math.round(Math.abs(doChange / currentState.dissolvedOxygen) * 100),
      aerationChange > 0
        ? 'Increased aeration improves oxygen transfer from air to water.'
        : 'Reduced aeration lowers gas exchange, decreasing dissolved oxygen.'
    );
  }

  // --- Stock density change ---
  if (adjustments.stockDensityPercentChange !== undefined && adjustments.stockDensityPercentChange !== 0) {
    const densityChange = adjustments.stockDensityPercentChange / 100;
    const doDecrease = densityChange > 0 ? 0.015 * densityChange * periodCount : 0;
    const ammoniaIncrease = densityChange > 0 ? 0.02 * densityChange * periodCount : 0;
    const nitriteIncrease = densityChange > 0 ? 0.005 * densityChange * periodCount : 0;

    dissolvedOxygen = clamp(dissolvedOxygen - doDecrease, 0, 20);
    ammonia = clamp(ammonia + ammoniaIncrease, 0, 5);
    nitrite = clamp(nitrite + nitriteIncrease, 0, 2);

    projectedEffects['dissolvedOxygen'] = effect(
      densityChange > 0 ? 'decrease' : 'increase',
      Math.round(Math.abs(doDecrease / currentState.dissolvedOxygen) * 100),
      'Higher fish density increases collective oxygen consumption.'
    );
    projectedEffects['ammonia'] = effect(
      densityChange > 0 ? 'increase' : 'decrease',
      Math.round(Math.abs(ammoniaIncrease / (currentState.ammonia || 0.1)) * 100),
      'More fish produces more metabolic waste, elevating ammonia concentration.'
    );
  }

  // --- Temperature offset ---
  if (adjustments.temperatureOffsetCelsius !== undefined && adjustments.temperatureOffsetCelsius !== 0) {
    const tempChange = adjustments.temperatureOffsetCelsius;
    temperature = clamp(temperature + tempChange, 15, 40);

    // Higher temperature: lower DO saturation, higher metabolism = more ammonia
    const doImpact = -tempChange * 0.2;
    const ammoniaImpact = tempChange > 0 ? tempChange * 0.015 : 0;
    const phDrift = tempChange * 0.05;

    dissolvedOxygen = clamp(dissolvedOxygen + doImpact, 0, 20);
    ammonia = clamp(ammonia + ammoniaImpact, 0, 5);
    ph = clamp(ph - phDrift, 5, 10);

    projectedEffects['temperature'] = effect(
      tempChange > 0 ? 'increase' : 'decrease',
      Math.round(Math.abs(tempChange / currentState.temperature) * 100),
      tempChange > 0
        ? 'Elevated temperature reduces oxygen solubility and accelerates metabolic rates.'
        : 'Lower temperature increases oxygen solubility but slows biological processes.'
    );
  }

  // --- Turbidity offset ---
  if (adjustments.turbidityOffsetNTU !== undefined && adjustments.turbidityOffsetNTU !== 0) {
    const turbChange = adjustments.turbidityOffsetNTU;
    turbidity = clamp(turbidity + turbChange, 0, 200);

    // Higher turbidity reduces light penetration, affecting algae and DO
    if (turbChange > 0) {
      dissolvedOxygen = clamp(dissolvedOxygen - turbChange * 0.01, 0, 20);
    }

    projectedEffects['turbidity'] = effect(
      turbChange > 0 ? 'increase' : 'decrease',
      Math.round(Math.abs(turbChange / (currentState.turbidity || 1)) * 100),
      turbChange > 0
        ? 'Increased suspended particles reduce light penetration and phytoplankton photosynthesis.'
        : 'Reduced turbidity improves light availability for beneficial algae growth.'
    );
  }

  const predictedState: Partial<PondState> = {
    ph: roundTo(ph, 2),
    dissolvedOxygen: roundTo(dissolvedOxygen, 2),
    ammonia: roundTo(ammonia, 3),
    temperature: roundTo(temperature, 1),
    turbidity: roundTo(turbidity, 1),
    nitrite: roundTo(nitrite, 3),
  };

  const risk = calculateRisk({
    ph,
    temperature,
    dissolvedOxygen,
    ammonia,
    nitrite,
    turbidity,
    salinity: currentState.salinity,
  });
  const riskLevel = overallRiskLevel(risk);
  const confidence = computeConfidence(adjustments, durationHours);
  const recommendation = generateRecommendation(riskLevel, predictedState, adjustments);

  return { predictedState, riskLevel, confidence, recommendation, projectedEffects };
}

export function buildScenarioResult(
  prediction: RuleBasedPrediction,
  currentState: PondState,
  scenarioId: string
): ScenarioResult {
  return {
    scenarioId,
    baseState: currentState,
    predictedState: prediction.predictedState,
    riskLevel: prediction.riskLevel,
    confidence: prediction.confidence,
    recommendation: prediction.recommendation,
    projectedEffects: prediction.projectedEffects,
    createdAt: new Date(),
  };
}

function computeConfidence(adjustments: ScenarioAdjustment, durationHours: number): number {
  const numAdjustments = Object.values(adjustments).filter((v) => v !== 0 && v !== undefined).length;
  const durationPenalty = Math.min(durationHours / 24, 0.3);
  const complexityPenalty = Math.min(numAdjustments * 0.05, 0.2);
  return Math.max(0.5, 0.9 - durationPenalty - complexityPenalty);
}

function generateRecommendation(
  riskLevel: string,
  predicted: Partial<PondState>,
  adjustments: ScenarioAdjustment
): string {
  const lines: string[] = [];

  if (riskLevel === 'critical' || riskLevel === 'high') {
    lines.push('⚠️ This scenario creates high-risk conditions. Consider a more moderate adjustment.');
  } else if (riskLevel === 'medium') {
    lines.push('⚡ This scenario requires close monitoring. Check parameters every 2 hours.');
  } else {
    lines.push('✅ This scenario appears safe. Standard monitoring applies.');
  }

  if (predicted.dissolvedOxygen !== undefined && predicted.dissolvedOxygen < 5) {
    lines.push('- Increase aeration before implementing this change.');
  }
  if (predicted.ammonia !== undefined && predicted.ammonia > 0.5) {
    lines.push('- Consider partial water change to manage ammonia buildup.');
  }
  if (predicted.ph !== undefined && (predicted.ph < 7 || predicted.ph > 8.5)) {
    lines.push('- Monitor pH closely and prepare pH adjustment compounds.');
  }
  if (adjustments.stockDensityPercentChange !== undefined && adjustments.stockDensityPercentChange > 20) {
    lines.push('- Phase stock density increases gradually over multiple days.');
  }

  return lines.join('\n');
}

function effect(
  direction: ProjectedEffect['direction'],
  magnitudePercent: number,
  rationale: string
): ProjectedEffect {
  return { direction, magnitudePercent, rationale };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, decimals: number): number {
  return Math.round(value * 10 ** decimals) / 10 ** decimals;
}
